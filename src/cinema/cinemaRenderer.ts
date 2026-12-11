import { drawAnimatedLayla, drawAnimatedRescuer } from './cinemaCharacterRig';
import { clamp, lerp, type EvaluatedCinemaFrame, type LightningEvent } from './storyboardEngine';

interface RainDrop {
  x: number;
  y: number;
  speed: number;
  length: number;
  alpha: number;
  layer: 0 | 1 | 2;
}

interface PuddleRipple {
  x: number;
  y: number;
  phase: number;
  speed: number;
  maxRx: number;
}

interface WindLeaf {
  x: number;
  y: number;
  speedX: number;
  phase: number;
  size: number;
  color: string;
}

const RAIN_COUNT = 280;
const RIPPLE_COUNT = 28;
const LEAF_COUNT = 14;

function seededRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const RAIN_POOL: RainDrop[] = Array.from({ length: RAIN_COUNT }, (_, i) => {
  const r1 = seededRand(i * 3.1 + 1);
  const r2 = seededRand(i * 7.3 + 2);
  const r3 = seededRand(i * 11.7 + 3);
  const layer: 0 | 1 | 2 = i < 120 ? 0 : i < 240 ? 1 : 2;
  return {
    x: r1,
    y: r2,
    speed: layer === 0 ? 0.55 + r3 * 0.25 : layer === 1 ? 0.98 + r3 * 0.42 : 1.48 + r3 * 0.58,
    length: layer === 0 ? 16 + r3 * 12 : layer === 1 ? 30 + r3 * 18 : 56 + r3 * 28,
    alpha: layer === 0 ? 0.2 + r3 * 0.14 : layer === 1 ? 0.36 + r3 * 0.24 : 0.45 + r3 * 0.28,
    layer,
  };
});

const RIPPLE_POOL: PuddleRipple[] = Array.from({ length: RIPPLE_COUNT }, (_, i) => ({
  x: 0.05 + seededRand(i * 5.7 + 19) * 0.9,
  y: 0.78 + seededRand(i * 9.1 + 31) * 0.19,
  phase: seededRand(i * 13.3 + 47),
  speed: 0.58 + seededRand(i * 17.9 + 53) * 0.55,
  maxRx: 14 + seededRand(i * 23.1 + 61) * 20,
}));

const LEAF_POOL: WindLeaf[] = Array.from({ length: LEAF_COUNT }, (_, i) => ({
  x: seededRand(i * 4.9 + 91),
  y: 0.18 + seededRand(i * 8.3 + 101) * 0.64,
  speedX: 0.24 + seededRand(i * 6.7 + 107) * 0.2,
  phase: seededRand(i * 11.1 + 113) * Math.PI * 2,
  size: 5 + seededRand(i * 14.3 + 127) * 5,
  color: i % 2 === 0 ? '#D97745' : '#C89B4B',
}));

function mixRgb(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number,
): string {
  const k = clamp(t, 0, 1);
  const r = Math.round(lerp(c1[0], c2[0], k));
  const g = Math.round(lerp(c1[1], c2[1], k));
  const b = Math.round(lerp(c1[2], c2[2], k));
  return `rgb(${r}, ${g}, ${b})`;
}

function drawPaintedStormSky(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frame: EvaluatedCinemaFrame,
) {
  const { warmth } = frame.lighting;
  const flash = frame.weather.lightningFlash;

  const topColor = mixRgb([11, 20, 40], [30, 44, 74], warmth);
  const midColor = mixRgb([25, 45, 76], [84, 92, 122], warmth);
  const horizonColor = mixRgb([46, 74, 106], [218, 156, 102], warmth);

  const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.78);
  skyGrad.addColorStop(0, topColor);
  skyGrad.addColorStop(0.55, midColor);
  skyGrad.addColorStop(1, horizonColor);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Lightning atmospheric bloom across the sky
  if (flash > 0.01) {
    const boltX = (frame.weather.activeBolt?.xNorm ?? 0.25) * w;
    const flashGrad = ctx.createRadialGradient(boltX, h * 0.16, 10, boltX, h * 0.3, w * 0.88);
    flashGrad.addColorStop(0, `rgba(228, 246, 255, ${flash * 0.76})`);
    flashGrad.addColorStop(0.45, `rgba(148, 206, 255, ${flash * 0.36})`);
    flashGrad.addColorStop(1, 'rgba(100, 160, 230, 0)');
    ctx.fillStyle = flashGrad;
    ctx.fillRect(0, 0, w, h);
  }

  // Soft volumetric radial-gradient storm cloud banks (painted animation feel!)
  const t = frame.timeSec;
  const drawCloudBank = (
    yBase: number,
    speed: number,
    innerRgba: string,
    outerRgba: string,
    scale: number,
    seedOffset: number,
  ) => {
    for (let i = -1; i < 8; i++) {
      const drift = ((t * speed + i * 220) % (w + 460)) - 230;
      const r = (155 + seededRand(i + seedOffset) * 85) * scale;
      const cy = yBase + Math.sin(i * 1.9 + seedOffset) * 20;
      ctx.save();
      ctx.translate(drift, cy);
      ctx.scale(1.48, 0.52);
      const grad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
      grad.addColorStop(0, innerRgba);
      grad.addColorStop(0.55, outerRgba);
      grad.addColorStop(1, 'rgba(18, 30, 52, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  drawCloudBank(
    h * 0.09,
    18,
    flash > 0.25 ? 'rgba(116, 154, 204, 0.65)' : 'rgba(14, 24, 44, 0.84)',
    flash > 0.25 ? 'rgba(72, 108, 156, 0.34)' : 'rgba(20, 34, 58, 0.45)',
    1.25,
    10,
  );
  drawCloudBank(
    h * 0.18,
    28,
    flash > 0.25 ? 'rgba(150, 188, 234, 0.54)' : 'rgba(24, 40, 68, 0.72)',
    flash > 0.25 ? 'rgba(92, 132, 182, 0.26)' : 'rgba(30, 50, 82, 0.34)',
    1.02,
    30,
  );
  drawCloudBank(
    h * 0.26,
    38,
    warmth > 0.4 ? 'rgba(104, 106, 134, 0.4)' : 'rgba(18, 32, 56, 0.56)',
    warmth > 0.4 ? 'rgba(72, 78, 108, 0.18)' : 'rgba(24, 42, 70, 0.22)',
    0.88,
    50,
  );
}

function drawForkedLightning(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  bolt: LightningEvent,
  visibility: number,
) {
  if (visibility <= 0.02) return;

  const startX = bolt.xNorm * w;
  const startY = h * 0.03;
  const endY = h * 0.64;
  const segments = 13;

  const mainPoints: Array<[number, number]> = [[startX, startY]];
  let cx = startX;
  for (let i = 1; i <= segments; i++) {
    const frac = i / segments;
    const jitter = (seededRand(bolt.seed * 19 + i * 7.1) - 0.5) * 92;
    cx += jitter * (1 - frac * 0.25);
    const cy = lerp(startY, endY, frac);
    mainPoints.push([cx, cy]);
  }

  const drawPath = (pts: Array<[number, number]>) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.stroke();
  };

  const branches: Array<Array<[number, number]>> = [];
  for (const branchIdx of [3, 6, 8]) {
    if (branchIdx < mainPoints.length - 1) {
      const origin = mainPoints[branchIdx];
      const dir = branchIdx % 2 === 0 ? 1 : -1;
      const bPts: Array<[number, number]> = [origin];
      let bx = origin[0];
      let by = origin[1];
      for (let s = 1; s <= 4; s++) {
        bx += dir * (18 + seededRand(bolt.seed + branchIdx * 11 + s) * 26);
        by += 26 + seededRand(bolt.seed + branchIdx * 5 + s) * 24;
        bPts.push([bx, by]);
      }
      branches.push(bPts);
    }
  }

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.strokeStyle = `rgba(120, 210, 255, ${visibility * 0.28})`;
  ctx.lineWidth = 20;
  drawPath(mainPoints);
  ctx.strokeStyle = `rgba(175, 232, 255, ${visibility * 0.56})`;
  ctx.lineWidth = 8.5;
  drawPath(mainPoints);
  ctx.strokeStyle = `rgba(255, 255, 255, ${visibility * 0.98})`;
  ctx.lineWidth = 3.2;
  drawPath(mainPoints);

  for (const bPts of branches) {
    ctx.strokeStyle = `rgba(155, 224, 255, ${visibility * 0.36})`;
    ctx.lineWidth = 5;
    drawPath(bPts);
    ctx.strokeStyle = `rgba(245, 252, 255, ${visibility * 0.88})`;
    ctx.lineWidth = 1.8;
    drawPath(bPts);
  }
  ctx.restore();
}

function drawStorybookArabicNeighborhood(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frame: EvaluatedCinemaFrame,
) {
  const horizonY = h * 0.695;
  const warmth = frame.lighting.warmth;
  const flash = frame.weather.lightningFlash;
  const t = frame.timeSec;
  const windSway = Math.sin(t * 3.4) * 11 + Math.sin(t * 7.2) * 4;
  // Parallax shift during Shot 3 running tracking!
  const parallaxShift = frame.shot.index === 2 ? frame.shotProgress * 95 : 0;

  // Far misty mountain ridge
  ctx.fillStyle = mixRgb([19, 34, 56], [46, 56, 80], warmth + flash * 0.22);
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.quadraticCurveTo(w * 0.2, horizonY - 92, w * 0.46, horizonY - 38);
  ctx.quadraticCurveTo(w * 0.74, horizonY - 106, w, horizonY - 26);
  ctx.lineTo(w, horizonY + 12);
  ctx.lineTo(0, horizonY + 12);
  ctx.closePath();
  ctx.fill();

  // Illustrated storybook villas with arches, terracotta roofs, balconies, and warm curtained windows!
  const villas = [
    { x: 0.03, w: 0.16, h: 0.24, style: 'arch' },
    { x: 0.2, w: 0.14, h: 0.19, style: 'dome' },
    { x: 0.65, w: 0.15, h: 0.22, style: 'arch' },
    { x: 0.82, w: 0.17, h: 0.26, style: 'gable' },
  ];

  for (let i = 0; i < villas.length; i++) {
    const v = villas[i];
    const hx = v.x * w + parallaxShift * 0.25;
    const hw = v.w * w;
    const hh = v.h * h;
    const hy = horizonY - hh + 8;

    // Warm shaded stucco facade
    const wallGrad = ctx.createLinearGradient(hx, hy, hx, hy + hh);
    wallGrad.addColorStop(0, mixRgb([34, 50, 76], [76, 78, 98], warmth + flash * 0.22));
    wallGrad.addColorStop(1, mixRgb([22, 35, 56], [52, 56, 74], warmth + flash * 0.18));
    ctx.fillStyle = wallGrad;
    ctx.beginPath();
    ctx.roundRect(hx, hy, hw, hh, [10, 10, 0, 0]);
    ctx.fill();

    // Roofline detail
    ctx.fillStyle = mixRgb([20, 32, 52], [68, 52, 62], warmth + flash * 0.16);
    if (v.style === 'dome') {
      ctx.beginPath();
      ctx.arc(hx + hw * 0.5, hy + 4, hw * 0.4, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(hx - 5, hy - 2, hw + 10, 9);
    } else if (v.style === 'gable') {
      ctx.beginPath();
      ctx.moveTo(hx - 12, hy + 4);
      ctx.lineTo(hx + hw * 0.5, hy - 36);
      ctx.lineTo(hx + hw + 12, hy + 4);
      ctx.closePath();
      ctx.fill();
    } else {
      // Mediterranean / Arab parapet cornice
      ctx.beginPath();
      ctx.roundRect(hx - 7, hy - 8, hw + 14, 14, 4);
      ctx.fill();
    }

    // Arched glowing cozy windows with window mullions & warm indoor spill!
    const winW = hw * 0.24;
    const winH = hh * 0.26;
    const glowStrength = 0.78 + warmth * 0.22 + Math.sin(t * 2.2 + i) * 0.04;

    for (let col = 0; col < 2; col++) {
      const wx = hx + hw * (0.18 + col * 0.42);
      const wy = hy + hh * 0.22;

      // Ambient warm halo
      const halo = ctx.createRadialGradient(
        wx + winW * 0.5,
        wy + winH * 0.5,
        3,
        wx + winW * 0.5,
        wy + winH * 0.5,
        winW * 2.1,
      );
      halo.addColorStop(0, `rgba(255, 200, 108, ${0.28 + warmth * 0.24})`);
      halo.addColorStop(1, 'rgba(255, 194, 102, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(wx - winW * 1.6, wy - winH * 1.6, winW * 4.2, winH * 4.2);

      // Arched window glass
      ctx.fillStyle = `rgba(255, 214, 134, ${glowStrength})`;
      ctx.beginPath();
      ctx.roundRect(wx, wy, winW, winH, [winW * 0.5, winW * 0.5, 4, 4]);
      ctx.fill();

      // Window cross mullions
      ctx.strokeStyle = 'rgba(72, 46, 32, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx + winW * 0.5, wy);
      ctx.lineTo(wx + winW * 0.5, wy + winH);
      ctx.moveTo(wx, wy + winH * 0.55);
      ctx.lineTo(wx + winW, wy + winH * 0.55);
      ctx.stroke();
    }

    // Cozy arched front doorway
    const doorW = hw * 0.24;
    const doorH = hh * 0.3;
    ctx.fillStyle = mixRgb([18, 28, 46], [56, 44, 44], warmth);
    ctx.beginPath();
    ctx.roundRect(hx + (hw - doorW) * 0.5, horizonY - doorH + 6, doorW, doorH, [doorW * 0.5, doorW * 0.5, 0, 0]);
    ctx.fill();
  }

  // Lush layered storybook trees swaying smoothly in the storm wind
  const trees = [
    { x: 0.14, trunkH: 96, r: 54 },
    { x: 0.37, trunkH: 78, r: 46 },
    { x: 0.61, trunkH: 86, r: 50 },
    { x: 0.95, trunkH: 100, r: 58 },
  ];
  for (let i = 0; i < trees.length; i++) {
    const tr = trees[i];
    const tx = tr.x * w + parallaxShift * 0.45;
    const sway = windSway * (0.75 + (i % 2) * 0.3);

    // Branching trunk
    ctx.strokeStyle = mixRgb([26, 36, 52], [52, 54, 68], warmth);
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tx, horizonY + 8);
    ctx.quadraticCurveTo(tx + sway * 0.3, horizonY - tr.trunkH * 0.5, tx + sway * 0.72, horizonY - tr.trunkH);
    ctx.stroke();

    // Multi-cluster leafy crown (organic painted canopy, not a plain flat ball!)
    const baseC = mixRgb([16, 40, 56], [34, 66, 74], warmth + flash * 0.24);
    const hiC = mixRgb([26, 58, 76], [52, 92, 94], warmth + flash * 0.28);
    const cx = tx + sway;
    const cy = horizonY - tr.trunkH - tr.r * 0.28;

    ctx.fillStyle = baseC;
    ctx.beginPath();
    ctx.arc(cx, cy, tr.r * 0.88, 0, Math.PI * 2);
    ctx.arc(cx - tr.r * 0.48, cy + 10, tr.r * 0.62, 0, Math.PI * 2);
    ctx.arc(cx + tr.r * 0.48, cy + 8, tr.r * 0.64, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = hiC;
    ctx.beginPath();
    ctx.arc(cx - tr.r * 0.18, cy - tr.r * 0.26, tr.r * 0.56, 0, Math.PI * 2);
    ctx.arc(cx + tr.r * 0.24, cy - tr.r * 0.16, tr.r * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft misty atmospheric depth band separating houses from foreground street
  const mistGrad = ctx.createLinearGradient(0, horizonY - 68, 0, horizonY + 20);
  mistGrad.addColorStop(0, 'rgba(130, 170, 210, 0)');
  mistGrad.addColorStop(1, `rgba(${Math.round(lerp(66, 170, warmth))}, ${Math.round(lerp(96, 146, warmth))}, ${Math.round(lerp(136, 128, warmth))}, 0.22)`);
  ctx.fillStyle = mistGrad;
  ctx.fillRect(0, horizonY - 68, w, 90);

  // Two ornate warm vintage streetlamps casting golden rain cones
  const lamps = [0.27, 0.77];
  for (const lxNorm of lamps) {
    const lx = lxNorm * w + parallaxShift * 0.6;
    const topY = horizonY - 184;
    const lampStrength = 0.58 + warmth * 0.44;

    // Ornate curved lamppost
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lx, horizonY + 12);
    ctx.lineTo(lx, topY + 10);
    ctx.stroke();

    // Lantern cap
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.moveTo(lx - 15, topY + 2);
    ctx.lineTo(lx, topY - 12);
    ctx.lineTo(lx + 15, topY + 2);
    ctx.closePath();
    ctx.fill();

    // Volumetric warm rain cone
    const coneGrad = ctx.createRadialGradient(lx, topY + 8, 5, lx, topY + 118, 225);
    coneGrad.addColorStop(0, `rgba(255, 226, 152, ${0.62 * lampStrength})`);
    coneGrad.addColorStop(0.35, `rgba(255, 198, 112, ${0.24 * lampStrength})`);
    coneGrad.addColorStop(1, 'rgba(255, 198, 112, 0)');
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(lx - 11, topY + 4);
    ctx.lineTo(lx - 142, horizonY + 46);
    ctx.lineTo(lx + 142, horizonY + 46);
    ctx.lineTo(lx + 11, topY + 4);
    ctx.closePath();
    ctx.fill();

    // Glowing lantern bulb
    ctx.fillStyle = '#FFE9AC';
    ctx.beginPath();
    ctx.arc(lx, topY + 8, 9.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWetCobblestoneStreet(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frame: EvaluatedCinemaFrame,
) {
  const horizonY = h * 0.695;
  const warmth = frame.lighting.warmth;
  const flash = frame.weather.lightningFlash;
  const parallaxShift = frame.shot.index === 2 ? frame.shotProgress * 115 : 0;

  // Stone sidewalk curb
  ctx.fillStyle = mixRgb([34, 50, 74], [64, 72, 92], warmth + flash * 0.22);
  ctx.fillRect(0, horizonY, w, h * 0.048);

  // Subtle curb joints
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 2;
  for (let i = -2; i < 16; i++) {
    const cx = ((i * 96 + parallaxShift) % (w + 192)) - 96;
    ctx.beginPath();
    ctx.moveTo(cx, horizonY);
    ctx.lineTo(cx - 12, horizonY + h * 0.048);
    ctx.stroke();
  }

  // Wet glistening street surface
  const roadGrad = ctx.createLinearGradient(0, horizonY + h * 0.045, 0, h);
  roadGrad.addColorStop(0, mixRgb([20, 34, 54], [52, 60, 78], warmth + flash * 0.28));
  roadGrad.addColorStop(0.55, mixRgb([14, 26, 44], [40, 47, 64], warmth + flash * 0.2));
  roadGrad.addColorStop(1, mixRgb([9, 17, 30], [26, 32, 46], warmth));
  ctx.fillStyle = roadGrad;
  ctx.fillRect(0, horizonY + h * 0.045, w, h - horizonY);

  // Shimmering wet streetlamp reflections
  for (const lxNorm of [0.27, 0.77]) {
    const lx = lxNorm * w + parallaxShift * 0.6;
    const reflGrad = ctx.createRadialGradient(lx, horizonY + 95, 8, lx, horizonY + 115, 170);
    reflGrad.addColorStop(0, `rgba(255, 208, 124, ${0.26 + warmth * 0.22})`);
    reflGrad.addColorStop(1, 'rgba(255, 208, 124, 0)');
    ctx.fillStyle = reflGrad;
    ctx.fillRect(lx - 175, horizonY + 28, 350, 220);
  }

  // Concentric raindrop ripples in puddles
  const t = frame.timeSec;
  const density = frame.weather.rainDensity;
  const activeRipples = Math.min(RIPPLE_COUNT, Math.round(14 + density * 12));

  ctx.save();
  for (let i = 0; i < activeRipples; i++) {
    const rp = RIPPLE_POOL[i];
    const cycle = (t * rp.speed + rp.phase) % 1;
    const rx = rp.maxRx * cycle;
    const ry = rx * 0.28;
    const alpha = (1 - cycle) * (0.36 + flash * 0.26);

    ctx.strokeStyle = `rgba(186, 224, 255, ${alpha})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(rp.x * w, rp.y * h, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRunningFootSplashes(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  groundY: number,
  strideAmp: number,
  timeSec: number,
) {
  if (strideAmp < 0.4) return;
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const cycle = (timeSec * 3.8 + i * 0.17) % 1;
    const sx = centerX + 12 + cycle * 38 + (i % 3) * 8;
    const sy = groundY - Math.sin(cycle * Math.PI) * (16 + (i % 2) * 10);
    ctx.fillStyle = `rgba(205, 236, 255, ${(1 - cycle) * 0.8})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 2.5 + (1 - cycle) * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRainLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frame: EvaluatedCinemaFrame,
  targetLayer: 0 | 1 | 2,
  umbrellaShelter: { x: number; y: number; r: number } | null,
) {
  const t = frame.timeSec;
  const density = frame.weather.rainDensity;
  const windAngle = frame.weather.windAngle;
  const flash = frame.weather.lightningFlash;
  const dxFactor = Math.tan(windAngle);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = targetLayer === 0 ? 1.0 : targetLayer === 1 ? 1.85 : 3.2;

  for (let i = 0; i < RAIN_COUNT; i++) {
    const drop = RAIN_POOL[i];
    if (drop.layer !== targetLayer) continue;
    if (seededRand(i * 19.7 + 5) > clamp(density * 0.78, 0.25, 1.0)) continue;

    const fallProgress = (drop.y + t * drop.speed * (0.85 + density * 0.25)) % 1.15;
    const y = (fallProgress - 0.08) * h;
    const xBase = (drop.x + fallProgress * dxFactor * 0.72) % 1.2;
    const x = (xBase - 0.1) * w;

    // Keep rain out of the sheltered sanctuary beneath the umbrella!
    if (
      umbrellaShelter &&
      targetLayer >= 1 &&
      y > umbrellaShelter.y + 4 &&
      x > umbrellaShelter.x - umbrellaShelter.r * 0.94 &&
      x < umbrellaShelter.x + umbrellaShelter.r * 0.94
    ) {
      continue;
    }

    const len = drop.length * (0.8 + density * 0.22);
    const alpha = clamp(drop.alpha * (0.82 + flash * 0.65), 0.08, 0.88);
    ctx.strokeStyle =
      targetLayer === 2
        ? `rgba(218, 238, 255, ${alpha * 0.72})`
        : `rgba(186, 220, 252, ${alpha})`;

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - len * dxFactor, y + len);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWindLeaves(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frame: EvaluatedCinemaFrame,
) {
  if (frame.shot.index !== 2 && frame.weather.rainDensity < 1.0) return;
  const t = frame.timeSec;
  ctx.save();
  for (const lf of LEAF_POOL) {
    const xNorm = (((lf.x - t * lf.speedX) % 1.2) + 1.2) % 1.2 - 0.1;
    const x = xNorm * w;
    const y = lf.y * h + Math.sin(t * 4.2 + lf.phase) * 28;
    const rot = t * 5.2 + lf.phase;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = lf.color;
    ctx.globalAlpha = 0.76;
    ctx.beginPath();
    ctx.ellipse(0, 0, lf.size, lf.size * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawCinematicOverlays(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frame: EvaluatedCinemaFrame,
  letterbox: boolean,
) {
  // Subtle film vignette
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.28, w * 0.5, h * 0.5, w * 0.72);
  vig.addColorStop(0, 'rgba(6, 12, 24, 0)');
  vig.addColorStop(1, `rgba(6, 12, 24, ${frame.lighting.vignette})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // Lightning ambient flash
  if (frame.weather.lightningFlash > 0.15) {
    ctx.fillStyle = `rgba(220, 242, 255, ${frame.weather.lightningFlash * 0.15})`;
    ctx.fillRect(0, 0, w, h);
  }

  // Widescreen 2.39:1 cinema letterbox bars (bottom bar doubles as dedicated clean subtitle safe-zone!)
  const topBarH = letterbox ? Math.round(h * 0.082) : 0;
  const bottomBarH = letterbox ? Math.round(h * 0.112) : 0;
  if (topBarH > 0) {
    ctx.fillStyle = '#070B14';
    ctx.fillRect(0, 0, w, topBarH);
    ctx.fillRect(0, h - bottomBarH, w, bottomBarH);
  }

  // Top safe-zone shot title & live timecode
  ctx.save();
  ctx.direction = 'rtl';
  ctx.font = '600 18px "Cairo", "IBM Plex Sans Arabic", sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const badgeY = topBarH > 0 ? topBarH * 0.5 : 30;
  ctx.fillStyle = 'rgba(226, 238, 255, 0.78)';
  ctx.fillText(frame.shot.titleAr, w - 34, badgeY);

  ctx.direction = 'ltr';
  ctx.font = '600 16px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(226, 238, 255, 0.65)';
  const secStr = frame.timeSec.toFixed(1).padStart(4, '0');
  ctx.fillText(`REC · ${secStr}s / 20.0s`, 34, badgeY);
  ctx.restore();

  // Arabic Cinematic Subtitle Bar — sits cleanly INSIDE the bottom letterbox bar so characters & feet are 100% unobstructed!
  if (frame.subtitle.opacity > 0.02 && frame.subtitle.text) {
    ctx.save();
    ctx.globalAlpha = frame.subtitle.opacity;
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const speakerMap: Record<EvaluatedCinemaFrame['subtitle']['speaker'], string> = {
      narrator: 'الراوي',
      girl: 'ليلى',
      father: 'الأب كريم',
      mother: 'الأم سلمى',
    };
    const speakerLabel = speakerMap[frame.subtitle.speaker];
    const lineText = `${speakerLabel}: «${frame.subtitle.text}»`;

    ctx.font = '700 25px "Cairo", "IBM Plex Sans Arabic", sans-serif';
    const textW = Math.min(w - 96, ctx.measureText(lineText).width + 62);
    const boxH = 52;
    const boxY =
      bottomBarH > 0 ? h - bottomBarH + (bottomBarH - boxH) * 0.5 : h - boxH - 14;
    const boxX = (w - textW) * 0.5;

    ctx.fillStyle = bottomBarH > 0 ? 'rgba(15, 23, 42, 0.92)' : 'rgba(8, 15, 28, 0.82)';
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, textW, boxH, 12);
    ctx.fill();

    ctx.strokeStyle =
      frame.lighting.warmth > 0.4
        ? 'rgba(251, 191, 36, 0.48)'
        : 'rgba(148, 197, 255, 0.34)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.fillText(lineText, w * 0.5, boxY + boxH * 0.5 + 1, w - 120);
    ctx.restore();
  }

  // Smooth fade-in / fade-out
  if (frame.lighting.fadeOpacity > 0.005) {
    ctx.fillStyle = `rgba(5, 8, 16, ${clamp(frame.lighting.fadeOpacity, 0, 1)})`;
    ctx.fillRect(0, 0, w, h);
  }
}

export function renderCinemaFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frame: EvaluatedCinemaFrame,
  options: { letterbox: boolean; rescuer: 'father' | 'mother' },
): void {
  ctx.save();

  const { zoom, panX, panY, shakeX, shakeY } = frame.camera;
  ctx.translate(w * 0.5 + shakeX, h * 0.5 + shakeY);
  ctx.scale(zoom, zoom);
  ctx.translate(-w * 0.5 + panX * w, -h * 0.5 + panY * h);

  // 1. Painted twilight storm sky & volumetric drifting clouds
  drawPaintedStormSky(ctx, w, h, frame);

  // 2. Forked lightning bolts
  if (frame.weather.activeBolt && frame.weather.boltVisibility > 0.02) {
    drawForkedLightning(ctx, w, h, frame.weather.activeBolt, frame.weather.boltVisibility);
  }

  // 3. Illustrated Arabic/Mediterranean storybook neighborhood, swaying foliage, glowing streetlamps
  drawStorybookArabicNeighborhood(ctx, w, h, frame);

  // 4. Distant misty rain behind characters
  drawRainLayer(ctx, w, h, frame, 0, null);

  // 5. Wet reflective cobblestone street & expanding puddle ripples
  drawWetCobblestoneStreet(ctx, w, h, frame);

  // 6. Real articulated animated characters!
  const laylaX = frame.layla.x * w;
  const laylaY = frame.layla.y * h;
  const laylaUnitScale = 1.24 * frame.layla.scale;

  drawRunningFootSplashes(ctx, laylaX, laylaY, frame.layla.strideAmp, frame.timeSec);
  drawAnimatedLayla(ctx, laylaX, laylaY, laylaUnitScale, frame.layla, frame.timeSec, {
    flash: frame.weather.lightningFlash,
    warmth: frame.lighting.warmth,
  });

  // Startled shock accents right at the lightning strike in Shot 2
  if (frame.layla.emotion === 'startled' && frame.weather.lightningFlash > 0.22) {
    const pulse = frame.weather.lightningFlash;
    const headCenterY = laylaY - 196 * laylaUnitScale;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 246, 188, ${pulse * 0.92})`;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    for (const ang of [-2.45, -2.0, -1.1, -0.68]) {
      ctx.beginPath();
      ctx.moveTo(laylaX + Math.cos(ang) * 76, headCenterY + Math.sin(ang) * 76);
      ctx.lineTo(laylaX + Math.cos(ang) * 98, headCenterY + Math.sin(ang) * 98);
      ctx.stroke();
    }
    ctx.restore();
  }

  let umbrellaShelter: { x: number; y: number; r: number } | null = null;
  if (frame.rescuer.visible) {
    const rescuerX = frame.rescuer.x * w;
    const rescuerY = frame.rescuer.y * h;
    const rescuerUnitScale = 1.18 * frame.rescuer.scale;
    const umb = drawAnimatedRescuer(
      ctx,
      options.rescuer,
      rescuerX,
      rescuerY,
      rescuerUnitScale,
      frame.rescuer,
      frame.timeSec,
    );
    if (frame.rescuer.umbrellaOpen > 0.4) {
      umbrellaShelter = {
        x: umb.umbrellaCanopyX,
        y: umb.umbrellaCanopyY,
        r: umb.canopyRadius,
      };
    }
  }

  // 7. Mid-ground driving rain + wind-blown leaves + foreground bokeh rain streaks
  drawRainLayer(ctx, w, h, frame, 1, umbrellaShelter);
  drawWindLeaves(ctx, w, h, frame);
  drawRainLayer(ctx, w, h, frame, 2, umbrellaShelter);

  ctx.restore();

  // 8. Film vignette, widescreen cinema letterbox bars, Arabic subtitles, and fades
  drawCinematicOverlays(ctx, w, h, frame, options.letterbox);
}
