export type SoundEffect = 'join' | 'file' | 'clipboard' | 'copy' | 'pin' | 'alert' | 'click';

const SOUND_STORAGE_KEY = 'kirimlan-sound';
const STALE_RESUME_WINDOW_MS = 400;

interface ToneSpec {
  freq: number;
  endFreq?: number;
  type: OscillatorType;
  offset: number;
  duration: number;
  attack: number;
  peakGain: number;
}

type AudioContextCtor = typeof AudioContext;

let audioCtx: AudioContext | null = null;
let fallbackEnabled: boolean | null = null;

function getAudioContextConstructor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function getAudioContext(): AudioContext | null {
  if (audioCtx && audioCtx.state !== 'closed') {
    return audioCtx;
  }
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;
  try {
    audioCtx = new Ctor();
    return audioCtx;
  } catch {
    return null;
  }
}

export function isSoundEnabled(): boolean {
  try {
    const stored = localStorage.getItem(SOUND_STORAGE_KEY);
    if (stored === 'false') return false;
    if (stored === 'true') return true;
    return fallbackEnabled ?? true;
  } catch {
    return fallbackEnabled ?? true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  fallbackEnabled = enabled;
  try {
    localStorage.setItem(SOUND_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage restriction errors in private browsing or restricted contexts.
  }
}

function scheduleTone(ctx: AudioContext, baseTime: number, spec: ToneSpec): void {
  const start = baseTime + spec.offset;
  const end = start + spec.duration;
  const attackEnd = Math.min(start + spec.attack, end - 0.004);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = spec.type;
  osc.frequency.setValueAtTime(spec.freq, start);
  if (spec.endFreq !== undefined && spec.endFreq !== spec.freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, spec.endFreq), end);
  }

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(spec.peakGain, attackEnd);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.onended = () => {
    try {
      osc.disconnect();
      gain.disconnect();
    } catch {
      // Ignore disconnect errors on already-cleaned nodes.
    }
  };

  osc.start(start);
  osc.stop(end + 0.01);
}

function getEffectTones(effect: SoundEffect): ToneSpec[] {
  switch (effect) {
    case 'join':
      // Gentle rising two-note chime: E5 -> A5
      return [
        { freq: 659.25, type: 'sine', offset: 0, duration: 0.14, attack: 0.008, peakGain: 0.1 },
        { freq: 880.0, type: 'sine', offset: 0.085, duration: 0.19, attack: 0.008, peakGain: 0.11 },
      ];

    case 'file':
      // Warm crisp completion arpeggio: C5 -> E5 -> G5
      return [
        { freq: 523.25, type: 'triangle', offset: 0, duration: 0.15, attack: 0.008, peakGain: 0.09 },
        { freq: 659.25, type: 'triangle', offset: 0.07, duration: 0.17, attack: 0.008, peakGain: 0.1 },
        { freq: 783.99, type: 'sine', offset: 0.14, duration: 0.24, attack: 0.01, peakGain: 0.12 },
      ];

    case 'clipboard':
      // Light quick marimba tap centered on G5
      return [
        { freq: 810, endFreq: 783.99, type: 'triangle', offset: 0, duration: 0.09, attack: 0.004, peakGain: 0.11 },
        { freq: 1567.98, type: 'sine', offset: 0, duration: 0.045, attack: 0.003, peakGain: 0.03 },
      ];

    case 'copy':
      // Ultra-crisp 40ms micro tactile click
      return [
        { freq: 1318.5, endFreq: 1046.5, type: 'sine', offset: 0, duration: 0.04, attack: 0.003, peakGain: 0.09 },
      ];

    case 'pin':
      // Clean double mechanical tick
      return [
        { freq: 960, endFreq: 720, type: 'triangle', offset: 0, duration: 0.026, attack: 0.002, peakGain: 0.09 },
        { freq: 1180, endFreq: 880, type: 'triangle', offset: 0.055, duration: 0.028, attack: 0.002, peakGain: 0.095 },
      ];

    case 'click':
      // Subtle 25ms soft switch tick
      return [
        { freq: 860, endFreq: 620, type: 'triangle', offset: 0, duration: 0.025, attack: 0.002, peakGain: 0.085 },
      ];

    case 'alert':
      // Calm soft descending tone for cancel, error, or session end
      return [
        { freq: 587.33, type: 'sine', offset: 0, duration: 0.14, attack: 0.01, peakGain: 0.1 },
        { freq: 440.0, type: 'sine', offset: 0.105, duration: 0.21, attack: 0.01, peakGain: 0.11 },
      ];
  }
}

function synthesize(ctx: AudioContext, effect: SoundEffect): void {
  try {
    const now = ctx.currentTime + 0.005;
    const tones = getEffectTones(effect);
    for (const tone of tones) {
      scheduleTone(ctx, now, tone);
    }
  } catch {
    // Never throw from optional audio feedback.
  }
}

export function playSound(effect: SoundEffect): void {
  if (!isSoundEnabled()) return;

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    if (ctx.state === 'running') {
      synthesize(ctx, effect);
      return;
    }

    if (ctx.state === 'suspended') {
      const requestedAt = Date.now();
      void ctx
        .resume()
        .then(() => {
          if (ctx.state === 'running' && Date.now() - requestedAt < STALE_RESUME_WINDOW_MS) {
            synthesize(ctx, effect);
          }
        })
        .catch(() => {
          // Autoplay blocked before first user interaction; ignore silently.
        });
    }
  } catch {
    // Never throw if AudioContext fails in restricted browser environments.
  }
}
