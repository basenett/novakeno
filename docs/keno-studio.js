/**
 * NovaKeno 100% Real Studio 4K HTML5 Canvas Renderer
 * Uses ./assets/studio_bg.jpg (1206x636), IMG_0311 multi-color 3D glossy balls
 * matched to the 8 Keno grid rows, smaller frosted globe balls, calibrated S-tube physics,
 * and 2.1x cropped Zoomed PiP tube window with spotlight ball & TOTAL.
 */

const BALL_PALETTES = [
  ['#6aff6a', '#1ca81c', '#074207'], // 1..10 Green (Ball 2)
  ['#d2ff66', '#8ad614', '#396104'], // 11..20 Lime (Ball 9)
  ['#70f5ff', '#00b8d4', '#004f5e'], // 21..30 Cyan (Ball 4)
  ['#7596ff', '#1b3ad6', '#081459'], // 31..40 Royal Blue (Ball 6)
  ['#fff275', '#e0ba14', '#665104'], // 41..50 Yellow (Ball 3)
  ['#ffb066', '#f56a00', '#6b2a00'], // 51..60 Orange (Ball 7)
  ['#ff666b', '#d6181f', '#5d0508'], // 61..70 Crimson Red (Ball 1)
  ['#ff75ce', '#d81b8a', '#5e0639']  // 71..80 Magenta (Ball 5)
];

function paletteForNumber(num) {
  const idx = Math.floor(Math.max(0, Math.min(79, (num || 1) - 1)) / 10);
  return BALL_PALETTES[idx];
}

const TUBE_WAYPOINTS = [
  [0.273, 0.500],
  [0.273, 0.144],
  [0.294, 0.144],
  [0.542, 0.242],
  [0.557, 0.258],
  [0.557, 0.282],
  [0.540, 0.298],
  [0.416, 0.352],
  [0.401, 0.368],
  [0.401, 0.396],
  [0.416, 0.414],
  [0.540, 0.478],
  [0.557, 0.494],
  [0.557, 0.518],
  [0.538, 0.536],
  [0.392, 0.588]
];

export class KenoStudioRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.bgImage = new Image();
    this.bgLoaded = false;
    this.bgImage.onload = () => { this.bgLoaded = true; };
    this.bgImage.src = './assets/studio_bg.jpg';

    this.airPhase = 0;
    this.revealedBalls = [];
    this.isDrawing = false;
    this.zoomMode = false;
    this.totalLabel = 'TOTAL';
    this.travelStartMs = 0;
    this.travelDurationMs = 2250;
    this.lastBallCount = 0;
    this.lastFrameMs = performance.now();
    this.running = true;

    this.mixingBalls = Array.from({ length: 42 }, (_, idx) => {
      const frac = idx / 41;
      return {
        num: ((idx * 17 + 3) % 80) + 1,
        phaseOffset: (idx * 0.57) % (Math.PI * 2),
        lane: ((idx % 7) - 3) / 3,
        speedFactor: 0.78 + ((idx * 11) % 7) * 0.12,
        bowlAngle: 0.22 + frac * 2.70,
        bowlDepth: 0.56 + ((idx * 13) % 34) / 100
      };
    });

    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  setState({ revealedBalls, isDrawing, zoomMode, totalLabel }) {
    if (revealedBalls.length !== this.lastBallCount) {
      this.lastBallCount = revealedBalls.length;
      if (revealedBalls.length > 0 && isDrawing) {
        this.travelStartMs = performance.now();
      }
    }
    this.revealedBalls = revealedBalls;
    this.isDrawing = isDrawing;
    this.zoomMode = zoomMode;
    if (totalLabel) this.totalLabel = totalLabel;
  }

  destroy() {
    this.running = false;
  }

  buildArcPolyline(w, h) {
    const pts = TUBE_WAYPOINTS.map(([nx, ny]) => ({ x: nx * w, y: ny * h }));
    const cum = [0];
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      total += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
      cum.push(total);
    }
    return { pts, cum, total };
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

  drawMultiFaceBall(ctx, x, y, r, num, rotationRad = 0, isSpotlight = false, depthAlpha = 1.0) {
    const [hi, base, deep] = paletteForNumber(num);
    ctx.save();
    ctx.globalAlpha = depthAlpha;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    const grad = ctx.createRadialGradient(x - r * 0.30, y - r * 0.32, r * 0.08, x, y, r * 1.3);
    grad.addColorStop(0, hi);
    grad.addColorStop(0.55, base);
    grad.addColorStop(1, deep);
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    const sideShift = Math.sin(rotationRad) * r * 0.12;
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

    const discX = isSpotlight ? x : x - r * 0.08;
    const discY = isSpotlight ? y : y + r * 0.06;
    const discR = r * (isSpotlight ? 0.54 : 0.45);
    ctx.fillStyle = '#fafafa';
    ctx.beginPath();
    ctx.arc(discX, discY, discR, 0, Math.PI * 2);
    ctx.fill();

    if (num != null && r >= 4.5) {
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

    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = Math.max(0.6, r * 0.06);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  loop(nowMs) {
    if (!this.running) return;
    const dt = Math.min(0.05, (nowMs - this.lastFrameMs) / 1000);
    this.lastFrameMs = nowMs;
    this.airPhase += dt * (this.isDrawing ? 3.7 : 1.5);
    const travelProgress = this.isDrawing && this.travelStartMs > 0
      ? Math.min(1, (nowMs - this.travelStartMs) / this.travelDurationMs)
      : 1;
    this.draw(travelProgress);
    requestAnimationFrame(this.loop);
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

    // Mask top corners cleanly
    const topMask = ctx.createLinearGradient(0, 0, 0, h * 0.11);
    topMask.addColorStop(0, 'rgba(11,14,20,0.92)');
    topMask.addColorStop(1, 'rgba(11,14,20,0)');
    ctx.fillStyle = topMask;
    ctx.fillRect(0, 0, w, h * 0.11);

    // Smaller frosted crystal globe balls matching real proportions
    const globeCx = 0.2685 * w;
    const globeCy = 0.556 * h;
    const globeR = 0.095 * w;
    const globeBallR = 0.0064 * w;

    ctx.save();
    ctx.beginPath();
    ctx.arc(globeCx, globeCy, globeR, 0, Math.PI * 2);
    ctx.clip();

    if (this.isDrawing) {
      ctx.fillStyle = 'rgba(26,20,18,0.22)';
      ctx.beginPath();
      ctx.arc(globeCx, globeCy, globeR, 0, Math.PI * 2);
      ctx.fill();
    }

    this.mixingBalls.forEach((pt) => {
      let bx, by;
      if (this.isDrawing) {
        const t = (this.airPhase * pt.speedFactor + pt.phaseOffset) % (Math.PI * 2);
        bx = globeCx + Math.cos(t * 0.72 + pt.lane) * (globeR * 0.76) + pt.lane * globeR * 0.12;
        by = globeCy + Math.sin(t) * (globeR * 0.70) + globeR * 0.10;
      } else {
        bx = globeCx + Math.cos(pt.bowlAngle) * (globeR * 0.68 * pt.bowlDepth) + Math.sin(this.airPhase + pt.phaseOffset) * (globeR * 0.015);
        by = globeCy + globeR * 0.24 + Math.sin(pt.bowlAngle) * (globeR * 0.52 * pt.bowlDepth) + Math.cos(this.airPhase * 1.2 + pt.phaseOffset) * (globeR * 0.012);
      }
      this.drawMultiFaceBall(ctx, bx, by, globeBallR, pt.num, this.isDrawing ? this.airPhase * pt.speedFactor : pt.phaseOffset, false, this.isDrawing ? 0.90 : 0.78);
    });

    // Frosted glass mist dome overlay
    const mist = ctx.createRadialGradient(globeCx - globeR * 0.25, globeCy - globeR * 0.25, globeR * 0.1, globeCx, globeCy, globeR * 1.15);
    mist.addColorStop(0, 'rgba(243,239,232,0.28)');
    mist.addColorStop(0.6, 'rgba(206,213,221,0.14)');
    mist.addColorStop(1, 'rgba(20,24,32,0.22)');
    ctx.fillStyle = mist;
    ctx.beginPath();
    ctx.arc(globeCx, globeCy, globeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Arc-length S-tube stacking & flying ball
    const poly = this.buildArcPolyline(w, h);
    const tubeBallR = 0.0074 * w;
    const spacing = tubeBallR * 2.04;
    const latestBall = this.revealedBalls[this.revealedBalls.length - 1];
    const settledCount = this.isDrawing && travelProgress < 0.94
      ? Math.max(0, this.revealedBalls.length - 1)
      : this.revealedBalls.length;

    const widePositions = [];
    for (let i = 0; i < Math.min(20, settledCount); i++) {
      const slotDist = Math.max(0, poly.total - tubeBallR * 0.8 - i * spacing);
      const pos = this.sampleAtDistance(poly, slotDist);
      widePositions.push({ pos, num: this.revealedBalls[i] });
      this.drawMultiFaceBall(ctx, pos.x, pos.y, tubeBallR, this.revealedBalls[i], i * 0.7, false, 0.92);
    }

    let flyingPos = null;
    if (this.isDrawing && latestBall != null && travelProgress < 0.94) {
      const idx = Math.max(0, this.revealedBalls.length - 1);
      const targetDist = Math.max(0, poly.total - tubeBallR * 0.8 - idx * spacing);
      const tNorm = Math.min(1, travelProgress / 0.94);
      const eased = tNorm * tNorm * (3 - 2 * tNorm);
      const curDist = targetDist * eased;
      flyingPos = this.sampleAtDistance(poly, curDist);
      this.drawMultiFaceBall(ctx, flyingPos.x, flyingPos.y, tubeBallR * 1.03, latestBall, curDist / tubeBallR);
    }

    // Zoomed 2.1x PiP S-tube Inset
    if (this.isDrawing || this.zoomMode) {
      const cropL = 0.386, cropT = 0.368, cropR = 0.582, cropB = 0.624;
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
      const zoomBallR = tubeBallR * ((scaleX + scaleY) * 0.5) * 0.96;

      const mapPip = (pos) => ({
        x: pipL + ((pos.x / w - cropL) / (cropR - cropL)) * pipW,
        y: pipTopMap(pos.y, h, cropT, cropB, pipT, pipH)
      });

      widePositions.forEach(({ pos, num }, idx) => {
        const mp = mapPip(pos);
        if (mp.x > pipL - zoomBallR && mp.x < pipL + pipW + zoomBallR &&
            mp.y > pipT - zoomBallR && mp.y < pipT + pipH + zoomBallR) {
          this.drawMultiFaceBall(ctx, mp.x, mp.y, zoomBallR, num, idx * 0.65, false, 0.94);
        }
      });

      if (flyingPos && latestBall != null) {
        const mf = mapPip(flyingPos);
        if (mf.x > pipL - zoomBallR && mf.x < pipL + pipW + zoomBallR &&
            mf.y > pipT - zoomBallR && mf.y < pipT + pipH + zoomBallR) {
          this.drawMultiFaceBall(ctx, mf.x, mf.y, zoomBallR * 1.03, latestBall, travelProgress * 18);
        }
      }

      if (latestBall != null && (!this.isDrawing || travelProgress >= 0.72)) {
        const sx = pipL + pipW * 0.22;
        const sy = pipT + pipH * 0.515;
        const sr = pipH * 0.135;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.beginPath();
        ctx.arc(sx, sy + 5, sr * 1.08, 0, Math.PI * 2);
        ctx.fill();
        this.drawMultiFaceBall(ctx, sx, sy, sr, latestBall, 0.1, true);
      }

      if (this.revealedBalls.length > 0) {
        const sum = this.revealedBalls.reduce((a, b) => a + b, 0);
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

function pipTopMap(y, h, cropT, cropB, pipT, pipH) {
  return pipT + ((y / h - cropT) / (cropB - cropT)) * pipH;
}
