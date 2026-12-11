import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  Copy,
  Gamepad2,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  buildPersonalizedStory,
  getProductById,
  getRecommendedNextProducts,
  type ProductTemplateId,
  type PurchasedExperience,
} from '../../lib/storyProductEngine';
import { PRODUCT_COVER_IMAGES } from '../../data/storyProductAssets';
import { EducationalMiniGames } from './EducationalMiniGames';

interface ExperiencePlayerModalProps {
  experience: PurchasedExperience;
  allPurchasedProductIds: readonly ProductTemplateId[];
  remainingCredits: number;
  onClose: () => void;
  onUpdateExperience: (updated: PurchasedExperience) => void;
  onStartNextTopic: (productId: ProductTemplateId, customGoal?: string) => void;
  onUnlockGameUpgrade: (experienceId: string) => void;
}

type PlayerTab = 'story' | 'game' | 'summary';

export const ExperiencePlayerModal: React.FC<ExperiencePlayerModalProps> = ({
  experience,
  allPurchasedProductIds,
  remainingCredits,
  onClose,
  onUpdateExperience,
  onStartNextTopic,
  onUnlockGameUpgrade,
}) => {
  const [activeTab, setActiveTab] = useState<PlayerTab>('story');
  const [pageIndex, setPageIndex] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const product = getProductById(experience.productId);
  const coverUrl = PRODUCT_COVER_IMAGES[experience.productId];
  const pages = buildPersonalizedStory(
    experience.productId,
    experience.child,
    experience.learningGoalAr,
    experience.chosenStoryBranch,
  );
  const currentPage = pages[pageIndex] ?? pages[0];

  const recommendations = getRecommendedNextProducts(
    experience.productId,
    allPurchasedProductIds,
  );

  const stopNarration = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  useEffect(() => {
    return () => stopNarration();
  }, []);

  const toggleNarration = () => {
    if (isSpeaking) {
      stopNarration();
      return;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      `${currentPage.headingAr}. ${currentPage.bodyAr}`,
    );
    utterance.lang = 'ar-SA';
    utterance.rate = 0.96;
    const arVoice = window.speechSynthesis
      .getVoices()
      .find((v) => v.lang.toLowerCase().startsWith('ar'));
    if (arVoice) utterance.voice = arVoice;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleNextPage = () => {
    stopNarration();
    if (pageIndex < pages.length - 1) {
      setPageIndex((i) => i + 1);
    } else {
      if (!experience.completedStory) {
        onUpdateExperience({ ...experience, completedStory: true });
      }
      setActiveTab(experience.includesGame ? 'game' : 'summary');
    }
  };

  const handleSelectBranch = (branchId: 'a' | 'b') => {
    onUpdateExperience({ ...experience, chosenStoryBranch: branchId });
  };

  const handleCopyShareLink = async () => {
    const fullUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${experience.shareUrlPath}`
        : experience.shareUrlPath;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`تجربة ${experience.titleAr}`}
      data-testid="experience-player-modal"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-4xl bg-[#FAF9F6] border border-stone-200 rounded-2xl shadow-xl overflow-hidden my-auto flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 bg-white border-b border-stone-200/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={experience.child.avatarUrl}
              alt={experience.child.name}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-full object-contain bg-stone-50 border border-stone-200 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs text-stone-500">
                {product.codeAr} · {product.categoryAr} · رقم التجربة{' '}
                <span className="font-mono-code tabular-nums">{experience.id}</span>
              </p>
              <h2 className="font-display text-lg font-bold text-slate-950 truncate">
                {experience.titleAr}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-stone-100 hover:bg-stone-200/80 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                  <span>تم نسخ الرابط الخاص</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>نسخ رابط التجربة</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                stopNarration();
                onClose();
              }}
              aria-label="إغلاق التجربة"
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-stone-100 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 3-Part Experience Stepper Tabs */}
        <div className="px-5 py-3 bg-white/80 border-b border-stone-200/70 flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" aria-label="أقسام التجربة" className="inline-flex p-1 bg-stone-100 rounded-xl gap-1">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'story'}
              onClick={() => {
                stopNarration();
                setActiveTab('story');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'story'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
              <span>١. القصة التفاعلية</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'game'}
              onClick={() => {
                stopNarration();
                setActiveTab('game');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'game'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Gamepad2 className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
              <span>٢. اللعبة التعليمية</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'summary'}
              onClick={() => {
                stopNarration();
                setActiveTab('summary');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'summary'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Award className="w-4 h-4 text-[#C88A2B]" aria-hidden="true" />
              <span>٣. ملخص ولي الأمر</span>
            </button>
          </div>

          <span className="text-xs text-stone-500">
            البطل: <strong className="text-slate-800">{experience.child.name}</strong> ·{' '}
            {experience.child.age} سنوات
          </span>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-7 overflow-y-auto flex-1 space-y-6">
          {activeTab === 'story' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Visual Spread */}
              <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-stone-200 bg-white min-h-[260px]">
                <img
                  src={coverUrl}
                  alt={experience.titleAr}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />
                <div className="absolute bottom-3 right-3 left-3 flex items-end justify-between gap-3">
                  <div className="text-white">
                    <p className="text-xs opacity-85">
                      صفحة {currentPage.pageNumber} من {pages.length}
                    </p>
                    <p className="font-display text-sm font-bold leading-snug">
                      بطل المغامرة: {experience.child.name}
                    </p>
                  </div>
                  <div className="w-16 h-16 rounded-xl bg-white/95 p-1 shadow-md shrink-0 overflow-hidden">
                    <img
                      src={experience.child.avatarUrl}
                      alt={experience.child.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </div>
                </div>
              </div>

              {/* Story Text & Branching Choice */}
              <div className="lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-6 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-stone-500">
                      الصفحة {currentPage.pageNumber} / {pages.length}
                    </span>
                    <button
                      type="button"
                      onClick={toggleNarration}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F766E] bg-[#0F766E]/8 hover:bg-[#0F766E]/15 rounded-lg transition-colors cursor-pointer"
                    >
                      {isSpeaking ? (
                        <>
                          <VolumeX className="w-4 h-4" aria-hidden="true" />
                          <span>إيقاف القراءة</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-4 h-4" aria-hidden="true" />
                          <span>استمع للصفحة</span>
                        </>
                      )}
                    </button>
                  </div>

                  <h3 className="font-display text-2xl font-extrabold text-slate-950 leading-snug">
                    {currentPage.headingAr}
                  </h3>

                  <p className="text-base text-slate-700 leading-[1.9]">{currentPage.bodyAr}</p>

                  {currentPage.choices && (
                    <div className="pt-2 space-y-2.5">
                      <p className="text-xs font-semibold text-stone-500">
                        اختر قرار {experience.child.name} لتحديد نهاية الحكاية:
                      </p>
                      {currentPage.choices.map((choice) => {
                        const isChosen = experience.chosenStoryBranch === choice.id;
                        return (
                          <button
                            key={choice.id}
                            type="button"
                            onClick={() => handleSelectBranch(choice.id)}
                            className={`w-full text-right p-3.5 rounded-xl border text-sm font-semibold transition-all cursor-pointer ${
                              isChosen
                                ? 'bg-[#0F766E]/8 border-[#0F766E] text-slate-950'
                                : 'bg-[#FAF9F6] border-stone-200 hover:border-stone-400 text-slate-800'
                            }`}
                          >
                            <div>{choice.labelAr}</div>
                            {isChosen && (
                              <p className="text-xs font-medium text-[#0F766E] mt-1">
                                {choice.outcomeLineAr}
                              </p>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <p className="text-xs text-stone-500 pt-2 border-t border-stone-100">
                    {currentPage.narratorNoteAr}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 pt-3 border-t border-stone-100">
                  <button
                    type="button"
                    disabled={pageIndex === 0}
                    onClick={() => {
                      stopNarration();
                      setPageIndex((i) => Math.max(0, i - 1));
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-stone-100 hover:bg-stone-200/80 disabled:opacity-40 rounded-lg cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    <span>الصفحة السابقة</span>
                  </button>

                  <button
                    type="button"
                    data-testid="story-next-btn"
                    onClick={handleNextPage}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs sm:text-sm font-display font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg cursor-pointer"
                  >
                    <span>
                      {pageIndex < pages.length - 1
                        ? 'الصفحة التالية'
                        : experience.includesGame
                          ? 'ابدأ اللعبة التعليمية الآن'
                          : 'عرض ملخص ولي الأمر'}
                    </span>
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'game' && (
            <div>
              {experience.includesGame ? (
                <div className="space-y-5">
                  <EducationalMiniGames
                    product={product}
                    child={experience.child}
                    onComplete={(score, maxScore) => {
                      onUpdateExperience({
                        ...experience,
                        completedStory: true,
                        completedGame: true,
                        gameScore: score,
                        gameMaxScore: maxScore,
                      });
                    }}
                  />
                  {experience.completedGame && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setActiveTab('summary')}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-display font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl cursor-pointer"
                      >
                        <span>الانتقال إلى النهاية وملخص ولي الأمر</span>
                        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center space-y-4 max-w-xl mx-auto">
                  <Gamepad2 className="w-10 h-10 text-[#0F766E] mx-auto" aria-hidden="true" />
                  <h3 className="font-display text-xl font-bold text-slate-950">
                    هذه النسخة تشمل القصة المخصصة فقط
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    يمكنك ترقية هذه التجربة بإضافة اللعبة التعليمية التفاعلية ({product.gameSummaryAr}) مقابل فارق بسيط لمرة واحدة ($4.00).
                  </p>
                  <button
                    type="button"
                    onClick={() => onUnlockGameUpgrade(experience.id)}
                    className="px-5 py-2.5 text-sm font-display font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-xl cursor-pointer"
                  >
                    أضف اللعبة التعليمية لهذه التجربة ($4.00)
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'summary' && (
            <div className="space-y-6" data-testid="parent-summary-view">
              {/* Completion Certificate + Parent Brief */}
              <div className="bg-white border border-stone-200 rounded-2xl p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-4 text-center space-y-2.5 p-4 bg-[#FAF9F6] rounded-xl border border-stone-200/70">
                  <img
                    src={experience.child.avatarUrl}
                    alt={experience.child.name}
                    referrerPolicy="no-referrer"
                    className="w-24 h-24 mx-auto object-contain rounded-xl bg-white p-1 border border-stone-200"
                  />
                  <p className="font-display text-lg font-extrabold text-slate-950">
                    أحسنت يا {experience.child.name}!
                  </p>
                  <p className="text-xs text-stone-600">
                    {experience.completedGame && experience.gameMaxScore
                      ? `نتيجة اللعبة التعليمية: ${experience.gameScore} من ${experience.gameMaxScore}`
                      : 'أتممت قراءة المغامرة بنجاح'}
                  </p>
                </div>

                <div className="md:col-span-8 space-y-4">
                  <div>
                    <p className="text-xs font-semibold text-[#0F766E]">ملخص ولي الأمر</p>
                    <h3 className="font-display text-xl font-bold text-slate-950 mt-0.5">
                      ما الذي تناولته تجربة «{experience.titleAr}»؟
                    </h3>
                  </div>

                  <p className="text-sm text-slate-700 leading-relaxed">
                    <strong>الهدف التعليمي:</strong> {experience.learningGoalAr}. {product.outcomeAr}
                  </p>

                  <div className="space-y-2 pt-2 border-t border-stone-100">
                    <p className="text-xs font-bold text-slate-800">
                      اقتراحان لتثبيت الفكرة في البيت اليوم:
                    </p>
                    <ul className="space-y-1.5 text-sm text-slate-600 list-disc pr-5">
                      {product.parentDinnerPromptsAr.map((tip) => (
                        <li key={tip}>{tip}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {/* Repeat Purchase Loop — Section 5 of User Brief */}
              <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#0F766E]">
                      شخصية {experience.child.name} محفوظة بالفعل · بدون إعادة رفع الصورة
                    </p>
                    <h4 className="font-display text-lg font-bold text-slate-950">
                      ماذا تريد أن يتعلّم {experience.child.name} في التجربة القادمة؟
                    </h4>
                  </div>
                  {remainingCredits > 0 && (
                    <span className="text-xs font-bold text-[#0F766E] tabular-nums">
                      لديك رصيد جاهز: {remainingCredits} تجربة مدفوعة مسبقاً
                    </span>
                  )}
                </div>

                {/* Contextual related ideas */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {recommendations.relatedIdeas.map((idea) => (
                    <button
                      key={idea.titleAr}
                      type="button"
                      onClick={() => {
                        stopNarration();
                        onStartNextTopic(idea.baseTemplateId, idea.goalAr);
                      }}
                      className="text-right p-4 rounded-xl border border-stone-200 bg-[#FAF9F6] hover:bg-white hover:border-[#0F766E] transition-all space-y-1.5 cursor-pointer"
                    >
                      <p className="font-display text-sm font-bold text-slate-950">
                        {idea.titleAr}
                      </p>
                      <p className="text-xs text-slate-600 leading-relaxed">{idea.goalAr}</p>
                      <p className="text-xs font-semibold text-[#0F766E] pt-1">
                        صمّمها لشخصية {experience.child.name} المحفوظة ←
                      </p>
                    </button>
                  ))}
                </div>

                {/* Other flagship products */}
                <div className="pt-3 border-t border-stone-100 flex flex-wrap items-center gap-2">
                  <span className="text-xs text-stone-500">أو اختر منتجاً آخر من المتجر:</span>
                  {recommendations.otherProducts.map((other) => (
                    <button
                      key={other.id}
                      type="button"
                      onClick={() => {
                        stopNarration();
                        onStartNextTopic(other.id, other.defaultGoalAr);
                      }}
                      className="px-3 py-1.5 text-xs font-semibold text-slate-800 bg-stone-100 hover:bg-stone-200/80 rounded-lg transition-colors cursor-pointer"
                    >
                      {other.categoryAr}: {other.defaultTitleAr}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
