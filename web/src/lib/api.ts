import type { ApiErrorPayload, FileItem, InterfaceInfo, SessionInfo } from './types';

export class ApiError extends Error {
  code: string;
  status: number;
  retryAfterSeconds: number;

  constructor(status: number, code: string, message: string, retryAfterSeconds = 0) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

async function parseResponse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let data: unknown = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = {};
    }
  }
  if (!res.ok) {
    const errPayload = data as ApiErrorPayload;
    throw new ApiError(
      res.status,
      errPayload.error?.code ?? 'REQUEST_FAILED',
      errPayload.error?.message ?? `Request failed (${res.status})`,
      errPayload.error?.retryAfterSeconds ?? 0,
    );
  }
  return data as T;
}

export async function getSession(): Promise<SessionInfo> {
  const res = await fetch('/api/session', { credentials: 'same-origin' });
  return parseResponse<SessionInfo>(res);
}

export async function pairSession(token: string, pin = ''): Promise<SessionInfo> {
  const res = await fetch('/api/pair', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, pin }),
  });
  return parseResponse<SessionInfo>(res);
}

export async function claimLocalHost(): Promise<SessionInfo> {
  const res = await fetch('/api/host/claim', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
  });
  return parseResponse<SessionInfo>(res);
}

export async function listFiles(): Promise<{ files: FileItem[] }> {
  const res = await fetch('/api/files', { credentials: 'same-origin' });
  return parseResponse<{ files: FileItem[] }>(res);
}

export async function deleteFile(id: string): Promise<void> {
  const res = await fetch(`/api/files/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'same-origin',
  });
  await parseResponse(res);
}

export async function restoreFile(id: string): Promise<{ file: FileItem }> {
  const res = await fetch(`/api/files/${encodeURIComponent(id)}/restore`, {
    method: 'POST',
    credentials: 'same-origin',
  });
  return parseResponse<{ file: FileItem }>(res);
}

export async function cancelServerTransfer(id: string): Promise<void> {
  const res = await fetch(`/api/transfers/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
    credentials: 'same-origin',
  });
  await parseResponse(res);
}

export async function setHostPIN(enabled: boolean, pin = ''): Promise<{ enabled: boolean; pin: string }> {
  const res = await fetch('/api/host/pin', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled, pin }),
  });
  return parseResponse<{ enabled: boolean; pin: string }>(res);
}

export async function setHostEphemeral(enabled: boolean): Promise<{ ephemeral: boolean; saveDir: string }> {
  const res = await fetch('/api/host/ephemeral', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled }),
  });
  return parseResponse<{ ephemeral: boolean; saveDir: string }>(res);
}

export async function setHostInterface(
  ip: string,
): Promise<{ lanUrl: string; displayUrl: string; interfaces: InterfaceInfo[] }> {
  const res = await fetch('/api/host/interface', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ip }),
  });
  return parseResponse<{ lanUrl: string; displayUrl: string; interfaces: InterfaceInfo[] }>(res);
}

export async function shutdownHost(): Promise<void> {
  const res = await fetch('/api/host/shutdown', {
    method: 'POST',
    credentials: 'same-origin',
  });
  await parseResponse(res);
}

export interface UploadHandle {
  promise: Promise<FileItem[]>;
  abort: () => void;
}

export function uploadFileWithProgress(
  file: File,
  onProgress: (loaded: number, total: number, speedBps: number, etaSeconds: number) => void,
): UploadHandle {
  const xhr = new XMLHttpRequest();
  const startedAt = performance.now();

  const promise = new Promise<FileItem[]>((resolve, reject) => {
    xhr.open('POST', `/api/upload?size=${encodeURIComponent(String(file.size))}`, true);
    xhr.withCredentials = true;
    xhr.setRequestHeader('X-File-Size', String(file.size));

    xhr.upload.onprogress = (evt) => {
      if (!evt.lengthComputable) return;
      const elapsedSec = Math.max(0.05, (performance.now() - startedAt) / 1000);
      const speedBps = evt.loaded / elapsedSec;
      const remaining = Math.max(0, evt.total - evt.loaded);
      const etaSeconds = speedBps > 0 ? Math.ceil(remaining / speedBps) : 0;
      onProgress(evt.loaded, evt.total, speedBps, etaSeconds);
    };

    xhr.onload = () => {
      try {
        const parsed = xhr.responseText ? JSON.parse(xhr.responseText) : {};
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve((parsed.files ?? []) as FileItem[]);
          return;
        }
        const err = parsed as ApiErrorPayload;
        reject(
          new ApiError(
            xhr.status,
            err.error?.code ?? 'UPLOAD_FAILED',
            err.error?.message ?? `Upload failed (${xhr.status})`,
          ),
        );
      } catch {
        reject(new ApiError(xhr.status, 'UPLOAD_FAILED', `Upload failed (${xhr.status})`));
      }
    };

    xhr.onerror = () => {
      reject(new ApiError(0, 'NETWORK_ERROR', 'Network error while uploading file.'));
    };

    xhr.onabort = () => {
      reject(new ApiError(499, 'TRANSFER_CANCELED', 'Upload canceled.'));
    };

    const formData = new FormData();
    formData.append('size', String(file.size));
    formData.append('file', file, file.name);
    xhr.send(formData);
  });

  return {
    promise,
    abort: () => xhr.abort(),
  };
}
