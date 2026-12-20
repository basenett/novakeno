/**
 * NovaKeno Original Copyright-Free Broadcast Keno Audio & English Female Voice Announcer (Web Audio API + SpeechSynthesis)
 * - 100% original copyright-free 108 BPM game-show lounge soundtrack (zero external MP3 downloads, instant on weak internet)
 * - Loud, warm broadcast mix with gentle master compressor + stereo-style shimmer echo
 * - Continuous crystal drum / air-blower & tumbling acrylic balls sound during active draws
 * - Automatic sidechain ducking when the English female announcer calls out each ball number (1..80)
 * - Synced realistic pneumatic launch, glass-tube drop bounce, and acrylic ball-on-ball clack SFX
 */

const MUTE_STORAGE_KEY = 'novakeno_muted';

// Warm uplifting 8-bar modern game-show lounge progression (108 BPM)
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

const FEMALE_VOICE_HINTS = [
  'ava', 'zoe', 'samantha', 'karen', 'moira', 'tessa', 'allison', 'nicky', 'victoria',
  'google uk english female', 'aria', 'jenny', 'sonia', 'libby', 'michelle', 'susan',
  'zira', 'emma', 'claire', 'kate', 'serena', 'fiona', 'joanna', 'salli', 'kimberly',
  'kendra', 'ivy', 'female', 'woman'
];

const MALE_VOICE_HINTS = [
  'google uk english male', 'daniel', 'alex', 'david', 'mark', 'fred', 'george',
  'james', 'oliver', 'arthur', 'tom', 'aaron', 'gordon', 'rishi', 'ryan', 'guy',
  'eric', 'christopher', 'male', 'man'
];

export class KenoAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.musicGain = null;
    this.drumGain = null;
    this.sfxGain = null;
    this.echoSend = null;
    this.noiseBuffer = null;
    this.drumNoiseBuffer = null;
    this.drumNodes = null;
    this.drumTumbleTimer = null;

    this.arenaActive = false;
    this.isDrawingActive = false;
    this.isSpeechDucking = false;
    this.duckFallbackTimer = null;
    this.unlocked = false;
    this.ttsUnlocked = false;
    this.stepIndex = 0;
    this.nextStepTime = 0;
    this.schedulerId = null;

    this.baseMusicGain = 0.48;
    this.duckMusicGain = 0.17;
    this.baseDrumGain = 0.56;
    this.duckDrumGain = 0.22;

    this.selectedVoice = null;
    this.lastAnnouncedKey = null;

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

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const refreshVoices = () => {
        this.selectedVoice = this.pickBestFemaleEnglishVoice();
      };
      refreshVoices();
      try {
        window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices);
      } catch (_) {}
    }
  }

  pickBestFemaleEnglishVoice() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices?.() || [];
    if (!voices.length) return null;

    let best = null;
    let bestScore = -9999;

    for (const voice of voices) {
      const lang = String(voice.lang || '').toLowerCase();
      if (!lang.startsWith('en')) continue;

      const name = String(voice.name || '').toLowerCase();
      let score = 0;

      // Locale preference
      if (lang === 'en-us') score += 28;
      else if (lang === 'en-gb') score += 24;
      else if (lang === 'en-au' || lang === 'en-ie') score += 16;
      else score += 10;

      // Quality & naturalness hints
      if (name.includes('natural')) score += 42;
      if (name.includes('neural')) score += 38;
      if (name.includes('enhanced') || name.includes('premium')) score += 32;
      if (name.includes('google uk english female')) score += 36;
      if (name.includes('google us english')) score += 26;

      // Prefer local voices on equal quality for 0ms latency on weak internet
      if (voice.localService) score += 8;

      // Female vs male heuristics
      for (const hint of FEMALE_VOICE_HINTS) {
        if (name.includes(hint)) {
          score += 34;
          break;
        }
      }
      for (const hint of MALE_VOICE_HINTS) {
        if (name.includes(hint)) {
          score -= 55;
          break;
        }
      }

      if (score > bestScore) {
        bestScore = score;
        best = voice;
      }
    }

    return best;
  }

  ensureContext() {
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    this.ctx = new AudioCtx();

    // Broadcast-style loudness compressor + subtle makeup gain
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -12;
    this.compressor.knee.value = 12;
    this.compressor.ratio.value = 5;
    this.compressor.attack.value = 0.004;
    this.compressor.release.value = 0.12;

    const makeupGain = this.ctx.createGain();
    makeupGain.gain.value = 1.24;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.isMuted ? 0 : 1.0;

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.baseMusicGain;

    this.drumGain = this.ctx.createGain();
    this.drumGain.gain.value = 0.0001;

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.92;

    // Warm shimmer echo send for broadcast studio width
    const echoDelay = this.ctx.createDelay(0.5);
    echoDelay.delayTime.value = 0.24;
    const echoFilter = this.ctx.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.value = 2500;
    const echoFeedback = this.ctx.createGain();
    echoFeedback.gain.value = 0.24;
    const echoWet = this.ctx.createGain();
    echoWet.gain.value = 0.18;

    this.echoSend = this.ctx.createGain();
    this.echoSend.gain.value = 1.0;
    this.echoSend.connect(echoDelay);
    echoDelay.connect(echoFilter);
    echoFilter.connect(echoFeedback);
    echoFeedback.connect(echoDelay);
    echoFilter.connect(echoWet);
    echoWet.connect(this.musicGain);

    this.musicGain.connect(this.compressor);
    this.drumGain.connect(this.compressor);
    this.sfxGain.connect(this.compressor);
    this.compressor.connect(makeupGain);
    makeupGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    // Pre-generate short noise buffer for percussion & pneumatic pops
    const nLen = Math.floor(this.ctx.sampleRate * 0.45);
    this.noiseBuffer = this.ctx.createBuffer(1, nLen, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < nLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // Pre-generate long seamless pink-ish noise buffer for the crystal drum air-blower roar
    const dLen = Math.floor(this.ctx.sampleRate * 2.5);
    this.drumNoiseBuffer = this.ctx.createBuffer(1, dLen, this.ctx.sampleRate);
    const dData = this.drumNoiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < dLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      dData[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.12) * 1.45));
    }

    return this.ctx;
  }

  unlockTts() {
    if (this.ttsUnlocked) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      this.selectedVoice = this.pickBestFemaleEnglishVoice();
      const silent = new SpeechSynthesisUtterance('');
      silent.volume = 0;
      silent.rate = 1;
      window.speechSynthesis.speak(silent);
      this.ttsUnlocked = true;
    } catch (_) {}
  }

  unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended' && this.arenaActive && !this.isMuted && !document.hidden) {
      ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    this.unlockTts();
    this.syncPlayback();
  }

  setMuted(muted) {
    this.isMuted = Boolean(muted);
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, this.isMuted ? '1' : '0');
    } catch (_) {}
    if (this.isMuted) {
      this.stopSpeech();
    } else {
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
    if (!this.arenaActive) {
      this.stopSpeech();
    }
    this.syncPlayback();
  }

  setDrawingActive(active) {
    const next = Boolean(active);
    if (next === this.isDrawingActive) {
      this.syncDrumLoop();
      return;
    }
    this.isDrawingActive = next;
    if (!next) {
      this.lastAnnouncedKey = null;
    }
    this.syncDrumLoop();
  }

  shouldPlayMusic() {
    return this.arenaActive && !this.isMuted && !document.hidden;
  }

  applyMixTargets() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const musicTarget = this.isSpeechDucking ? this.duckMusicGain : this.baseMusicGain;
    const drumTarget = (this.isDrawingActive && this.shouldPlayMusic())
      ? (this.isSpeechDucking ? this.duckDrumGain : this.baseDrumGain)
      : 0.0001;

    try {
      if (this.musicGain) {
        this.musicGain.gain.cancelScheduledValues(now);
        this.musicGain.gain.setTargetAtTime(musicTarget, now, this.isSpeechDucking ? 0.04 : 0.14);
      }
      if (this.drumGain) {
        this.drumGain.gain.cancelScheduledValues(now);
        this.drumGain.gain.setTargetAtTime(drumTarget, now, this.isDrawingActive ? 0.14 : 0.22);
      }
    } catch (_) {}
  }

  duckForSpeech(isSpeaking) {
    this.isSpeechDucking = Boolean(isSpeaking);
    if (this.duckFallbackTimer) {
      clearTimeout(this.duckFallbackTimer);
      this.duckFallbackTimer = null;
    }
    if (this.isSpeechDucking) {
      // Safety timer ensures music/drum never stay ducked if a mobile browser drops onend
      this.duckFallbackTimer = window.setTimeout(() => {
        this.isSpeechDucking = false;
        this.applyMixTargets();
      }, 2400);
    }
    this.applyMixTargets();
  }

  stopSpeech() {
    this.duckForSpeech(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
  }

  /**
   * Realistic pleasant English female voice calling out each drawn ball number (1..80).
   * Automatically ducks music + crystal drum air-blower while speaking.
   */
  announceBallNumber(num, roundKey = '') {
    const n = Number(num);
    if (!Number.isFinite(n) || n < 1 || n > 80) return;
    if (!this.shouldPlayMusic()) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const dedupeKey = `${roundKey}_${n}`;
    if (dedupeKey === this.lastAnnouncedKey) return;
    this.lastAnnouncedKey = dedupeKey;

    if (!this.selectedVoice) {
      this.selectedVoice = this.pickBestFemaleEnglishVoice();
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(String(Math.round(n)));
      utterance.lang = this.selectedVoice?.lang || 'en-US';
      if (this.selectedVoice) {
        utterance.voice = this.selectedVoice;
      }
      utterance.rate = 0.94;
      utterance.pitch = 1.06;
      utterance.volume = 1.0;

      utterance.onstart = () => this.duckForSpeech(true);
      utterance.onend = () => this.duckForSpeech(false);
      utterance.onerror = () => this.duckForSpeech(false);

      this.duckForSpeech(true);
      window.speechSynthesis.speak(utterance);
    } catch (_) {
      this.duckForSpeech(false);
    }
  }

  startDrumNodes() {
    if (this.drumNodes || !this.ctx || !this.drumNoiseBuffer || !this.drumGain) return;
    const now = this.ctx.currentTime;

    // Continuous crystal globe air-blower hum + rushing air
    const src = this.ctx.createBufferSource();
    src.buffer = this.drumNoiseBuffer;
    src.loop = true;

    const humFilter = this.ctx.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.setValueAtTime(295, now);

    const humGain = this.ctx.createGain();
    humGain.gain.setValueAtTime(0.42, now);

    const rushFilter = this.ctx.createBiquadFilter();
    rushFilter.type = 'bandpass';
    rushFilter.frequency.setValueAtTime(920, now);
    rushFilter.Q.setValueAtTime(1.4, now);

    const rushGain = this.ctx.createGain();
    rushGain.gain.setValueAtTime(0.32, now);

    // Subtle LFO makes the spinning air current breathe naturally
    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.92, now);
    const lfoDepth = this.ctx.createGain();
    lfoDepth.gain.setValueAtTime(240, now);
    lfo.connect(lfoDepth);
    lfoDepth.connect(rushFilter.frequency);

    src.connect(humFilter);
    humFilter.connect(humGain);
    humGain.connect(this.drumGain);

    src.connect(rushFilter);
    rushFilter.connect(rushGain);
    rushGain.connect(this.drumGain);

    src.start(now);
    lfo.start(now);

    this.drumNodes = { src, lfo, humFilter, rushFilter, humGain, rushGain, lfoDepth };
  }

  stopDrumNodes() {
    if (this.drumTumbleTimer) {
      clearTimeout(this.drumTumbleTimer);
      this.drumTumbleTimer = null;
    }
    if (!this.drumNodes) return;
    try { this.drumNodes.src.stop(); } catch (_) {}
    try { this.drumNodes.lfo.stop(); } catch (_) {}
    try { this.drumNodes.src.disconnect(); } catch (_) {}
    try { this.drumNodes.lfo.disconnect(); } catch (_) {}
    this.drumNodes = null;
  }

  scheduleDrumTumbleClick() {
    if (this.drumTumbleTimer) {
      clearTimeout(this.drumTumbleTimer);
      this.drumTumbleTimer = null;
    }
    if (!this.isDrawingActive || !this.shouldPlayMusic() || !this.ctx || this.ctx.state !== 'running') {
      return;
    }
    const nextDelay = 68 + Math.random() * 110;
    this.drumTumbleTimer = window.setTimeout(() => {
      if (!this.isDrawingActive || !this.shouldPlayMusic() || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const freq = 980 + Math.random() * 680;
      const lvl = 0.08 + Math.random() * 0.11;
      this.playAcrylicClickTo(now, freq, lvl, this.drumGain);
      this.scheduleDrumTumbleClick();
    }, nextDelay);
  }

  syncDrumLoop() {
    if (!this.ctx || !this.drumGain) return;
    const active = this.isDrawingActive && this.shouldPlayMusic();
    if (active && this.unlocked) {
      this.startDrumNodes();
      this.applyMixTargets();
      if (!this.drumTumbleTimer) {
        this.scheduleDrumTumbleClick();
      }
    } else {
      this.applyMixTargets();
      if (this.drumTumbleTimer) {
        clearTimeout(this.drumTumbleTimer);
        this.drumTumbleTimer = null;
      }
      if (!this.isDrawingActive || !this.arenaActive) {
        this.stopDrumNodes();
      }
    }
  }

  syncPlayback() {
    const active = this.shouldPlayMusic();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    try {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.isMuted || !active ? 0 : 1.0, now, 0.04);
    } catch (_) {}

    if (active) {
      if (this.ctx.state === 'suspended' && this.unlocked) {
        this.ctx.resume().catch(() => {});
      }
      if (!this.schedulerId && this.unlocked) {
        this.nextStepTime = Math.max(this.ctx.currentTime + 0.05, this.nextStepTime || 0);
        this.schedulerId = window.setInterval(() => this.scheduleLoop(), 90);
      }
      this.applyMixTargets();
      this.syncDrumLoop();
    } else {
      if (this.schedulerId) {
        clearInterval(this.schedulerId);
        this.schedulerId = null;
      }
      this.stopDrumNodes();
      if (this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    }
  }

  scheduleLoop() {
    if (!this.ctx || this.ctx.state !== 'running' || !this.shouldPlayMusic()) return;
    const eighthSec = 60 / 108 / 2; // 108 BPM upbeat modern game-show lounge groove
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

    // 0. Silky Warm Lounge Pad (once per bar for lush studio fullness)
    if (beatInBar === 0) {
      this.playPadChord(chord.chord.slice(0, 3), when, eighthLen * 7.8, 0.048);
    }

    // 1. Brighter Electric-Piano Rhodes Chords
    if (beatInBar === 0 || beatInBar === 3) {
      const dur = beatInBar === 0 ? eighthLen * 3.1 : eighthLen * 4.4;
      const lvl = beatInBar === 0 ? 0.155 : 0.105;
      chord.chord.forEach((freq, idx) => {
        this.playEpianoTone(freq, when + idx * 0.011, dur, lvl);
      });
    } else if (beatInBar === 6 && bar % 2 === 1) {
      chord.chord.slice(1).forEach((freq, idx) => {
        this.playEpianoTone(freq, when + idx * 0.008, eighthLen * 1.8, 0.085);
      });
    }

    // 2. Bouncy Funky Bass Groove
    if (beatInBar === 0) {
      this.playBassTone(chord.bass, when, eighthLen * 1.9, 0.42);
    } else if (beatInBar === 3) {
      this.playBassTone(chord.fifth, when, eighthLen * 1.5, 0.30);
    } else if (beatInBar === 4) {
      this.playBassTone(chord.bass, when, eighthLen * 1.8, 0.36);
    } else if (beatInBar === 6) {
      this.playBassTone(chord.bass * 2, when, eighthLen * 0.95, 0.22);
    }

    // 3. Sparkling Game-Show Celesta / Marimba Lead Melody
    const melFreq = chord.melody[beatInBar];
    if (melFreq > 0) {
      this.playBellTone(melFreq, when, eighthLen * 1.55, 0.19);
    }

    // 4. Punchy Warm Kick, Snappy Rimshot & Crisp Shaker
    if (beatInBar === 0 || beatInBar === 4) {
      this.playSoftKick(when, 0.40);
    }
    this.playShaker(when, beatInBar % 2 === 0 ? 0.068 : 0.036);
    if (beatInBar === 2 || beatInBar === 6) {
      this.playRimClick(when, 0.085);
    }
  }

  playPadChord(freqs, when, duration, peakGain) {
    if (!this.ctx || !this.musicGain) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(920, when);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(peakGain, when + 0.22);
    gain.gain.setValueAtTime(peakGain * 0.85, when + Math.max(0.25, duration - 0.28));
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);

    filter.connect(gain);
    gain.connect(this.musicGain);

    freqs.forEach((f) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f * 0.5, when);
      osc.connect(filter);
      osc.start(when);
      osc.stop(when + duration + 0.05);
    });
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
    hGain.gain.setValueAtTime(0.22, when);
    hGain.gain.exponentialRampToValueAtTime(0.01, when + Math.min(0.42, duration));

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, when);
    filter.frequency.exponentialRampToValueAtTime(900, when + duration);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(peakGain, when + 0.016);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.08, duration));

    osc.connect(filter);
    harm.connect(hGain);
    hGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    if (this.echoSend) gain.connect(this.echoSend);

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
    filter.frequency.setValueAtTime(520, when);
    filter.frequency.exponentialRampToValueAtTime(210, when + duration);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(peakGain, when + 0.012);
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
    overGain.gain.setValueAtTime(peakGain * 0.25, when);
    overGain.gain.exponentialRampToValueAtTime(0.0001, when + duration * 0.55);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(peakGain, when + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);

    osc.connect(gain);
    over.connect(overGain);
    overGain.connect(this.musicGain);
    gain.connect(this.musicGain);
    if (this.echoSend) gain.connect(this.echoSend);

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
    osc.frequency.setValueAtTime(132, when);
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
    filter.frequency.setValueAtTime(2000, when);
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

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(1.9, now);
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(2100, now + 0.17);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.42, now + 0.032);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.26);
    }

    const popOsc = ctx.createOscillator();
    const popGain = ctx.createGain();
    popOsc.type = 'sine';
    popOsc.frequency.setValueAtTime(155, now);
    popOsc.frequency.exponentialRampToValueAtTime(435, now + 0.095);
    popGain.gain.setValueAtTime(0.001, now);
    popGain.gain.linearRampToValueAtTime(0.55, now + 0.014);
    popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    popOsc.connect(popGain);
    popGain.connect(this.sfxGain);
    popOsc.start(now);
    popOsc.stop(now + 0.16);
  }

  /**
   * 2) Crisp hollow acrylic tube drop + gentle crystal reveal chime as ball enters the S-tube curve.
   */
  playBallReveal(ballOrder = 1) {
    if (!this.shouldPlayMusic()) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    this.playAcrylicClick(now, 1180, 0.36);
    this.playAcrylicClick(now + 0.065, 1460, 0.22);

    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const dingFreq = scale[(Math.max(1, ballOrder) - 1) % scale.length];
    this.playTone(dingFreq, now + 0.02, 0.30, 'triangle', 0.32, this.sfxGain);
  }

  /**
   * 3) Realistic acrylic ball-on-ball clack as ball lands/settles into the bottom rail stack.
   */
  playBallClack() {
    if (!this.shouldPlayMusic()) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.14;
    this.playAcrylicClick(now, 960 * jitter, 0.52);
    this.playAcrylicClick(now + 0.046, 1280 * jitter, 0.30);
    this.playAcrylicClick(now + 0.088, 1520 * jitter, 0.16);
  }

  playAcrylicClick(when, freq, level) {
    this.playAcrylicClickTo(when, freq, level, this.sfxGain);
  }

  playAcrylicClickTo(when, freq, level, dest) {
    if (!this.ctx || !dest) return;
    const osc = this.ctx.createOscillator();
    const body = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, when);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.56, when + 0.032);
    body.type = 'sine';
    body.frequency.setValueAtTime(freq * 0.41, when);
    gain.gain.setValueAtTime(0.001, when);
    gain.gain.linearRampToValueAtTime(level, when + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.046);
    osc.connect(gain);
    body.connect(gain);
    gain.connect(dest);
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
      this.playTone(freq, now + idx * 0.075, 0.45, 'triangle', 0.38, this.sfxGain);
    });
  }
}
