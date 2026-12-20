/**
 * NovaKeno Studio 4K HTML5 Canvas Renderer
 * - Real 60fps 2D physics tumbling balls inside the crystal globe (steady, calm pneumatic air-jet)
 * - Smooth Bezier-rounded S-tube centerline calibrated to ./assets/studio_bg.jpg
 * - Pixel-accurate tube masking (offscreen destination-in clip) so balls stay strictly INSIDE the tube
 * - Synced reveal callback: ball leaves globe -> enters tube -> fires onRevealChange -> pops into LIVE DRAW row
 * - Last 3 balls (#18, #19, #20) travel slightly slower with glow & spotlight zoom pulse
 */

const BALL_PALETTES = [
  ['#6aff6a', '#1ca81c', '#074207'], // 1..10 Green
  ['#d2ff66', '#8ad614', '#396104'], // 11..20 Lime
  ['#70f5ff', '#00b8d4', '#004f5e'], // 21..30 Cyan
  ['#7596ff', '#1b3ad6', '#081459'], // 31..40 Royal Blue
  ['#fff275', '#e0ba14', '#665104'], // 41..50 Yellow
  ['#ffb066', '#f56a00', '#6b2a00'], // 51..60 Orange
  ['#ff666b', '#d6181f', '#5d0508'], // 61..70 Crimson Red
  ['#ff75ce', '#d81b8a', '#5e0639']  // 71..80 Magenta
];

function paletteForNumber(num) {
  const idx = Math.floor(Math.max(0, Math.min(79, (num || 1) - 1)) / 10);
  return BALL_PALETTES[idx];
}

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

    this.tubeCanvas = document.createElement('canvas');
    this.tubeCanvas.width = canvas.width;
    this.tubeCanvas.height = canvas.height;
    this.tubeCtx = this.tubeCanvas.getContext('2d');

    this.pipTubeCanvas = document.createElement('canvas');
    this.pipTubeCanvas.width = 500;
    this.pipTubeCanvas.height = 350;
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

    // 45 real-physics balls inside normalized unit circle (radius = 1.0)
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

    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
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
        // Ensure any prior ball already counts as revealed before launching next ball
        if (nextQueue.length > 1 && this.revealedCount < nextQueue.length - 1) {
          this.revealedCount = nextQueue.length - 1;
          this.callbacks.onRevealChange?.(this.revealedCount, nextQueue[this.revealedCount - 1]);
        }
        this.lastQueueLen = nextQueue.length;
        this.travelStartMs = performance.now();
        // Last 3 balls (#18, #19, #20) travel slightly slower while still completing before the next 2.7s launch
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
        // Calm, realistic pneumatic air-stream mixing: upward central jet + gentle swirl + gravity
        b.vy += 0.72 * dt; // gravity
        if (b.y > 0.16 && Math.abs(b.x) < 0.34) {
          b.vy -= (2.45 + 0.35 * Math.sin(this.timeSec * 3.1 + i)) * dt;
          b.vx += ((i % 2 === 0 ? 1 : -1) * 0.48 + Math.sin(this.timeSec * 2.3 + i) * 0.35) * dt;
        }
        // Subtle tangential swirl near upper bowl so balls cascade calmly
        const swirl = 0.38 * dt;
        b.vx += -b.y * swirl;
        b.vy += b.x * swirl * 0.55;

        // Calm speed clamp
        const spd = Math.hypot(b.vx, b.vy);
        const maxSpd = 1.62;
        if (spd > maxSpd) {
          b.vx = (b.vx / spd) * maxSpd;
          b.vy = (b.vy / spd) * maxSpd;
        }
      } else {
        // Idle bowl resting state with subtle breathing jitter
        b.vy += 2.1 * dt;
        b.vx *= Math.pow(0.25, dt);
        b.vy *= Math.pow(0.35, dt);
        b.vx += Math.sin(this.timeSec * 1.6 + i * 0.9) * 0.06 * dt;
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.vrot * (this.isDrawing ? dt * 1.2 : dt * 0.15);

      // Circular globe boundary collision
      const dist = Math.hypot(b.x, b.y);
      if (dist > maxR) {
        const nx = b.x / (dist || 1);
        const ny = b.y / (dist || 1);
        b.x = nx * maxR;
        b.y = ny * maxR;
        const dot = b.vx * nx + b.vy * ny;
        if (dot > 0) {
          const bounce = this.isDrawing ? 0.78 : 0.25;
          b.vx -= (1 + bounce) * dot * nx;
          b.vy -= (1 + bounce) * dot * ny;
          b.vrot = (b.vx * ny - b.vy * nx) * 2.2;
        }
      }
    }

    // Light ball-to-ball collision & anti-clumping separation
    const minDist = rNorm * 2.02;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const a = balls[i];
        const b = balls[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.00001 && d2 < minDist * minDist) {
          const d = Math.sqrt(d2);
          const nx = dx / d;
          const ny = dy / d;
          const overlap = (minDist - d) * 0.5;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          const relVx = b.vx - a.vx;
          const relVy = b.vy - a.vy;
          const vn = relVx * nx + relVy * ny;
          if (vn < 0) {
            const jImp = -0.82 * vn * 0.5;
            a.vx -= jImp * nx;
            a.vy -= jImp * ny;
            b.vx += jImp * nx;
            b.vy += jImp * ny;
          }
        }
      }
    }
  }

  drawMultiFaceBall(ctx, x, y, r, num, rotationRad = 0, isSpotlight = false, depthAlpha = 1.0, glowColor = null) {
    const [hi, base, deep] = paletteForNumber(num);
    ctx.save();
    ctx.globalAlpha = depthAlpha;

    if (glowColor) {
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

    const grad = ctx.createRadialGradient(x - r * 0.30, y - r * 0.32, r * 0.08, x, y, r * 1.3);
    grad.addColorStop(0, hi);
    grad.addColorStop(0.55, base);
    grad.addColorStop(1, deep);
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    const sideShift = Math.sin(rotationRad) * r * 0.14;
    ctx.fillStyle = 'rgba(242, 245, 248, 0.86)';
    if (!isSpotlight) {
      ctx.beginPath();
      ctx.ellipse(x - r * 0.45 + sideShift, y - r * 0.66, r * 0.28, r * 0.16, -0.35, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(x + r * 0.68 - sideShift, y + r * 0.14, r * 0.22, r * 0.30, 0.25, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(x - r * 0.78, y - r * 0.02, r * 0.14, r * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(x + r * 0.74, y - r * 0.48, r * 0.18, r * 0.16, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    const discX = isSpotlight ? x : x - r * 0.06;
    const discY = isSpotlight ? y : y + r * 0.04;
    const discR = r * (isSpotlight ? 0.54 : 0.46);
    ctx.fillStyle = '#fafafa';
    ctx.beginPath();
    ctx.arc(discX, discY, discR, 0, Math.PI * 2);
    ctx.fill();

    if (num != null && r >= 4.2) {
      ctx.fillStyle = '#121216';
      ctx.font = `800 ${Math.max(7, Math.round(discR * 1.24))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(num), discX, discY + 0.5);
    }

    const glare = ctx.createRadialGradient(x - r * 0.36, y - r * 0.38, 0, x - r * 0.36, y - r * 0.38, r * 0.44);
    glare.addColorStop(0, 'rgba(255,255,255,0.78)');
    glare.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glare;
    ctx.beginPath();
    ctx.arc(x - r * 0.36, y - r * 0.38, r * 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(255,255,255,0.30)';
    ctx.lineWidth = Math.max(0.6, r * 0.06);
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

    // Strict tube-first reveal: ball exits globe & travels through S-tube FIRST,
    // and only appears in the spotlight + bottom 20-ball tray AFTER landing in the rail!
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

  drawChristmasLights(ctx, w, h, cropBox = null) {
    // Static normalized [x, y, colorIdx, phase] along existing studio trees & garlands ONLY
    const lights = [
      // Left Christmas tree
      [0.114, 0.148, 1, 0.2], [0.098, 0.205, 0, 1.1], [0.128, 0.220, 2, 2.4],
      [0.084, 0.275, 3, 3.3], [0.112, 0.288, 1, 4.1], [0.138, 0.305, 4, 0.9],
      [0.070, 0.355, 5, 1.8], [0.102, 0.365, 0, 2.9], [0.132, 0.378, 2, 4.7],
      [0.156, 0.402, 1, 5.4], [0.064, 0.440, 2, 0.6], [0.094, 0.452, 4, 2.1],
      [0.124, 0.465, 3, 3.8], [0.152, 0.488, 0, 1.4], [0.058, 0.530, 1, 4.4],
      [0.088, 0.542, 5, 5.1], [0.120, 0.555, 2, 0.3], [0.148, 0.575, 4, 2.7],
      [0.062, 0.615, 0, 3.5], [0.098, 0.625, 1, 1.9], [0.134, 0.635, 3, 4.9],
      // Left vertical pillar garland
      [0.204, 0.095, 1, 0.7], [0.224, 0.145, 0, 2.3], [0.198, 0.195, 2, 3.9],
      [0.222, 0.250, 3, 5.2], [0.200, 0.310, 4, 1.5], [0.220, 0.368, 1, 2.8],
      [0.196, 0.422, 5, 4.2],
      // Top shelves & wreath garlands
      [0.375, 0.075, 1, 1.2], [0.420, 0.085, 0, 2.6], [0.478, 0.055, 2, 4.0],
      [0.525, 0.068, 1, 5.5], [0.585, 0.072, 3, 0.8], [0.635, 0.088, 4, 2.2],
      [0.682, 0.105, 0, 3.7],
      // Right vertical pillar garland
      [0.752, 0.085, 1, 0.4], [0.772, 0.140, 2, 1.9], [0.748, 0.200, 0, 3.2],
      [0.770, 0.260, 4, 4.6], [0.750, 0.325, 3, 5.8], [0.772, 0.388, 1, 1.3],
      [0.748, 0.452, 5, 2.7], [0.770, 0.515, 2, 4.1], [0.754, 0.578, 0, 5.3],
      // Right window wreath & side garland
      [0.905, 0.250, 1, 2.0], [0.928, 0.275, 2, 3.6], [0.910, 0.315, 0, 5.0],
      [0.915, 0.465, 4, 1.1], [0.942, 0.485, 1, 3.1]
    ];
    const palette = [
      [255, 59, 48],   // warm red
      [255, 214, 10],  // gold
      [48, 209, 88],   // emerald green
      [56, 189, 248],  // sky blue
      [255, 159, 10],  // amber orange
      [191, 90, 242]   // festive violet
    ];

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const baseR = cropBox ? 0.011 * w : 0.0085 * w;
    for (let i = 0; i < lights.length; i++) {
      const [nx, ny, cIdx, phase] = lights[i];
      let px, py;
      if (cropBox) {
        if (nx < cropBox.l || nx > cropBox.r || ny < cropBox.t || ny > cropBox.b) continue;
        px = cropBox.dx + ((nx - cropBox.l) / (cropBox.r - cropBox.l)) * cropBox.dw;
        py = cropBox.dy + ((ny - cropBox.t) / (cropBox.b - cropBox.t)) * cropBox.dh;
      } else {
        px = nx * w;
        py = ny * h;
      }
      const speed = this.isDrawing ? 3.8 : 2.3;
      const pulse = 0.34 + 0.66 * (0.5 + 0.5 * Math.sin(this.timeSec * speed + phase));
      const [r, g, b] = palette[(cIdx + Math.floor(this.timeSec * 0.15)) % palette.length];
      const haloR = baseR * (1.25 + 0.45 * pulse);

      const grad = ctx.createRadialGradient(px, py, 0, px, py, haloR);
      grad.addColorStop(0, `rgba(255, 255, 255, ${(0.88 * pulse).toFixed(3)})`);
      grad.addColorStop(0.28, `rgba(${r}, ${g}, ${b}, ${(0.82 * pulse).toFixed(3)})`);
      grad.addColorStop(0.65, `rgba(${r}, ${g}, ${b}, ${(0.28 * pulse).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, haloR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  draw(travelProgress) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (this.bgLoaded) {
      ctx.drawImage(this.bgImage, 0, 0, w, h);
    } else {
      ctx.fillStyle = '#24140c';
      ctx.fillRect(0, 0, w, h);
    }

    // Gentle live multicolor twinkling bulbs on Christmas trees & garlands
    this.drawChristmasLights(ctx, w, h);

    const topMask = ctx.createLinearGradient(0, 0, 0, h * 0.11);
    topMask.addColorStop(0, 'rgba(11,14,20,0.92)');
    topMask.addColorStop(1, 'rgba(11,14,20,0)');
    ctx.fillStyle = topMask;
    ctx.fillRect(0, 0, w, h * 0.11);

    // Mask baked-in static icons in bottom-right corner of studio_bg.jpg so only our 3 real controls appear
    ctx.save();
    ctx.fillStyle = '#0c0f15';
    ctx.beginPath();
    ctx.roundRect(w * 0.822, h * 0.828, w * 0.176, h * 0.168, 18);
    ctx.fill();
    ctx.restore();

    // 1. Tumbling balls inside the frosted crystal globe
    const globeCx = 0.271 * w;
    const globeCy = 0.534 * h;
    const globeR = 0.095 * w;
    const globeBallR = 0.0062 * w;

    ctx.save();
    ctx.beginPath();
    ctx.arc(globeCx, globeCy, globeR, 0, Math.PI * 2);
    ctx.clip();

    if (this.isDrawing) {
      ctx.fillStyle = 'rgba(22,18,16,0.18)';
      ctx.beginPath();
      ctx.arc(globeCx, globeCy, globeR, 0, Math.PI * 2);
      ctx.fill();
    }

    this.simBalls.forEach((b) => {
      const bx = globeCx + b.x * globeR;
      const by = globeCy + b.y * globeR;
      this.drawMultiFaceBall(ctx, bx, by, globeBallR, b.num, b.rot, false, this.isDrawing ? 0.90 : 0.78);
    });

    const mist = ctx.createRadialGradient(globeCx - globeR * 0.25, globeCy - globeR * 0.25, globeR * 0.1, globeCx, globeCy, globeR * 1.15);
    mist.addColorStop(0, 'rgba(243,239,232,0.26)');
    mist.addColorStop(0.6, 'rgba(206,213,221,0.14)');
    mist.addColorStop(1, 'rgba(20,24,32,0.22)');
    ctx.fillStyle = mist;
    ctx.beginPath();
    ctx.arc(globeCx, globeCy, globeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Tube Ball Queue + Flying Ball strictly masked INSIDE the S-tube glass walls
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
      // Natural eased curve speed (smooth exit from globe, steady glide, soft cushion stop)
      const eased = tNorm < 0.5
        ? 2 * tNorm * tNorm
        : 1 - Math.pow(-2 * tNorm + 2, 2) / 2;
      const curDist = targetDist * eased;
      flyingPos = this.sampleAtDistance(poly, curDist);
    }

    // Draw wide tube balls onto offscreen canvas and clip strictly to the glass tube path
    if (this.tubeCanvas.width !== w || this.tubeCanvas.height !== h) {
      this.tubeCanvas.width = w;
      this.tubeCanvas.height = h;
    }
    const tCtx = this.tubeCtx;
    tCtx.clearRect(0, 0, w, h);
    tCtx.save();
    widePositions.forEach(({ pos, num, index }) => {
      const glow = index >= 17 ? 'rgba(255, 214, 10, 0.32)' : null;
      this.drawMultiFaceBall(tCtx, pos.x, pos.y, tubeBallR, num, index * 0.7, false, 0.94, glow);
    });
    if (flyingPos && latestBall != null) {
      const glow = isLastThree ? 'rgba(56, 189, 248, 0.55)' : null;
      this.drawMultiFaceBall(tCtx, flyingPos.x, flyingPos.y, tubeBallR * (isLastThree ? 1.04 : 1.0), latestBall, travelProgress * 16, false, 0.98, glow);
    }

    // Mask strictly to S-tube interior width (keeps balls INSIDE the tube from globe throat to rail end!)
    tCtx.globalCompositeOperation = 'destination-in';
    tCtx.lineCap = 'round';
    tCtx.lineJoin = 'round';
    tCtx.lineWidth = tubeMaskWidth;
    tCtx.strokeStyle = '#ffffff';
    this.traceTubePath(tCtx, poly.pts);
    tCtx.stroke();
    tCtx.restore();

    ctx.drawImage(this.tubeCanvas, 0, 0);

    // Subtle glass-wall specular overlay so balls look physically enclosed inside the tube
    if (widePositions.length > 0 || flyingPos) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = tubeMaskWidth * 0.92;
      ctx.strokeStyle = 'rgba(235, 244, 255, 0.11)';
      this.traceTubePath(ctx, poly.pts);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Zoomed PiP S-tube Inset (also strictly tube-masked!)
    if (this.isDrawing || this.zoomMode) {
      const cropL = 0.372, cropT = 0.340, cropR = 0.590, cropB = 0.625;
      const pipL = 0.544 * w, pipT = 0.112 * h, pipW = 0.402 * w, pipH = 0.526 * h;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(pipL, pipT, pipW, pipH, 14);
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

      if (this.pipTubeCanvas.width !== Math.round(pipW) || this.pipTubeCanvas.height !== Math.round(pipH)) {
        this.pipTubeCanvas.width = Math.max(1, Math.round(pipW));
        this.pipTubeCanvas.height = Math.max(1, Math.round(pipH));
      }
      const pCtx = this.pipTubeCtx;
      pCtx.clearRect(0, 0, this.pipTubeCanvas.width, this.pipTubeCanvas.height);
      pCtx.save();

      widePositions.forEach(({ pos, num, index }) => {
        const mp = mapPip(pos);
        const lx = mp.x - pipL;
        const ly = mp.y - pipT;
        if (lx > -zoomBallR && lx < pipW + zoomBallR && ly > -zoomBallR && ly < pipH + zoomBallR) {
          this.drawMultiFaceBall(pCtx, lx, ly, zoomBallR, num, index * 0.65, false, 0.95, index >= 17 ? 'rgba(255, 214, 10, 0.35)' : null);
        }
      });

      if (flyingPos && latestBall != null) {
        const mf = mapPip(flyingPos);
        const lx = mf.x - pipL;
        const ly = mf.y - pipT;
        if (lx > -zoomBallR && lx < pipW + zoomBallR && ly > -zoomBallR && ly < pipH + zoomBallR) {
          this.drawMultiFaceBall(pCtx, lx, ly, zoomBallR * (isLastThree ? 1.04 : 1.0), latestBall, travelProgress * 16, false, 0.98, isLastThree ? 'rgba(56, 189, 248, 0.55)' : null);
        }
      }

      // Mask PiP balls to the zoomed S-tube centerline as well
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

      if (widePositions.length > 0 || flyingPos) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = tubeMaskWidth * avgScale * 0.92;
        ctx.strokeStyle = 'rgba(235, 244, 255, 0.11)';
        ctx.beginPath();
        poly.pts.forEach((pt, idx) => {
          const mp = mapPip(pt);
          if (idx === 0) ctx.moveTo(mp.x, mp.y);
          else ctx.lineTo(mp.x, mp.y);
        });
        ctx.stroke();
        ctx.restore();
      }

      // Spotlight badge only for ALREADY revealed balls (matching LIVE DRAW row!)
      const revealedList = this.queueBalls.slice(0, this.revealedCount);
      const spotlightNum = revealedList[revealedList.length - 1];
      if (spotlightNum != null) {
        const sx = pipL + pipW * 0.22;
        const sy = pipT + pipH * 0.515;
        const pulse = isLastThree ? (1 + 0.06 * Math.sin(this.timeSec * 5.2)) : 1;
        const sr = pipH * 0.135 * pulse;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.beginPath();
        ctx.arc(sx, sy + 5, sr * 1.08, 0, Math.PI * 2);
        ctx.fill();
        this.drawMultiFaceBall(ctx, sx, sy, sr, spotlightNum, 0.1, true, 1.0, isLastThree ? 'rgba(255, 214, 10, 0.65)' : null);
      }

      if (revealedList.length > 0) {
        const sum = revealedList.reduce((a, b) => a + b, 0);
        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${Math.round(pipH * 0.088)}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,0.85)';
        ctx.shadowBlur = 6;
        ctx.fillText(`${this.totalLabel || 'TOTAL'}: ${sum}`, pipL + pipW * 0.35, pipT + pipH * 0.52);
        ctx.shadowBlur = 0;
      }

      ctx.restore();

      ctx.strokeStyle = '#d4a847';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(pipL, pipT, pipW, pipH, 14);
      ctx.stroke();
    }
  }
}
