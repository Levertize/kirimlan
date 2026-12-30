import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ClipboardItem,
  FileItem,
  PeerInfo,
  TransferProgress,
  WSConnectionState,
} from './types';

interface SessionStatePayload {
  files: FileItem[];
  removedFiles?: FileItem[];
  activeTransfers: TransferProgress[];
  clipboard: ClipboardItem[];
  canUndoClipboard?: boolean;
  peers: PeerInfo[];
  pinRequired: boolean;
  ephemeral: boolean;
  saveDir: string;
}

export interface UseKirimLANSocketOptions {
  enabled: boolean;
  onSessionConfig?: (cfg: { pinRequired: boolean; ephemeral: boolean; saveDir: string }) => void;
  onSessionClosed?: (reason: string) => void;
  onFileAdded?: (file: FileItem) => void;
  onClipboardAdded?: (item: ClipboardItem) => void;
  onPeerJoined?: (peer: PeerInfo) => void;
  onPeerLeft?: (peer: PeerInfo | { id: string }) => void;
}

export function useKirimLANSocket({
  enabled,
  onSessionConfig,
  onSessionClosed,
  onFileAdded,
  onClipboardAdded,
  onPeerJoined,
  onPeerLeft,
}: UseKirimLANSocketOptions) {
  const [connectionState, setConnectionState] = useState<WSConnectionState>('connecting');
  const [files, setFiles] = useState<FileItem[]>([]);
  const [removedFiles, setRemovedFiles] = useState<FileItem[]>([]);
  const [remoteTransfers, setRemoteTransfers] = useState<Record<string, TransferProgress>>({});
  const [clipboard, setClipboard] = useState<ClipboardItem[]>([]);
  const [canUndoClipboard, setCanUndoClipboard] = useState(false);
  const [peers, setPeers] = useState<PeerInfo[]>([]);
  const [closedReason, setClosedReason] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const retriesRef = useRef(0);
  const closedByServerRef = useRef(false);
  const filesRef = useRef<FileItem[]>([]);
  const peersRef = useRef<PeerInfo[]>([]);

  const configCbRef = useRef(onSessionConfig);
  const closedCbRef = useRef(onSessionClosed);
  const fileAddedCbRef = useRef(onFileAdded);
  const clipboardAddedCbRef = useRef(onClipboardAdded);
  const peerJoinedCbRef = useRef(onPeerJoined);
  const peerLeftCbRef = useRef(onPeerLeft);
  configCbRef.current = onSessionConfig;
  closedCbRef.current = onSessionClosed;
  fileAddedCbRef.current = onFileAdded;
  clipboardAddedCbRef.current = onClipboardAdded;
  peerJoinedCbRef.current = onPeerJoined;
  peerLeftCbRef.current = onPeerLeft;

  const connect = useCallback(() => {
    if (!enabled || closedByServerRef.current) return;

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;
    setConnectionState(retriesRef.current > 0 ? 'reconnecting' : 'connecting');

    const socket = new WebSocket(wsUrl);
    wsRef.current = socket;

    socket.onopen = () => {
      retriesRef.current = 0;
      setConnectionState('connected');
    };

    socket.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as { type: string; payload: unknown };
        switch (msg.type) {
          case 'session:state': {
            const st = msg.payload as SessionStatePayload;
            const nextFiles = st.files ?? [];
            const nextPeers = st.peers ?? [];
            filesRef.current = nextFiles;
            peersRef.current = nextPeers;
            setFiles(nextFiles);
            setRemovedFiles(st.removedFiles ?? []);
            setClipboard(st.clipboard ?? []);
            setCanUndoClipboard(Boolean(st.canUndoClipboard));
            setPeers(nextPeers);
            const activeMap: Record<string, TransferProgress> = {};
            for (const t of st.activeTransfers ?? []) {
              if (t.state === 'active') activeMap[t.id] = t;
            }
            setRemoteTransfers(activeMap);
            configCbRef.current?.({
              pinRequired: st.pinRequired,
              ephemeral: st.ephemeral,
              saveDir: st.saveDir,
            });
            break;
          }
          case 'file:added': {
            const added = msg.payload as FileItem;
            const nextFiles = [added, ...filesRef.current.filter((f) => f.id !== added.id)];
            filesRef.current = nextFiles;
            setFiles(nextFiles);
            setRemovedFiles((prev) => prev.filter((f) => f.id !== added.id));
            setRemoteTransfers((prev) => {
              if (!prev[added.id]) return prev;
              const next = { ...prev };
              delete next[added.id];
              return next;
            });
            fileAddedCbRef.current?.(added);
            break;
          }
          case 'file:removed': {
            const { id } = msg.payload as { id: string };
            const removed = filesRef.current.find((f) => f.id === id);
            const nextFiles = filesRef.current.filter((f) => f.id !== id);
            filesRef.current = nextFiles;
            setFiles(nextFiles);
            if (removed) {
              setRemovedFiles((prev) =>
                [removed, ...prev.filter((f) => f.id !== removed.id)].slice(0, 30),
              );
            }
            break;
          }
          case 'file:restored': {
            const { id } = msg.payload as { id: string };
            setRemovedFiles((prev) => prev.filter((f) => f.id !== id));
            break;
          }
          case 'transfer:progress': {
            const prog = msg.payload as TransferProgress;
            setRemoteTransfers((prev) => {
              const next = { ...prev };
              if (prog.state === 'active') {
                next[prog.id] = prog;
              } else {
                delete next[prog.id];
              }
              return next;
            });
            break;
          }
          case 'clipboard:new': {
            const item = msg.payload as ClipboardItem;
            setClipboard((prev) => [item, ...prev.filter((c) => c.id !== item.id)].slice(0, 50));
            clipboardAddedCbRef.current?.(item);
            break;
          }
          case 'clipboard:removed': {
            const payload = msg.payload as { id: string; canUndo?: boolean };
            setClipboard((prev) => prev.filter((c) => c.id !== payload.id));
            setCanUndoClipboard(Boolean(payload.canUndo));
            break;
          }
          case 'clipboard:cleared': {
            const payload = (msg.payload as { canUndo?: boolean }) ?? {};
            setClipboard([]);
            setCanUndoClipboard(Boolean(payload.canUndo));
            break;
          }
          case 'clipboard:restored': {
            const payload = (msg.payload as { items?: ClipboardItem[]; canUndo?: boolean }) ?? {};
            setClipboard(payload.items ?? []);
            setCanUndoClipboard(Boolean(payload.canUndo));
            break;
          }
          case 'peer:joined': {
            const peer = msg.payload as PeerInfo;
            const nextPeers = [...peersRef.current.filter((p) => p.id !== peer.id), peer];
            peersRef.current = nextPeers;
            setPeers(nextPeers);
            peerJoinedCbRef.current?.(peer);
            break;
          }
          case 'peer:left': {
            const { id } = msg.payload as { id: string };
            const departing = peersRef.current.find((p) => p.id === id);
            const nextPeers = peersRef.current.filter((p) => p.id !== id);
            peersRef.current = nextPeers;
            setPeers(nextPeers);
            peerLeftCbRef.current?.(departing ?? { id });
            break;
          }
          case 'session:config': {
            const cfg = msg.payload as { pinRequired: boolean; ephemeral: boolean; saveDir: string };
            configCbRef.current?.(cfg);
            break;
          }
          case 'session:closed': {
            const { reason } = (msg.payload as { reason?: string }) ?? {};
            const finalReason = reason || 'Session ended by host.';
            closedByServerRef.current = true;
            setClosedReason(finalReason);
            setConnectionState('closed');
            closedCbRef.current?.(finalReason);
            break;
          }
        }
      } catch {
        // Ignore malformed messages.
      }
    };

    socket.onclose = () => {
      wsRef.current = null;
      if (closedByServerRef.current || !enabled) {
        setConnectionState('closed');
        return;
      }
      setConnectionState('reconnecting');
      const delay = Math.min(8000, 1000 * Math.pow(1.6, retriesRef.current));
      retriesRef.current += 1;
      reconnectTimerRef.current = window.setTimeout(connect, delay);
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    closedByServerRef.current = false;
    setClosedReason(null);
    connect();
    return () => {
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [enabled, connect]);

  const sendMessage = useCallback((type: string, payload: unknown) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type, payload }));
      return true;
    }
    return false;
  }, []);

  const pushClipboard = useCallback(
    (text: string) => sendMessage('clipboard:push', { text }),
    [sendMessage],
  );

  const deleteClipboardItem = useCallback(
    (id: string) => sendMessage('clipboard:delete', { id }),
    [sendMessage],
  );

  const clearClipboard = useCallback(
    () => sendMessage('clipboard:clear', {}),
    [sendMessage],
  );

  const restoreClipboard = useCallback(
    () => sendMessage('clipboard:restore', {}),
    [sendMessage],
  );

  const reconnectNow = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
    }
    retriesRef.current = 0;
    closedByServerRef.current = false;
    setClosedReason(null);
    if (wsRef.current) {
      wsRef.current.close();
    }
    connect();
  }, [connect]);

  return {
    connectionState,
    files,
    removedFiles,
    remoteTransfers: Object.values(remoteTransfers),
    clipboard,
    canUndoClipboard,
    peers,
    closedReason,
    pushClipboard,
    deleteClipboardItem,
    clearClipboard,
    restoreClipboard,
    reconnectNow,
  };
}
