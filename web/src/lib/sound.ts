const MUTE_KEY = 'spineless_muted';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean;

  constructor() {
    this.muted = typeof window !== 'undefined' && localStorage.getItem(MUTE_KEY) === 'true';
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(next: boolean): void {
    this.muted = next;
    if (typeof window !== 'undefined') {
      localStorage.setItem(MUTE_KEY, String(next));
    }
  }

  private playTone(freq: number, durationMs: number, type: OscillatorType = 'square'): void {
    if (this.muted || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = 0.04;
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    const now = this.ctx.currentTime;
    osc.start(now);
    osc.stop(now + durationMs / 1000);
  }

  click(): void {
    this.playTone(520, 45, 'square');
  }

  damage(): void {
    this.playTone(220, 90, 'sawtooth');
    setTimeout(() => this.playTone(140, 120, 'sawtooth'), 80);
  }

  unlock(): void {
    this.playTone(440, 60, 'square');
    setTimeout(() => this.playTone(660, 60, 'square'), 65);
    setTimeout(() => this.playTone(880, 120, 'square'), 130);
  }
}

export const sfx = new SoundEngine();
