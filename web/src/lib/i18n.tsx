import * as React from 'react';
import { cn } from '@/lib/utils';

export type Locale = 'en' | 'id';
export type DeviceGuideId = 'ios' | 'android' | 'windows' | 'macos' | 'linux';

export interface DeviceGuideStep {
  title: string;
  body: React.ReactNode;
}

export interface DeviceGuideEntry {
  id: DeviceGuideId;
  name: string;
  shortName: string;
  roleLabel: string;
  summary: string;
  steps: DeviceGuideStep[];
  troubleshootingTitle: string;
  troubleshootingTips: React.ReactNode[];
}

const STORAGE_KEY = 'kirimlan-lang';

const codeClass =
  'inline-block rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[11.5px] font-medium text-[var(--text-primary)]';

const strongClass = 'font-semibold text-[var(--text-primary)]';

function readStoredLocale(): Locale {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'id' ? 'id' : 'en';
  } catch {
    return 'en';
  }
}

export function formatRelativeTimeLocalized(isoDate: string, locale: Locale): string {
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) {
    return locale === 'id' ? 'Baru aja' : 'Just now';
  }
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 20) {
    return locale === 'id' ? 'Baru aja' : 'Just now';
  }
  if (diffSec < 60) {
    return locale === 'id' ? `${diffSec} dtk lalu` : `${diffSec}s ago`;
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return locale === 'id' ? `${diffMin} mnt lalu` : `${diffMin}m ago`;
  }
  const diffHr = Math.floor(diffMin / 60);
  return locale === 'id' ? `${diffHr} jam lalu` : `${diffHr}h ago`;
}

export function formatETALocalized(seconds: number, locale: Locale): string {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return locale === 'id' ? 'Dikit lagi...' : 'Finishing...';
  }
  if (seconds < 60) {
    const secs = Math.ceil(seconds);
    return locale === 'id' ? `${secs} dtk` : `${secs}s`;
  }
  const mins = Math.floor(seconds / 60);
  const rem = Math.ceil(seconds % 60);
  if (locale === 'id') {
    return rem > 0 ? `${mins} mnt ${rem} dtk` : `${mins} mnt`;
  }
  return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
}

export interface Translations {
  locale: Locale;
  common: {
    appName: string;
    copy: string;
    copied: string;
    cancel: string;
    undo: string;
    retry: string;
    close: string;
    open: string;
    download: string;
    downloadFile: string;
    remove: string;
    preview: string;
    clear: string;
    send: string;
    localLan: string;
    ephemeralMode: string;
    roleLabel: (role: string) => string;
  };
  langToggle: {
    groupAriaLabel: string;
    switchToEnglish: string;
    switchToIndonesian: string;
    compactAriaLabel: string;
    compactTitle: string;
  };
  themeToggle: {
    switchToLight: string;
    switchToDark: string;
  };
  loading: {
    connectingRoom: string;
  };
  header: {
    localLan: string;
    pair: string;
    pairAriaLabel: string;
    guide: string;
    guideAriaLabel: string;
    guideTitle: string;
    endSession: string;
    endSessionAriaLabel: string;
    reconnectingBanner: string;
    retryNow: string;
  };
  mobileTabs: {
    tablistAriaLabel: string;
    files: string;
    clipboard: string;
  };
  devices: {
    devicesConnected: (n: number) => string;
    triggerAriaLabel: (n: number) => string;
    title: (n: number) => string;
    empty: string;
    joined: (relativeTime: string) => string;
    unknownDevice: string;
  };
  soundNotify: {
    groupAriaLabel: string;
    muteSound: string;
    enableSound: string;
    disableNotify: string;
    enableNotify: string;
    notifyBlockedLabel: string;
    notifyHttpLabel: string;
    toastMuted: string;
    toastEnabled: string;
    toastDenied: string;
    toastRequiresHttps: string;
    toastUnsupported: string;
    toastDismissed: string;
  };
  activeTransfer: {
    sectionAriaLabel: string;
    title: string;
    standbyHeadline: string;
    standbyBadge: string;
    ephemeralHint: string;
    savingTo: string;
    remaining: (eta: string) => string;
    remainingFromSeconds: (seconds: number) => string;
    progressAriaLabel: (name: string, percent: number) => string;
    noActiveAriaLabel: string;
  };
  dropzone: {
    sectionAriaLabel: string;
    inputAriaLabel: string;
    title: string;
    titleDragging: string;
    subtitle: string;
    browseButton: string;
  };
  queue: {
    sectionAriaLabel: string;
    title: string;
    entriesCount: (n: number) => string;
    emptyTitle: string;
    emptyBody: string;
    timeLeft: (eta: string) => string;
    timeLeftFromSeconds: (seconds: number) => string;
    progressAriaLabel: (name: string) => string;
    previewAriaLabel: (name: string) => string;
    cancel: string;
    preview: string;
    download: string;
    remove: string;
    recentlyRemovedAriaLabel: string;
    recentlyRemoved: string;
    showingRemovedOf: (shown: number, total: number) => string;
    undoRemovalAriaLabel: (name: string) => string;
    undo: string;
  };
  clipboard: {
    sectionAriaLabel: string;
    title: string;
    statusLive: string;
    statusReconnecting: string;
    statusClosed: string;
    statusConnecting: string;
    inputSrLabel: string;
    inputPlaceholder: string;
    send: string;
    recentTitle: string;
    clear: string;
    undo: string;
    undoFallbackLabel: string;
    empty: string;
    open: string;
    copy: string;
    copied: string;
    deleteItemAriaLabel: string;
    toastTooLong: string;
    toastReconnecting: string;
    toastCopied: string;
    toastCopyFailed: string;
  };
  pairing: {
    asideAriaLabel: string;
    title: string;
    readyToPair: string;
    copyUrlAriaLabel: string;
    copyUrl: string;
    copiedUrl: string;
    toastUrlCopied: string;
    toastUrlCopyFailed: string;
    connectionGuide: string;
    networkTitle: string;
    selectInterfaceAriaLabel: string;
    detectingNetwork: string;
    localInterfaceActive: string;
    pinTitle: string;
    pinSwitchAriaLabel: string;
    activePinAriaLabel: (pin: string) => string;
    regenerate: string;
    pinOffHint: string;
    ephemeralTitle: string;
    ephemeralSwitchAriaLabel: string;
    ephemeralSubtitle: string;
  };
  drawer: {
    hostTitle: string;
    peerTitle: string;
    closeAriaLabel: string;
    srDescription: string;
    connectedViaWifi: string;
    peerStreamInfo: (ephemeral: boolean, saveDir: string) => string;
    pinProtectionLabel: string;
    pinEnabled: string;
    pinOff: string;
    connectionGuide: string;
  };
  endSession: {
    title: string;
    description: string;
    ephemeralWarning: string;
    keepRunning: string;
    confirm: string;
  };
  pinGate: {
    helpButton: string;
    enterPinTitle: string;
    enterPinBody: string;
    pinDigitAriaLabel: (digitIndexOneBased: number) => string;
    retryIn: (seconds: number) => string;
    joinSession: string;
    openLocalHostTitle: string;
    scanQrTitle: string;
    openLocalHostBody: string;
    missingTokenFallback: string;
    openHostRoom: string;
    loopbackHint: (errorMessage: string | null) => string;
    retryConnection: string;
    sessionEndedTitle: string;
    sessionEndedFallback: string;
    checkAgain: string;
  };
  preview: {
    imageErrorTitle: string;
    imageErrorBody: string;
    loadingImage: string;
    imageZoomHint: string;
    fitToView: string;
    zoomActual: string;
    videoErrorTitle: string;
    videoErrorBody: string;
    audioFileFallback: string;
    audioError: string;
    pdfMobileHint: string;
    openPdfNewTab: string;
    loadingText: string;
    textErrorTitle: string;
    textFetchFailed: (status: number) => string;
    textLoadErrorFallback: string;
    linesCount: (count: number) => string;
    truncatedBadge: string;
    wrapOn: string;
    wrapOff: string;
    copyText: string;
    copied: string;
    emptyFile: string;
    unsupportedTitle: string;
    unsupportedBody: string;
    binaryFileFallback: string;
    extFileLabel: (ext: string) => string;
    genericFileLabel: string;
    openInNewTab: string;
    openInNewTabAriaLabel: (name: string) => string;
    downloadAriaLabel: (name: string) => string;
    closeAriaLabel: string;
  };
  deviceGuide: {
    sectionAriaLabel: string;
    dialogTitle: string;
    dialogDescription: string;
    closeDialogAriaLabel: string;
    selectTitle: string;
    selectSubtitle: string;
    supportedDevicesAriaLabel: string;
    thisDeviceBadge: string;
    allDevices: string;
    switchTablistAriaLabel: string;
  };
  deviceGuides: DeviceGuideEntry[];
  deviceGuidesById: Record<DeviceGuideId, DeviceGuideEntry>;
  toasts: {
    fileReady: (name: string) => string;
    clipboardFrom: (sender: string) => string;
    copiedToClipboard: string;
    copyAutoFailed: string;
    peerJoined: (label: string) => string;
    peerLeft: (label: string) => string;
    canceledTransfer: (name: string) => string;
    uploadFailed: (name: string) => string;
    transferAlreadyDone: string;
    restoredFile: (name: string) => string;
    restoreFileFailed: string;
    removedFile: (name: string) => string;
    removeFileFailed: string;
    wsReconnecting: string;
    restoredClipboard: string;
    removedClipboardSnippet: string;
    clearedClipboardHistory: string;
    pinEnabledToast: (pin: string) => string;
    pinDisabledToast: string;
    pinUpdateFailed: string;
    newPinToast: (pin: string) => string;
    pinRegenFailed: string;
    ephemeralEnabledToast: string;
    ephemeralDisabledToast: string;
    ephemeralToggleFailed: string;
    qrUpdatedToast: (ip: string) => string;
    interfaceSwitchFailed: string;
    endSessionFailed: string;
  };
  notifications: {
    sessionEndedTitle: string;
    fileReceivedTitle: string;
    fileReceivedBody: (name: string, size: string, uploader: string) => string;
    clipboardTitle: string;
    deviceConnectedTitle: string;
    deviceConnectedBody: (label: string) => string;
  };
  errors: {
    hostUnreachable: string;
    hostUnreachableWifi: string;
    claimHostFailed: string;
    verifyPinError: string;
    sessionEndedCleanly: string;
  };
  // Top-level convenience formatter shortcuts
  devicesConnected: (n: number) => string;
  entriesCount: (n: number) => string;
  remaining: (eta: string) => string;
  retryIn: (seconds: number) => string;
  fileReady: (name: string) => string;
  removedFile: (name: string) => string;
  restoredFile: (name: string) => string;
  peerJoined: (label: string) => string;
  peerLeft: (label: string) => string;
  pinEnabledToast: (pin: string) => string;
  newPinToast: (pin: string) => string;
  qrUpdatedToast: (ip: string) => string;
  relativeTime: (isoDate: string) => string;
  eta: (seconds: number) => string;
}

const EN_DEVICE_GUIDES: DeviceGuideEntry[] = [
  {
    id: 'ios',
    name: 'iPhone / iPad (iOS)',
    shortName: 'iOS',
    roleLabel: 'Phone / Tablet',
    summary: 'Scan the host QR code from Camera and transfer directly in Safari.',
    steps: [
      {
        title: 'Connect to the same Wi-Fi',
        body: (
          <>
            Join the same local Wi-Fi network as the host computer. If public Wi-Fi blocks local connections via AP Isolation, turn on{' '}
            <strong className={strongClass}>Personal Hotspot</strong> and connect the host to it.
          </>
        ),
      },
      {
        title: 'Scan the QR code with Camera',
        body: (
          <>
            Open the built-in <strong className={strongClass}>Camera</strong> app, point it at the QR code on the host screen, and tap the link banner.
          </>
        ),
      },
      {
        title: 'Enter the 4-digit PIN',
        body: 'If PIN protection is turned on in the host window, enter the 4-digit pairing code to unlock the room.',
      },
      {
        title: 'Send files or copy clipboard items',
        body: (
          <>
            Tap <strong className={strongClass}>Browse Files</strong> to upload photos or videos, or tap{' '}
            <strong className={strongClass}>Copy</strong> inside Shared Clipboard.
          </>
        ),
      },
    ],
    troubleshootingTitle: 'Troubleshooting (AP Isolation / Safari)',
    troubleshootingTips: [
      <>
        Campus, hotel, or office Wi-Fi often enables <strong className={strongClass}>AP Isolation</strong>, blocking phone-to-laptop traffic. Turn on iPhone Personal Hotspot and connect the host computer for a direct offline link.
      </>,
      <>
        Ensure the address starts with <code className={codeClass}>http://</code> rather than <code className={codeClass}>https://</code>, and pause VPN apps that redirect local LAN addresses.
      </>,
    ],
  },
  {
    id: 'android',
    name: 'Android',
    shortName: 'Android',
    roleLabel: 'Phone / Tablet',
    summary: 'Scan with Camera or Google Lens and open the local room in Chrome.',
    steps: [
      {
        title: 'Connect to the same Wi-Fi',
        body: (
          <>
            Connect your Android phone to the same Wi-Fi network as the host, or enable{' '}
            <strong className={strongClass}>Mobile Hotspot</strong> as a direct fallback on restricted Wi-Fi.
          </>
        ),
      },
      {
        title: 'Scan the QR code',
        body: (
          <>
            Use your <strong className={strongClass}>Camera</strong> app or{' '}
            <strong className={strongClass}>Google Lens</strong> to scan the QR code shown on the host screen.
          </>
        ),
      },
      {
        title: 'Enter the 4-digit PIN',
        body: 'If PIN protection is active on the host, type the 4-digit code to join the session.',
      },
      {
        title: 'Open in Chrome',
        body: (
          <>
            Open the pairing page in <strong className={strongClass}>Chrome</strong> to upload files, download shared items, or copy links from Shared Clipboard.
          </>
        ),
      },
    ],
    troubleshootingTitle: 'Troubleshooting (AP Isolation / Browser)',
    troubleshootingTips: [
      <>
        If the page hangs on shared Wi-Fi, <strong className={strongClass}>AP Isolation</strong> is likely blocking local traffic. Switch the host computer onto your Android Mobile Hotspot.
      </>,
      <>
        If your QR scanner opens a minimal in-app browser where file picking fails, open the menu and select{' '}
        <strong className={strongClass}>Open in Chrome</strong>.
      </>,
    ],
  },
  {
    id: 'windows',
    name: 'Windows',
    shortName: 'Windows',
    roleLabel: 'Host / Desktop',
    summary: 'Run the local binary, allow Private Network firewall access, and share QR.',
    steps: [
      {
        title: 'Run KirimLAN',
        body: (
          <>
            Launch <code className={codeClass}>kirimlan.exe</code> (or run <code className={codeClass}>kirimlan.exe send file.mp4</code> from PowerShell to queue a file immediately).
          </>
        ),
      },
      {
        title: 'Allow Private Network in Firewall',
        body: (
          <>
            When the Windows Firewall prompt appears, allow access on <strong className={strongClass}>Private networks</strong> so phones on Wi-Fi can connect.
          </>
        ),
      },
      {
        title: 'Open the Host Room',
        body: (
          <>
            Your browser opens the Host Room automatically. Otherwise, open the <code className={codeClass}>127.0.0.1</code> link from the terminal and click{' '}
            <strong className={strongClass}>Open Host Room</strong>.
          </>
        ),
      },
      {
        title: 'Share the QR code',
        body: 'Scan the QR code in the Pair Device panel from your phone, or copy the local URL to another computer on the same Wi-Fi.',
      },
    ],
    troubleshootingTitle: 'Troubleshooting (Windows Firewall / Network)',
    troubleshootingTips: [
      <>
        Open <strong className={strongClass}>Settings &gt; Network &amp; internet &gt; Wi-Fi</strong> and switch your network profile from Public to{' '}
        <strong className={strongClass}>Private</strong> so Windows Defender Firewall allows local LAN connections.
      </>,
      <>
        If you use WSL, Hyper-V, or a VPN, choose your active Wi-Fi adapter in the <strong className={strongClass}>Network</strong> dropdown inside Pair Device.
      </>,
    ],
  },
  {
    id: 'macos',
    name: 'macOS',
    shortName: 'macOS',
    roleLabel: 'Host / Desktop',
    summary: 'Start from Terminal, allow Local Network access, and share or join over Wi-Fi.',
    steps: [
      {
        title: 'Run KirimLAN in Terminal',
        body: (
          <>
            Open Terminal in the KirimLAN folder and run <code className={codeClass}>./kirimlan</code> to start the local server.
          </>
        ),
      },
      {
        title: 'Allow Local Network access',
        body: (
          <>
            If macOS prompts for <strong className={strongClass}>Local Network</strong> or incoming firewall permissions, click{' '}
            <strong className={strongClass}>Allow</strong>.
          </>
        ),
      },
      {
        title: 'Share QR or join another host',
        body: 'Share the QR code from the Host Room with your phone, or join another laptop by scanning or opening its local LAN URL in Safari or Chrome.',
      },
      {
        title: 'Transfer files and clipboard',
        body: 'Drop files directly into the room or send links through Shared Clipboard with live local sync.',
      },
    ],
    troubleshootingTitle: 'Troubleshooting (Local Network / Firewall)',
    troubleshootingTips: [
      <>
        On macOS Sequoia or later, open <strong className={strongClass}>System Settings &gt; Privacy &amp; Security &gt; Local Network</strong> and enable access for your terminal and browser.
      </>,
      <>
        If the macOS Firewall is enabled, allow incoming connections for <code className={codeClass}>kirimlan</code> and pause VPNs that intercept local <code className={codeClass}>192.168.x.x</code> routes.
      </>,
    ],
  },
  {
    id: 'linux',
    name: 'Linux',
    shortName: 'Linux',
    roleLabel: 'Host / Desktop',
    summary: 'Run in terminal, permit the local TCP port in firewall, and pair via QR or URL.',
    steps: [
      {
        title: 'Run KirimLAN in terminal',
        body: (
          <>
            Start the server with <code className={codeClass}>./kirimlan</code>, or pin a fixed port using <code className={codeClass}>./kirimlan --port 8080</code>.
          </>
        ),
      },
      {
        title: 'Allow the local TCP port',
        body: (
          <>
            Make sure <code className={codeClass}>ufw</code> or your distro firewall permits incoming LAN traffic on the active port (for example <code className={codeClass}>sudo ufw allow 8080/tcp</code>).
          </>
        ),
      },
      {
        title: 'Open Host Room or pair as peer',
        body: (
          <>
            Open the printed <code className={codeClass}>127.0.0.1</code> URL to launch the Host Room, or open another device&apos;s LAN URL in your browser to join.
          </>
        ),
      },
      {
        title: 'Share QR or local URL',
        body: 'Scan the QR code from a phone or share the local Wi-Fi URL from the Pair Device panel.',
      },
    ],
    troubleshootingTitle: 'Troubleshooting (UFW / firewalld / Interfaces)',
    troubleshootingTips: [
      <>
        To restrict firewall access to your local subnet with UFW, run with <code className={codeClass}>--port 8080</code> and allow only LAN traffic (<code className={codeClass}>sudo ufw allow from 192.168.0.0/16 to any port 8080 proto tcp</code>). On Fedora/RHEL, check <code className={codeClass}>firewall-cmd</code>.
      </>,
      <>
        If Docker (<code className={codeClass}>docker0</code>) or WireGuard interfaces are active, select your Wi-Fi interface from the <strong className={strongClass}>Network</strong> menu in Pair Device.
      </>,
    ],
  },
];

const ID_DEVICE_GUIDES: DeviceGuideEntry[] = [
  {
    id: 'ios',
    name: 'iPhone / iPad (iOS)',
    shortName: 'iOS',
    roleLabel: 'HP / Tablet',
    summary: 'Scan QR di layar host pakai Kamera, langsung transfer di Safari.',
    steps: [
      {
        title: 'Nyambung ke Wi-Fi yang sama',
        body: (
          <>
            Pastikan HP dan komputer host ada di Wi-Fi lokal yang sama. Kalau Wi-Fi publik ngeblokir koneksi antar-device (AP Isolation), nyalain{' '}
            <strong className={strongClass}>Personal Hotspot</strong> aja terus sambungin laptop host ke situ.
          </>
        ),
      },
      {
        title: 'Scan kode QR pakai Kamera',
        body: (
          <>
            Buka aplikasi <strong className={strongClass}>Kamera</strong> bawaan, arahin ke kode QR di layar host, terus tap banner link yang muncul.
          </>
        ),
      },
      {
        title: 'Masukin PIN 4 digit',
        body: 'Kalau fitur PIN lagi dinyalain di layar host, ketik 4 digit kode pairing biar room kebuka.',
      },
      {
        title: 'Kirim file atau salin clipboard',
        body: (
          <>
            Tap <strong className={strongClass}>Pilih File</strong> buat upload foto atau video, atau tap{' '}
            <strong className={strongClass}>Salin</strong> di bagian Clipboard Bareng.
          </>
        ),
      },
    ],
    troubleshootingTitle: 'Kalau gagal connect (AP Isolation / Safari)',
    troubleshootingTips: [
      <>
        Wi-Fi kampus, hotel, atau kantor sering ngaktifin <strong className={strongClass}>AP Isolation</strong> yang ngeblokir koneksi HP ke laptop. Nyalain Personal Hotspot di iPhone terus sambungin komputer host biar langsung lancar tanpa internet.
      </>,
      <>
        Pastikan alamatnya mulai dari <code className={codeClass}>http://</code> bukan <code className={codeClass}>https://</code>, terus matiin dulu VPN yang belokin trafik LAN lokal.
      </>,
    ],
  },
  {
    id: 'android',
    name: 'Android',
    shortName: 'Android',
    roleLabel: 'HP / Tablet',
    summary: 'Scan pakai Kamera atau Google Lens, terus buka room lokalnya di Chrome.',
    steps: [
      {
        title: 'Nyambung ke Wi-Fi yang sama',
        body: (
          <>
            Sambungin HP Android kamu ke Wi-Fi yang sama dengan host, atau nyalain{' '}
            <strong className={strongClass}>Mobile Hotspot</strong> kalau Wi-Fi publik lagi ketat.
          </>
        ),
      },
      {
        title: 'Scan kode QR',
        body: (
          <>
            Pakai aplikasi <strong className={strongClass}>Kamera</strong> bawaan atau{' '}
            <strong className={strongClass}>Google Lens</strong> buat scan kode QR yang tampil di layar host.
          </>
        ),
      },
      {
        title: 'Masukin PIN 4 digit',
        body: 'Kalau proteksi PIN lagi aktif di host, ketik 4 digit kodenya biar bisa masuk sesi.',
      },
      {
        title: 'Buka di Chrome',
        body: (
          <>
            Buka halaman pairing di <strong className={strongClass}>Chrome</strong> buat upload file, unduh file barengan, atau salin link dari Clipboard Bareng.
          </>
        ),
      },
    ],
    troubleshootingTitle: 'Kalau gagal connect (AP Isolation / Browser)',
    troubleshootingTips: [
      <>
        Kalau halaman cuma muter terus di Wi-Fi barengan, biasanya <strong className={strongClass}>AP Isolation</strong> lagi ngeblokir trafik lokal. Sambungin aja laptop host ke Mobile Hotspot Android kamu.
      </>,
      <>
        Kalau scanner QR ngebuka browser bawaan yang bikin tombol pilih file nggak jalan, buka menu titik tiga terus pilih{' '}
        <strong className={strongClass}>Open in Chrome</strong>.
      </>,
    ],
  },
  {
    id: 'windows',
    name: 'Windows',
    shortName: 'Windows',
    roleLabel: 'Host / Laptop',
    summary: 'Jalanin aplikasinya, izinin Firewall jaringan Private, terus share QR.',
    steps: [
      {
        title: 'Jalanin KirimLAN',
        body: (
          <>
            Buka <code className={codeClass}>kirimlan.exe</code> (atau jalanin <code className={codeClass}>kirimlan.exe send file.mp4</code> lewat PowerShell biar file langsung masuk antrean).
          </>
        ),
      },
      {
        title: 'Izinin Private Network di Firewall',
        body: (
          <>
            Pas pop-up Windows Firewall muncul, centang akses buat <strong className={strongClass}>Private networks</strong> biar HP di Wi-Fi bisa nyambung.
          </>
        ),
      },
      {
        title: 'Buka Host Room',
        body: (
          <>
            Browser bakal otomatis ngebuka Host Room. Kalau belum kebuka, klik link <code className={codeClass}>127.0.0.1</code> di terminal lalu klik{' '}
            <strong className={strongClass}>Masuk Host Room</strong>.
          </>
        ),
      },
      {
        title: 'Share kode QR',
        body: 'Scan kode QR di panel Connect Device pakai HP kamu, atau salin link lokalnya ke laptop lain di Wi-Fi yang sama.',
      },
    ],
    troubleshootingTitle: 'Kalau gagal connect (Windows Firewall / Jaringan)',
    troubleshootingTips: [
      <>
        Buka <strong className={strongClass}>Settings &gt; Network &amp; internet &gt; Wi-Fi</strong> terus ubah profil jaringan dari Public ke{' '}
        <strong className={strongClass}>Private</strong> biar Windows Defender Firewall ngizinin koneksi LAN lokal.
      </>,
      <>
        Kalau pakai WSL, Hyper-V, atau VPN, pilih adapter Wi-Fi yang lagi aktif di dropdown <strong className={strongClass}>Jaringan</strong> pada panel Connect Device.
      </>,
    ],
  },
  {
    id: 'macos',
    name: 'macOS',
    shortName: 'macOS',
    roleLabel: 'Host / Laptop',
    summary: 'Jalanin dari Terminal, izinin akses Local Network, terus share atau join via Wi-Fi.',
    steps: [
      {
        title: 'Jalanin KirimLAN di Terminal',
        body: (
          <>
            Buka Terminal di folder KirimLAN terus jalanin <code className={codeClass}>./kirimlan</code> buat mulai server lokalnya.
          </>
        ),
      },
      {
        title: 'Izinin akses Local Network',
        body: (
          <>
            Kalau macOS minta izin <strong className={strongClass}>Local Network</strong> atau incoming firewall, langsung klik{' '}
            <strong className={strongClass}>Allow</strong>.
          </>
        ),
      },
      {
        title: 'Share QR atau join host lain',
        body: 'Share kode QR dari Host Room ke HP kamu, atau join laptop lain dengan scan atau buka link LAN lokalnya di Safari atau Chrome.',
      },
      {
        title: 'Transfer file dan clipboard',
        body: 'Drop file langsung ke room atau kirim link lewat Clipboard Bareng yang sync real-time.',
      },
    ],
    troubleshootingTitle: 'Kalau gagal connect (Local Network / Firewall)',
    troubleshootingTips: [
      <>
        Di macOS Sequoia atau yang lebih baru, buka <strong className={strongClass}>System Settings &gt; Privacy &amp; Security &gt; Local Network</strong> lalu aktifin akses buat terminal dan browser kamu.
      </>,
      <>
        Kalau macOS Firewall lagi nyala, izinin koneksi masuk buat <code className={codeClass}>kirimlan</code> terus pause dulu VPN yang nahan rute lokal <code className={codeClass}>192.168.x.x</code>.
      </>,
    ],
  },
  {
    id: 'linux',
    name: 'Linux',
    shortName: 'Linux',
    roleLabel: 'Host / Desktop',
    summary: 'Jalanin di terminal, buka port TCP lokal di firewall, lalu connect via QR atau link.',
    steps: [
      {
        title: 'Jalanin KirimLAN di terminal',
        body: (
          <>
            Mulai server pakai <code className={codeClass}>./kirimlan</code>, atau kunci port tertentu pakai <code className={codeClass}>./kirimlan --port 8080</code>.
          </>
        ),
      },
      {
        title: 'Buka port TCP lokal',
        body: (
          <>
            Pastikan <code className={codeClass}>ufw</code> atau firewall distro kamu ngizinin trafik LAN masuk di port yang aktif (contohnya <code className={codeClass}>sudo ufw allow 8080/tcp</code>).
          </>
        ),
      },
      {
        title: 'Buka Host Room atau join sebagai device',
        body: (
          <>
            Buka link <code className={codeClass}>127.0.0.1</code> yang muncul di terminal buat masuk Host Room, atau buka link LAN device lain di browser buat ikut join.
          </>
        ),
      },
      {
        title: 'Share QR atau link lokal',
        body: 'Scan kode QR dari HP atau share link Wi-Fi lokalnya dari panel Connect Device.',
      },
    ],
    troubleshootingTitle: 'Kalau gagal connect (UFW / firewalld / Interface)',
    troubleshootingTips: [
      <>
        Biar akses firewall cuma kebuka buat subnet lokal pakai UFW, jalanin dengan <code className={codeClass}>--port 8080</code> lalu izinin trafik LAN aja (<code className={codeClass}>sudo ufw allow from 192.168.0.0/16 to any port 8080 proto tcp</code>). Di Fedora/RHEL, cek <code className={codeClass}>firewall-cmd</code>.
      </>,
      <>
        Kalau interface Docker (<code className={codeClass}>docker0</code>) atau WireGuard lagi aktif, pilih interface Wi-Fi kamu lewat menu <strong className={strongClass}>Jaringan</strong> di panel Connect Device.
      </>,
    ],
  },
];

function indexGuides(list: DeviceGuideEntry[]): Record<DeviceGuideId, DeviceGuideEntry> {
  return {
    ios: list[0],
    android: list[1],
    windows: list[2],
    macos: list[3],
    linux: list[4],
  };
}

const enDevicesConnected = (n: number) =>
  n === 1 ? '1 device connected' : `${n} devices connected`;
const enEntriesCount = (n: number) => `${n} ${n === 1 ? 'entry' : 'entries'}`;
const enRemaining = (eta: string) => (eta === 'Finishing...' ? 'Finishing...' : `${eta} remaining`);
const enTimeLeft = (eta: string) => (eta === 'Finishing...' ? 'finishing' : `${eta} left`);
const enRetryIn = (seconds: number) =>
  `Too many incorrect attempts. Try again in ${seconds}s.`;
const enFileReady = (name: string) => `Ready: ${name}`;
const enRemovedFile = (name: string) => `Removed ${name}`;
const enRestoredFile = (name: string) => `Restored ${name}`;
const enPeerJoined = (label: string) => `${label} joined the room`;
const enPeerLeft = (label: string) => `${label} disconnected`;
const enPinEnabledToast = (pin: string) => `4-Digit PIN enabled (${pin})`;
const enNewPinToast = (pin: string) => `New PIN generated: ${pin}`;
const enQrUpdatedToast = (ip: string) => `QR updated for ${ip}`;

const EN_DICT: Translations = {
  locale: 'en',
  common: {
    appName: 'KirimLAN',
    copy: 'Copy',
    copied: 'Copied',
    cancel: 'Cancel',
    undo: 'Undo',
    retry: 'Retry',
    close: 'Close',
    open: 'Open',
    download: 'Download',
    downloadFile: 'Download File',
    remove: 'Remove',
    preview: 'Preview',
    clear: 'Clear',
    send: 'Send',
    localLan: 'Local LAN',
    ephemeralMode: 'Ephemeral Mode',
    roleLabel: (role) => role,
  },
  langToggle: {
    groupAriaLabel: 'Select language',
    switchToEnglish: 'Switch language to English',
    switchToIndonesian: 'Switch language to Bahasa Indonesia',
    compactAriaLabel: 'Language: English. Click to switch to Bahasa Indonesia',
    compactTitle: 'Switch to Bahasa Indonesia',
  },
  themeToggle: {
    switchToLight: 'Switch to light mode',
    switchToDark: 'Switch to dark mode',
  },
  loading: {
    connectingRoom: 'Connecting to local KirimLAN room...',
  },
  header: {
    localLan: 'Local LAN',
    pair: 'Pair',
    pairAriaLabel: 'Open pairing QR and connected devices',
    guide: 'Guide',
    guideAriaLabel: 'Open device connection guide',
    guideTitle: 'Device connection guide',
    endSession: 'End Session',
    endSessionAriaLabel: 'End session',
    reconnectingBanner: 'Connection interrupted. Attempting to reconnect over LAN...',
    retryNow: 'Retry now',
  },
  mobileTabs: {
    tablistAriaLabel: 'Room sections',
    files: 'Files',
    clipboard: 'Clipboard',
  },
  devices: {
    devicesConnected: enDevicesConnected,
    triggerAriaLabel: (n) => `View connected devices (${enDevicesConnected(n)})`,
    title: (n) => `Connected Devices (${n})`,
    empty: 'No active WebSocket peers yet.',
    joined: (rel) => `Joined ${rel}`,
    unknownDevice: 'A device',
  },
  soundNotify: {
    groupAriaLabel: 'Audio and notification controls',
    muteSound: 'Mute sound effects',
    enableSound: 'Enable sound effects',
    disableNotify: 'Disable browser notifications',
    enableNotify: 'Enable browser notifications',
    notifyBlockedLabel: 'Browser notifications blocked in site settings',
    notifyHttpLabel: 'Browser notifications unavailable on plain HTTP',
    toastMuted: 'Browser notifications muted',
    toastEnabled: 'Browser notifications enabled',
    toastDenied: 'Notifications are blocked in browser site settings.',
    toastRequiresHttps:
      'Browser notifications require HTTPS or localhost. Sound alerts still work over local Wi-Fi.',
    toastUnsupported: 'Browser notifications are not supported in this browser.',
    toastDismissed: 'Notification permission was dismissed.',
  },
  activeTransfer: {
    sectionAriaLabel: 'Active Transfer',
    title: 'Active Transfer',
    standbyHeadline: 'Ready for transfers',
    standbyBadge: 'Standby',
    ephemeralHint: 'Ephemeral Mode: received files auto-delete on exit',
    savingTo: 'Saving to',
    remaining: enRemaining,
    remainingFromSeconds: (seconds) => enRemaining(formatETALocalized(seconds, 'en')),
    progressAriaLabel: (name, percent) => `Transferring ${name}: ${percent}%`,
    noActiveAriaLabel: 'No active transfer',
  },
  dropzone: {
    sectionAriaLabel: 'Upload files',
    inputAriaLabel: 'Choose files to upload',
    title: 'Drop files to share or browse',
    titleDragging: 'Release to start transfer',
    subtitle: 'Supports all file types',
    browseButton: 'Browse Files',
  },
  queue: {
    sectionAriaLabel: 'Transfer Queue',
    title: 'Transfer Queue',
    entriesCount: enEntriesCount,
    emptyTitle: 'No files in this room yet',
    emptyBody:
      'Drop files above or select Browse Files to send to connected devices on your LAN.',
    timeLeft: enTimeLeft,
    timeLeftFromSeconds: (seconds) => enTimeLeft(formatETALocalized(seconds, 'en')),
    progressAriaLabel: (name) => `Progress for ${name}`,
    previewAriaLabel: (name) => `Preview ${name}`,
    cancel: 'Cancel',
    preview: 'Preview',
    download: 'Download',
    remove: 'Remove',
    recentlyRemovedAriaLabel: 'Recently removed files',
    recentlyRemoved: 'Recently removed',
    showingRemovedOf: (shown, total) => `Showing ${shown} of ${total}`,
    undoRemovalAriaLabel: (name) => `Undo removal of ${name}`,
    undo: 'Undo',
  },
  clipboard: {
    sectionAriaLabel: 'Shared Clipboard',
    title: 'Shared Clipboard',
    statusLive: 'Live WebSocket sync',
    statusReconnecting: 'Reconnecting...',
    statusClosed: 'Session ended',
    statusConnecting: 'Connecting...',
    inputSrLabel: 'Paste text or link to share across devices',
    inputPlaceholder: 'Paste text or link to share...',
    send: 'Send',
    recentTitle: 'Recent Clipboard',
    clear: 'Clear',
    undo: 'Undo',
    undoFallbackLabel: 'Clipboard history changed',
    empty:
      'No shared snippets yet. Paste a link or note above to sync it instantly across connected devices.',
    open: 'Open',
    copy: 'Copy',
    copied: 'Copied',
    deleteItemAriaLabel: 'Delete clipboard snippet',
    toastTooLong: 'Text exceeds the 64 KB clipboard item limit.',
    toastReconnecting: 'WebSocket is reconnecting. Please try again.',
    toastCopied: 'Copied to clipboard',
    toastCopyFailed: 'Could not copy automatically. Select and copy manually.',
  },
  pairing: {
    asideAriaLabel: 'Device pairing and security controls',
    title: 'Pair Device',
    readyToPair: 'Ready to pair',
    copyUrlAriaLabel: 'Copy pairing URL',
    copyUrl: 'Copy URL',
    copiedUrl: 'Copied Pairing URL',
    toastUrlCopied: 'Pairing URL copied',
    toastUrlCopyFailed: 'Failed to copy pairing URL',
    connectionGuide: 'Connection guide',
    networkTitle: 'Network',
    selectInterfaceAriaLabel: 'Select active local network interface',
    detectingNetwork: 'Detecting network...',
    localInterfaceActive: 'Local interface active',
    pinTitle: '4-Digit PIN',
    pinSwitchAriaLabel: 'Require 4-digit PIN for new devices',
    activePinAriaLabel: (pin) => `Active PIN ${pin}`,
    regenerate: 'Regenerate',
    pinOffHint: 'Direct QR pairing active. Enable on public Wi-Fi to require a 4-digit PIN.',
    ephemeralTitle: 'Ephemeral Mode',
    ephemeralSwitchAriaLabel: 'Toggle Ephemeral Mode to auto-delete received files on exit',
    ephemeralSubtitle: 'Auto-delete received files on exit',
  },
  drawer: {
    hostTitle: 'Pair & Session Controls',
    peerTitle: 'Room & Connected Devices',
    closeAriaLabel: 'Close session drawer',
    srDescription:
      'Pairing QR code, local network settings, and connected devices in this KirimLAN room.',
    connectedViaWifi: 'Connected via Local Wi-Fi',
    peerStreamInfo: (ephemeral, saveDir) =>
      `Files uploaded here stream straight to the host laptop (${ephemeral ? 'Ephemeral Mode active' : saveDir}).`,
    pinProtectionLabel: 'PIN protection:',
    pinEnabled: 'Enabled',
    pinOff: 'Off',
    connectionGuide: 'Connection guide',
  },
  endSession: {
    title: 'End this KirimLAN session?',
    description:
      'All connected devices will be disconnected, pairing tokens and PIN will be destroyed, and any incomplete transfers will be aborted.',
    ephemeralWarning:
      'Ephemeral Mode is ON: files received during this session will be permanently deleted on exit.',
    keepRunning: 'Keep Running',
    confirm: 'End Session',
  },
  pinGate: {
    helpButton: 'Need connection help by device?',
    enterPinTitle: 'Enter 4-Digit PIN',
    enterPinBody:
      'Check the KirimLAN host window on the laptop and enter the 4-digit pairing code to join this local room.',
    pinDigitAriaLabel: (idx) => `PIN digit ${idx}`,
    retryIn: enRetryIn,
    joinSession: 'Join Session',
    openLocalHostTitle: 'Open Local Host Room',
    scanQrTitle: 'Scan QR Code to Pair',
    openLocalHostBody:
      'You are accessing KirimLAN directly from this host laptop. Open the Host Room to view the pairing QR code, share files, and manage PIN security.',
    missingTokenFallback:
      'This local room requires a valid pairing link. Scan the QR code shown in the KirimLAN host window or terminal.',
    openHostRoom: 'Open Host Room',
    loopbackHint: (err) =>
      `Loopback access only (127.0.0.1). Phones on Wi-Fi still require the QR link${err ? ` (${err})` : ''}.`,
    retryConnection: 'Retry Connection',
    sessionEndedTitle: 'Session Ended',
    sessionEndedFallback:
      'The host laptop closed this KirimLAN session. All tokens, PINs, and temporary transfer states have been wiped.',
    checkAgain: 'Check Again',
  },
  preview: {
    imageErrorTitle: 'Could not display image preview',
    imageErrorBody:
      'This image format may not be supported by your browser. Download the original file to view it locally.',
    loadingImage: 'Loading image preview...',
    imageZoomHint: 'Click image to switch between fit and 1:1 actual size.',
    fitToView: 'Fit to view',
    zoomActual: '1:1 Zoom',
    videoErrorTitle: 'Video codec not supported inline',
    videoErrorBody:
      'Your browser cannot decode this video format directly. Download the file to play it in a local media player.',
    audioFileFallback: 'Audio file',
    audioError: 'Your browser could not play this audio format inline.',
    pdfMobileHint:
      'On mobile Safari or Chrome, opening the PDF directly in a new tab gives full native zoom and scrolling.',
    openPdfNewTab: 'Open PDF in new tab',
    loadingText: 'Loading text preview...',
    textErrorTitle: 'Could not load text preview',
    textFetchFailed: (status) => `Preview request failed (${status}).`,
    textLoadErrorFallback: 'Unable to load text preview from host.',
    linesCount: (count) => `${count} ${count === 1 ? 'line' : 'lines'}`,
    truncatedBadge: 'Preview truncated for speed. Download for the complete file.',
    wrapOn: 'Wrap: On',
    wrapOff: 'Wrap: Off',
    copyText: 'Copy text',
    copied: 'Copied',
    emptyFile: 'This file is empty.',
    unsupportedTitle: 'Preview not available',
    unsupportedBody:
      'This binary format cannot be previewed in the browser. Download the file to open it on your device.',
    binaryFileFallback: 'Binary file',
    extFileLabel: (ext) => `${ext.toUpperCase()} file`,
    genericFileLabel: 'File',
    openInNewTab: 'Open in new tab',
    openInNewTabAriaLabel: (name) => `Open ${name} in new tab`,
    downloadAriaLabel: (name) => `Download ${name}`,
    closeAriaLabel: 'Close preview',
  },
  deviceGuide: {
    sectionAriaLabel: 'Device connection guide',
    dialogTitle: 'Device Connection Guide',
    dialogDescription:
      'Pair phones and laptops over local Wi-Fi without cloud accounts or cables.',
    closeDialogAriaLabel: 'Close device guide',
    selectTitle: 'Select a device for setup steps',
    selectSubtitle: 'Choose any phone or computer to view local Wi-Fi pairing instructions.',
    supportedDevicesAriaLabel: 'Supported devices',
    thisDeviceBadge: 'This device',
    allDevices: 'All devices',
    switchTablistAriaLabel: 'Switch device guide',
  },
  deviceGuides: EN_DEVICE_GUIDES,
  deviceGuidesById: indexGuides(EN_DEVICE_GUIDES),
  toasts: {
    fileReady: enFileReady,
    clipboardFrom: (sender) => `Clipboard from ${sender}`,
    copiedToClipboard: 'Copied to clipboard',
    copyAutoFailed: 'Could not copy automatically.',
    peerJoined: enPeerJoined,
    peerLeft: enPeerLeft,
    canceledTransfer: (name) => `Canceled ${name}`,
    uploadFailed: (name) => `Failed to upload ${name}`,
    transferAlreadyDone: 'Transfer already completed or canceled.',
    restoredFile: enRestoredFile,
    restoreFileFailed: 'Failed to restore file',
    removedFile: enRemovedFile,
    removeFileFailed: 'Failed to remove file',
    wsReconnecting: 'WebSocket is reconnecting. Please try again.',
    restoredClipboard: 'Restored clipboard history',
    removedClipboardSnippet: 'Removed clipboard snippet',
    clearedClipboardHistory: 'Cleared clipboard history',
    pinEnabledToast: enPinEnabledToast,
    pinDisabledToast: '4-Digit PIN disabled',
    pinUpdateFailed: 'Failed to update PIN',
    newPinToast: enNewPinToast,
    pinRegenFailed: 'Failed to regenerate PIN',
    ephemeralEnabledToast: 'Ephemeral Mode enabled (received files will delete on exit)',
    ephemeralDisabledToast: 'Ephemeral Mode disabled',
    ephemeralToggleFailed: 'Failed to toggle Ephemeral Mode',
    qrUpdatedToast: enQrUpdatedToast,
    interfaceSwitchFailed: 'Failed to switch network interface',
    endSessionFailed: 'Failed to end session',
  },
  notifications: {
    sessionEndedTitle: 'KirimLAN Session Ended',
    fileReceivedTitle: 'File Received',
    fileReceivedBody: (name, size, uploader) => `${name} (${size}) from ${uploader}`,
    clipboardTitle: 'New Shared Clipboard',
    deviceConnectedTitle: 'Device Connected',
    deviceConnectedBody: (label) => `${label} joined your KirimLAN room`,
  },
  errors: {
    hostUnreachable: 'Could not reach the KirimLAN host server.',
    hostUnreachableWifi: 'Unable to reach the KirimLAN host server. Check your Wi-Fi connection.',
    claimHostFailed: 'Failed to open local host room.',
    verifyPinError: 'Connection error while verifying PIN.',
    sessionEndedCleanly:
      'Session ended cleanly. Tokens, PIN, and incomplete transfers have been wiped.',
  },
  devicesConnected: enDevicesConnected,
  entriesCount: enEntriesCount,
  remaining: enRemaining,
  retryIn: enRetryIn,
  fileReady: enFileReady,
  removedFile: enRemovedFile,
  restoredFile: enRestoredFile,
  peerJoined: enPeerJoined,
  peerLeft: enPeerLeft,
  pinEnabledToast: enPinEnabledToast,
  newPinToast: enNewPinToast,
  qrUpdatedToast: enQrUpdatedToast,
  relativeTime: (isoDate) => formatRelativeTimeLocalized(isoDate, 'en'),
  eta: (seconds) => formatETALocalized(seconds, 'en'),
};

const idDevicesConnected = (n: number) =>
  n === 0 ? 'Belum ada device nyambung' : `${n} device nyambung`;
const idEntriesCount = (n: number) => `${n} file`;
const idRemaining = (eta: string) =>
  eta === 'Dikit lagi...' || eta === 'Finishing...' ? 'Dikit lagi...' : `Sisa ${eta}`;
const idTimeLeft = (eta: string) =>
  eta === 'Dikit lagi...' || eta === 'Finishing...' ? 'dikit lagi' : `sisa ${eta}`;
const idRetryIn = (seconds: number) =>
  `Kebanyakan salah masukin PIN nih. Coba lagi dalam ${seconds} dtk ya.`;
const idFileReady = (name: string) => `File siap: ${name}`;
const idRemovedFile = (name: string) => `${name} udah dihapus`;
const idRestoredFile = (name: string) => `${name} berhasil dibalikin!`;
const idPeerJoined = (label: string) => `${label} baru aja join room`;
const idPeerLeft = (label: string) => `${label} baru keluar dari room`;
const idPinEnabledToast = (pin: string) => `PIN 4 digit aktif (${pin})`;
const idNewPinToast = (pin: string) => `PIN baru udah jadi: ${pin}`;
const idQrUpdatedToast = (ip: string) => `QR udah di-update ke ${ip}`;

const ID_DICT: Translations = {
  locale: 'id',
  common: {
    appName: 'KirimLAN',
    copy: 'Salin',
    copied: 'Kesalin!',
    cancel: 'Batal',
    undo: 'Balikin',
    retry: 'Coba Lagi',
    close: 'Tutup',
    open: 'Buka',
    download: 'Unduh',
    downloadFile: 'Unduh File',
    remove: 'Hapus',
    preview: 'Preview',
    clear: 'Bersihin',
    send: 'Kirim',
    localLan: 'LAN Lokal',
    ephemeralMode: 'Mode Auto-Hapus',
    roleLabel: (role) => role,
  },
  langToggle: {
    groupAriaLabel: 'Pilih bahasa',
    switchToEnglish: 'Ganti bahasa ke English',
    switchToIndonesian: 'Ganti bahasa ke Bahasa Indonesia',
    compactAriaLabel: 'Bahasa: Indonesia. Klik buat ganti ke English',
    compactTitle: 'Ganti ke English',
  },
  themeToggle: {
    switchToLight: 'Pindah ke mode terang',
    switchToDark: 'Pindah ke mode gelap',
  },
  loading: {
    connectingRoom: 'Lagi nyambung ke room KirimLAN lokal...',
  },
  header: {
    localLan: 'LAN Lokal',
    pair: 'Connect',
    pairAriaLabel: 'Buka QR pairing & daftar device nyambung',
    guide: 'Panduan',
    guideAriaLabel: 'Buka panduan cara connect device',
    guideTitle: 'Panduan cara connect device',
    endSession: 'Tutup Sesi',
    endSessionAriaLabel: 'Tutup sesi',
    reconnectingBanner: 'Koneksi sempet putus nih. Lagi coba nyambung lagi lewat LAN...',
    retryNow: 'Coba sekarang',
  },
  mobileTabs: {
    tablistAriaLabel: 'Menu room',
    files: 'File',
    clipboard: 'Clipboard',
  },
  devices: {
    devicesConnected: idDevicesConnected,
    triggerAriaLabel: (n) => `Lihat device yang nyambung (${idDevicesConnected(n)})`,
    title: (n) => `Device Nyambung (${n})`,
    empty: 'Belum ada device lain yang join nih.',
    joined: (rel) => `Join ${rel}`,
    unknownDevice: 'Satu device',
  },
  soundNotify: {
    groupAriaLabel: 'Kontrol suara & notifikasi',
    muteSound: 'Matiin efek suara',
    enableSound: 'Nyalain efek suara',
    disableNotify: 'Matiin notif browser',
    enableNotify: 'Nyalain notif browser',
    notifyBlockedLabel: 'Notif browser lagi diblokir di setelan situs',
    notifyHttpLabel: 'Notif browser belum support di HTTP lokal',
    toastMuted: 'Notif browser dimatiin',
    toastEnabled: 'Notif browser aktif!',
    toastDenied: 'Notifnya masih diblokir di setelan browser nih.',
    toastRequiresHttps:
      'Notif browser cuma jalan di HTTPS atau localhost. Tenang, efek suara tetap bunyi kok di Wi-Fi lokal.',
    toastUnsupported: 'Browser ini belum support notif desktop nih.',
    toastDismissed: 'Izin notif barusan ditutup.',
  },
  activeTransfer: {
    sectionAriaLabel: 'Transfer Jalan',
    title: 'Transfer Jalan',
    standbyHeadline: 'Gas, siap kirim file!',
    standbyBadge: 'Standby',
    ephemeralHint: 'Mode Auto-Hapus aktif: file masuk langsung kehapus pas sesi ditutup',
    savingTo: 'Masuk ke',
    remaining: idRemaining,
    remainingFromSeconds: (seconds) => idRemaining(formatETALocalized(seconds, 'id')),
    progressAriaLabel: (name, percent) => `Lagi transfer ${name}: ${percent}%`,
    noActiveAriaLabel: 'Belum ada transfer jalan',
  },
  dropzone: {
    sectionAriaLabel: 'Upload file',
    inputAriaLabel: 'Pilih file buat di-upload',
    title: 'Drop file ke sini atau pilih manual',
    titleDragging: 'Lepas aja biar langsung ke-upload',
    subtitle: 'Semua tipe file gas aja',
    browseButton: 'Pilih File',
  },
  queue: {
    sectionAriaLabel: 'Antrean File',
    title: 'Antrean File',
    entriesCount: idEntriesCount,
    emptyTitle: 'Room masih kosong nih',
    emptyBody:
      'Drop file di atas atau klik Pilih File biar langsung kekirim ke device yang nyambung.',
    timeLeft: idTimeLeft,
    timeLeftFromSeconds: (seconds) => idTimeLeft(formatETALocalized(seconds, 'id')),
    progressAriaLabel: (name) => `Progres transfer ${name}`,
    previewAriaLabel: (name) => `Preview ${name}`,
    cancel: 'Batal',
    preview: 'Preview',
    download: 'Unduh',
    remove: 'Hapus',
    recentlyRemovedAriaLabel: 'File yang baru dihapus',
    recentlyRemoved: 'Baru aja dihapus',
    showingRemovedOf: (shown, total) => `Nampilin ${shown} dari ${total}`,
    undoRemovalAriaLabel: (name) => `Balikin file ${name}`,
    undo: 'Balikin',
  },
  clipboard: {
    sectionAriaLabel: 'Clipboard Bareng',
    title: 'Clipboard Bareng',
    statusLive: 'Sync real-time aman',
    statusReconnecting: 'Nyambungin lagi...',
    statusClosed: 'Sesi udah tutup',
    statusConnecting: 'Lagi nyambung...',
    inputSrLabel: 'Paste teks atau link biar ke-share ke semua device',
    inputPlaceholder: 'Paste teks atau link di sini biar langsung nyampe...',
    send: 'Kirim',
    recentTitle: 'Riwayat Clipboard',
    clear: 'Bersihin',
    undo: 'Balikin',
    undoFallbackLabel: 'Riwayat clipboard baru diubah',
    empty:
      'Belum ada teks yang dibagiin nih. Paste link atau catatan di atas biar langsung nyampe ke semua device.',
    open: 'Buka',
    copy: 'Salin',
    copied: 'Kesalin!',
    deleteItemAriaLabel: 'Hapus item clipboard',
    toastTooLong: 'Teksnya kepanjangan nih, mentok 64 KB per item ya.',
    toastReconnecting: 'Koneksi lagi nyambung ulang, coba bentar lagi ya.',
    toastCopied: 'Udah kesalin ke clipboard!',
    toastCopyFailed: 'Gagal salin otomatis. Coba blok terus salin manual ya.',
  },
  pairing: {
    asideAriaLabel: 'Pairing device & pengaturan keamanan',
    title: 'Connect Device',
    readyToPair: 'Siap scan',
    copyUrlAriaLabel: 'Salin link pairing',
    copyUrl: 'Salin Link',
    copiedUrl: 'Link Kesalin!',
    toastUrlCopied: 'Link pairing udah kesalin!',
    toastUrlCopyFailed: 'Gagal nyalin link pairing',
    connectionGuide: 'Cara connect',
    networkTitle: 'Jaringan',
    selectInterfaceAriaLabel: 'Pilih jaringan lokal yang aktif',
    detectingNetwork: 'Lagi cek jaringan...',
    localInterfaceActive: 'Jaringan lokal aktif',
    pinTitle: 'PIN 4 Digit',
    pinSwitchAriaLabel: 'Wajibin PIN 4 digit buat device baru',
    activePinAriaLabel: (pin) => `PIN aktif ${pin}`,
    regenerate: 'Acak Lagi',
    pinOffHint:
      'Scan QR langsung masuk lagi aktif. Nyalain PIN kalau lagi di Wi-Fi publik biar makin aman.',
    ephemeralTitle: 'Mode Auto-Hapus',
    ephemeralSwitchAriaLabel:
      'Nyalain Mode Auto-Hapus biar file otomatis kehapus pas sesi ditutup',
    ephemeralSubtitle: 'File masuk otomatis kehapus pas sesi ditutup',
  },
  drawer: {
    hostTitle: 'Pairing & Kontrol Sesi',
    peerTitle: 'Info Room & Device Nyambung',
    closeAriaLabel: 'Tutup panel sesi',
    srDescription:
      'Kode QR pairing, pengaturan jaringan lokal, dan daftar device yang nyambung di room KirimLAN ini.',
    connectedViaWifi: 'Nyambung lewat Wi-Fi Lokal',
    peerStreamInfo: (ephemeral, saveDir) =>
      `File yang kamu upload langsung masuk ke laptop host (${ephemeral ? 'Mode Auto-Hapus aktif' : saveDir}).`,
    pinProtectionLabel: 'Proteksi PIN:',
    pinEnabled: 'Aktif',
    pinOff: 'Mati',
    connectionGuide: 'Cara connect',
  },
  endSession: {
    title: 'Mau tutup sesi KirimLAN ini?',
    description:
      'Semua device yang lagi nyambung bakal keputus, token & PIN hangus, dan transfer yang belum kelar bakal dibatalin.',
    ephemeralWarning:
      'Mode Auto-Hapus lagi AKTIF: semua file yang masuk selama sesi ini bakal kehapus permanen pas ditutup.',
    keepRunning: 'Lanjut Aja',
    confirm: 'Tutup Sesi',
  },
  pinGate: {
    helpButton: 'Butuh panduan connect tiap device?',
    enterPinTitle: 'Masukin PIN 4 Digit',
    enterPinBody:
      'Cek layar KirimLAN di laptop host, terus masukin 4 digit kode PIN buat join room ini.',
    pinDigitAriaLabel: (idx) => `Digit PIN ke-${idx}`,
    retryIn: idRetryIn,
    joinSession: 'Gas Masuk',
    openLocalHostTitle: 'Buka Host Room Lokal',
    scanQrTitle: 'Scan QR Buat Connect',
    openLocalHostBody:
      'Kamu lagi buka KirimLAN langsung dari laptop host nih. Masuk ke Host Room buat liat QR pairing, kirim file, dan atur keamanan PIN.',
    missingTokenFallback:
      'Room lokal ini butuh link pairing yang valid. Scan dulu QR yang tampil di layar laptop host atau terminal ya.',
    openHostRoom: 'Masuk Host Room',
    loopbackHint: (err) =>
      `Khusus akses lokal di laptop ini (127.0.0.1). HP di Wi-Fi tetap butuh scan QR${err ? ` (${err})` : ''}.`,
    retryConnection: 'Coba Nyambung Lagi',
    sessionEndedTitle: 'Sesi Udah Beres',
    sessionEndedFallback:
      'Laptop host udah nutup sesi KirimLAN ini. Semua token, PIN, dan transfer sementara udah dibersihin.',
    checkAgain: 'Cek Lagi',
  },
  preview: {
    imageErrorTitle: 'Preview gambar gagal kebuka nih',
    imageErrorBody:
      'Format gambar ini kayaknya belum ke-support browser kamu. Unduh aja file aslinya buat dibuka langsung.',
    loadingImage: 'Lagi muat gambar...',
    imageZoomHint: 'Klik gambar buat ganti antara pas layar atau zoom 1:1.',
    fitToView: 'Pasin layar',
    zoomActual: 'Zoom 1:1',
    videoErrorTitle: 'Codec video belum support diputar langsung',
    videoErrorBody:
      'Browser kamu belum bisa muter format video ini langsung. Unduh aja biar bisa diputar di media player biasa.',
    audioFileFallback: 'File audio',
    audioError: 'Browser kamu belum bisa muter format audio ini langsung.',
    pdfMobileHint:
      'Kalau lagi di HP (Safari/Chrome), buka PDF di tab baru biar zoom dan scroll-nya lebih mulus.',
    openPdfNewTab: 'Buka PDF di tab baru',
    loadingText: 'Lagi muat teks...',
    textErrorTitle: 'Gagal muat preview teks',
    textFetchFailed: (status) => `Gagal ambil preview (${status}).`,
    textLoadErrorFallback: 'Belum bisa ambil preview teks dari host.',
    linesCount: (count) => `${count} baris`,
    truncatedBadge: 'Preview dipotong biar ngebut. Unduh buat lihat isi lengkapnya.',
    wrapOn: 'Wrap: Aktif',
    wrapOff: 'Wrap: Mati',
    copyText: 'Salin teks',
    copied: 'Kesalin!',
    emptyFile: 'File ini kosong isinya.',
    unsupportedTitle: 'Preview belum tersedia',
    unsupportedBody:
      'Format file biner ini nggak bisa di-preview di browser. Unduh aja buat dibuka langsung di device kamu.',
    binaryFileFallback: 'File biner',
    extFileLabel: (ext) => `File ${ext.toUpperCase()}`,
    genericFileLabel: 'File',
    openInNewTab: 'Buka di tab baru',
    openInNewTabAriaLabel: (name) => `Buka ${name} di tab baru`,
    downloadAriaLabel: (name) => `Unduh ${name}`,
    closeAriaLabel: 'Tutup preview',
  },
  deviceGuide: {
    sectionAriaLabel: 'Panduan cara connect device',
    dialogTitle: 'Panduan Cara Connect',
    dialogDescription:
      'Connect HP sama laptop lewat Wi-Fi lokal aja, tanpa login cloud, tanpa kabel.',
    closeDialogAriaLabel: 'Tutup panduan',
    selectTitle: 'Pilih device biar lihat step-nya',
    selectSubtitle:
      'Klik HP atau laptop yang lagi dipakai buat panduan connect Wi-Fi lokal.',
    supportedDevicesAriaLabel: 'Daftar device yang didukung',
    thisDeviceBadge: 'Device ini',
    allDevices: 'Semua device',
    switchTablistAriaLabel: 'Ganti panduan device',
  },
  deviceGuides: ID_DEVICE_GUIDES,
  deviceGuidesById: indexGuides(ID_DEVICE_GUIDES),
  toasts: {
    fileReady: idFileReady,
    clipboardFrom: (sender) => `Clipboard dari ${sender}`,
    copiedToClipboard: 'Udah kesalin ke clipboard!',
    copyAutoFailed: 'Gagal salin otomatis nih.',
    peerJoined: idPeerJoined,
    peerLeft: idPeerLeft,
    canceledTransfer: (name) => `Transfer ${name} dibatalin`,
    uploadFailed: (name) => `Gagal upload ${name}`,
    transferAlreadyDone: 'Transfernya udah kelar atau keburu dibatalin.',
    restoredFile: idRestoredFile,
    restoreFileFailed: 'Gagal balikin file',
    removedFile: idRemovedFile,
    removeFileFailed: 'Gagal hapus file',
    wsReconnecting: 'Koneksi lagi nyambung ulang, coba bentar lagi ya.',
    restoredClipboard: 'Riwayat clipboard udah balik!',
    removedClipboardSnippet: 'Item clipboard dihapus',
    clearedClipboardHistory: 'Riwayat clipboard dibersihin',
    pinEnabledToast: idPinEnabledToast,
    pinDisabledToast: 'PIN 4 digit dimatiin',
    pinUpdateFailed: 'Gagal ngubah PIN',
    newPinToast: idNewPinToast,
    pinRegenFailed: 'Gagal acak PIN baru',
    ephemeralEnabledToast:
      'Mode Auto-Hapus aktif (file masuk otomatis kehapus pas tutup sesi)',
    ephemeralDisabledToast: 'Mode Auto-Hapus dimatiin',
    ephemeralToggleFailed: 'Gagal ngubah Mode Auto-Hapus',
    qrUpdatedToast: idQrUpdatedToast,
    interfaceSwitchFailed: 'Gagal pindah jaringan',
    endSessionFailed: 'Gagal nutup sesi',
  },
  notifications: {
    sessionEndedTitle: 'Sesi KirimLAN Udah Tutup',
    fileReceivedTitle: 'Ada File Masuk',
    fileReceivedBody: (name, size, uploader) => `${name} (${size}) dari ${uploader}`,
    clipboardTitle: 'Clipboard Baru Masuk',
    deviceConnectedTitle: 'Device Baru Nyambung',
    deviceConnectedBody: (label) => `${label} baru join ke room KirimLAN kamu`,
  },
  errors: {
    hostUnreachable: 'Server host KirimLAN belum nyaut nih.',
    hostUnreachableWifi:
      'Gagal nyambung ke server KirimLAN. Coba cek koneksi Wi-Fi kamu ya.',
    claimHostFailed: 'Gagal buka Host Room lokal.',
    verifyPinError: 'Koneksi keganggu pas ngecek PIN.',
    sessionEndedCleanly:
      'Sesi udah ditutup bersih. Semua token, PIN, dan transfer yang belum kelar udah dihapus.',
  },
  devicesConnected: idDevicesConnected,
  entriesCount: idEntriesCount,
  remaining: idRemaining,
  retryIn: idRetryIn,
  fileReady: idFileReady,
  removedFile: idRemovedFile,
  restoredFile: idRestoredFile,
  peerJoined: idPeerJoined,
  peerLeft: idPeerLeft,
  pinEnabledToast: idPinEnabledToast,
  newPinToast: idNewPinToast,
  qrUpdatedToast: idQrUpdatedToast,
  relativeTime: (isoDate) => formatRelativeTimeLocalized(isoDate, 'id'),
  eta: (seconds) => formatETALocalized(seconds, 'id'),
};

const DICTIONARIES: Record<Locale, Translations> = {
  en: EN_DICT,
  id: ID_DICT,
};

export interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  dict: Translations;
}

const I18nContext = React.createContext<I18nContextValue>({
  locale: 'en',
  setLocale: () => {},
  toggleLocale: () => {},
  dict: EN_DICT,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = React.useState<Locale>(readStoredLocale);

  React.useEffect(() => {
    document.documentElement.lang = locale;
    try {
      localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      // Ignore storage restriction errors.
    }
  }, [locale]);

  React.useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && (e.newValue === 'en' || e.newValue === 'id')) {
        setLocaleState(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setLocale = React.useCallback((next: Locale) => {
    setLocaleState(next);
  }, []);

  const toggleLocale = React.useCallback(() => {
    setLocaleState((prev) => (prev === 'en' ? 'id' : 'en'));
  }, []);

  const value = React.useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      toggleLocale,
      dict: DICTIONARIES[locale],
    }),
    [locale, setLocale, toggleLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return React.useContext(I18nContext);
}

export interface LangToggleProps {
  className?: string;
  onToggleSound?: () => void;
}

/**
 * Compact tactile 40px language control matching DESIGN.md.
 * Renders an EN | ID segmented pill on sm+ viewports and a single 40x40 toggle on narrow mobile viewports.
 */
export function LangToggle({ className, onToggleSound }: LangToggleProps) {
  const { locale, setLocale, toggleLocale, dict } = useI18n();

  const handleSelect = (next: Locale) => {
    if (next === locale) return;
    onToggleSound?.();
    setLocale(next);
  };

  const handleCompactToggle = () => {
    onToggleSound?.();
    toggleLocale();
  };

  return (
    <div className={cn('inline-flex shrink-0 items-center', className)}>
      {/* Narrow mobile compact 40px toggle to keep 390px header overflow-free */}
      <button
        type="button"
        onClick={handleCompactToggle}
        aria-label={dict.langToggle.compactAriaLabel}
        title={dict.langToggle.compactTitle}
        data-locale={locale}
        className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-[11px] border border-[var(--border-control)] bg-[var(--bg-surface)] text-[12.5px] font-bold tracking-[0.02em] text-[var(--text-primary)] shadow-[var(--shadow-control)] select-none transition-[background-color,border-color,color,transform] duration-150 hover:border-[var(--border-dashed)] hover:bg-[var(--bg-inset)] active:scale-[0.98] sm:hidden"
      >
        {locale.toUpperCase()}
      </button>

      {/* Desktop & tablet crisp EN | ID segmented pill */}
      <div
        role="group"
        aria-label={dict.langToggle.groupAriaLabel}
        data-locale={locale}
        className="hidden h-[40px] items-center gap-0.5 rounded-[11px] border border-[var(--border-control)] bg-[var(--bg-surface)] p-[3px] shadow-[var(--shadow-control)] select-none sm:inline-flex"
      >
        <button
          type="button"
          aria-pressed={locale === 'en'}
          aria-label={dict.langToggle.switchToEnglish}
          onClick={() => handleSelect('en')}
          className={cn(
            'inline-flex h-[32px] min-w-[32px] items-center justify-center rounded-[8px] px-2 text-[12.5px] font-bold tracking-[0.02em] transition-[background-color,color,transform] duration-150 active:scale-[0.97]',
            locale === 'en'
              ? 'bg-[var(--text-primary)] text-[var(--bg-surface)] shadow-[0_1px_2px_rgba(0,0,0,0.12)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-inset)] hover:text-[var(--text-primary)]',
          )}
        >
          EN
        </button>
        <button
          type="button"
          aria-pressed={locale === 'id'}
          aria-label={dict.langToggle.switchToIndonesian}
          onClick={() => handleSelect('id')}
          className={cn(
            'inline-flex h-[32px] min-w-[32px] items-center justify-center rounded-[8px] px-2 text-[12.5px] font-bold tracking-[0.02em] transition-[background-color,color,transform] duration-150 active:scale-[0.97]',
            locale === 'id'
              ? 'bg-[var(--text-primary)] text-[var(--bg-surface)] shadow-[0_1px_2px_rgba(0,0,0,0.12)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-inset)] hover:text-[var(--text-primary)]',
          )}
        >
          ID
        </button>
      </div>
    </div>
  );
}
