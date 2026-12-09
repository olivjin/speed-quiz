class SoundEffects {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.12,
    delay = 0
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  flip(enabled: boolean) {
    if (!enabled) return;
    this.playTone(520, 0.08, 'triangle', 0.1, 0);
    this.playTone(740, 0.09, 'triangle', 0.08, 0.04);
  }

  tick(enabled: boolean, urgent = false) {
    if (!enabled) return;
    if (urgent) {
      this.playTone(880, 0.07, 'square', 0.07, 0);
    } else {
      this.playTone(620, 0.04, 'sine', 0.05, 0);
    }
  }

  correct(enabled: boolean) {
    if (!enabled) return;
    this.playTone(523.25, 0.14, 'triangle', 0.14, 0);
    this.playTone(659.25, 0.14, 'triangle', 0.14, 0.09);
    this.playTone(783.99, 0.28, 'triangle', 0.16, 0.18);
  }

  reveal(enabled: boolean) {
    if (!enabled) return;
    this.playTone(440, 0.12, 'sine', 0.12, 0);
    this.playTone(554.37, 0.18, 'sine', 0.12, 0.08);
  }

  timeout(enabled: boolean) {
    if (!enabled) return;
    this.playTone(300, 0.18, 'sawtooth', 0.08, 0);
    this.playTone(220, 0.3, 'sawtooth', 0.08, 0.16);
  }
}

export const soundFx = new SoundEffects();
