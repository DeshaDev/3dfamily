/**
 * Procedural Web Audio cinema soundscape engine:
 * - Continuous filtered noise rain bed modulated by scene rain density
 * - Deep rolling thunderclaps synchronized with lightning timestamps
 * - Emotional cinematic piano/pad swell transitioning from stormy minor to warm major rescue
 * - Exposes a MediaStreamAudioDestinationNode so exported WebM videos include full cinema audio!
 */

export class CinemaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private mediaDest: MediaStreamAudioDestinationNode | null = null;
  private muted = false;
  private isPlaying = false;
  private firedThunders = new Set<string>();
  private lastChordShotIndex = -1;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      try {
        this.mediaDest = this.ctx.createMediaStreamDestination();
        this.masterGain.connect(this.mediaDest);
      } catch {
        this.mediaDest = null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public getAudioStream(): MediaStream | null {
    this.ensureContext();
    return this.mediaDest ? this.mediaDest.stream : null;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.08);
    }
  }

  public resetTriggers(): void {
    this.firedThunders.clear();
    this.lastChordShotIndex = -1;
  }

  public start(rainDensity: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.isPlaying = true;

    if (!this.rainSource) {
      // Generate 3 seconds of smooth pink-ish rain noise
      const sampleRate = ctx.sampleRate;
      const length = sampleRate * 3;
      const buffer = ctx.createBuffer(2, length, sampleRate);

      for (let ch = 0; ch < 2; ch++) {
        const out = buffer.getChannelData(ch);
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        let b3 = 0;
        let b4 = 0;
        let b5 = 0;
        let b6 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.969 * b2 + white * 0.153852;
          b3 = 0.8665 * b3 + white * 0.3104856;
          b4 = 0.55 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.016898;
          out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
          b6 = white * 0.115926;
        }
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1150;
      filter.Q.value = 0.48;

      const gain = ctx.createGain();
      gain.gain.value = 0.001;

      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      source.start();

      this.rainSource = source;
      this.rainFilter = filter;
      this.rainGain = gain;
    }

    this.updateRain(rainDensity);
  }

  public updateRain(rainDensity: number): void {
    if (!this.isPlaying || !this.ctx || !this.rainGain || !this.rainFilter) return;
    const now = this.ctx.currentTime;
    const targetGain = Math.min(0.45, Math.max(0.08, rainDensity * 0.24));
    const targetFreq = 850 + Math.min(1.5, rainDensity) * 750;
    this.rainGain.gain.setTargetAtTime(targetGain, now, 0.25);
    this.rainFilter.frequency.setTargetAtTime(targetFreq, now, 0.25);
  }

  public stop(): void {
    this.isPlaying = false;
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.12);
    }
  }

  public triggerThunderOnce(eventId: string, strength = 1): void {
    if (!this.isPlaying || this.firedThunders.has(eventId)) return;
    this.firedThunders.add(eventId);

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const duration = 2.6 + strength * 1.1;

    // Deep low-pass filtered rumble burst
    const len = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const white = Math.random() * 2 - 1;
        // Brown-noise integration for sub-bass rumble
        last = (last + 0.03 * white) / 1.03;
        // Double crack + long decaying roll
        const env =
          Math.exp(-t * 3.1) * (0.65 + 0.35 * Math.sin(t * 22 + ch * 1.4)) +
          Math.exp(-Math.pow((t - 0.14) / 0.04, 2)) * 0.55;
        data[i] = last * 5.2 * env * strength;
      }
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, now);
    lp.frequency.exponentialRampToValueAtTime(75, now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.95 * strength, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(lp);
    lp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  /**
   * Plays a gentle cinematic emotional pad chord when transitioning between shots:
   * Shots 0-2: tender melancholic D-minor / Bb-maj7 / G-minor
   * Shot 3 (Rescue): warm uplifting F-major / C-add9 resolution!
   */
  public triggerShotScoreOnce(shotIndex: number): void {
    if (!this.isPlaying || this.lastChordShotIndex === shotIndex) return;
    this.lastChordShotIndex = shotIndex;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const chords: number[][] = [
      [146.83, 220.0, 261.63, 349.23], // Dm7 (Establishing storm)
      [116.54, 174.61, 220.0, 293.66], // Bbmaj7 (Dramatic closeup)
      [196.0, 233.08, 293.66, 349.23], // Gm7 (Hurrying in downpour)
      [174.61, 220.0, 261.63, 392.0, 523.25], // Fadd9 (Warm golden umbrella rescue!)
    ];
    const notes = chords[shotIndex % chords.length];
    const isWarm = shotIndex === 3;
    const duration = 4.6;

    for (let i = 0; i < notes.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = isWarm ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(notes[i], now + i * 0.08);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = isWarm ? 1200 : 680;

      const gain = ctx.createGain();
      const peak = (isWarm ? 0.075 : 0.055) / Math.sqrt(notes.length);
      gain.gain.setValueAtTime(0.0001, now + i * 0.08);
      gain.gain.linearRampToValueAtTime(peak, now + i * 0.08 + 0.55);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.08);
      osc.stop(now + duration + 0.1);
    }
  }

  private activeVoiceSource: AudioBufferSourceNode | null = null;

  public stopVoice(): void {
    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.stop();
      } catch {
        // already stopped
      }
      this.activeVoiceSource = null;
    }
  }

  public async playSpokenAudioBase64(audioBase64: string): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;

    try {
      this.stopVoice();
      const binaryStr = window.atob(audioBase64);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }
      const decoded = await ctx.decodeAudioData(bytes.buffer.slice(0));
      const src = ctx.createBufferSource();
      src.buffer = decoded;
      const gain = ctx.createGain();
      gain.gain.value = 1.25;
      src.connect(gain);
      gain.connect(this.masterGain);
      src.start();
      this.activeVoiceSource = src;
      src.onended = () => {
        if (this.activeVoiceSource === src) {
          this.activeVoiceSource = null;
        }
      };
      return true;
    } catch {
      return false;
    }
  }

  public dispose(): void {
    this.stop();
    this.stopVoice();
    if (this.rainSource) {
      try {
        this.rainSource.stop();
      } catch {
        // already stopped
      }
      this.rainSource = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
