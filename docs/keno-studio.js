/**
 * NovaKeno Studio 4K HTML5 Canvas Renderer
 * - 100% matched to the uploaded live lodge broadcast video:
 *   full uncropped framing (brass pedestal, crystal globe, bolted bronze rim, suction cone, S-tube),
 *   exact 5-window silver-rimmed ruby-crimson lottery balls with rotated numbers on every visible face,
 *   frosted glass globe with ceiling-lamp reflections & air-blower motion trail,
 *   clean pure-ruby spotlight ball with centered white disc, and two-tone TOTAL: sum inside the gold-framed PiP
 * - Dynamic quality presets (Off / Auto / 4K / 720p / 480p / 360p) auto-tuned to internet speed
 * - Strict tube-first reveal: ball rises through suction cone -> rolls through S-tube -> settles -> updates bottom tray
 */

// Exact video-matched ruby-crimson multi-window lottery ball colors
const RUBY_BALL_PALETTE = ['#f23850', '#c4122e', '#4c0512'];
const SPOTLIGHT_RUBY_PALETTE = ['#ff2e4c', '#d40c24', '#5c020e'];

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
const GLOBE_R = 0.1110;
const GLOBE_BALL_R = 0.0072;

// Exact video-matched tube ball fit (~90% of inner clear glass channel height)
const TUBE_BALL_R = 0.0074;
const TUBE_MASK_WIDTH = 0.0176;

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

/**
 * Two-stage air-blower suction + gravity roll easing matching the real video machine:
 * - 0.00..0.16: crisp air suction rising straight up through funnel cone into vertical riser & T-cap
 * - 0.16..0.94: smooth rapid gravity glide along S-tube bends to final stacked position
 */
function easeTubeTravel(tNorm) {
  const t = Math.max(0, Math.min(1, tNorm));
  if (t < 0.16) {
    const u = t / 0.16;
    return 0.16 * (u * u * (2.2 - 1.2 * u));
  }
  const u = (t - 0.16) / 0.84;
  // Slightly snappier mid-tube speed with gentle cushioned arrival
  const eased = 1 - Math.pow(1 - u, 2.15);
  return 0.16 + 0.84 * eased;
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

    // 48 real-physics ruby-crimson lottery balls inside the normalized unit crystal sphere (radius = 1.0)
    this.simBalls = Array.from({ length: 48 }, (_, idx) => {
      const col = idx % 8;
      const row = Math.floor(idx / 8);
      return {
        num: ((idx * 13 + 7) % 80) + 1,
        x: (col - 3.5) * 0.14 + (row % 2) * 0.055,
        y: 0.36 + row * 0.09,
        vx: ((idx % 5) - 2) * 0.14,
        vy: -0.06 * (idx % 4),
        prevX: (col - 3.5) * 0.14,
        prevY: 0.36 + row * 0.09,
        rot: idx * 0.65,
        vrot: (idx % 2 === 0 ? 1 : -1) * (1.2 + (idx % 5) * 0.32)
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
    const rNorm = 0.064;
    const maxR = 1.0 - rNorm - 0.03;
    const n = balls.length;

    for (let i = 0; i < n; i++) {
      const b = balls[i];
      b.prevX = b.x;
      b.prevY = b.y;
      if (this.isDrawing) {
        b.vy += 0.68 * dt;
        // High-pressure upward air jet in the center feeding the glass suction cone
        if (b.y > 0.08 && Math.abs(b.x) < 0.36) {
          b.vy -= (2.85 + 0.45 * Math.sin(this.timeSec * 3.4 + i)) * dt;
          b.vx += ((i % 2 === 0 ? 1 : -1) * 0.56 + Math.sin(this.timeSec * 2.7 + i) * 0.40) * dt;
        }
        // Subtle vortex swirl around crystal dome walls
        const distC = Math.hypot(b.x, b.y) || 0.01;
        b.vx += (-b.y / distC) * 0.24 * dt;
        b.vy += (b.x / distC) * 0.16 * dt;
        const speed = Math.hypot(b.vx, b.vy);
        if (speed > 1.55) {
          b.vx = (b.vx / speed) * 1.55;
          b.vy = (b.vy / speed) * 1.55;
        }
        b.vx *= 0.992;
        b.vy *= 0.992;
      } else {
        // Settle softly at bottom cradle bowl matching studio_bg.jpg idle pile
        b.vy += 1.75 * dt;
        b.vx *= 0.88;
        b.vy *= 0.88;
        b.vx += Math.sin(this.timeSec * 1.1 + i) * 0.016 * dt;
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.vrot * (this.isDrawing ? dt * 1.5 : dt * 0.08);

      // Keep balls tucked strictly inside the curved glass bowl & off the very bottom dark bezel
      const d = Math.hypot(b.x, b.y);
      if (d > maxR) {
        const nx = b.x / d;
        const ny = b.y / d;
        b.x = nx * maxR;
        b.y = ny * maxR;
        const vn = b.vx * nx + b.vy * ny;
        if (vn > 0) {
          const bounce = this.isDrawing ? 0.82 : 0.22;
          b.vx -= (1 + bounce) * vn * nx;
          b.vy -= (1 + bounce) * vn * ny;
        }
      }
      if (!this.isDrawing && b.y > 0.72) {
        b.y = 0.72;
        if (b.vy > 0) b.vy *= -0.15;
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
   * Draws a small foreshortened silver-rimmed white window disc with the ball number printed inside it.
   */
  drawFaceDisc(ctx, cx, cy, rx, ry, angleRad, num, scaleFont) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angleRad);

    // Subtle brushed silver-gray ring around every printed window (matches video balls!)
    ctx.fillStyle = '#aeb3bc';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 1.14, ry * 1.14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pure white inner printed circle/oval
    ctx.fillStyle = '#f4f5f7';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    if (num != null && Math.min(rx, ry) >= 2.2) {
      ctx.fillStyle = '#181a1f';
      ctx.font = `800 ${Math.max(4, scaleFont)}px "Plus Jakarta Sans", "JetBrains Mono", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(num), 0, 0.3);
    }
    ctx.restore();
  }

  /**
   * 100% Video-Exact Keno Ball Renderer:
   * - Standard ball (`isSpotlight = false`): Deep ruby-crimson sphere with 5 silver-rimmed white windows
   *   showing the ball's real number from multiple foreshortened angles (front, top, bottom, left, right)!
   * - Spotlight ball (`isSpotlight = true`): Clean vivid glossy ruby-red sphere with single large crisp white circle!
   */
  drawLotteryBall(ctx, x, y, r, num, rotationRad = 0, isSpotlight = false, depthAlpha = 1.0, drawShadow = false, glowColor = null) {
    const [hi, base, deep] = isSpotlight ? SPOTLIGHT_RUBY_PALETTE : RUBY_BALL_PALETTE;
    ctx.save();
    ctx.globalAlpha = depthAlpha;

    if (drawShadow) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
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

    // Rich 3D glossy ruby-crimson sphere shading
    const grad = isSpotlight
      ? ctx.createRadialGradient(x - r * 0.26, y - r * 0.34, r * 0.06, x, y, r * 1.18)
      : ctx.createRadialGradient(x - r * 0.28, y - r * 0.30, r * 0.08, x, y, r * 1.28);
    grad.addColorStop(0, hi);
    grad.addColorStop(0.56, base);
    grad.addColorStop(1, deep);
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    if (isSpotlight) {
      // Exact spotlight badge from video (clean pure-red sphere + crisp centered white circle + bold black digits)
      const discR = r * 0.54;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, discR, 0, Math.PI * 2);
      ctx.fill();

      if (num != null && r >= 4.0) {
        ctx.fillStyle = '#111216';
        ctx.font = `800 ${Math.max(8, Math.round(discR * 1.26))}px "Plus Jakarta Sans", "JetBrains Mono", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(num), x, y + r * 0.02);
      }

      // Soft upper specular crescent
      const topGlare = ctx.createRadialGradient(x - r * 0.16, y - r * 0.56, 0, x - r * 0.16, y - r * 0.56, r * 0.62);
      topGlare.addColorStop(0, 'rgba(255,255,255,0.42)');
      topGlare.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = topGlare;
      ctx.beginPath();
      ctx.arc(x - r * 0.16, y - r * 0.56, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Exact multi-window lottery ball from video: subtle rotating 5-face silver-ringed discs with rotated numbers!
      const tilt = Math.sin(rotationRad) * 0.28;
      const shiftX = Math.sin(rotationRad * 0.9) * r * 0.09;
      const shiftY = Math.cos(rotationRad * 0.7) * r * 0.06;

      // Top foreshortened window
      this.drawFaceDisc(ctx, x - r * 0.04 + shiftX * 0.6, y - r * 0.69, r * 0.30, r * 0.17, tilt * 0.4, num, r * 0.29);
      // Bottom foreshortened window
      this.drawFaceDisc(ctx, x + r * 0.06 - shiftX * 0.6, y + r * 0.71, r * 0.29, r * 0.16, -tilt * 0.4 + Math.PI, num, r * 0.27);
      // Left foreshortened window
      this.drawFaceDisc(ctx, x - r * 0.72, y + r * 0.04 + shiftY, r * 0.18, r * 0.30, -Math.PI * 0.5 + tilt * 0.3, num, r * 0.29);
      // Right foreshortened window
      this.drawFaceDisc(ctx, x + r * 0.72, y - r * 0.04 - shiftY, r * 0.18, r * 0.30, Math.PI * 0.5 + tilt * 0.3, num, r * 0.29);

      // Front primary circular silver-rimmed number window
      const fx = x + shiftX * 0.4;
      const fy = y + shiftY * 0.4;
      const discR = r * 0.40;
      this.drawFaceDisc(ctx, fx, fy, discR, discR, tilt * 0.22, num, Math.round(discR * 1.24));

      // Crisp glossy studio specular highlight over acrylic shell
      const glare = ctx.createRadialGradient(x - r * 0.34, y - r * 0.38, 0, x - r * 0.34, y - r * 0.38, r * 0.48);
      glare.addColorStop(0, 'rgba(255,255,255,0.70)');
      glare.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glare;
      ctx.beginPath();
      ctx.arc(x - r * 0.34, y - r * 0.38, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Subtle crisp glass rim
    if (!isSpotlight) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = Math.max(0.6, r * 0.045);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = Math.max(0.8, r * 0.025);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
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
   * Subtle frosted glass dome + dual ceiling-lamp reflections matching crop_13_globe.jpg
   * without painting any heavy fake ring over the photorealistic bronze bezel in studio_bg.jpg!
   */
  drawGlobeGlassOverlay(ctx, cx, cy, r) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    // Soft translucent frosted mist (leaves inner suction cone clearly visible!)
    const mist = ctx.createRadialGradient(cx - r * 0.14, cy - r * 0.18, r * 0.12, cx, cy, r * 1.06);
    mist.addColorStop(0, 'rgba(246, 244, 240, 0.14)');
    mist.addColorStop(0.62, 'rgba(218, 220, 222, 0.10)');
    mist.addColorStop(0.88, 'rgba(180, 178, 174, 0.16)');
    mist.addColorStop(1, 'rgba(18, 16, 14, 0.28)');
    ctx.fillStyle = mist;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    // Subtle upper-left curved studio reflection arc
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.90, Math.PI * 1.12, Math.PI * 1.44);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = Math.max(1.5, r * 0.022);
    ctx.lineCap = 'round';
    ctx.stroke();

    // Two realistic warm studio ceiling lamp reflections (matching video globe!)
    ctx.fillStyle = 'rgba(255, 252, 240, 0.45)';
    ctx.beginPath();
    ctx.roundRect(cx - r * 0.20, cy - r * 0.36, r * 0.16, r * 0.13, r * 0.03);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 252, 240, 0.56)';
    ctx.beginPath();
    ctx.arc(cx + r * 0.19, cy - r * 0.28, r * 0.095, 0, Math.PI * 2);
    ctx.fill();

    // Subtle curved clear suction funnel hint at top-center throat
    if (this.isDrawing) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
      ctx.lineWidth = Math.max(1, r * 0.014);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.12, cy - r * 0.02);
      ctx.lineTo(cx - r * 0.055, cy - r * 0.42);
      ctx.moveTo(cx + r * 0.12, cy - r * 0.02);
      ctx.lineTo(cx + r * 0.055, cy - r * 0.42);
      ctx.stroke();
    }

    ctx.restore();
  }

  draw(travelProgress) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Full 1:1 uncropped broadcast framing (shows full brass pedestal, crystal globe, suction cone, S-tube & lodge!)
    if (this.bgLoaded) {
      ctx.drawImage(this.bgImage, 0, 0, w, h);
    } else {
      ctx.fillStyle = '#24140c';
      ctx.fillRect(0, 0, w, h);
    }

    this.drawChristmasLights(ctx, w, h);

    // Clean subtle wood-matched dock backing over baked-in bottom-right icons of studio_bg.jpg
    ctx.save();
    const dockBg = ctx.createLinearGradient(w * 0.825, h * 0.84, w, h);
    dockBg.addColorStop(0, 'rgba(12, 14, 19, 0.72)');
    dockBg.addColorStop(1, 'rgba(10, 12, 16, 0.90)');
    ctx.fillStyle = dockBg;
    ctx.beginPath();
    ctx.roundRect(w * 0.828, h * 0.848, w * 0.172, h * 0.152, Math.round(h * 0.022));
    ctx.fill();
    ctx.restore();

    // 1. Tumbling multi-window ruby-crimson lottery balls inside the real crystal globe cavity
    const globeCx = GLOBE_CX * w;
    const globeCy = GLOBE_CY * h;
    const globeR = GLOBE_R * w;
    const globeBallR = GLOBE_BALL_R * w;

    ctx.save();
    ctx.beginPath();
    ctx.arc(globeCx, globeCy, globeR, 0, Math.PI * 2);
    ctx.clip();

    if (this.isDrawing) {
      ctx.fillStyle = 'rgba(20, 15, 12, 0.10)';
      ctx.fillRect(globeCx - globeR, globeCy - globeR, globeR * 2, globeR * 2);
    }

    this.simBalls.forEach((b) => {
      const bx = globeCx + b.x * globeR;
      const by = globeCy + b.y * globeR;
      // Subtle air-blower motion trail when swirling fast (exact look of crop_13_globe.jpg!)
      if (this.isDrawing && this.resolvedQuality !== 'off') {
        const px = globeCx + b.prevX * globeR;
        const py = globeCy + b.prevY * globeR;
        const dx = bx - px;
        const dy = by - py;
        if (Math.hypot(dx, dy) > 0.6) {
          this.drawLotteryBall(ctx, bx - dx * 1.8, by - dy * 1.8, globeBallR * 0.96, null, b.rot, false, 0.22, false);
        }
      }
      this.drawLotteryBall(ctx, bx, by, globeBallR, b.num, b.rot, false, this.isDrawing ? 0.90 : 0.86, false);
    });

    ctx.restore();

    // Frosted dome mist + realistic dual studio ceiling reflections
    this.drawGlobeGlassOverlay(ctx, globeCx, globeCy, globeR);

    // 2. Smooth Bezier S-Tube Ball Queue + Flying Ball strictly masked INSIDE the real glass S-tube channel
    const poly = this.getPoly(w, h);
    const tubeBallR = TUBE_BALL_R * w;
    const spacing = tubeBallR * 2.02;
    const tubeMaskWidth = TUBE_MASK_WIDTH * w;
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
      this.drawLotteryBall(tCtx, pos.x, pos.y, tubeBallR, num, index * 0.72, false, 0.98, true, glow);
    });
    if (flyingPos && latestBall != null) {
      const glow = isLastThree ? 'rgba(255, 214, 10, 0.50)' : null;
      this.drawLotteryBall(tCtx, flyingPos.x, flyingPos.y, tubeBallR, latestBall, travelProgress * 20, false, 0.99, true, glow);
    }

    // Mask balls cleanly inside the real frosted glass S-tube channel (zero fake painted borders!)
    tCtx.globalCompositeOperation = 'destination-in';
    tCtx.lineCap = 'round';
    tCtx.lineJoin = 'round';
    tCtx.lineWidth = tubeMaskWidth;
    tCtx.strokeStyle = '#ffffff';
    this.traceTubePath(tCtx, poly.pts);
    tCtx.stroke();
    tCtx.restore();

    ctx.drawImage(this.tubeCanvas, 0, 0);

    // Subtle glass specular glaze over active tube channel without obscuring real bronze edges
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

    // Gentle top vignette only on top 8% so lamps and wreath stay vivid like video
    const topMask = ctx.createLinearGradient(0, 0, 0, h * 0.08);
    topMask.addColorStop(0, 'rgba(10, 12, 18, 0.38)');
    topMask.addColorStop(1, 'rgba(10, 12, 18, 0)');
    ctx.fillStyle = topMask;
    ctx.fillRect(0, 0, w, h * 0.08);

    // 3. Zoomed PiP S-tube Inset (exact crop & framing from v_03_pip_open.jpg & crop_52_tube.jpg!)
    const showPip = this.resolvedQuality !== 'off' && (this.isDrawing || this.zoomMode);
    if (showPip) {
      const cropL = 0.376, cropT = 0.312, cropR = 0.592, cropB = 0.642;
      const pipL = 0.542 * w, pipT = 0.116 * h, pipW = 0.408 * w, pipH = 0.556 * h;
      const cornerR = Math.round(h * 0.020);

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
          this.drawLotteryBall(pCtx, lx, ly, zoomBallR, num, index * 0.72, false, 0.99, true, index >= 17 ? 'rgba(255, 214, 10, 0.36)' : null);
        }
      });

      if (flyingPos && latestBall != null) {
        const mf = mapPip(flyingPos);
        const lx = mf.x - pipL;
        const ly = mf.y - pipT;
        if (lx > -zoomBallR && lx < pipW + zoomBallR && ly > -zoomBallR && ly < pipH + zoomBallR) {
          this.drawLotteryBall(pCtx, lx, ly, zoomBallR, latestBall, travelProgress * 20, false, 0.99, true, isLastThree ? 'rgba(255, 214, 10, 0.54)' : null);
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

      // Subtle glossy tube sheen inside zoomed PiP window (zero fake gold stripes!)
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

      // Spotlight pure ruby-red reveal badge & clean two-tone TOTAL: sum (exact match to crop_55_spot.jpg!)
      const revealedList = this.queueBalls.slice(0, this.revealedCount);
      const spotlightNum = revealedList[revealedList.length - 1];
      if (spotlightNum != null) {
        const sx = pipL + pipW * 0.21;
        const sy = pipT + pipH * 0.515;
        const pulse = isLastThree ? (1 + 0.05 * Math.sin(this.timeSec * 5.2)) : 1;
        const sr = pipH * 0.165 * pulse;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
        ctx.beginPath();
        ctx.arc(sx, sy + sr * 0.11, sr * 1.08, 0, Math.PI * 2);
        ctx.fill();
        this.drawLotteryBall(ctx, sx, sy, sr, spotlightNum, 0, true, 1.0, false, isLastThree ? 'rgba(255, 214, 10, 0.55)' : null);
      }

      if (revealedList.length > 0) {
        const sum = revealedList.reduce((a, b) => a + b, 0);
        const labelText = `${this.totalLabel || 'TOTAL'}: `;
        const sumText = String(sum);
        const fontSize = Math.round(pipH * 0.088);
        const tx = pipL + pipW * 0.39;
        const ty = pipT + pipH * 0.525;

        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = Math.max(4, Math.round(pipH * 0.018));

        ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = 'rgba(225, 227, 232, 0.88)';
        ctx.fillText(labelText, tx, ty);
        const labelW = ctx.measureText(labelText).width;

        ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = '#ffffff';
        ctx.fillText(sumText, tx + labelW, ty);
        ctx.shadowBlur = 0;
      }

      ctx.restore();

      // Thin crisp brushed-gold PiP frame border (matches video 1!)
      const borderGrad = ctx.createLinearGradient(pipL, pipT, pipL + pipW, pipT + pipH);
      borderGrad.addColorStop(0, '#f0d38d');
      borderGrad.addColorStop(0.5, '#c4963a');
      borderGrad.addColorStop(1, '#e7c678');
      ctx.strokeStyle = borderGrad;
      ctx.lineWidth = Math.max(1.8, Math.round(h * 0.0040));
      ctx.beginPath();
      ctx.roundRect(pipL, pipT, pipW, pipH, cornerR);
      ctx.stroke();
    }
  }
}
