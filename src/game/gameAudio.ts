// Lightweight procedural Web Audio synthesizer for soft Otsimo-friendly game SFX

class GameSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(nextMuted: boolean): void {
    this.muted = nextMuted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.12,
    delay = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const jitter = 1 + (Math.random() * 0.12 - 0.06);
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd * jitter), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playJump(): void {
    this.playTone(310, 560, 0.14, 'sine', 0.11);
  }

  public playDoubleJump(): void {
    this.playTone(460, 790, 0.15, 'triangle', 0.1);
  }

  public playLand(): void {
    this.playTone(150, 82, 0.08, 'sine', 0.07);
  }

  public playDash(): void {
    this.playTone(260, 420, 0.11, 'triangle', 0.08);
  }

  public playSpring(): void {
    this.playTone(220, 740, 0.24, 'sine', 0.14);
    this.playTone(440, 920, 0.18, 'triangle', 0.07, 0.04);
  }

  public playCollectStar(): void {
    this.playTone(523.25, 523.25, 0.12, 'sine', 0.12, 0);
    this.playTone(659.25, 659.25, 0.14, 'sine', 0.12, 0.07);
    this.playTone(783.99, 880, 0.2, 'triangle', 0.1, 0.14);
  }

  public playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n, 0.22, 'triangle', 0.12, idx * 0.1);
    });
  }
}

export const gameSfx = new GameSoundEngine();
