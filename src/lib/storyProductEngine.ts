export type ProductTemplateId =
  | 'golden-apple'
  | 'honesty-secret'
  | 'clean-teeth'
  | 'sharing-joy';

export type OfferTierId = 'story_only' | 'story_plus_game' | 'bundle_three';

export type ChildGender = 'boy' | 'girl';

export interface ChildProfile {
  name: string;
  age: number;
  gender: ChildGender;
  interest: string;
  avatarUrl: string;
  avatarLabel: string;
  hasCustomPhoto: boolean;
}

export interface ProductTemplate {
  id: ProductTemplateId;
  codeAr: string;
  categoryAr: string;
  durationAr: string;
  titleTemplateAr: string;
  defaultTitleAr: string;
  parentRequestAr: string;
  storySummaryAr: string;
  gameSummaryAr: string;
  outcomeAr: string;
  defaultGoalAr: string;
  gameType: 'fruit_sort' | 'honesty_choices' | 'teeth_steps' | 'sharing_garden';
  relatedCustomIdeas: readonly {
    titleAr: string;
    goalAr: string;
    baseTemplateId: ProductTemplateId;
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
  summaryAr: string;
  perksAr: readonly string[];
}

export interface StoryBranchChoice {
  id: 'a' | 'b';
  labelAr: string;
  outcomeLineAr: string;
}

export interface PersonalizedStoryPage {
  pageNumber: number;
  headingAr: string;
  bodyAr: string;
  narratorNoteAr: string;
  choices?: readonly StoryBranchChoice[];
}

export interface PurchasedExperience {
  id: string;
  productId: ProductTemplateId;
  offerId: OfferTierId;
  includesGame: boolean;
  titleAr: string;
  learningGoalAr: string;
  child: ChildProfile;
  createdAt: string;
  shareUrlPath: string;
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
    titleTemplateAr: 'مغامرة التفاحة السحرية مع {name}',
    defaultTitleAr: 'مغامرة التفاحة السحرية',
    parentRequestAr: 'أريد تعليم طفلي فوائد التفاح ولماذا نأكل الفواكه.',
    storySummaryAr:
      'ينطلق الطفل في حديقة سحرية لإنقاذ أشجار التفاح، ويكتشف خلال رحلته أن الفاكهة جزء من الغذاء المتنوع والمفيد للجسم.',
    gameSummaryAr: 'يجمع التفاح، ويفرز الفواكه، ويختار مكونات وجبة صحية متوازنة.',
    outcomeAr: 'يتعرف الطفل على الفواكه وبعض فوائدها بطريقة مناسبة لعمره.',
    defaultGoalAr: 'فهم فوائد التفاح ولماذا يحتاج الجسم إلى الفواكه المتنوعة يومياً',
    gameType: 'fruit_sort',
    relatedCustomIdeas: [
      {
        titleAr: 'الخضروات والغذاء الصحي',
        goalAr: 'تشجيع الطفل على تذوّق الخضروات الملونة ومعرفة فائدتها للقوة والنمو',
        baseTemplateId: 'golden-apple',
      },
      {
        titleAr: 'لماذا يحتاج الجسم إلى الماء؟',
        goalAr: 'تعويد الطفل على شرب الماء بانتظام بدل العصائر المحلّاة',
        baseTemplateId: 'golden-apple',
      },
      {
        titleAr: 'كيف نعتني بأجسامنا كل صباح؟',
        goalAr: 'بناء روتين صباحي صحي يجمع بين الفطور المفيد والنظافة الشخصية',
        baseTemplateId: 'clean-teeth',
      },
    ],
    parentDinnerPromptsAr: [
      'اسأل طفلك اليوم أثناء العشاء: ما لون الفاكهة الذي يريد إضافته إلى «سلة القوة» غداً؟',
      'دعه يختار بنفسه نوعين من الفاكهة في المطبخ ويشرح لك لماذا يساعدان جسمه على اللعب بنشاط.',
    ],
  },
  {
    id: 'honesty-secret',
    codeAr: 'منتج ٠٢',
    categoryAr: 'القيم والسلوك',
    durationAr: '٨ دقائق',
    titleTemplateAr: 'سر الأمانة مع {name}',
    defaultTitleAr: 'سر الأمانة مع سامي',
    parentRequestAr: 'أريد تعليم طفلي الأمانة والصدق.',
    storySummaryAr:
      'يجد الطفل حقيبة ليست له في الحديقة. ماذا يفعل؟ تبدأ المغامرة وتتغير بعض أحداثها بناءً على اختياراته.',
    gameSummaryAr:
      'مواقف قصيرة يختار فيها الطفل التصرف الصحيح، مثل إعادة الأشياء إلى أصحابها والاعتراف بالخطأ.',
    outcomeAr: 'يفهم معنى الأمانة من خلال المواقف العملية، بدل الاكتفاء بسماع موعظة.',
    defaultGoalAr: 'تطبيق الأمانة وإعادة الأشياء لأصحابها وقول الصدق حتى عند الخطأ',
    gameType: 'honesty_choices',
    relatedCustomIdeas: [
      {
        titleAr: 'الاعتراف بالخطأ بشجاعة',
        goalAr: 'تعلّم قول الحقيقة بهدوء عند كسر شيء أو نسيان واجب بدل إخفائه',
        baseTemplateId: 'honesty-secret',
      },
      {
        titleAr: 'احترام الوعد والموعد',
        goalAr: 'فهم قيمة الوفاء بالوعد الصغير مع الأهل والأصدقاء',
        baseTemplateId: 'honesty-secret',
      },
      {
        titleAr: 'المشاركة العادلة مع الأصدقاء',
        goalAr: 'تعلّم تبادل الأدوار واللعب بروح جميلة دون شجار',
        baseTemplateId: 'sharing-joy',
      },
    ],
    parentDinnerPromptsAr: [
      'احكِ لطفلك موقفاً حقيقياً أعدتَ فيه شيئاً لصاحبه أو قلت الصدق فيه، واسأله كيف شعر بطل قصته اليوم.',
      'عندما يقول طفلك الحقيقة في موقف صعب هذا الأسبوع، امدح شجاعته وذكّره بـ«حقيبة الحديقة».',
    ],
  },
  {
    id: 'clean-teeth',
    codeAr: 'منتج ٠٣',
    categoryAr: 'العادات الصحية',
    durationAr: '١١ دقيقة',
    titleTemplateAr: 'مغامرة الأسنان النظيفة مع {name}',
    defaultTitleAr: 'مغامرة الأسنان النظيفة',
    parentRequestAr: 'أريد أن يتعلم طفلي تنظيف أسنانه بانتظام.',
    storySummaryAr:
      'ينطلق بطل القصة لإنقاذ مدينة الأسنان اللؤلؤية من بقايا الطعام والسكر بمساعدة الفرشاة الشجاعة.',
    gameSummaryAr: 'ترتيب خطوات تنظيف الأسنان بطريقة صحيحة وتنظيف المدينة من بقايا السكر.',
    outcomeAr: 'يحفظ الطفل خطوات تنظيف الأسنان ويحب تكرارها صباحاً وقبل النوم دون عناد.',
    defaultGoalAr: 'الالتزام بتنظيف الأسنان مرتين يومياً بالخطوات الصحيحة وحماية الابتسامة',
    gameType: 'teeth_steps',
    relatedCustomIdeas: [
      {
        titleAr: 'روتين النوم الهادئ',
        goalAr: 'الاستعداد للنوم في الموعد المحدد بهدوء وتنظيف الأسنان قبل السرير',
        baseTemplateId: 'clean-teeth',
      },
      {
        titleAr: 'غسل اليدين قبل الأكل',
        goalAr: 'تذكّر غسل اليدين بالماء والصابون بعد اللعب وقبل الطعام',
        baseTemplateId: 'clean-teeth',
      },
      {
        titleAr: 'اختيار وجبات خفيفة مفيدة للأسنان',
        goalAr: 'معرفة الفرق بين الفاكهة المقرمشة والحلويات اللاصقة على الأسنان',
        baseTemplateId: 'golden-apple',
      },
    ],
    parentDinnerPromptsAr: [
      'قبل النوم الليلة، اجعل طفلك يرتّب خطوات تنظيف أسنانه بصوت عالٍ كأنه يحرس «مدينة الأسنان».',
      'احتفل معه لمدة ٣ أيام متتالية كلما أنهى تنظيف أسنانه صباحاً ومساءً دون تذكير متكرر.',
    ],
  },
  {
    id: 'sharing-joy',
    codeAr: 'منتج ٠٤',
    categoryAr: 'المهارات الاجتماعية',
    durationAr: '١٢ دقيقة',
    titleTemplateAr: '{name} {verbLearn} المشاركة',
    defaultTitleAr: 'ليلى تتعلم المشاركة',
    parentRequestAr: 'أريد تعليم طفلي المشاركة مع الآخرين.',
    storySummaryAr:
      'قصة تدور حول لعبة واحدة يرغب طفلان في استخدامها في الحديقة، وتتطلب اتخاذ قرارات ذكية للعب معاً.',
    gameSummaryAr:
      'مواقف لعب مشترك يختار فيها الطفل طريقة عادلة لتبادل الأدوار وتوسيع متعة اللعب.',
    outcomeAr: 'يدرك الطفل أن المشاركة لا تُفقده لعبته بل تضاعف المتعة وتصنع صداقات جميلة.',
    defaultGoalAr: 'تبادل الأدوار بهدوء والاستمتاع باللعب المشترك مع الإخوة والأصدقاء',
    gameType: 'sharing_garden',
    relatedCustomIdeas: [
      {
        titleAr: 'الاستئذان واحترام حدود الآخرين',
        goalAr: 'تعلّم الاستئذان بلطف قبل أخذ ألعاب أو أدوات الآخرين',
        baseTemplateId: 'sharing-joy',
      },
      {
        titleAr: 'الترحيب بصديق جديد في المدرسة',
        goalAr: 'مساعدة الطفل على كسر الخجل ودعوة الأصدقاء الجدد للعب',
        baseTemplateId: 'sharing-joy',
      },
      {
        titleAr: 'الأمانة عند استعارة لعبة صديق',
        goalAr: 'الحفاظ على ألعاب الأصدقاء وإعادتها كما كانت',
        baseTemplateId: 'honesty-secret',
      },
    ],
    parentDinnerPromptsAr: [
      'اسأل طفلك: ما أجمل لعبة يريد مشاركتها هذا الأسبوع مع أخيه أو صديقه؟',
      'جرّبوا معاً قاعدة «دوري ثم دورك» في لعبة منزلية صغيرة لمدة ١٠ دقائق بعد القصة.',
    ],
  },
];

export const PRICING_OFFERS: readonly OfferTier[] = [
  {
    id: 'story_only',
    titleAr: 'قصة مخصصة',
    paymentTypeAr: 'شراء مرة واحدة',
    priceUsd: 7.99,
    priceLabelAr: '$7.99',
    includesGame: false,
    creditsGranted: 1,
    summaryAr: 'قصة تفاعلية باسم طفلك وشخصيته الرقمية وملخص لولي الأمر.',
    perksAr: [
      'شخصية طفلك 2.5D متناسقة في جميع المشاهد',
      'قصة تفاعلية مخصصة بالصوت والاختيارات',
      'رابط خاص دائم للعودة للقصة في أي وقت',
    ],
  },
  {
    id: 'story_plus_game',
    titleAr: 'قصة + لعبة تفاعلية',
    paymentTypeAr: 'شراء مرة واحدة',
    priceUsd: 11.99,
    priceLabelAr: '$11.99',
    includesGame: true,
    creditsGranted: 1,
    recommended: true,
    summaryAr: 'التجربة الكاملة: قصة بطلها طفلك + لعبة تعليمية تطبق الدرس عملياً.',
    perksAr: [
      'شخصية طفلك محفوظة لتسهيل الطلبات القادمة',
      'القصة التفاعلية بالصوت + قرار يغيّر مسار الحكاية',
      'اللعبة التعليمية المرتبطة بالموضوع + ملخص ولي الأمر',
    ],
  },
  {
    id: 'bundle_three',
    titleAr: '٣ تجارب مخصصة',
    paymentTypeAr: 'دفع مسبق بسعر أوفر',
    priceUsd: 24.99,
    priceLabelAr: '$24.99',
    includesGame: true,
    creditsGranted: 3,
    summaryAr: 'ابدأ بهذه التجربة الآن، واحتفظ برصيد تجربتين إضافيتين بلا اشتراك.',
    perksAr: [
      'توفير ٣٠٪ مقارنة بشراء كل تجربة منفردة ($8.33 للتجربة)',
      'تختار موضوع كل تجربة جديدة وقتما تحتاجها',
      'شخصية طفلك محفوظة جاهزة بنقرة واحدة',
    ],
  },
];

export function getProductById(id: ProductTemplateId): ProductTemplate {
  return PRODUCT_TEMPLATES.find((p) => p.id === id) ?? PRODUCT_TEMPLATES[0];
}

export function getOfferById(id: OfferTierId): OfferTier {
  return PRICING_OFFERS.find((o) => o.id === id) ?? PRICING_OFFERS[1];
}

export function formatProductTitleForChild(
  product: ProductTemplate,
  child: Pick<ChildProfile, 'name' | 'gender'>,
): string {
  const cleanName = child.name.trim() || (child.gender === 'girl' ? 'ليلى' : 'سامي');
  const verbLearn = child.gender === 'girl' ? 'تتعلم' : 'يتعلم';
  return product.titleTemplateAr
    .replace('{name}', cleanName)
    .replace('{verbLearn}', verbLearn);
}

export function buildPersonalizedStory(
  productId: ProductTemplateId,
  child: ChildProfile,
  customGoal?: string,
  chosenBranch?: 'a' | 'b',
): PersonalizedStoryPage[] {
  const name = child.name.trim() || (child.gender === 'girl' ? 'ليلى' : 'سامي');
  const isGirl = child.gender === 'girl';
  const interest = child.interest.trim() || (isGirl ? 'الرسم والقصص' : 'كرة القدم والمغامرة');
  const goal = (customGoal ?? '').trim() || getProductById(productId).defaultGoalAr;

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
        ? `وبعد أن ${isGirl ? 'شاركت' : 'شارك'} ${name} التفاح الطازج مع أصدقاء البستان، عادت الأوراق الخضراء تلمع تحت الشمس من جديد.`
        : `وبمجرد أن ${isGirl ? 'جمعت' : 'جمع'} ${name} الفواكه الملونة في السلة وأكلت تفاحة مقرمشة، امتلأ جسم${hisHer} بالطاقة لمواصلة ${interest}!`;
    return [
      {
        pageNumber: 1,
        headingAr: `بوابة البستان السحري تنتظر ${name}`,
        bodyAr: `في صباح مشمس جميل، ${heSheStarted} ${name} (${child.age} سنوات) في نزهة بعد اللعب بـ«${interest}». فجأة، ظهرت أمام${hisHer} بوابة خشبية صغيرة تفوح منها رائحة التفاح الطازج، ونادى صوت حنون: «نحتاج ${heroWord} ${name} لإنقاذ أشجار البستان!»`,
        narratorNoteAr: `الهدف التعليمي: ${goal}`,
      },
      {
        pageNumber: 2,
        headingAr: 'سر الطاقة في الفواكه الملونة',
        bodyAr: `داخل البستان، ${heSheSaw} ${name} شجرة التفاح الذهبية حزينة لأن الأطفال نسوا تناول الفواكه واكتفوا بالسكاكر. شرح حارس البستان أن التفاح يمنح الجسم نشاطاً للركض والتفكير والتركيز أثناء ${interest}، بينما تعطي كل فاكهة لوناً جديداً من القوة.`,
        narratorNoteAr: 'ربط الفائدة الصحية باهتمام الطفل الحقيقي.',
      },
      {
        pageNumber: 3,
        headingAr: `قرار ${name} في قلب البستان`,
        bodyAr: `امتلأت السلة بالتفاح الأحمر والذهبي والموز والبرتقال. الآن حان دور ${name} ليقرر كيف يوقظ أشجار البستان بأسرع طريقة:`,
        narratorNoteAr: 'اختيار تفاعلي يغيّر نهاية القصة.',
        choices: [
          {
            id: 'a',
            labelAr: 'تذوّق تفاحة مقرمشة وفرز سلة فواكه متكاملة',
            outcomeLineAr: 'اختيار رائع! الغذاء المتنوع يمنح الطاقة السريعة والصحية.',
          },
          {
            id: 'b',
            labelAr: 'دعوة أصدقاء الحديقة لمشاركة سلة الفواكه الملونة',
            outcomeLineAr: 'مبادرة جميلة! مشاركة الطعام الصحي تجعله ألذ وأمتع.',
          },
        ],
      },
      {
        pageNumber: 4,
        headingAr: `وسام حارس الفواكه لـ${name}`,
        bodyAr: `${endingNote} ابتسم بستان التفاح وأهدى ${name} وسام التغذية الذهبي، فقد ${heSheLearned} أن الفواكه ليست مجرد طعام عادي، بل سرّ القوة اليومية لكل بطل ${heSheLoves} ${interest}.`,
        narratorNoteAr: 'الانتقال المباشر إلى لعبة فرز الفواكه والوجبة الصحية.',
      },
    ];
  }

  if (productId === 'honesty-secret') {
    const endingNote =
      chosenBranch === 'b'
        ? `ذهب ${name} مباشرة إلى حارس الحديقة وسلّمه الحقيبة، وبعد دقائق حضر صاحبها يبحث عنها بقلق وفرح كثيراً بأمانة ${name}!`
        : `نادى ${name} بصوت واضح وسأل العائلات القريبة مع والديه حتى ظهر صاحب الحقيبة شاكراً لـ${name} على صدق${hisHer} وشجاعت${hisHer}!`;
    return [
      {
        pageNumber: 1,
        headingAr: `الحقيبة المنسية في الحديقة`,
        bodyAr: `بينما كان${isGirl ? 'ت' : ''} ${name} يستعد لممارسة ${interest} في الحديقة القريبة، ${heSheSaw} حقيبة جلدية صغيرة متروكة على المقعد الخشبي بجوار شجيرة الياسمين. لم يكن هناك أحد قريب من المقعد.`,
        narratorNoteAr: `الهدف التعليمي: ${goal}`,
      },
      {
        pageNumber: 2,
        headingAr: 'سؤال مهم يدور في الذهن',
        bodyAr: `اقترب${isGirl ? 'ت' : ''} ${name} وتذكر${isGirl ? 'ت' : ''} فوراً أن الأشياء التي لا نملكها لها صاحب يبحث عنها الآن. حتى لو لم يرنا أحد، الأمانة تعني أن نختار التصرف الصحيح في كل وقت.`,
        narratorNoteAr: 'بناء الضمير الداخلي بدون وعظ جاف.',
      },
      {
        pageNumber: 3,
        headingAr: `ماذا ${isGirl ? 'تفعل' : 'يفعل'} ${name} الآن؟`,
        bodyAr: `أمسك${isGirl ? 'ت' : ''} ${name} الحقيبة بحرص ونظر${isGirl ? 'ت' : ''} حول الحديقة. أي طريق أمين يختار${hisHer} ${name} لإعادة الأمانة؟`,
        narratorNoteAr: 'اختيار يختبر التصرف العملي في موقف حقيقي.',
        choices: [
          {
            id: 'a',
            labelAr: 'إخبار الوالدين والبحث معاً عن صاحب الحقيبة',
            outcomeLineAr: 'تصرف حكيم وآمن يحفظ الأمانة ويسعد صاحبها.',
          },
          {
            id: 'b',
            labelAr: 'تسليم الحقيبة فوراً لمكتب حارس الحديقة',
            outcomeLineAr: 'قرار مسؤول يعكس ثقة وأمانة عالية!',
          },
        ],
      },
      {
        pageNumber: 4,
        headingAr: `فخر الأمانة في قلب ${name}`,
        bodyAr: `${endingNote} ${heSheFelt} ${name} بفخر هادئ لا يُشترى، وأدرك${isGirl ? 'ت' : ''} أن الصدق والأمانة يجعلان الجميع يثقون ب${hisHer} في اللعب والمدرسة والبيت.`,
        narratorNoteAr: 'الانتقال المباشر إلى لعبة مواقف الأمانة التفاعلية.',
      },
    ];
  }

  if (productId === 'clean-teeth') {
    const endingNote =
      chosenBranch === 'b'
        ? `غسل ${name} أسنانه بدوائر لطيفة لمدة دقيقتين كاملتين، فلمعت أبراج مدينة الأسنان كاللؤلؤ من جديد!`
        : `تعاون ${name} مع الفرشاة الشجاعة والماء المنعش، فاختفت كل بقايا السكر وبقيت الابتسامة مشرقة وقوية!`;
    return [
      {
        pageNumber: 1,
        headingAr: `نداء استغاثة من مدينة الأسنان`,
        bodyAr: `بعد يوم حافل بـ«${interest}» وتناول الطعام، سمع${isGirl ? 'ت' : ''} ${name} همساً لطيفاً عند المرآة: «أهلاً يا ${heroWord} ${name}! بقايا السكر تتجمع فوق أبراج مدينة الأسنان وتحتاج مساعدتك قبل النوم!»`,
        narratorNoteAr: `الهدف التعليمي: ${goal}`,
      },
      {
        pageNumber: 2,
        headingAr: 'لقاء الفرشاة الشجاعة',
        bodyAr: `رفعت الفرشاة الشجاعة درعها اللامع وشرحت لـ${name} أن سرّ الانتصار بسيط جداً: القليل من المعجون، حركات دائرية لطيفة على كل سن، ثم المضمضة بالماء الصافي.`,
        narratorNoteAr: 'تحويل عادة تنظيف الأسنان إلى مهمة بطولية محببة.',
      },
      {
        pageNumber: 3,
        headingAr: `خطة الإنقاذ التي يختارها ${name}`,
        bodyAr: `حان وقت حماية مدينة الأسنان اللؤلؤية قبل النوم! كيف يبدأ ${name} المهمة؟`,
        narratorNoteAr: 'اختيار يشجع على الاستمرارية والالتزام.',
        choices: [
          {
            id: 'a',
            labelAr: 'تنظيف الأسنان الأمامية والخلفية بحركات دائرية مع أغنية قصيرة',
            outcomeLineAr: 'ممتاز! الوصول لكل زاوية يحمي المدينة بالكامل.',
          },
          {
            id: 'b',
            labelAr: 'ضبط مؤقّت دقيقتين مع الفرشاة الشجاعة صباحاً ومساءً',
            outcomeLineAr: 'بطل منظم! الدقيقتان هما السر الذهبي للأسنان القوية.',
          },
        ],
      },
      {
        pageNumber: 4,
        headingAr: `ابتسامة ${name} اللؤلؤية`,
        bodyAr: `${endingNote} وهكذا أصبحت فرشاة الأسنان صديقة ${name} اليومية كل صباح وقبل النوم، لتبقى ابتسامت${hisHer} قوية ونظيفة كل يوم.`,
        narratorNoteAr: 'الانتقال المباشر إلى لعبة ترتيب خطوات تنظيف الأسنان.',
      },
    ];
  }

  // sharing-joy
  const endingNote =
    chosenBranch === 'b'
      ? `بنى ${name} وصديق${hisHer} محطة قطار ضخمة من المكعبات معاً، واكتشف${isGirl ? 'ت' : ''} أن اللعبة تصبح أجمل مرتين عندما نلعب معاً!`
      : `تبادل ${name} الأدوار بابتسامة، فصار للقطار سائقان ومغامرتان مضاعفتان، وازدادت سعادة الجميع في الفناء المشمس!`;

  return [
    {
      pageNumber: 1,
      headingAr: `قطار واحد في الفناء المشمس`,
      bodyAr: `في فناء مشمس مليء بأشجار الليمون، كان${isGirl ? 'ت' : ''} ${name} يلعب بقطار خشبي أحمر جميل يشبه عالم ${interest}. فجأة حضر صديق صغير ونظر إلى القطار بحماس ورغب في تجربته أيضاً.`,
      narratorNoteAr: `الهدف التعليمي: ${goal}`,
    },
    {
      pageNumber: 2,
      headingAr: 'لحظة تردد ثم فكرة ذكية',
      bodyAr: `في البداية، خاف${isGirl ? 'ت' : ''} ${name} أن يأخذ صديق${hisHer} القطار ولا يستمتع باللعب، لكن${hisHer} تذكّر${isGirl ? 'ت' : ''} أن اللعب وحيداً سريعاً ما يصبح مملاً مقارنة بضحكة صديقين يبنيان قصة معاً.`,
      narratorNoteAr: 'تفهم مشاعر الطفل الطبيعية قبل تقديم الحل.',
    },
    {
      pageNumber: 3,
      headingAr: `كيف ${isGirl ? 'تشارك' : 'يشارك'} ${name} اللعب؟`,
      bodyAr: `أمام ${name} الآن طريقتان رائعتان لتحويل القطار الواحد إلى مغامرة مشتركة لا تُنسى:`,
      narratorNoteAr: 'تطبيق عملي لمهارة تبادل الأدوار والتعاون.',
      choices: [
        {
          id: 'a',
          labelAr: 'تحديد دورين عادلين: جولة لي ثم جولة لصديقي',
          outcomeLineAr: 'حل عادل وذكي يحفظ حق الجميع ويبني الثقة.',
        },
        {
          id: 'b',
          labelAr: 'تقسيم الأدوار: واحد يقود القطار والآخر يبني المحطة بالمكعبات',
          outcomeLineAr: 'عمل جماعي مبدع يجعل اللعبة أكبر وأمتع!',
        },
      ],
    },
    {
      pageNumber: 4,
      headingAr: `حديقة الصداقة مع ${name}`,
      bodyAr: `${endingNote} ${heSheLearned} ${name} أن المشاركة لا تُنقص ألعابنا، بل تزيد أصدقاءنا وتجعل كل يوم أجمل.`,
      narratorNoteAr: 'الانتقال المباشر إلى لعبة قرارات اللعب المشترك.',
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
  if (input.learningGoal.trim().length > 180) {
    return { valid: false, errorAr: 'يرجى اختصار الهدف التعليمي لأقل من ١٨٠ حرفاً.' };
  }
  return { valid: true };
}

export function createPurchasedExperience(params: {
  productId: ProductTemplateId;
  offerId: OfferTierId;
  child: ChildProfile;
  learningGoal: string;
  now?: Date;
  randomSuffix?: string;
}): PurchasedExperience {
  const product = getProductById(params.productId);
  const offer = getOfferById(params.offerId);
  const suffix =
    params.randomSuffix ?? Math.random().toString(36).slice(2, 6).toUpperCase();
  const id = `EXP-${suffix}`;
  const goal = params.learningGoal.trim() || product.defaultGoalAr;
  return {
    id,
    productId: product.id,
    offerId: offer.id,
    includesGame: offer.includesGame,
    titleAr: formatProductTitleForChild(product, params.child),
    learningGoalAr: goal,
    child: { ...params.child, name: params.child.name.trim() },
    createdAt: (params.now ?? new Date()).toISOString(),
    shareUrlPath: `/?page=story-product&exp=${id}`,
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
  // 1 credit is immediately consumed by the current experience; remaining credits stay for future topics
  return Math.max(0, currentCredits + Math.max(0, offer.creditsGranted - 1));
}

export function getRecommendedNextProducts(
  currentProductId: ProductTemplateId,
  purchasedProductIds: readonly ProductTemplateId[],
): {
  relatedIdeas: ProductTemplate['relatedCustomIdeas'];
  otherProducts: ProductTemplate[];
} {
  const current = getProductById(currentProductId);
  const purchasedSet = new Set(purchasedProductIds);
  const unpurchased = PRODUCT_TEMPLATES.filter(
    (p) => p.id !== currentProductId && !purchasedSet.has(p.id),
  );
  const fallbackOthers = PRODUCT_TEMPLATES.filter((p) => p.id !== currentProductId);
  return {
    relatedIdeas: current.relatedCustomIdeas,
    otherProducts: unpurchased.length > 0 ? unpurchased : fallbackOthers,
  };
}
