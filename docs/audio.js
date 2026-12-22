/**
 * NovaKeno Studio Broadcast Audio Engine (GitHub Pages + iOS Safari + Android Chrome)
 * - Plays 100% original copyright-free 116 BPM luxury deep-house lounge MP3 via real <audio loop playsinline>
 *   so music ALWAYS works loudly on GitHub Pages and iPhone Safari (even with the physical Silent switch ON via audioSession='playback')
 * - Studio-grade neural English female voice announcer (en-US-AvaNeural, numbers 1..80) bundled as a single
 *   compact MP3 sprite (./assets/keno_voices_en.mp3) decoded into Web Audio AudioBuffer for <1ms zero-lag playback
 *   on GitHub Pages, iPhone Safari, and Android Chrome — with HTML5 <audio> sprite fallback and safe TTS last resort
 * - Multi-event gesture unlock (touchstart, touchend, pointerdown, click, keydown) eliminates silent autoplay blocks
 * - Continuous crystal drum / air-blower & tumbling acrylic balls roar (Web Audio) during active draws
 * - Synced realistic pneumatic launch, glass-tube drop bounce, and acrylic ball-on-ball clack SFX
 */

const MUTE_STORAGE_KEY = 'novakeno_muted';
const MUSIC_MP3_SRC = './assets/keno_music.mp3?v=5';
const VOICE_SPRITE_MP3_SRC = './assets/keno_voices_en.mp3?v=1';

// Exact [startSec, durationSec] offsets for studio-recorded en-US-AvaNeural numbers 1..80
const VOICE_SPRITE_OFFSETS = {
  1:[0.0,0.403],2:[0.643,0.395],3:[1.278,0.457],4:[1.974,0.346],5:[2.561,0.432],6:[3.233,0.473],7:[3.946,0.535],8:[4.721,0.318],
  9:[5.278,0.515],10:[6.033,0.395],11:[6.668,0.591],12:[7.499,0.42],13:[8.159,0.59],14:[8.989,0.616],15:[9.845,0.618],16:[10.703,0.678],
  17:[11.621,0.778],18:[12.639,0.61],19:[13.489,0.72],20:[14.449,0.508],21:[15.198,0.727],22:[16.165,0.721],23:[17.126,0.727],24:[18.093,0.705],
  25:[19.038,0.718],26:[19.996,0.786],27:[21.022,0.788],28:[22.049,0.521],29:[22.811,0.766],30:[23.817,0.406],31:[24.463,0.669],32:[25.371,0.684],
  33:[26.295,0.673],34:[27.209,0.681],35:[28.13,0.705],36:[29.075,0.723],37:[30.038,0.748],38:[31.027,0.447],39:[31.713,0.727],40:[32.68,0.389],
  41:[33.309,0.618],42:[34.167,0.652],43:[35.059,0.65],44:[35.949,0.605],45:[36.794,0.624],46:[37.658,0.709],47:[38.608,0.731],48:[39.579,0.425],
  49:[40.244,0.697],50:[41.181,0.45],51:[41.871,0.695],52:[42.806,0.678],53:[43.724,0.715],54:[44.679,0.724],55:[45.643,0.668],56:[46.55,0.726],
  57:[47.517,0.729],58:[48.485,0.466],59:[49.191,0.718],60:[50.149,0.55],61:[50.939,0.744],62:[51.923,0.741],63:[52.904,0.785],64:[53.929,0.768],
  65:[54.937,0.779],66:[55.955,0.851],67:[57.046,0.85],68:[58.137,0.555],69:[58.931,0.777],70:[59.948,0.59],71:[60.778,0.78],72:[61.798,0.777],
  73:[62.816,0.797],74:[63.853,0.781],75:[64.873,0.794],76:[65.907,0.849],77:[66.996,0.889],78:[68.125,0.599],79:[68.963,0.833],80:[70.036,0.392]
};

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
    this.voiceGain = null;
    this.noiseBuffer = null;
    this.drumNoiseBuffer = null;
    this.drumNodes = null;
    this.drumTumbleTimer = null;

    // Real HTML5 <audio> element for bulletproof iPhone Safari / GitHub Pages music playback
    this.musicEl = null;
    this.baseMusicVol = 0.88;
    this.duckMusicVol = 0.18;
    this.targetMusicVol = this.baseMusicVol;
    this.musicFadeTimer = null;

    // Real pre-recorded studio female voice sprite (primary: Web Audio AudioBuffer, fallback: <audio>)
    this.voiceArrayBuffer = null;
    this.voiceBuffer = null;
    this.voiceLoadPromise = null;
    this.voiceEl = null;
    this.voiceElStopTimer = null;
    this.voiceElWatchTimer = null;
    this.voiceElAllowed = false;
    this.voiceElStartSec = null;
    this.voiceElEndSec = null;
    this.voicePlayToken = 0;
    this.activeVoiceSrc = null;
    this.voiceFailed = false;

    this.arenaActive = false;
    this.isDrawingActive = false;
    this.isSpeechDucking = false;
    this.duckFallbackTimer = null;
    this.ttsFallbackTimer = null;
    this.unlocked = false;

    this.baseDrumGain = 0.48;
    this.duckDrumGain = 0.14;

    this.selectedVoice = null;
    this.lastAnnouncedKey = null;
    this.announcedRoundKey = null;
    this.announcedNumbers = new Set();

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
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.stopSpeech();
      }
      this.syncPlayback();
    });
    window.addEventListener('pagehide', () => this.stopSpeech());
    window.addEventListener('beforeunload', () => this.stopSpeech());

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const refreshVoices = () => {
        this.selectedVoice = this.pickBestFemaleEnglishVoice();
      };
      refreshVoices();
      try {
        window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices);
      } catch (_) {}
    }

    // Pre-mount music element and warm fetch voice sprite for Web Audio buffer decoding.
    // Never auto-play the voice sprite element on load/unlock (prevents 1..80 runaway playback).
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        this.ensureMusicElement();
        this.preloadVoiceSprite();
      }, { once: true });
    } else {
      this.ensureMusicElement();
      this.preloadVoiceSprite();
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

  ensureVoiceElement() {
    if (this.voiceEl) return this.voiceEl;
    if (typeof document === 'undefined') return null;

    let el = document.getElementById('novakeno-voice-sprite');
    if (!el) {
      el = document.createElement('audio');
      el.id = 'novakeno-voice-sprite';
      el.src = VOICE_SPRITE_MP3_SRC;
      el.preload = 'none';
      el.setAttribute('playsinline', '');
      el.setAttribute('webkit-playsinline', '');
      el.style.display = 'none';
      (document.body || document.documentElement).appendChild(el);
    }
    el.loop = false;
    el.muted = true;
    el.volume = 0;

    if (!el.dataset.novakenoGuarded) {
      el.dataset.novakenoGuarded = '1';
      const enforceBoundary = () => {
        if (
          !this.voiceElAllowed ||
          !this.isDrawingActive ||
          !this.shouldPlayMusic() ||
          this.voiceElEndSec == null
        ) {
          this.stopVoiceElement();
          return;
        }
        const t = el.currentTime;
        if (
          t >= this.voiceElEndSec ||
          (this.voiceElStartSec != null && t < this.voiceElStartSec - 0.35)
        ) {
          this.stopVoiceElement();
        }
      };
      el.addEventListener('play', enforceBoundary);
      el.addEventListener('playing', enforceBoundary);
      el.addEventListener('timeupdate', enforceBoundary);
      el.addEventListener('ended', () => this.stopVoiceElement());
    }

    this.voiceEl = el;
    return el;
  }

  preloadVoiceSprite() {
    if (this.voiceBuffer || this.voiceLoadPromise || typeof fetch !== 'function') {
      if (this.voiceArrayBuffer && this.ctx && !this.voiceBuffer) {
        this.decodeVoiceBuffer(this.voiceArrayBuffer.slice(0));
      }
      return this.voiceLoadPromise;
    }

    this.voiceLoadPromise = fetch(VOICE_SPRITE_MP3_SRC, { cache: 'force-cache' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arr) => {
        this.voiceFailed = false;
        this.voiceArrayBuffer = arr;
        if (this.ctx) {
          return this.decodeVoiceBuffer(arr.slice(0));
        }
        return null;
      })
      .catch(() => {
        this.voiceLoadPromise = null;
        this.voiceFailed = true;
        return null;
      });
    return this.voiceLoadPromise;
  }

  decodeVoiceBuffer(arrayBuf) {
    if (!this.ctx || !arrayBuf || this.voiceBuffer) return Promise.resolve(this.voiceBuffer);
    return new Promise((resolve) => {
      try {
        const res = this.ctx.decodeAudioData(
          arrayBuf,
          (decoded) => {
            this.voiceBuffer = decoded;
            resolve(decoded);
          },
          () => {
            this.voiceFailed = true;
            resolve(null);
          }
        );
        if (res && typeof res.then === 'function') {
          res.then((decoded) => {
            this.voiceBuffer = decoded;
            resolve(decoded);
          }).catch(() => {
            this.voiceFailed = true;
            resolve(null);
          });
        }
      } catch (_) {
        resolve(null);
      }
    });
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
    if (this.ctx) {
      if (this.voiceArrayBuffer && !this.voiceBuffer) {
        this.decodeVoiceBuffer(this.voiceArrayBuffer.slice(0));
      }
      return this.ctx;
    }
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
    makeupGain.gain.value = 1.24;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.isMuted ? 0 : 1.0;

    this.drumGain = this.ctx.createGain();
    this.drumGain.gain.value = 0.0001;

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.88;

    // Dedicated clean studio voice bus directly to masterGain (no heavy pumping from drum compressor)
    this.voiceGain = this.ctx.createGain();
    this.voiceGain.gain.value = 1.18;

    this.drumGain.connect(this.compressor);
    this.sfxGain.connect(this.compressor);
    this.compressor.connect(makeupGain);
    makeupGain.connect(this.masterGain);
    this.voiceGain.connect(this.masterGain);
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

    if (this.voiceArrayBuffer && !this.voiceBuffer) {
      this.decodeVoiceBuffer(this.voiceArrayBuffer.slice(0));
    } else {
      this.preloadVoiceSprite();
    }

    return this.ctx;
  }

  unlock() {
    this.enablePlaybackAudioSession();
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended' && this.shouldPlayMusic()) {
      ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    this.preloadVoiceSprite();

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
    if (this.arenaActive) {
      this.preloadVoiceSprite();
    } else {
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
      this.announcedRoundKey = null;
      this.announcedNumbers.clear();
      this.stopSpeech();
    } else {
      this.preloadVoiceSprite();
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
    const steps = 5;
    this.musicFadeTimer = window.setInterval(() => {
      step++;
      const next = startVol + (diff * step) / steps;
      try { el.volume = Math.max(0, Math.min(1, next)); } catch (_) {}
      if (step >= steps) {
        clearInterval(this.musicFadeTimer);
        this.musicFadeTimer = null;
      }
    }, 24);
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
        this.drumGain.gain.setTargetAtTime(drumTarget, now, this.isSpeechDucking ? 0.05 : 0.14);
      }
    } catch (_) {}
  }

  duckForSpeech(isSpeaking, holdMs = 1050) {
    this.isSpeechDucking = Boolean(isSpeaking);
    if (this.duckFallbackTimer) {
      clearTimeout(this.duckFallbackTimer);
      this.duckFallbackTimer = null;
    }
    if (this.isSpeechDucking) {
      this.duckFallbackTimer = window.setTimeout(() => {
        this.isSpeechDucking = false;
        this.applyMixTargets();
      }, Math.max(450, Math.min(2400, holdMs)));
    }
    this.applyMixTargets();
  }

  stopVoiceElement() {
    this.voiceElAllowed = false;
    this.voiceElStartSec = null;
    this.voiceElEndSec = null;
    if (this.voiceElStopTimer) {
      clearTimeout(this.voiceElStopTimer);
      this.voiceElStopTimer = null;
    }
    if (this.voiceElWatchTimer) {
      clearInterval(this.voiceElWatchTimer);
      this.voiceElWatchTimer = null;
    }
    const el = this.voiceEl;
    if (el) {
      try { el.muted = true; el.volume = 0; } catch (_) {}
      try { el.pause(); } catch (_) {}
    }
  }

  stopSpeech() {
    this.voicePlayToken++;
    if (this.ttsFallbackTimer) {
      clearTimeout(this.ttsFallbackTimer);
      this.ttsFallbackTimer = null;
    }
    if (this.activeVoiceSrc) {
      try { this.activeVoiceSrc.onended = null; this.activeVoiceSrc.stop(); } catch (_) {}
      try { this.activeVoiceSrc.disconnect(); } catch (_) {}
      this.activeVoiceSrc = null;
    }
    this.stopVoiceElement();
    this.duckForSpeech(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
        }
      } catch (_) {}
    }
  }

  /**
   * Calls out ONLY the exact drawn ball number (1..80) during an active draw.
   * Primary path: <1ms Web Audio BufferSourceNode with hardware-enforced duration slice
   * (physically impossible to spill into the next number even if the main thread lags).
   * Secondary path: Strictly guarded HTML5 <audio> sprite seek -> play -> timeupdate/interval hard stop.
   * Final emergency fallback: speechSynthesis only if the MP3 failed to load offline.
   */
  announceBallNumber(num, roundKey = '') {
    const n = Math.round(Number(num));
    if (!Number.isFinite(n) || n < 1 || n > 80) return;
    if (!this.isDrawingActive || !this.shouldPlayMusic()) return;

    const rKey = String(roundKey || '');
    if (rKey !== this.announcedRoundKey) {
      this.announcedRoundKey = rKey;
      this.announcedNumbers.clear();
    }
    const dedupeKey = `${rKey}_${n}`;
    if (dedupeKey === this.lastAnnouncedKey || this.announcedNumbers.has(n)) return;
    this.lastAnnouncedKey = dedupeKey;
    this.announcedNumbers.add(n);

    const token = ++this.voicePlayToken;
    const offset = VOICE_SPRITE_OFFSETS[n];
    if (offset) {
      const [startSec, durSec] = offset;
      const holdMs = Math.round((durSec + 0.16) * 1000);

      // Primary: zero-latency decoded Web Audio buffer (sample-accurate hard stop)
      const ctx = this.ensureContext();
      if (ctx && this.voiceBuffer && this.voiceGain) {
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        if (ctx.state === 'running') {
          try {
            this.stopVoiceElement();
            if (this.activeVoiceSrc) {
              try { this.activeVoiceSrc.onended = null; this.activeVoiceSrc.stop(); } catch (_) {}
              try { this.activeVoiceSrc.disconnect(); } catch (_) {}
              this.activeVoiceSrc = null;
            }
            const src = ctx.createBufferSource();
            src.buffer = this.voiceBuffer;
            src.connect(this.voiceGain);
            src.onended = () => {
              if (this.activeVoiceSrc === src) {
                this.activeVoiceSrc = null;
                this.duckForSpeech(false);
              }
            };
            this.activeVoiceSrc = src;
            this.duckForSpeech(true, holdMs);
            src.start(ctx.currentTime, startSec, durSec + 0.03);
            return;
          } catch (_) {
            this.activeVoiceSrc = null;
          }
        }
      } else {
        this.preloadVoiceSprite();
      }

      // Secondary: strictly gated HTML5 <audio> sprite fallback (waits for seek before unmuting/playing)
      const el = this.ensureVoiceElement();
      if (el && !this.voiceFailed && el.readyState >= 1) {
        this.stopVoiceElement();
        const endSec = startSec + durSec + 0.05;
        this.voiceElAllowed = true;
        this.voiceElStartSec = startSec;
        this.voiceElEndSec = endSec;

        const beginPlayback = () => {
          if (
            token !== this.voicePlayToken ||
            !this.voiceElAllowed ||
            !this.isDrawingActive ||
            !this.shouldPlayMusic()
          ) {
            this.stopVoiceElement();
            return;
          }
          if (Math.abs(el.currentTime - startSec) > 0.35) {
            this.stopVoiceElement();
            return;
          }
          try {
            el.muted = false;
            el.volume = 1.0;
            this.duckForSpeech(true, holdMs + 120);
            const p = el.play();
            if (p && typeof p.catch === 'function') {
              p.catch(() => {
                if (token === this.voicePlayToken) {
                  this.stopVoiceElement();
                  this.duckForSpeech(false);
                }
              });
            }
            const startedAt = Date.now();
            const maxWallMs = Math.round((durSec + 0.14) * 1000);
            this.voiceElWatchTimer = window.setInterval(() => {
              if (
                token !== this.voicePlayToken ||
                !this.voiceElAllowed ||
                !this.isDrawingActive ||
                !this.shouldPlayMusic() ||
                el.currentTime >= endSec ||
                Date.now() - startedAt >= maxWallMs
              ) {
                this.stopVoiceElement();
                if (token === this.voicePlayToken) {
                  this.duckForSpeech(false);
                }
              }
            }, 30);
            this.voiceElStopTimer = window.setTimeout(() => {
              if (token === this.voicePlayToken) {
                this.stopVoiceElement();
                this.duckForSpeech(false);
              }
            }, maxWallMs);
          } catch (_) {
            this.stopVoiceElement();
            this.duckForSpeech(false);
          }
        };

        try {
          if (Math.abs(el.currentTime - startSec) <= 0.08) {
            beginPlayback();
          } else {
            const onSeeked = () => {
              el.removeEventListener('seeked', onSeeked);
              beginPlayback();
            };
            el.addEventListener('seeked', onSeeked, { once: true });
            el.currentTime = startSec;
            this.voiceElStopTimer = window.setTimeout(() => {
              el.removeEventListener('seeked', onSeeked);
              if (token === this.voicePlayToken && el.paused) {
                this.stopVoiceElement();
              }
            }, 500);
          }
        } catch (_) {
          this.stopVoiceElement();
        }
        return;
      }
      // Do not fall through to browser TTS while the studio MP3 is simply still downloading/decoding.
      if (!this.voiceFailed) return;
    }

    // Final emergency fallback: Safari-safe speechSynthesis only if MP3 genuinely failed offline
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (!this.isDrawingActive || !this.shouldPlayMusic()) return;
    if (!this.selectedVoice) {
      this.selectedVoice = this.pickBestFemaleEnglishVoice();
    }
    if (this.ttsFallbackTimer) {
      clearTimeout(this.ttsFallbackTimer);
      this.ttsFallbackTimer = null;
    }
    const doSpeak = () => {
      if (token !== this.voicePlayToken || !this.isDrawingActive || !this.shouldPlayMusic()) return;
      try {
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
        const utterance = new SpeechSynthesisUtterance(String(n));
        utterance.lang = this.selectedVoice?.lang || 'en-US';
        if (this.selectedVoice) utterance.voice = this.selectedVoice;
        utterance.rate = 0.98;
        utterance.pitch = 1.03;
        utterance.volume = 1.0;
        utterance.onstart = () => this.duckForSpeech(true, 1600);
        utterance.onend = () => this.duckForSpeech(false);
        utterance.onerror = () => this.duckForSpeech(false);
        this.duckForSpeech(true, 1600);
        window.speechSynthesis.speak(utterance);
      } catch (_) {
        this.duckForSpeech(false);
      }
    };
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
        this.ttsFallbackTimer = window.setTimeout(() => {
          this.ttsFallbackTimer = null;
          doSpeak();
        }, 40);
      } else {
        doSpeak();
      }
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

    // 2. Web Audio engine for continuous crystal drum roar + zero-lag acrylic ball SFX + neural voice sprite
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

    this.playAcrylicClick(now, 1180, 0.34);
    this.playAcrylicClick(now + 0.065, 1460, 0.22);

    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const dingFreq = scale[(Math.max(1, ballOrder) - 1) % scale.length];
    this.playTone(dingFreq, now + 0.02, 0.28, 'triangle', 0.22, this.sfxGain);
  }

  playBallClack() {
    if (!this.shouldPlayMusic()) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.14;
    this.playAcrylicClick(now, 960 * jitter, 0.48);
    this.playAcrylicClick(now + 0.046, 1280 * jitter, 0.28);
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
      this.playTone(freq, now + idx * 0.075, 0.45, 'triangle', 0.34, this.sfxGain);
    });
  }
}
