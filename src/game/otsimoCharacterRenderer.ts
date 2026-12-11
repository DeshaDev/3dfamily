import { ARABIC_CHARACTERS, type CharacterId } from '../lib/characterEngine';
import type { GameWorldState, WorldActor } from './platformerPhysics';
import { getSamiSpriteSet, type SamiSpriteSet } from './samiSpriteSheet';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawCapsuleLimb(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  thickness: number,
  color: string,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = thickness;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

function drawStarShape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerRadius: number,
  innerRadius: number,
  fillColor: string,
): void {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerRadius);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerRadius, cy + Math.sin(rot) * outerRadius);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerRadius, cy + Math.sin(rot) * innerRadius);
    rot += step;
  }
  ctx.closePath();
  ctx.fillStyle = fillColor;
  ctx.fill();
}

interface FaceOptions {
  headCenterY: number;
  eyeYOffset: number;
  eyeSpacing: number;
  eyeScale: number;
  mouthYOffset: number;
  eyelashes?: boolean;
  hasNose?: boolean;
  cheekYOffset?: number;
  browThickness?: number;
}

function drawOtsimoFaceFeatures(
  ctx: CanvasRenderingContext2D,
  actor: WorldActor,
  time: number,
  opts: FaceOptions,
): void {
  const gazeX = 1.6;
  const eyeY = opts.headCenterY + opts.eyeYOffset;
  const eyeLeftX = -opts.eyeSpacing + gazeX;
  const eyeRightX = opts.eyeSpacing + gazeX;
  const s = opts.eyeScale;

  // Warm Otsimo arched eyebrows
  ctx.strokeStyle = '#3E271E';
  ctx.lineWidth = opts.browThickness ?? 2.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(eyeLeftX - 4.2 * s, eyeY - 7.4 * s);
  ctx.quadraticCurveTo(eyeLeftX, eyeY - 9.4 * s, eyeLeftX + 3.6 * s, eyeY - 7.4 * s);
  ctx.moveTo(eyeRightX - 3.6 * s, eyeY - 7.4 * s);
  ctx.quadraticCurveTo(eyeRightX, eyeY - 9.4 * s, eyeRightX + 4.2 * s, eyeY - 7.4 * s);
  ctx.stroke();

  if (actor.isBlinking) {
    ctx.strokeStyle = '#2B1F1B';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(eyeLeftX - 3.5 * s, eyeY);
    ctx.quadraticCurveTo(eyeLeftX, eyeY + 2.2 * s, eyeLeftX + 3.5 * s, eyeY);
    ctx.moveTo(eyeRightX - 3.5 * s, eyeY);
    ctx.quadraticCurveTo(eyeRightX, eyeY + 2.2 * s, eyeRightX + 3.5 * s, eyeY);
    ctx.stroke();
  } else {
    for (const [idx, ex] of [eyeLeftX, eyeRightX].entries()) {
      // Soft white sclera
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 4.1 * s, 4.3 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle upper eyelid arc + gentle outer lash flick for female characters
      ctx.strokeStyle = '#2B1E1A';
      ctx.lineWidth = 1.45;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex, eyeY + 0.3 * s, 4.2 * s, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();

      if (opts.eyelashes) {
        const dir = idx === 0 ? -1 : 1;
        ctx.beginPath();
        ctx.moveTo(ex + dir * 3.7 * s, eyeY - 1.2 * s);
        ctx.lineTo(ex + dir * 5.2 * s, eyeY - 2.4 * s);
        ctx.stroke();
      }

      // Warm dark espresso iris
      ctx.fillStyle = '#261B18';
      ctx.beginPath();
      ctx.arc(ex + 0.45 * s, eyeY + 0.25 * s, 2.85 * s, 0, Math.PI * 2);
      ctx.fill();

      // Crisp catchlight
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex + 1.45 * s, eyeY - 1.0 * s, 1.05 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Cute soft Otsimo nose curve
  if (opts.hasNose !== false) {
    ctx.strokeStyle = '#C67E51';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(gazeX, eyeY + 4.4 * s, 2.1 * s, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  // Soft rosy oval cheeks
  const cheekY = eyeY + (opts.cheekYOffset ?? 5.6) * s;
  ctx.fillStyle = 'rgba(227, 118, 102, 0.42)';
  ctx.beginPath();
  ctx.ellipse(eyeLeftX - 3.0 * s, cheekY, 3.8 * s, 2.2 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(eyeRightX + 3.0 * s, cheekY, 3.8 * s, 2.2 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Animated Mouth (Live Lip-Sync when speaking!)
  const mouthX = gazeX;
  const mouthY = opts.headCenterY + opts.mouthYOffset;
  if (actor.isSpeaking) {
    const openAmt = 2.3 + Math.abs(Math.sin(time * 17)) * 3.8;
    ctx.fillStyle = '#7A2E2E';
    ctx.beginPath();
    ctx.ellipse(mouthX, mouthY, 4.6, openAmt, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E67C73';
    ctx.beginPath();
    ctx.ellipse(mouthX, mouthY + openAmt * 0.42, 2.8, openAmt * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (!actor.onGround) {
    ctx.fillStyle = '#7A2E2E';
    ctx.beginPath();
    ctx.arc(mouthX, mouthY - 0.8, 4.2, 0, Math.PI);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#8A4435';
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(mouthX, mouthY - 2.2, 4.6, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  }
}

function drawHand(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, skinColor: string): void {
  ctx.fillStyle = skinColor;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();
  // Little thumb bump for softer silhouette
  ctx.beginPath();
  ctx.arc(x + r * 0.65, y - r * 0.35, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
}

function drawFatherCharacter(
  ctx: CanvasRenderingContext2D,
  actor: WorldActor,
  time: number,
  stride: number,
  bounce: number,
  crouchOffset: number,
): void {
  const skin = '#E3A474';
  const skinShadow = '#CE8E60';
  const hairDark = '#432B21';
  const hairLight = '#5A3B2E';
  const beardColor = '#4B3124';
  const shirtSage = '#2F6872';
  const shirtSageDark = '#23525B';
  const shirtCream = '#F5ECD9';
  const pantsNavy = '#3D4859';
  const pantsShadow = '#303947';
  const shoeTan = '#9E5C34';
  const soleCream = '#EEDEC6';

  const legLen = 42;
  const hipY = -legLen + crouchOffset * 0.45;
  const torsoH = 44;
  const torsoW = 36;
  const bodyYShift = -bounce + crouchOffset * 0.45;
  const shoulderY = hipY - torsoH + 4 + bodyYShift;
  const headRx = 16.5;
  const headRy = 19.5;
  const headCenterY = shoulderY - headRy - 6;

  // Leg kinematics
  const leftLegAngle = !actor.onGround ? -0.32 : stride * 0.52;
  const rightLegAngle = !actor.onGround ? 0.35 : -stride * 0.52;
  const leftFootX = -6.5 + Math.sin(leftLegAngle) * legLen;
  const leftFootY = hipY + Math.cos(leftLegAngle) * legLen - (!actor.onGround ? 4 : 0);
  const rightFootX = 6.5 + Math.sin(rightLegAngle) * legLen;
  const rightFootY = hipY + Math.cos(rightLegAngle) * legLen - (!actor.onGround ? 4 : 0);

  // Arm kinematics
  const wavePhase = actor.waveTimer > 0 ? Math.sin(time * 15) * 0.42 : 0;
  const armLen = 30;
  const backArmAngle = !actor.onGround ? -2.1 : -stride * 0.55;
  const frontArmAngle =
    actor.waveTimer > 0
      ? -2.35 + wavePhase
      : !actor.onGround
        ? -1.95
        : stride * 0.55;

  // 1. Back Arm (sage overshirt sleeve)
  const backShX = -torsoW * 0.42;
  const backShY = shoulderY + 6;
  const backHandX = backShX + Math.sin(backArmAngle) * armLen;
  const backHandY = backShY + Math.cos(backArmAngle) * armLen;
  drawCapsuleLimb(ctx, backShX, backShY, backHandX, backHandY, 10.5, shirtSageDark);
  drawHand(ctx, backHandX, backHandY, 4.8, skinShadow);

  // 2. Tailored Slate-Navy Trousers & Warm Tan Shoes with Cream Soles
  drawCapsuleLimb(ctx, -6.5, hipY + bodyYShift + 2, leftFootX, Math.min(-4, leftFootY), 11.5, pantsShadow);
  drawCapsuleLimb(ctx, 6.5, hipY + bodyYShift + 2, rightFootX, Math.min(-4, rightFootY), 11.5, pantsNavy);
  // Waistband connector
  ctx.fillStyle = pantsNavy;
  drawRoundedRect(ctx, -14, hipY + bodyYShift - 3, 28, 11, 5);
  ctx.fill();

  for (const [fx, fy] of [
    [leftFootX, leftFootY],
    [rightFootX, rightFootY],
  ]) {
    const sy = Math.min(-7.5, fy - 4.5);
    ctx.fillStyle = shoeTan;
    drawRoundedRect(ctx, fx - 6.5, sy, 17, 7.5, 4);
    ctx.fill();
    ctx.fillStyle = soleCream;
    drawRoundedRect(ctx, fx - 6.5, sy + 5.2, 17, 2.8, 1.4);
    ctx.fill();
  }

  // 3. Cream Inner T-Shirt + Open Sage-Green Collared Overshirt with Buttons
  ctx.fillStyle = shirtCream;
  drawRoundedRect(ctx, -torsoW * 0.44, shoulderY, torsoW * 0.88, torsoH + 3, 10);
  ctx.fill();

  // Left & Right Open Overshirt Panels (softly sloped shoulders)
  ctx.fillStyle = shirtSage;
  ctx.beginPath();
  ctx.moveTo(-torsoW * 0.2, shoulderY);
  ctx.lineTo(-torsoW * 0.5, shoulderY + 3);
  ctx.quadraticCurveTo(-torsoW * 0.56, shoulderY + 12, -torsoW * 0.52, shoulderY + torsoH + 4);
  ctx.quadraticCurveTo(-torsoW * 0.35, shoulderY + torsoH + 7, -torsoW * 0.16, shoulderY + torsoH + 4);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(torsoW * 0.2, shoulderY);
  ctx.lineTo(torsoW * 0.5, shoulderY + 3);
  ctx.quadraticCurveTo(torsoW * 0.56, shoulderY + 12, torsoW * 0.52, shoulderY + torsoH + 4);
  ctx.quadraticCurveTo(torsoW * 0.35, shoulderY + torsoH + 7, torsoW * 0.16, shoulderY + torsoH + 4);
  ctx.closePath();
  ctx.fill();

  // Folded Collar Lapels
  ctx.fillStyle = shirtSageDark;
  ctx.beginPath();
  ctx.moveTo(-11, shoulderY - 1);
  ctx.lineTo(-17, shoulderY + 8);
  ctx.lineTo(-7, shoulderY + 6);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(11, shoulderY - 1);
  ctx.lineTo(17, shoulderY + 8);
  ctx.lineTo(7, shoulderY + 6);
  ctx.closePath();
  ctx.fill();

  // 4 Subtle Sage Overshirt Buttons on Left Placket
  ctx.fillStyle = shirtSageDark;
  for (let b = 0; b < 4; b++) {
    ctx.beginPath();
    ctx.arc(-torsoW * 0.26, shoulderY + 12 + b * 8.2, 1.55, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Neck with warm chin shadow
  ctx.fillStyle = skin;
  drawRoundedRect(ctx, -6, shoulderY - 8, 12, 11, 5);
  ctx.fill();
  ctx.fillStyle = skinShadow;
  ctx.beginPath();
  ctx.ellipse(0, shoulderY - 4, 6, 3.2, 0, 0, Math.PI);
  ctx.fill();

  // 5. Ears (neatly aligned mid-face)
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(-headRx + 0.5, headCenterY + 1.5, 4.0, 5.2, 0, 0, Math.PI * 2);
  ctx.ellipse(headRx - 0.5, headCenterY + 1.5, 4.0, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = skinShadow;
  ctx.beginPath();
  ctx.arc(-headRx + 0.5, headCenterY + 1.8, 2.0, 0, Math.PI * 2);
  ctx.arc(headRx - 0.5, headCenterY + 1.8, 2.0, 0, Math.PI * 2);
  ctx.fill();

  // 6. Soft Oval Adult Head
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(0, headCenterY, headRx, headRy, 0, 0, Math.PI * 2);
  ctx.fill();

  // 7. Neat Warm-Brown Trimmed Beard & Sleek Mustache — clipped cleanly to lower jawline
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, headCenterY, headRx + 0.4, headRy + 0.5, 0, 0, Math.PI * 2);
  ctx.clip();

  // Sleek short jawline beard hugging only the lower cheeks & chin (never heavy or boxy)
  ctx.fillStyle = beardColor;
  ctx.beginPath();
  ctx.moveTo(-headRx - 1, headCenterY + 2.5);
  ctx.quadraticCurveTo(-headRx + 2.5, headCenterY + 11.5, -10, headCenterY + 14.2);
  ctx.quadraticCurveTo(1.5, headCenterY + 16.5, 11.5, headCenterY + 13.8);
  ctx.quadraticCurveTo(headRx - 1.5, headCenterY + 11, headRx + 1, headCenterY + 2.5);
  ctx.lineTo(headRx + 2, headCenterY + headRy + 4);
  ctx.lineTo(-headRx - 2, headCenterY + headRy + 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Clean gentle curved mustache sitting neatly above his warm smile
  ctx.strokeStyle = beardColor;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4.8, headCenterY + 8.0);
  ctx.quadraticCurveTo(1.6, headCenterY + 5.8, 7.8, headCenterY + 8.0);
  ctx.stroke();

  // 8. Natural Soft Side-Parted Hair (warm espresso, sculpted wave, zero helmet bar!)
  ctx.fillStyle = hairDark;
  ctx.beginPath();
  ctx.moveTo(-headRx - 0.5, headCenterY + 2.5);
  ctx.quadraticCurveTo(-headRx - 2.5, headCenterY - 12, -12, headCenterY - headRy - 1);
  ctx.quadraticCurveTo(-3, headCenterY - headRy - 6.5, 9, headCenterY - headRy - 2.5);
  ctx.quadraticCurveTo(headRx + 2.5, headCenterY - 13, headRx + 0.5, headCenterY + 2.5);
  // Natural tapered forehead hairline
  ctx.lineTo(headRx - 2.2, headCenterY - 3.5);
  ctx.quadraticCurveTo(headRx - 3.5, headCenterY - 13.5, 8, headCenterY - 13.5);
  ctx.quadraticCurveTo(0, headCenterY - 11.5, -8, headCenterY - 14.0);
  ctx.quadraticCurveTo(-headRx + 3.5, headCenterY - 12.5, -headRx + 2.2, headCenterY - 3.5);
  ctx.closePath();
  ctx.fill();

  // Subtle warm top highlight wave on hair
  ctx.fillStyle = hairLight;
  ctx.beginPath();
  ctx.ellipse(-1, headCenterY - headRy + 1.5, 9.5, 2.6, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // 9. Expressive Face Features + Signature Round Vintage Eyeglasses
  drawOtsimoFaceFeatures(ctx, actor, time, {
    headCenterY,
    eyeYOffset: -2.0,
    eyeSpacing: 6.2,
    eyeScale: 0.94,
    mouthYOffset: 11.2,
    cheekYOffset: 5.0,
    browThickness: 2.3,
  });

  ctx.save();
  ctx.strokeStyle = '#5C341D';
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.arc(-4.6, headCenterY - 2.0, 5.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(7.8, headCenterY - 2.0, 5.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0.6, headCenterY - 2.4);
  ctx.lineTo(2.6, headCenterY - 2.4);
  ctx.stroke();
  ctx.restore();

  // 10. Front Arm (swings smoothly or waves warmly!)
  const frontShX = torsoW * 0.42;
  const frontShY = shoulderY + 6;
  const frontHandX = frontShX + Math.sin(frontArmAngle) * armLen;
  const frontHandY = frontShY + Math.cos(frontArmAngle) * armLen;
  drawCapsuleLimb(ctx, frontShX, frontShY, frontHandX, frontHandY, 10.5, shirtSage);
  drawHand(ctx, frontHandX, frontHandY, 4.9, skin);
}

function drawMotherCharacter(
  ctx: CanvasRenderingContext2D,
  actor: WorldActor,
  time: number,
  stride: number,
  bounce: number,
  crouchOffset: number,
): void {
  const skin = '#E4A678';
  const skinShadow = '#CE8F62';
  const hijabMain = '#C78A82';
  const hijabMid = '#B27670';
  const hijabDeep = '#7D5C75';
  const dressSage = '#2C6A58';
  const dressPleat = '#215446';
  const dressWaist = '#1E4C3F';
  const cardiganCream = '#EFE5D0';
  const cardiganEdge = '#DDD0B6';
  const flatBeige = '#BC844B';
  const flatSole = '#8C5C2E';

  const legLen = 38;
  const hipY = -legLen + crouchOffset * 0.45;
  const torsoH = 42;
  const torsoW = 32;
  const bodyYShift = -bounce + crouchOffset * 0.45;
  const shoulderY = hipY - torsoH + 4 + bodyYShift;
  const headRx = 14.5;
  const headRy = 16.8;
  const headCenterY = shoulderY - headRy - 6;

  // Shoe tips stepping gently beneath full-length maxi skirt (zero bare legs/ankles visible)
  const leftLegAngle = !actor.onGround ? -0.22 : stride * 0.36;
  const rightLegAngle = !actor.onGround ? 0.24 : -stride * 0.36;
  const leftFootX = -5.0 + Math.sin(leftLegAngle) * 14;
  const leftFootY = -1 - (!actor.onGround ? 2 : 0);
  const rightFootX = 5.0 + Math.sin(rightLegAngle) * 14;
  const rightFootY = -1 - (!actor.onGround ? 2 : 0);

  // Arm kinematics
  const wavePhase = actor.waveTimer > 0 ? Math.sin(time * 15) * 0.42 : 0;
  const armLen = 27;
  const backArmAngle = !actor.onGround ? -2.0 : -stride * 0.48;
  const frontArmAngle =
    actor.waveTimer > 0
      ? -2.3 + wavePhase
      : !actor.onGround
        ? -1.85
        : stride * 0.48;

  // 1. Back Emerald Dress Sleeve
  const backShX = -torsoW * 0.42;
  const backShY = shoulderY + 6;
  const backHandX = backShX + Math.sin(backArmAngle) * armLen;
  const backHandY = backShY + Math.cos(backArmAngle) * armLen;
  drawCapsuleLimb(ctx, backShX, backShY, backHandX, backHandY, 9.5, dressPleat);
  drawHand(ctx, backHandX, backHandY, 4.4, skinShadow);

  // 2. Beige Ballet Flat Shoe Tips (tucked cleanly under the full-length maxi hem)
  for (const [fx, fy] of [
    [leftFootX, leftFootY],
    [rightFootX, rightFootY],
  ]) {
    const sy = Math.min(-5.5, fy - 4.0);
    ctx.fillStyle = flatBeige;
    drawRoundedRect(ctx, fx - 5.5, sy, 14.5, 5.5, 3);
    ctx.fill();
    ctx.fillStyle = flatSole;
    drawRoundedRect(ctx, fx - 5.5, sy + 4.0, 14.5, 1.8, 0.9);
    ctx.fill();
  }

  // 3. Full-Length Modest Flared Pleated Sage-Teal Maxi Skirt (completely covers legs & ankles!)
  const dressBottom = -2.2 + Math.abs(stride) * 0.8;
  const sway = stride * 3.8;
  ctx.fillStyle = dressSage;
  ctx.beginPath();
  ctx.moveTo(-torsoW * 0.44, shoulderY + 2);
  ctx.lineTo(torsoW * 0.44, shoulderY + 2);
  ctx.quadraticCurveTo(torsoW * 0.58, hipY + bodyYShift + 8, torsoW * 0.78 + sway, dressBottom);
  // Soft gentle pleated hem curve skimming right down to the shoes
  ctx.quadraticCurveTo(torsoW * 0.38 + sway * 0.7, dressBottom + 2.5, sway * 0.4, dressBottom);
  ctx.quadraticCurveTo(-torsoW * 0.38 + sway * 0.7, dressBottom + 2.5, -torsoW * 0.78 + sway, dressBottom);
  ctx.quadraticCurveTo(-torsoW * 0.58, hipY + bodyYShift + 8, -torsoW * 0.44, shoulderY + 2);
  ctx.closePath();
  ctx.fill();

  // Subtle waist band & soft vertical pleats running full length of skirt
  ctx.fillStyle = dressWaist;
  drawRoundedRect(ctx, -torsoW * 0.38, hipY + bodyYShift - 11, torsoW * 0.76, 5.5, 2.5);
  ctx.fill();

  ctx.strokeStyle = dressPleat;
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, hipY + bodyYShift - 4);
  ctx.lineTo(-11 + sway * 0.8, dressBottom - 1);
  ctx.moveTo(1, hipY + bodyYShift - 4);
  ctx.lineTo(2 + sway * 0.8, dressBottom);
  ctx.moveTo(8, hipY + bodyYShift - 4);
  ctx.lineTo(13 + sway * 0.8, dressBottom - 1);
  ctx.stroke();

  // 4. Long Flowing Cream Open Cardigan (gently flared, tailored lapels)
  const cardBottom = -16 + Math.abs(stride) * 1.0;
  ctx.fillStyle = cardiganCream;
  // Left cardigan panel
  ctx.beginPath();
  ctx.moveTo(-torsoW * 0.22, shoulderY + 1);
  ctx.lineTo(-torsoW * 0.48, shoulderY + 3);
  ctx.quadraticCurveTo(-torsoW * 0.62, hipY + bodyYShift, -torsoW * 0.7 + sway * 0.5, cardBottom);
  ctx.lineTo(-torsoW * 0.22 + sway * 0.4, cardBottom);
  ctx.quadraticCurveTo(-torsoW * 0.2, hipY + bodyYShift, -torsoW * 0.22, shoulderY + 1);
  ctx.closePath();
  ctx.fill();

  // Right cardigan panel
  ctx.beginPath();
  ctx.moveTo(torsoW * 0.22, shoulderY + 1);
  ctx.lineTo(torsoW * 0.48, shoulderY + 3);
  ctx.quadraticCurveTo(torsoW * 0.62, hipY + bodyYShift, torsoW * 0.7 + sway * 0.5, cardBottom);
  ctx.lineTo(torsoW * 0.22 + sway * 0.4, cardBottom);
  ctx.quadraticCurveTo(torsoW * 0.2, hipY + bodyYShift, torsoW * 0.22, shoulderY + 1);
  ctx.closePath();
  ctx.fill();

  // Soft cardigan inner lapel shadow
  ctx.strokeStyle = cardiganEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-torsoW * 0.22, shoulderY + 4);
  ctx.lineTo(-torsoW * 0.22 + sway * 0.4, cardBottom);
  ctx.moveTo(torsoW * 0.22, shoulderY + 4);
  ctx.lineTo(torsoW * 0.22 + sway * 0.4, cardBottom);
  ctx.stroke();

  // 5. Graceful Multi-Layered Dusty-Rose Hijab (Back & Crown Silhouette)
  ctx.fillStyle = hijabMain;
  ctx.beginPath();
  ctx.moveTo(0, headCenterY - headRy - 7.5);
  ctx.bezierCurveTo(
    headRx + 11,
    headCenterY - headRy - 6,
    headRx + 11.5,
    headCenterY + headRy - 2,
    headRx + 4,
    shoulderY + 4,
  );
  ctx.quadraticCurveTo(0, shoulderY + 16, -headRx - 4, shoulderY + 4);
  ctx.bezierCurveTo(
    -headRx - 11.5,
    headCenterY + headRy - 2,
    -headRx - 11,
    headCenterY - headRy - 6,
    0,
    headCenterY - headRy - 7.5,
  );
  ctx.closePath();
  ctx.fill();

  // Soft shaded inner hijab wrap framing both cheeks
  ctx.fillStyle = hijabMid;
  ctx.beginPath();
  ctx.ellipse(0, headCenterY + 0.5, headRx + 2.4, headRy + 2.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // 6. Gentle Oval Face
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(0, headCenterY + 1.2, headRx - 0.3, headRy - 0.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft curved inner under-cap (بونيه) along top of forehead
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, headCenterY + 1.2, headRx, headRy, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = hijabDeep;
  ctx.beginPath();
  ctx.ellipse(0, headCenterY - headRy + 2.5, headRx + 2, 7.2, 0, 0, Math.PI * 2);
  ctx.fill();
  // Outer hijab curved forehead frame over under-cap
  ctx.fillStyle = hijabMain;
  ctx.beginPath();
  ctx.moveTo(-headRx - 2, headCenterY - 4);
  ctx.quadraticCurveTo(-headRx + 1, headCenterY - headRy - 2, 0, headCenterY - headRy + 0.8);
  ctx.quadraticCurveTo(headRx - 1, headCenterY - headRy - 2, headRx + 2, headCenterY - 4);
  ctx.lineTo(headRx + 3, headCenterY - headRy - 8);
  ctx.lineTo(-headRx - 3, headCenterY - headRy - 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 7. Draped Hijab Shawl Folds over Neck & Upper Chest (matching portrait!)
  ctx.fillStyle = hijabMain;
  ctx.beginPath();
  ctx.moveTo(-headRx - 3, headCenterY + headRy - 3);
  ctx.quadraticCurveTo(-headRx - 6, shoulderY + 5, -18, shoulderY + 8);
  ctx.quadraticCurveTo(0, shoulderY + 19, 18, shoulderY + 8);
  ctx.quadraticCurveTo(headRx + 6, shoulderY + 5, headRx + 3, headCenterY + headRy - 3);
  ctx.quadraticCurveTo(0, headCenterY + headRy + 5, -headRx - 3, headCenterY + headRy - 3);
  ctx.closePath();
  ctx.fill();

  // Delicate curved fabric drape fold lines across neck & chest
  ctx.strokeStyle = hijabDeep;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, headCenterY + headRy + 1.5);
  ctx.quadraticCurveTo(0, shoulderY + 9, 15, headCenterY + headRy + 0.5);
  ctx.moveTo(-12, shoulderY + 6.5);
  ctx.quadraticCurveTo(1, shoulderY + 14.5, 13, shoulderY + 6);
  ctx.stroke();

  // 8. Expressive Warm Female Otsimo Face Features (subtle lashes + gentle smile)
  drawOtsimoFaceFeatures(ctx, actor, time, {
    headCenterY: headCenterY + 1.2,
    eyeYOffset: -1.4,
    eyeSpacing: 5.7,
    eyeScale: 0.9,
    mouthYOffset: 8.6,
    eyelashes: true,
    cheekYOffset: 4.9,
    browThickness: 1.9,
  });

  // 9. Front Emerald Dress Sleeve + Soft Hand
  const frontShX = torsoW * 0.42;
  const frontShY = shoulderY + 6;
  const frontHandX = frontShX + Math.sin(frontArmAngle) * armLen;
  const frontHandY = frontShY + Math.cos(frontArmAngle) * armLen;
  drawCapsuleLimb(ctx, frontShX, frontShY, frontHandX, frontHandY, 9.5, dressSage);
  drawHand(ctx, frontHandX, frontHandY, 4.5, skin);
}

function drawChildCharacter(
  ctx: CanvasRenderingContext2D,
  actor: WorldActor,
  time: number,
  stride: number,
  bounce: number,
  crouchOffset: number,
): void {
  const isGirl = actor.id === 'girl';
  const skin = '#DF9E72';
  const skinShadow = '#CE8A5F';
  const hairDark = '#492E22';

  const legLen = 23;
  const hipY = -legLen + crouchOffset * 0.45;
  const torsoH = 29;
  const torsoW = 30;
  const bodyYShift = -bounce + crouchOffset * 0.45;
  const shoulderY = hipY - torsoH + 5 + bodyYShift;
  const headR = 20;
  const headCenterY = shoulderY - headR - 3;

  const leftLegAngle = !actor.onGround ? -0.35 : stride * 0.58;
  const rightLegAngle = !actor.onGround ? 0.38 : -stride * 0.58;
  const leftFootX = -6 + Math.sin(leftLegAngle) * legLen;
  const leftFootY = hipY + Math.cos(leftLegAngle) * legLen - (!actor.onGround ? 4 : 0);
  const rightFootX = 6 + Math.sin(rightLegAngle) * legLen;
  const rightFootY = hipY + Math.cos(rightLegAngle) * legLen - (!actor.onGround ? 4 : 0);

  const wavePhase = actor.waveTimer > 0 ? Math.sin(time * 16) * 0.45 : 0;
  const armLen = 20;
  const backArmAngle = !actor.onGround ? -2.2 : -stride * 0.65;
  const frontArmAngle =
    actor.waveTimer > 0
      ? -2.35 + wavePhase
      : !actor.onGround
        ? -2.0
        : stride * 0.65;

  const armColor = isGirl ? '#F6EFE0' : '#F6F0E2';
  // Match bespoke gouache portraits: Adam wears deep indigo cargo pants & burgundy high-tops; Layla wears plum leggings & mustard boots
  const pantsBackColor = isGirl ? '#5C2946' : '#2C425C';
  const pantsFrontColor = isGirl ? '#6E3254' : '#344E6B';
  const shoeColor = isGirl ? '#C98F3A' : '#7C3238';

  // Back arm
  const backHandX = -torsoW * 0.42 + Math.sin(backArmAngle) * armLen;
  const backHandY = shoulderY + 4 + Math.cos(backArmAngle) * armLen;
  drawCapsuleLimb(ctx, -torsoW * 0.38, shoulderY + 4, backHandX, backHandY, 9, armColor);
  drawHand(ctx, backHandX, backHandY, 4.5, skinShadow);

  // Clearly visible Legs / Leggings + Shoes with crisp soles
  drawCapsuleLimb(ctx, -6, hipY + bodyYShift, leftFootX, Math.min(-4, leftFootY), isGirl ? 9.5 : 10.5, pantsBackColor);
  drawCapsuleLimb(ctx, 6, hipY + bodyYShift, rightFootX, Math.min(-4, rightFootY), isGirl ? 9.5 : 10.5, pantsFrontColor);
  // Subtle pants waistband connector
  ctx.fillStyle = pantsFrontColor;
  drawRoundedRect(ctx, -11, hipY + bodyYShift - 3, 22, 9, 4);
  ctx.fill();

  for (const [fx, fy] of [
    [leftFootX, leftFootY],
    [rightFootX, rightFootY],
  ]) {
    const sy = Math.min(-7, fy - 4);
    ctx.fillStyle = shoeColor;
    drawRoundedRect(ctx, fx - 6, sy, 16, 7.5, 4);
    ctx.fill();
    ctx.fillStyle = '#F6F0E2';
    drawRoundedRect(ctx, fx - 6, sy + 5.2, 16, 2.3, 1.2);
    ctx.fill();
  }

  // Torso outfit (Adam: mustard-saffron cable-knit vest + explorer satchel strap; Layla: pomegranate embroidered pinafore)
  if (!isGirl) {
    ctx.fillStyle = '#D49A3A';
    drawRoundedRect(ctx, -torsoW * 0.5, shoulderY, torsoW, torsoH + 4, 11);
    ctx.fill();
    // Cream shirt collar V-neck peek
    ctx.fillStyle = '#F6F0E2';
    ctx.beginPath();
    ctx.moveTo(-7, shoulderY);
    ctx.lineTo(0, shoulderY + 9);
    ctx.lineTo(7, shoulderY);
    ctx.closePath();
    ctx.fill();
    // Explorer satchel diagonal strap
    ctx.strokeStyle = '#7A5132';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-torsoW * 0.36, shoulderY + 2);
    ctx.lineTo(torsoW * 0.42, shoulderY + torsoH + 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#C05447';
    ctx.beginPath();
    ctx.moveTo(-torsoW * 0.44, shoulderY);
    ctx.lineTo(torsoW * 0.44, shoulderY);
    ctx.lineTo(torsoW * 0.62, hipY + bodyYShift + 8);
    ctx.lineTo(-torsoW * 0.62, hipY + bodyYShift + 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#F3C77C';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-torsoW * 0.55, hipY + bodyYShift + 3);
    ctx.lineTo(torsoW * 0.55, hipY + bodyYShift + 3);
    ctx.stroke();
  }

  // Neck
  ctx.fillStyle = skinShadow;
  drawRoundedRect(ctx, -5, shoulderY - 6, 10, 9, 4);
  ctx.fill();

  // Girl braided loops + signature turquoise ribbons!
  if (isGirl) {
    ctx.fillStyle = hairDark;
    ctx.beginPath();
    ctx.arc(-headR - 5, headCenterY + 5, 11, 0, Math.PI * 2);
    ctx.arc(headR + 5, headCenterY + 5, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4B9B8E';
    ctx.beginPath();
    ctx.arc(-headR + 1, headCenterY + 3, 5, 0, Math.PI * 2);
    ctx.arc(headR - 1, headCenterY + 3, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ears
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(-headR + 1, headCenterY + 2, 4.8, 0, Math.PI * 2);
  ctx.arc(headR - 1, headCenterY + 2, 4.8, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, headCenterY, headR, 0, Math.PI * 2);
  ctx.fill();

  // Hair
  if (!isGirl) {
    ctx.fillStyle = hairDark;
    const puffs = [
      [-13, -14, 9],
      [-4, -19, 10],
      [6, -18, 10],
      [14, -13, 9],
      [-16, -6, 6],
      [16, -6, 6],
    ];
    for (const [px, py, pr] of puffs) {
      ctx.beginPath();
      ctx.arc(px, headCenterY + py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = hairDark;
    ctx.beginPath();
    ctx.arc(0, headCenterY - 2, headR + 1, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-8, headCenterY - 12, 11, 7, -0.35, 0, Math.PI * 2);
    ctx.ellipse(9, headCenterY - 12, 11, 7, 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  drawOtsimoFaceFeatures(ctx, actor, time, {
    headCenterY,
    eyeYOffset: 0.8,
    eyeSpacing: 6.4,
    eyeScale: 0.98,
    mouthYOffset: 10.2,
    eyelashes: isGirl,
    cheekYOffset: 5.8,
  });

  // Front arm
  const frontHandX = torsoW * 0.38 + Math.sin(frontArmAngle) * armLen;
  const frontHandY = shoulderY + 4 + Math.cos(frontArmAngle) * armLen;
  drawCapsuleLimb(ctx, torsoW * 0.34, shoulderY + 4, frontHandX, frontHandY, 9, armColor);
  drawHand(ctx, frontHandX, frontHandY, 4.6, skin);
}

function drawPlaidClippedArea(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  // Base rich crimson red
  ctx.fillStyle = '#C82333';
  ctx.fillRect(x, y, w, h);

  // Broad navy-blue tartan bands (vertical & horizontal)
  ctx.fillStyle = 'rgba(22, 36, 62, 0.85)';
  for (let vx = x + 3; vx < x + w; vx += 10) {
    ctx.fillRect(vx, y, 3.2, h);
  }
  for (let hy = y + 4; hy < y + h; hy += 10) {
    ctx.fillRect(x, hy, w, 3.0);
  }

  // Crisp white tartan over-lines
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  for (let vx = x + 4.3; vx < x + w; vx += 10) {
    ctx.fillRect(vx, y, 1.0, h);
  }
  for (let hy = y + 5.1; hy < y + h; hy += 10) {
    ctx.fillRect(x, hy, w, 0.9);
  }

  // Subtle golden-yellow accent threads
  ctx.fillStyle = 'rgba(236, 200, 92, 0.8)';
  for (let vx = x + 9; vx < x + w; vx += 10) {
    ctx.fillRect(vx, y, 0.75, h);
  }
  for (let hy = y + 9.5; hy < y + h; hy += 10) {
    ctx.fillRect(x, hy, w, 0.75);
  }
}

function drawSamiCharacter(
  ctx: CanvasRenderingContext2D,
  actor: WorldActor,
  time: number,
  stride: number,
  bounce: number,
  crouchOffset: number,
): void {
  const skin = '#DCA77C';
  const skinShadow = '#C58D62';
  const hairDark = '#241C1A';
  const hairHighlight = '#3D312D';
  const jeansMain = '#1E2D45';
  const jeansBack = '#162235';
  const jeansCuff = '#3B4F6B';
  const sneakerRed = '#C82333';
  const sneakerWhite = '#FFFFFF';
  const outline = '#1F1816';

  const legLen = 30;
  const hipY = -legLen + crouchOffset * 0.45;
  const torsoH = 34;
  const torsoW = 31;
  const bodyYShift = -bounce + crouchOffset * 0.45;
  const shoulderY = hipY - torsoH + 5 + bodyYShift;
  const headRx = 16.5;
  const headRy = 18.8;
  const headCenterY = shoulderY - headRy - 4;

  const leftLegAngle = !actor.onGround ? -0.34 : stride * 0.56;
  const rightLegAngle = !actor.onGround ? 0.36 : -stride * 0.56;
  const leftFootX = -6 + Math.sin(leftLegAngle) * legLen;
  const leftFootY = hipY + Math.cos(leftLegAngle) * legLen - (!actor.onGround ? 4 : 0);
  const rightFootX = 6 + Math.sin(rightLegAngle) * legLen;
  const rightFootY = hipY + Math.cos(rightLegAngle) * legLen - (!actor.onGround ? 4 : 0);

  const wavePhase = actor.waveTimer > 0 ? Math.sin(time * 16) * 0.44 : 0;
  const armLen = 24;
  const backArmAngle = !actor.onGround ? -2.15 : -stride * 0.62;
  const frontArmAngle =
    actor.waveTimer > 0
      ? -2.35 + wavePhase
      : !actor.onGround
        ? -1.95
        : stride * 0.62;

  // 1. Back Arm (rolled-up plaid upper sleeve + forearm skin)
  const backShX = -torsoW * 0.4;
  const backShY = shoulderY + 5;
  const backElbowX = backShX + Math.sin(backArmAngle) * (armLen * 0.56);
  const backElbowY = backShY + Math.cos(backArmAngle) * (armLen * 0.56);
  const backHandX = backShX + Math.sin(backArmAngle) * armLen;
  const backHandY = backShY + Math.cos(backArmAngle) * armLen;
  drawCapsuleLimb(ctx, backElbowX, backElbowY, backHandX, backHandY, 7.6, skinShadow);
  drawCapsuleLimb(ctx, backShX, backShY, backElbowX, backElbowY, 9.2, '#991B28');
  drawHand(ctx, backHandX, backHandY, 4.4, skinShadow);

  // 2. Dark Navy Slim Jeans with Rolled Cuffs + Red-and-White Sporty Game Sneakers
  drawCapsuleLimb(ctx, -6, hipY + bodyYShift + 1, leftFootX, Math.min(-5, leftFootY), 10.5, jeansBack);
  drawCapsuleLimb(ctx, 6, hipY + bodyYShift + 1, rightFootX, Math.min(-5, rightFootY), 10.5, jeansMain);
  ctx.fillStyle = jeansMain;
  drawRoundedRect(ctx, -12, hipY + bodyYShift - 3, 24, 9.5, 4);
  ctx.fill();

  for (const [fx, fy] of [
    [leftFootX, leftFootY],
    [rightFootX, rightFootY],
  ]) {
    const sy = Math.min(-7.5, fy - 4.2);
    // Rolled denim cuff right above shoe
    ctx.fillStyle = jeansCuff;
    drawRoundedRect(ctx, fx - 5.5, sy - 3.6, 11, 4.2, 1.8);
    ctx.fill();
    // Red canvas low-top sneaker
    ctx.fillStyle = sneakerRed;
    drawRoundedRect(ctx, fx - 6.2, sy, 16.5, 7.5, 3.8);
    ctx.fill();
    // Crisp white sneaker toe cap & sole
    ctx.fillStyle = sneakerWhite;
    ctx.beginPath();
    ctx.arc(fx + 7.4, sy + 4.0, 3.4, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.fill();
    drawRoundedRect(ctx, fx - 6.2, sy + 5.2, 16.8, 2.5, 1.2);
    ctx.fill();
    // Sneaker outline
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.1;
    drawRoundedRect(ctx, fx - 6.2, sy, 16.8, 7.7, 3.8);
    ctx.stroke();
  }

  // 3. Signature Red-Navy-White-Yellow Tartan Plaid Collared Button-Up Shirt
  ctx.save();
  drawRoundedRect(ctx, -torsoW * 0.5, shoulderY, torsoW, torsoH + 4, 8);
  ctx.clip();
  drawPlaidClippedArea(ctx, -torsoW * 0.5 - 1, shoulderY - 1, torsoW + 2, torsoH + 6);
  ctx.restore();

  // Shirt outline
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.4;
  drawRoundedRect(ctx, -torsoW * 0.5, shoulderY, torsoW, torsoH + 4, 8);
  ctx.stroke();

  // Crisp Folded Plaid Shirt Collar
  ctx.fillStyle = '#B21E2D';
  ctx.beginPath();
  ctx.moveTo(-9.5, shoulderY - 1);
  ctx.lineTo(-4.5, shoulderY + 7);
  ctx.lineTo(0, shoulderY + 2);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(9.5, shoulderY - 1);
  ctx.lineTo(4.5, shoulderY + 7);
  ctx.lineTo(0, shoulderY + 2);
  ctx.closePath();
  ctx.fill();

  // Center Shirt Placket + 3 Crisp White Buttons
  ctx.fillStyle = 'rgba(22, 36, 62, 0.45)';
  ctx.fillRect(-1.5, shoulderY + 3, 3.0, torsoH + 1);
  ctx.fillStyle = '#FFFFFF';
  for (let b = 0; b < 3; b++) {
    ctx.beginPath();
    ctx.arc(0.2, shoulderY + 10 + b * 9.5, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Neck
  ctx.fillStyle = skin;
  drawRoundedRect(ctx, -5, shoulderY - 7, 10, 10, 4);
  ctx.fill();
  ctx.fillStyle = skinShadow;
  ctx.beginPath();
  ctx.ellipse(0, shoulderY - 3.5, 5, 2.6, 0, 0, Math.PI);
  ctx.fill();

  // 5. Natural Ears
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(-headRx + 0.5, headCenterY + 1.5, 4.1, 5.2, 0, 0, Math.PI * 2);
  ctx.ellipse(headRx - 0.5, headCenterY + 1.5, 4.1, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = skinShadow;
  ctx.beginPath();
  ctx.arc(-headRx + 0.5, headCenterY + 1.8, 1.9, 0, Math.PI * 2);
  ctx.arc(headRx - 0.5, headCenterY + 1.8, 1.9, 0, Math.PI * 2);
  ctx.fill();

  // 6. Sami's Oval Tapered Face
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(0, headCenterY, headRx, headRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // 7. Sami's Signature Thick Tousled Dark Wavy Hair (full swept top + neat tapered sides)
  ctx.fillStyle = hairDark;
  ctx.beginPath();
  ctx.moveTo(-headRx - 0.5, headCenterY + 1);
  ctx.quadraticCurveTo(-headRx - 3.5, headCenterY - 12, -13, headCenterY - headRy - 2);
  ctx.quadraticCurveTo(-8, headCenterY - headRy - 9, 1, headCenterY - headRy - 7.5);
  ctx.quadraticCurveTo(10, headCenterY - headRy - 9.5, 14.5, headCenterY - headRy - 1);
  ctx.quadraticCurveTo(headRx + 3.2, headCenterY - 11, headRx + 0.4, headCenterY + 1);
  // Swept natural wavy hairline over forehead
  ctx.lineTo(headRx - 2.6, headCenterY - 4.5);
  ctx.quadraticCurveTo(9, headCenterY - 13.5, 1, headCenterY - 11.2);
  ctx.quadraticCurveTo(-7, headCenterY - 14.2, -headRx + 2.6, headCenterY - 4.5);
  ctx.closePath();
  ctx.fill();

  // Expressive tousled curl waves on crown
  ctx.fillStyle = hairDark;
  const crownWaves: [number, number, number, number, number][] = [
    [-9, -18.5, 7.5, 4.6, -0.25],
    [0.5, -20.2, 8.2, 5.0, 0.12],
    [9.5, -17.8, 7.0, 4.4, 0.3],
    [4.5, -14.2, 6.2, 3.2, -0.18],
  ];
  for (const [wx, wy, rx, ry, rot] of crownWaves) {
    ctx.beginPath();
    ctx.ellipse(wx, headCenterY + wy, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = hairHighlight;
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, headCenterY - 18.5);
  ctx.quadraticCurveTo(-1, headCenterY - 22, 7, headCenterY - 18);
  ctx.moveTo(-4, headCenterY - 14.5);
  ctx.quadraticCurveTo(2, headCenterY - 16.5, 8.5, headCenterY - 14);
  ctx.stroke();

  // 8. Sami's Expressive Straight Dark Eyebrows, Almond Eyes & Friendly Smile
  drawOtsimoFaceFeatures(ctx, actor, time, {
    headCenterY,
    eyeYOffset: -0.6,
    eyeSpacing: 6.2,
    eyeScale: 0.94,
    mouthYOffset: 9.8,
    cheekYOffset: 5.2,
    browThickness: 2.5,
  });

  // 9. Front Arm (rolled plaid upper sleeve + cuff + forearm + hand)
  const frontShX = torsoW * 0.4;
  const frontShY = shoulderY + 5;
  const frontElbowX = frontShX + Math.sin(frontArmAngle) * (armLen * 0.56);
  const frontElbowY = frontShY + Math.cos(frontArmAngle) * (armLen * 0.56);
  const frontHandX = frontShX + Math.sin(frontArmAngle) * armLen;
  const frontHandY = frontShY + Math.cos(frontArmAngle) * armLen;
  drawCapsuleLimb(ctx, frontElbowX, frontElbowY, frontHandX, frontHandY, 7.8, skin);
  drawCapsuleLimb(ctx, frontShX, frontShY, frontElbowX, frontElbowY, 9.6, '#C82333');
  // Navy plaid band detail on rolled sleeve cuff
  drawCapsuleLimb(
    ctx,
    frontShX + Math.sin(frontArmAngle) * (armLen * 0.42),
    frontShY + Math.cos(frontArmAngle) * (armLen * 0.42),
    frontElbowX,
    frontElbowY,
    9.8,
    '#1E2D45',
  );
  drawHand(ctx, frontHandX, frontHandY, 4.6, skin);
}

function drawSamiRealSprite(
  ctx: CanvasRenderingContext2D,
  actor: WorldActor,
  sprites: SamiSpriteSet,
  time: number,
  crouchOffset: number,
): void {
  const isRunning = actor.onGround && Math.abs(actor.vx) > 16;

  let sprite: HTMLCanvasElement;
  let targetH = 128;
  let tiltRad = 0;
  let yLift = 0;
  let breatheY = 1;
  let extraScaleX = 1;

  if (!actor.onGround) {
    sprite = sprites.jump;
    targetH = 126;
    tiltRad = Math.max(-0.14, Math.min(0.14, actor.vy * 0.00022));
    yLift = 4;
  } else if (isRunning) {
    sprite = Math.sin(actor.gaitPhase) >= 0 ? sprites.runA : sprites.runB;
    targetH = 124;
    tiltRad = 0.045;
    yLift = Math.abs(Math.sin(actor.gaitPhase)) * 5.5;
  } else {
    sprite = sprites.standing;
    targetH = 128;
    breatheY = 1 + Math.sin(time * 2.8) * 0.012;
    if (actor.isSpeaking) {
      yLift = Math.abs(Math.sin(time * 9.5)) * 2.4;
    }
  }

  if (crouchOffset > 0 && actor.onGround) {
    breatheY *= 0.84;
    extraScaleX *= 1.07;
  }

  const aspect = sprite.width / Math.max(1, sprite.height);
  const drawH = targetH * breatheY;
  const drawW = targetH * aspect * extraScaleX;

  ctx.save();
  ctx.translate(0, -yLift);
  if (tiltRad !== 0) {
    ctx.rotate(tiltRad);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  // Bottom-center anchor so Sami's red-white sneakers rest firmly on ground/platforms
  ctx.drawImage(sprite, -drawW * 0.5, -drawH + 2, drawW, drawH);
  ctx.restore();
}

// Articulated transparent Otsimo-style 2D character sprite renderer (zero box borders!)
export function drawArticulatedOtsimoCharacter(
  ctx: CanvasRenderingContext2D,
  actor: WorldActor,
  isPlayer: boolean,
  time: number,
): void {
  const isChild = actor.id === 'boy' || actor.id === 'girl' || actor.id === 'sami';

  const running = actor.onGround && Math.abs(actor.vx) > 15;
  const stride = running ? Math.sin(actor.gaitPhase) : 0;
  const bounce = running
    ? Math.abs(Math.cos(actor.gaitPhase)) * 4
    : Math.sin(time * 2.6 + actor.x * 0.01) * 1.4;
  const crouchOffset = actor.crouching ? 12 : 0;

  // Ground contact shadow directly beneath feet
  const shadowScale = actor.onGround ? 1 : Math.max(0.45, 1 - (468 - actor.y) / 360);
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
  ctx.beginPath();
  ctx.ellipse(actor.x, actor.y + 2, (isChild ? 22 : 26) * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Subtle player indicator arrow above head when active
  if (isPlayer) {
    const visualHeight = actor.id === 'sami' ? 130 : actor.height;
    const markerY = actor.y - visualHeight - 18 + Math.sin(time * 5) * 3;
    ctx.save();
    ctx.fillStyle = '#0F766E';
    ctx.beginPath();
    ctx.moveTo(actor.x, markerY + 9);
    ctx.lineTo(actor.x - 7, markerY);
    ctx.lineTo(actor.x + 7, markerY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(actor.x, actor.y);
  ctx.scale(actor.facing * actor.scaleX, actor.scaleY);

  if (actor.id === 'sami') {
    const samiSprites = getSamiSpriteSet();
    if (samiSprites) {
      drawSamiRealSprite(ctx, actor, samiSprites, time, crouchOffset);
    } else {
      drawSamiCharacter(ctx, actor, time, stride, bounce, crouchOffset);
    }
  } else if (actor.id === 'father') {
    drawFatherCharacter(ctx, actor, time, stride, bounce, crouchOffset);
  } else if (actor.id === 'mother') {
    drawMotherCharacter(ctx, actor, time, stride, bounce, crouchOffset);
  } else {
    drawChildCharacter(ctx, actor, time, stride, bounce, crouchOffset);
  }

  ctx.restore();

  // Clean unboxed name label below feet
  const profile = ARABIC_CHARACTERS.find((c) => c.id === actor.id);
  if (profile) {
    ctx.save();
    ctx.font = isPlayer ? '700 13px Cairo, sans-serif' : '600 12px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = isPlayer ? '#0F766E' : '#475569';
    ctx.fillText(profile.nameAr, actor.x, actor.y + 20);
    ctx.restore();
  }
}

function drawSpeechBubbleInWorld(
  ctx: CanvasRenderingContext2D,
  actor: WorldActor,
  time: number,
): void {
  if (!actor.speechText) return;
  const profile = ARABIC_CHARACTERS.find((c) => c.id === actor.id);
  const name = profile?.nameAr ?? '';
  const text = actor.speechText;

  ctx.save();
  ctx.direction = 'rtl';
  ctx.font = '600 14px Tajawal, sans-serif';

  // Wrap Arabic text cleanly into lines up to 210px wide
  const maxLineW = 215;
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const testLine = current ? `${current} ${w}` : w;
    if (ctx.measureText(testLine).width > maxLineW && current) {
      lines.push(current);
      current = w;
    } else {
      current = testLine;
    }
  }
  if (current) lines.push(current);

  const boxW = Math.max(150, Math.min(248, maxLineW + 30));
  const lineH = 20;
  const boxH = 34 + lines.length * lineH;
  const bx = actor.x - boxW * 0.5;
  const visualHeight = actor.id === 'sami' ? 130 : actor.height;
  const by = Math.max(12, actor.y - visualHeight - boxH - 26);

  // Fast flat-vector drop shadow (no per-frame shadowBlur stall on Canvas2D)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.09)';
  drawRoundedRect(ctx, bx, by + 4, boxW, boxH, 14);
  ctx.fill();

  // Crisp elevated white bubble
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, bx, by, boxW, boxH, 14);
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Tail triangle
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(actor.x - 7, by + boxH - 1);
  ctx.lineTo(actor.x + 7, by + boxH - 1);
  ctx.lineTo(actor.x, by + boxH + 8);
  ctx.closePath();
  ctx.fill();

  // Speaker header + animated soundbars
  ctx.fillStyle = '#0F766E';
  ctx.font = '700 12px Cairo, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(name, bx + boxW - 14, by + 19);

  if (actor.isSpeaking) {
    for (let i = 0; i < 3; i++) {
      const h = 4 + Math.abs(Math.sin(time * 12 + i * 1.4)) * 8;
      ctx.fillStyle = '#0F766E';
      ctx.fillRect(bx + 14 + i * 5, by + 18 - h, 3, h);
    }
  }

  // Arabic dialogue text
  ctx.fillStyle = '#1E293B';
  ctx.font = '500 13.5px Tajawal, sans-serif';
  ctx.textAlign = 'right';
  lines.forEach((line, idx) => {
    ctx.fillText(line, bx + boxW - 14, by + 40 + idx * lineH);
  });

  ctx.restore();
}

export function renderGameWorld(
  ctx: CanvasRenderingContext2D,
  world: GameWorldState,
  viewportW: number,
  viewportH: number,
): void {
  const scale = viewportH / world.worldHeight;
  const viewWorldW = viewportW / scale;

  ctx.save();
  ctx.scale(scale, scale);

  // 1. Calm Otsimo pastel sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, world.worldHeight);
  skyGrad.addColorStop(0, '#EAF5FA');
  skyGrad.addColorStop(0.62, '#F7FBF8');
  skyGrad.addColorStop(1, '#F6EFE2');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, viewWorldW, world.worldHeight);

  // Warm sun (slow parallax)
  const sunX = 160 - world.cameraX * 0.08;
  ctx.fillStyle = '#FCE39D';
  ctx.beginPath();
  ctx.arc(sunX, 92, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(252, 227, 157, 0.35)';
  ctx.beginPath();
  ctx.arc(sunX, 92, 64 + Math.sin(world.time * 1.5) * 3, 0, Math.PI * 2);
  ctx.fill();

  // Drifting clouds (0.2x parallax)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  const cloudPositions = [260, 620, 1020, 1460, 1920, 2360];
  cloudPositions.forEach((cx, idx) => {
    const px = cx - world.cameraX * 0.22 + Math.sin(world.time * 0.25 + idx) * 18;
    const py = 74 + (idx % 3) * 34;
    drawRoundedRect(ctx, px, py, 106, 28, 14);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px + 34, py + 2, 20, 0, Math.PI * 2);
    ctx.arc(px + 66, py - 2, 24, 0, Math.PI * 2);
    ctx.fill();
  });

  // Distant pastel hills (0.4x parallax)
  ctx.save();
  ctx.translate(-world.cameraX * 0.4, 0);
  ctx.fillStyle = '#D7EDE2';
  ctx.beginPath();
  ctx.moveTo(-100, world.groundY);
  for (let x = -100; x <= world.worldWidth + 300; x += 340) {
    ctx.quadraticCurveTo(x + 170, world.groundY - 120 - ((x / 340) % 2) * 38, x + 340, world.groundY);
  }
  ctx.lineTo(world.worldWidth + 300, world.worldHeight);
  ctx.lineTo(-100, world.worldHeight);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // --- WORLD CAMERA SPACE ---
  ctx.save();
  ctx.translate(-world.cameraX, 0);

  // Scenic neighborhood landmarks (cozy house, trees, chalkboard)
  // Cozy pastel home near x=130
  ctx.fillStyle = '#F7E7D5';
  drawRoundedRect(ctx, 90, world.groundY - 150, 170, 150, 14);
  ctx.fill();
  ctx.fillStyle = '#E59A84';
  ctx.beginPath();
  ctx.moveTo(74, world.groundY - 144);
  ctx.lineTo(175, world.groundY - 216);
  ctx.lineTo(276, world.groundY - 144);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8FB9AC';
  drawRoundedRect(ctx, 150, world.groundY - 76, 48, 76, 12);
  ctx.fill();
  ctx.fillStyle = '#E6F4F7';
  drawRoundedRect(ctx, 108, world.groundY - 118, 32, 32, 8);
  ctx.fill();
  drawRoundedRect(ctx, 210, world.groundY - 118, 32, 32, 8);
  ctx.fill();

  // Rounded Otsimo trees across world
  const treeSpots = [420, 920, 1510, 2100, 2490];
  for (const tx of treeSpots) {
    ctx.fillStyle = '#C9A482';
    drawRoundedRect(ctx, tx - 9, world.groundY - 92, 18, 92, 7);
    ctx.fill();
    ctx.fillStyle = '#9ED0BA';
    ctx.beginPath();
    ctx.arc(tx, world.groundY - 118, 46, 0, Math.PI * 2);
    ctx.arc(tx - 26, world.groundY - 96, 30, 0, Math.PI * 2);
    ctx.arc(tx + 26, world.groundY - 96, 30, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ground plane + soft grass border
  ctx.fillStyle = '#EFE5D3';
  ctx.fillRect(0, world.groundY, world.worldWidth, world.worldHeight - world.groundY);
  ctx.fillStyle = '#B8DEC9';
  ctx.fillRect(0, world.groundY, world.worldWidth, 16);
  ctx.fillStyle = '#9ECBB4';
  ctx.fillRect(0, world.groundY + 14, world.worldWidth, 4);

  // Platforms
  for (const plat of world.platforms) {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
    drawRoundedRect(ctx, plat.x + 3, plat.y + 5, plat.width, plat.height, 11);
    ctx.fill();

    if (plat.style === 'wood') {
      ctx.fillStyle = '#D9B189';
      drawRoundedRect(ctx, plat.x, plat.y, plat.width, plat.height, 11);
      ctx.fill();
      ctx.fillStyle = '#E7C5A2';
      drawRoundedRect(ctx, plat.x + 4, plat.y + 2, plat.width - 8, 7, 4);
      ctx.fill();
    } else if (plat.style === 'grass') {
      ctx.fillStyle = '#C69F79';
      drawRoundedRect(ctx, plat.x, plat.y + 6, plat.width, plat.height - 6, 9);
      ctx.fill();
      ctx.fillStyle = '#95CCB2';
      drawRoundedRect(ctx, plat.x, plat.y, plat.width, 12, 7);
      ctx.fill();
    } else {
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, plat.x, plat.y, plat.width, plat.height, 12);
      ctx.fill();
      ctx.strokeStyle = '#DCE8EF';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Bouncy Spring Pads
  for (const spring of world.springs) {
    const squash = spring.compression * 7;
    ctx.save();
    ctx.fillStyle = '#94A3B8';
    drawRoundedRect(ctx, spring.x + 12, spring.y + 8 + squash * 0.5, spring.width - 24, 10 - squash * 0.5, 4);
    ctx.fill();
    ctx.fillStyle = '#F09A7E';
    drawRoundedRect(ctx, spring.x, spring.y + squash, spring.width, 11, 6);
    ctx.fill();
    ctx.fillStyle = '#F8C4B4';
    drawRoundedRect(ctx, spring.x + 6, spring.y + 2 + squash, spring.width - 12, 3, 2);
    ctx.fill();
    ctx.restore();
  }

  // Collectible Arabic Letter Stars
  for (const star of world.stars) {
    if (star.collected) continue;
    const by = star.y + Math.sin(world.time * 3.2 + star.bobOffset) * 6;

    ctx.save();
    // Soft aura
    ctx.fillStyle = 'rgba(244, 196, 78, 0.22)';
    ctx.beginPath();
    ctx.arc(star.x, by, 26, 0, Math.PI * 2);
    ctx.fill();

    // Badge coin + star ring
    ctx.fillStyle = '#F7CE5B';
    ctx.beginPath();
    ctx.arc(star.x, by, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Arabic letter inside
    ctx.fillStyle = '#5C3A0E';
    ctx.font = '800 18px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(star.letterAr, star.x, by + 1);
    ctx.restore();
  }

  // Draw NPCs first, then active playable character in front
  const renderOrder: readonly CharacterId[] = ['sami', 'boy', 'girl', 'father', 'mother'];
  for (const id of renderOrder) {
    if (id === world.activePlayerId) continue;
    drawArticulatedOtsimoCharacter(ctx, world.actors[id], false, world.time);
  }
  drawArticulatedOtsimoCharacter(ctx, world.actors[world.activePlayerId], true, world.time);

  // Nearby NPC talk prompt cue
  if (world.phase === 'playing' && world.nearbyNpcId) {
    const npc = world.actors[world.nearbyNpcId];
    if (!npc.speechText) {
      const npcInfo = ARABIC_CHARACTERS.find((c) => c.id === npc.id);
      const label = `اضغط E للتحدث مع ${npcInfo?.nameAr ?? ''}`;
      ctx.save();
      ctx.font = '700 12px Cairo, sans-serif';
      const w = ctx.measureText(label).width + 24;
      const py = npc.y - npc.height - 38 + Math.sin(world.time * 4) * 2.5;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
      drawRoundedRect(ctx, npc.x - w * 0.5, py, w, 26, 8);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, npc.x, py + 13.5);
      ctx.restore();
    }
  }

  // World-space speech bubbles on top of characters
  for (const id of renderOrder) {
    drawSpeechBubbleInWorld(ctx, world.actors[id], world.time);
  }

  // Pooled particles
  for (let i = 0; i < world.particles.length; i++) {
    const p = world.particles[i];
    if (!p.active) continue;
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size, p.size * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'star') {
      drawStarShape(ctx, p.x, p.y, 5, p.size, p.size * 0.48, p.color);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore(); // end camera
  ctx.restore(); // end scale
}
