import type { CharacterId } from './characterEngine';

export type StageActionId = 'idle' | 'walk' | 'wave' | 'jump' | 'dance' | 'cheer' | 'talk';
export type StageSceneId = 'living_room' | 'sunny_park' | 'classroom';
export type FacingDirection = 'right' | 'left';
export type VoiceEngineMode = 'gemini_tts' | 'browser_speech';

export interface CharacterStageState {
  id: CharacterId;
  x: number; // percentage 10..90 across stage width
  y: number; // percentage 48..88 (ground depth plane)
  facing: FacingDirection;
  action: StageActionId;
  speechText: string | null;
}

export interface CharacterVoiceProfile {
  characterId: CharacterId;
  voiceName: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  styleEn: string;
  browserPitch: number;
  browserRate: number;
  quickPhrasesAr: readonly string[];
}

export interface DialogueTurn {
  characterId: CharacterId;
  textAr: string;
  action: StageActionId;
}

export interface SpeakValidationResult {
  valid: boolean;
  errorAr?: string;
}

export const STAGE_BOUNDS = {
  minX: 10,
  maxX: 90,
  minY: 50,
  maxY: 88,
} as const;

export const INITIAL_STAGE_STATES: Record<CharacterId, CharacterStageState> = {
  sami: {
    id: 'sami',
    x: 68,
    y: 78,
    facing: 'left',
    action: 'idle',
    speechText: null,
  },
  boy: {
    id: 'boy',
    x: 78,
    y: 78,
    facing: 'left',
    action: 'idle',
    speechText: null,
  },
  girl: {
    id: 'girl',
    x: 58,
    y: 80,
    facing: 'left',
    action: 'idle',
    speechText: null,
  },
  mother: {
    id: 'mother',
    x: 38,
    y: 74,
    facing: 'right',
    action: 'idle',
    speechText: null,
  },
  father: {
    id: 'father',
    x: 18,
    y: 72,
    facing: 'right',
    action: 'idle',
    speechText: null,
  },
};

export const CHARACTER_VOICE_PROFILES: Record<CharacterId, CharacterVoiceProfile> = {
  sami: {
    characterId: 'sami',
    voiceName: 'Fenrir',
    styleEn:
      'Confident, energetic, friendly 10-year-old Arab boy speaking clear natural enthusiastic Arabic as a playful game hero',
    browserPitch: 1.22,
    browserRate: 1.02,
    quickPhrasesAr: [
      'أهلاً يا أبطال! أنا سامي، جاهز نبدأ المغامرة ونكسب معاً؟',
      'شاهدوا هذه القفزة الخارقة! هيا نجمع كل الحروف بسرعة!',
      'أحب الألعاب والتحديات الذكية، تحكّم بي كما تشاء!',
    ],
  },
  boy: {
    characterId: 'boy',
    voiceName: 'Puck',
    styleEn:
      'Cheerful, playful 7-year-old Arab boy speaking warm, clear, expressive Arabic for a children educational app',
    browserPitch: 1.35,
    browserRate: 1.0,
    quickPhrasesAr: [
      'مرحباً يا أصدقاء! أنا آدم، هل نلعب ونتعلم معاً؟',
      'انظروا! أستطيع القفز عالياً جداً!',
      'أحب الألوان والأرقام، هيا نعدّ معاً!',
    ],
  },
  girl: {
    characterId: 'girl',
    voiceName: 'Zephyr',
    styleEn:
      'Sweet, bright, enthusiastic 6-year-old Arab girl speaking clear joyful Arabic for a children educational app',
    browserPitch: 1.45,
    browserRate: 1.02,
    quickPhrasesAr: [
      'أهلاً بكم! أنا ليلى، أحب قراءة القصص المصوّرة!',
      'ما أجمل هذا اليوم المشمس مع عائلتي!',
      'أحسنت! هيا نكتشف كلمة عربية جديدة معاً.',
    ],
  },
  father: {
    characterId: 'father',
    voiceName: 'Charon',
    styleEn:
      'Warm, reassuring, encouraging 35-year-old Arab father speaking calm, friendly, articulate Arabic',
    browserPitch: 0.85,
    browserRate: 0.96,
    quickPhrasesAr: [
      'السلام عليكم! أنا الأب كريم، أهلاً بكم في عائلتنا.',
      'أحسنت يا بطل! أنا فخور جداً بمحاولتك الرائعة.',
      'التعلم باللعب هو أجمل طريقة لاكتشاف العالم!',
    ],
  },
  mother: {
    characterId: 'mother',
    voiceName: 'Kore',
    styleEn:
      'Gentle, loving, nurturing 33-year-old Arab mother speaking warm, clear, comforting Arabic',
    browserPitch: 1.12,
    browserRate: 0.96,
    quickPhrasesAr: [
      'أهلاً بكم يا أحبائي! أنا الأم سلمى، كيف حالكم اليوم؟',
      'رائع جداً! خطوة بخطوة ستتعلمون كل شيء بسهولة.',
      'عائلتنا سعيدة بوجودكم معنا، هيا نبدأ المغامرة!',
    ],
  },
};

export const FAMILY_DIALOGUE_SCRIPT: readonly DialogueTurn[] = [
  {
    characterId: 'sami',
    textAr: 'أهلاً يا أصدقاء! أنا سامي، هيا نبدأ جولة اللعب والمغامرة مع العائلة!',
    action: 'cheer',
  },
  {
    characterId: 'father',
    textAr: 'أهلاً بكم جميعاً! هل أنتم مستعدون لوقت اللعب والتعلم اليوم؟',
    action: 'wave',
  },
  {
    characterId: 'boy',
    textAr: 'نعم يا أبي! أنا متحمس جداً لنلعب ونتعلم كلمات جديدة!',
    action: 'jump',
  },
  {
    characterId: 'girl',
    textAr: 'وأنا أحضرت كتاب القصص المصوّرة لنقرأه معاً!',
    action: 'cheer',
  },
  {
    characterId: 'mother',
    textAr: 'ما أروعكم يا أولادي! هيا نبدأ معاً بابتسامة جميلة.',
    action: 'wave',
  },
];

export const STAGE_SCENES: readonly { id: StageSceneId; labelAr: string }[] = [
  { id: 'living_room', labelAr: 'غرفة الجلوس' },
  { id: 'sunny_park', labelAr: 'الحديقة المشمسة' },
  { id: 'classroom', labelAr: 'الفصل التعليمي' },
];

export const STAGE_ACTIONS: readonly { id: Exclude<StageActionId, 'idle' | 'walk' | 'talk'>; labelAr: string }[] = [
  { id: 'wave', labelAr: 'يلوّح بالتحية' },
  { id: 'jump', labelAr: 'يقفز فرحاً' },
  { id: 'dance', labelAr: 'يرقص' },
  { id: 'cheer', labelAr: 'يشجّع ويحتفل' },
];

export function clampStagePosition(x: number, y: number): { x: number; y: number } {
  const clampedX = Math.max(STAGE_BOUNDS.minX, Math.min(STAGE_BOUNDS.maxX, Math.round(x * 10) / 10));
  const clampedY = Math.max(STAGE_BOUNDS.minY, Math.min(STAGE_BOUNDS.maxY, Math.round(y * 10) / 10));
  return { x: clampedX, y: clampedY };
}

export function moveCharacterByDelta(
  current: CharacterStageState,
  dx: number,
  dy: number,
): CharacterStageState {
  const nextPos = clampStagePosition(current.x + dx, current.y + dy);
  let nextFacing = current.facing;
  if (dx > 0) {
    nextFacing = 'right';
  } else if (dx < 0) {
    nextFacing = 'left';
  }
  return {
    ...current,
    x: nextPos.x,
    y: nextPos.y,
    facing: nextFacing,
    action: 'walk',
  };
}

export function moveCharacterToTarget(
  current: CharacterStageState,
  targetX: number,
  targetY: number,
): CharacterStageState {
  const clamped = clampStagePosition(targetX, targetY);
  let nextFacing = current.facing;
  if (clamped.x > current.x + 1) {
    nextFacing = 'right';
  } else if (clamped.x < current.x - 1) {
    nextFacing = 'left';
  }
  return {
    ...current,
    x: clamped.x,
    y: clamped.y,
    facing: nextFacing,
    action: 'walk',
  };
}

export function resetAllStageStates(): Record<CharacterId, CharacterStageState> {
  return {
    sami: { ...INITIAL_STAGE_STATES.sami },
    boy: { ...INITIAL_STAGE_STATES.boy },
    girl: { ...INITIAL_STAGE_STATES.girl },
    mother: { ...INITIAL_STAGE_STATES.mother },
    father: { ...INITIAL_STAGE_STATES.father },
  };
}

export function computeDepthScale(yPercent: number): number {
  const normalized = (yPercent - STAGE_BOUNDS.minY) / (STAGE_BOUNDS.maxY - STAGE_BOUNDS.minY);
  const clamped = Math.max(0, Math.min(1, normalized));
  return Number((0.86 + clamped * 0.22).toFixed(3));
}

const VALID_CHARACTER_IDS = new Set<string>(['sami', 'boy', 'girl', 'father', 'mother']);

export function validateSpeakRequest(input: {
  characterId?: unknown;
  text?: unknown;
}): SpeakValidationResult {
  if (typeof input.characterId !== 'string' || !VALID_CHARACTER_IDS.has(input.characterId)) {
    return { valid: false, errorAr: 'يرجى اختيار شخصية صالحة للتحدث.' };
  }
  if (typeof input.text !== 'string' || input.text.trim().length === 0) {
    return { valid: false, errorAr: 'اكتب جملة عربية أولاً لتنطقها الشخصية.' };
  }
  if (input.text.trim().length > 260) {
    return { valid: false, errorAr: 'النص يجب ألا يتجاوز ٢٦٠ حرفاً.' };
  }
  return { valid: true };
}
