export type CharacterId = 'sami' | 'boy' | 'girl' | 'father' | 'mother';
export type GenerationTargetId = CharacterId | 'family';
export type CharacterCategory = 'children' | 'parents';
export type CharacterFilter = 'all' | CharacterCategory;

export type ArtStyleId =
  | 'gouache_storybook'
  | 'paper_cutout'
  | 'watercolor_ink'
  | 'otsimo_soft';

export type ExpressionId =
  | 'happy_wave'
  | 'reading_learn'
  | 'celebrate'
  | 'curious_think'
  | 'gentle_laugh';

export type BackgroundStyleId =
  | 'pastel_solid'
  | 'pure_white'
  | 'classroom_soft'
  | 'transparent_cutout';

export type ImageResolution = '1K' | '2K' | '4K';
export type ImageAspectRatio = '3:4' | '1:1' | '4:3' | '16:9';

export interface ColorSwatch {
  nameAr: string;
  hex: string;
}

export interface CharacterProfile {
  id: CharacterId;
  nameAr: string;
  roleAr: string;
  ageAr: string;
  category: CharacterCategory;
  shortDescAr: string;
  outfitAr: string;
  expressionAr: string;
  backdropHex: string;
  accentHex: string;
  palette: ColorSwatch[];
  subjectPromptEn: string;
}

export interface ArtStyleOption {
  id: ArtStyleId;
  labelAr: string;
  directiveEn: string;
}

export interface ExpressionOption {
  id: ExpressionId;
  labelAr: string;
  directiveEn: string;
}

export interface BackgroundOption {
  id: BackgroundStyleId;
  labelAr: string;
  directiveEn: string;
}

export interface GenerationOptions {
  targetId: GenerationTargetId;
  artStyleId?: ArtStyleId;
  expressionId: ExpressionId;
  backgroundId: BackgroundStyleId;
  resolution: ImageResolution;
  aspectRatio: ImageAspectRatio;
  customNote?: string;
}

export interface ValidationResult {
  valid: boolean;
  errorAr?: string;
}

export interface SheetTileRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const ART_STYLE_OPTIONS: readonly ArtStyleOption[] = [
  {
    id: 'gouache_storybook',
    labelAr: 'غواش قصصي يدوي (مميز)',
    directiveEn:
      'Distinctive boutique hand-painted matte gouache and colored-pencil storybook character illustration in the artistic tradition of Cartoon Saloon animated films, rich visible painterly brushstroke texture, subtle warm cotton-paper grain, expressive hand-drawn sepia ink linework with organic weight variation, warm sunlit rim lighting, completely original non-generic character design, zero flat corporate clip-art, zero 3D plastic, zero text, zero letters, zero watermarks.',
  },
  {
    id: 'paper_cutout',
    labelAr: 'قصاصات ورقية مجسّمة',
    directiveEn:
      'Tactile hand-crafted layered paper-cutout diorama character art with textured cotton cardstock layers, subtle natural paper shadows, artisanal Arab folk textile patterns, warm studio side lighting, charming editorial picture-book craft, zero generic flat vector clip-art, zero glossy 3D plastic, zero text, zero watermarks.',
  },
  {
    id: 'watercolor_ink',
    labelAr: 'ألوان مائية وحبر فني',
    directiveEn:
      'Expressive fine-art Mediterranean watercolor and warm walnut-ink storybook illustration, delicate translucent pigment washes, organic hand-sketched contours, warm sunlit highlights, timeless Arab illustrated novel character artistry, zero generic stock vector, zero text, zero watermarks.',
  },
  {
    id: 'otsimo_soft',
    labelAr: 'أسلوب Otsimo الكلاسيكي',
    directiveEn:
      "Modern flat-to-semi-flat vector character illustration in the visual style of Otsimo children's educational apps: smooth rounded geometric shapes, clean matte pastel shading, expressive dark brown eyes with catchlights, warm olive-tan Arab skin tone, calming sensory-friendly palette, crisp edges, zero text, zero letters, zero watermarks.",
  },
];

export const OTSIMO_STYLE_BIBLE_EN = ART_STYLE_OPTIONS[0].directiveEn;

export const ARABIC_CHARACTERS: readonly CharacterProfile[] = [
  {
    id: 'sami',
    nameAr: 'سامي',
    roleAr: 'بطل الألعاب',
    ageAr: '١٠ سنوات',
    category: 'children',
    shortDescAr:
      'بطل ألعاب عربي بشعر داكن مموّج كثيف وابتسامة واثقة، مصمّم بشبه ١٠٠٪ وجاهز للركض والقفز والمغامرة.',
    outfitAr:
      'قميص كاروهات أحمر وكحلي وأبيض بخطوط صفراء ناعمة وأزرار بيضاء بأكمام مطوية، مع بنطال جينز كحلي وحذاء رياضي أحمر وأبيض.',
    expressionAr: 'ابتسامة هادئة واثقة بوقفة بطل ألعاب احترافية على خلفية بيضاء نقية.',
    backdropHex: '#FFFFFF',
    accentHex: '#C82333',
    palette: [
      { nameAr: 'أحمر كاروهات', hex: '#C82333' },
      { nameAr: 'كحلي جينز', hex: '#1E2D45' },
      { nameAr: 'أبيض نقي', hex: '#FFFFFF' },
      { nameAr: 'أصفر خط الكاروهات', hex: '#E8C55A' },
    ],
    subjectPromptEn:
      'Full-body standing 3/4 2D game character sheet of a 10-year-old Arab boy named Sami with thick tousled dark brown-black wavy hair swept slightly forward on top and tapered sides, warm light-olive skin, straight expressive dark eyebrows, warm dark brown almond eyes, and a gentle confident smile; wearing a red, navy-blue, white, and thin yellow tartan plaid collared button-up shirt with crisp white buttons and sleeves rolled to the forearms, dark navy cuffed slim jeans, and red-and-white sporty low-top game sneakers.',
  },
  {
    id: 'boy',
    nameAr: 'آدم',
    roleAr: 'الولد المستكشف',
    ageAr: '٧ سنوات',
    category: 'children',
    shortDescAr:
      'طفل عربي فضولي بشعر مموّج حيوي وحقيبة استكشاف ببوصلة نحاسية، يعشق التجارب والطائرات الورقية.',
    outfitAr:
      'سترة صوفية محبوكة بلون الزعفران فوق قميص كريمي بأكمام مطوية وبنطال جينز نيلي وحذاء عنّابي.',
    expressionAr: 'يمسك بطائرة ورقية مطوية بابتسامة حماسية وعيون متألقة.',
    backdropHex: '#F7F4EC',
    accentHex: '#C98A2B',
    palette: [
      { nameAr: 'زعفراني محبوك', hex: '#D49A3A' },
      { nameAr: 'نيلي داكن', hex: '#344E6B' },
      { nameAr: 'عنّابي دافئ', hex: '#7C3238' },
      { nameAr: 'كريمي قطني', hex: '#F6F0E2' },
    ],
    subjectPromptEn:
      'Full-body standing 3/4 portrait of a lively 7-year-old Arab boy named Adam with expressive windswept dark wavy curls and a playful cowlick, warm olive skin, big lively dark brown eyes with hand-painted catchlights; wearing a textured mustard-saffron cable-knit sweater vest over a rolled-sleeve cream cotton shirt, cuffed deep indigo denim cargo trousers, burgundy-and-cream canvas high-top sneakers, and a small canvas crossbody explorer satchel with a brass compass charm, holding a folded cream paper airplane.',
  },
  {
    id: 'girl',
    nameAr: 'ليلى',
    roleAr: 'البنت الراوية',
    ageAr: '٦ سنوات',
    category: 'children',
    shortDescAr:
      'طفلة عربية مبدعة بضفائر كستنائية مربوطة بشرائط تركواز مطرّزة، تحب رسم الحكايات وتأليف القصص.',
    outfitAr:
      'فستان مريول بلون الرمان بتطريز عربي ناعم فوق بلوزة كريمية وليجنج برقوقي وحذاء خردلي برباط.',
    expressionAr: 'تحضن دفتر حكايات جلدي مصوّر وقلم تلوين تركواز بابتسامة مشرقة.',
    backdropHex: '#FAF3EC',
    accentHex: '#BC5346',
    palette: [
      { nameAr: 'رماني ترابي', hex: '#C05447' },
      { nameAr: 'تركواز الشريط', hex: '#4B9B8E' },
      { nameAr: 'برقوقي دافئ', hex: '#6E3254' },
      { nameAr: 'خردلي جلدي', hex: '#C98F3A' },
    ],
    subjectPromptEn:
      'Full-body standing 3/4 portrait of an imaginative 6-year-old Arab girl named Layla with rich chestnut-brown wavy hair styled in two charming braided loops tied with embroidered turquoise-and-gold woven ribbons, warm olive-tan skin, sparkling dark brown eyes and rosy cheeks; wearing a layered pomegranate-terracotta linen pinafore dress featuring delicate hand-stitched geometric Arab folk embroidery along the hem over a puffed-sleeve cream cotton blouse, deep plum-berry leggings, and cozy mustard-ochre lace-up ankle boots, holding an open leather-bound illustrated fairytale sketchbook and a turquoise colored pencil.',
  },
  {
    id: 'father',
    nameAr: 'كريم',
    roleAr: 'الأب المعماري',
    ageAr: '٣٥ سنة',
    category: 'parents',
    shortDescAr:
      'أب عربي حنون بنظارة دائرية أنيقة ولحية بنية مهذبة، يجمع بين الدفء العائلي وشغف الرسم الهندسي.',
    outfitAr:
      'جاكيت كتان بترولي داكن بأزرار خشبية فوق قميص مخطط كريمي وبنطال فحمي وحذاء جلدي بني.',
    expressionAr: 'يحمل مخططاً ورقياً ملفوفاً وكوب فخار دافئ بابتسامة هادئة ومطمئنة.',
    backdropHex: '#F3F5F4',
    accentHex: '#2F6872',
    palette: [
      { nameAr: 'بترولي كتان', hex: '#2F6872' },
      { nameAr: 'فحمي نيلي', hex: '#3D4859' },
      { nameAr: 'جلدي دافئ', hex: '#9E5C34' },
      { nameAr: 'كريمي مخطط', hex: '#F3E9D6' },
    ],
    subjectPromptEn:
      'Full-body standing 3/4 portrait of a charismatic, warm 35-year-old Arab father named Karim with tousled dark espresso hair, thin round vintage tortoiseshell eyeglasses, and a neatly sculpted warm dark brown beard and mustache; wearing a textured deep petrol-teal linen architect chore jacket with wooden buttons over a cream-and-ochre striped cotton Henley shirt, tailored charcoal-indigo trousers, and stitched cognac leather boots, holding a rolled craft-paper architectural scroll under one arm and a small glazed terracotta mug.',
  },
  {
    id: 'mother',
    nameAr: 'سلمى',
    roleAr: 'الأم المحجبة',
    ageAr: '٣٣ سنة',
    category: 'parents',
    shortDescAr:
      'أم عربية محجبة بإطلالة راقية بطبقات منسّقة ولمسة نباتية دافئة تعبّر عن الحنان والسكينة والذوق الأصيل.',
    outfitAr:
      'حجاب وردي طيني وبرقوقي بنقش نباتي ناعم مع فستان زمردي طويل محتشم وسترة كريمية محبوكة بأزرار خشبية.',
    expressionAr: 'تحمل سلة خوص مليئة بالنعناع والتين وكتاب قصص بابتسامة دافئة.',
    backdropHex: '#FAF3EE',
    accentHex: '#2B6E5B',
    palette: [
      { nameAr: 'زمردي صنوبري', hex: '#2C6A58' },
      { nameAr: 'وردي طيني', hex: '#C78A82' },
      { nameAr: 'شوفاني محبوك', hex: '#EFE5D0' },
      { nameAr: 'برقوقي ناعم', hex: '#7D5C75' },
    ],
    subjectPromptEn:
      'Full-body standing 3/4 portrait of a radiant, warm 33-year-old Arab hijabi mother named Salma wearing a gracefully draped modest layered terracotta-rose and dusty-plum woven scarf hijab with delicate hand-printed botanical border completely covering her hair and neck; wearing a flowing tailored deep emerald-pine ankle-length linen maxi dress fully covering her legs with embroidered cuffs, layered under a textured oat-cream knitted vest with wooden toggle clasps, and warm tan woven flat shoes, cradling a hand-woven palm basket with fresh green mint sprigs, figs, and a storybook.',
  },
];

export const EXPRESSION_OPTIONS: readonly ExpressionOption[] = [
  {
    id: 'happy_wave',
    labelAr: 'ترحيب وابتسامة',
    directiveEn: 'friendly joyful smile, warm welcoming posture with natural hand gesture',
  },
  {
    id: 'reading_learn',
    labelAr: 'القراءة والتعلم',
    directiveEn: 'engaged happy expression while holding an open illustrated storybook',
  },
  {
    id: 'celebrate',
    labelAr: 'تشجيع واحتفال',
    directiveEn: 'excited proud smile with both hands gently clapping in encouragement',
  },
  {
    id: 'curious_think',
    labelAr: 'تفكير وفضول',
    directiveEn: 'gentle curious expression with one finger resting near the chin while smiling softly',
  },
  {
    id: 'gentle_laugh',
    labelAr: 'ضحكة دافئة',
    directiveEn: 'warm lighthearted open smile with happy crinkles around the eyes and relaxed posture',
  },
];

export const BACKGROUND_OPTIONS: readonly BackgroundOption[] = [
  {
    id: 'pastel_solid',
    labelAr: 'ورق غواش دافئ',
    directiveEn:
      'Centered full figure with generous margin on a softly painted warm gouache paper background with subtle brushstroke wash.',
  },
  {
    id: 'pure_white',
    labelAr: 'خلفية بيضاء نقية',
    directiveEn:
      'Centered full figure isolated cleanly on a pure solid white (#FFFFFF) studio background for easy extraction.',
  },
  {
    id: 'classroom_soft',
    labelAr: 'فناء عربي مشمس',
    directiveEn:
      'Sunlit Mediterranean-Arab courtyard backdrop with subtle terracotta archway, potted olive plant, and soft dappled light.',
  },
  {
    id: 'transparent_cutout',
    labelAr: 'قص مفرّغ (PNG)',
    directiveEn:
      'Clean isolated character cutout with transparent background and crisp smooth edges, ready as an app sprite.',
  },
];

export const RESOLUTION_OPTIONS: readonly ImageResolution[] = ['1K', '2K', '4K'];
export const ASPECT_RATIO_OPTIONS: readonly ImageAspectRatio[] = ['3:4', '1:1', '4:3', '16:9'];

const VALID_TARGETS = new Set<string>(['sami', 'boy', 'girl', 'father', 'mother', 'family']);
const VALID_ART_STYLES = new Set<string>(ART_STYLE_OPTIONS.map((o) => o.id));
const VALID_EXPRESSIONS = new Set<string>(EXPRESSION_OPTIONS.map((o) => o.id));
const VALID_BACKGROUNDS = new Set<string>(BACKGROUND_OPTIONS.map((o) => o.id));
const VALID_RESOLUTIONS = new Set<string>(RESOLUTION_OPTIONS);
const VALID_ASPECT_RATIOS = new Set<string>(ASPECT_RATIO_OPTIONS);

export function filterCharacters(
  characters: readonly CharacterProfile[],
  filter: CharacterFilter,
): CharacterProfile[] {
  if (filter === 'all') {
    return [...characters];
  }
  return characters.filter((character) => character.category === filter);
}

export function getCharacterById(id: CharacterId): CharacterProfile {
  const found = ARABIC_CHARACTERS.find((character) => character.id === id);
  if (!found) {
    return ARABIC_CHARACTERS[0];
  }
  return found;
}

export function validateGenerationRequest(input: Partial<GenerationOptions>): ValidationResult {
  if (!input.targetId || !VALID_TARGETS.has(input.targetId)) {
    return { valid: false, errorAr: 'يرجى اختيار شخصية صالحة للتوليد.' };
  }
  if (input.artStyleId && !VALID_ART_STYLES.has(input.artStyleId)) {
    return { valid: false, errorAr: 'يرجى اختيار أسلوب فني صالح.' };
  }
  if (!input.expressionId || !VALID_EXPRESSIONS.has(input.expressionId)) {
    return { valid: false, errorAr: 'يرجى اختيار تعبير وجه صالح.' };
  }
  if (!input.backgroundId || !VALID_BACKGROUNDS.has(input.backgroundId)) {
    return { valid: false, errorAr: 'يرجى اختيار نمط خلفية صالح.' };
  }
  if (!input.resolution || !VALID_RESOLUTIONS.has(input.resolution)) {
    return { valid: false, errorAr: 'دقة الصورة المدعومة في Nano Banana 3 هي 1K أو 2K أو 4K فقط.' };
  }
  if (!input.aspectRatio || !VALID_ASPECT_RATIOS.has(input.aspectRatio)) {
    return { valid: false, errorAr: 'نسبة الأبعاد المختارة غير مدعومة.' };
  }
  if (input.customNote && input.customNote.trim().length > 240) {
    return { valid: false, errorAr: 'الملاحظة الإضافية يجب ألا تتجاوز ٢٤٠ حرفاً.' };
  }
  return { valid: true };
}

export function buildNanoBananaPrompt(options: GenerationOptions): string {
  const artStyle =
    ART_STYLE_OPTIONS.find((item) => item.id === options.artStyleId) ?? ART_STYLE_OPTIONS[0];
  const expression =
    EXPRESSION_OPTIONS.find((item) => item.id === options.expressionId) ?? EXPRESSION_OPTIONS[0];
  const background =
    BACKGROUND_OPTIONS.find((item) => item.id === options.backgroundId) ?? BACKGROUND_OPTIONS[0];

  const subjectSegment =
    options.targetId === 'family'
      ? 'Full-body group portrait of a cohesive Arab family of four on a sunlit terracotta archway courtyard: a charismatic 35-year-old bearded Arab father wearing round tortoiseshell eyeglasses and a deep petrol-teal linen chore jacket over a striped shirt, a radiant 33-year-old Arab hijabi mother wearing a draped terracotta-rose and dusty-plum botanical hijab with a deep emerald linen maxi dress and oat-cream vest carrying a woven basket, a lively 7-year-old Arab boy with tousled dark curls in a mustard-saffron knitted vest and indigo trousers holding a paper airplane, and an imaginative 6-year-old Arab girl with braided hair loops and turquoise ribbons in a pomegranate-terracotta embroidered pinafore dress holding an illustrated sketchbook.'
      : getCharacterById(options.targetId).subjectPromptEn;

  const trimmedNote = options.customNote?.trim();
  const customSegment = trimmedNote ? `Additional custom art direction: ${trimmedNote}.` : '';

  return [
    artStyle.directiveEn,
    subjectSegment,
    `Pose and facial expression: ${expression.directiveEn}.`,
    background.directiveEn,
    customSegment,
  ]
    .filter(Boolean)
    .join(' ');
}

export function computeFamilySheetLayout(
  canvasWidth: number,
  canvasHeight: number,
  tileCount: number,
  showHeader: boolean,
): SheetTileRect[] {
  if (tileCount <= 0 || canvasWidth <= 0 || canvasHeight <= 0) {
    return [];
  }

  const outerPad = Math.round(canvasWidth * 0.04);
  const gap = Math.round(canvasWidth * 0.022);
  const headerReserve = showHeader ? Math.round(canvasHeight * 0.16) : outerPad;
  const bottomReserve = Math.round(canvasHeight * 0.09);

  const usableWidth = canvasWidth - outerPad * 2 - gap * (tileCount - 1);
  const tileWidth = Math.floor(usableWidth / tileCount);
  const tileHeight = Math.max(120, canvasHeight - headerReserve - bottomReserve);

  const rects: SheetTileRect[] = [];
  for (let i = 0; i < tileCount; i++) {
    rects.push({
      x: outerPad + i * (tileWidth + gap),
      y: headerReserve,
      width: tileWidth,
      height: tileHeight,
    });
  }
  return rects;
}
