export interface InterfaceInfo {
  name: string;
  ip: string;
  active: boolean;
}

export interface SessionInfo {
  authenticated: boolean;
  role?: 'host' | 'client';
  deviceName?: string;
  pinRequired: boolean;
  ephemeral: boolean;
  saveDir: string;
  canClaimHost?: boolean;
  lanUrl?: string;
  displayUrl?: string;
  interfaces?: InterfaceInfo[];
  pin?: string;
}

export type PreviewKind = 'image' | 'video' | 'audio' | 'pdf' | 'text' | 'none';

export interface FileItem {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  previewKind?: PreviewKind;
  source: 'host' | 'client';
  uploadedBy: string;
  savedTo: string;
  isImage: boolean;
  createdAt: string;
}

export interface TransferProgress {
  id: string;
  name: string;
  size: number;
  bytesTransferred: number;
  percent: number;
  speedBps: number;
  etaSeconds: number;
  direction: 'rx' | 'tx';
  fromLabel: string;
  state: 'active' | 'done' | 'canceled' | 'error';
  local?: boolean;
}

export interface ClipboardItem {
  id: string;
  text: string;
  isUrl: boolean;
  senderLabel: string;
  createdAt: string;
}

export interface PeerInfo {
  id: string;
  label: string;
  role: string;
  connectedAt: string;
}

export interface ApiErrorPayload {
  error?: {
    code: string;
    message: string;
    retryAfterSeconds?: number;
  };
}

export type WSConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'closed';
