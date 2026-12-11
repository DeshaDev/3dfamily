export type RainIntensity = 'light' | 'medium' | 'storm';
export type RescuerId = 'father' | 'mother';
export type CharacterEmotion = 'calm' | 'curious' | 'worried' | 'startled' | 'relieved' | 'happy';
export type LaylaPoseMode = 'walk' | 'shield-head' | 'run-shield' | 'hug-walk';

export interface CharacterAnimPose {
  x: number; // 0..1 normalized stage X
  y: number; // 0..1 ground baseline Y
  scale: number;
  facing: 1 | -1; // 1 = facing right/front-right, -1 = facing left/front-left
  walkCycle: number; // continuous radians for smooth leg/arm/pigtail gait
  strideAmp: number; // 0 (standing) -> 1 (full brisk run)
  leanRad: number; // torso forward/back lean
  headTiltRad: number;
  lookX: number; // -1..1 eye gaze horizontal
  lookY: number; // -1..1 eye gaze vertical (-1 up at sky, +1 down)
  blink: number; // 0 (open) -> 1 (closed)
  emotion: CharacterEmotion;
  mouthOpen: number; // 0..1 real lip-sync jaw openness
  mouthShape: 'neutral' | 'ah' | 'oo' | 'ee' | 'smile' | 'gasp';
  bookOverhead: number; // 0 (held at chest) -> 1 (held up over head as rain shield!)
  armReach: number; // 0..1 arm reaching out / comforting
  shiver: number; // 0..1 cold tremor
  windFactor: number; // 0..1 hair/clothing wind flutter
}

export interface CinemaShotDefinition {
  id: string;
  index: number;
  titleAr: string;
  cameraMoveAr: string;
  startSec: number;
  endSec: number;
  subtitleAr: string;
  speaker: 'narrator' | 'girl' | 'father' | 'mother';
  speechWindow: { startSec: number; endSec: number };
  cameraFrom: { zoom: number; panX: number; panY: number };
  cameraTo: { zoom: number; panX: number; panY: number };
  rainMultiplier: number;
  warmthFrom: number;
  warmthTo: number;
}

export interface LightningEvent {
  id: string;
  peakSec: number;
  durationSec: number;
  xNorm: number;
  seed: number;
  strength: number;
}

export interface CinemaSceneConfig {
  durationSec: number;
  rainIntensity: RainIntensity;
  letterbox: boolean;
  rescuer: RescuerId;
  customSubtitles?: Partial<Record<string, string>>;
}

export interface EvaluatedCinemaFrame {
  timeSec: number;
  progress: number;
  shot: CinemaShotDefinition;
  shotProgress: number;
  rawShotProgress: number;
  camera: {
    zoom: number;
    panX: number;
    panY: number;
    shakeX: number;
    shakeY: number;
  };
  weather: {
    rainDensity: number;
    windAngle: number;
    lightningFlash: number;
    activeBolt: LightningEvent | null;
    boltVisibility: number;
  };
  lighting: {
    warmth: number;
    vignette: number;
    fadeOpacity: number;
  };
  layla: CharacterAnimPose;
  rescuer: CharacterAnimPose & {
    visible: boolean;
    umbrellaOpen: number; // 0..1
    umbrellaTiltRad: number;
  };
  subtitle: {
    text: string;
    speaker: CinemaShotDefinition['speaker'];
    opacity: number;
    isSpeakingNow: boolean;
  };
}

export const DEFAULT_CINEMA_DURATION_SEC = 20;

export const DEFAULT_CINEMA_SHOTS: CinemaShotDefinition[] = [
  {
    id: 'shot-1-establishing',
    index: 0,
    titleAr: 'المشهد ١ · بداية المطر',
    cameraMoveAr: 'لقطة تأسيسية مع حركة ليلى ونظرتها للسماء',
    startSec: 0,
    endSec: 5,
    subtitleAr: 'أوه! السماء تمطر فجأة... كيف سأعود إلى البيت؟',
    speaker: 'girl',
    speechWindow: { startSec: 1.4, endSec: 4.5 },
    cameraFrom: { zoom: 1.0, panX: 0.03, panY: -0.01 },
    cameraTo: { zoom: 1.15, panX: 0.0, panY: 0.01 },
    rainMultiplier: 0.72,
    warmthFrom: 0.14,
    warmthTo: 0.04,
  },
  {
    id: 'shot-2-lightning-closeup',
    index: 1,
    titleAr: 'المشهد ٢ · البرق والرعد',
    cameraMoveAr: 'لقطة قريبة سينمائية + رفع الكتاب فوق الرأس',
    startSec: 5,
    endSec: 10,
    subtitleAr: 'يا إلهي! البرق قوي جداً... وليس معي شمسية!',
    speaker: 'girl',
    speechWindow: { startSec: 5.7, endSec: 9.4 },
    cameraFrom: { zoom: 1.32, panX: 0.0, panY: 0.04 },
    cameraTo: { zoom: 1.48, panX: 0.0, panY: 0.06 },
    rainMultiplier: 1.18,
    warmthFrom: 0.03,
    warmthTo: 0.0,
  },
  {
    id: 'shot-3-downpour-tracking',
    index: 2,
    titleAr: 'المشهد ٣ · الركض تحت المطر',
    cameraMoveAr: 'كاميرا تتبّع سريعة مع ركض ليلى فوق البرك',
    startSec: 10,
    endSec: 15,
    subtitleAr: 'سأركض بسرعة وأحتمي بكتابي حتى أصل للبيت!',
    speaker: 'girl',
    speechWindow: { startSec: 10.6, endSec: 14.3 },
    cameraFrom: { zoom: 1.12, panX: 0.05, panY: 0.03 },
    cameraTo: { zoom: 1.2, panX: -0.05, panY: 0.02 },
    rainMultiplier: 1.36,
    warmthFrom: 0.02,
    warmthTo: 0.18,
  },
  {
    id: 'shot-4-umbrella-rescue',
    index: 3,
    titleAr: 'المشهد ٤ · المظلة والإنقاذ',
    cameraMoveAr: 'تفاعل دافئ ومشي مشترك تحت المظلة المضيئة',
    startSec: 15,
    endSec: 20,
    subtitleAr: 'لا تقلقي يا ليلى، أحضرتُ لكِ المظلة... لنعد معاً إلى البيت!',
    speaker: 'father',
    speechWindow: { startSec: 15.8, endSec: 19.3 },
    cameraFrom: { zoom: 1.18, panX: -0.02, panY: 0.02 },
    cameraTo: { zoom: 1.03, panX: 0.0, panY: -0.01 },
    rainMultiplier: 0.86,
    warmthFrom: 0.28,
    warmthTo: 0.92,
  },
];

export const CINEMA_LIGHTNING_EVENTS: LightningEvent[] = [
  { id: 'bolt-1', peakSec: 6.75, durationSec: 0.65, xNorm: 0.23, seed: 17, strength: 1.0 },
  { id: 'bolt-1-after', peakSec: 7.22, durationSec: 0.35, xNorm: 0.25, seed: 23, strength: 0.58 },
  { id: 'bolt-2', peakSec: 12.85, durationSec: 0.58, xNorm: 0.78, seed: 41, strength: 0.88 },
  { id: 'bolt-3', peakSec: 15.25, durationSec: 0.42, xNorm: 0.18, seed: 63, strength: 0.42 },
];

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return 1 - Math.pow(1 - x, 3);
}

export function getRainIntensityMultiplier(intensity: RainIntensity): number {
  switch (intensity) {
    case 'light':
      return 0.58;
    case 'medium':
      return 1.0;
    case 'storm':
      return 1.38;
  }
}

export function getShotAtTime(
  timeSec: number,
  shots: CinemaShotDefinition[] = DEFAULT_CINEMA_SHOTS,
): CinemaShotDefinition {
  const safeTime = Math.max(0, timeSec);
  for (let i = 0; i < shots.length; i++) {
    const shot = shots[i];
    if (safeTime >= shot.startSec && safeTime < shot.endSec) {
      return shot;
    }
  }
  return shots[shots.length - 1];
}

export function evaluateLightningAtTime(
  timeSec: number,
  events: LightningEvent[] = CINEMA_LIGHTNING_EVENTS,
): { flash: number; boltVisibility: number; activeBolt: LightningEvent | null } {
  let maxFlash = 0;
  let maxBolt = 0;
  let bestBolt: LightningEvent | null = null;

  for (const ev of events) {
    const dt = timeSec - ev.peakSec;
    if (dt >= -0.09 && dt <= ev.durationSec) {
      let env = 0;
      if (dt < 0) {
        env = 1 + dt / 0.09;
      } else {
        const norm = dt / ev.durationSec;
        const flicker = 0.8 + 0.2 * Math.cos(norm * Math.PI * 6);
        env = Math.pow(1 - norm, 2.2) * flicker;
      }
      const flashVal = clamp(env * ev.strength, 0, 1);
      const boltVal = dt >= -0.05 && dt <= ev.durationSec * 0.62 ? clamp(env * 1.15, 0, 1) : 0;
      if (flashVal > maxFlash) {
        maxFlash = flashVal;
        bestBolt = ev;
      }
      if (boltVal > maxBolt) {
        maxBolt = boltVal;
      }
    }
  }

  return {
    flash: maxFlash,
    boltVisibility: maxBolt,
    activeBolt: maxBolt > 0.05 ? bestBolt : null,
  };
}

/** Natural periodic blinking (quick 140ms blink every ~2.7s) */
export function evaluateBlink(timeSec: number, offset = 0): number {
  const period = 2.75;
  const local = ((timeSec + offset) % period + period) % period;
  if (local < 0.07) return local / 0.07;
  if (local < 0.14) return 1 - (local - 0.07) / 0.07;
  return 0;
}

/** Realistic syllable-cadence lip-sync evaluator for smooth animated speech */
export function evaluateLipSync(
  timeSec: number,
  isSpeaking: boolean,
): { open: number; shape: CharacterAnimPose['mouthShape'] } {
  if (!isSpeaking) return { open: 0, shape: 'neutral' };

  // Natural multi-harmonic syllable wave (~4.2 syllables/sec with micro-pauses)
  const syll =
    0.52 * Math.sin(timeSec * 21.5) +
    0.32 * Math.sin(timeSec * 13.2 + 1.1) +
    0.16 * Math.cos(timeSec * 33.7);
  const pauseEnv = 0.65 + 0.35 * Math.sin(timeSec * 3.8);
  const open = clamp((syll * 0.5 + 0.5) * pauseEnv, 0.08, 1);

  const phase = Math.floor(timeSec * 6.5) % 4;
  const shape: CharacterAnimPose['mouthShape'] =
    open < 0.2 ? 'neutral' : phase === 0 ? 'ah' : phase === 1 ? 'oo' : phase === 2 ? 'ee' : 'ah';
  return { open, shape };
}

export function evaluateCinemaFrame(
  rawTimeSec: number,
  config: CinemaSceneConfig,
  shots: CinemaShotDefinition[] = DEFAULT_CINEMA_SHOTS,
): EvaluatedCinemaFrame {
  const duration = Math.max(1, config.durationSec);
  const timeSec = clamp(rawTimeSec, 0, duration);
  const shot = getShotAtTime(timeSec, shots);
  const shotDur = Math.max(0.001, shot.endSec - shot.startSec);
  const rawShotProgress = clamp((timeSec - shot.startSec) / shotDur, 0, 1);
  const shotProgress = easeInOutCubic(rawShotProgress);

  const lightning = evaluateLightningAtTime(timeSec);

  const thunderShakeEnv = lightning.flash * 9.5;
  const shakeX =
    Math.sin(timeSec * 57.3) * thunderShakeEnv + Math.sin(timeSec * 1.6) * 0.9;
  const shakeY =
    Math.cos(timeSec * 64.1) * thunderShakeEnv * 0.72 + Math.cos(timeSec * 2.0) * 0.7;

  const zoom = lerp(shot.cameraFrom.zoom, shot.cameraTo.zoom, shotProgress);
  const panX = lerp(shot.cameraFrom.panX, shot.cameraTo.panX, shotProgress);
  const panY = lerp(shot.cameraFrom.panY, shot.cameraTo.panY, shotProgress);

  const baseRainMul = getRainIntensityMultiplier(config.rainIntensity);
  const rainDensity = clamp(shot.rainMultiplier * baseRainMul, 0.25, 1.85);
  const windAngle = lerp(0.14, 0.27, clamp((rainDensity - 0.5) / 1.1, 0, 1));
  const warmth = lerp(shot.warmthFrom, shot.warmthTo, shotProgress);

  let fadeOpacity = 0;
  if (timeSec < 0.7) {
    fadeOpacity = 1 - easeOutCubic(timeSec / 0.7);
  } else if (timeSec > duration - 1.0) {
    fadeOpacity = easeInOutCubic((timeSec - (duration - 1.0)) / 1.0);
  }

  const resolvedSpeaker =
    shot.index === 3 ? (config.rescuer === 'mother' ? 'mother' : 'father') : shot.speaker;
  const isSpeakingNow =
    timeSec >= shot.speechWindow.startSec && timeSec <= shot.speechWindow.endSec;

  const laylaSpeaking = isSpeakingNow && resolvedSpeaker === 'girl';
  const rescuerSpeaking =
    isSpeakingNow && (resolvedSpeaker === 'father' || resolvedSpeaker === 'mother');

  const laylaLip = evaluateLipSync(timeSec, laylaSpeaking);
  const rescuerLip = evaluateLipSync(timeSec, rescuerSpeaking);

  // Default Layla pose
  const layla: CharacterAnimPose = {
    x: 0.5,
    y: 0.84,
    scale: 1.0,
    facing: -1,
    walkCycle: timeSec * 6.5,
    strideAmp: 0,
    leanRad: 0,
    headTiltRad: 0,
    lookX: 0,
    lookY: 0,
    blink: evaluateBlink(timeSec, 0.4),
    emotion: 'curious',
    mouthOpen: laylaLip.open,
    mouthShape: laylaLip.shape,
    bookOverhead: 0,
    armReach: 0,
    shiver: 0,
    windFactor: clamp(rainDensity * 0.72, 0.2, 1),
  };

  // Default Rescuer pose
  const rescuer: EvaluatedCinemaFrame['rescuer'] = {
    visible: false,
    x: 1.12,
    y: 0.85,
    scale: 1.14,
    facing: -1,
    walkCycle: timeSec * 7.2,
    strideAmp: 0,
    leanRad: 0,
    headTiltRad: 0,
    lookX: -0.7,
    lookY: 0.3,
    blink: evaluateBlink(timeSec, 0.85),
    emotion: 'happy',
    mouthOpen: rescuerLip.open,
    mouthShape: rescuerLip.shape,
    bookOverhead: 0,
    armReach: 0,
    shiver: 0,
    windFactor: clamp(rainDensity * 0.65, 0.2, 1),
    umbrellaOpen: 0,
    umbrellaTiltRad: -0.1,
  };

  if (shot.index === 0) {
    // Shot 1 (0-5s): Layla strolls from right to center, feels first raindrop at ~1.6s, stops, looks UP at storm sky, raises book slightly
    const walkT = easeOutCubic(clamp(rawShotProgress / 0.62, 0, 1));
    layla.x = lerp(0.68, 0.5, walkT);
    layla.y = 0.84;
    layla.scale = lerp(0.88, 0.96, shotProgress);
    layla.facing = -1;
    layla.strideAmp = rawShotProgress < 0.62 ? (1 - walkT * 0.75) * 0.82 : 0;
    layla.walkCycle = timeSec * 6.2;
    layla.leanRad = layla.strideAmp * -0.05;
    const noticeRainT = easeInOutCubic(clamp((rawShotProgress - 0.22) / 0.35, 0, 1));
    layla.lookX = lerp(-0.35, -0.15, noticeRainT);
    layla.lookY = lerp(0.05, -0.78, noticeRainT); // looks up at the rain clouds!
    layla.headTiltRad = lerp(0.02, -0.11, noticeRainT);
    layla.emotion = rawShotProgress < 0.3 ? 'curious' : 'worried';
    layla.bookOverhead = easeInOutCubic(clamp((rawShotProgress - 0.55) / 0.45, 0, 1)) * 0.45;
    layla.shiver = lerp(0.05, 0.28, rawShotProgress);
  } else if (shot.index === 1) {
    // Shot 2 (5-10s): Dramatic close-up! Layla looks up at lightning bolt (6.75s), gasps in shock, quickly raises her storybook OVER HER HEAD as a shield while talking!
    layla.x = 0.5;
    layla.y = 0.97;
    layla.scale = lerp(1.14, 1.22, shotProgress);
    layla.facing = -1;
    layla.strideAmp = 0;
    const boltReactT = easeOutCubic(clamp((timeSec - 6.6) / 0.65, 0, 1));
    layla.bookOverhead = lerp(0.45, 1.0, easeOutCubic(clamp((timeSec - 5.2) / 1.5, 0, 1)));
    layla.lookX = lerp(-0.2, -0.68, boltReactT); // eyes glance toward the lightning bolt on the left!
    layla.lookY = lerp(-0.55, -0.82, boltReactT);
    layla.headTiltRad = -0.08 + Math.sin(timeSec * 14) * 0.02 * lightning.flash;
    layla.shiver = clamp(0.45 + lightning.flash * 0.55, 0, 1);
    layla.emotion = timeSec >= 6.65 && timeSec <= 8.1 ? 'startled' : 'worried';
    if (lightning.flash > 0.35) {
      layla.mouthOpen = Math.max(layla.mouthOpen, 0.85);
      layla.mouthShape = 'gasp';
    }
  } else if (shot.index === 2) {
    // Shot 3 (10-15s): Dynamic running tracking shot! Layla runs briskly across puddles holding her book over her head
    layla.x = lerp(0.68, 0.36, shotProgress);
    layla.y = 0.84;
    layla.scale = 0.98;
    layla.facing = -1;
    layla.strideAmp = 1.0; // full energetic animated run!
    layla.walkCycle = timeSec * 11.2;
    layla.leanRad = -0.14; // leans forward into the rain (to the left)!
    layla.headTiltRad = 0.06;
    layla.lookX = -0.78;
    layla.lookY = 0.08;
    layla.bookOverhead = 1.0; // firmly holding book overhead while running!
    layla.emotion = 'worried';
    layla.shiver = 0.5;
  } else {
    // Shot 4 (15-20s): Warm rescue & real character interaction!
    // Father Karim (or Mother Salma) hurries in from the right, opens large warm umbrella over Layla,
    // kneels/leans warmly looking AT Layla while speaking, Layla lowers her book, turns to look UP at Dad with beaming relief,
    // then both take happy steps together toward home!
    const arriveT = easeOutCubic(clamp(rawShotProgress / 0.44, 0, 1));
    const walkTogetherT = easeInOutCubic(clamp((rawShotProgress - 0.62) / 0.38, 0, 1));

    layla.x = lerp(0.46, 0.43, arriveT) - walkTogetherT * 0.07;
    layla.y = 0.84;
    layla.scale = 0.94;
    layla.facing = arriveT > 0.35 && walkTogetherT < 0.25 ? 1 : -1; // turns to face Dad when he arrives!
    layla.strideAmp = walkTogetherT > 0.04 ? 0.55 : (1 - arriveT) * 0.3;
    layla.walkCycle = timeSec * 6.0;
    layla.bookOverhead = lerp(1.0, 0.0, easeOutCubic(clamp((rawShotProgress - 0.18) / 0.32, 0, 1)));
    layla.lookX = lerp(0.1, 0.82, arriveT) * (1 - walkTogetherT * 0.5); // looks right at Dad/Mom!
    layla.lookY = lerp(-0.3, -0.45, arriveT); // looks up affectionately at rescuer!
    layla.headTiltRad = lerp(-0.04, 0.09, arriveT);
    layla.emotion = arriveT > 0.65 ? 'happy' : arriveT > 0.3 ? 'relieved' : 'worried';
    layla.armReach = easeOutCubic(clamp((rawShotProgress - 0.35) / 0.3, 0, 1));
    layla.shiver = lerp(0.35, 0, arriveT);
    if (!laylaSpeaking && arriveT > 0.55) {
      layla.mouthShape = 'smile';
      layla.mouthOpen = 0.35;
    }

    rescuer.visible = true;
    rescuer.x = lerp(0.94, 0.61, arriveT) - walkTogetherT * 0.07;
    rescuer.y = 0.85;
    rescuer.scale = 1.14;
    rescuer.facing = -1;
    rescuer.strideAmp = arriveT < 0.96 ? (1 - arriveT * 0.6) * 0.95 : walkTogetherT > 0.04 ? 0.52 : 0;
    rescuer.walkCycle = timeSec * 7.8;
    rescuer.leanRad = lerp(-0.1, -0.05, arriveT); // leaning warmly toward Layla!
    rescuer.headTiltRad = lerp(0.0, -0.1, arriveT); // gentle loving head tilt toward Layla
    rescuer.lookX = -0.82; // eyes locked affectionately onto Layla!
    rescuer.lookY = 0.45;
    rescuer.emotion = 'happy';
    rescuer.armReach = easeOutCubic(clamp((rawShotProgress - 0.25) / 0.35, 0, 1));
    rescuer.umbrellaOpen = easeOutCubic(clamp(rawShotProgress / 0.32, 0, 1));
    rescuer.umbrellaTiltRad = lerp(-0.14, -0.09, arriveT);
    if (!rescuerSpeaking) {
      rescuer.mouthShape = 'smile';
      rescuer.mouthOpen = 0.22;
    }
  }

  const subFadeIn = clamp((timeSec - shot.startSec - 0.22) / 0.32, 0, 1);
  const subFadeOut = clamp((shot.endSec - timeSec - 0.2) / 0.32, 0, 1);
  const subOpacity = clamp(Math.min(subFadeIn, subFadeOut), 0, 1);

  const customText = config.customSubtitles?.[shot.id];
  let resolvedSubtitle = customText?.trim() ? customText.trim() : shot.subtitleAr;
  if (!customText?.trim() && shot.index === 3 && config.rescuer === 'mother') {
    resolvedSubtitle = 'لا تقلقي يا حبيبتي ليلى، ماما أحضرت لكِ المظلة... لنعد معاً إلى البيت!';
  }

  return {
    timeSec,
    progress: timeSec / duration,
    shot,
    shotProgress,
    rawShotProgress,
    camera: { zoom, panX, panY, shakeX, shakeY },
    weather: {
      rainDensity,
      windAngle,
      lightningFlash: lightning.flash,
      activeBolt: lightning.activeBolt,
      boltVisibility: lightning.boltVisibility,
    },
    lighting: {
      warmth,
      vignette: lerp(0.56, 0.32, warmth),
      fadeOpacity,
    },
    layla,
    rescuer,
    subtitle: {
      text: resolvedSubtitle,
      speaker: resolvedSpeaker,
      opacity: subOpacity,
      isSpeakingNow,
    },
  };
}

export function formatTimecode(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
