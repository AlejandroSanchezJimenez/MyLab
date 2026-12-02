import { AudioController } from './types';

export class AudioSynth implements AudioController {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private droneGain: GainNode | null = null;

  // MotoGP engine + wind nodes
  private motoOsc1: OscillatorNode | null = null;
  private motoOsc2: OscillatorNode | null = null;
  private motoFilter: BiquadFilterNode | null = null;
  private motoGain: GainNode | null = null;
  private windNoise: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private garageTimer: number | null = null;
  private garageStep = 0;

  public isEnabled = false;

  public async toggle(): Promise<boolean> {
    if (!this.ctx) {
      this.initContext();
    }
    if (!this.ctx || !this.masterGain) return false;

    if (this.isEnabled) {
      this.isEnabled = false;
      this.masterGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.08);
    } else {
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      this.isEnabled = true;
      this.masterGain.gain.setTargetAtTime(0.45, this.ctx.currentTime, 0.12);
      this.playClick();
    }
    return this.isEnabled;
  }

  private initContext(): void {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.0;
    this.masterGain.connect(this.ctx.destination);

    // Subtle background ambient drone
    this.droneFilter = this.ctx.createBiquadFilter();
    this.droneFilter.type = 'lowpass';
    this.droneFilter.frequency.value = 180;

    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.12;

    this.droneOsc1 = this.ctx.createOscillator();
    this.droneOsc1.type = 'sawtooth';
    this.droneOsc1.frequency.value = 55; // A1

    this.droneOsc2 = this.ctx.createOscillator();
    this.droneOsc2.type = 'triangle';
    this.droneOsc2.frequency.value = 82.41; // E2

    this.droneOsc1.connect(this.droneFilter);
    this.droneOsc2.connect(this.droneFilter);
    this.droneFilter.connect(this.droneGain);
    this.droneGain.connect(this.masterGain);

    this.droneOsc1.start();
    this.droneOsc2.start();

    // MotoGP engine synth
    this.motoFilter = this.ctx.createBiquadFilter();
    this.motoFilter.type = 'lowpass';
    this.motoFilter.frequency.value = 280;
    this.motoFilter.Q.value = 4.0;

    this.motoGain = this.ctx.createGain();
    this.motoGain.gain.value = 0.0;

    this.motoOsc1 = this.ctx.createOscillator();
    this.motoOsc1.type = 'sawtooth';
    this.motoOsc1.frequency.value = 75;

    this.motoOsc2 = this.ctx.createOscillator();
    this.motoOsc2.type = 'square';
    this.motoOsc2.frequency.value = 112.5;

    this.motoOsc1.connect(this.motoFilter);
    this.motoOsc2.connect(this.motoFilter);
    this.motoFilter.connect(this.motoGain);
    this.motoGain.connect(this.masterGain);

    this.motoOsc1.start();
    this.motoOsc2.start();

    // Wind tunnel white noise
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this.windNoise = this.ctx.createBufferSource();
    this.windNoise.buffer = noiseBuffer;
    this.windNoise.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 400;
    this.windFilter.Q.value = 1.2;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.0;

    this.windNoise.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    this.windNoise.start();
  }

  public playHover(): void {
    if (!this.isEnabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1200, now);
    osc.frequency.exponentialRampToValueAtTime(1850, now + 0.045);

    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playClick(): void {
    if (!this.isEnabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.08);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playTransition(): void {
    if (!this.isEnabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(90, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.28);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.55);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(200, now);
    filter.frequency.exponentialRampToValueAtTime(1800, now + 0.25);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.55);

    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  public playCrash(): void {
    if (!this.isEnabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const sr = this.ctx.sampleRate;

    // Dedicated boost bus for punchy crash presence
    const crashBus = this.ctx.createGain();
    crashBus.gain.value = 1.9;
    crashBus.connect(this.masterGain);

    // Soft-clipping distortion curve for crunch & grit
    const shaper = this.ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = (i * 2) / 256 - 1;
      curve[i] = ((3 + 12) * x * 20 * (Math.PI / 180)) / (Math.PI + 12 * Math.abs(x));
    }
    shaper.curve = curve;

    // 1. Heavy Tarmac Impact Thud (short, tight sub-slam)
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(92, now);
    subOsc.frequency.exponentialRampToValueAtTime(24, now + 0.11);
    subGain.gain.setValueAtTime(1.1, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    subOsc.connect(subGain);
    subGain.connect(crashBus);
    subOsc.start(now);
    subOsc.stop(now + 0.17);

    // 2. Fairing Crack + Rough Asphalt Scrape (stuttered, gritty noise)
    const slideDur = 0.85;
    const slideLen = Math.floor(sr * slideDur);
    const slideBuf = this.ctx.createBuffer(1, slideLen, sr);
    const slideData = slideBuf.getChannelData(0);
    let env = 1.0;
    for (let i = 0; i < slideLen; i++) {
      const t = i / slideLen;
      // Irregular tarmac bounce/skip modulation
      const skip = 0.55 + 0.45 * Math.sin(i * 0.0045) * Math.cos(i * 0.0017);
      env = Math.pow(1 - t, 1.35);
      slideData[i] = (Math.random() * 2 - 1) * env * skip;
    }

    const slideSrc = this.ctx.createBufferSource();
    slideSrc.buffer = slideBuf;

    const scrapeFilter = this.ctx.createBiquadFilter();
    scrapeFilter.type = 'bandpass';
    scrapeFilter.frequency.setValueAtTime(1600, now);
    scrapeFilter.frequency.exponentialRampToValueAtTime(420, now + slideDur);
    scrapeFilter.Q.value = 1.1;

    const slideGain = this.ctx.createGain();
    slideGain.gain.setValueAtTime(0.85, now);
    slideGain.gain.exponentialRampToValueAtTime(0.001, now + slideDur);

    slideSrc.connect(shaper);
    shaper.connect(scrapeFilter);
    scrapeFilter.connect(slideGain);
    slideGain.connect(crashBus);
    slideSrc.start(now);

    // 3. Metallic Footpeg / Frame Scrape Resonance
    const metalFilter = this.ctx.createBiquadFilter();
    metalFilter.type = 'bandpass';
    metalFilter.frequency.setValueAtTime(2650, now + 0.03);
    metalFilter.frequency.exponentialRampToValueAtTime(1150, now + 0.55);
    metalFilter.Q.value = 6.5;

    const metalGain = this.ctx.createGain();
    metalGain.gain.setValueAtTime(0.45, now + 0.03);
    metalGain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

    const metalSrc = this.ctx.createBufferSource();
    metalSrc.buffer = slideBuf;
    metalSrc.connect(metalFilter);
    metalFilter.connect(metalGain);
    metalGain.connect(crashBus);
    metalSrc.start(now + 0.03);

    // 4. Gravel Trap Stone Scatter (sparse crackling impulses)
    const gravelDur = 1.05;
    const gravelLen = Math.floor(sr * gravelDur);
    const gravelBuf = this.ctx.createBuffer(1, gravelLen, sr);
    const gravelData = gravelBuf.getChannelData(0);
    for (let i = 0; i < gravelLen; i++) {
      const t = i / gravelLen;
      const gate = t > 0.15 ? (Math.random() > 0.965 ? 1.0 : 0.04) : 0.0;
      gravelData[i] = (Math.random() * 2 - 1) * gate * Math.pow(1 - t, 0.8);
    }

    const gravelSrc = this.ctx.createBufferSource();
    gravelSrc.buffer = gravelBuf;

    const gravelFilter = this.ctx.createBiquadFilter();
    gravelFilter.type = 'bandpass';
    gravelFilter.frequency.value = 3400;
    gravelFilter.Q.value = 1.4;

    const gravelGain = this.ctx.createGain();
    gravelGain.gain.setValueAtTime(0.85, now + 0.12);
    gravelGain.gain.exponentialRampToValueAtTime(0.001, now + gravelDur);

    gravelSrc.connect(gravelFilter);
    gravelFilter.connect(gravelGain);
    gravelGain.connect(crashBus);
    gravelSrc.start(now + 0.12);
  }

  public setMotoEngine(active: boolean, speedNorm = 0, rpmNorm = 0): void {
    if (!this.ctx || !this.motoGain || !this.motoOsc1 || !this.motoOsc2 || !this.motoFilter || !this.windGain || !this.windFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active || !this.isEnabled) {
      this.motoGain.gain.setTargetAtTime(0.0, now, 0.1);
      this.windGain.gain.setTargetAtTime(0.0, now, 0.1);
      return;
    }

    const baseFreq = 65 + rpmNorm * 195;
    this.motoOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.motoOsc2.frequency.setTargetAtTime(baseFreq * 1.498, now, 0.04);
    this.motoFilter.frequency.setTargetAtTime(240 + rpmNorm * 1500, now, 0.05);
    this.motoGain.gain.setTargetAtTime(0.07 + speedNorm * 0.11, now, 0.06);

    this.windFilter.frequency.setTargetAtTime(300 + speedNorm * 1600, now, 0.06);
    this.windGain.gain.setTargetAtTime(0.02 + speedNorm * 0.14, now, 0.06);
  }

  public setRealmAmbience(realm: 'none' | 'cyberpunk' | 'witcher' | 'rdr2'): void {
    if (!this.ctx || !this.droneOsc1 || !this.droneOsc2 || !this.droneFilter || !this.droneGain) {
      return;
    }
    const now = this.ctx.currentTime;
    switch (realm) {
      case 'cyberpunk':
        this.droneOsc1.frequency.setTargetAtTime(49, now, 0.25); // G1
        this.droneOsc2.frequency.setTargetAtTime(98.5, now, 0.25); // detuned
        this.droneFilter.frequency.setTargetAtTime(320, now, 0.25);
        this.droneGain.gain.setTargetAtTime(0.16, now, 0.25);
        break;
      case 'witcher':
        this.droneOsc1.frequency.setTargetAtTime(61.74, now, 0.25); // B1
        this.droneOsc2.frequency.setTargetAtTime(92.5, now, 0.25); // F#2
        this.droneFilter.frequency.setTargetAtTime(220, now, 0.25);
        this.droneGain.gain.setTargetAtTime(0.14, now, 0.25);
        break;
      case 'rdr2':
        this.droneOsc1.frequency.setTargetAtTime(43.65, now, 0.25); // F1
        this.droneOsc2.frequency.setTargetAtTime(65.41, now, 0.25); // C2
        this.droneFilter.frequency.setTargetAtTime(140, now, 0.25);
        this.droneGain.gain.setTargetAtTime(0.14, now, 0.25);
        break;
      default:
        this.droneOsc1.frequency.setTargetAtTime(55, now, 0.25);
        this.droneOsc2.frequency.setTargetAtTime(82.41, now, 0.25);
        this.droneFilter.frequency.setTargetAtTime(180, now, 0.25);
        this.droneGain.gain.setTargetAtTime(0.12, now, 0.25);
        break;
    }
  }

  /**
   * Procedural 128 BPM Fast & Furious / NFS Underground style bass + breakbeat groove.
   */
  public setGarageMusic(active: boolean): void {
    if (this.garageTimer !== null) {
      window.clearInterval(this.garageTimer);
      this.garageTimer = null;
    }
    if (!active) return;

    // 16th-note step at 128 BPM (~117ms)
    const bassNotes = [43.65, 43.65, 51.91, 43.65, 58.27, 43.65, 51.91, 65.41]; // F1, G#1, A#1, C2
    const leadNotes = [349.23, 0, 415.3, 466.16, 349.23, 0, 523.25, 466.16];

    this.garageTimer = window.setInterval(() => {
      if (!this.isEnabled || !this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const step = this.garageStep % 16;
      this.garageStep++;

      // Punchy 808 kick on 0, 4, 8, 12 + syncopated 14
      if (step % 4 === 0 || step === 14) {
        const kick = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(125, now);
        kick.frequency.exponentialRampToValueAtTime(36, now + 0.12);
        kGain.gain.setValueAtTime(0.45, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        kick.connect(kGain);
        kGain.connect(this.masterGain);
        kick.start(now);
        kick.stop(now + 0.17);
      }

      // Snare / clap on 4 and 12
      if (step === 4 || step === 12) {
        const len = Math.floor(this.ctx.sampleRate * 0.11);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 1100;
        const sGain = this.ctx.createGain();
        sGain.gain.setValueAtTime(0.22, now);
        sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        src.connect(hp);
        hp.connect(sGain);
        sGain.connect(this.masterGain);
        src.start(now);
      }

      // Driving Underground sawtooth bass on even steps
      if (step % 2 === 0) {
        const freq = bassNotes[(step / 2) % bassNotes.length];
        const osc = this.ctx.createOscillator();
        const flt = this.ctx.createBiquadFilter();
        const bGain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(480, now);
        flt.frequency.exponentialRampToValueAtTime(140, now + 0.18);
        bGain.gain.setValueAtTime(0.22, now);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        osc.connect(flt);
        flt.connect(bGain);
        bGain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.2);
      }

      // Tokyo-style lead synth pluck
      const leadFreq = leadNotes[step % leadNotes.length];
      if (leadFreq > 0 && step % 2 === 1) {
        const lOsc = this.ctx.createOscillator();
        const lGain = this.ctx.createGain();
        lOsc.type = 'square';
        lOsc.frequency.setValueAtTime(leadFreq, now);
        lGain.gain.setValueAtTime(0.055, now);
        lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        lOsc.connect(lGain);
        lGain.connect(this.masterGain);
        lOsc.start(now);
        lOsc.stop(now + 0.11);
      }
    }, 117);
  }
}
