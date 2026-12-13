export interface RadioStation {
  id: number;
  name: string;
  genre: string;
  bpm: number;
  notes: number[];
}

export const RADIO_STATIONS: RadioStation[] = [
  { id: 0, name: 'Radyo Kapalı', genre: 'Sessiz', bpm: 0, notes: [] },
  { id: 1, name: 'Mahalle FM 98.4', genre: 'Türkçe Pop & Akustik', bpm: 112, notes: [293.66, 329.63, 349.23, 392.0, 440.0, 392.0] },
  { id: 2, name: 'Arabesk Damar 104.2', genre: 'Hicaz Makam Synth', bpm: 84, notes: [220.0, 233.08, 277.18, 293.66, 329.63, 277.18] },
  { id: 3, name: 'Anadolu Rock 91.6', genre: 'Elektro Bağlama Groove', bpm: 124, notes: [196.0, 220.0, 261.63, 293.66, 329.63, 293.66] },
  { id: 4, name: 'Bosphorus Club 106.8', genre: 'Elektronik Gece', bpm: 130, notes: [130.81, 155.56, 196.0, 233.08, 261.63, 196.0] },
];

class MahalleAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private radioTimer: number | null = null;
  private currentStation = 0;
  private noteIdx = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (m) {
      this.stopEngine();
      this.stopSiren();
      this.setRadioStation(0);
    }
  }

  isMuted() {
    return this.muted;
  }

  playShot(weaponId: string) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = weaponId === 'pompali' ? 'sawtooth' : weaponId === 'keskin_nisanci' ? 'square' : 'triangle';
    const startFreq = weaponId === 'yumruk' || weaponId === 'sopa' ? 140 : weaponId === 'keskin_nisanci' ? 520 : 340;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playImpact(heavy = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(heavy ? 110 : 190, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + (heavy ? 0.25 : 0.12));
    gain.gain.setValueAtTime(heavy ? 0.3 : 0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.26 : 0.13));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  playCashChime() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.12, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.24);
    });
  }

  playPhoneClick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playHorn(isBike = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = isBike ? [540] : [349.23, 440.0];
    freqs.forEach((f) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1100, now);
      gain.gain.setValueAtTime(0.075, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    });
  }

  playTurbo() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.26);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  playReload() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [
      { t: 0, f: 420, d: 0.05 },
      { t: 0.28, f: 580, d: 0.06 },
      { t: 0.48, f: 760, d: 0.05 },
    ].forEach((step) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(step.f, now + step.t);
      gain.gain.setValueAtTime(0.06, now + step.t);
      gain.gain.exponentialRampToValueAtTime(0.001, now + step.t + step.d);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + step.t);
      osc.stop(now + step.t + step.d + 0.01);
    });
  }

  playLockBeep(locked: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const count = locked ? 1 : 2;
    for (let i = 0; i < count; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(locked ? 920 : 1140, now + i * 0.11);
      gain.gain.setValueAtTime(0.09, now + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.08);
    }
  }

  playMissionFail() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [310, 220].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + i * 0.18);
      gain.gain.setValueAtTime(0.09, now + i * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.18 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.18);
      osc.stop(now + i * 0.18 + 0.26);
    });
  }

  updateEngine(active: boolean, speedRatio: number, isMoto = false) {
    if (!active || this.muted) {
      this.stopEngine();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.engineOsc || !this.engineSubOsc || !this.engineFilter || !this.engineGain) {
      this.engineOsc = ctx.createOscillator();
      this.engineSubOsc = ctx.createOscillator();
      this.engineFilter = ctx.createBiquadFilter();
      this.engineGain = ctx.createGain();

      this.engineOsc.type = 'sawtooth';
      this.engineSubOsc.type = 'triangle';
      this.engineFilter.type = 'lowpass';
      this.engineFilter.Q.value = isMoto ? 2.6 : 1.8;
      this.engineFilter.frequency.value = 180;
      this.engineGain.gain.value = 0.015;

      this.engineOsc.connect(this.engineFilter);
      this.engineSubOsc.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(ctx.destination);

      this.engineOsc.start();
      this.engineSubOsc.start();
    }

    const absRatio = Math.min(1.35, Math.abs(speedRatio));
    // Simulated 4-gear RPM cadence for realistic acceleration sound instead of endless whine
    const gearPos = absRatio < 0.04 ? 0 : ((absRatio * 3.2) % 1) * 0.55 + absRatio * 0.45;
    const baseFreq = isMoto ? 52 : 34;
    const spanFreq = isMoto ? 96 : 58;
    const fundFreq = baseFreq + gearPos * spanFreq;

    this.engineOsc.frequency.setTargetAtTime(fundFreq, ctx.currentTime, 0.07);
    this.engineSubOsc.frequency.setTargetAtTime(fundFreq * (isMoto ? 0.5 : 1.5), ctx.currentTime, 0.07);
    this.engineFilter.frequency.setTargetAtTime(
      (isMoto ? 230 : 145) + gearPos * (isMoto ? 560 : 320),
      ctx.currentTime,
      0.08,
    );
    this.engineFilter.Q.setTargetAtTime(isMoto ? 2.6 : 1.8, ctx.currentTime, 0.1);
    const vol = (isMoto ? 0.022 : 0.026) + Math.min(1, absRatio) * 0.028;
    this.engineGain.gain.setTargetAtTime(vol, ctx.currentTime, 0.08);
  }

  stopEngine() {
    [this.engineOsc, this.engineSubOsc].forEach((osc) => {
      if (osc) {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // ignore
        }
      }
    });
    if (this.engineFilter) {
      try {
        this.engineFilter.disconnect();
      } catch {
        // ignore
      }
    }
    if (this.engineGain) {
      try {
        this.engineGain.disconnect();
      } catch {
        // ignore
      }
    }
    this.engineOsc = null;
    this.engineSubOsc = null;
    this.engineFilter = null;
    this.engineGain = null;
  }

  updateSiren(active: boolean, elapsed: number) {
    if (!active || this.muted) {
      this.stopSiren();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.sirenOsc || !this.sirenGain) {
      this.sirenOsc = ctx.createOscillator();
      this.sirenGain = ctx.createGain();
      this.sirenOsc.type = 'triangle';
      this.sirenGain.gain.value = 0.035;
      this.sirenOsc.connect(this.sirenGain);
      this.sirenGain.connect(ctx.destination);
      this.sirenOsc.start();
    }
    const wail = Math.sin(elapsed * 5.2) > 0 ? 780 : 580;
    this.sirenOsc.frequency.setTargetAtTime(wail, ctx.currentTime, 0.05);
  }

  stopSiren() {
    if (this.sirenOsc) {
      try {
        this.sirenOsc.stop();
        this.sirenOsc.disconnect();
      } catch {
        // ignore
      }
      this.sirenOsc = null;
      this.sirenGain = null;
    }
  }

  setRadioStation(stationId: number) {
    this.currentStation = stationId;
    if (this.radioTimer !== null) {
      window.clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    if (stationId <= 0 || this.muted) return;
    const station = RADIO_STATIONS.find((s) => s.id === stationId);
    if (!station || station.notes.length === 0) return;

    const intervalMs = Math.round((60 / station.bpm) * 500);
    this.radioTimer = window.setInterval(() => {
      if (this.muted || this.currentStation !== stationId) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const freq = station.notes[this.noteIdx % station.notes.length];
      this.noteIdx++;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = stationId === 4 ? 'sawtooth' : stationId === 3 ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.032, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + intervalMs / 1000);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + intervalMs / 1000);
    }, intervalMs);
  }
}

export const audioEngine = new MahalleAudioEngine();
