// Procedural Web Audio API sound synthesizer — zero external audio files

class SoundSynth {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Ignore autoplay restriction until user gesture
      });
    }
    return this.ctx;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume = 0.08,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public boop(): void {
    const jitter = 0.92 + Math.random() * 0.16;
    this.playTone(300 * jitter, 520 * jitter, 0.12, 'sine', 0.09);
  }

  public jump(): void {
    this.playTone(210, 480, 0.18, 'triangle', 0.08);
  }

  public catchWater(): void {
    const jitter = 0.94 + Math.random() * 0.12;
    this.playTone(540 * jitter, 880 * jitter, 0.13, 'sine', 0.08);
    this.playTone(760 * jitter, 1120 * jitter, 0.11, 'sine', 0.045, 0.05);
  }

  public catchFiber(): void {
    this.playTone(523.25, 523.25, 0.12, 'triangle', 0.075, 0);
    this.playTone(659.25, 659.25, 0.12, 'triangle', 0.075, 0.05);
    this.playTone(783.99, 1046.5, 0.18, 'sine', 0.07, 0.1);
  }

  public dizzy(): void {
    this.playTone(440, 260, 0.16, 'sine', 0.06, 0);
    this.playTone(390, 210, 0.18, 'sine', 0.05, 0.09);
  }

  public hazardHit(): void {
    this.playTone(190, 82, 0.24, 'sawtooth', 0.075, 0);
    this.playTone(140, 68, 0.22, 'triangle', 0.06, 0.04);
  }

  public gameOver(): void {
    this.playTone(360, 310, 0.2, 'triangle', 0.08, 0);
    this.playTone(300, 240, 0.22, 'triangle', 0.08, 0.14);
    this.playTone(230, 145, 0.36, 'sine', 0.085, 0.28);
  }

  public dockTick(): void {
    this.playTone(420, 540, 0.04, 'sine', 0.025);
  }

  public laneSwitch(): void {
    this.playTone(310, 410, 0.06, 'sine', 0.045);
  }

  public slide(): void {
    this.playTone(320, 140, 0.16, 'triangle', 0.065);
  }

  public coin(): void {
    const jitter = 0.96 + Math.random() * 0.08;
    this.playTone(987.77 * jitter, 1318.51 * jitter, 0.1, 'sine', 0.065, 0);
    this.playTone(1318.51 * jitter, 1567.98 * jitter, 0.12, 'triangle', 0.035, 0.04);
  }

  public powerup(): void {
    this.playTone(440, 554.37, 0.11, 'triangle', 0.075, 0);
    this.playTone(554.37, 659.25, 0.11, 'triangle', 0.075, 0.07);
    this.playTone(659.25, 880, 0.2, 'sine', 0.08, 0.14);
  }

  public shieldBreak(): void {
    this.playTone(660, 260, 0.2, 'triangle', 0.085, 0);
    this.playTone(520, 180, 0.22, 'sine', 0.065, 0.05);
  }
}

export const soundSynth = new SoundSynth();
