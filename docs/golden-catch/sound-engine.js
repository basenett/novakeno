// ============================================================================
// Golden Catch — 100% Original Procedural Web Audio API Sound Engine
// Zero copyrighted audio extracted or copied. Synthesizes all observable cues:
//   - Ambient upbeat riverside acoustic groove + soft water bed
//   - UI clicks, bet ticks (pitch-scaled)
//   - Spin trigger & staggered 5-reel underwater pop landings
//   - Scatter ascending harmonic bells
//   - Hook drop splash & modifier catch fanfare
//   - Captain Wild catch sting & cash-collect ascending plucks
//   - Win counter ticks, line settle chime, Big/Mega/Epic celebratory fanfares
//   - Retrigger & Bonus Summary triumphant chords
// ============================================================================

export class NovaSoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.enabled = true;
    this.volume = 0.7;
    this.inBonus = false;
    this.paused = false;
    this._musicTimer = null;
    this._step = 0;
    this._unlocked = false;

    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend?.().catch(() => {});
      else if (this.enabled) this.ctx.resume?.().catch(() => {});
    });
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.masterGain.gain.value = this.enabled ? this.volume : 0;
      this.musicGain.gain.value = 0.16;
      this.sfxGain.gain.value = 0.78;

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume?.().catch(() => {});
    }
    if (!this._unlocked) {
      this._unlocked = true;
      this.startAmbient();
    }
    return true;
  }

  setEnabled(on) {
    this.enabled = Boolean(on);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime, 0.03);
    }
    if (this.enabled) {
      this.unlock();
      this.startAmbient();
    } else {
      this.stopAmbient();
    }
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, Number(val)));
    if (this.masterGain && this.ctx && this.enabled) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
    }
  }

  setDuck(ducked) {
    this.paused = Boolean(ducked);
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(ducked ? 0.06 : (this.inBonus ? 0.22 : 0.16), this.ctx.currentTime, 0.12);
    }
  }

  setBonusMode(active) {
    this.inBonus = Boolean(active);
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.inBonus ? 0.22 : 0.16, this.ctx.currentTime, 0.18);
    }
  }

  startAmbient() {
    if (this._musicTimer || !this.enabled || !this.ctx) return;
    // Original bright G-major pentatonic plucked acoustic groove
    const baseBass = [196.0, 0, 220.0, 0, 246.94, 0, 196.0, 0]; // G3 A3 B3 G3
    const baseLead = [392.0, 493.88, 587.33, 493.88, 440.0, 523.25, 587.33, 659.25];
    const bonusLead = [523.25, 659.25, 783.99, 659.25, 587.33, 739.99, 880.0, 783.99];

    this._musicTimer = setInterval(() => {
      if (!this.enabled || !this.ctx || document.hidden || this.paused) return;
      const now = this.ctx.currentTime;
      const i = this._step % 8;
      this._step++;

      const bassF = this.inBonus ? baseBass[i] * 1.122 : baseBass[i];
      if (bassF > 0) this._pluck(bassF, 0.24, 0.22, 'triangle', this.musicGain, now);

      const leadArr = this.inBonus ? bonusLead : baseLead;
      if (this.inBonus || i % 2 === 0 || (this._step % 16 > 8)) {
        this._pluck(leadArr[i], 0.16, this.inBonus ? 0.17 : 0.12, 'sine', this.musicGain, now + 0.04);
      }
      // Gentle water bubble shimmer every 4th beat
      if (i === 0) {
        this._bubble(720 + Math.random() * 240, 0.045, this.musicGain, now + 0.08);
      }
    }, 290);
  }

  stopAmbient() {
    if (this._musicTimer) {
      clearInterval(this._musicTimer);
      this._musicTimer = null;
    }
  }

  _pluck(freq, dur, amp, type, dest, startTime) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.exponentialRampToValueAtTime(amp, startTime + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  }

  _bubble(startFreq, amp, dest, startTime) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq * 0.65, startTime);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 1.45, startTime + 0.09);
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.exponentialRampToValueAtTime(amp, startTime + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.11);
    osc.connect(g);
    g.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + 0.12);
  }

  _noiseBurst(dur, filterFreq, amp, dest, startTime) {
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(amp, startTime);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(startTime);
    src.stop(startTime + dur + 0.02);
  }

  _ready() {
    return this.enabled && this.unlock() && this.ctx && this.sfxGain;
  }

  playClick() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    this._pluck(580, 0.055, 0.18, 'triangle', this.sfxGain, t);
  }

  playBetTick(stepRatio = 0.5) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const f = 360 + stepRatio * 340;
    this._pluck(f, 0.075, 0.22, 'triangle', this.sfxGain, t);
  }

  playSpinStart() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    this._pluck(260, 0.09, 0.26, 'triangle', this.sfxGain, t);
    this._pluck(520, 0.06, 0.14, 'sine', this.sfxGain, t + 0.02);
    this._noiseBurst(0.14, 950, 0.09, this.sfxGain, t + 0.02);
  }

  playReelStop(reelIndex = 0) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const base = 165 + reelIndex * 18;
    // Soft underwater thud + crisp bubble pop
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base * 1.4, t);
    osc.frequency.exponentialRampToValueAtTime(base * 0.55, t + 0.085);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.28, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.12);
    this._bubble(380 + reelIndex * 55, 0.14, this.sfxGain, t + 0.015);
  }

  playScatter(count = 1) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const root = [523.25, 659.25, 783.99, 987.77, 1174.66][Math.min(4, Math.max(0, count - 1))];
    this._pluck(root, 0.42, 0.34, 'triangle', this.sfxGain, t);
    this._pluck(root * 1.5, 0.5, 0.22, 'sine', this.sfxGain, t + 0.05);
  }

  playWildLand() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    this._pluck(392.0, 0.16, 0.28, 'triangle', this.sfxGain, t);
    this._pluck(587.33, 0.22, 0.28, 'triangle', this.sfxGain, t + 0.07);
    this._pluck(783.99, 0.34, 0.22, 'sine', this.sfxGain, t + 0.14);
  }

  playFishCollect(index = 0) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const f = 523.25 * Math.pow(1.06, Math.min(12, index));
    this._bubble(f, 0.18, this.sfxGain, t);
    this._pluck(f, 0.16, 0.22, 'sine', this.sfxGain, t + 0.02);
  }

  playHookDrop() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    this._noiseBurst(0.18, 1200, 0.15, this.sfxGain, t);
    this._bubble(540, 0.16, this.sfxGain, t + 0.06);
  }

  playModifierCatch() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this._pluck(f, 0.32, 0.28, 'triangle', this.sfxGain, t + i * 0.065);
    });
  }

  playRescueBlast() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    this._noiseBurst(0.42, 320, 0.38, this.sfxGain, t);
    this._pluck(110, 0.35, 0.35, 'sawtooth', this.sfxGain, t);
    this._bubble(660, 0.2, this.sfxGain, t + 0.18);
  }

  playRollupTick(progress = 0) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const f = 680 + progress * 420;
    this._pluck(f, 0.035, 0.09, 'square', this.sfxGain, t);
  }

  playSmallWin() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((f, i) => {
      this._pluck(f, 0.28, 0.24, 'triangle', this.sfxGain, t + i * 0.07);
    });
  }

  playBigWin(tier = 'big') {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const notes =
      tier === 'epic'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
        : tier === 'mega'
          ? [493.88, 659.25, 783.99, 987.77, 1318.5]
          : [440.0, 554.37, 659.25, 880.0];
    notes.forEach((f, i) => {
      this._pluck(f, 0.55, 0.28, 'triangle', this.sfxGain, t + i * 0.085);
      this._pluck(f * 0.5, 0.48, 0.16, 'sine', this.sfxGain, t + i * 0.085);
    });
  }

  playRetrigger() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this._pluck(f, 0.45, 0.3, 'triangle', this.sfxGain, t + i * 0.07);
    });
  }
}
