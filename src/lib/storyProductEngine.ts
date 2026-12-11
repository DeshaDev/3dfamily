export type ProductTemplateId =
  | 'golden-apple'
  | 'honesty-secret'
  | 'clean-teeth'
  | 'sharing-joy'
  | 'custom-topic';

export type OfferTierId = 'story_plus_game' | 'story_only' | 'bundle_three';

export type ChildGender = 'boy' | 'girl';

export type MarketCurrencyId = 'SAR' | 'AED' | 'EGP' | 'USD';

export type PaymentStatus = 'paid' | 'credit_redeemed' | 'demo_preview';

export type StorySource = 'ai' | 'template' | 'fallback_timeout' | 'fallback_error';

export interface MarketCurrency {
  id: MarketCurrencyId;
  code: MarketCurrencyId;
  labelAr: string;
  regionAr: string;
  stripeCurrency: string;
  prices: Record<OfferTierId, { amount: number; minorUnits: number; formattedAr: string }>;
  upgradeGamePrice: { amount: number; minorUnits: number; formattedAr: string };
}

export const MARKET_CURRENCIES: readonly MarketCurrency[] = [
  {
    id: 'SAR',
    code: 'SAR',
    labelAr: 'السعودية (ر.س)',
    regionAr: 'السوق السعودي',
    stripeCurrency: 'sar',
    prices: {
      story_plus_game: { amount: 39, minorUnits: 3900, formattedAr: '39 ر.س' },
      story_only: { amount: 25, minorUnits: 2500, formattedAr: '25 ر.س' },
      bundle_three: { amount: 82, minorUnits: 8200, formattedAr: '82 ر.س' },
    },
    upgradeGamePrice: { amount: 14, minorUnits: 1400, formattedAr: '14 ر.س' },
  },
  {
    id: 'AED',
    code: 'AED',
    labelAr: 'الإمارات (د.إ)',
    regionAr: 'السوق الإماراتي',
    stripeCurrency: 'aed',
    prices: {
      story_plus_game: { amount: 39, minorUnits: 3900, formattedAr: '39 د.إ' },
      story_only: { amount: 25, minorUnits: 2500, formattedAr: '25 د.إ' },
      bundle_three: { amount: 82, minorUnits: 8200, formattedAr: '82 د.إ' },
    },
    upgradeGamePrice: { amount: 14, minorUnits: 1400, formattedAr: '14 د.إ' },
  },
  {
    id: 'EGP',
    code: 'EGP',
    labelAr: 'مصر (ج.م)',
    regionAr: 'تسعير محلي لمصر',
    stripeCurrency: 'egp',
    prices: {
      story_plus_game: { amount: 199, minorUnits: 19900, formattedAr: '199 ج.م' },
      story_only: { amount: 129, minorUnits: 12900, formattedAr: '129 ج.م' },
      bundle_three: { amount: 419, minorUnits: 41900, formattedAr: '419 ج.م' },
    },
    upgradeGamePrice: { amount: 70, minorUnits: 7000, formattedAr: '70 ج.م' },
  },
  {
    id: 'USD',
    code: 'USD',
    labelAr: 'دولي ($ USD)',
    regionAr: 'التسعير الدولي',
    stripeCurrency: 'usd',
    prices: {
      story_plus_game: { amount: 11.99, minorUnits: 1199, formattedAr: '$11.99' },
      story_only: { amount: 7.99, minorUnits: 799, formattedAr: '$7.99' },
      bundle_three: { amount: 24.99, minorUnits: 2499, formattedAr: '$24.99' },
    },
    upgradeGamePrice: { amount: 4.0, minorUnits: 400, formattedAr: '$4.00' },
  },
];

export interface ChildProfile {
  name: string;
  age: number;
  gender: ChildGender;
  interest: string;
  avatarUrl: string;
  avatarLabel: string;
  hasCustomPhoto: boolean;
  /** True when the child's photo was genuinely transformed to a 2.5D character on the server */
  hasCharacter25d?: boolean;
  character25dUrl?: string;
}

export interface ProductTemplate {
  id: ProductTemplateId;
  codeAr: string;
  categoryAr: string;
  durationAr: string;
  ageRange: readonly [number, number];
  titleTemplateAr: string;
  defaultTitleAr: string;
  parentRequestAr: string;
  storySummaryAr: string;
  gameSummaryAr: string;
  outcomeAr: string;
  defaultGoalAr: string;
  gameType: 'fruit_sort' | 'honesty_choices' | 'teeth_steps' | 'sharing_garden' | 'custom_scenarios';
  assessmentDisclaimerAr: string;
  relatedCustomIdeas: readonly {
    titleAr: string;
    goalAr: string;
    baseTemplateId: ProductTemplateId;
    idealAgeRange: readonly [number, number];
  }[];
  parentDinnerPromptsAr: readonly string[];
}

export interface OfferTier {
  id: OfferTierId;
  titleAr: string;
  paymentTypeAr: string;
  priceUsd: number;
  priceLabelAr: string;
  includesGame: boolean;
  creditsGranted: number;
  recommended?: boolean;
  isSecondaryBundle?: boolean;
  summaryAr: string;
  perksAr: readonly string[];
}

export interface StoryBranchChoice {
  id: 'a' | 'b';
  labelAr: string;
  outcomeLineAr: string;
  branchEndingAr?: string;
}

export interface PersonalizedStoryPage {
  pageNumber: number;
  headingAr: string;
  bodyAr: string;
  /** Strictly for Parent Guide (Summary tab) — NEVER displayed in the child's story reader */
  parentDesignNoteAr: string;
  /** Visual description used when generating child-in-scene illustrations */
  scenePromptEn: string;
  choices?: readonly StoryBranchChoice[];
}

export interface CustomGameScenario {
  id: string;
  situationAr: string;
  options: readonly {
    id: string;
    labelAr: string;
    isBest: boolean;
    feedbackAr: string;
  }[];
}

export interface ParentSummaryPayload {
  summaryAr: string;
  dinnerPromptsAr: readonly string[];
  assessmentDisclaimerAr: string;
}

export interface PurchasedExperience {
  id: string;
  accessToken: string;
  profileKey?: string;
  orderId?: string;
  paymentStatus: PaymentStatus;
  currency: MarketCurrencyId;
  amountFormatted: string;
  productId: ProductTemplateId;
  offerId: OfferTierId;
  includesGame: boolean;
  titleAr: string;
  learningGoalAr: string;
  isCustomPersonalized: boolean;
  /** Explicit provenance so the parent is ALWAYS told if AI timed out and fell back to the template engine */
  storySource: StorySource;
  storySourceNoteAr?: string;
  /** When true, ExperiencePlayerModal automatically renders child-in-scene illustrations */
  autoGenerateChildScenes?: boolean;
  child: ChildProfile;
  createdAt: string;
  shareUrlPath: string;
  /** Custom AI-generated or goal-specific story pages stored permanently in DB */
  storyPages: readonly PersonalizedStoryPage[];
  /** Custom AI-generated or goal-specific game scenarios when topic is customized */
  customScenarios?: readonly CustomGameScenario[];
  /** Per-page generated illustrations featuring the child's character inside the scene */
  pageSceneUrls: Record<string, string>;
  /** Saved high-quality Arabic narration WAV URLs per page */
  pageAudioUrls: Record<string, string>;
  parentSummary: ParentSummaryPayload;
  completedStory: boolean;
  completedGame: boolean;
  gameScore?: number;
  gameMaxScore?: number;
  chosenStoryBranch?: 'a' | 'b';
}

export const PRODUCT_TEMPLATES: readonly ProductTemplate[] = [
  {
    id: 'golden-apple',
    codeAr: 'منتج ٠١',
    categoryAr: 'التغذية',
    durationAr: '١٠ دقائق',
    ageRange: [4, 9],
    titleTemplateAr: 'مغامرة التفاحة السحرية مع {name}',
    defaultTitleAr: 'مغامرة التفاحة السحرية',
    parentRequestAr: 'أريد تعليم طفلي لماذا نأكل الفواكه المتنوعة ونختار الماء بدل السكاكر.',
    storySummaryAr:
      'ينطلق الطفل في بستان دافئ لاكتشاف أهمية الفواكه الطازجة والماء كجزء من الغذاء اليومي المتوازن.',
    gameSummaryAr: 'يفرز الفواكه والأطعمة اليومية ويختار وجبة خفيفة متوازنة مع كوب ماء.',
    outcomeAr: 'يتعرف الطفل على الفواكه المتنوعة والفرق بين الوجبة الخفيفة الطازجة والأطعمة عالية السكر المضاف.',
    defaultGoalAr: 'فهم دور التفاح والفواكه المتنوعة والماء ضمن غذاء يومي متوازن',
    gameType: 'fruit_sort',
    assessmentDisclaimerAr:
      'تعكس نتيجة اللعبة قدرة الطفل على التمييز بين خيارات الطعام داخل النشاط، وهي نقطة بداية عملية لتجربة تذوّق الفواكه معاً في البيت.',
    relatedCustomIdeas: [
      {
        titleAr: 'عدم الإسراف في الطعام واحترام النعمة',
        goalAr: 'أريد تعليم طفلي عدم الإسراف في الطعام وأخذ الكمية التي يأكلها فقط',
        baseTemplateId: 'custom-topic',
        idealAgeRange: [5, 11],
      },
      {
        titleAr: 'لماذا نختار الماء بدل المشروبات المحلّاة؟',
        goalAr: 'تعويد الطفل على شرب الماء بانتظام وتقليل العصائر والمشروبات عالية السكر المضاف',
        baseTemplateId: 'custom-topic',
        idealAgeRange: [4, 9],
      },
      {
        titleAr: 'تذوّق الخضروات الملونة بدون تردد',
        goalAr: 'تشجيع الطفل على تجربة أنواع جديدة من الخضروات ضمن وجبته اليومية',
        baseTemplateId: 'custom-topic',
        idealAgeRange: [4, 8],
      },
    ],
    parentDinnerPromptsAr: [
      'دع طفلك يختار بنفسه نوع فاكهة طازجة يضيفه إلى وجبته الخفيفة غداً مع كوب ماء.',
      'اسأله أثناء تجهيز الطعام: ما الألوان الطبيعية التي نراها اليوم على المائدة؟',
    ],
  },
  {
    id: 'honesty-secret',
    codeAr: 'منتج ٠٢',
    categoryAr: 'القيم والسلوك',
    durationAr: '٨ دقائق',
    ageRange: [5, 12],
    titleTemplateAr: 'سر الأمانة مع {name}',
    defaultTitleAr: 'سر الأمانة مع سامي',
    parentRequestAr: 'أريد تعليم طفلي الأمانة والصدق في المواقف اليومية.',
    storySummaryAr:
      'يجد الطفل حقيبة ليست له في الحديقة. ماذا يفعل؟ تبدأ المغامرة وتتغير نهايتها بناءً على قراره.',
    gameSummaryAr:
      'مواقف يومية يختار فيها الطفل التصرف الصادق مثل إعادة ما ليس له والاعتراف بالخطأ.',
    outcomeAr: 'يناقش الطفل معنى الأمانة من خلال مواقف ملموسة، بدل الاكتفاء بسماع موعظة مباشرة.',
    defaultGoalAr: 'تطبيق الأمانة وإعادة الأشياء لأصحابها وقول الصدق حتى عند الخطأ',
    gameType: 'honesty_choices',
    assessmentDisclaimerAr:
      'ملاحظة تربوية مهمة: تقيس درجة اللعبة إجابات الطفل على مواقف افتراضية داخل النشاط لفتح باب الحوار، ولا تُعدّ قياساً مباشراً لسلوكه الحقيقي في الواقع.',
    relatedCustomIdeas: [
      {
        titleAr: 'الاعتراف بالخطأ بشجاعة وهدوء',
        goalAr: 'مساعدة الطفل على قول الحقيقة عند كسر شيء أو الخطأ دون خوف من العقاب المبالغ فيه',
        baseTemplateId: 'custom-topic',
        idealAgeRange: [5, 11],
      },
      {
        titleAr: 'الوفاء بالوعد الصغير مع الأهل والأصدقاء',
        goalAr: 'فهم قيمة الالتزام بالكلمة والوعد البسيط في اللعب والبيت',
        baseTemplateId: 'custom-topic',
        idealAgeRange: [6, 12],
      },
      {
        titleAr: 'المشاركة العادلة وتبادل الأدوار',
        goalAr: 'تعلّم تبادل الأدوار واللعب بروح جميلة دون شجار',
        baseTemplateId: 'sharing-joy',
        idealAgeRange: [4, 9],
      },
    ],
    parentDinnerPromptsAr: [
      'احكِ لطفلك موقفاً حقيقياً أعدتَ فيه شيئاً لصاحبه أو قلت الصدق فيه، واسأله كيف شعر بطل القصة.',
      'عندما يعترف طفلك بخطأ صغير هذا الأسبوع، اشكر صدقه أولاً قبل مناقشة كيفية إصلاح الخطأ.',
    ],
  },
  {
    id: 'clean-teeth',
    codeAr: 'منتج ٠٣',
    categoryAr: 'العادات الصحية',
    durationAr: '١١ دقيقة',
    ageRange: [4, 9],
    titleTemplateAr: 'مغامرة الأسنان النظيفة مع {name}',
    defaultTitleAr: 'مغامرة الأسنان النظيفة',
    parentRequestAr: 'أريد أن يتعلم طفلي تنظيف أسنانه بانتظام وبدون عناد.',
    storySummaryAr:
      'ينطلق بطل القصة لإنقاذ مدينة الأسنان اللؤلؤية من بقايا الطعام والسكر بمساعدة الفرشاة الشجاعة.',
    gameSummaryAr: 'ترتيب خطوات تنظيف الأسنان بالترتيب الصحيح لمدة دقيقتين صباحاً ومساءً.',
    outcomeAr: 'يتذكر الطفل خطوات تنظيف الأسنان الأربعة ويربطها بقصة محببة قبل النوم.',
    defaultGoalAr: 'الالتزام بتنظيف الأسنان مرتين يومياً بالخطوات الصحيحة لمدة دقيقتين',
    gameType: 'teeth_steps',
    assessmentDisclaimerAr:
      'يقيس النشاط تذكّر الطفل لترتيب خطوات التنظيف الصحيحة؛ ويتحول إلى عادة فعلية بالمرافقة اللطيفة صباحاً وقبل النوم.',
    relatedCustomIdeas: [
      {
        titleAr: 'روتين النوم الهادئ في الموعد المحدد',
        goalAr: 'تسهيل الاستعداد للنوم بهدوء بعد تنظيف الأسنان وقراءة قصة قصيرة',
        baseTemplateId: 'custom-topic',
        idealAgeRange: [4, 8],
      },
      {
        titleAr: 'غسل اليدين بالماء والصابون قبل الأكل',
        goalAr: 'تذكّر غسل اليدين جيداً بعد اللعب وقبل تناول الطعام',
        baseTemplateId: 'custom-topic',
        idealAgeRange: [4, 9],
      },
      {
        titleAr: 'مغامرة التفاحة السحرية والغذاء المتوازن',
        goalAr: 'فهم دور التفاح والفواكه المتنوعة والماء ضمن غذاء يومي متوازن',
        baseTemplateId: 'golden-apple',
        idealAgeRange: [4, 9],
      },
    ],
    parentDinnerPromptsAr: [
      'قبل النوم الليلة، اجعل طفلك يذكر خطوات التنظيف الأربعة بصوت عالٍ أثناء ضبط مؤقّت دقيقتين.',
      'راقب معه الالتزام لمدة ٣ أيام متتالية واحتفلا بانتظام العادة دون ضغط.',
    ],
  },
  {
    id: 'sharing-joy',
    codeAr: 'منتج ٠٤',
    categoryAr: 'المهارات الاجتماعية',
    durationAr: '١٢ دقيقة',
    ageRange: [4, 10],
    titleTemplateAr: '{name} {verbLearn} المشاركة',
    defaultTitleAr: 'ليلى تتعلم المشاركة',
    parentRequestAr: 'أريد تعليم طفلي المشاركة وتبادل الأدوار مع الإخوة والأصدقاء.',
    storySummaryAr:
      'قصة تدور حول لعبة قطار واحدة في الفناء المشمس، واكتشاف حلول عادلة للعب المشترك.',
    gameSummaryAr:
      'مواقف لعب مشترك يختار فيها الطفل طرقاً عادلة لتبادل الأدوار والتعاون.',
    outcomeAr: 'يتعرف الطفل على حلول عملية لتبادل الأدوار يدرك من خلالها أن المشاركة لا تُفقده لعبته.',
    defaultGoalAr: 'تبادل الأدوار بهدوء والاستمتاع باللعب المشترك مع الإخوة والأصدقاء',
    gameType: 'sharing_garden',
    assessmentDisclaimerAr:
      'تُظهر النتيجة اختيارات الطفل في مواقف لعب افتراضية؛ والممارسة الهادئة لقاعدة «دوري ثم دورك» في البيت هي ما يرسّخ المهارة فعلياً.',
    relatedCustomIdeas: [
      {
        titleAr: 'الاستئذان واحترام أغراض الآخرين',
        goalAr: 'تعلّم الاستئذان بلطف قبل أخذ ألعاب أو أدوات الإخوة والأصدقاء',
        baseTemplateId: 'custom-topic',
        idealAgeRange: [4, 10],
      },
      {
        titleAr: 'الترحيب بصديق جديد وكسر الخجل',
        goalAr: 'تشجيع الطفل على دعوة صديق جديد للعب والتعامل معه بلطف',
        baseTemplateId: 'custom-topic',
        idealAgeRange: [5, 10],
      },
      {
        titleAr: 'سر الأمانة والصدق في اللعب',
        goalAr: 'تطبيق الأمانة وإعادة الأشياء لأصحابها وقول الصدق حتى عند الخطأ',
        baseTemplateId: 'honesty-secret',
        idealAgeRange: [5, 12],
      },
    ],
    parentDinnerPromptsAr: [
      'اسأل طفلك: ما اللعبة التي تحب أن تجرّب فيها قاعدة «دوري ثم دورك» مع أخيك أو صديقك هذا الأسبوع؟',
      'عندما يشارك طفلك لعبته باختياره، صف له الأثر الإيجابي الذي رآه على وجه صديقه.',
    ],
  },
  {
    id: 'custom-topic',
    codeAr: 'موضوع خاص',
    categoryAr: 'تخصيص كامل',
    durationAr: '١٠ دقائق',
    ageRange: [4, 12],
    titleTemplateAr: 'مغامرة {name} الخاصة',
    defaultTitleAr: 'اصنع موضوعاً جديداً لطفلك',
    parentRequestAr: 'اكتب أي هدف تربوي أو عادة يومية تريد بناء قصة ولعبة كاملة حولها.',
    storySummaryAr:
      'نؤلف قصة جديدة من ٤ صفحات ومواقف لعب مخصصة بالكامل لهدفك التربوي ضمن ضوابط محتوى آمن للأطفال.',
    gameSummaryAr: '٤ مواقف تفاعلية مكتوبة خصيصاً للهدف الذي أدخلته مع تغذية راجعة تربوية دقيقة.',
    outcomeAr: 'تجربة فريدة تعالج الموقف اليومي الذي يهم أسرتك الآن دون التقيد بقالب واحد.',
    defaultGoalAr: 'أريد تعليم طفلي عدم الإسراف في الطعام وأخذ الكمية التي يأكلها فقط',
    gameType: 'custom_scenarios',
    assessmentDisclaimerAr:
      'تقيس اللعبة فهم الطفل للمواقف المقترحة داخل النشاط، ونوصي بربطها بموقف واقعي بسيط في المنزل خلال نفس اليوم.',
    relatedCustomIdeas: [
      {
        titleAr: 'سر الأمانة والصدق',
        goalAr: 'تطبيق الأمانة وإعادة الأشياء لأصحابها وقول الصدق حتى عند الخطأ',
        baseTemplateId: 'honesty-secret',
        idealAgeRange: [5, 12],
      },
      {
        titleAr: 'مغامرة الأسنان النظيفة',
        goalAr: 'الالتزام بتنظيف الأسنان مرتين يومياً بالخطوات الصحيحة لمدة دقيقتين',
        baseTemplateId: 'clean-teeth',
        idealAgeRange: [4, 9],
      },
      {
        titleAr: 'تعلّم المشاركة وتبادل الأدوار',
        goalAr: 'تبادل الأدوار بهدوء والاستمتاع باللعب المشترك مع الإخوة والأصدقاء',
        baseTemplateId: 'sharing-joy',
        idealAgeRange: [4, 10],
      },
    ],
    parentDinnerPromptsAr: [
      'اسأل طفلك عن اللحظة التي أعجبته أكثر في القصة وكيف يمكن تطبيقها اليوم في البيت.',
      'اجعل التطبيق العملي خطوة صغيرة وممتعة دون لوم أو وعظ طويل.',
    ],
  },
];

/**
 * Pricing offers ordered per product review:
 * 1) "قصة + لعبة تفاعلية" FIRST as the clear primary offer
 * 2) "قصة مخصصة" second as the lighter single-purchase option
 * 3) "٣ تجارب مخصصة" marked as secondary optional savings add-on (~30% savings)
 */
export const PRICING_OFFERS: readonly OfferTier[] = [
  {
    id: 'story_plus_game',
    titleAr: 'قصة + لعبة تفاعلية',
    paymentTypeAr: 'العرض الأساسي · شراء مرة واحدة',
    priceUsd: 11.99,
    priceLabelAr: '$11.99',
    includesGame: true,
    creditsGranted: 1,
    recommended: true,
    summaryAr: 'التجربة الكاملة: قصة مخصصة من ٤ مشاهد بالصوت العربي + لعبة تفاعلية + ملخص ولي الأمر.',
    perksAr: [
      'قصة من ٤ صفحات بمشهد بصري مختلف لكل صفحة (مع خيار تحويل صورة طفلك لشخصية 2.5D)',
      'صوت راوٍ عربي محفوظ يعمل بجودة ثابتة على جميع الأجهزة',
      'لعبة تعليمية مرتبطة بالهدف التربوي + رابط محفوظ يعمل من أي هاتف أو متصفح',
    ],
  },
  {
    id: 'story_only',
    titleAr: 'قصة مخصصة',
    paymentTypeAr: 'شراء مرة واحدة',
    priceUsd: 7.99,
    priceLabelAr: '$7.99',
    includesGame: false,
    creditsGranted: 1,
    summaryAr: 'قصة تفاعلية باسم طفلك من ٤ مشاهد مصوّرة بالصوت العربي وملخص لولي الأمر.',
    perksAr: [
      'قصة مخصصة لهدفك التربوي بـ ٤ مشاهد مختلفة وقرار يغيّر النهاية',
      'تسجيل صوتي عربي محفوظ للصفحات + ملف الطفل محفوظ للطلبات القادمة',
      'رابط خاص يعمل على أي جهاز مع إمكانية إضافة اللعبة لاحقاً',
    ],
  },
  {
    id: 'bundle_three',
    titleAr: '٣ تجارب مخصصة',
    paymentTypeAr: 'عرض اختياري · وفّر نحو ٣٠٪',
    priceUsd: 24.99,
    priceLabelAr: '$24.99',
    includesGame: true,
    creditsGranted: 3,
    isSecondaryBundle: true,
    summaryAr: 'بعد أن ترى قيمة التجربة الأولى، وفّر ٣٠٪ بباقة ٣ تجارب كاملة (قصة + لعبة) بدون اشتراك.',
    perksAr: [
      '٣ تجارب كاملة (قصة + لعبة) بتوفير نحو ٣٠٪ مقارنة بالشراء الفردي',
      'تختار موضوع كل تجربة جديدة وقتما تحتاجها بدون تاريخ انتهاء شهري',
      'شخصية طفلك 2.5D محفوظة جاهزة لاستخدامها مباشرة في كل تجربة',
    ],
  },
];

export const FLAGSHIP_STORE_PRODUCTS: readonly ProductTemplate[] = PRODUCT_TEMPLATES.filter(
  (p) => p.id !== 'custom-topic',
);

export function getCurrencyById(id?: string | null): MarketCurrency {
  return MARKET_CURRENCIES.find((c) => c.id === id) ?? MARKET_CURRENCIES[0];
}

export function getOfferPriceForCurrency(offerId: OfferTierId, currencyId: MarketCurrencyId) {
  const currency = getCurrencyById(currencyId);
  return currency.prices[offerId];
}

export function getProductById(id: ProductTemplateId): ProductTemplate {
  return PRODUCT_TEMPLATES.find((p) => p.id === id) ?? PRODUCT_TEMPLATES[0];
}

export function getOfferById(id: OfferTierId): OfferTier {
  return PRICING_OFFERS.find((o) => o.id === id) ?? PRICING_OFFERS[0];
}

export function isGoalCustomized(productId: ProductTemplateId, learningGoal: string): boolean {
  if (productId === 'custom-topic') return true;
  const trimmed = learningGoal.trim();
  if (!trimmed) return false;
  const defaultGoal = getProductById(productId).defaultGoalAr.trim();
  return normalizeArabicText(trimmed) !== normalizeArabicText(defaultGoal);
}

function normalizeArabicText(str: string): string {
  return str
    .replace(/[\u064B-\u0652]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const DISALLOWED_TOPIC_PATTERNS: readonly RegExp[] = [
  /(?<![\p{L}])(?:[وبلكف]?ال)?(?:عنف|سلاح|اسلحه|قتل|دماء|انتحار|مخدرات|كحول|قمار|كراهيه|ارهاب)(?![\p{L}])/iu,
  /\b(?:violence|weapon|kill|suicide|drug|gambling|hate|explicit|nsfw)\b/i,
  /(?:تشخيص طبي|علاج دوائي|دواء للاكتئاب|وصفه طبيه)/iu,
];

export function validateEducationalTopic(goalText: string): {
  allowed: boolean;
  reasonAr?: string;
} {
  const clean = goalText.trim();
  if (clean.length < 6) {
    return {
      allowed: false,
      reasonAr: 'يرجى كتابة هدف تربوي واضح (٦ أحرف على الأقل) لنبني حوله القصة واللعبة.',
    };
  }
  if (clean.length > 200) {
    return {
      allowed: false,
      reasonAr: 'يرجى اختصار الهدف التربوي إلى ٢٠٠ حرف كحد أقصى.',
    };
  }
  const normalized = normalizeArabicText(clean);
  for (const pattern of DISALLOWED_TOPIC_PATTERNS) {
    if (pattern.test(normalized) || pattern.test(clean)) {
      return {
        allowed: false,
        reasonAr:
          'المنصة مخصّصة للموضوعات التربوية الآمنة للأطفال فقط (القيم، العادات اليومية، التغذية المتوازنة، والمهارات الاجتماعية) ولا تقدّم محتوى غير ملائم أو تشخيصات طبية.',
      };
    }
  }
  return { allowed: true };
}

export function formatProductTitleForChild(
  product: ProductTemplate,
  child: Pick<ChildProfile, 'name' | 'gender'>,
  customGoal?: string,
): string {
  const cleanName = child.name.trim() || (child.gender === 'girl' ? 'ليلى' : 'سامي');
  const verbLearn = child.gender === 'girl' ? 'تتعلم' : 'يتعلم';

  if (customGoal && isGoalCustomized(product.id, customGoal)) {
    const shortTopic = extractShortTopicPhrase(customGoal);
    if (shortTopic) {
      return `مغامرة ${cleanName}: ${shortTopic}`;
    }
  }

  return product.titleTemplateAr
    .replace('{name}', cleanName)
    .replace('{verbLearn}', verbLearn);
}

export function extractShortTopicPhrase(goal: string): string {
  const cleaned = goal
    .trim()
    .replace(/^أريد أن أعلّم (ابني|ابنتي|طفلي)\s+/u, '')
    .replace(/^أريد تعليم (ابني|ابنتي|طفلي)\s+/u, '')
    .replace(/^أريد أن يتعلم (ابني|طفلي)\s+/u, '')
    .replace(/^أريد أن تتعلم (ابنتي|طفلتي)\s+/u, '')
    .replace(/^تعليم (الطفل|طفلي|ابني|ابنتي)\s+/u, '')
    .replace(/^مساعدة الطفل على\s+/u, '')
    .replace(/^تشجيع الطفل على\s+/u, '')
    .replace(/^تعويد الطفل على\s+/u, '')
    .trim();
  const words = cleaned.split(/\s+/).filter(Boolean).slice(0, 6);
  return words.join(' ');
}

function buildFoodWasteCustomStory(
  child: ChildProfile,
  goal: string,
  chosenBranch?: 'a' | 'b',
): PersonalizedStoryPage[] {
  const name = child.name.trim() || (child.gender === 'girl' ? 'ليلى' : 'سامي');
  const isGirl = child.gender === 'girl';
  const interest = child.interest.trim() || (isGirl ? 'الرسم والقصص' : 'كرة القدم والمغامرة');
  const endingNote =
    chosenBranch === 'b'
      ? `حفظ${isGirl ? 'ت' : ''} ${name} باقي الطعام النظيف في علبة محكمة للغد، فشعر${isGirl ? 'ت' : ''} بالرضا لأن أي لقمة طيبة لم تُهدر.`
      : `وضع${isGirl ? 'ت' : ''} ${name} في طبق${isGirl ? 'ها' : 'ه'} الكمية المناسبة فقط، ولما شعر${isGirl ? 'ت' : ''} بالجوع لاحقاً أضاف${isGirl ? 'ت' : ''} القليل دون أن يتبقى شيء في الطبق.`;

  return [
    {
      pageNumber: 1,
      headingAr: `مائدة الغداء الكبيرة وأمنية ${name}`,
      bodyAr: `عاد${isGirl ? 'ت' : ''} ${name} (${child.age} سنوات) من اللعب بـ«${interest}» جائع${isGirl ? 'ة' : 'اً'} جداً. كانت على المائدة أصناف كثيرة لذيذة: أرز دافئ، خضروات طازجة، وشرائح تفاح. ملأ${isGirl ? 'ت' : ''} ${name} الطبق حتى امتلأ عن آخره قبل أن ${isGirl ? 'تتذوق' : 'يتذوق'} أول لقمة!`,
      parentDesignNoteAr: `ملاحظة لولي الأمر — الهدف: ${goal}. عرض موقف يومي مألوف على المائدة دون لوم.`,
      scenePromptEn:
        'Warm 2.5D storybook illustration of a cozy sunny Arab family dining table with bowls of rice, fresh vegetables, and sliced apples, inviting atmosphere, no text',
    },
    {
      pageNumber: 2,
      headingAr: 'رحلة اللقمة قبل أن تصل إلى الطبق',
      bodyAr: `بعد عدة لقيمات شبع${isGirl ? 'ت' : ''} ${name}، وبقي نصف الطبق كما هو. جلس${isGirl ? 'ت' : ''} بجانب الجد الذي حكى ل${isGirl ? 'ها' : 'ه'} بهدوء كيف يسقي المزارع الأرض شهوراً، ويعتني بالشجر، ثم يُطهى الطعام بحب ليصل إلى مائدتنا. فهم${isGirl ? 'ت' : ''} ${name} أن تقدير الطعام يبدأ بأخذ ما يكفي بطننا فقط.`,
      parentDesignNoteAr: 'ربط عدم الإسراف بتقدير الجهد والنعمة بأسلوب قصصي دافئ بعيد عن الترهيب.',
      scenePromptEn:
        'Warm 2.5D storybook illustration of a sunlit farm garden and kitchen showing fresh harvest apples and grains being lovingly prepared, gentle golden sunlight, no text',
    },
    {
      pageNumber: 3,
      headingAr: `قرار ${name} على العشاء`,
      bodyAr: `في المساء، اجتمعت العائلة حول طاولة العشاء وفي منتصفها طبق فواكه وطعام شهي. نظر${isGirl ? 'ت' : ''} ${name} إلى طبق${isGirl ? 'ها' : 'ه'} الفارغ وفكّر${isGirl ? 'ت' : ''}: ما الطريقة الأذكى لعدم إهدار الطعام اليوم؟`,
      parentDesignNoteAr: 'إشراك الطفل في اختيار سلوك عملي قابل للتطبيق مباشرة على المائدة.',
      scenePromptEn:
        'Warm 2.5D storybook illustration of a cozy family dinner setting with a clean small plate and a neat food storage container on a wooden table, warm evening light, no text',
      choices: [
        {
          id: 'a',
          labelAr: 'أضع كمية صغيرة أولاً، وأزيد فقط إذا بقيت جائعاً',
          outcomeLineAr: 'فكرة ذكية! قاعدة «كمية صغيرة أولاً» تمنع بقايا الطعام المهدور.',
          branchEndingAr: `وضع${isGirl ? 'ت' : ''} ${name} في طبق${isGirl ? 'ها' : 'ه'} الكمية المناسبة فقط، ولما شعر${isGirl ? 'ت' : ''} بالجوع لاحقاً أضاف${isGirl ? 'ت' : ''} القليل دون أن يتبقى شيء في الطبق.`,
        },
        {
          id: 'b',
          labelAr: 'أشارك العائلة في حفظ الطعام الزائد النظيف لوجبة الغد',
          outcomeLineAr: 'تصرف مسؤول! حفظ الطعام النظيف يحترم النعمة ويساعد الأسرة.',
          branchEndingAr: `حفظ${isGirl ? 'ت' : ''} ${name} باقي الطعام النظيف في علبة محكمة للغد، فشعر${isGirl ? 'ت' : ''} بالرضا لأن أي لقمة طيبة لم تُهدر.`,
        },
      ],
    },
    {
      pageNumber: 4,
      headingAr: `حارس النعمة: ${name}`,
      bodyAr: `${endingNote} ابتسم الوالدان بفخر، فقد أدرك${isGirl ? 'ت' : ''} ${name} أن الشجاعة والوعي يظهران حتى في تفاصيل صغيرة مثل احترام الطعام وأخذ ما يكفينا فقط.`,
      parentDesignNoteAr: 'الانتقال إلى نشاط المواقف اليومية حول عدم الإسراف في البيت والمدرسة.',
      scenePromptEn:
        'Warm 2.5D storybook illustration of a joyful tidy family table after dinner with smiling parents and a glowing golden star badge on the table, warm light, no text',
    },
  ];
}

function buildGenericCustomGoalStory(
  child: ChildProfile,
  goal: string,
  chosenBranch?: 'a' | 'b',
): PersonalizedStoryPage[] {
  const name = child.name.trim() || (child.gender === 'girl' ? 'ليلى' : 'سامي');
  const isGirl = child.gender === 'girl';
  const interest = child.interest.trim() || (isGirl ? 'الرسم والقصص' : 'كرة القدم والمغامرة');
  const shortTopic = extractShortTopicPhrase(goal) || goal.trim();
  const endingNote =
    chosenBranch === 'b'
      ? `طبّق${isGirl ? 'ت' : ''} ${name} الفكرة بالتعاون مع أسرت${isGirl ? 'ها' : 'ه'} وشارك${isGirl ? 'ت' : ''} صديق${isGirl ? 'ها' : 'ه'} هذه العادة الجميلة، فأصبح اليوم أهدأ وأجمل!`
      : `بدأ${isGirl ? 'ت' : ''} ${name} فوراً بخطوة عملية صغيرة في «${shortTopic}»، واكتشف${isGirl ? 'ت' : ''} أن الأمر أسهل وأمتع مما كان${isGirl ? 'ت' : ''} يتوقع!`;

  return [
    {
      pageNumber: 1,
      headingAr: `تحدٍّ جديد ينتظر ${name}`,
      bodyAr: `في يوم مشمس مليء بالحماس بعد وقت «${interest}»، واجه${isGirl ? 'ت' : ''} ${name} (${child.age} سنوات) موقفاً جديداً يتعلّق بـ«${shortTopic}». توقّف${isGirl ? 'ت' : ''} للحظة وتساءل${isGirl ? 'ت' : ''}: كيف يتصرف البطل الذكي في مثل هذا الموقف؟`,
      parentDesignNoteAr: `ملاحظة لولي الأمر — الهدف المخصّص: ${goal}.`,
      scenePromptEn: `Warm 2.5D children's storybook illustration showing a cheerful Arab child thinking curiously in a bright home and garden setting about ${shortTopic}, soft gouache lighting, no text`,
    },
    {
      pageNumber: 2,
      headingAr: `اكتشاف السر وراء «${shortTopic}»`,
      bodyAr: `خلال المغامرة، اكتشف${isGirl ? 'ت' : ''} ${name} أن السبب الحقيقي وراء «${shortTopic}» ليس مجرد قاعدة نسمعها، بل عادة ذكية تجعل يومنا أريح وأسعد، وتمنحنا وقتاً أكبر للاستمتاع بـ«${interest}» بثقة وهدوء.`,
      parentDesignNoteAr: 'توضيح معنى السلوك للطفل بطريقة إيجابية مرتبطة باهتماماته اليومية.',
      scenePromptEn: `Warm 2.5D children's storybook illustration of a calm discovery moment where a child sees how practicing ${shortTopic} brings harmony and joy, golden daylight, no text`,
    },
    {
      pageNumber: 3,
      headingAr: `اختيار ${name} العملي`,
      bodyAr: `الآن جاء وقت التجربة الحقيقية! أمام ${name} خطوتان جميلتان لتطبيق «${shortTopic}» اليوم. أي خطوة يختار${isGirl ? 'ها' : ''}؟`,
      parentDesignNoteAr: 'تمكين الطفل من اتخاذ قرار عملي بدل التلقي السلبي.',
      scenePromptEn: `Warm 2.5D children's storybook illustration showing a child at a sunny crossroads choosing a positive everyday action related to ${shortTopic}, warm picture-book art, no text`,
      choices: [
        {
          id: 'a',
          labelAr: `البدء بخطوة يومية صغيرة وثابتة في «${shortTopic}»`,
          outcomeLineAr: 'اختيار ممتاز! الخطوات الصغيرة المنتظمة تصنع فرقاً كبيراً.',
          branchEndingAr: `بدأ${isGirl ? 'ت' : ''} ${name} فوراً بخطوة عملية صغيرة في «${shortTopic}»، واكتشف${isGirl ? 'ت' : ''} أن الأمر أسهل وأمتع مما كان${isGirl ? 'ت' : ''} يتوقع!`,
        },
        {
          id: 'b',
          labelAr: `مشاركة الفكرة مع الأسرة أو الأصدقاء لتشجيع بعضنا`,
          outcomeLineAr: 'مبادرة رائعة! التعاون مع الأسرة يجعل العادة الجديدة أمتع.',
          branchEndingAr: `طبّق${isGirl ? 'ت' : ''} ${name} الفكرة بالتعاون مع أسرت${isGirl ? 'ها' : 'ه'} وشارك${isGirl ? 'ت' : ''} صديق${isGirl ? 'ها' : 'ه'} هذه العادة الجميلة، فأصبح اليوم أهدأ وأجمل!`,
        },
      ],
    },
    {
      pageNumber: 4,
      headingAr: `إنجاز ${name} في «${shortTopic}»`,
      bodyAr: `${endingNote} وفي نهاية اليوم، ابتسم${isGirl ? 'ت' : ''} ${name} بفخر، فكل مهارة جديدة نتدرّب عليها تصبح جزءاً جميلاً من شخصيتنا.`,
      parentDesignNoteAr: 'الانتقال إلى المواقف التفاعلية المخصصة لهذا الهدف التربوي.',
      scenePromptEn: `Warm 2.5D children's storybook celebration illustration of a proud happy child smiling with family in a sunlit courtyard after succeeding in ${shortTopic}, golden sunset light, no text`,
    },
  ];
}

export function buildCustomScenariosForGoal(
  child: ChildProfile,
  goal: string,
): CustomGameScenario[] {
  const normalized = normalizeArabicText(goal);
  const shortTopic = extractShortTopicPhrase(goal) || goal.trim();

  if (
    normalized.includes('اسراف') ||
    normalized.includes('اهدار') ||
    normalized.includes('رمي الطعام') ||
    normalized.includes('النعمه')
  ) {
    return [
      {
        id: 'fw-1',
        situationAr: 'أنت جائع جداً وأمامك بوفيه مليء بأصناف الطعام الشهية. كيف تملأ طبقك؟',
        options: [
          {
            id: 'small-first',
            labelAr: 'أضع كمية صغيرة مما أحب أولاً، ثم أعود لزيادة القليل إن بقيت جائعاً',
            isBest: true,
            feedbackAr: 'اختيار واعٍ! أخذ الكمية المناسبة يضمن ألا يتبقى طعام مهدور.',
          },
          {
            id: 'pile-up',
            labelAr: 'أملأ الطبق حتى يفيض من كل الأصناف مرة واحدة',
            isBest: false,
            feedbackAr: 'عندما نملأ الطبق أكثر من طاقتنا نضطر لترك نصفه؛ الأفضل البداية بكمية مناسبة.',
          },
        ],
      },
      {
        id: 'fw-2',
        situationAr: 'بقي في الطبق الرئيسي طعام نظيف لم يلمسه أحد بعد العشاء. ماذا نقترح؟',
        options: [
          {
            id: 'save-clean',
            labelAr: 'نحفظه في علبة نظيفة بالثلاجة لنتناوله في وجبة الغد',
            isBest: true,
            feedbackAr: 'رائع! حفظ الطعام النظيف يحفظ النعمة ويوفّر الجهد.',
          },
          {
            id: 'throw-away',
            labelAr: 'نرميه في السلة فوراً لأننا شبعنا الآن',
            isBest: false,
            feedbackAr: 'الطعام النظيف ما زال صالحاً لوجبة الغد؛ حفظه أفضل من إهداره.',
          },
        ],
      },
      {
        id: 'fw-3',
        situationAr: 'عند تجهيز حقيبة المدرسة، تسألك أمك كم شطيرة تستطيع أن تأكل في الفسحة.',
        options: [
          {
            id: 'honest-amount',
            labelAr: 'أخبرها بالكمية التي أشبع بها فعلاً حتى لا أرمي الباقي',
            isBest: true,
            feedbackAr: 'ممتاز! إخبار الأهل بالكمية المناسبة يمنع إهدار الطعام في المدرسة.',
          },
          {
            id: 'too-many',
            labelAr: 'أطلب شطائر كثيرة ثم أرمي ما لا أريده في المدرسة',
            isBest: false,
            feedbackAr: 'الأفضل دائماً طلب ما يكفينا فعلاً لنحترم الطعام.',
          },
        ],
      },
      {
        id: 'fw-4',
        situationAr: 'أردتَ تجربة نوع جديد من الفاكهة أو الطعام ولم تتأكد هل سيعجبك طعمه أم لا.',
        options: [
          {
            id: 'taste-piece',
            labelAr: 'آخذ قطعة صغيرة للتجربة أولاً قبل أن آخذ حصة كاملة',
            isBest: true,
            feedbackAr: 'ذكي جداً! تجربة قطعة صغيرة تمنحنا فرصة التذوّق بدون إسراف.',
          },
          {
            id: 'full-bowl',
            labelAr: 'آخذ طبقاً كبيراً ثم أتركه إذا لم يعجبني',
            isBest: false,
            feedbackAr: 'تجربة ملعقة أو قطعة صغيرة أولاً عادة ذكية تحفظ الطعام.',
          },
        ],
      },
    ];
  }

  return [
    {
      id: 'cg-1',
      situationAr: `واجه ${child.name.trim() || 'البطل'} اليوم أول موقف عملي لتطبيق «${shortTopic}» في البيت. ما الخطوة الأفضل؟`,
      options: [
        {
          id: 'apply-calmly',
          labelAr: `أبدأ بتطبيق «${shortTopic}» بهدوء خطوة بخطوة`,
          isBest: true,
          feedbackAr: 'اختيار ممتاز! الممارسة الهادئة في المواقف اليومية تبني العادة.',
        },
        {
          id: 'postpone',
          labelAr: 'أؤجله لوقت آخر وأنسى الموضوع',
          isBest: false,
          feedbackAr: 'التجربة اليوم ولو بخطوة صغيرة أسهل بكثير من التأجيل.',
        },
      ],
    },
    {
      id: 'cg-2',
      situationAr: `نسي أحد الأصدقاء أهمية «${shortTopic}» أثناء اللعب معكم. كيف تتصرف؟`,
      options: [
        {
          id: 'gentle-lead',
          labelAr: 'أكون قدوة لطيفة وأقترح عليه نجرّب التصرف الصحيح معاً',
          isBest: true,
          feedbackAr: 'رائع! التشجيع اللطيف والقدوة العملية أجمل من اللوم.',
        },
        {
          id: 'argue',
          labelAr: 'أغضب منه وأتوقف عن اللعب فوراً',
          isBest: false,
          feedbackAr: 'الهدوء واللطف يساعدان الآخرين على تقبّل الفكرة.',
        },
      ],
    },
    {
      id: 'cg-3',
      situationAr: `في يوم مزدحم باللعب، تذكرتَ فجأة «${shortTopic}». ماذا تختار؟`,
      options: [
        {
          id: 'pause-do',
          labelAr: 'أتوقف لدقيقة وأطبّقها ثم أعود للعب مرتاح البال',
          isBest: true,
          feedbackAr: 'أحسنت! تخصيص دقيقة قصيرة يحافظ على الالتزام دون إفساد اللعب.',
        },
        {
          id: 'skip-all',
          labelAr: 'أتجاهلها تماماً لأنني مشغول باللعب',
          isBest: false,
          feedbackAr: 'العادات الجيدة تنجح عندما نلتزم بها حتى في الأيام المزدحمة.',
        },
      ],
    },
    {
      id: 'cg-4',
      situationAr: `أخطأتَ مرة صغيرة أثناء التدرّب على «${shortTopic}». ما التصرف الحكيم؟`,
      options: [
        {
          id: 'try-again',
          labelAr: 'أبتسم وأحاول مرة أخرى لأن التعلّم يحتاج تدريباً',
          isBest: true,
          feedbackAr: 'روح رائعة! كل مهارة جديدة تُتقن بالتكرار والمحاولة.',
        },
        {
          id: 'give-up',
          labelAr: 'أقول لن أستطيع أبداً وأتوقف عن المحاولة',
          isBest: false,
          feedbackAr: 'الخطأ الصغير جزء طبيعي من التعلّم وليس سبباً للاستسلام.',
        },
      ],
    },
  ];
}

export function buildPersonalizedStory(
  productId: ProductTemplateId,
  child: ChildProfile,
  customGoal?: string,
  chosenBranch?: 'a' | 'b',
): PersonalizedStoryPage[] {
  const goal = (customGoal ?? '').trim() || getProductById(productId).defaultGoalAr;

  // If the parent customized the goal (or chose custom-topic), actually build a story for THAT goal!
  if (isGoalCustomized(productId, goal)) {
    const normalized = normalizeArabicText(goal);
    if (
      normalized.includes('اسراف') ||
      normalized.includes('اهدار') ||
      normalized.includes('رمي الطعام') ||
      normalized.includes('النعمه')
    ) {
      return buildFoodWasteCustomStory(child, goal, chosenBranch);
    }
    return buildGenericCustomGoalStory(child, goal, chosenBranch);
  }

  const name = child.name.trim() || (child.gender === 'girl' ? 'ليلى' : 'سامي');
  const isGirl = child.gender === 'girl';
  const interest = child.interest.trim() || (isGirl ? 'الرسم والقصص' : 'كرة القدم والمغامرة');

  const heroWord = isGirl ? 'البطلة' : 'البطل';
  const heSheStarted = isGirl ? 'انطلقت' : 'انطلق';
  const heSheSaw = isGirl ? 'شاهدت' : 'شاهد';
  const heSheLoves = isGirl ? 'تحب' : 'يحب';
  const heSheLearned = isGirl ? 'تعلّمت' : 'تعلّم';
  const heSheFelt = isGirl ? 'شعرت' : 'شعر';
  const hisHer = isGirl ? 'ها' : 'ه';

  if (productId === 'golden-apple') {
    const endingNote =
      chosenBranch === 'b'
        ? `وبعد أن ${isGirl ? 'شاركت' : 'شارك'} ${name} التفاح الطازج والماء البارد مع أصدقاء البستان، عادت السلال ممتلئة والجميع مستعد للعب بنشاط.`
        : `وبمجرد أن ${isGirl ? 'اختارت' : 'اختار'} ${name} تفاحة مقرمشة وكوب ماء منعش مع فواكه ملونة، ${heSheFelt} بالانتعاش والاستعداد لمواصلة ${interest}!`;
    return [
      {
        pageNumber: 1,
        headingAr: `بوابة البستان السحري تنتظر ${name}`,
        bodyAr: `في صباح مشمس جميل، ${heSheStarted} ${name} (${child.age} سنوات) في نزهة بعد اللعب بـ«${interest}». فجأة، ظهرت أمام${hisHer} بوابة خشبية صغيرة تفوح منها رائحة التفاح الطازج، ونادى صوت حنون: «نحتاج ${heroWord} ${name} لإنقاذ أشجار البستان!»`,
        parentDesignNoteAr: `ملاحظة لولي الأمر — الهدف: ${goal}. ربط دخول القصة باهتمام الطفل (${interest}).`,
        scenePromptEn:
          'Warm 2.5D children storybook illustration of a sunlit wooden garden gate opening onto a glowing golden apple orchard, no text',
      },
      {
        pageNumber: 2,
        headingAr: 'سر التنوع في سلة الفواكه',
        bodyAr: `داخل البستان، ${heSheSaw} ${name} حارسة البستان تعرض سلالاً من التفاح والموز والبرتقال. شرحت أن الجسم يحتاج غذاءً متنوعاً كل يوم: فالتفاح الطازج غني بالماء والألياف، والفواكه المتنوعة مع شرب الماء خيار يومي رائع يمدّنا بطاقة طبيعية أفضل من الإكثار من السكاكر.`,
        parentDesignNoteAr: 'رسالة غذائية علمية مبسطة: التركيز على التنوع والألياف والماء دون مبالغات طبية.',
        scenePromptEn:
          'Warm 2.5D children storybook illustration of a smiling orchard keeper showing baskets of apples, bananas, and oranges on a wooden table under an apple tree, no text',
      },
      {
        pageNumber: 3,
        headingAr: `قرار ${name} في قلب البستان`,
        bodyAr: `امتلأت السلة بالتفاح الأحمر والذهبي والموز والبرتقال وأكواب الماء الصافي. الآن حان دور ${name} ${isGirl ? 'لتقرر' : 'ليقرر'} كيف ${isGirl ? 'تحتفل' : 'يحتفل'} مع البستان:`,
        parentDesignNoteAr: 'اختيار تفاعلي يشرك الطفل في اتخاذ قرار غذائي يومي بسيط.',
        scenePromptEn:
          'Warm 2.5D children storybook illustration of a picnic basket with apples, oranges, and water cups on a sunny meadow path near friends playing, no text',
        choices: [
          {
            id: 'a',
            labelAr: 'اختيار وجبة خفيفة متوازنة من تفاحة مقرمشة وكوب ماء',
            outcomeLineAr: 'اختيار رائع! الفواكه الطازجة مع الماء وجبة خفيفة منعشة ومتوازنة.',
            branchEndingAr: `وبمجرد أن ${isGirl ? 'اختارت' : 'اختار'} ${name} تفاحة مقرمشة وكوب ماء منعش مع فواكه ملونة، ${heSheFelt} بالانتعاش والاستعداد لمواصلة ${interest}!`,
          },
          {
            id: 'b',
            labelAr: 'دعوة أصدقاء الحديقة لمشاركة سلة الفواكه الملونة',
            outcomeLineAr: 'مبادرة جميلة! مشاركة الفواكه الطازجة تجعل وقت الاستراحة أمتع.',
            branchEndingAr: `وبعد أن ${isGirl ? 'شاركت' : 'شارك'} ${name} التفاح الطازج والماء البارد مع أصدقاء البستان، عادت السلال ممتلئة والجميع مستعد للعب بنشاط.`,
          },
        ],
      },
      {
        pageNumber: 4,
        headingAr: `وسام بستان الفواكه لـ${name}`,
        bodyAr: `${endingNote} أهدت حارسة البستان ${name} وساماً خشبياً جميلاً، فقد ${heSheLearned} أن التنوّع في الفواكه الطازجة وشرب الماء عادة يومية رائعة لكل بطل ${heSheLoves} ${interest}.`,
        parentDesignNoteAr: 'الانتقال المباشر إلى لعبة فرز الوجبات اليومية المتوازنة.',
        scenePromptEn:
          'Warm 2.5D children storybook celebration scene of a blooming golden apple orchard with a wooden star medal, fruit basket, and glass of water on a bench, no text',
      },
    ];
  }

  if (productId === 'honesty-secret') {
    const endingNote =
      chosenBranch === 'b'
        ? `ذهب${isGirl ? 'ت' : ''} ${name} مباشرة إلى مكتب حارس الحديقة وسلّم${isGirl ? 'ت' : ''} الحقيبة، وبعد دقائق حضر صاحبها يبحث عنها بقلق وفرح كثيراً بأمانة ${name}!`
        : `نادى ${name} والديه وبحثوا معاً بهدوء قرب المقعد حتى ظهر صاحب الحقيبة شاكراً لـ${name} على صدق${hisHer} وحسن تصرف${hisHer}!`;
    return [
      {
        pageNumber: 1,
        headingAr: `الحقيبة المنسية في الحديقة`,
        bodyAr: `بينما كان${isGirl ? 'ت' : ''} ${name} ${isGirl ? 'تستعد' : 'يستعد'} لممارسة ${interest} في الحديقة القريبة، ${heSheSaw} حقيبة جلدية صغيرة متروكة على المقعد الخشبي بجوار شجيرة الياسمين. لم يكن هناك أحد قريب من المقعد.`,
        parentDesignNoteAr: `ملاحظة لولي الأمر — الهدف: ${goal}. افتتاحية واقعية قريبة من حياة الطفل.`,
        scenePromptEn:
          'Warm 2.5D children storybook illustration of a sunlit neighborhood park bench with a small tan leather bag next to jasmine flowers, no text',
      },
      {
        pageNumber: 2,
        headingAr: 'سؤال مهم يدور في الذهن',
        bodyAr: `اقترب${isGirl ? 'ت' : ''} ${name} وتذكر${isGirl ? 'ت' : ''} فوراً أن الأشياء التي لا نملكها لها صاحب يبحث عنها الآن. حتى لو لم يرنا أحد، الأمانة تعني أن نختار التصرف الصحيح في كل وقت.`,
        parentDesignNoteAr: 'بناء الضمير الداخلي بدون وعظ جاف (ملاحظة لولي الأمر فقط).',
        scenePromptEn:
          'Warm 2.5D children storybook close-up illustration of a forgotten tan leather satchel resting untouched on a wooden park bench under dappled sunlight, no text',
      },
      {
        pageNumber: 3,
        headingAr: `ماذا ${isGirl ? 'تفعل' : 'يفعل'} ${name} الآن؟`,
        bodyAr: `أمسك${isGirl ? 'ت' : ''} ${name} الحقيبة بحرص ونظر${isGirl ? 'ت' : ''} حول الحديقة. أي طريق أمين ${isGirl ? 'تختاره' : 'يختاره'} ${name} لإعادة الأمانة؟`,
        parentDesignNoteAr: 'اختيار عملي يتيح للطفل التفكير في خطوات التصرف الآمن والمسؤول.',
        scenePromptEn:
          'Warm 2.5D children storybook illustration of a park crossroads with a friendly ranger kiosk on one side and Arab parents sitting on a shaded bench on the other, no text',
        choices: [
          {
            id: 'a',
            labelAr: 'إخبار الوالدين والبحث معاً عن صاحب الحقيبة',
            outcomeLineAr: 'تصرف حكيم وآمن يحفظ الأمانة ويسعد صاحبها.',
            branchEndingAr: `نادى ${name} والديه وبحثوا معاً بهدوء قرب المقعد حتى ظهر صاحب الحقيبة شاكراً لـ${name} على صدق${hisHer} وحسن تصرف${hisHer}!`,
          },
          {
            id: 'b',
            labelAr: 'تسليم الحقيبة فوراً لمكتب حارس الحديقة',
            outcomeLineAr: 'قرار مسؤول يعكس ثقة وأمانة عالية!',
            branchEndingAr: `ذهب${isGirl ? 'ت' : ''} ${name} مباشرة إلى مكتب حارس الحديقة وسلّم${isGirl ? 'ت' : ''} الحقيبة، وبعد دقائق حضر صاحبها يبحث عنها بقلق وفرح كثيراً بأمانة ${name}!`,
          },
        ],
      },
      {
        pageNumber: 4,
        headingAr: `فخر الأمانة في قلب ${name}`,
        bodyAr: `${endingNote} ${heSheFelt} ${name} بفخر هادئ لا يُشترى، وأدرك${isGirl ? 'ت' : ''} أن الصدق والأمانة يجعلان الجميع يثقون ب${hisHer} في اللعب والمدرسة والبيت.`,
        parentDesignNoteAr: 'الانتقال إلى مواقف الأمانة الحوارية (تذكير: ليست اختباراً للسلوك الواقعي).',
        scenePromptEn:
          'Warm 2.5D children storybook illustration of a grateful visitor happily receiving their lost tan leather satchel back in a sunlit park at golden hour, no text',
      },
    ];
  }

  if (productId === 'clean-teeth') {
    const endingNote =
      chosenBranch === 'b'
        ? `غسل${isGirl ? 'ت' : ''} ${name} أسنان${hisHer} بدوائر لطيفة لمدة دقيقتين كاملتين، فلمعت أبراج مدينة الأسنان كاللؤلؤ من جديد!`
        : `تعاون${isGirl ? 'ت' : ''} ${name} مع الفرشاة الشجاعة والماء الصافي، فاختفت كل بقايا الطعام وبقيت الابتسامة مشرقة ونظيفة!`;
    return [
      {
        pageNumber: 1,
        headingAr: `نداء من مدينة الأسنان اللؤلؤية`,
        bodyAr: `بعد يوم حافل بـ«${interest}» وتناول الطعام، سمع${isGirl ? 'ت' : ''} ${name} همساً لطيفاً عند المرآة: «أهلاً يا ${heroWord} ${name}! بقايا الطعام والسكر تتجمع فوق أبراج مدينة الأسنان وتحتاج مساعدتك قبل النوم!»`,
        parentDesignNoteAr: `ملاحظة لولي الأمر — الهدف: ${goal}. تحويل روتين قبل النوم إلى قصة محببة.`,
        scenePromptEn:
          'Warm 2.5D children storybook illustration of a magical sparkling white tooth castle glowing gently beside a cozy bathroom mirror, no text',
      },
      {
        pageNumber: 2,
        headingAr: 'لقاء الفرشاة الشجاعة',
        bodyAr: `رفعت الفرشاة الشجاعة درعها اللامع وشرحت لـ${name} أن سرّ النظافة بسيط جداً: القليل من المعجون، حركات دائرية لطيفة على كل سن من الأمام والخلف، ثم المضمضة بالماء الصافي.`,
        parentDesignNoteAr: 'تعليم الخطوات الصحيحة بلغة بصرية واضحة للطفل.',
        scenePromptEn:
          'Warm 2.5D children storybook illustration of a friendly glowing teal toothbrush with mint bubbles beside pearl-white castle towers, no text',
      },
      {
        pageNumber: 3,
        headingAr: `خطة الإنقاذ التي ${isGirl ? 'تختارها' : 'يختارها'} ${name}`,
        bodyAr: `حان وقت حماية مدينة الأسنان اللؤلؤية قبل النوم! كيف ${isGirl ? 'تبدأ' : 'يبدأ'} ${name} المهمة؟`,
        parentDesignNoteAr: 'إعطاء الطفل إحساساً بالتحكم يقلل العناد قبل النوم.',
        scenePromptEn:
          'Warm 2.5D children storybook illustration of a glowing golden two-minute sand hourglass with musical notes and sparkling bubbles before bedtime, no text',
        choices: [
          {
            id: 'a',
            labelAr: 'تنظيف الأسنان الأمامية والخلفية بحركات دائرية مع أغنية قصيرة',
            outcomeLineAr: 'ممتاز! الوصول لكل زاوية يحمي المدينة بالكامل.',
            branchEndingAr: `تعاون${isGirl ? 'ت' : ''} ${name} مع الفرشاة الشجاعة والماء الصافي، فاختفت كل بقايا الطعام وبقيت الابتسامة مشرقة ونظيفة!`,
          },
          {
            id: 'b',
            labelAr: 'ضبط مؤقّت دقيقتين مع الفرشاة الشجاعة صباحاً ومساءً',
            outcomeLineAr: 'بطل منظم! الدقيقتان هما التوقيت المثالي لنظافة الأسنان.',
            branchEndingAr: `غسل${isGirl ? 'ت' : ''} ${name} أسنان${hisHer} بدوائر لطيفة لمدة دقيقتين كاملتين، فلمعت أبراج مدينة الأسنان كاللؤلؤ من جديد!`,
          },
        ],
      },
      {
        pageNumber: 4,
        headingAr: `ابتسامة ${name} اللؤلؤية`,
        bodyAr: `${endingNote} وهكذا أصبحت فرشاة الأسنان صديقة ${name} اليومية كل صباح وقبل النوم، لتبقى ابتسامت${hisHer} نظيفة ومشرقة كل يوم.`,
        parentDesignNoteAr: 'الانتقال إلى نشاط ترتيب خطوات التنظيف الأربعة.',
        scenePromptEn:
          'Warm 2.5D children storybook illustration of the sparkling pearl-white castle under a peaceful starry twilight sky with a clean teal toothbrush on a stand, no text',
      },
    ];
  }

  // sharing-joy
  const endingNote =
    chosenBranch === 'b'
      ? `بنى ${name} وصديق${hisHer} محطة قطار كبيرة من المكعبات معاً، واكتشف${isGirl ? 'ت' : ''} أن اللعبة تصبح أجمل مرتين عندما نلعب معاً!`
      : `تبادل${isGirl ? 'ت' : ''} ${name} الأدوار بابتسامة، فصار للقطار سائقان ومغامرتان مضاعفتان، وازدادت سعادة الجميع في الفناء المشمس!`;

  return [
    {
      pageNumber: 1,
      headingAr: `قطار واحد في الفناء المشمس`,
      bodyAr: `في فناء مشمس مليء بأشجار الليمون، كان${isGirl ? 'ت' : ''} ${name} ${isGirl ? 'تلعب' : 'يلعب'} بقطار خشبي أحمر جميل يشبه عالم ${interest}. فجأة حضر صديق صغير ونظر إلى القطار بحماس ورغب في تجربته أيضاً.`,
      parentDesignNoteAr: `ملاحظة لولي الأمر — الهدف: ${goal}. عرض موقف شائع حول لعبة واحدة مرغوبة.`,
      scenePromptEn:
        'Warm 2.5D children storybook illustration of a sunny courtyard with lemon trees and a bright red wooden toy train on tracks, no text',
    },
    {
      pageNumber: 2,
      headingAr: 'لحظة تردد ثم فكرة ذكية',
      bodyAr: `في البداية، خاف${isGirl ? 'ت' : ''} ${name} أن يأخذ صديق${hisHer} القطار ولا ${isGirl ? 'تستمتع' : 'يستمتع'} باللعب، لكن${hisHer} تذكّر${isGirl ? 'ت' : ''} أن اللعب وحيداً سريعاً ما يصبح هادئاً أكثر من اللازم مقارنة بضحكة صديقين يبنيان قصة معاً.`,
      parentDesignNoteAr: 'الاعتراف بمشاعر الطفل الطبيعية (الخوف من فقدان اللعبة) قبل طرح الحل.',
      scenePromptEn:
        'Warm 2.5D children storybook illustration of a sunny lemon courtyard with a wooden red toy train and colorful wooden blocks waiting to be arranged, no text',
    },
    {
      pageNumber: 3,
      headingAr: `كيف ${isGirl ? 'تشارك' : 'يشارك'} ${name} اللعب؟`,
      bodyAr: `أمام ${name} الآن طريقتان رائعتان لتحويل القطار الواحد إلى مغامرة مشتركة لا تُنسى:`,
      parentDesignNoteAr: 'طرح حلين عمليين للمشاركة: تبادل الأدوار أو تقسيم المهام.',
      scenePromptEn:
        'Warm 2.5D children storybook illustration of two joyful Arab children collaborating on a courtyard patio with a wooden toy train and block station, no text',
      choices: [
        {
          id: 'a',
          labelAr: 'تحديد دورين عادلين: جولة لي ثم جولة لصديقي',
          outcomeLineAr: 'حل عادل وذكي يحفظ حق الجميع ويبني الثقة.',
          branchEndingAr: `تبادل${isGirl ? 'ت' : ''} ${name} الأدوار بابتسامة، فصار للقطار سائقان ومغامرتان مضاعفتان، وازدادت سعادة الجميع في الفناء المشمس!`,
        },
        {
          id: 'b',
          labelAr: 'تقسيم الأدوار: واحد يقود القطار والآخر يبني المحطة بالمكعبات',
          outcomeLineAr: 'عمل جماعي مبدع يجعل اللعبة أكبر وأمتع!',
          branchEndingAr: `بنى ${name} وصديق${hisHer} محطة قطار كبيرة من المكعبات معاً، واكتشف${isGirl ? 'ت' : ''} أن اللعبة تصبح أجمل مرتين عندما نلعب معاً!`,
        },
      ],
    },
    {
      pageNumber: 4,
      headingAr: `حديقة الصداقة مع ${name}`,
      bodyAr: `${endingNote} ${heSheLearned} ${name} أن المشاركة لا تُنقص ألعابنا، بل تزيد أصدقاءنا وتجعل كل يوم أجمل.`,
      parentDesignNoteAr: 'الانتقال إلى لعبة قرارات اللعب المشترك وتبادل الأدوار.',
      scenePromptEn:
        'Warm 2.5D children storybook illustration of a grand wooden block train station and looping track in a sunny lemon courtyard with happy children smiling together, no text',
    },
  ];
}

export interface OrderValidationInput {
  childName: string;
  childAge: number;
  learningGoal: string;
}

export function validateExperienceOrder(input: OrderValidationInput): {
  valid: boolean;
  errorAr?: string;
} {
  const name = input.childName.trim();
  if (name.length < 2) {
    return { valid: false, errorAr: 'يرجى كتابة اسم الطفل (حرفان على الأقل).' };
  }
  if (name.length > 30) {
    return { valid: false, errorAr: 'اسم الطفل طويل جداً؛ يرجى اختصاره لأقل من ٣٠ حرفاً.' };
  }
  if (!Number.isFinite(input.childAge) || input.childAge < 3 || input.childAge > 12) {
    return { valid: false, errorAr: 'يرجى اختيار عمر مناسب للتجربة بين ٣ و ١٢ سنة.' };
  }
  const topicCheck = validateEducationalTopic(input.learningGoal);
  if (!topicCheck.allowed) {
    return { valid: false, errorAr: topicCheck.reasonAr };
  }
  return { valid: true };
}

export function createPurchasedExperience(params: {
  id?: string;
  accessToken?: string;
  profileKey?: string;
  orderId?: string;
  paymentStatus?: PaymentStatus;
  currency?: MarketCurrencyId;
  productId: ProductTemplateId;
  offerId: OfferTierId;
  child: ChildProfile;
  learningGoal: string;
  storySource?: StorySource;
  storySourceNoteAr?: string;
  autoGenerateChildScenes?: boolean;
  storyPages?: readonly PersonalizedStoryPage[];
  customScenarios?: readonly CustomGameScenario[];
  pageSceneUrls?: Record<string, string>;
  pageAudioUrls?: Record<string, string>;
  parentSummary?: ParentSummaryPayload;
  now?: Date;
  randomSuffix?: string;
}): PurchasedExperience {
  const product = getProductById(params.productId);
  const offer = getOfferById(params.offerId);
  const currency = params.currency ?? 'SAR';
  const priceInfo = getOfferPriceForCurrency(offer.id, currency);
  const randomHex = (byteCount: number): string => {
    const bytes = new Uint8Array(byteCount);
    globalThis.crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  };
  const suffix = params.randomSuffix ?? randomHex(3).toUpperCase();
  const id = params.id ?? `EXP-${suffix}`;
  const accessToken = params.accessToken ?? randomHex(16);
  const goal = params.learningGoal.trim() || product.defaultGoalAr;
  const customized = isGoalCustomized(product.id, goal);
  const cleanChild: ChildProfile = { ...params.child, name: params.child.name.trim() };

  const storyPages =
    params.storyPages && params.storyPages.length >= 4
      ? params.storyPages
      : buildPersonalizedStory(product.id, cleanChild, goal);

  const customScenarios =
    params.customScenarios ??
    (customized ? buildCustomScenariosForGoal(cleanChild, goal) : undefined);

  const parentSummary: ParentSummaryPayload = params.parentSummary ?? {
    summaryAr: customized
      ? `تناولت هذه التجربة المخصّصة هدف «${goal}» عبر قصة تفاعلية من ٤ مشاهد ومواقف تطبيقية مناسبة لعمر ${cleanChild.age} سنوات.`
      : product.outcomeAr,
    dinnerPromptsAr: product.parentDinnerPromptsAr,
    assessmentDisclaimerAr: product.assessmentDisclaimerAr,
  };

  return {
    id,
    accessToken,
    profileKey: params.profileKey,
    orderId: params.orderId,
    paymentStatus: params.paymentStatus ?? 'demo_preview',
    currency,
    amountFormatted:
      params.paymentStatus === 'credit_redeemed' ? 'من الرصيد المسبق' : priceInfo.formattedAr,
    productId: product.id,
    offerId: offer.id,
    includesGame: offer.includesGame,
    titleAr: formatProductTitleForChild(product, cleanChild, goal),
    learningGoalAr: goal,
    isCustomPersonalized: customized,
    storySource: params.storySource ?? 'template',
    storySourceNoteAr: params.storySourceNoteAr,
    autoGenerateChildScenes:
      typeof params.autoGenerateChildScenes === 'boolean'
        ? params.autoGenerateChildScenes
        : Boolean(cleanChild.hasCharacter25d),
    child: cleanChild,
    createdAt: (params.now ?? new Date()).toISOString(),
    shareUrlPath: `/?page=story-product&exp=${encodeURIComponent(id)}&token=${encodeURIComponent(accessToken)}`,
    storyPages,
    customScenarios,
    pageSceneUrls: params.pageSceneUrls ?? {},
    pageAudioUrls: params.pageAudioUrls ?? {},
    parentSummary,
    completedStory: false,
    completedGame: false,
  };
}

export function computeCreditsAfterPurchase(
  currentCredits: number,
  offerId: OfferTierId,
  usedExistingCredit: boolean,
): number {
  if (usedExistingCredit) {
    return Math.max(0, currentCredits - 1);
  }
  const offer = getOfferById(offerId);
  return Math.max(0, currentCredits + Math.max(0, offer.creditsGranted - 1));
}

export interface SmartRecommendationIdea {
  titleAr: string;
  goalAr: string;
  baseTemplateId: ProductTemplateId;
  reasonAr: string;
}

export function getRecommendedNextProducts(
  currentProductId: ProductTemplateId,
  purchasedProductIds: readonly ProductTemplateId[],
  options?: {
    childAge?: number;
    gameScore?: number;
    gameMaxScore?: number;
  },
): {
  relatedIdeas: SmartRecommendationIdea[];
  otherProducts: ProductTemplate[];
} {
  const current = getProductById(currentProductId);
  const age = options?.childAge ?? 7;
  const scoreRatio =
    options?.gameMaxScore && options.gameMaxScore > 0 && typeof options.gameScore === 'number'
      ? options.gameScore / options.gameMaxScore
      : null;

  const purchasedSet = new Set(purchasedProductIds);

  const scoredIdeas: SmartRecommendationIdea[] = current.relatedCustomIdeas
    .map((idea) => {
      const inAgeRange = age >= idea.idealAgeRange[0] && age <= idea.idealAgeRange[1];
      let reasonAr = `مناسب لعمر ${age} سنوات ويكمّل موضوع «${current.categoryAr}»`;
      if (scoreRatio !== null && scoreRatio < 0.75) {
        reasonAr = 'تطبيق مكمل لطيف يعزّز نفس المهارة بموقف يومي مختلف';
      } else if (inAgeRange) {
        reasonAr = `مناسب جداً لعمر ${age} سنوات كخطوة تالية طبيعية`;
      }
      return {
        titleAr: idea.titleAr,
        goalAr: idea.goalAr,
        baseTemplateId: idea.baseTemplateId,
        reasonAr,
        _rank: (inAgeRange ? 2 : 0) + (purchasedSet.has(idea.baseTemplateId) ? 0 : 1),
      };
    })
    .sort((a, b) => b._rank - a._rank)
    .map(({ _rank: _ignored, ...rest }) => rest);

  const unpurchased = FLAGSHIP_STORE_PRODUCTS.filter(
    (p) => p.id !== currentProductId && !purchasedSet.has(p.id),
  ).sort((a, b) => {
    const aFit = age >= a.ageRange[0] && age <= a.ageRange[1] ? 1 : 0;
    const bFit = age >= b.ageRange[0] && age <= b.ageRange[1] ? 1 : 0;
    return bFit - aFit;
  });

  const fallbackOthers = FLAGSHIP_STORE_PRODUCTS.filter((p) => p.id !== currentProductId);
  return {
    relatedIdeas: scoredIdeas,
    otherProducts: unpurchased.length > 0 ? unpurchased : fallbackOthers,
  };
}
