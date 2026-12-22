/**
 * NovaKeno Studio 4K HTML5 Canvas Renderer
 * - Uncropped photorealistic studio framing with seamless removal of baked-in corner icons
 * - Realistic 3D depth-sorted ruby-crimson lottery balls inside the curved crystal globe bowl:
 *   organic golden-angle packing (zero grid rows), curved lower bowl gravity (no floating shelf),
 *   soft cradle shading hiding the static photo pile, turbulent air-blower vortex when drawing,
 *   and a sleek thin modern champagne-gold rim border around the glass globe
 * - Exact 5-window silver-rimmed ruby balls inside the S-tube, clean pure-red spotlight ball,
 *   and auto-fitting RTL/LTR TOTAL sum inside the gold-framed PiP zoom panel
 */

// Authentic 8-color glossy Full HD lottery ball palettes mapped by number range (1..10 .. 71..80)
const KENO_BALL_PALETTES = [
  ['#6aff6a', '#1ca81c', '#074207'], // 1..10 Green
  ['#d2ff66', '#8ad614', '#396104'], // 11..20 Lime
  ['#70f5ff', '#00b8d4', '#004f5e'], // 21..30 Cyan
  ['#7596ff', '#1b3ad6', '#081459'], // 31..40 Royal Blue
  ['#fff275', '#e0ba14', '#665104'], // 41..50 Gold Yellow
  ['#ffb066', '#f56a00', '#6b2a00'], // 51..60 Orange
  ['#ff666b', '#d6181f', '#5d0508'], // 61..70 Crimson Red
  ['#ff75ce', '#d81b8a', '#5e0639']  // 71..80 Magenta
];

export function ballPaletteForNumber(num) {
  const n = Number(num);
  if (!Number.isFinite(n) || n < 1) return KENO_BALL_PALETTES[6];
  const idx = Math.floor(Math.max(0, Math.min(79, n - 1)) / 10);
  return KENO_BALL_PALETTES[idx];
}

// Pixel-calibrated S-tube centerline in normalized [0..1] coordinates on studio_bg.jpg (1206x636)
const RAW_TUBE_ANCHORS = [
  [0.2725, 0.372], // Inside top suction cone of crystal globe
  [0.2725, 0.345], // Globe throat exit into vertical glass riser
  [0.2725, 0.131], // Vertical riser top T-cap
  [0.296,  0.129], // Upper arm start
  [0.543,  0.245], // Upper arm right end
  [0.560,  0.260], // Right U-bend #1 top
  [0.560,  0.298], // Right U-bend #1 bottom
  [0.541,  0.310], // Middle arm right start
  [0.417,  0.360], // Middle arm left end
  [0.400,  0.376], // Left U-bend top
  [0.400,  0.412], // Left U-bend bottom
  [0.417,  0.425], // Lower-middle arm left start
  [0.542,  0.487], // Lower-middle arm right end
  [0.560,  0.502], // Right U-bend #2 top
  [0.560,  0.538], // Right U-bend #2 bottom
  [0.540,  0.551], // Bottom collection rail right start
  [0.390,  0.607]  // Bottom collection rail left stop (at globe housing)
];

// Pixel-measured crystal globe inner glass cavity on studio_bg.jpg (1206x636)
const GLOBE_CX = 0.2688;
const GLOBE_CY = 0.5385;
const GLOBE_R = 0.1112;
const GLOBE_BALL_R = 0.0079;

// Exact video-matched tube ball fit (~90% of inner clear glass channel height)
const TUBE_BALL_R = 0.0074;
const TUBE_MASK_WIDTH = 0.0176;

const IS_MOBILE_DEVICE = (() => {
  try {
    const ua = String(navigator.userAgent || '');
    const touchMac = /Macintosh/i.test(ua) && Number(navigator.maxTouchPoints || 0) > 1;
    return /iPhone|iPad|iPod|Android|Mobile|Silk|Opera Mini/i.test(ua) || touchMac;
  } catch (_) {
    return false;
  }
})();

const QUALITY_WIDTH_MAP = {
  off: 640,
  '360p': 640,
  '480p': 854,
  '720p': IS_MOBILE_DEVICE ? 960 : 1280,
  '4k': IS_MOBILE_DEVICE ? 1440 : 1920
};

function traceRoundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, rad);
    return;
  }
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function detectAutoStudioQuality() {
  try {
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn) {
      if (conn.saveData) return '360p';
      const eff = String(conn.effectiveType || '').toLowerCase();
      const dl = Number(conn.downlink || 0);
      if (eff.includes('2g')) return '360p';
      if (eff === '3g' || (dl > 0 && dl < 2.0)) return '480p';
      if (dl >= 2.0 && dl < 6.0) return '720p';
    }
    const devMem = Number(navigator.deviceMemory || 0);
    if (devMem > 0 && devMem <= 3) return '480p';
  } catch (_) {}
  if (IS_MOBILE_DEVICE) return '720p';
  const dpr = window.devicePixelRatio || 1;
  return dpr >= 2 ? '4k' : '720p';
}

function buildSmoothCurvePoints(anchors, w, h, cornerRadiusFrac = 0.44) {
  const raw = anchors.map(([nx, ny]) => ({ x: nx * w, y: ny * h }));
  const pts = [raw[0]];
  for (let i = 1; i < raw.length - 1; i++) {
    const prev = raw[i - 1];
    const curr = raw[i];
    const next = raw[i + 1];
    const d1 = Math.hypot(curr.x - prev.x, curr.y - prev.y);
    const d2 = Math.hypot(next.x - curr.x, next.y - curr.y);
    const cut = Math.min(d1, d2) * cornerRadiusFrac;
    const pIn = {
      x: curr.x - ((curr.x - prev.x) / (d1 || 1)) * cut,
      y: curr.y - ((curr.y - prev.y) / (d1 || 1)) * cut
    };
    const pOut = {
      x: curr.x + ((next.x - curr.x) / (d2 || 1)) * cut,
      y: curr.y + ((next.y - curr.y) / (d2 || 1)) * cut
    };
    const segs = 12;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const omt = 1 - t;
      pts.push({
        x: omt * omt * pIn.x + 2 * omt * t * curr.x + t * t * pOut.x,
        y: omt * omt * pIn.y + 2 * omt * t * curr.y + t * t * pOut.y
      });
    }
  }
  pts.push(raw[raw.length - 1]);

  const cum = [0];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    total += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
    cum.push(total);
  }
  return { pts, cum, total };
}

function easeTubeTravel(tNorm) {
  const t = Math.max(0, Math.min(1, tNorm));
  if (t < 0.16) {
    const u = t / 0.16;
    return 0.16 * (u * u * (2.2 - 1.2 * u));
  }
  const u = (t - 0.16) / 0.84;
  const eased = 1 - Math.pow(1 - u, 2.15);
  return 0.16 + 0.84 * eased;
}

function hashSeed(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export class KenoStudioRenderer {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.callbacks = callbacks;

    this.qualityMode = 'auto';
    this.resolvedQuality = detectAutoStudioQuality();
    this.aspectRatio = 636 / 1206;

    this.tubeCanvas = document.createElement('canvas');
    this.tubeCanvas.width = canvas.width;
    this.tubeCanvas.height = canvas.height;
    this.tubeCtx = this.tubeCanvas.getContext('2d');

    this.pipTubeCanvas = document.createElement('canvas');
    this.pipTubeCanvas.width = 640;
    this.pipTubeCanvas.height = 440;
    this.pipTubeCtx = this.pipTubeCanvas.getContext('2d');

    this.bgImage = new Image();
    this.bgImage.decoding = 'async';
    this.bgLoaded = false;
    this.bgImage.onload = () => { this.bgLoaded = true; };
    this.bgImage.onerror = () => { this.bgLoaded = false; };
    this.bgImage.src = './assets/studio_bg.jpg';

    this.queueBalls = [];
    this.activeBallIndex = 0;
    this.revealedCount = 0;
    this.roundNumber = null;
    this.isDrawing = false;
    this.zoomMode = false;
    this.totalLabel = 'TOTAL';

    this.travelStartMs = 0;
    this.travelDurationMs = 1750;
    this.lastQueueLen = 0;
    this.lastQueueRound = null;
    this.landedCount = 0;
    this.finishNotifiedForRound = null;
    this.lastFrameMs = performance.now();
    this.lastDrawMs = 0;
    this.timeSec = 0;
    this.running = true;
    this.isActive = true;
    this.pageHidden = false;
    this.rafId = 0;
    this.errorCount = 0;

    this.polyCache = null;

    // 44 organic 3D lottery balls packed naturally along the lower curved glass bowl (NO grid rows!)
    this.simBalls = Array.from({ length: 44 }, (_, idx) => {
      const r1 = hashSeed(idx + 1);
      const r2 = hashSeed(idx + 101);
      const r3 = hashSeed(idx + 201);
      const r4 = hashSeed(idx + 301);
      const spreadAngle = Math.PI * 0.14 + r1 * (Math.PI * 0.72); // Bottom curved crescent
      const bowlRadius = 0.56 + r2 * 0.30;
      const sx = Math.cos(spreadAngle) * bowlRadius * 0.88;
      const sy = Math.min(0.84, 0.32 + Math.sin(spreadAngle) * bowlRadius * 0.58);
      return {
        num: ((idx * 17 + 5) % 80) + 1,
        x: sx,
        y: sy,
        z: r3 * 2 - 1, // -1 (back) to +1 (front)
        vx: (r4 - 0.5) * 0.25,
        vy: -r1 * 0.08,
        vz: (r2 - 0.5) * 0.45,
        prevX: sx,
        prevY: sy,
        rot: r3 * Math.PI * 2,
        vrot: (r4 - 0.5) * 3.8,
        phase: r1 * Math.PI * 2,
        freq: 1.7 + r2 * 2.1
      };
    });
    // Pre-allocated sort buffer (zero per-frame array allocation / GC spikes)
    this.sortedBalls = [...this.simBalls];

    this.onPageHide = () => { this.pageHidden = true; };
    this.onPageShow = () => {
      this.pageHidden = false;
      this.lastFrameMs = performance.now();
    };
    window.addEventListener('pagehide', this.onPageHide, { passive: true });
    window.addEventListener('pageshow', this.onPageShow, { passive: true });

    this.applyCanvasResolution();

    this.loop = this.loop.bind(this);
    this.rafId = requestAnimationFrame(this.loop);
  }

  setActive(active) {
    const next = Boolean(active);
    if (this.isActive === next) return;
    this.isActive = next;
    if (next) {
      this.lastFrameMs = performance.now();
    }
  }

  destroy() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    try {
      window.removeEventListener('pagehide', this.onPageHide);
      window.removeEventListener('pageshow', this.onPageShow);
    } catch (_) {}
  }

  setQuality(mode = 'auto') {
    const valid = ['off', 'auto', '4k', '720p', '480p', '360p'];
    const normalized = valid.includes(String(mode).toLowerCase()) ? String(mode).toLowerCase() : 'auto';
    this.qualityMode = normalized;
    this.resolvedQuality = normalized === 'auto' ? detectAutoStudioQuality() : normalized;
    this.applyCanvasResolution();
    return { mode: this.qualityMode, resolved: this.resolvedQuality };
  }

  getQualityInfo() {
    return { mode: this.qualityMode, resolved: this.resolvedQuality };
  }

  applyCanvasResolution() {
    const maxW = IS_MOBILE_DEVICE ? 1280 : 1920;
    const rawW = QUALITY_WIDTH_MAP[this.resolvedQuality] || (IS_MOBILE_DEVICE ? 960 : 1280);
    const targetW = Math.min(maxW, Math.max(480, rawW));
    const targetH = Math.round(targetW * this.aspectRatio);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
      this.polyCache = null;
    }
    try {
      this.ctx.imageSmoothingEnabled = true;
      this.ctx.imageSmoothingQuality = (!IS_MOBILE_DEVICE && (this.resolvedQuality === '4k' || this.resolvedQuality === '720p')) ? 'high' : 'medium';
    } catch (_) {}
  }

  setState({ queueBalls, revealedCount, isDrawing, zoomMode, totalLabel, roundNumber }) {
    const nextQueue = Array.isArray(queueBalls) ? queueBalls : [];
    const roundChanged = roundNumber !== this.lastQueueRound;

    if (!isDrawing) {
      this.queueBalls = [];
      this.activeBallIndex = 0;
      this.revealedCount = 0;
      this.announcedCount = 0;
      this.landedCount = 0;
      this.lastQueueLen = 0;
      this.lastQueueRound = roundNumber ?? null;
      this.travelStartMs = 0;
    } else {
      if (roundChanged || nextQueue.length < this.lastQueueLen) {
        this.lastQueueLen = 0;
        this.activeBallIndex = 0;
        this.revealedCount = 0;
        this.announcedCount = 0;
        this.landedCount = 0;
        this.finishNotifiedForRound = null;
        this.lastQueueRound = roundNumber ?? null;
        this.travelStartMs = 0;
        // Only pre-fill prior balls when joining genuinely mid-draw (4+ balls already elapsed).
        if (nextQueue.length >= 4) {
          this.revealedCount = nextQueue.length - 1;
          this.announcedCount = nextQueue.length - 1;
          this.landedCount = nextQueue.length - 1;
          this.activeBallIndex = nextQueue.length - 1;
          this.callbacks.onRevealChange?.(this.revealedCount, nextQueue[this.revealedCount - 1]);
        }
      }

      this.queueBalls = nextQueue;
      this.lastQueueLen = nextQueue.length;

      // Launch ONLY the next single ball if no ball is currently flying through the tube
      if (this.activeBallIndex < this.queueBalls.length && this.travelStartMs === 0) {
        this.activeBallIndex += 1;
        this.travelStartMs = performance.now();
        this.travelDurationMs = this.activeBallIndex >= 18 ? 1900 : 1750;
        this.callbacks.onBallLaunch?.(this.activeBallIndex, this.queueBalls[this.activeBallIndex - 1]);
      }

      if (typeof revealedCount === 'number' && revealedCount > this.revealedCount && roundChanged && nextQueue.length >= 4) {
        this.revealedCount = Math.min(revealedCount, nextQueue.length - 1);
      }
    }

    this.roundNumber = roundNumber ?? null;
    this.isDrawing = Boolean(isDrawing);
    this.zoomMode = Boolean(zoomMode);
    if (totalLabel) this.totalLabel = totalLabel;
  }

  destroy() {
    this.running = false;
  }

  getPoly(w, h) {
    if (!this.polyCache || this.polyCache.w !== w || this.polyCache.h !== h) {
      const curve = buildSmoothCurvePoints(RAW_TUBE_ANCHORS, w, h);
      this.polyCache = { w, h, ...curve };
    }
    return this.polyCache;
  }

  sampleAtDistance(poly, dist) {
    const d = Math.max(0, Math.min(poly.total, dist));
    for (let i = 0; i < poly.pts.length - 1; i++) {
      const d0 = poly.cum[i];
      const d1 = poly.cum[i + 1];
      if (d <= d1 || i === poly.pts.length - 2) {
        const len = Math.max(0.0001, d1 - d0);
        const t = Math.max(0, Math.min(1, (d - d0) / len));
        const p0 = poly.pts[i];
        const p1 = poly.pts[i + 1];
        return { x: p0.x + (p1.x - p0.x) * t, y: p0.y + (p1.y - p0.y) * t };
      }
    }
    return poly.pts[poly.pts.length - 1];
  }

  stepGlobePhysics(dt) {
    const balls = this.simBalls;
    const rNorm = 0.072;
    const maxR = 0.945 - rNorm; // Hugs exact curved lower bronze bowl with NO flat floating cutoff!
    const n = balls.length;
    const tSec = this.timeSec;

    for (let i = 0; i < n; i++) {
      const b = balls[i];
      b.prevX = b.x;
      b.prevY = b.y;

      if (this.isDrawing) {
        // Real chaotic pneumatic lottery mixer: strong center upward jet + side downdrafts + turbulent gusts!
        b.vy += 1.45 * dt; // Gravity pulling balls back down into the air jet
        const inCenterJet = Math.max(0, 1 - Math.abs(b.x) / 0.42);
        if (inCenterJet > 0 && b.y > -0.35) {
          const jetPulse = 3.9 + 1.8 * Math.sin(tSec * b.freq * 1.4 + b.phase);
          b.vy -= jetPulse * inCenterJet * (0.45 + 0.55 * (b.y + 0.5)) * dt;
          // Fan outward near the upper dome ceiling
          const fanOut = Math.max(0, 0.2 - b.y);
          b.vx += (b.x >= 0 ? 1 : -1) * (1.2 + fanOut * 2.4) * inCenterJet * dt;
        }
        // Downward & inward circulation along the left/right curved dome walls
        if (Math.abs(b.x) > 0.34) {
          b.vy += 0.95 * dt;
          b.vx -= Math.sign(b.x) * 0.72 * (b.y > 0.2 ? 1.5 : 0.45) * dt;
        }
        // Organic turbulent air flutter unique to each ball (prevents synchronized rows!)
        b.vx += Math.sin(tSec * b.freq * 1.9 + b.phase * 2.3) * 0.95 * dt;
        b.vy += Math.cos(tSec * b.freq * 1.6 + b.phase * 1.7) * 0.65 * dt;
        b.vz += Math.sin(tSec * b.freq * 1.1 + b.phase) * 0.75 * dt;

        // Slight aerodynamic drag & speed clamp
        b.vx *= 0.986;
        b.vy *= 0.986;
        b.vz *= 0.96;
        const speed = Math.hypot(b.vx, b.vy);
        if (speed > 2.25) {
          b.vx = (b.vx / speed) * 2.25;
          b.vy = (b.vy / speed) * 2.25;
        }
        b.vrot += (b.vx * 1.4 - b.vrot) * 2.2 * dt;
      } else {
        // True resting gravity: balls roll smoothly down into the curved bottom glass cradle!
        b.vy += 2.35 * dt;
        // Very subtle ambient micro-settle so they look alive without floating
        b.vx *= 0.84;
        b.vy *= 0.86;
        b.vz *= 0.90;
        b.vrot *= 0.85;
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z = Math.max(-1, Math.min(1, b.z + b.vz * dt));
      if (Math.abs(b.z) >= 0.99) b.vz *= -0.7;
      b.rot += b.vrot * dt;

      // Exact circular glass sphere wall collision (allows balls to curve all the way down the bowl!)
      const d = Math.hypot(b.x, b.y);
      if (d > maxR) {
        const nx = b.x / d;
        const ny = b.y / d;
        b.x = nx * maxR;
        b.y = ny * maxR;
        const vn = b.vx * nx + b.vy * ny;
        if (vn > 0) {
          const bounce = this.isDrawing ? 0.78 : 0.16;
          b.vx -= (1 + bounce) * vn * nx;
          b.vy -= (1 + bounce) * vn * ny;
          // Tangential friction spin against glass
          b.vrot += (-ny * b.vx + nx * b.vy) * 0.85;
        }
      }
    }

    // 3 relaxation passes for rock-solid natural pile packing with zero overlap or jitter
    const minDist = rNorm * 2.02;
    const passes = this.isDrawing ? 2 : 4;
    for (let pass = 0; pass < passes; pass++) {
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const a = balls[i];
          const b = balls[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          if (d > 0.0001 && d < minDist) {
            const nx = dx / d;
            const ny = dy / d;
            const overlap = (minDist - d) * 0.5;
            a.x -= nx * overlap;
            a.y -= ny * overlap;
            b.x += nx * overlap;
            b.y += ny * overlap;

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const sep = rvx * nx + rvy * ny;
            if (sep < 0) {
              const imp = -sep * (this.isDrawing ? 0.72 : 0.28);
              a.vx -= imp * nx;
              a.vy -= imp * ny;
              b.vx += imp * nx;
              b.vy += imp * ny;
            }
          }
        }
      }
      // Keep every relaxed ball strictly inside curved glass dome wall
      for (let i = 0; i < n; i++) {
        const b = balls[i];
        const d = Math.hypot(b.x, b.y);
        if (d > maxR) {
          const nx = b.x / d;
          const ny = b.y / d;
          b.x = nx * maxR;
          b.y = ny * maxR;
        }
      }
    }
  }

  drawFaceDisc(ctx, cx, cy, rx, ry, angleRad, num, scaleFont, ringColor = '#a8aeb8', faceColor = '#f0f2f5') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angleRad);

    ctx.fillStyle = ringColor;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 1.13, ry * 1.13, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = faceColor;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    if (num != null && Math.min(rx, ry) >= 2.2) {
      ctx.direction = 'ltr';
      ctx.fillStyle = '#0c1017';
      ctx.font = `800 ${Math.max(4, scaleFont)}px "Plus Jakarta Sans", "JetBrains Mono", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(num), 0, 0.3);
    }
    ctx.restore();
  }

  drawLotteryBall(ctx, x, y, r, num, rotationRad = 0, options = {}) {
    const {
      isSpotlight = false,
      depthAlpha = 1.0,
      drawShadow = false,
      glowColor = null,
      inGlobe = false,
      shade = 1.0, // 0.65 (back/bottom dark) .. 1.0 (front bright)
      paletteNum = null
    } = options;

    const pal = ballPaletteForNumber(paletteNum != null ? paletteNum : num);
    const [hi, base, deep] = pal;

    ctx.save();
    ctx.globalAlpha = depthAlpha;

    if (drawShadow) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
      ctx.beginPath();
      ctx.ellipse(x, y + r * 0.88, r * 0.86, r * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (glowColor && this.resolvedQuality !== 'off' && this.resolvedQuality !== '360p') {
      const aura = ctx.createRadialGradient(x, y, r * 0.65, x, y, r * 1.85);
      aura.addColorStop(0, glowColor);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.85, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    const grad = isSpotlight
      ? ctx.createRadialGradient(x - r * 0.28, y - r * 0.34, r * 0.05, x, y, r * 1.16)
      : ctx.createRadialGradient(x - r * 0.28, y - r * 0.32, r * 0.06, x, y, r * 1.24);
    grad.addColorStop(0, hi);
    grad.addColorStop(0.46, base);
    grad.addColorStop(1, deep);
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    if (isSpotlight) {
      const discR = r * 0.56;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, discR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(200, 212, 228, 0.72)';
      ctx.lineWidth = Math.max(0.7, r * 0.025);
      ctx.stroke();

      if (num != null && r >= 4.0) {
        ctx.direction = 'ltr';
        ctx.fillStyle = '#0c1017';
        ctx.font = `800 ${Math.max(8, Math.round(discR * 1.28))}px "Plus Jakarta Sans", "JetBrains Mono", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(num), x, y + r * 0.02);
      }

      const topGlare = ctx.createRadialGradient(x - r * 0.18, y - r * 0.58, 0, x - r * 0.18, y - r * 0.58, r * 0.62);
      topGlare.addColorStop(0, 'rgba(255,255,255,0.52)');
      topGlare.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = topGlare;
      ctx.beginPath();
      ctx.arc(x - r * 0.18, y - r * 0.58, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const ringColor = inGlobe ? 'rgba(182, 198, 218, 0.85)' : '#c2cedd';
      const faceColor = inGlobe ? 'rgba(244, 247, 252, 0.96)' : '#ffffff';
      const tilt = Math.sin(rotationRad) * 0.30;
      const shiftX = Math.sin(rotationRad * 0.9) * r * 0.10;
      const shiftY = Math.cos(rotationRad * 0.7) * r * 0.07;

      const label = inGlobe && shade < 0.78 ? null : num;
      this.drawFaceDisc(ctx, x - r * 0.04 + shiftX * 0.6, y - r * 0.69, r * 0.30, r * 0.17, tilt * 0.4, label, r * 0.28, ringColor, faceColor);
      this.drawFaceDisc(ctx, x + r * 0.06 - shiftX * 0.6, y + r * 0.71, r * 0.29, r * 0.16, -tilt * 0.4 + Math.PI, label, r * 0.26, ringColor, faceColor);
      this.drawFaceDisc(ctx, x - r * 0.72, y + r * 0.04 + shiftY, r * 0.18, r * 0.30, -Math.PI * 0.5 + tilt * 0.3, label, r * 0.28, ringColor, faceColor);
      this.drawFaceDisc(ctx, x + r * 0.72, y - r * 0.04 - shiftY, r * 0.18, r * 0.30, Math.PI * 0.5 + tilt * 0.3, label, r * 0.28, ringColor, faceColor);

      const discR = r * 0.41;
      this.drawFaceDisc(ctx, x + shiftX * 0.4, y + shiftY * 0.4, discR, discR, tilt * 0.22, label, Math.round(discR * 1.24), ringColor, faceColor);

      // Ambient occlusion darkening for back/lower balls so pile looks heavy & genuinely 3D inside glass!
      if (shade < 0.99) {
        ctx.fillStyle = `rgba(4, 7, 12, ${(1 - shade) * 0.62})`;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }

      const glare = ctx.createRadialGradient(x - r * 0.34, y - r * 0.38, 0, x - r * 0.34, y - r * 0.38, r * 0.46);
      glare.addColorStop(0, `rgba(255,255,255,${inGlobe ? 0.58 * shade : 0.78})`);
      glare.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glare;
      ctx.beginPath();
      ctx.arc(x - r * 0.34, y - r * 0.38, r * 0.46, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Crisp cool-white glass rim outline so obsidian-black balls render razor-sharp Full HD everywhere
    if (inGlobe) {
      ctx.strokeStyle = 'rgba(216, 228, 245, 0.26)';
      ctx.lineWidth = Math.max(0.65, r * 0.055);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (!isSpotlight) {
      ctx.strokeStyle = 'rgba(220, 232, 248, 0.38)';
      ctx.lineWidth = Math.max(0.7, r * 0.05);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(220, 232, 248, 0.42)';
      ctx.lineWidth = Math.max(1.0, r * 0.032);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  loop(nowMs) {
    if (!this.running) return;
    try {
      const dt = Math.min(0.032, Math.max(0.004, (nowMs - this.lastFrameMs) / 1000));
      this.lastFrameMs = nowMs;

      const hidden = this.pageHidden || document.hidden;
      const canDraw = !hidden && this.isActive;
      if (canDraw || this.isDrawing) {
        this.timeSec += dt;
        this.stepGlobePhysics(dt);
      }

      const travelProgress = this.isDrawing && this.travelStartMs > 0
        ? Math.min(1, (nowMs - this.travelStartMs) / this.travelDurationMs)
        : 1;

      if (this.isDrawing && this.queueBalls.length > 0 && this.activeBallIndex > 0) {
        const curIdx = Math.min(this.activeBallIndex, this.queueBalls.length);
        if ((this.announcedCount || 0) < curIdx && travelProgress >= 0.68) {
          this.announcedCount = curIdx;
          this.callbacks.onBallAnnounce?.(this.announcedCount, this.queueBalls[this.announcedCount - 1]);
        }
        if (this.landedCount < curIdx && travelProgress >= 0.90) {
          this.landedCount = curIdx;
          this.callbacks.onBallLand?.(this.landedCount, this.queueBalls[this.landedCount - 1]);
        }
        if (this.revealedCount < curIdx && travelProgress >= 0.90) {
          this.revealedCount = curIdx;
          this.callbacks.onRevealChange?.(this.revealedCount, this.queueBalls[this.revealedCount - 1]);
        }
        // Once the active ball finishes traveling, advance strictly 1 ball at a time if another ball is queued
        if (travelProgress >= 1) {
          if (this.activeBallIndex < this.queueBalls.length) {
            this.activeBallIndex += 1;
            this.travelStartMs = nowMs;
            this.travelDurationMs = this.activeBallIndex >= 18 ? 1900 : 1750;
            this.callbacks.onBallLaunch?.(this.activeBallIndex, this.queueBalls[this.activeBallIndex - 1]);
          } else {
            this.travelStartMs = 0;
          }
        }
        if (
          this.queueBalls.length >= 20 &&
          this.revealedCount >= 20 &&
          travelProgress >= 0.96 &&
          this.roundNumber != null &&
          this.finishNotifiedForRound !== this.roundNumber
        ) {
          this.finishNotifiedForRound = this.roundNumber;
          this.callbacks.onRoundAnimationComplete?.(this.roundNumber);
        }
      }

      if (canDraw) {
        const minDrawIntervalMs = IS_MOBILE_DEVICE
          ? (this.isDrawing ? 16 : 33)
          : (this.isDrawing ? 16 : 33);
        if (nowMs - this.lastDrawMs >= minDrawIntervalMs) {
          this.lastDrawMs = nowMs;
          this.draw(travelProgress);
        }
      }
      this.errorCount = 0;
    } catch (_) {
      this.errorCount += 1;
    }

    if (this.running && this.errorCount < 30) {
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  traceTubePath(ctx, pts) {
    ctx.beginPath();
    pts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
  }

  drawChristmasLights(ctx, w, h) {
    if (this.resolvedQuality === 'off' || this.resolvedQuality === '360p') return;
    const lights = [
      [0.114, 0.148, 1, 0.2], [0.098, 0.205, 0, 1.1], [0.128, 0.220, 2, 2.4],
      [0.084, 0.275, 3, 3.3], [0.112, 0.288, 1, 4.1], [0.138, 0.305, 4, 0.9],
      [0.070, 0.355, 5, 1.8], [0.102, 0.365, 0, 2.9], [0.132, 0.378, 2, 4.7],
      [0.156, 0.402, 1, 5.4], [0.064, 0.440, 2, 0.6], [0.094, 0.452, 4, 2.1],
      [0.124, 0.465, 3, 3.8], [0.152, 0.488, 0, 1.4], [0.204, 0.095, 1, 0.7],
      [0.224, 0.145, 0, 2.3], [0.198, 0.195, 2, 3.9], [0.222, 0.250, 3, 5.2],
      [0.375, 0.075, 1, 1.2], [0.420, 0.085, 0, 2.6], [0.478, 0.055, 2, 4.0],
      [0.525, 0.068, 1, 5.5], [0.585, 0.072, 3, 0.8], [0.635, 0.088, 4, 2.2],
      [0.752, 0.085, 1, 0.4], [0.772, 0.140, 2, 1.9], [0.748, 0.200, 0, 3.2],
      [0.770, 0.260, 4, 4.6], [0.750, 0.325, 3, 5.8], [0.772, 0.388, 1, 1.3]
    ];
    const palette = [
      [255, 59, 48], [255, 214, 10], [48, 209, 88], [56, 189, 248], [255, 159, 10], [191, 90, 242]
    ];
    const baseR = 0.0082 * w;
    const shift = Math.floor(this.timeSec * 0.42);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const [nx, ny, cIdx, phase] of lights) {
      const px = nx * w;
      const py = ny * h;
      const pulse = 0.36 + 0.64 * (0.5 + 0.5 * Math.sin(this.timeSec * 2.4 + phase));
      const [r, g, b] = palette[(cIdx + shift) % palette.length];
      const haloR = baseR * (1.2 + 0.4 * pulse);
      const grad = ctx.createRadialGradient(px, py, 0, px, py, haloR);
      grad.addColorStop(0, `rgba(255,255,255,${(0.84 * pulse).toFixed(2)})`);
      grad.addColorStop(0.32, `rgba(${r},${g},${b},${(0.72 * pulse).toFixed(2)})`);
      grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, haloR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Subtle frosted glass dome + modern thin brushed-champagne hairline border framing the crystal globe cleanly!
   */
  drawGlobeGlassOverlay(ctx, cx, cy, r) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    // Soft curved glass mist + inner dark edge vignette so balls genuinely feel enclosed INSIDE glass
    const mist = ctx.createRadialGradient(cx - r * 0.16, cy - r * 0.22, r * 0.10, cx, cy, r * 1.04);
    mist.addColorStop(0, 'rgba(248, 246, 242, 0.15)');
    mist.addColorStop(0.58, 'rgba(220, 222, 224, 0.10)');
    mist.addColorStop(0.84, 'rgba(65, 58, 56, 0.18)');
    mist.addColorStop(1, 'rgba(12, 9, 8, 0.42)');
    ctx.fillStyle = mist;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    // Subtle upper-left curved studio reflection arc
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.90, Math.PI * 1.12, Math.PI * 1.44);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
    ctx.lineWidth = Math.max(1.4, r * 0.020);
    ctx.lineCap = 'round';
    ctx.stroke();

    // Dual warm studio ceiling-lamp reflections
    ctx.fillStyle = 'rgba(255, 252, 240, 0.42)';
    ctx.beginPath();
    traceRoundRectPath(ctx, cx - r * 0.20, cy - r * 0.36, r * 0.16, r * 0.13, r * 0.03);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 252, 240, 0.52)';
    ctx.beginPath();
    ctx.arc(cx + r * 0.19, cy - r * 0.28, r * 0.095, 0, Math.PI * 2);
    ctx.fill();

    // Subtle suction funnel cone when air blower is active
    if (this.isDrawing) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = Math.max(1, r * 0.014);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.12, cy - r * 0.02);
      ctx.lineTo(cx - r * 0.055, cy - r * 0.42);
      ctx.moveTo(cx + r * 0.12, cy - r * 0.02);
      ctx.lineTo(cx + r * 0.055, cy - r * 0.42);
      ctx.stroke();
    }

    ctx.restore();

    // Sleek, subtle, modern thin rim border framing the crystal globe cleanly (requested by user!)
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.008, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(14, 10, 8, 0.52)';
    ctx.lineWidth = Math.max(2.2, r * 0.026);
    ctx.stroke();

    const rimGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    rimGrad.addColorStop(0, 'rgba(242, 214, 148, 0.65)');
    rimGrad.addColorStop(0.5, 'rgba(180, 142, 72, 0.36)');
    rimGrad.addColorStop(1, 'rgba(232, 198, 122, 0.58)');
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.002, 0, Math.PI * 2);
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = Math.max(1.2, r * 0.013);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Completely removes baked-in fake UI from studio_bg.jpg:
   * - Top-right baked KENO KN839863 pill (user marked with yellow X!)
   * - Top-left baked TVBET / green logo watermark
   * - Bottom-right baked mute/cam/fullscreen icons
   */
  eraseBakedWatermarks(ctx, w, h) {
    if (!this.bgLoaded) return;
    const iw = this.bgImage.naturalWidth || 1206;
    const ih = this.bgImage.naturalHeight || 636;
    ctx.save();
    // 1. Bottom-right baked static icons -> clone clean adjacent lodge wood texture
    ctx.drawImage(
      this.bgImage,
      0.640 * iw, 0.855 * ih, 0.175 * iw, 0.138 * ih,
      0.825 * w,  0.855 * h,  0.176 * w,  0.138 * h
    );
    const fade = ctx.createLinearGradient(0.820 * w, 0, 0.855 * w, 0);
    fade.addColorStop(0, 'rgba(38, 25, 16, 0.0)');
    fade.addColorStop(1, 'rgba(28, 19, 12, 0.18)');
    ctx.fillStyle = fade;
    ctx.fillRect(0.820 * w, 0.855 * h, 0.04 * w, 0.138 * h);

    // 2. Top-right baked KENO KN839863 badge -> clone clean ceiling/wall directly underneath
    ctx.drawImage(
      this.bgImage,
      0.790 * iw, 0.068 * ih, 0.210 * iw, 0.062 * ih,
      0.785 * w,  0.000 * h,  0.215 * w,  0.064 * h
    );
    // 3. Top-left baked TVBET + green ball watermark -> clone clean dark foliage underneath
    ctx.drawImage(
      this.bgImage,
      0.000 * iw, 0.062 * ih, 0.155 * iw, 0.060 * ih,
      0.000 * w,  0.000 * h,  0.155 * w,  0.060 * h
    );
    ctx.restore();
  }

  draw(travelProgress) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // 1. Full 1:1 uncropped broadcast studio photograph
    if (this.bgLoaded) {
      ctx.drawImage(this.bgImage, 0, 0, w, h);
    } else {
      ctx.fillStyle = '#24140c';
      ctx.fillRect(0, 0, w, h);
    }

    // Permanently remove all baked-in watermarks & static icons from the photo!
    this.eraseBakedWatermarks(ctx, w, h);

    this.drawChristmasLights(ctx, w, h);

    // 2. Crystal Globe with Realistic Depth-Sorted Balls + Curved Bowl Grounding
    const globeCx = GLOBE_CX * w;
    const globeCy = GLOBE_CY * h;
    const globeR = GLOBE_R * w;
    const globeBallR = GLOBE_BALL_R * w;

    ctx.save();
    ctx.beginPath();
    ctx.arc(globeCx, globeCy, globeR, 0, Math.PI * 2);
    ctx.clip();

    // Soft dark lower bowl mask cleanly hides the static photo pile inside studio_bg.jpg so only ONE living pile shows!
    const cradleGrad = ctx.createLinearGradient(globeCx, globeCy + globeR * 0.05, globeCx, globeCy + globeR * 1.02);
    cradleGrad.addColorStop(0, 'rgba(18, 13, 14, 0.0)');
    cradleGrad.addColorStop(0.45, 'rgba(24, 16, 17, 0.62)');
    cradleGrad.addColorStop(0.82, 'rgba(18, 11, 13, 0.88)');
    cradleGrad.addColorStop(1, 'rgba(12, 8, 9, 0.94)');
    ctx.fillStyle = cradleGrad;
    ctx.fillRect(globeCx - globeR, globeCy, globeR * 2, globeR);

    if (this.isDrawing) {
      ctx.fillStyle = 'rgba(20, 14, 12, 0.14)';
      ctx.fillRect(globeCx - globeR, globeCy - globeR, globeR * 2, globeR * 2);
    }

    // Sort balls back-to-front by z-depth for authentic 3D sphere volume (reuse pre-allocated buffer)
    this.sortedBalls.sort((a, b) => a.z - b.z);
    const sortedBalls = this.sortedBalls;
    for (let i = 0; i < sortedBalls.length; i++) {
      const b = sortedBalls[i];
      const bx = globeCx + b.x * globeR;
      const by = globeCy + b.y * globeR;
      const depthNorm = (b.z + 1) * 0.5; // 0 (back) .. 1 (front)
      const bowlShade = b.y > 0.45 ? Math.max(0.68, 1 - (b.y - 0.45) * 0.52) : 1.0;
      const shade = (0.64 + 0.36 * depthNorm) * bowlShade;
      const drawR = globeBallR * (0.88 + 0.14 * depthNorm);

      // Motion blur trail behind fast-moving balls during air draw
      if (this.isDrawing && this.resolvedQuality !== 'off') {
        const px = globeCx + b.prevX * globeR;
        const py = globeCy + b.prevY * globeR;
        const dx = bx - px;
        const dy = by - py;
        if (Math.hypot(dx, dy) > 0.5) {
          this.drawLotteryBall(ctx, bx - dx * 1.9, by - dy * 1.9, drawR * 0.94, null, b.rot, {
            inGlobe: true,
            depthAlpha: 0.20,
            shade: shade * 0.85,
            paletteNum: b.num
          });
        }
      }

      this.drawLotteryBall(ctx, bx, by, drawR, b.num, b.rot, {
        inGlobe: true,
        depthAlpha: 0.82 + 0.16 * depthNorm,
        shade
      });
    }

    ctx.restore();

    // Frosted glass mist + ceiling lamp reflections + subtle sleek modern rim border
    this.drawGlobeGlassOverlay(ctx, globeCx, globeCy, globeR);

    // 3. Smooth Bezier S-Tube Ball Queue + Flying Ball strictly masked INSIDE real glass channel
    const poly = this.getPoly(w, h);
    const tubeBallR = TUBE_BALL_R * w;
    const spacing = tubeBallR * 2.02;
    const tubeMaskWidth = TUBE_MASK_WIDTH * w;
    const activeCount = this.isDrawing ? Math.min(this.activeBallIndex, this.queueBalls.length) : 0;
    const latestBall = activeCount > 0 ? this.queueBalls[activeCount - 1] : null;
    const isLastThree = activeCount >= 18;
    const settledCount = this.isDrawing && travelProgress < 0.94
      ? Math.max(0, activeCount - 1)
      : activeCount;

    const widePositions = [];
    for (let i = 0; i < Math.min(20, settledCount); i++) {
      const slotDist = Math.max(0, poly.total - tubeBallR * 1.15 - i * spacing);
      const pos = this.sampleAtDistance(poly, slotDist);
      widePositions.push({ pos, num: this.queueBalls[i], index: i });
    }

    let flyingPos = null;
    if (this.isDrawing && latestBall != null && travelProgress < 0.94) {
      const idx = Math.max(0, activeCount - 1);
      const targetDist = Math.max(0, poly.total - tubeBallR * 1.15 - idx * spacing);
      const eased = easeTubeTravel(travelProgress / 0.94);
      flyingPos = this.sampleAtDistance(poly, targetDist * eased);
    }

    if (this.tubeCanvas.width !== w || this.tubeCanvas.height !== h) {
      this.tubeCanvas.width = w;
      this.tubeCanvas.height = h;
    }
    const tCtx = this.tubeCtx;
    tCtx.clearRect(0, 0, w, h);
    tCtx.save();

    widePositions.forEach(({ pos, num, index }) => {
      const glow = index >= 17 ? 'rgba(255, 214, 10, 0.34)' : null;
      this.drawLotteryBall(tCtx, pos.x, pos.y, tubeBallR, num, index * 0.72, {
        depthAlpha: 0.98,
        drawShadow: true,
        glowColor: glow
      });
    });
    if (flyingPos && latestBall != null) {
      const glow = isLastThree ? 'rgba(255, 214, 10, 0.50)' : null;
      this.drawLotteryBall(tCtx, flyingPos.x, flyingPos.y, tubeBallR, latestBall, travelProgress * 20, {
        depthAlpha: 0.99,
        drawShadow: true,
        glowColor: glow
      });
    }

    tCtx.globalCompositeOperation = 'destination-in';
    tCtx.lineCap = 'round';
    tCtx.lineJoin = 'round';
    tCtx.lineWidth = tubeMaskWidth;
    tCtx.strokeStyle = '#ffffff';
    this.traceTubePath(tCtx, poly.pts);
    tCtx.stroke();
    tCtx.restore();

    ctx.drawImage(this.tubeCanvas, 0, 0);

    if (widePositions.length > 0 || flyingPos != null) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = tubeMaskWidth * 0.88;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
      this.traceTubePath(ctx, poly.pts);
      ctx.stroke();
      ctx.restore();
    }

    const topMask = ctx.createLinearGradient(0, 0, 0, h * 0.08);
    topMask.addColorStop(0, 'rgba(10, 12, 18, 0.36)');
    topMask.addColorStop(1, 'rgba(10, 12, 18, 0)');
    ctx.fillStyle = topMask;
    ctx.fillRect(0, 0, w, h * 0.08);

    // 4. Zoomed PiP S-tube Inset (exact gold-framed framing + auto-fit RTL/LTR TOTAL text!)
    const showPip = this.resolvedQuality !== 'off' && (this.isDrawing || this.zoomMode);
    if (showPip) {
      const cropL = 0.376, cropT = 0.312, cropR = 0.592, cropB = 0.642;
      const pipL = 0.542 * w, pipT = 0.116 * h, pipW = 0.408 * w, pipH = 0.556 * h;
      const cornerR = Math.round(h * 0.020);

      ctx.save();
      ctx.beginPath();
      traceRoundRectPath(ctx, pipL, pipT, pipW, pipH, cornerR);
      ctx.clip();

      if (this.bgLoaded) {
        const iw = this.bgImage.naturalWidth || 1206;
        const ih = this.bgImage.naturalHeight || 636;
        ctx.drawImage(
          this.bgImage,
          cropL * iw, cropT * ih, (cropR - cropL) * iw, (cropB - cropT) * ih,
          pipL, pipT, pipW, pipH
        );
      }

      const scaleX = pipW / ((cropR - cropL) * w);
      const scaleY = pipH / ((cropB - cropT) * h);
      const avgScale = (scaleX + scaleY) * 0.5;
      const zoomBallR = tubeBallR * avgScale * 0.96;

      const mapPip = (pos) => ({
        x: pipL + ((pos.x / w - cropL) / (cropR - cropL)) * pipW,
        y: pipT + ((pos.y / h - cropT) / (cropB - cropT)) * pipH
      });

      const pw = Math.max(1, Math.round(pipW));
      const ph = Math.max(1, Math.round(pipH));
      if (this.pipTubeCanvas.width !== pw || this.pipTubeCanvas.height !== ph) {
        this.pipTubeCanvas.width = pw;
        this.pipTubeCanvas.height = ph;
      }
      const pCtx = this.pipTubeCtx;
      pCtx.clearRect(0, 0, pw, ph);
      pCtx.save();

      widePositions.forEach(({ pos, num, index }) => {
        const mp = mapPip(pos);
        const lx = mp.x - pipL;
        const ly = mp.y - pipT;
        if (lx > -zoomBallR && lx < pipW + zoomBallR && ly > -zoomBallR && ly < pipH + zoomBallR) {
          this.drawLotteryBall(pCtx, lx, ly, zoomBallR, num, index * 0.72, {
            depthAlpha: 0.99,
            drawShadow: true,
            glowColor: index >= 17 ? 'rgba(255, 214, 10, 0.36)' : null
          });
        }
      });

      if (flyingPos && latestBall != null) {
        const mf = mapPip(flyingPos);
        const lx = mf.x - pipL;
        const ly = mf.y - pipT;
        if (lx > -zoomBallR && lx < pipW + zoomBallR && ly > -zoomBallR && ly < pipH + zoomBallR) {
          this.drawLotteryBall(pCtx, lx, ly, zoomBallR, latestBall, travelProgress * 20, {
            depthAlpha: 0.99,
            drawShadow: true,
            glowColor: isLastThree ? 'rgba(255, 214, 10, 0.54)' : null
          });
        }
      }

      pCtx.globalCompositeOperation = 'destination-in';
      pCtx.lineCap = 'round';
      pCtx.lineJoin = 'round';
      pCtx.lineWidth = tubeMaskWidth * avgScale;
      pCtx.strokeStyle = '#ffffff';
      pCtx.beginPath();
      poly.pts.forEach((pt, idx) => {
        const mp = mapPip(pt);
        const lx = mp.x - pipL;
        const ly = mp.y - pipT;
        if (idx === 0) pCtx.moveTo(lx, ly);
        else pCtx.lineTo(lx, ly);
      });
      pCtx.stroke();
      pCtx.restore();

      ctx.drawImage(this.pipTubeCanvas, pipL, pipT);

      if (widePositions.length > 0 || flyingPos != null) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = tubeMaskWidth * avgScale * 0.88;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
        ctx.beginPath();
        poly.pts.forEach((pt, idx) => {
          const mp = mapPip(pt);
          if (idx === 0) ctx.moveTo(mp.x, mp.y);
          else ctx.lineTo(mp.x, mp.y);
        });
        ctx.stroke();
        ctx.restore();
      }

      // Spotlight pure ruby-red reveal badge & auto-fitted TOTAL/سەرجەم strictly inside the open dark gap between S-tube arms!
      const revealedList = this.queueBalls.slice(0, this.revealedCount);
      const spotlightNum = revealedList[revealedList.length - 1];
      if (spotlightNum != null) {
        const sx = pipL + pipW * 0.18;
        const sy = pipT + pipH * 0.595;
        const pulse = isLastThree ? (1 + 0.05 * Math.sin(this.timeSec * 5.2)) : 1;
        const sr = pipH * 0.145 * pulse;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
        ctx.beginPath();
        ctx.arc(sx, sy + sr * 0.11, sr * 1.08, 0, Math.PI * 2);
        ctx.fill();
        this.drawLotteryBall(ctx, sx, sy, sr, spotlightNum, 0, {
          isSpotlight: true,
          depthAlpha: 1.0,
          glowColor: isLastThree ? 'rgba(255, 214, 10, 0.55)' : null
        });
      }

      if (revealedList.length > 0) {
        const sum = revealedList.reduce((a, b) => a + b, 0);
        const rawLabel = (this.totalLabel || 'TOTAL').trim();
        const isRtlLabel = /[\u0600-\u06FF]/.test(rawLabel);
        const maxSlotW = pipW * 0.35;
        let fontSize = Math.round(pipH * 0.072);
        const labelPart = isRtlLabel ? `: ${rawLabel}` : `${rawLabel}: `;
        const sumPart = String(sum);

        ctx.save();
        ctx.direction = 'ltr';
        ctx.textBaseline = 'middle';
        if (!IS_MOBILE_DEVICE) {
          ctx.shadowColor = 'rgba(0, 0, 0, 0.90)';
          ctx.shadowBlur = Math.max(4, Math.round(pipH * 0.018));
        }

        let labelW = 0;
        let sumW = 0;
        while (fontSize > 9) {
          ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", "Noto Sans Arabic", sans-serif`;
          labelW = ctx.measureText(labelPart).width;
          ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
          sumW = ctx.measureText(sumPart).width;
          if (labelW + sumW <= maxSlotW) break;
          fontSize -= 1;
        }

        const tx = pipL + pipW * 0.33;
        const ty = pipT + pipH * 0.625;
        ctx.textAlign = 'left';

        if (isRtlLabel) {
          ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
          ctx.fillStyle = '#ffffff';
          ctx.fillText(sumPart, tx, ty);
          ctx.font = `600 ${fontSize}px "Noto Sans Arabic", "Plus Jakarta Sans", sans-serif`;
          ctx.fillStyle = 'rgba(225, 227, 232, 0.90)';
          ctx.fillText(`: ${rawLabel}`, tx + sumW + 3, ty);
        } else {
          ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
          ctx.fillStyle = 'rgba(225, 227, 232, 0.90)';
          ctx.fillText(labelPart, tx, ty);
          ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
          ctx.fillStyle = '#ffffff';
          ctx.fillText(sumPart, tx + labelW, ty);
        }
        ctx.restore();
      }

      ctx.restore();

      // Thin crisp brushed-gold PiP frame border
      const borderGrad = ctx.createLinearGradient(pipL, pipT, pipL + pipW, pipT + pipH);
      borderGrad.addColorStop(0, '#f0d38d');
      borderGrad.addColorStop(0.5, '#c4963a');
      borderGrad.addColorStop(1, '#e7c678');
      ctx.strokeStyle = borderGrad;
      ctx.lineWidth = Math.max(1.8, Math.round(h * 0.0040));
      ctx.beginPath();
      traceRoundRectPath(ctx, pipL, pipT, pipW, pipH, cornerR);
      ctx.stroke();
    }
  }
}
