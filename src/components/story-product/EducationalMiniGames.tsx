import React, { useState } from 'react';
import { CheckCircle2, Info, RotateCcw, Sparkles, Trophy, XCircle } from 'lucide-react';
import type {
  ChildProfile,
  CustomGameScenario,
  ProductTemplate,
} from '../../lib/storyProductEngine';

interface EducationalMiniGamesProps {
  product: ProductTemplate;
  child: ChildProfile;
  customScenarios?: readonly CustomGameScenario[];
  assessmentDisclaimerAr?: string;
  onComplete: (score: number, maxScore: number) => void;
}

interface SortFoodItem {
  id: string;
  labelAr: string;
  hintAr: string;
  isHealthy: boolean;
  accentBg: string;
  feedbackAr: string;
}

/**
 * Scientifically reviewed child-friendly nutrition items:
 * Focuses on dietary variety, fiber, water, and limiting added sugars without exaggerated medical claims.
 */
const FRUIT_SORT_ITEMS: readonly SortFoodItem[] = [
  {
    id: 'red-apple',
    labelAr: 'تفاحة حمراء طازجة',
    hintAr: 'فاكهة كاملة غنية بالماء والألياف الغذائية',
    isHealthy: true,
    accentBg: '#FEF2F2',
    feedbackAr: 'أحسنت! التفاح الطازج خيار لذيذ وغني بالألياف ضمن الغذاء المتنوع اليومي.',
  },
  {
    id: 'soda',
    labelAr: 'مشروب غازي محلّى',
    hintAr: 'يحتوي على سكر مضاف مرتفع',
    isHealthy: false,
    accentBg: '#F8FAFC',
    feedbackAr: 'اختيار واعٍ! شرب الماء الصافي وتناول الفاكهة الكاملة أفضل لوجباتك اليومية.',
  },
  {
    id: 'banana',
    labelAr: 'موزة طازجة',
    hintAr: 'تمدّ الجسم بكربوهيدرات طبيعية للنشاط',
    isHealthy: true,
    accentBg: '#FEFCE8',
    feedbackAr: 'ممتاز! الموز وجبة خفيفة طبيعية تناسب وقت اللعب والحركة.',
  },
  {
    id: 'sticky-candy',
    labelAr: 'حلوى سكرية لاصقة',
    hintAr: 'سكر مضاف مرتفع يفضّل التقليل منه',
    isHealthy: false,
    accentBg: '#FDF2F8',
    feedbackAr: 'رائع! التقليل من الحلويات اللاصقة يساعد في الحفاظ على توازن وجباتك اليومية.',
  },
  {
    id: 'orange',
    labelAr: 'برتقالة طازجة',
    hintAr: 'مصدر طبيعي لفيتامين C والألياف',
    isHealthy: true,
    accentBg: '#FFF7ED',
    feedbackAr: 'أحسنت! البرتقال جزء مفيد من النظام الغذائي المتنوع الذي يدعم وظائف الجسم اليومية.',
  },
  {
    id: 'golden-apple',
    labelAr: 'شرائح تفاح مع كوب ماء',
    hintAr: 'وجبة خفيفة متوازنة ومنعشة',
    isHealthy: true,
    accentBg: '#F0FDF4',
    feedbackAr: 'اختيار متوازن! الفواكه الطازجة مع الماء عادة غذائية يومية رائعة.',
  },
];

const HONESTY_SCENARIOS: readonly CustomGameScenario[] = [
  {
    id: 'park-bag',
    situationAr: 'وجدتَ حقيبة صغيرة ملوّنة على مقعد الحديقة وليس حولها أحد. ماذا تفعل؟',
    options: [
      {
        id: 'return',
        labelAr: 'أخبر والديّ ونسلّمها لحارس الحديقة ليعثر عليها صاحبها',
        isBest: true,
        feedbackAr: 'تصرف أمين ومسؤول! سيفرح صاحب الحقيبة عند استعادتها.',
      },
      {
        id: 'keep',
        labelAr: 'آخذها إلى البيت لأنني وجدتها أولاً',
        isBest: false,
        feedbackAr: 'فكّر كيف سيشعر صاحبها وهو يبحث عنها؛ الأمانة أن نعيد ما ليس لنا.',
      },
    ],
  },
  {
    id: 'broken-cup',
    situationAr: 'انكسر كوب زجاجي بالخطأ أثناء لعبك في الصالة ولم يرك أحد. ماذا تقول؟',
    options: [
      {
        id: 'truth',
        labelAr: 'أخبر أمي أو أبي بالحقيقة فوراً وأعتذر وأبتعد عن الزجاج بحذر',
        isBest: true,
        feedbackAr: 'رائع! قول الحقيقة بهدوء يحفظ السلامة ويزيد ثقة والديك بك.',
      },
      {
        id: 'hide',
        labelAr: 'أقول إن القطة أو أخي الصغير هو السبب',
        isBest: false,
        feedbackAr: 'إخفاء الحقيقة يكبّر المشكلة، أما الصدق فيحلّها سريعاً وبهدوء.',
      },
    ],
  },
  {
    id: 'extra-change',
    situationAr: 'أعطاك البائع نقوداً زائدة بالخطأ عند شراء وجبة خفيفة. ما التصرف الصحيح؟',
    options: [
      {
        id: 'give-back',
        labelAr: 'أعيد الزيادة للبائع بابتسامة وأقول له: أخطأت في الباقي',
        isBest: true,
        feedbackAr: 'ممتاز! إعادة الحقوق حتى في التفاصيل الصغيرة تطبيق جميل للأمانة.',
      },
      {
        id: 'spend',
        labelAr: 'أشتري بها حلوى إضافية بسرعة',
        isBest: false,
        feedbackAr: 'النقود الزائدة ليست حقنا؛ إعادتها تجعلنا نشعر بالرضا والفخر.',
      },
    ],
  },
  {
    id: 'borrowed-book',
    situationAr: 'استعرتَ قصة جميلة من صديقك في المدرسة وتمزقت صفحة منها بالخطأ.',
    options: [
      {
        id: 'apologize',
        labelAr: 'أعتذر لصديقي بصدق ونصلح الصفحة معاً بلطف',
        isBest: true,
        feedbackAr: 'أحسنت! الصراحة والاعتذار اللطيف يحفظان الصداقة والثقة.',
      },
      {
        id: 'ignore',
        labelAr: 'أعيدها في حقيبته دون أن أخبره شيئاً',
        isBest: false,
        feedbackAr: 'الصديق يقدّر صراحتك واهتمامك أكثر عندما تعتذر بصدق.',
      },
    ],
  },
];

const SHARING_SCENARIOS: readonly CustomGameScenario[] = [
  {
    id: 'one-train',
    situationAr: 'هناك قطار خشبي واحد في الحديقة، وصديقك يريد تجربته بينما تلعب به. ماذا تقترح؟',
    options: [
      {
        id: 'turns',
        labelAr: 'نلعب معاً: جولة لي ثم جولة لك، أو نبني محطة قطار معاً!',
        isBest: true,
        feedbackAr: 'فكرة رائعة! اللعب المشترك يضاعف المتعة للجميع.',
      },
      {
        id: 'refuse',
        labelAr: 'أخبئ القطار وأقول إنه لي وحدي ولا يلمسه أحد',
        isBest: false,
        feedbackAr: 'تبادل الأدوار يحفظ حقك في اللعب ويصنع صداقات جميلة في الوقت نفسه.',
      },
    ],
  },
  {
    id: 'blocks-tower',
    situationAr: 'تريد بناء برج عالٍ بالمكعبات، وأختك الصغيرة تريد بعض المكعبات لبناء بيت.',
    options: [
      {
        id: 'split',
        labelAr: 'نقسّم المكعبات بيننا أو نبني مدينة كاملة فيها برج وبيت معاً',
        isBest: true,
        feedbackAr: 'مبدع! التعاون يحوّل لعبتين صغيرتين إلى مدينة كاملة.',
      },
      {
        id: 'take-all',
        labelAr: 'آخذ كل المكعبات وأغلق باب الغرفة',
        isBest: false,
        feedbackAr: 'المشاركة مع الإخوة تجعل البيت أهدأ واللعب أسعد.',
      },
    ],
  },
  {
    id: 'new-friend',
    situationAr: 'شاهدتَ طفلاً جديداً يجلس وحده في الفناء وينظر إلى لعبتكم بخجل.',
    options: [
      {
        id: 'invite',
        labelAr: 'أبتسم وأدعوه للانضمام معنا وأشرح له قواعد اللعبة',
        isBest: true,
        feedbackAr: 'قلب جميل! دعوة صديق جديد تصنع أجمل ذكريات اللعب.',
      },
      {
        id: 'ignore',
        labelAr: 'أتجاهله وأكمل اللعب دون أن أكلمه',
        isBest: false,
        feedbackAr: 'تذكّر كم يسعدنا حين يدعونا أحد للعب معه بلطف.',
      },
    ],
  },
  {
    id: 'end-turn',
    situationAr: 'انتهى دورك في الأرجوحة وجاء دور صديقك المنتظر.',
    options: [
      {
        id: 'fair',
        labelAr: 'أنزل بابتسامة وأشجّعه حتى يأتي دوري من جديد',
        isBest: true,
        feedbackAr: 'بطل عادل! احترام الدور يجعل الجميع يستمتع باللعب معك.',
      },
      {
        id: 'stay',
        labelAr: 'أرفض النزول وأغضب',
        isBest: false,
        feedbackAr: 'الالتزام بالدور العادل هو سر استمرار اللعب دون شجار.',
      },
    ],
  },
];

const TEETH_STEPS_ORDER = [
  {
    step: 1,
    id: 'paste',
    labelAr: 'وضع كمية صغيرة من المعجون على الفرشاة',
  },
  {
    step: 2,
    id: 'brush-circles',
    labelAr: 'تنظيف الأسنان الأمامية والخلفية بحركات دائرية لطيفة',
  },
  {
    step: 3,
    id: 'two-minutes',
    labelAr: 'الاستمرار في التنظيف لمدة دقيقتين كاملتين بهدوء',
  },
  {
    step: 4,
    id: 'rinse',
    labelAr: 'البصق والمضمضة بالماء الصافي وغسل الفرشاة بعد الانتهاء',
  },
] as const;

const SHUFFLED_TEETH_STEPS = [
  TEETH_STEPS_ORDER[2],
  TEETH_STEPS_ORDER[0],
  TEETH_STEPS_ORDER[3],
  TEETH_STEPS_ORDER[1],
];

export const EducationalMiniGames: React.FC<EducationalMiniGamesProps> = ({
  product,
  child,
  customScenarios,
  assessmentDisclaimerAr,
  onComplete,
}) => {
  const childName = child.name.trim() || 'بطلنا';

  const [fruitIdx, setFruitIdx] = useState(0);
  const [fruitScore, setFruitScore] = useState(0);
  const [fruitFeedback, setFruitFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [scenarioScore, setScenarioScore] = useState(0);
  const [scenarioFeedback, setScenarioFeedback] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  const [pickedSteps, setPickedSteps] = useState<number[]>([]);
  const [teethMistakes, setTeethMistakes] = useState(0);
  const [teethFeedback, setTeethFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [finished, setFinished] = useState(false);

  const disclaimer =
    assessmentDisclaimerAr ||
    product.assessmentDisclaimerAr ||
    'تعكس نتيجة اللعبة اختيارات الطفل في مواقف افتراضية داخل النشاط لفتح الحوار، ولا تُعدّ قياساً مباشراً لسلوكه الواقعي.';

  const resetGame = () => {
    setFruitIdx(0);
    setFruitScore(0);
    setFruitFeedback(null);
    setScenarioIdx(0);
    setScenarioScore(0);
    setScenarioFeedback(null);
    setPickedSteps([]);
    setTeethMistakes(0);
    setTeethFeedback(null);
    setFinished(false);
  };

  // If the parent customized the goal, ALWAYS play the custom goal scenarios rather than a fixed template!
  const useCustomScenarioGame = Boolean(customScenarios && customScenarios.length > 0);

  // --- GAME 1: FRUIT SORTING (only when using default Golden Apple topic) ---
  if (!useCustomScenarioGame && product.gameType === 'fruit_sort') {
    const currentItem = FRUIT_SORT_ITEMS[fruitIdx];
    const total = FRUIT_SORT_ITEMS.length;

    const handleFruitPick = (choseHealthy: boolean) => {
      if (fruitFeedback || finished) return;
      const isCorrect = choseHealthy === currentItem.isHealthy;
      const nextScore = isCorrect ? fruitScore + 1 : fruitScore;
      setFruitScore(nextScore);
      setFruitFeedback({
        ok: isCorrect,
        text: isCorrect
          ? currentItem.feedbackAr
          : `فكّر معي يا ${childName}: ${currentItem.feedbackAr}`,
      });
    };

    const handleNextFruit = () => {
      setFruitFeedback(null);
      if (fruitIdx + 1 >= total) {
        setFinished(true);
        onComplete(fruitScore, total);
      } else {
        setFruitIdx((i) => i + 1);
      }
    };

    return (
      <div className="space-y-5" data-testid="mini-game-fruit">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-stone-500">
              نشاط الغذاء المتوازن · الجولة {Math.min(fruitIdx + 1, total)} من {total}
            </p>
            <h3 className="font-display text-xl font-bold text-slate-950 mt-0.5">
              ساعد {childName} في اختيار وجبة يومية متوازنة
            </h3>
          </div>
          <div className="text-sm font-semibold text-[#0F766E] tabular-nums">
            الإجابات الصحيحة: {fruitScore} / {total}
          </div>
        </div>

        <div className="h-2 w-full bg-stone-200/80 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#0F766E] transition-all duration-300"
            style={{ width: `${((finished ? total : fruitIdx) / total) * 100}%` }}
          />
        </div>

        {finished ? (
          <div className="p-6 bg-[#F0FDF4] border border-emerald-200/80 rounded-2xl text-center space-y-3">
            <Trophy className="w-10 h-10 text-[#C88A2B] mx-auto" aria-hidden="true" />
            <h4 className="font-display text-xl font-bold text-slate-950">
              أحسنت يا {childName}! اكتملت سلة الوجبة المتوازنة
            </h4>
            <p className="text-sm text-slate-700">
              أجبت عن <span className="font-bold tabular-nums">{fruitScore}</span> من{' '}
              <span className="font-bold tabular-nums">{total}</span> خيارات بشكل صحيح داخل النشاط.
            </p>
            <p className="text-xs text-slate-500 max-w-lg mx-auto">{disclaimer}</p>
            <button
              type="button"
              onClick={resetGame}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-stone-200 rounded-lg hover:bg-stone-50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>العب مرة أخرى</span>
            </button>
          </div>
        ) : (
          <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-5">
            <div
              className="p-6 rounded-xl border border-stone-200/70 text-center space-y-2"
              style={{ backgroundColor: currentItem.accentBg }}
            >
              <p className="text-xs font-medium text-stone-500">العنصر الحالي في السلة</p>
              <p className="font-display text-2xl font-extrabold text-slate-950">
                {currentItem.labelAr}
              </p>
              <p className="text-sm text-slate-600">{currentItem.hintAr}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={Boolean(fruitFeedback)}
                onClick={() => handleFruitPick(true)}
                className="py-3.5 px-4 text-sm font-display font-bold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
              >
                خيار يومي متوازن
              </button>
              <button
                type="button"
                disabled={Boolean(fruitFeedback)}
                onClick={() => handleFruitPick(false)}
                className="py-3.5 px-4 text-sm font-display font-bold text-slate-800 bg-stone-100 hover:bg-stone-200/80 disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
              >
                نقلّل منه (سكر مضاف مرتفع)
              </button>
            </div>

            {fruitFeedback && (
              <div
                className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  fruitFeedback.ok
                    ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                    : 'bg-amber-50/80 border-amber-200 text-amber-950'
                }`}
              >
                <div className="flex items-start gap-2.5 text-sm">
                  {fruitFeedback.ok ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <XCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <p>{fruitFeedback.text}</p>
                </div>
                <button
                  type="button"
                  onClick={handleNextFruit}
                  className="px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {fruitIdx + 1 >= total ? 'عرض النتيجة' : 'العنصر التالي'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // --- GAME 3: TEETH STEP ORDERING (default Clean Teeth topic) ---
  if (!useCustomScenarioGame && product.gameType === 'teeth_steps') {
    const nextExpectedStep = pickedSteps.length + 1;
    const total = TEETH_STEPS_ORDER.length;

    const handleStepClick = (stepNumber: number) => {
      if (finished || pickedSteps.includes(stepNumber)) return;
      if (stepNumber === nextExpectedStep) {
        const updated = [...pickedSteps, stepNumber];
        setPickedSteps(updated);
        setTeethFeedback({
          ok: true,
          text: `خطوة رقم ${stepNumber} صحيحة تماماً! مدينة الأسنان تزداد لمعاناً.`,
        });
        if (updated.length === total) {
          const finalScore = Math.max(1, total - teethMistakes);
          setFinished(true);
          onComplete(finalScore, total);
        }
      } else {
        setTeethMistakes((m) => m + 1);
        setTeethFeedback({
          ok: false,
          text: `جرّب مرة أخرى يا ${childName}: ما الخطوة التي تأتي أولاً قبل هذه؟`,
        });
      }
    };

    return (
      <div className="space-y-5" data-testid="mini-game-teeth">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-stone-500">
              نشاط مدينة الأسنان · رتّب الخطوات من ١ إلى ٤ بالترتيب الصحيح
            </p>
            <h3 className="font-display text-xl font-bold text-slate-950 mt-0.5">
              انقر خطوات تنظيف الأسنان بالترتيب الصحيح
            </h3>
          </div>
          <div className="text-sm font-semibold text-[#0F766E] tabular-nums">
            أُنجزت: {pickedSteps.length} / {total}
          </div>
        </div>

        <div className="h-2 w-full bg-stone-200/80 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#0F766E] transition-all duration-300"
            style={{ width: `${(pickedSteps.length / total) * 100}%` }}
          />
        </div>

        {finished ? (
          <div className="p-6 bg-[#F0FDF4] border border-emerald-200/80 rounded-2xl text-center space-y-3">
            <Sparkles className="w-10 h-10 text-[#0F766E] mx-auto" aria-hidden="true" />
            <h4 className="font-display text-xl font-bold text-slate-950">
              مبروك يا {childName}! رتّبت خطوات تنظيف الأسنان بنجاح
            </h4>
            <p className="text-xs text-slate-500 max-w-lg mx-auto">{disclaimer}</p>
            <button
              type="button"
              onClick={resetGame}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-stone-200 rounded-lg hover:bg-stone-50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>أعد الترتيب</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {SHUFFLED_TEETH_STEPS.map((item) => {
              const isDone = pickedSteps.includes(item.step);
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={isDone}
                  onClick={() => handleStepClick(item.step)}
                  className={`w-full text-right p-4 rounded-xl border transition-all flex items-center justify-between gap-4 cursor-pointer ${
                    isDone
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                      : 'bg-white border-stone-200 hover:border-[#0F766E] text-slate-900'
                  }`}
                >
                  <span className="text-sm sm:text-base font-semibold">{item.labelAr}</span>
                  <span className="text-xs font-bold shrink-0 tabular-nums text-[#0F766E]">
                    {isDone ? `الخطوة ${item.step} ✓` : 'اختر الآن'}
                  </span>
                </button>
              );
            })}

            {teethFeedback && (
              <div
                className={`p-3.5 rounded-xl border text-sm ${
                  teethFeedback.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : 'bg-amber-50 border-amber-200 text-amber-950'
                }`}
              >
                {teethFeedback.text}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // --- SCENARIO GAMES (Honesty, Sharing, AND any Parent-Customized Learning Goal) ---
  const scenarios = useCustomScenarioGame
    ? customScenarios!
    : product.gameType === 'honesty_choices'
      ? HONESTY_SCENARIOS
      : SHARING_SCENARIOS;

  const currentScenario = scenarios[scenarioIdx] ?? scenarios[0];
  const totalScenarios = scenarios.length;

  const handleScenarioPick = (opt: CustomGameScenario['options'][number]) => {
    if (scenarioFeedback || finished) return;
    const nextScore = opt.isBest ? scenarioScore + 1 : scenarioScore;
    setScenarioScore(nextScore);
    setScenarioFeedback({ ok: opt.isBest, text: opt.feedbackAr });
  };

  const handleNextScenario = () => {
    setScenarioFeedback(null);
    if (scenarioIdx + 1 >= totalScenarios) {
      setFinished(true);
      onComplete(scenarioScore, totalScenarios);
    } else {
      setScenarioIdx((i) => i + 1);
    }
  };

  return (
    <div
      className="space-y-5"
      data-testid={useCustomScenarioGame ? 'mini-game-custom' : `mini-game-${product.gameType}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-stone-500">
            {useCustomScenarioGame ? 'مواقف مخصّصة لهدفك التربوي' : 'مواقف حوارية عملية'} · الموقف{' '}
            {Math.min(scenarioIdx + 1, totalScenarios)} من {totalScenarios}
          </p>
          <h3 className="font-display text-xl font-bold text-slate-950 mt-0.5">
            {useCustomScenarioGame
              ? `كيف يتصرف ${childName} في هذه المواقف؟`
              : product.gameType === 'honesty_choices'
                ? `كيف يختار ${childName} التصرف الأمين؟`
                : `كيف يشارك ${childName} بذكاء؟`}
          </h3>
        </div>
        <div className="text-sm font-semibold text-[#0F766E] tabular-nums">
          إجابات النشاط: {scenarioScore} / {totalScenarios}
        </div>
      </div>

      <div className="h-2 w-full bg-stone-200/80 rounded-full overflow-hidden">
        <div
          className="h-full bg-[#0F766E] transition-all duration-300"
          style={{
            width: `${((finished ? totalScenarios : scenarioIdx) / totalScenarios) * 100}%`,
          }}
        />
      </div>

      {finished ? (
        <div className="p-6 bg-[#F0FDF4] border border-emerald-200/80 rounded-2xl text-center space-y-3">
          <Trophy className="w-10 h-10 text-[#C88A2B] mx-auto" aria-hidden="true" />
          <h4 className="font-display text-xl font-bold text-slate-950">
            أحسنت يا {childName}! أنهيت جميع مواقف النشاط
          </h4>
          <p className="text-sm text-slate-700">
            اختار {childName}{' '}
            <span className="font-bold tabular-nums">{scenarioScore}</span> من{' '}
            <span className="font-bold tabular-nums">{totalScenarios}</span> إجابات مناسبة داخل مواقف اللعبة.
          </p>
          <div className="p-3 bg-white/90 border border-stone-200 rounded-xl text-xs text-slate-600 flex items-start gap-2 text-right max-w-xl mx-auto">
            <Info className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" aria-hidden="true" />
            <span>{disclaimer}</span>
          </div>
          <button
            type="button"
            onClick={resetGame}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-stone-200 rounded-lg hover:bg-stone-50 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>أعد اللعب</span>
          </button>
        </div>
      ) : (
        <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-5">
          <p className="font-display text-lg sm:text-xl font-bold text-slate-950 leading-relaxed">
            {currentScenario.situationAr}
          </p>

          <div className="space-y-2.5">
            {currentScenario.options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={Boolean(scenarioFeedback)}
                onClick={() => handleScenarioPick(opt)}
                className="w-full text-right p-4 rounded-xl border border-stone-200 bg-[#FAF9F6] hover:bg-white hover:border-[#0F766E] disabled:opacity-65 text-sm sm:text-[15px] font-semibold text-slate-900 transition-all cursor-pointer"
              >
                {opt.labelAr}
              </button>
            ))}
          </div>

          {scenarioFeedback && (
            <div
              className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                scenarioFeedback.ok
                  ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                  : 'bg-amber-50/80 border-amber-200 text-amber-950'
              }`}
            >
              <div className="flex items-start gap-2.5 text-sm">
                {scenarioFeedback.ok ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <XCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <p>{scenarioFeedback.text}</p>
              </div>
              <button
                type="button"
                onClick={handleNextScenario}
                className="px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                {scenarioIdx + 1 >= totalScenarios ? 'عرض النتيجة' : 'الموقف التالي'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
