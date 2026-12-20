/**
 * NovaKeno Studio 4K HTML5 Canvas Renderer
 * - Matched to live lodge broadcast video style: slight zoom-in framing (1.13x), metallic dark-bronze & brushed-gold globe rim,
 *   frosted translucent gold-trimmed S-tube, and signature glossy ruby-crimson & white multi-window balls
 * - Dynamic quality presets (Off / Auto / 4K / 720p / 480p / 360p) auto-tuned to internet speed via navigator.connection
 * - Razor-sharp up to 2560px (4K-class) backing buffer with high-quality smoothing even when zoomed or fullscreen
 * - Strict tube-first reveal: ball leaves globe -> travels through S-tube -> fires onRevealChange -> pops into LIVE DRAW row
 */

const RUBY_BALL_PALETTE = ['#ff6670', '#c41428', '#4a040c']; // Signature glossy ruby-crimson ball matching studio videos
const SPOTLIGHT_RUBY_PALETTE = ['#ff5f6a', '#dc1626', '#6b040f'];

// Pixel-calibrated S-tube centerline in normalized [0..1] studio coordinates (verified on studio_bg.jpg 1206x636)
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

const QUALITY_WIDTH_MAP = {
  off: 854,
  '360p': 640,
  '480p': 854,
  '720p': 1280,
  '4k': 2560
};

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
      if (eff === '4g' || dl >= 6.0) return '4k';
    }
  } catch (_) {}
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
    const segs = 10;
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
    this.bgLoaded = false;
    this.bgImage.onload = () => { this.bgLoaded = true; };
    this.bgImage.src = './assets/studio_bg.jpg';

    this.queueBalls = [];
    this.revealedCount = 0;
    this.roundNumber = null;
    this.isDrawing = false;
    this.zoomMode = false;
    this.totalLabel = 'TOTAL';

    this.travelStartMs = 0;
    this.travelDurationMs = 2350;
    this.lastQueueLen = 0;
    this.lastQueueRound = null;
    this.landedCount = 0;
    this.finishNotifiedForRound = null;
    this.lastFrameMs = performance.now();
    this.timeSec = 0;
    this.running = true;

    this.polyCache = null;

    // 45 real-physics ruby-red studio balls inside normalized unit circle (radius = 1.0)
    this.simBalls = Array.from({ length: 45 }, (_, idx) => {
      const col = idx % 9;
      const row = Math.floor(idx / 9);
      return {
        num: ((idx * 17 + 3) % 80) + 1,
        x: (col - 4) * 0.145 + (row % 2) * 0.05,
        y: 0.42 + row * 0.095,
        vx: ((idx % 5) - 2) * 0.12,
        vy: -0.05 * (idx % 4),
        rot: idx * 0.65,
        vrot: ((idx % 2 === 0 ? 1 : -1) * (1.1 + (idx % 5) * 0.28))
      };
    });

    this.applyCanvasResolution();

    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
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
    const targetW = QUALITY_WIDTH_MAP[this.resolvedQuality] || 1280;
    const targetH = Math.round(targetW * this.aspectRatio);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
      this.polyCache = null;
    }
    try {
      this.ctx.imageSmoothingEnabled = true;
      this.ctx.imageSmoothingQuality = (this.resolvedQuality === '4k' || this.resolvedQuality === '720p') ? 'high' : 'medium';
    } catch (_) {}
  }

  setState({ queueBalls, revealedCount, isDrawing, zoomMode, totalLabel, roundNumber }) {
    const nextQueue = Array.isArray(queueBalls) ? queueBalls : [];
    const roundChanged = roundNumber !== this.lastQueueRound;

    if (!isDrawing) {
      this.queueBalls = [];
      this.revealedCount = 0;
      this.landedCount = 0;
      this.lastQueueLen = 0;
      this.lastQueueRound = roundNumber ?? null;
      this.travelStartMs = 0;
    } else {
      if (roundChanged || nextQueue.length < this.lastQueueLen) {
        this.lastQueueLen = 0;
        this.revealedCount = 0;
        this.landedCount = 0;
        this.finishNotifiedForRound = null;
        this.lastQueueRound = roundNumber ?? null;
      }

      if (nextQueue.length !== this.lastQueueLen) {
        if (nextQueue.length > 1 && this.revealedCount < nextQueue.length - 1) {
          this.revealedCount = nextQueue.length - 1;
          this.callbacks.onRevealChange?.(this.revealedCount, nextQueue[this.revealedCount - 1]);
        }
        this.lastQueueLen = nextQueue.length;
        this.travelStartMs = performance.now();
        this.travelDurationMs = nextQueue.length >= 18 ? 2450 : 2250;
        this.callbacks.onBallLaunch?.(nextQueue.length, nextQueue[nextQueue.length - 1]);
      }
      this.queueBalls = nextQueue;
      if (typeof revealedCount === 'number' && revealedCount > this.revealedCount) {
        this.revealedCount = revealedCount;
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
    const rNorm = 0.068;
    const maxR = 1.0 - rNorm - 0.02;
    const n = balls.length;

    for (let i = 0; i < n; i++) {
      const b = balls[i];
      if (this.isDrawing) {
        b.vy += 0.72 * dt;
        if (b.y > 0.16 && Math.abs(b.x) < 0.34) {
          b.vy -= (2.45 + 0.35 * Math.sin(this.timeSec * 3.1 + i)) * dt;
          b.vx += ((i % 2 === 0 ? 1 : -1) * 0.48 + Math.sin(this.timeSec * 2.3 + i) * 0.35) * dt;
        }
        const distC = Math.hypot(b.x, b.y) || 0.01;
        b.vx += (-b.y / distC) * 0.18 * dt;
        b.vy += (b.x / distC) * 0.14 * dt;
        const speed = Math.hypot(b.vx, b.vy);
        if (speed > 1.35) {
          b.vx = (b.vx / speed) * 1.35;
          b.vy = (b.vy / speed) * 1.35;
        }
        b.vx *= 0.992;
        b.vy *= 0.992;
      } else {
        b.vy += 1.65 * dt;
        b.vx *= 0.90;
        b.vy *= 0.90;
        b.vx += Math.sin(this.timeSec * 1.3 + i) * 0.025 * dt;
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.vrot * (this.isDrawing ? dt * 1.2 : dt * 0.15);

      const d = Math.hypot(b.x, b.y);
      if (d > maxR) {
        const nx = b.x / d;
        const ny = b.y / d;
        b.x = nx * maxR;
        b.y = ny * maxR;
        const vn = b.vx * nx + b.vy * ny;
        if (vn > 0) {
          const bounce = this.isDrawing ? 0.78 : 0.25;
          b.vx -= (1 + bounce) * vn * nx;
          b.vy -= (1 + bounce) * vn * ny;
        }
      }
    }

    const minDist = rNorm * 2.02;
    for (let pass = 0; pass < 2; pass++) {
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
              const imp = -sep * 0.65;
              a.vx -= imp * nx;
              a.vy -= imp * ny;
              b.vx += imp * nx;
              b.vy += imp * ny;
            }
          }
        }
      }
    }
  }

  /**
   * Signature glossy ruby-crimson & white multi-window Keno ball (exact match to uploaded studio videos!).
   */
  drawMultiFaceBall(ctx, x, y, r, num, rotationRad = 0, isSpotlight = false, depthAlpha = 1.0, glowColor = null) {
    const [hi, base, deep] = isSpotlight ? SPOTLIGHT_RUBY_PALETTE : RUBY_BALL_PALETTE;
    ctx.save();
    ctx.globalAlpha = depthAlpha;

    if (glowColor && this.resolvedQuality !== 'off' && this.resolvedQuality !== '360p') {
      const aura = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 1.9);
      aura.addColorStop(0, glowColor);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.9, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    const grad = ctx.createRadialGradient(x - r * 0.30, y - r * 0.32, r * 0.08, x, y, r * 1.32);
    grad.addColorStop(0, hi);
    grad.addColorStop(0.54, base);
    grad.addColorStop(1, deep);
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Classic curved white multi-window stripes like the video's casino balls
    const sideShift = Math.sin(rotationRad) * r * 0.14;
    ctx.fillStyle = 'rgba(248, 248, 250, 0.90)';
    if (!isSpotlight) {
      ctx.beginPath();
      ctx.ellipse(x - r * 0.45 + sideShift, y - r * 0.66, r * 0.30, r * 0.15, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x + r * 0.68 - sideShift, y + r * 0.14, r * 0.22, r * 0.32, 0.25, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(x - r * 0.80, y - r * 0.04, r * 0.14, r * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x + r * 0.74, y - r * 0.46, r * 0.18, r * 0.18, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    const discX = isSpotlight ? x : x - r * 0.05;
    const discY = isSpotlight ? y : y + r * 0.04;
    const discR = r * (isSpotlight ? 0.56 : 0.47);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(discX, discY, discR, 0, Math.PI * 2);
    ctx.fill();

    if (num != null && r >= 4.0) {
      ctx.fillStyle = '#111216';
      ctx.font = `800 ${Math.max(7, Math.round(discR * 1.24))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(num), discX, discY + 0.5);
    }

    const glare = ctx.createRadialGradient(x - r * 0.36, y - r * 0.38, 0, x - r * 0.36, y - r * 0.38, r * 0.45);
    glare.addColorStop(0, 'rgba(255,255,255,0.82)');
    glare.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glare;
    ctx.beginPath();
    ctx.arc(x - r * 0.36, y - r * 0.38, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = isSpotlight ? 'rgba(255,255,255,0.68)' : 'rgba(255,255,255,0.34)';
    ctx.lineWidth = Math.max(0.7, r * (isSpotlight ? 0.045 : 0.06));
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  loop(nowMs) {
    if (!this.running) return;
    const dt = Math.min(0.035, Math.max(0.004, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;
    this.timeSec += dt;

    this.stepGlobePhysics(dt);

    const travelProgress = this.isDrawing && this.travelStartMs > 0
      ? Math.min(1, (nowMs - this.travelStartMs) / this.travelDurationMs)
      : 1;

    if (this.isDrawing && this.queueBalls.length > 0) {
      if (this.landedCount < this.queueBalls.length && travelProgress >= 0.91) {
        this.landedCount = this.queueBalls.length;
        this.callbacks.onBallLand?.(this.landedCount, this.queueBalls[this.landedCount - 1]);
      }
      if (this.revealedCount < this.queueBalls.length && travelProgress >= 0.91) {
        this.revealedCount = this.queueBalls.length;
        this.callbacks.onRevealChange?.(this.revealedCount, this.queueBalls[this.revealedCount - 1]);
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

    if (!document.hidden) {
      this.draw(travelProgress);
    }
    requestAnimationFrame(this.loop);
  }

  traceTubePath(ctx, pts, offsetX = 0, offsetY = 0, scaleX = 1, scaleY = 1) {
    ctx.beginPath();
    pts.forEach((p, idx) => {
      const px = offsetX + p.x * scaleX;
      const py = offsetY + p.y * scaleY;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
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
    const baseR = 0.0085 * w;
    const shift = Math.floor(this.timeSec * 0.45);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const [nx, ny, cIdx, phase] of lights) {
      const px = nx * w;
      const py = ny * h;
      const pulse = 0.38 + 0.62 * (0.5 + 0.5 * Math.sin(this.timeSec * 2.5 + phase));
      const [r, g, b] = palette[(cIdx + shift) % palette.length];
      const haloR = baseR * (1.25 + 0.42 * pulse);
      const grad = ctx.createRadialGradient(px, py, 0, px, py, haloR);
      grad.addColorStop(0, `rgba(255,255,255,${(0.86 * pulse).toFixed(2)})`);
      grad.addColorStop(0.32, `rgba(${r},${g},${b},${(0.78 * pulse).toFixed(2)})`);
      grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, haloR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Draws crisp metallic dark-bronze & brushed-gold globe rim bezel matching the uploaded studio videos!
   */
  drawCrystalGlobeFrame(ctx, cx, cy, r) {
    ctx.save();

    // Subtle dark outer contact bezel shadow
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.032, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(18, 12, 8, 0.88)';
    ctx.lineWidth = r * 0.058;
    ctx.stroke();

    // Smoked metallic bronze outer ring
    const outerGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    outerGrad.addColorStop(0, '#5f4f3c');
    outerGrad.addColorStop(0.32, '#241c15');
    outerGrad.addColorStop(0.65, '#8a7251');
    outerGrad.addColorStop(1, '#201812');
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.022, 0, Math.PI * 2);
    ctx.strokeStyle = outerGrad;
    ctx.lineWidth = r * 0.036;
    ctx.stroke();

    // Warm brushed-gold inner bezel ring
    const goldGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    goldGrad.addColorStop(0, '#f3dba0');
    goldGrad.addColorStop(0.45, '#c99c42');
    goldGrad.addColorStop(0.78, '#f0d28b');
    goldGrad.addColorStop(1, '#9d742b');
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.004, 0, Math.PI * 2);
    ctx.strokeStyle = goldGrad;
    ctx.lineWidth = Math.max(1.5, r * 0.014);
    ctx.stroke();

    // Crisp curved top-left studio glass reflection arc
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.89, Math.PI * 1.08, Math.PI * 1.48);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = Math.max(1.5, r * 0.022);
    ctx.lineCap = 'round';
    ctx.stroke();

    // Secondary soft inner highlight dot
    ctx.beginPath();
    ctx.arc(cx - r * 0.28, cy - r * 0.42, r * 0.08, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fill();

    ctx.restore();
  }

  /**
   * Draws warm gold-trimmed translucent edge rails around the S-tube channel (exact video look!).
   */
  drawGoldTubeTrim(ctx, pts, maskWidth, mapFn = null) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const trace = () => {
      ctx.beginPath();
      pts.forEach((pt, idx) => {
        const p = mapFn ? mapFn(pt) : pt;
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
    };

    // Subtle dark metallic border flank
    trace();
    ctx.lineWidth = maskWidth * 1.18;
    ctx.strokeStyle = 'rgba(32, 22, 14, 0.44)';
    ctx.stroke();

    // Crisp brushed-gold outer tube edge
    trace();
    ctx.lineWidth = maskWidth * 1.09;
    ctx.strokeStyle = 'rgba(224, 188, 108, 0.62)';
    ctx.stroke();

    // Frosted translucent inner glass highlight sheen
    trace();
    ctx.lineWidth = maskWidth * 0.94;
    ctx.strokeStyle = 'rgba(244, 248, 255, 0.14)';
    ctx.stroke();
    ctx.restore();
  }

  draw(travelProgress) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Apply subtle broadcast camera zoom-in framing (1.13x) focused on the crystal globe + S-tube!
    const zoomScale = 1.13;
    const focusX = 0.42 * w;
    const focusY = 0.41 * h;
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(zoomScale, zoomScale);
    ctx.translate(-focusX, -focusY);

    if (this.bgLoaded) {
      ctx.drawImage(this.bgImage, 0, 0, w, h);
    } else {
      ctx.fillStyle = '#24140c';
      ctx.fillRect(0, 0, w, h);
    }

    this.drawChristmasLights(ctx, w, h);

    // Mask baked-in corner icons of studio_bg.jpg so only our sleek dock appears
    ctx.save();
    ctx.fillStyle = '#0c0f15';
    ctx.beginPath();
    ctx.roundRect(w * 0.822, h * 0.828, w * 0.176, h * 0.168, 18);
    ctx.fill();
    ctx.restore();

    // 1. Tumbling glossy ruby-crimson balls inside the frosted crystal globe
    const globeCx = 0.271 * w;
    const globeCy = 0.534 * h;
    const globeR = 0.095 * w;
    const globeBallR = 0.0063 * w;

    ctx.save();
    ctx.beginPath();
    ctx.arc(globeCx, globeCy, globeR, 0, Math.PI * 2);
    ctx.clip();

    if (this.isDrawing) {
      ctx.fillStyle = 'rgba(22,18,16,0.16)';
      ctx.beginPath();
      ctx.arc(globeCx, globeCy, globeR, 0, Math.PI * 2);
      ctx.fill();
    }

    this.simBalls.forEach((b) => {
      const bx = globeCx + b.x * globeR;
      const by = globeCy + b.y * globeR;
      this.drawMultiFaceBall(ctx, bx, by, globeBallR, b.num, b.rot, false, this.isDrawing ? 0.94 : 0.84);
    });

    const mist = ctx.createRadialGradient(globeCx - globeR * 0.22, globeCy - globeR * 0.24, globeR * 0.08, globeCx, globeCy, globeR * 1.15);
    mist.addColorStop(0, 'rgba(246,243,238,0.28)');
    mist.addColorStop(0.58, 'rgba(212,218,224,0.15)');
    mist.addColorStop(1, 'rgba(20,24,32,0.26)');
    ctx.fillStyle = mist;
    ctx.beginPath();
    ctx.arc(globeCx, globeCy, globeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp metallic bronze + brushed-gold crystal globe bezel matching the videos!
    this.drawCrystalGlobeFrame(ctx, globeCx, globeCy, globeR);

    // 2. Tube Ball Queue + Flying Ball strictly masked INSIDE the gold-trimmed S-tube
    const poly = this.getPoly(w, h);
    const tubeBallR = 0.0063 * w;
    const spacing = tubeBallR * 2.04;
    const tubeMaskWidth = 0.0150 * w;
    const latestBall = this.queueBalls[this.queueBalls.length - 1];
    const isLastThree = this.queueBalls.length >= 18;
    const settledCount = this.isDrawing && travelProgress < 0.94
      ? Math.max(0, this.queueBalls.length - 1)
      : this.queueBalls.length;

    const widePositions = [];
    for (let i = 0; i < Math.min(20, settledCount); i++) {
      const slotDist = Math.max(0, poly.total - tubeBallR * 1.15 - i * spacing);
      const pos = this.sampleAtDistance(poly, slotDist);
      widePositions.push({ pos, num: this.queueBalls[i], index: i });
    }

    let flyingPos = null;
    if (this.isDrawing && latestBall != null && travelProgress < 0.94) {
      const idx = Math.max(0, this.queueBalls.length - 1);
      const targetDist = Math.max(0, poly.total - tubeBallR * 1.15 - idx * spacing);
      const tNorm = Math.min(1, travelProgress / 0.94);
      const eased = tNorm < 0.5
        ? 2 * tNorm * tNorm
        : 1 - Math.pow(-2 * tNorm + 2, 2) / 2;
      flyingPos = this.sampleAtDistance(poly, targetDist * eased);
    }

    // Subtle gold tube border rails behind/around the active glass channel
    this.drawGoldTubeTrim(ctx, poly.pts, tubeMaskWidth);

    if (this.tubeCanvas.width !== w || this.tubeCanvas.height !== h) {
      this.tubeCanvas.width = w;
      this.tubeCanvas.height = h;
    }
    const tCtx = this.tubeCtx;
    tCtx.clearRect(0, 0, w, h);
    tCtx.save();
    widePositions.forEach(({ pos, num, index }) => {
      const glow = index >= 17 ? 'rgba(255, 214, 10, 0.36)' : null;
      this.drawMultiFaceBall(tCtx, pos.x, pos.y, tubeBallR, num, index * 0.7, false, 0.96, glow);
    });
    if (flyingPos && latestBall != null) {
      const glow = isLastThree ? 'rgba(255, 214, 10, 0.55)' : null;
      this.drawMultiFaceBall(tCtx, flyingPos.x, flyingPos.y, tubeBallR * (isLastThree ? 1.04 : 1.0), latestBall, travelProgress * 16, false, 0.98, glow);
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

    // Un-zoom before drawing top gradient veil & crisp gold-framed PiP camera overlay
    ctx.restore();

    const topMask = ctx.createLinearGradient(0, 0, 0, h * 0.12);
    topMask.addColorStop(0, 'rgba(11,14,20,0.92)');
    topMask.addColorStop(1, 'rgba(11,14,20,0)');
    ctx.fillStyle = topMask;
    ctx.fillRect(0, 0, w, h * 0.12);

    // 3. Zoomed PiP S-tube Inset (disabled when quality === 'off' to save data/CPU)
    const showPip = this.resolvedQuality !== 'off' && (this.isDrawing || this.zoomMode);
    if (showPip) {
      const cropL = 0.372, cropT = 0.340, cropR = 0.590, cropB = 0.625;
      const pipL = 0.534 * w, pipT = 0.122 * h, pipW = 0.422 * w, pipH = 0.562 * h;
      const cornerR = Math.round(h * 0.022);

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(pipL, pipT, pipW, pipH, cornerR);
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

      // Gold-trimmed zoomed S-tube rails inside PiP
      this.drawGoldTubeTrim(ctx, poly.pts, tubeMaskWidth * avgScale, mapPip);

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
          this.drawMultiFaceBall(pCtx, lx, ly, zoomBallR, num, index * 0.65, false, 0.97, index >= 17 ? 'rgba(255, 214, 10, 0.40)' : null);
        }
      });

      if (flyingPos && latestBall != null) {
        const mf = mapPip(flyingPos);
        const lx = mf.x - pipL;
        const ly = mf.y - pipT;
        if (lx > -zoomBallR && lx < pipW + zoomBallR && ly > -zoomBallR && ly < pipH + zoomBallR) {
          this.drawMultiFaceBall(pCtx, lx, ly, zoomBallR * (isLastThree ? 1.04 : 1.0), latestBall, travelProgress * 16, false, 0.99, isLastThree ? 'rgba(255, 214, 10, 0.58)' : null);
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

      // Spotlight vivid ruby-red reveal badge & running TOTAL strictly tube-first
      const revealedList = this.queueBalls.slice(0, this.revealedCount);
      const spotlightNum = revealedList[revealedList.length - 1];
      if (spotlightNum != null) {
        const sx = pipL + pipW * 0.22;
        const sy = pipT + pipH * 0.515;
        const pulse = isLastThree ? (1 + 0.06 * Math.sin(this.timeSec * 5.2)) : 1;
        const sr = pipH * 0.145 * pulse;
        ctx.fillStyle = 'rgba(0,0,0,0.58)';
        ctx.beginPath();
        ctx.arc(sx, sy + sr * 0.12, sr * 1.1, 0, Math.PI * 2);
        ctx.fill();
        this.drawMultiFaceBall(ctx, sx, sy, sr, spotlightNum, 0.1, true, 1.0, isLastThree ? 'rgba(255, 214, 10, 0.65)' : null);
      }

      if (revealedList.length > 0) {
        const sum = revealedList.reduce((a, b) => a + b, 0);
        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${Math.round(pipH * 0.090)}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,0.88)';
        ctx.shadowBlur = Math.max(4, Math.round(pipH * 0.02));
        ctx.fillText(`${this.totalLabel || 'TOTAL'}: ${sum}`, pipL + pipW * 0.36, pipT + pipH * 0.52);
        ctx.shadowBlur = 0;
      }

      ctx.restore();

      // Brushed-gold border frame matching video 1 & video 2!
      const borderGrad = ctx.createLinearGradient(pipL, pipT, pipL + pipW, pipT + pipH);
      borderGrad.addColorStop(0, '#f0d38d');
      borderGrad.addColorStop(0.5, '#c4963a');
      borderGrad.addColorStop(1, '#e7c678');
      ctx.strokeStyle = borderGrad;
      ctx.lineWidth = Math.max(2, Math.round(h * 0.0048));
      ctx.beginPath();
      ctx.roundRect(pipL, pipT, pipW, pipH, cornerR);
      ctx.stroke();
    }
  }
}
