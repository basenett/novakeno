/**
 * NovaKeno Original Copyright-Free Upbeat Lounge Music & Pneumatic Ball SFX Engine (Web Audio API)
 * - Plays strictly inside the Live Keno Arena tab, pauses on Dashboard/Admin/Auth/Background
 * - Louder, punchier warm mix with gentle master compressor
 * - Catchy 8-bar modern game-show lounge melody (Fmaj9 -> Em7 -> Dm9 -> Cmaj9 -> Bbmaj7 -> Am7 -> Gm9 -> C13)
 * - Synced pneumatic ball-launch, tube drop, and acrylic ball-clack SFX
 */

const MUTE_STORAGE_KEY = 'novakeno_muted';

// Warm uplifting 8-bar game-show lounge progression (104 BPM)
const CHORD_PROGRESSION = [
  { bass: 174.61, fifth: 130.81, chord: [349.23, 440.00, 523.25, 659.25], melody: [698.46, 0, 880.00, 783.99, 659.25, 0, 523.25, 659.25] }, // Fmaj9
  { bass: 164.81, fifth: 123.47, chord: [329.63, 392.00, 493.88, 587.33], melody: [783.99, 0, 659.25, 587.33, 493.88, 0, 587.33, 659.25] }, // Em7
  { bass: 146.83, fifth: 110.00, chord: [293.66, 349.23, 440.00, 523.25], melody: [659.25, 0, 587.33, 523.25, 440.00, 0, 523.25, 587.33] }, // Dm9
  { bass: 130.81, fifth: 98.00,  chord: [261.63, 329.63, 392.00, 493.88], melody: [783.99, 0, 659.25, 523.25, 587.33, 0, 659.25, 783.99] }, // Cmaj9
  { bass: 116.54, fifth: 174.61, chord: [233.08, 293.66, 349.23, 440.00], melody: [698.46, 0, 659.25, 587.33, 523.25, 0, 440.00, 523.25] }, // Bbmaj7
  { bass: 110.00, fifth: 164.81, chord: [261.63, 329.63, 392.00, 493.88], melody: [659.25, 0, 783.99, 659.25, 523.25, 0, 493.88, 523.25] }, // Am7
  { bass: 98.00,  fifth: 146.83, chord: [293.66, 349.23, 440.00, 466.16], melody: [587.33, 0, 698.46, 659.25, 587.33, 0, 523.25, 587.33] }, // Gm9
  { bass: 130.81, fifth: 196.00, chord: [261.63, 329.63, 440.00, 466.16], melody: [659.25, 783.99, 880.00, 0, 783.99, 659.25, 587.33, 523.25] }  // C13
];

export class KenoAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.noiseBuffer = null;
    this.arenaActive = false;
    this.unlocked = false;
    this.stepIndex = 0;
    this.nextStepTime = 0;
    this.schedulerId = null;

    this.isMuted = (() => {
      try {
        return localStorage.getItem(MUTE_STORAGE_KEY) === '1';
      } catch (_) {
        return false;
      }
    })();

    const unlockHandler = () => {
      this.unlock();
    };
    window.addEventListener('pointerdown', unlockHandler, { passive: true });
    window.addEventListener('keydown', unlockHandler, { passive: true });
    document.addEventListener('visibilitychange', () => this.syncPlayback());
  }

  ensureContext() {
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    this.ctx = new AudioCtx();
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -14;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 4;
    this.compressor.attack.value = 0.005;
    this.compressor.release.value = 0.14;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.isMuted ? 0 : 1.0;

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.30;

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.68;

    this.musicGain.connect(this.compressor);
    this.sfxGain.connect(this.compressor);
    this.compressor.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    // Pre-generate shared noise buffer for hats, shaker, and pneumatic air whoosh
    const nLen = Math.floor(this.ctx.sampleRate * 0.4);
    this.noiseBuffer = this.ctx.createBuffer(1, nLen, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < nLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    return this.ctx;
  }

  unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended' && this.arenaActive && !this.isMuted && !document.hidden) {
      ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    this.syncPlayback();
  }

  setMuted(muted) {
    this.isMuted = Boolean(muted);
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, this.isMuted ? '1' : '0');
    } catch (_) {}
    if (!this.isMuted) {
      this.unlock();
    }
    this.syncPlayback();
    return this.isMuted;
  }

  toggleMute() {
    return this.setMuted(!this.isMuted);
  }

  setArenaActive(active) {
    this.arenaActive = Boolean(active);
    this.syncPlayback();
  }

  shouldPlayMusic() {
    return this.arenaActive && !this.isMuted && !document.hidden;
  }

  syncPlayback() {
    const active = this.shouldPlayMusic();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    try {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.isMuted || !active ? 0 : 1.0, now, 0.05);
    } catch (_) {}

    if (active) {
      if (this.ctx.state === 'suspended' && this.unlocked) {
        this.ctx.resume().catch(() => {});
      }
      if (!this.schedulerId && this.unlocked) {
        this.nextStepTime = Math.max(this.ctx.currentTime + 0.05, this.nextStepTime || 0);
        this.schedulerId = window.setInterval(() => this.scheduleLoop(), 95);
      }
    } else {
      if (this.schedulerId) {
        clearInterval(this.schedulerId);
        this.schedulerId = null;
      }
      if (this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    }
  }

  scheduleLoop() {
    if (!this.ctx || this.ctx.state !== 'running' || !this.shouldPlayMusic()) return;
    const eighthSec = 60 / 104 / 2; // 104 BPM upbeat modern lounge groove
    const horizon = this.ctx.currentTime + 0.25;

    while (this.nextStepTime < horizon) {
      this.scheduleStep(this.stepIndex, this.nextStepTime, eighthSec);
      const swing = this.stepIndex % 2 === 0 ? 1.04 : 0.96;
      this.nextStepTime += eighthSec * swing;
      this.stepIndex = (this.stepIndex + 1) % (CHORD_PROGRESSION.length * 8);
    }
  }

  scheduleStep(step, when, eighthLen) {
    const bar = Math.floor(step / 8);
    const beatInBar = step % 8;
    const chord = CHORD_PROGRESSION[bar % CHORD_PROGRESSION.length];

    // 1. Silky Electric-Piano Rhodes Chords
    if (beatInBar === 0 || beatInBar === 3) {
      const dur = beatInBar === 0 ? eighthLen * 3.1 : eighthLen * 4.4;
      const lvl = beatInBar === 0 ? 0.14 : 0.095;
      chord.chord.forEach((freq, idx) => {
        this.playEpianoTone(freq, when + idx * 0.012, dur, lvl);
      });
    } else if (beatInBar === 6 && bar % 2 === 1) {
      chord.chord.slice(1).forEach((freq, idx) => {
        this.playEpianoTone(freq, when + idx * 0.008, eighthLen * 1.8, 0.075);
      });
    }

    // 2. Bouncy Funky Bass Groove
    if (beatInBar === 0) {
      this.playBassTone(chord.bass, when, eighthLen * 1.9, 0.36);
    } else if (beatInBar === 3) {
      this.playBassTone(chord.fifth, when, eighthLen * 1.5, 0.26);
    } else if (beatInBar === 4) {
      this.playBassTone(chord.bass, when, eighthLen * 1.8, 0.31);
    } else if (beatInBar === 6) {
      this.playBassTone(chord.bass * 2, when, eighthLen * 0.95, 0.19);
    }

    // 3. Sparkling Celesta / Marimba Lead Melody
    const melFreq = chord.melody[beatInBar];
    if (melFreq > 0) {
      this.playBellTone(melFreq, when, eighthLen * 1.5, 0.16);
    }

    // 4. Soft Lounge Kick & Crisp Shaker Groove
    if (beatInBar === 0 || beatInBar === 4) {
      this.playSoftKick(when, 0.34);
    }
    this.playShaker(when, beatInBar % 2 === 0 ? 0.055 : 0.03);
    if (beatInBar === 2 || beatInBar === 6) {
      this.playRimClick(when, 0.065);
    }
  }

  playEpianoTone(freq, when, duration, peakGain) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const harm = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, when);
    harm.type = 'triangle';
    harm.frequency.setValueAtTime(freq * 2, when);

    const hGain = this.ctx.createGain();
    hGain.gain.setValueAtTime(0.18, when);
    hGain.gain.exponentialRampToValueAtTime(0.01, when + Math.min(0.4, duration));

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, when);
    filter.frequency.exponentialRampToValueAtTime(850, when + duration);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(peakGain, when + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.08, duration));

    osc.connect(filter);
    harm.connect(hGain);
    hGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    osc.start(when);
    harm.start(when);
    osc.stop(when + duration + 0.04);
    harm.stop(when + duration + 0.04);
  }

  playBassTone(freq, when, duration, peakGain) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, when);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(480, when);
    filter.frequency.exponentialRampToValueAtTime(200, when + duration);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(peakGain, when + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc.start(when);
    osc.stop(when + duration + 0.03);
  }

  playBellTone(freq, when, duration, peakGain) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const over = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const overGain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, when);
    over.type = 'sine';
    over.frequency.setValueAtTime(freq * 2, when);
    overGain.gain.setValueAtTime(peakGain * 0.22, when);
    overGain.gain.exponentialRampToValueAtTime(0.0001, when + duration * 0.55);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(peakGain, when + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);

    osc.connect(gain);
    over.connect(overGain);
    overGain.connect(this.musicGain);
    gain.connect(this.musicGain);

    osc.start(when);
    over.start(when);
    osc.stop(when + duration + 0.04);
    over.stop(when + duration * 0.6 + 0.03);
  }

  playSoftKick(when, level) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, when);
    osc.frequency.exponentialRampToValueAtTime(48, when + 0.11);
    gain.gain.setValueAtTime(level, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(when);
    osc.stop(when + 0.18);
  }

  playRimClick(when, level) {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1950, when);
    filter.Q.setValueAtTime(3.2, when);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(level, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.045);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    src.start(when);
    src.stop(when + 0.05);
  }

  playShaker(when, level) {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(5800, when);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(level, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.042);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    src.start(when);
    src.stop(when + 0.05);
  }

  playTone(freq, when, duration, type, peakGain, dest) {
    if (!this.ctx || !dest) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(peakGain, when + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.05, duration));
    osc.connect(gain);
    gain.connect(dest);
    osc.start(when);
    osc.stop(when + duration + 0.03);
  }

  /**
   * 1) Pneumatic suction WHOOSH + hollow pop as ball lifts out of crystal globe into riser tube.
   */
  playBallLaunch() {
    if (!this.shouldPlayMusic()) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // Air suction whoosh sweeping upward
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(1.8, now);
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(1850, now + 0.16);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.32, now + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.24);
    }

    // Hollow tube pop thump
    const popOsc = ctx.createOscillator();
    const popGain = ctx.createGain();
    popOsc.type = 'sine';
    popOsc.frequency.setValueAtTime(160, now);
    popOsc.frequency.exponentialRampToValueAtTime(410, now + 0.09);
    popGain.gain.setValueAtTime(0.001, now);
    popGain.gain.linearRampToValueAtTime(0.45, now + 0.015);
    popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    popOsc.connect(popGain);
    popGain.connect(this.sfxGain);
    popOsc.start(now);
    popOsc.stop(now + 0.15);
  }

  /**
   * 2) Crisp hollow acrylic tube drop + gentle crystal reveal chime as ball enters the S-tube curve.
   */
  playBallReveal(ballOrder = 1) {
    if (!this.shouldPlayMusic()) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // Subtle glass-tube rattle bounce
    this.playAcrylicClick(now, 1180, 0.30);
    this.playAcrylicClick(now + 0.065, 1460, 0.18);

    // Pleasant ascending crystal reveal ding
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const dingFreq = scale[(Math.max(1, ballOrder) - 1) % scale.length];
    this.playTone(dingFreq, now + 0.02, 0.28, 'triangle', 0.28, this.sfxGain);
  }

  /**
   * 3) Realistic acrylic ball-on-ball clack as ball lands/settles into the bottom rail stack.
   */
  playBallClack() {
    if (!this.shouldPlayMusic()) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    this.playAcrylicClick(now, 960, 0.42);
    this.playAcrylicClick(now + 0.048, 1280, 0.24);
    this.playAcrylicClick(now + 0.092, 1520, 0.12);
  }

  playAcrylicClick(when, freq, level) {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const body = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, when);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.58, when + 0.032);
    body.type = 'sine';
    body.frequency.setValueAtTime(freq * 0.42, when);
    gain.gain.setValueAtTime(0.001, when);
    gain.gain.linearRampToValueAtTime(level, when + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.048);
    osc.connect(gain);
    body.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(when);
    body.start(when);
    osc.stop(when + 0.055);
    body.stop(when + 0.055);
  }

  playWinFanfare(payout = 0) {
    if (!this.shouldPlayMusic() || payout <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, idx) => {
      this.playTone(freq, now + idx * 0.075, 0.42, 'triangle', 0.34, this.sfxGain);
    });
  }
}
