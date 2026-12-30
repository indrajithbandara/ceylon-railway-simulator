/**
 * Procedural Web Audio API sound engine for Ceylon Railway Simulator.
 * Generates:
 * - EMD 567-inspired two-stroke diesel engine idle & throttle rumble
 * - Dual-tone brassy railway air horn
 * - Speed-synced rail joint clickety-clack
 * - Air brake hiss when brake pipe vents
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private hornOscA: OscillatorNode | null = null;
  private hornOscB: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;
  private brakeGain: GainNode | null = null;
  private brakeNoise: AudioBufferSourceNode | null = null;

  private enabled = true;
  private volume = 0.65;
  private unlocked = false;
  private clackAccumM = 0;

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? this.volume : 0;
      this.masterGain.connect(this.ctx.destination);

      // Diesel engine oscillators (deep chug + harmonic growl)
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 140;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;

      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 28;

      this.engineSubOsc = this.ctx.createOscillator();
      this.engineSubOsc.type = 'triangle';
      this.engineSubOsc.frequency.value = 56;

      this.engineOsc.connect(this.engineFilter);
      this.engineSubOsc.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);
      this.engineOsc.start();
      this.engineSubOsc.start();

      // Dual-tone railway air horn (warm major/minor third chord)
      this.hornGain = this.ctx.createGain();
      this.hornGain.gain.value = 0;
      const hornFilter = this.ctx.createBiquadFilter();
      hornFilter.type = 'lowpass';
      hornFilter.frequency.value = 1150;

      this.hornOscA = this.ctx.createOscillator();
      this.hornOscA.type = 'sawtooth';
      this.hornOscA.frequency.value = 293.66; // D4

      this.hornOscB = this.ctx.createOscillator();
      this.hornOscB.type = 'sawtooth';
      this.hornOscB.frequency.value = 369.99; // F#4

      this.hornOscA.connect(hornFilter);
      this.hornOscB.connect(hornFilter);
      hornFilter.connect(this.hornGain);
      this.hornGain.connect(this.masterGain);
      this.hornOscA.start();
      this.hornOscB.start();

      // White noise loop for air brake hiss
      const bufSize = this.ctx.sampleRate * 1.5;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.brakeNoise = this.ctx.createBufferSource();
      this.brakeNoise.buffer = noiseBuf;
      this.brakeNoise.loop = true;

      const brakeFilter = this.ctx.createBiquadFilter();
      brakeFilter.type = 'bandpass';
      brakeFilter.frequency.value = 2400;
      brakeFilter.Q.value = 1.6;

      this.brakeGain = this.ctx.createGain();
      this.brakeGain.gain.value = 0;
      this.brakeNoise.connect(brakeFilter);
      brakeFilter.connect(this.brakeGain);
      this.brakeGain.connect(this.masterGain);
      this.brakeNoise.start();

      this.unlocked = true;
    } catch {
      this.unlocked = false;
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(enabled ? this.volume : 0, this.ctx.currentTime, 0.08);
    }
  }

  public setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, volume));
    if (this.masterGain && this.ctx && this.enabled) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.08);
    }
  }

  public update(
    dt: number,
    throttleNotch: number,
    speedMs: number,
    hornActive: boolean,
    isBraking: boolean,
    paused: boolean
  ): void {
    if (!this.unlocked || !this.ctx || !this.engineOsc || !this.engineSubOsc || !this.engineGain || !this.engineFilter || !this.hornGain || !this.brakeGain) {
      return;
    }

    const t = this.ctx.currentTime;
    if (paused || !this.enabled) {
      this.engineGain.gain.setTargetAtTime(0, t, 0.08);
      this.hornGain.gain.setTargetAtTime(0, t, 0.04);
      this.brakeGain.gain.setTargetAtTime(0, t, 0.08);
      return;
    }

    // Diesel RPM ramp by notch (0..8)
    const notchNorm = throttleNotch / 8;
    const targetFreq = 26 + notchNorm * 34 + Math.min(8, Math.abs(speedMs) * 0.25);
    this.engineOsc.frequency.setTargetAtTime(targetFreq, t, 0.14);
    this.engineSubOsc.frequency.setTargetAtTime(targetFreq * 2.0, t, 0.14);
    this.engineFilter.frequency.setTargetAtTime(125 + notchNorm * 260, t, 0.16);
    this.engineGain.gain.setTargetAtTime(0.08 + notchNorm * 0.16, t, 0.12);

    // Air horn
    this.hornGain.gain.setTargetAtTime(hornActive ? 0.26 : 0, t, 0.03);

    // Air brake hiss when moving & braking
    const hiss = isBraking && Math.abs(speedMs) > 0.35 ? 0.075 : 0;
    this.brakeGain.gain.setTargetAtTime(hiss, t, 0.07);

    // Rail joint clickety-clack every ~12.8 m
    this.clackAccumM += Math.abs(speedMs) * dt;
    if (this.clackAccumM >= 12.8 && Math.abs(speedMs) > 2.2) {
      this.clackAccumM = 0;
      this.playRailClack(Math.min(1, Math.abs(speedMs) / 22));
    }
  }

  private playRailClack(intensity: number): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const triggerBeat = (offset: number, gainPeak: number) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(115, now + offset);
      osc.frequency.exponentialRampToValueAtTime(48, now + offset + 0.045);
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.linearRampToValueAtTime(gainPeak * intensity, now + offset + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.055);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.06);
    };
    triggerBeat(0, 0.09);
    triggerBeat(0.09, 0.065);
  }
}
