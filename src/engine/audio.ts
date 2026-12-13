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

  updateEngine(active: boolean, speedRatio: number) {
    if (!active || this.muted) {
      this.stopEngine();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.engineOsc || !this.engineGain) {
      this.engineOsc = ctx.createOscillator();
      this.engineGain = ctx.createGain();
      this.engineOsc.type = 'sawtooth';
      this.engineGain.gain.value = 0.03;
      this.engineOsc.connect(this.engineGain);
      this.engineGain.connect(ctx.destination);
      this.engineOsc.start();
    }
    const freq = 48 + Math.min(1.5, Math.abs(speedRatio)) * 125;
    this.engineOsc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.08);
    this.engineGain.gain.setTargetAtTime(0.025 + Math.abs(speedRatio) * 0.035, ctx.currentTime, 0.08);
  }

  stopEngine() {
    if (this.engineOsc) {
      try {
        this.engineOsc.stop();
        this.engineOsc.disconnect();
      } catch {
        // ignore
      }
      this.engineOsc = null;
      this.engineGain = null;
    }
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
