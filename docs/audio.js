/**
 * NovaKeno Studio Broadcast Audio Engine (GitHub Pages + iOS Safari + Android Chrome)
 * - Plays 100% original copyright-free 116 BPM luxury deep-house lounge MP3 via real <audio loop playsinline>
 *   so music ALWAYS works loudly on GitHub Pages and iPhone Safari (even with the physical Silent switch ON via audioSession='playback')
 * - Multi-event gesture unlock (touchstart, touchend, pointerdown, click, keydown) eliminates silent autoplay blocks
 * - Continuous crystal drum / air-blower & tumbling acrylic balls roar (Web Audio) during active draws
 * - Synced realistic pneumatic launch, glass-tube drop bounce, and acrylic ball-on-ball clack SFX
 * - English-only natural female voice announcer (numbers 1..80) with smooth automatic sidechain ducking
 */

const MUTE_STORAGE_KEY = 'novakeno_muted';
const MUSIC_MP3_SRC = './assets/keno_music.mp3?v=5';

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
    this.drumGain = null;
    this.sfxGain = null;
    this.noiseBuffer = null;
    this.drumNoiseBuffer = null;
    this.drumNodes = null;
    this.drumTumbleTimer = null;

    // Real HTML5 <audio> element for bulletproof iPhone Safari / GitHub Pages music playback
    this.musicEl = null;
    this.musicDuckTimer = null;
    this.baseMusicVol = 0.92;
    this.duckMusicVol = 0.28;
    this.targetMusicVol = this.baseMusicVol;
    this.musicFadeTimer = null;

    this.arenaActive = false;
    this.isDrawingActive = false;
    this.isSpeechDucking = false;
    this.duckFallbackTimer = null;
    this.unlocked = false;
    this.ttsUnlocked = false;

    this.baseDrumGain = 0.54;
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

    // Configure iOS 17+ audio session so sound plays even if iPhone Silent/Ring switch is ON
    this.enablePlaybackAudioSession();

    const unlockHandler = () => {
      this.unlock();
    };
    ['touchstart', 'touchend', 'pointerdown', 'click', 'keydown'].forEach((evtName) => {
      window.addEventListener(evtName, unlockHandler, { passive: true, capture: true });
    });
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

    // Pre-mount audio element once DOM is ready for fast caching even on weak internet
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.ensureMusicElement(), { once: true });
    } else {
      this.ensureMusicElement();
    }
  }

  enablePlaybackAudioSession() {
    try {
      if (typeof navigator !== 'undefined' && navigator.audioSession) {
        navigator.audioSession.type = 'playback';
      }
    } catch (_) {}
  }

  ensureMusicElement() {
    if (this.musicEl) return this.musicEl;
    if (typeof document === 'undefined') return null;

    let el = document.getElementById('novakeno-bg-music');
    if (!el) {
      el = document.createElement('audio');
      el.id = 'novakeno-bg-music';
      el.src = MUSIC_MP3_SRC;
      el.loop = true;
      el.preload = 'auto';
      el.setAttribute('playsinline', '');
      el.setAttribute('webkit-playsinline', '');
      el.style.display = 'none';
      (document.body || document.documentElement).appendChild(el);
    }
    el.volume = this.isMuted ? 0 : this.baseMusicVol;
    this.musicEl = el;
    return el;
  }

  pickBestFemaleEnglishVoice() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices?.() || [];
    if (!voices.length) return null;

    let best = null;
    let bestScore = -9999;

    for (const voice of voices) {
      const lang = String(voice.lang || '').toLowerCase();
      // Strictly English only (avoids robotic Kurdish/Arabic device voices)
      if (!lang.startsWith('en')) continue;

      const name = String(voice.name || '').toLowerCase();
      let score = 0;

      if (lang === 'en-us') score += 28;
      else if (lang === 'en-gb') score += 24;
      else if (lang === 'en-au' || lang === 'en-ie') score += 16;
      else score += 10;

      if (name.includes('natural')) score += 45;
      if (name.includes('neural')) score += 40;
      if (name.includes('enhanced') || name.includes('premium')) score += 36;
      if (name.includes('google uk english female')) score += 38;
      if (name.includes('google us english')) score += 26;
      if (voice.localService) score += 8;

      for (const hint of FEMALE_VOICE_HINTS) {
        if (name.includes(hint)) {
          score += 36;
          break;
        }
      }
      for (const hint of MALE_VOICE_HINTS) {
        if (name.includes(hint)) {
          score -= 60;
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

    // Broadcast-style loudness compressor + makeup gain for drum roar & crisp acrylic ball SFX
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -12;
    this.compressor.knee.value = 12;
    this.compressor.ratio.value = 4.5;
    this.compressor.attack.value = 0.004;
    this.compressor.release.value = 0.12;

    const makeupGain = this.ctx.createGain();
    makeupGain.gain.value = 1.28;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.isMuted ? 0 : 1.0;

    this.drumGain = this.ctx.createGain();
    this.drumGain.gain.value = 0.0001;

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.96;

    this.drumGain.connect(this.compressor);
    this.sfxGain.connect(this.compressor);
    this.compressor.connect(makeupGain);
    makeupGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    // Pre-generate noise buffer for pneumatic suction pops
    const nLen = Math.floor(this.ctx.sampleRate * 0.45);
    this.noiseBuffer = this.ctx.createBuffer(1, nLen, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < nLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // Long seamless pink-ish noise buffer for continuous crystal globe air-blower roar
    const dLen = Math.floor(this.ctx.sampleRate * 2.5);
    this.drumNoiseBuffer = this.ctx.createBuffer(1, dLen, this.ctx.sampleRate);
    const dData = this.drumNoiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < dLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      dData[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.12) * 1.48));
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
    this.enablePlaybackAudioSession();
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended' && this.shouldPlayMusic()) {
      ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    this.unlockTts();

    const el = this.ensureMusicElement();
    if (el && this.shouldPlayMusic() && el.paused) {
      el.volume = this.isSpeechDucking ? this.duckMusicVol : this.baseMusicVol;
      el.play().catch(() => {});
    }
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

  fadeMusicElementTo(targetVol) {
    this.targetMusicVol = Math.max(0, Math.min(1, targetVol));
    const el = this.musicEl;
    if (!el) return;
    if (this.musicFadeTimer) {
      clearInterval(this.musicFadeTimer);
      this.musicFadeTimer = null;
    }
    const startVol = el.volume;
    const diff = this.targetMusicVol - startVol;
    if (Math.abs(diff) < 0.02) {
      try { el.volume = this.targetMusicVol; } catch (_) {}
      return;
    }
    let step = 0;
    const steps = 6;
    this.musicFadeTimer = window.setInterval(() => {
      step++;
      const next = startVol + (diff * step) / steps;
      try { el.volume = Math.max(0, Math.min(1, next)); } catch (_) {}
      if (step >= steps) {
        clearInterval(this.musicFadeTimer);
        this.musicFadeTimer = null;
      }
    }, 28);
  }

  applyMixTargets() {
    const musicTarget = !this.shouldPlayMusic()
      ? 0
      : (this.isSpeechDucking ? this.duckMusicVol : this.baseMusicVol);
    this.fadeMusicElementTo(musicTarget);

    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const drumTarget = (this.isDrawingActive && this.shouldPlayMusic())
      ? (this.isSpeechDucking ? this.duckDrumGain : this.baseDrumGain)
      : 0.0001;
    try {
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
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
  }

  /**
   * Calls out each drawn ball number (1..80) in the cleanest natural English female voice available.
   * Automatically ducks the deep-house music MP3 and crystal drum air-blower while speaking.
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
      utterance.rate = 0.96;
      utterance.pitch = 1.03;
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

    // 1. Real MP3 <audio> background music (works loudly on GitHub Pages + iOS Safari!)
    const el = this.ensureMusicElement();
    if (el) {
      if (active) {
        this.applyMixTargets();
        if (el.paused) {
          el.play().catch(() => {});
        }
      } else {
        try { el.pause(); } catch (_) {}
      }
    }

    // 2. Web Audio engine for continuous crystal drum roar + zero-lag acrylic ball SFX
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
      this.applyMixTargets();
      this.syncDrumLoop();
    } else {
      this.stopDrumNodes();
      if (this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    }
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

  playBallReveal(ballOrder = 1) {
    if (!this.shouldPlayMusic()) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    this.playAcrylicClick(now, 1180, 0.38);
    this.playAcrylicClick(now + 0.065, 1460, 0.24);

    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const dingFreq = scale[(Math.max(1, ballOrder) - 1) % scale.length];
    this.playTone(dingFreq, now + 0.02, 0.30, 'triangle', 0.30, this.sfxGain);
  }

  playBallClack() {
    if (!this.shouldPlayMusic()) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.14;
    this.playAcrylicClick(now, 960 * jitter, 0.54);
    this.playAcrylicClick(now + 0.046, 1280 * jitter, 0.32);
    this.playAcrylicClick(now + 0.088, 1520 * jitter, 0.18);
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
      this.playTone(freq, now + idx * 0.075, 0.45, 'triangle', 0.36, this.sfxGain);
    });
  }
}
