/**
 * NovaKeno Original Copyright-Free Lounge Music & Studio SFX Engine (Web Audio API)
 * Plays strictly inside the Live Keno Arena tab, pauses on Dashboard/Admin/Auth/Background,
 * and persists user Mute/Unmute preference in localStorage.
 */

const MUTE_STORAGE_KEY = 'novakeno_muted';

// Warm casino Keno lounge progression: Dm9 -> G13 -> Cmaj9 -> Am9 (~92 BPM)
const CHORD_PROGRESSION = [
  { bass: 146.83, notes: [261.63, 329.63, 349.23, 440.0], arp: [523.25, 659.25, 587.33, 440.0] }, // Dm9
  { bass: 98.0, notes: [246.94, 329.63, 349.23, 440.0], arp: [493.88, 659.25, 587.33, 392.0] },   // G13
  { bass: 130.81, notes: [246.94, 293.66, 329.63, 392.0], arp: [523.25, 659.25, 783.99, 587.33] }, // Cmaj9
  { bass: 110.0, notes: [246.94, 261.63, 329.63, 392.0], arp: [440.0, 523.25, 659.25, 493.88] }   // Am9
];

export class KenoAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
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
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.isMuted ? 0 : 1;

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.16;

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.34;

    this.musicGain.connect(this.masterGain);
    this.sfxGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);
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
      this.masterGain.gain.setTargetAtTime(this.isMuted || !active ? 0 : 1, now, 0.06);
    } catch (_) {}

    if (active) {
      if (this.ctx.state === 'suspended' && this.unlocked) {
        this.ctx.resume().catch(() => {});
      }
      if (!this.schedulerId && this.unlocked) {
        this.nextStepTime = Math.max(this.ctx.currentTime + 0.05, this.nextStepTime || 0);
        this.schedulerId = window.setInterval(() => this.scheduleLoop(), 110);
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
    const eighthSec = 60 / 92 / 2; // ~0.326s per 8th note (92 BPM lounge swing feel)
    const horizon = this.ctx.currentTime + 0.24;

    while (this.nextStepTime < horizon) {
      this.scheduleStep(this.stepIndex, this.nextStepTime, eighthSec);
      const swing = this.stepIndex % 2 === 0 ? 1.06 : 0.94;
      this.nextStepTime += eighthSec * swing;
      this.stepIndex = (this.stepIndex + 1) % 32; // 4 bars x 8 eighth notes
    }
  }

  scheduleStep(step, when, beatLen) {
    const bar = Math.floor(step / 8);
    const beatInBar = step % 8;
    const chord = CHORD_PROGRESSION[bar % CHORD_PROGRESSION.length];

    // 1. Warm Electric Piano Pad on downbeat of each bar (and gentle push on step 5)
    if (beatInBar === 0) {
      chord.notes.forEach((freq, i) => {
        this.playTone(freq, when + i * 0.014, beatLen * 6.4, 'triangle', 0.09, this.musicGain);
      });
      this.playTone(chord.bass, when, beatLen * 3.8, 'sine', 0.2, this.musicGain);
    } else if (beatInBar === 3) {
      this.playTone(chord.bass * 1.5, when, beatLen * 2.1, 'sine', 0.13, this.musicGain);
    } else if (beatInBar === 5) {
      chord.notes.slice(1, 4).forEach((freq, i) => {
        this.playTone(freq, when + i * 0.012, beatLen * 2.4, 'sine', 0.055, this.musicGain);
      });
    }

    // 2. Soft Marimba / Bell Pluck Melody
    if (beatInBar === 0 || beatInBar === 2 || beatInBar === 4 || beatInBar === 6) {
      const arpFreq = chord.arp[(beatInBar / 2) % chord.arp.length];
      this.playTone(arpFreq, when, beatLen * 0.95, 'sine', 0.075, this.musicGain);
    } else if (beatInBar === 7 && bar % 2 === 1) {
      this.playTone(chord.arp[1] * 1.5, when, beatLen * 0.7, 'sine', 0.05, this.musicGain);
    }

    // 3. Subtle Brushed Jazz Hi-Hat on every 8th
    this.playBrushHat(when, beatInBar % 2 === 0 ? 0.022 : 0.012);
  }

  playTone(freq, when, duration, type, peakGain, dest) {
    if (!this.ctx || !dest) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(peakGain, when + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.05, duration));

    osc.connect(gain);
    gain.connect(dest);
    osc.start(when);
    osc.stop(when + duration + 0.03);
  }

  playBrushHat(when, level) {
    if (!this.ctx || !this.musicGain) return;
    const len = Math.floor(this.ctx.sampleRate * 0.035);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6200, when);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(level, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.035);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    src.start(when);
    src.stop(when + 0.04);
  }

  playBallReveal(ballOrder = 1) {
    if (!this.shouldPlayMusic()) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    // Pneumatic tube whoosh-pop + ascending crystal ding
    const popOsc = ctx.createOscillator();
    const popGain = ctx.createGain();
    popOsc.type = 'sine';
    popOsc.frequency.setValueAtTime(220, now);
    popOsc.frequency.exponentialRampToValueAtTime(490, now + 0.075);
    popGain.gain.setValueAtTime(0.001, now);
    popGain.gain.linearRampToValueAtTime(0.24, now + 0.015);
    popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    popOsc.connect(popGain);
    popGain.connect(this.sfxGain);
    popOsc.start(now);
    popOsc.stop(now + 0.12);

    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const dingFreq = scale[(Math.max(1, ballOrder) - 1) % scale.length];
    this.playTone(dingFreq, now + 0.03, 0.24, 'triangle', 0.22, this.sfxGain);
  }

  playWinFanfare(payout = 0) {
    if (!this.shouldPlayMusic() || payout <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, idx) => {
      this.playTone(freq, now + idx * 0.075, 0.34, 'triangle', 0.26, this.sfxGain);
    });
  }
}
