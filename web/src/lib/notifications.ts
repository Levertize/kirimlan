const NOTIFICATIONS_STORAGE_KEY = 'kirimlan-notifications';

let fallbackEnabled = false;

export function isNotificationsSupported(): boolean {
  if (typeof window === 'undefined') return false;
  if (!('Notification' in window) || typeof window.Notification !== 'function') {
    return false;
  }
  // Web Notifications require a secure context (HTTPS or localhost).
  // Plain HTTP LAN origins (e.g. http://192.168.x.x) cannot show system notifications.
  if (typeof window.isSecureContext === 'boolean' && !window.isSecureContext) {
    return false;
  }
  return true;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationsSupported()) return 'unsupported';
  try {
    return window.Notification.permission;
  } catch {
    return 'unsupported';
  }
}

export function isNotificationsEnabled(): boolean {
  if (getNotificationPermission() !== 'granted') {
    return false;
  }
  try {
    const stored = localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
    if (stored === 'true') return true;
    if (stored === 'false') return false;
    return fallbackEnabled;
  } catch {
    return fallbackEnabled;
  }
}

export function setNotificationsEnabled(enabled: boolean): void {
  fallbackEnabled = enabled;
  try {
    localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage restriction errors in private browsing or restricted contexts.
  }
}

export async function requestNotificationPermission(): Promise<
  'granted' | 'denied' | 'default' | 'unsupported'
> {
  if (!isNotificationsSupported()) {
    return 'unsupported';
  }

  try {
    const current = window.Notification.permission;
    if (current === 'granted' || current === 'denied') {
      return current;
    }

    const result = await new Promise<NotificationPermission>((resolve) => {
      let settled = false;
      const finish = (perm: NotificationPermission) => {
        if (!settled) {
          settled = true;
          resolve(perm);
        }
      };

      const maybePromise = window.Notification.requestPermission((cbPerm) => {
        finish(cbPerm);
      });

      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise.then(finish, () => finish('denied'));
      }
    });

    return result;
  } catch {
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      return 'unsupported';
    }
    return 'denied';
  }
}

export function sendBrowserNotification(
  title: string,
  options?: { body?: string; tag?: string; force?: boolean },
): boolean {
  if (!title) return false;
  if (!isNotificationsEnabled()) return false;
  if (getNotificationPermission() !== 'granted') return false;

  const isBackgrounded = typeof document !== 'undefined' && document.hidden;
  if (!isBackgrounded && !options?.force) {
    return false;
  }

  try {
    const notification = new window.Notification(title, {
      body: options?.body,
      tag: options?.tag,
    });

    notification.onclick = () => {
      try {
        window.focus();
        notification.close();
      } catch {
        // Ignore focus errors on restricted mobile browsers.
      }
    };

    return true;
  } catch {
    return false;
  }
}
