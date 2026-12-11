import { lerp, type CharacterAnimPose } from './storyboardEngine';

/**
 * Film-grade 2D Articulated Puppet Rig matching the exact Otsimo Arabic Family portraits:
 * - Soft volumetric shading & warm brown uniform outlines (#5A3828)
 * - Articulated legs with knee bends, swinging garments, wind-blown pigtails, raised arms
 * - Live facial acting: dynamic eye gaze tracking, natural blinks, expressive eyebrows (worried/startled/happy),
 *   and real-time multi-shape lip-sync visemes (ah / oo / ee / gasp / smile)!
 * - Direct physical interaction: Layla lifts her illustrated storybook OVER HER HEAD as a rain shield;
 *   Father Karim / Mother Salma physically grips the umbrella handle in their animated arm and reaches out to Layla!
 */

const OUTLINE = '#593A2B';

function drawRoundedLimb(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  thickness: number,
  fill: string,
  outline = OUTLINE,
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);

  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(ang);
  ctx.fillStyle = fill;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-thickness * 0.45, -thickness * 0.5, len + thickness * 0.9, thickness, thickness * 0.5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawIllustratedBook(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  isOverhead: boolean,
) {
  ctx.save();
  if (isOverhead) {
    // Open storybook tented generously like an inverted-V roof sheltering Layla's whole head!
    const roofW = w * 1.72;
    const roofH = h * 0.72;
    // Left leather storybook cover (matching Layla's brown leather fairytale sketchbook!)
    ctx.fillStyle = '#8F5736';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, -roofH * 0.56);
    ctx.lineTo(-roofW * 0.54, roofH * 0.44);
    ctx.lineTo(-roofW * 0.47, roofH * 0.64);
    ctx.lineTo(0, -roofH * 0.24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Right leather storybook cover
    ctx.fillStyle = '#9D623E';
    ctx.beginPath();
    ctx.moveTo(0, -roofH * 0.56);
    ctx.lineTo(roofW * 0.54, roofH * 0.44);
    ctx.lineTo(roofW * 0.47, roofH * 0.64);
    ctx.lineTo(0, -roofH * 0.24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cream pages peeking underneath
    ctx.fillStyle = '#FDF7E7';
    ctx.beginPath();
    ctx.moveTo(0, -roofH * 0.24);
    ctx.lineTo(-roofW * 0.45, roofH * 0.56);
    ctx.lineTo(-roofW * 0.36, roofH * 0.64);
    ctx.lineTo(0, -roofH * 0.06);
    ctx.lineTo(roofW * 0.36, roofH * 0.64);
    ctx.lineTo(roofW * 0.45, roofH * 0.56);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gold-embossed emblem & turquoise accent visible on tilted leather covers
    ctx.fillStyle = '#EAB854';
    ctx.beginPath();
    ctx.arc(roofW * 0.23, roofH * 0.05, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4B9B8E';
    ctx.beginPath();
    ctx.arc(-roofW * 0.23, roofH * 0.14, 9.5, Math.PI, 0);
    ctx.fill();
  } else {
    // Open leather-bound fairytale sketchbook held cleanly in front of chest!
    ctx.fillStyle = '#8F5736';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.4;
    // Left cover
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.36);
    ctx.lineTo(-w * 0.52, -h * 0.52);
    ctx.lineTo(-w * 0.48, h * 0.42);
    ctx.lineTo(0, h * 0.54);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Right cover
    ctx.fillStyle = '#9D623E';
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.36);
    ctx.lineTo(w * 0.52, -h * 0.52);
    ctx.lineTo(w * 0.48, h * 0.42);
    ctx.lineTo(0, h * 0.54);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cream inner pages
    ctx.fillStyle = '#FBF5E4';
    ctx.beginPath();
    ctx.moveTo(-2, -h * 0.31);
    ctx.lineTo(-w * 0.46, -h * 0.44);
    ctx.lineTo(-w * 0.43, h * 0.34);
    ctx.lineTo(-2, h * 0.45);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(2, -h * 0.31);
    ctx.lineTo(w * 0.46, -h * 0.44);
    ctx.lineTo(w * 0.43, h * 0.34);
    ctx.lineTo(2, h * 0.45);
    ctx.closePath();
    ctx.fill();

    // Mini tree on left page & happy sun on right page
    ctx.fillStyle = '#84B85A';
    ctx.beginPath();
    ctx.arc(-w * 0.22, -2, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8C5C3C';
    ctx.fillRect(-w * 0.22 - 2, 4, 4, 12);

    ctx.fillStyle = '#F7BE60';
    ctx.beginPath();
    ctx.arc(w * 0.23, 2, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawExpressiveEyesAndBrows(
  ctx: CanvasRenderingContext2D,
  eyeSpacing: number,
  eyeY: number,
  eyeRadius: number,
  pose: CharacterAnimPose,
  eyelash = false,
) {
  const { lookX, lookY, blink, emotion } = pose;
  const openScale = Math.max(0.06, 1 - blink);
  const wideBoost = emotion === 'startled' ? 1.15 : emotion === 'worried' ? 1.04 : 1.0;

  for (const side of [-1, 1]) {
    const ex = side * eyeSpacing;
    const rx = eyeRadius * wideBoost;
    const ry = eyeRadius * 1.04 * wideBoost * openScale;

    if (emotion === 'happy' && blink > 0.65) {
      // Joyful closed happy-arc eyes only during blink peaks so eye-contact stays open and expressive
      ctx.strokeStyle = '#3B251B';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex, eyeY + 2, rx * 0.85, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else if (openScale < 0.18) {
      // Closed blink arc
      ctx.strokeStyle = '#3B251B';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex, eyeY, rx * 0.85, 0.15, Math.PI - 0.15);
      ctx.stroke();
    } else {
      // Soft crisp sclera (white)
      ctx.fillStyle = '#FFFDF9';
      ctx.strokeStyle = '#4A2F23';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Clip iris & catchlights inside eye
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, rx - 0.8, ry - 0.8, 0, 0, Math.PI * 2);
      ctx.clip();

      const pupilScale = emotion === 'startled' ? 0.56 : 0.68;
      const px = ex + lookX * (rx * 0.34);
      const py = eyeY + lookY * (ry * 0.34);

      // Rich warm dark-brown iris
      const irisGrad = ctx.createRadialGradient(px - 2, py - 2, 1, px, py, rx * pupilScale);
      irisGrad.addColorStop(0, '#593A2B');
      irisGrad.addColorStop(0.7, '#3C2319');
      irisGrad.addColorStop(1, '#26140D');
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.arc(px, py, rx * pupilScale, 0, Math.PI * 2);
      ctx.fill();

      // Glossy primary + secondary catchlights (gives real Pixar/Otsimo life!)
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(px - rx * 0.24, py - rx * 0.24, rx * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(px + rx * 0.22, py + rx * 0.2, rx * 0.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Subtle upper lash flick for Layla / Salma
      if (eyelash) {
        ctx.strokeStyle = '#3B251B';
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex + side * rx * 0.72, eyeY - ry * 0.45);
        ctx.lineTo(ex + side * (rx * 1.06), eyeY - ry * 0.72);
        ctx.stroke();
      }
    }

    // Expressive Eyebrows driven by emotion!
    ctx.save();
    ctx.strokeStyle = '#3B251B';
    ctx.lineWidth = 3.8;
    ctx.lineCap = 'round';
    const browBaseY = eyeY - eyeRadius * 1.55;
    let innerDy = 0;
    let outerDy = 0;
    let liftY = 0;
    if (emotion === 'worried') {
      innerDy = -5.5;
      outerDy = 3.5;
      liftY = -2;
    } else if (emotion === 'startled') {
      innerDy = -7.5;
      outerDy = -4;
      liftY = -6;
    } else if (emotion === 'curious') {
      innerDy = side === -1 ? -3 : 0;
      outerDy = -1;
      liftY = -2;
    } else if (emotion === 'happy' || emotion === 'relieved') {
      innerDy = -2.5;
      outerDy = -1.5;
      liftY = -2;
    }
    ctx.beginPath();
    ctx.moveTo(ex - side * eyeRadius * 0.75, browBaseY + liftY + innerDy);
    ctx.quadraticCurveTo(
      ex,
      browBaseY + liftY - 4,
      ex + side * eyeRadius * 0.85,
      browBaseY + liftY + outerDy,
    );
    ctx.stroke();
    ctx.restore();
  }
}

function drawLipSyncMouth(
  ctx: CanvasRenderingContext2D,
  y: number,
  pose: CharacterAnimPose,
  scale = 1,
) {
  const { mouthOpen, mouthShape, emotion } = pose;
  ctx.save();
  ctx.translate(0, y);
  ctx.scale(scale, scale);

  if (mouthOpen > 0.14) {
    // Animated speaking / gasping mouth (viseme-driven!)
    const w =
      mouthShape === 'oo' || mouthShape === 'gasp'
        ? 9 + mouthOpen * 4
        : mouthShape === 'ee'
          ? 16 + mouthOpen * 4
          : 13 + mouthOpen * 6;
    const h =
      mouthShape === 'gasp'
        ? 11 + mouthOpen * 6
        : mouthShape === 'oo'
          ? 9 + mouthOpen * 5
          : 4 + mouthOpen * 10;

    // Mouth cavity
    ctx.fillStyle = '#8F363B';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    if (emotion === 'happy' || emotion === 'relieved' || mouthShape === 'smile') {
      ctx.moveTo(-w, -h * 0.25);
      ctx.quadraticCurveTo(0, -h * 0.1, w, -h * 0.25);
      ctx.quadraticCurveTo(0, h * 1.15, -w, -h * 0.25);
    } else if (mouthShape === 'oo' || mouthShape === 'gasp') {
      ctx.ellipse(0, h * 0.15, w * 0.78, h * 0.72, 0, 0, Math.PI * 2);
    } else {
      ctx.roundRect(-w * 0.85, -h * 0.35, w * 1.7, h * 1.05, h * 0.52);
    }
    ctx.fill();
    ctx.stroke();

    // Clip upper teeth & rosy tongue inside open mouth
    ctx.save();
    ctx.clip();
    if (mouthShape !== 'oo' && mouthShape !== 'gasp') {
      ctx.fillStyle = '#FFFDF8';
      ctx.fillRect(-w * 0.75, -h * 0.42, w * 1.5, Math.max(3, h * 0.35));
    }
    ctx.fillStyle = '#E07073';
    ctx.beginPath();
    ctx.ellipse(0, h * 0.58, w * 0.58, h * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    // Closed expressive mouth (worried downturn, warm smile, or relieved grin)
    ctx.strokeStyle = '#6E362B';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (emotion === 'worried' || emotion === 'startled') {
      ctx.moveTo(-9, 3);
      ctx.quadraticCurveTo(0, -3.5, 9, 3);
    } else if (emotion === 'curious') {
      ctx.moveTo(-7, 1);
      ctx.quadraticCurveTo(0, 2.5, 7, -0.5);
    } else {
      // Warm Otsimo smile
      ctx.moveTo(-12, -1);
      ctx.quadraticCurveTo(0, 8.5, 12, -1);
    }
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Articulated Layla Puppet Rig — faithfully matches `char_arabic_girl_1796809742517.jpg`:
 * - Twin curly dark-brown pigtails with coral ruffle scrunchies (swaying dynamically in the storm wind!)
 * - Soft embroidered coral-peach tunic with geometric triangle border & notch collar
 * - Warm cream leggings + teal flats
 * - Animated arms that smoothly lift her open illustrated storybook OVER HER HEAD during the downpour!
 */
export function drawAnimatedLayla(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  groundY: number,
  scale: number,
  pose: CharacterAnimPose,
  timeSec: number,
  lighting: { flash: number; warmth: number },
): void {
  const stride = Math.sin(pose.walkCycle) * pose.strideAmp;
  const strideCos = Math.cos(pose.walkCycle) * pose.strideAmp;
  const bounceY = -Math.abs(stride) * 14 * pose.strideAmp + Math.sin(timeSec * 3.1) * 1.8;
  const shiverX = Math.sin(timeSec * 36) * 1.9 * pose.shiver;
  const windWave = Math.sin(timeSec * 6.5) * 0.16 * pose.windFactor + pose.windFactor * 0.12;

  ctx.save();
  ctx.translate(centerX + shiverX, groundY);
  ctx.scale(scale * pose.facing, scale);

  // Soft wet-pavement contact shadow
  ctx.fillStyle = 'rgba(8, 16, 30, 0.44)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 42, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, bounceY);

  // --- 1. ARTICULATED LEGS & TEAL FLATS ---
  const hipY = -72;
  const drawLeg = (hipX: number, phaseVal: number, isBack: boolean) => {
    const swing = phaseVal * 28;
    const lift = Math.max(0, -phaseVal * 16) * pose.strideAmp;
    const kneeX = hipX + swing * 0.55 + (pose.strideAmp > 0.5 ? 6 : 0);
    const kneeY = hipY + 33 - lift * 0.5;
    const ankleX = hipX + swing;
    const ankleY = -10 - lift;

    // Deep plum-berry leggings (matching Layla's bespoke gouache portrait!)
    const legFill = isBack ? '#5C2946' : '#6E3254';
    drawRoundedLimb(ctx, hipX, hipY, kneeX, kneeY, 18, legFill);
    drawRoundedLimb(ctx, kneeX, kneeY, ankleX, ankleY - 6, 15, legFill);

    // Mustard-ochre ankle boot shaft
    ctx.fillStyle = isBack ? '#B07B2F' : '#C98F3A';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(ankleX - 7, ankleY - 14, 14, 15, 4);
    ctx.fill();
    ctx.stroke();

    // Mustard-ochre lace-up boot foot
    ctx.save();
    ctx.translate(ankleX + 4, ankleY + 2);
    ctx.rotate(phaseVal * 0.22);
    ctx.fillStyle = isBack ? '#B07B2F' : '#C98F3A';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(3, 1, 17, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  drawLeg(-14, -stride, true);
  drawLeg(14, stride, false);

  // --- 2. TORSO & POMEGRANATE EMBROIDERED PINAFORE OVER CREAM BLOUSE ---
  ctx.save();
  ctx.translate(0, hipY);
  // Normalize rotation by facing so world-space leanRad < 0 ALWAYS leans left on screen!
  ctx.rotate(pose.leanRad * pose.facing);

  // Back puffed cream blouse sleeve
  const overhead = pose.bookOverhead;
  const backShoulderX = -26;
  const backShoulderY = -66;
  const backHandX = lerp(-20, -46, overhead) + strideCos * 8 * (1 - overhead);
  const backHandY = lerp(-28, -176, overhead);
  const backElbowX = lerp(-40, -64, overhead);
  const backElbowY = lerp(-40, -122, overhead);

  drawRoundedLimb(ctx, backShoulderX, backShoulderY, backElbowX, backElbowY, 17, '#EFE6D2');
  drawRoundedLimb(ctx, backElbowX, backElbowY, backHandX, backHandY, 14.5, '#EFE6D2');
  ctx.fillStyle = '#C89460';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(backHandX, backHandY, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cream underskirt hem peeking softly beneath pomegranate pinafore
  const skirtSway = stride * 4 + pose.windFactor * 5;
  ctx.fillStyle = '#F6EFE0';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-36 + skirtSway, -2);
  ctx.lineTo(36 + skirtSway, -2);
  ctx.lineTo(42 + skirtSway, 12);
  ctx.quadraticCurveTo(skirtSway, 22, -42 + skirtSway, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Layered pomegranate-terracotta pinafore dress
  const tunicGrad = ctx.createLinearGradient(-34, -76, 36, 12);
  tunicGrad.addColorStop(0, '#CC5D4F');
  tunicGrad.addColorStop(0.55, '#BC5144');
  tunicGrad.addColorStop(1, '#A44136');

  ctx.fillStyle = tunicGrad;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-26, -74);
  ctx.quadraticCurveTo(0, -82, 26, -74);
  ctx.lineTo(40 + skirtSway, 4);
  ctx.quadraticCurveTo(skirtSway, 15, -40 + skirtSway, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cream blouse collar + folk Arab embroidery along pinafore hem
  ctx.save();
  ctx.fillStyle = '#F6EFE0';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-14, -76);
  ctx.quadraticCurveTo(0, -56, 14, -76);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#7E2B23';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-36 + skirtSway * 0.85, -14);
  ctx.quadraticCurveTo(skirtSway * 0.85, -6, 36 + skirtSway * 0.85, -14);
  ctx.stroke();
  ctx.fillStyle = '#F3C77C';
  for (let i = -3; i <= 3; i++) {
    const tx = i * 10 + skirtSway * 0.9;
    ctx.beginPath();
    ctx.moveTo(tx - 3.8, -2);
    ctx.lineTo(tx, -10);
    ctx.lineTo(tx + 3.8, -2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // --- 3. NECK & HEAD RIG ---
  ctx.save();
  ctx.translate(0, -78);
  ctx.rotate(pose.headTiltRad * pose.facing);

  // Neck
  ctx.fillStyle = '#C48F5C';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-10, -14, 20, 20, 6);
  ctx.fill();
  ctx.stroke();

  const headY = -56;
  const headR = 46;

  // Twin chestnut braids tied with embroidered turquoise-and-gold ribbons swaying in wind!
  const drawPigtail = (side: -1 | 1) => {
    ctx.save();
    ctx.translate(side * 44, headY + 12);
    ctx.rotate(windWave * 1.45 + stride * 0.14 * side);

    // Braided chestnut hair segments
    const puffGrad = ctx.createRadialGradient(side * 16, 4, 4, side * 20, 10, 30);
    puffGrad.addColorStop(0, '#6B422C');
    puffGrad.addColorStop(1, '#47291A');
    ctx.fillStyle = puffGrad;
    ctx.strokeStyle = '#2E1A11';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(side * 12, 4, 13, 0, Math.PI * 2);
    ctx.arc(side * 22, 13, 13, 0, Math.PI * 2);
    ctx.arc(side * 29, 24, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Signature turquoise-and-gold woven ribbon bow!
    ctx.fillStyle = '#4B9B8E';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(side * 18, 22, 11, 5.5, side * -0.4, 0, Math.PI * 2);
    ctx.ellipse(side * 33, 16, 11, 5.5, side * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E6B85C';
    ctx.beginPath();
    ctx.arc(side * 26, 19, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  drawPigtail(-1);
  drawPigtail(1);

  // Ears
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#CF9A65';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(side * 44, headY + 6, 9, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Warm olive-tan head with subtle volumetric gradient
  const faceGrad = ctx.createRadialGradient(-10, headY - 14, 8, 0, headY, headR * 1.1);
  faceGrad.addColorStop(0, '#DEB07A');
  faceGrad.addColorStop(0.75, '#CE9B66');
  faceGrad.addColorStop(1, '#BD8754');
  ctx.fillStyle = faceGrad;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(0, headY, headR, headR * 0.94, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Center-parted dark brown hair crown (matching portrait hairline!)
  const hairGrad = ctx.createLinearGradient(0, headY - headR - 6, 0, headY);
  hairGrad.addColorStop(0, '#523527');
  hairGrad.addColorStop(1, '#3B2318');
  ctx.fillStyle = hairGrad;
  ctx.strokeStyle = '#2C1810';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, headY - 3, headR + 2, Math.PI * 0.98, Math.PI * 2.02);
  ctx.quadraticCurveTo(32, headY - 12, 0, headY - 31);
  ctx.quadraticCurveTo(-32, headY - 12, -headR - 2, headY - 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rosy cheeks (soft peach-coral blush)
  ctx.fillStyle = 'rgba(232, 122, 102, 0.42)';
  ctx.beginPath();
  ctx.ellipse(-25, headY + 13, 10, 6.5, 0, 0, Math.PI * 2);
  ctx.ellipse(25, headY + 13, 10, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cute button nose
  ctx.strokeStyle = '#A97344';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, headY + 9, 4.2, 0.25, Math.PI - 0.25);
  ctx.stroke();

  // Expressive Eyes + Brows + Real Lip-Sync Mouth (normalize lookX by facing so world gaze direction is exact!)
  drawExpressiveEyesAndBrows(ctx, 19, headY + 1, 10.5, { ...pose, lookX: pose.lookX * pose.facing }, true);
  drawLipSyncMouth(ctx, headY + 23, pose, 1.0);

  // Subtle wet raindrop sheen on forehead/hair when exposed to storm
  if (overhead < 0.5 && pose.windFactor > 0.3) {
    ctx.fillStyle = 'rgba(210, 238, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(14, headY - 22, 2.2, 0, Math.PI * 2);
    ctx.arc(-18, headY - 16, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore(); // end head

  // --- 4. ILLUSTRATED STORYBOOK + FRONT ARM ---
  const bookX = lerp(4, 0, overhead);
  const bookY = lerp(-34, -198, overhead);
  ctx.save();
  ctx.translate(bookX, bookY);
  ctx.rotate(lerp(0.02, -0.04 * pose.facing, overhead));
  drawIllustratedBook(ctx, 62, 44, overhead > 0.55);
  ctx.restore();

  const frontShoulderX = 26;
  const frontShoulderY = -66;
  const frontHandX = lerp(24, 46, overhead) + pose.armReach * 14 * (1 - overhead);
  const frontHandY = lerp(-28, -176, overhead) - pose.armReach * 10 * (1 - overhead);
  const frontElbowX = lerp(40, 64, overhead);
  const frontElbowY = lerp(-40, -122, overhead);

  drawRoundedLimb(ctx, frontShoulderX, frontShoulderY, frontElbowX, frontElbowY, 17, '#F6EFE0');
  drawRoundedLimb(ctx, frontElbowX, frontElbowY, frontHandX, frontHandY, 14.5, '#F6EFE0');

  // Hand gripping book or reaching excitedly toward Dad/Mom!
  ctx.fillStyle = '#D49F6B';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(frontHandX, frontHandY, 8.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore(); // end torso

  // Subtle rim light flash on silhouette edges during lightning
  if (lighting.flash > 0.2) {
    ctx.globalAlpha = lighting.flash * 0.25;
    ctx.fillStyle = '#D8F1FF';
    ctx.beginPath();
    ctx.ellipse(0, -110, 56, 98, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Articulated Father Karim OR Mother Salma Rescuer Rig — holding the large glowing umbrella
 * directly in their animated arm, leaning warmly toward Layla with eye contact & lip-sync!
 */
export function drawAnimatedRescuer(
  ctx: CanvasRenderingContext2D,
  rescuerType: 'father' | 'mother',
  centerX: number,
  groundY: number,
  scale: number,
  pose: CharacterAnimPose & { umbrellaOpen: number; umbrellaTiltRad: number },
  timeSec: number,
): { umbrellaCanopyX: number; umbrellaCanopyY: number; canopyRadius: number } {
  const stride = Math.sin(pose.walkCycle) * pose.strideAmp;
  const bounceY = -Math.abs(stride) * 10 * pose.strideAmp + Math.sin(timeSec * 2.5) * 1.5;

  ctx.save();
  ctx.translate(centerX, groundY);
  ctx.scale(scale, scale);

  // Contact shadow
  ctx.fillStyle = 'rgba(8, 16, 30, 0.44)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 48, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, bounceY);

  const hipY = -98;

  // --- 1. LEGS / LONG MAXI SKIRT ---
  if (rescuerType === 'father') {
    const drawPantLeg = (hipX: number, phase: number, isBack: boolean) => {
      const swing = phase * 30;
      const lift = Math.max(0, -phase * 14) * pose.strideAmp;
      const kneeX = hipX + swing * 0.5;
      const kneeY = hipY + 46 - lift * 0.4;
      const footX = hipX + swing;
      const footY = -10 - lift;
      const pantFill = isBack ? '#323C4B' : '#3E4B5E';
      drawRoundedLimb(ctx, hipX, hipY, kneeX, kneeY, 24, pantFill);
      drawRoundedLimb(ctx, kneeX, kneeY, footX, footY, 21, pantFill);

      // Stitched cognac leather boots
      ctx.save();
      ctx.translate(footX - 6, footY + 4);
      ctx.rotate(phase * 0.16);
      ctx.fillStyle = isBack ? '#874D2B' : '#A15E36';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(-2, 0, 21, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };
    drawPantLeg(15, -stride, true);
    drawPantLeg(-15, stride, false);
  } else {
    // Mother Salma's modest ankle-length deep emerald-pine linen maxi dress fully covering legs + tan woven flats
    const sway = stride * 6;
    ctx.fillStyle = '#2C6A58';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-26, hipY - 12);
    ctx.lineTo(26, hipY - 12);
    ctx.lineTo(38 + sway, -11);
    ctx.quadraticCurveTo(sway, -4, -38 + sway, -11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Soft skirt vertical folds
    ctx.strokeStyle = '#1E5042';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, hipY + 4);
    ctx.lineTo(-14 + sway * 0.8, -10);
    ctx.moveTo(10, hipY + 4);
    ctx.lineTo(14 + sway * 0.8, -10);
    ctx.stroke();

    // Woven tan flat shoes peeking cleanly below maxi hem
    for (const [fx, phase] of [
      [-14, stride],
      [14, -stride],
    ] as const) {
      ctx.fillStyle = '#BC844B';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(fx + phase * 10, -5, 16, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // --- 2. TORSO + UMBRELLA ARM ---
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(pose.leanRad);

  // Umbrella-holding left arm (viewer's left — reaching forward & up to shelter Layla!)
  const umbShoulderX = -32;
  const umbShoulderY = -82;
  const umbHandX = -62;
  const umbHandY = -72;
  const umbElbowX = -46;
  const umbElbowY = -56;

  // Compute exact world-space umbrella canopy center & draw umbrella pole RIGHT INTO HIS/HER HAND!
  const poleTopX = -88;
  const poleTopY = -196;
  const open = pose.umbrellaOpen;
  const canopyR = 160 * open;

  if (open > 0.02) {
    ctx.save();
    // Warm golden sanctuary glow beneath umbrella
    const glow = ctx.createRadialGradient(poleTopX, poleTopY + 95, 22, poleTopX, poleTopY + 115, 240);
    glow.addColorStop(0, `rgba(255, 214, 134, ${0.36 * open})`);
    glow.addColorStop(0.55, `rgba(255, 184, 98, ${0.15 * open})`);
    glow.addColorStop(1, 'rgba(255, 184, 98, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(poleTopX, poleTopY + 115, 240, 0, Math.PI * 2);
    ctx.fill();

    // Wooden pole cleanly grasped in the character's animated hand!
    ctx.strokeStyle = '#6B4226';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(poleTopX, poleTopY - canopyR * 0.42);
    ctx.lineTo(umbHandX + 2, umbHandY + 12);
    ctx.stroke();

    // Curved handle below hand
    ctx.beginPath();
    ctx.arc(umbHandX - 5, umbHandY + 14, 8, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  // Draw the umbrella-holding arm & gripping hand OVER the handle!
  const sleeveColor = rescuerType === 'father' ? '#2F6872' : '#2C6A58';
  drawRoundedLimb(ctx, umbShoulderX, umbShoulderY, umbElbowX, umbElbowY, 20, sleeveColor);
  drawRoundedLimb(ctx, umbElbowX, umbElbowY, umbHandX, umbHandY, 18, sleeveColor);
  ctx.fillStyle = '#D49F6B';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(umbHandX, umbHandY, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Torso clothing
  if (rescuerType === 'father') {
    // Cream-and-ochre striped cotton Henley tee
    ctx.fillStyle = '#F5ECD9';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(-34, -92, 68, 96, 22);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#D5B07E';
    ctx.lineWidth = 2.6;
    for (let sy = -76; sy <= -12; sy += 13) {
      ctx.beginPath();
      ctx.moveTo(-12, sy);
      ctx.lineTo(12, sy);
      ctx.stroke();
    }

    // Deep petrol-teal linen architect chore jacket panels (matching Karim's bespoke portrait!)
    const jacketGrad = ctx.createLinearGradient(-38, -92, 38, 6);
    jacketGrad.addColorStop(0, '#367580');
    jacketGrad.addColorStop(1, '#265862');
    ctx.fillStyle = jacketGrad;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.8;
    // Left lapel panel
    ctx.beginPath();
    ctx.roundRect(-36, -92, 26, 98, [18, 4, 6, 12]);
    ctx.fill();
    ctx.stroke();
    // Right lapel panel
    ctx.beginPath();
    ctx.roundRect(10, -92, 26, 98, [4, 18, 12, 6]);
    ctx.fill();
    ctx.stroke();

    // Warm wooden jacket buttons
    ctx.fillStyle = '#9C6B3F';
    for (let b = 0; b < 4; b++) {
      ctx.beginPath();
      ctx.arc(-16, -68 + b * 20, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Mother Salma's deep emerald-pine linen dress + oat-cream knitted vest with wooden toggles!
    ctx.fillStyle = '#2C6A58';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(-30, -90, 60, 94, 20);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#EFE5D0';
    ctx.beginPath();
    ctx.roundRect(-34, -90, 24, 96, [18, 4, 8, 10]);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(10, -90, 24, 96, [4, 18, 10, 8]);
    ctx.fill();
    ctx.stroke();

    // Wooden toggle clasps
    ctx.fillStyle = '#8F5B35';
    for (const ty of [-60, -34]) {
      ctx.beginPath();
      ctx.roundRect(-14, ty, 12, 5, 2.5);
      ctx.roundRect(4, ty, 12, 5, 2.5);
      ctx.fill();
    }
  }

  // Right comforting arm (slightly tucked/gesturing warmly while speaking)
  const rightGesture = Math.sin(timeSec * 4.2) * 5 * (pose.mouthOpen > 0.15 ? 1 : 0.2);
  drawRoundedLimb(ctx, 30, -82, 42, -48, 19, sleeveColor);
  drawRoundedLimb(ctx, 42, -48, 28 - pose.armReach * 10, -24 + rightGesture, 17, sleeveColor);
  ctx.fillStyle = '#D49F6B';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(28 - pose.armReach * 10, -24 + rightGesture, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // --- 3. HEAD RIG (Karim or Hijabi Salma) ---
  ctx.save();
  ctx.translate(0, -98);
  ctx.rotate(pose.headTiltRad);

  // Neck
  ctx.fillStyle = '#C48F5C';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-11, -12, 22, 20, 6);
  ctx.fill();
  ctx.stroke();

  const headY = -52;
  const headR = 42;

  if (rescuerType === 'mother') {
    // Dusty rose outer hijab drape (matching Salma's exact portrait palette #D4A5A5!)
    const hijabGrad = ctx.createRadialGradient(-8, headY - 12, 8, 0, headY + 4, 58);
    hijabGrad.addColorStop(0, '#DFB3B1');
    hijabGrad.addColorStop(0.75, '#CF9E9E');
    hijabGrad.addColorStop(1, '#BC898B');
    ctx.fillStyle = hijabGrad;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, headY + 2, headR + 12, headR + 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Draped hijab shawl around neck/chest
    ctx.beginPath();
    ctx.moveTo(-42, headY + 34);
    ctx.quadraticCurveTo(0, headY + 66, 42, headY + 34);
    ctx.quadraticCurveTo(32, headY + 54, 0, headY + 58);
    ctx.quadraticCurveTo(-32, headY + 54, -42, headY + 34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Ears for Father Karim
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#CF9A65';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(side * 40, headY + 4, 8.5, 11.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Face oval
  const faceGrad = ctx.createRadialGradient(-8, headY - 12, 6, 0, headY, headR);
  faceGrad.addColorStop(0, '#DFB17B');
  faceGrad.addColorStop(0.8, '#CE9B66');
  faceGrad.addColorStop(1, '#BF8955');
  ctx.fillStyle = faceGrad;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(0, headY + 2, headR - (rescuerType === 'mother' ? 5 : 0), headR * 0.94, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (rescuerType === 'father') {
    // Neat dark-brown hair (matching Karim portrait)
    ctx.fillStyle = '#472D21';
    ctx.strokeStyle = '#2E1A11';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, headY - 4, headR + 1, Math.PI * 0.98, Math.PI * 2.02);
    ctx.quadraticCurveTo(22, headY - 22, -10, headY - 26);
    ctx.quadraticCurveTo(-30, headY - 24, -headR - 1, headY - 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Warm groomed espresso-brown beard & mustache matching Karim's hair, framed cleanly around animated mouth!
    ctx.fillStyle = '#4B3124';
    ctx.strokeStyle = '#321E14';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, headY + 6, headR - 1, 0.14, Math.PI - 0.14);
    ctx.quadraticCurveTo(-24, headY + 26, -15, headY + 17);
    ctx.quadraticCurveTo(0, headY + 12, 15, headY + 17);
    ctx.quadraticCurveTo(24, headY + 26, headR - 2, headY + 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Dusty plum inner hijab under-cap curve across forehead
    ctx.fillStyle = '#7D5C75';
    ctx.beginPath();
    ctx.arc(0, headY + 1, headR - 4, Math.PI * 1.08, Math.PI * 1.92);
    ctx.quadraticCurveTo(0, headY - 22, -(headR - 5), headY - 6);
    ctx.closePath();
    ctx.fill();
  }

  // Warm rosy cheeks
  ctx.fillStyle = 'rgba(230, 120, 98, 0.36)';
  ctx.beginPath();
  ctx.ellipse(-22, headY + 12, 9, 5.5, 0, 0, Math.PI * 2);
  ctx.ellipse(22, headY + 12, 9, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Nose
  ctx.strokeStyle = '#A77244';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, headY + 8, 4.5, 0.2, Math.PI - 0.2);
  ctx.stroke();

  // Eyes looking warmly down at Layla + Real Lip-Sync Mouth!
  drawExpressiveEyesAndBrows(ctx, 17, headY, 9.5, pose, rescuerType === 'mother');

  // Father Karim's signature round vintage tortoiseshell eyeglasses!
  if (rescuerType === 'father') {
    ctx.save();
    ctx.strokeStyle = '#5C341D';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(-17, headY, 13.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(17, headY, 13.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-3.5, headY - 1);
    ctx.quadraticCurveTo(0, headY - 4, 3.5, headY - 1);
    ctx.stroke();
    ctx.restore();
  }

  drawLipSyncMouth(ctx, headY + 22, pose, 0.96);

  ctx.restore(); // end head

  // --- 4. UMBRELLA CANOPY ARCHING GENEROUSLY OVER BOTH LAYLA & RESCUER ---
  if (open > 0.02) {
    ctx.save();
    ctx.translate(poleTopX, poleTopY);
    ctx.rotate(pose.umbrellaTiltRad);

    const canopyGrad = ctx.createLinearGradient(0, -canopyR * 0.52, 0, 24);
    canopyGrad.addColorStop(0, '#F59E0B');
    canopyGrad.addColorStop(0.58, '#EA7B58');
    canopyGrad.addColorStop(1, '#C9563B');

    ctx.fillStyle = canopyGrad;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-canopyR, 20);
    ctx.quadraticCurveTo(-canopyR * 0.72, -canopyR * 0.56, 0, -canopyR * 0.54);
    ctx.quadraticCurveTo(canopyR * 0.72, -canopyR * 0.56, canopyR, 20);
    ctx.quadraticCurveTo(canopyR * 0.66, 4, canopyR * 0.34, 20);
    ctx.quadraticCurveTo(0, 4, -canopyR * 0.34, 20);
    ctx.quadraticCurveTo(-canopyR * 0.66, 4, -canopyR, 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Warm cream center panel
    ctx.fillStyle = 'rgba(255, 245, 224, 0.88)';
    ctx.beginPath();
    ctx.moveTo(-canopyR * 0.34, 20);
    ctx.quadraticCurveTo(-canopyR * 0.22, -canopyR * 0.44, 0, -canopyR * 0.54);
    ctx.quadraticCurveTo(canopyR * 0.22, -canopyR * 0.44, canopyR * 0.34, 20);
    ctx.quadraticCurveTo(0, 4, -canopyR * 0.34, 20);
    ctx.closePath();
    ctx.fill();

    // Wooden tip
    ctx.fillStyle = '#6B4226';
    ctx.beginPath();
    ctx.roundRect(-4, -canopyR * 0.62, 8, 15, 4);
    ctx.fill();

    // Raindrop splashes bouncing off the umbrella roof!
    for (let i = 0; i < 8; i++) {
      const cycle = (timeSec * 3.1 + i * 0.13) % 1;
      const rx = -canopyR * 0.75 + (i / 7) * canopyR * 1.5;
      const ry = -Math.cos((rx / canopyR) * (Math.PI * 0.46)) * canopyR * 0.48;
      const by = ry - Math.sin(cycle * Math.PI) * 14;
      ctx.fillStyle = `rgba(220, 242, 255, ${(1 - cycle) * 0.82})`;
      ctx.beginPath();
      ctx.arc(rx + cycle * 6, by, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore(); // end torso
  ctx.restore();

  // Return world-space umbrella canopy coordinates for rain shelter masking!
  return {
    umbrellaCanopyX: centerX + poleTopX * scale,
    umbrellaCanopyY: groundY + (hipY + poleTopY + bounceY) * scale,
    canopyRadius: canopyR * scale,
  };
}
