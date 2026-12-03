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

  // Garage MP3 Playlist (files placed in public/music/)
  private garagePlaylist = [
    { title: 'TOKYO DRIFT — TERIYAKI BOYZ', src: './music/tokyo-drift.mp3' },
    { title: 'SIX DAYS — DJ SHADOW', src: './music/six-days.mp3' },
    { title: 'DANZA KUDURO — DON OMAR', src: './music/danza-kuduro.mp3' },
    { title: 'DESABAFO — MARCELO D2', src: './music/desabafo.mp3' },
    { title: 'VIRTUAL DIVA — DON OMAR', src: './music/virtual-diva.mp3' },
  ];
  private garageAudio: HTMLAudioElement | null = null;
  private garageTrackIdx = 0;
  private garageMusicActive = false;
  private garageErrorSkips = 0;
  private drunkAudio: HTMLAudioElement | null = null;

  public isEnabled = false;

  public async toggle(): Promise<boolean> {
    if (!this.ctx) {
      this.initContext();
    }
    if (!this.ctx || !this.masterGain) return false;

    if (this.isEnabled) {
      this.isEnabled = false;
      this.masterGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.08);
      if (this.garageAudio) this.garageAudio.pause();
      if (this.drunkAudio) this.drunkAudio.pause();
    } else {
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      this.isEnabled = true;
      this.masterGain.gain.setTargetAtTime(0.45, this.ctx.currentTime, 0.12);
      this.playClick();
      if (this.garageMusicActive && this.garageAudio) {
        this.garageAudio.play().catch(() => {});
      }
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
   * Plays a random track from the Fast & Furious Garage MP3 playlist (public/music/*.mp3).
   */
  public setGarageMusic(active: boolean): void {
    this.garageMusicActive = active;

    if (!active) {
      if (this.garageAudio) {
        this.garageAudio.pause();
        this.garageAudio.currentTime = 0;
      }
      return;
    }

    if (!this.garageAudio) {
      this.garageAudio = new Audio();
      this.garageAudio.volume = 0.65;
      this.garageAudio.addEventListener('ended', () => {
        this.garageErrorSkips = 0;
        if (this.garageMusicActive) this.nextGarageTrack();
      });
      this.garageAudio.addEventListener('error', () => {
        if (!this.garageMusicActive) return;
        this.garageErrorSkips++;
        if (this.garageErrorSkips < this.garagePlaylist.length) {
          this.nextGarageTrack();
        }
      });
    }

    // Pick a random track on entering Garage
    this.garageErrorSkips = 0;
    this.garageTrackIdx = Math.floor(Math.random() * this.garagePlaylist.length);
    this.loadAndPlayCurrentTrack();
  }

  public nextGarageTrack(): string {
    this.garageTrackIdx = (this.garageTrackIdx + 1) % this.garagePlaylist.length;
    this.loadAndPlayCurrentTrack();
    return this.getGarageTrackTitle();
  }

  public getGarageTrackTitle(): string {
    return this.garagePlaylist[this.garageTrackIdx]?.title ?? 'NO TRACK';
  }

  private loadAndPlayCurrentTrack(): void {
    if (!this.garageAudio) return;
    const track = this.garagePlaylist[this.garageTrackIdx];
    this.garageAudio.src = track.src;
    this.garageAudio.load();

    const labelEl = document.getElementById('track-label');
    if (labelEl) labelEl.textContent = track.title;

    if (this.isEnabled && this.garageMusicActive) {
      this.garageAudio.play().catch(() => {});
    }
  }

  public playQuickhack(
    kind: 'short-circuit' | 'overheat' | 'cyberpsychosis' | 'blackwall' | 'vault-unlock' | 'sandevistan'
  ): void {
    if (!this.isEnabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    if (kind === 'short-circuit') {
      // High-voltage electric zap
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1450, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.14);
      osc.frequency.setValueAtTime(980, now + 0.16);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.32);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.35);
      return;
    }

    if (kind === 'overheat') {
      // Thermal fire surge (filtered noise + low roar)
      const dur = 0.55;
      const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(220, now);
      filter.frequency.exponentialRampToValueAtTime(920, now + 0.25);
      filter.frequency.exponentialRampToValueAtTime(300, now + dur);
      filter.Q.value = 1.6;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.02, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      noise.start(now);
      return;
    }

    if (kind === 'cyberpsychosis') {
      // Eerie detuned dual-oscillator neural warble
      for (const freq of [310, 327]) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.linearRampToValueAtTime(freq * 1.45, now + 0.22);
        osc.frequency.linearRampToValueAtTime(freq * 0.65, now + 0.55);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.6);
      }
      return;
    }

    if (kind === 'blackwall') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.45);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.5);
      return;
    }

    if (kind === 'sandevistan') {
      // Fast sci-fi time dilation sweep
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(1320, now + 0.28);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.34);
      return;
    }

    // vault-unlock: clean futuristic 2-note chime
    [523.25, 783.99, 1046.5].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t = now + idx * 0.08;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playGwentSfx(kind: 'card' | 'horn' | 'weather' | 'scorch' | 'pass' | 'win' | 'lose'): void {
    if (!this.isEnabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    if (kind === 'card') {
      // Crisp wooden table card slap
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(70, now + 0.09);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.11);
      return;
    }

    if (kind === 'horn') {
      // Brass war horn
      for (const f of [146.83, 220]) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, now);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.5);
      }
      return;
    }

    if (kind === 'weather') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.42);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.46);
      return;
    }

    if (kind === 'scorch') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(65, now + 0.35);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.4);
      return;
    }

    if (kind === 'pass') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(330, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.22);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.25);
      return;
    }

    const notes = kind === 'win' ? [293.66, 369.99, 440, 587.33] : [293.66, 261.63, 220];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t = now + idx * 0.11;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }

  public playRdrSfx(kind: 'shot' | 'drink'): void {
    if (!this.isEnabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    if (kind === 'shot') {
      // Western revolver gunshot: crisp noise crack + punchy low thump
      const dur = 0.24;
      const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.045));
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2600, now);
      filter.frequency.exponentialRampToValueAtTime(320, now + dur);

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.45, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.masterGain);
      noise.start(now);

      const osc = this.ctx.createOscillator();
      const oGain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.11);
      oGain.gain.setValueAtTime(0.32, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(oGain);
      oGain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.13);
      return;
    }

    // Drink tonic: two quick glug notes
    [260, 340].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t = now + idx * 0.12;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.35, t + 0.08);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.11);
    });
  }

  public playDrunkMusic(active: boolean): void {
    if (!active) {
      if (this.drunkAudio) {
        this.drunkAudio.pause();
        this.drunkAudio.currentTime = 0;
      }
      return;
    }

    if (!this.drunkAudio) {
      this.drunkAudio = new Audio('./music/drunk.mp3');
      this.drunkAudio.volume = 0.7;
      this.drunkAudio.loop = true;
    }
    this.drunkAudio.currentTime = 0;
    if (this.isEnabled) {
      this.drunkAudio.play().catch(() => {});
    }
  }

  public playYakuzaSfx(kind: 'hit' | 'skill' | 'hurt' | 'win'): void {
    if (!this.isEnabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    if (kind === 'hit') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.12);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.14);
      return;
    }

    if (kind === 'skill') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.18);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.36);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.4);
      return;
    }

    if (kind === 'hurt') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.22);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.25);
      return;
    }

    // win fanfare
    [392, 493.88, 587.33, 783.99].forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t = now + i * 0.09;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }
}
