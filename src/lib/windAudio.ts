import type { AeroMode } from '../types/aero';

/**
 * Pure Web Audio procedural wind-tunnel airflow + turbine synthesizer.
 * Lazy-initializes AudioContext only upon explicit user enable action
 * and modulates gains/frequencies smoothly via setTargetAtTime.
 */
export class WindTunnelAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private airflowGain: GainNode | null = null;
  private airflowFilter: BiquadFilterNode | null = null;
  private ductFilter: BiquadFilterNode | null = null;
  private turbineOscA: OscillatorNode | null = null;
  private turbineOscB: OscillatorNode | null = null;
  private turbineGain: GainNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private isEnabled = false;

  public toggle(speedKmh: number, aeroMode: AeroMode): boolean {
    if (!this.isEnabled) {
      this.start(speedKmh, aeroMode);
      return true;
    } else {
      this.stop();
      return false;
    }
  }

  private ensureContext(): void {
    if (this.ctx) return;

    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    // Master output
    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);
    this.masterGain = master;

    // Procedural pink-ish wind noise buffer (3 seconds looping)
    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
      b6 = white * 0.115926;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const airflowFilter = ctx.createBiquadFilter();
    airflowFilter.type = 'lowpass';
    airflowFilter.frequency.value = 380;
    airflowFilter.Q.value = 1.4;

    const ductFilter = ctx.createBiquadFilter();
    ductFilter.type = 'bandpass';
    ductFilter.frequency.value = 260;
    ductFilter.Q.value = 0.85;

    const airflowGain = ctx.createGain();
    airflowGain.gain.value = 0.001;

    noise.connect(airflowFilter);
    airflowFilter.connect(ductFilter);
    ductFilter.connect(airflowGain);
    airflowGain.connect(master);
    noise.start();

    this.noiseSource = noise;
    this.airflowFilter = airflowFilter;
    this.ductFilter = ductFilter;
    this.airflowGain = airflowGain;

    // Subtle electric drive-fan hum
    const oscA = ctx.createOscillator();
    oscA.type = 'triangle';
    oscA.frequency.value = 64;

    const oscB = ctx.createOscillator();
    oscB.type = 'sine';
    oscB.frequency.value = 128;

    const turbineGain = ctx.createGain();
    turbineGain.gain.value = 0.001;

    oscA.connect(turbineGain);
    oscB.connect(turbineGain);
    turbineGain.connect(master);
    oscA.start();
    oscB.start();

    this.turbineOscA = oscA;
    this.turbineOscB = oscB;
    this.turbineGain = turbineGain;
  }

  public start(speedKmh: number, aeroMode: AeroMode): void {
    this.ensureContext();
    if (!this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.isEnabled = true;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(0.32, now, 0.12);
    this.update(speedKmh, aeroMode);
  }

  public stop(): void {
    this.isEnabled = false;
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(0.0001, now, 0.1);
  }

  public update(speedKmh: number, aeroMode: AeroMode): void {
    if (!this.isEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const ratio = Math.max(0, Math.min(1, speedKmh / 360));
    const modeTurbulence = aeroMode === 'track' ? 1.25 : aeroMode === 'low-drag' ? 0.92 : 0.72;

    if (this.airflowFilter) {
      const targetCutoff = 160 + ratio * ratio * 2100 * modeTurbulence;
      this.airflowFilter.frequency.setTargetAtTime(targetCutoff, now, 0.08);
    }
    if (this.ductFilter) {
      const targetBand = 180 + ratio * 640;
      this.ductFilter.frequency.setTargetAtTime(targetBand, now, 0.08);
      this.ductFilter.Q.setTargetAtTime(0.7 + ratio * 1.1, now, 0.08);
    }
    if (this.airflowGain) {
      const targetGain = ratio < 0.02 ? 0.005 : 0.06 + Math.pow(ratio, 1.45) * 0.65 * modeTurbulence;
      this.airflowGain.gain.setTargetAtTime(targetGain, now, 0.08);
    }
    if (this.turbineOscA && this.turbineOscB && this.turbineGain) {
      const baseFreq = 48 + ratio * 118;
      this.turbineOscA.frequency.setTargetAtTime(baseFreq, now, 0.08);
      this.turbineOscB.frequency.setTargetAtTime(baseFreq * 2.0, now, 0.08);
      this.turbineGain.gain.setTargetAtTime(0.015 + ratio * 0.055, now, 0.08);
    }
  }

  public dispose(): void {
    this.isEnabled = false;
    try {
      this.noiseSource?.stop();
      this.turbineOscA?.stop();
      this.turbineOscB?.stop();
    } catch {
      // ignore already stopped
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.masterGain = null;
    this.airflowGain = null;
    this.airflowFilter = null;
    this.ductFilter = null;
    this.turbineOscA = null;
    this.turbineOscB = null;
    this.turbineGain = null;
    this.noiseSource = null;
  }
}
