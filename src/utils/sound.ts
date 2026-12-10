const MUTE_KEY = 'pinpoint_muted_v1';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === 'true';
    } catch {
      this.muted = false;
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(next: boolean): void {
    this.muted = next;
    try {
      localStorage.setItem(MUTE_KEY, String(next));
    } catch {
      // ignore storage errors
    }
  }

  toggleMute(): boolean {
    const next = !this.muted;
    this.setMuted(next);
    if (!next) {
      this.playClick();
    }
    return next;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private vibrate(pattern: number | number[]): void {
    if (this.muted) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // unsupported
      }
    }
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.08,
    delaySec = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.015);
  }

  playClick(): void {
    this.playTone(540, 0.045, 'triangle', 0.04);
  }

  playCorrectFirst(): void {
    this.playTone(660, 0.09, 'sine', 0.08, 0);
    this.playTone(880, 0.13, 'sine', 0.075, 0.045);
    this.vibrate(12);
  }

  playCorrectRetry(): void {
    this.playTone(520, 0.09, 'triangle', 0.07, 0);
    this.playTone(640, 0.11, 'triangle', 0.06, 0.045);
    this.vibrate(10);
  }

  playMiss(): void {
    this.playTone(210, 0.12, 'sawtooth', 0.055, 0);
    this.playTone(170, 0.14, 'triangle', 0.055, 0.05);
    this.vibrate([18, 25, 18]);
  }

  playReveal(): void {
    this.playTone(300, 0.11, 'sine', 0.06, 0);
    this.playTone(240, 0.16, 'sine', 0.06, 0.07);
    this.vibrate([25, 30, 35]);
  }

  playCountdownTick(go = false): void {
    if (go) {
      this.playTone(880, 0.2, 'sine', 0.09, 0);
      this.vibrate(25);
    } else {
      this.playTone(440, 0.09, 'sine', 0.06, 0);
      this.vibrate(10);
    }
  }

  playFinish(): void {
    this.playTone(523.25, 0.14, 'sine', 0.08, 0);
    this.playTone(659.25, 0.14, 'sine', 0.08, 0.08);
    this.playTone(783.99, 0.18, 'sine', 0.085, 0.16);
    this.playTone(1046.5, 0.28, 'sine', 0.09, 0.25);
    this.vibrate([15, 30, 25]);
  }
}

export const soundEngine = new SoundEngine();
