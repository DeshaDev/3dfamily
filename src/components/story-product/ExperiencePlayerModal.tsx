import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  Copy,
  Gamepad2,
  ImagePlus,
  Info,
  Loader2,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  getCurrencyById,
  getProductById,
  getRecommendedNextProducts,
  type ProductTemplateId,
  type PurchasedExperience,
} from '../../lib/storyProductEngine';
import { getStoryPageSceneUrl } from '../../data/storyProductAssets';
import { EducationalMiniGames } from './EducationalMiniGames';

interface ExperiencePlayerModalProps {
  experience: PurchasedExperience;
  profileKey: string;
  accessToken?: string;
  allPurchasedProductIds: readonly ProductTemplateId[];
  remainingCredits: number;
  geminiConfigured: boolean;
  onClose: () => void;
  onExperienceUpdated: (updated: PurchasedExperience) => void;
  onStartNextTopic: (productId: ProductTemplateId, customGoal?: string) => void;
  onUnlockGameUpgrade: (experience: PurchasedExperience) => Promise<void>;
}

type PlayerTab = 'story' | 'game' | 'summary';

export const ExperiencePlayerModal: React.FC<ExperiencePlayerModalProps> = ({
  experience,
  profileKey,
  accessToken,
  allPurchasedProductIds,
  remainingCredits,
  geminiConfigured,
  onClose,
  onExperienceUpdated,
  onStartNextTopic,
  onUnlockGameUpgrade,
}) => {
  const [activeTab, setActiveTab] = useState<PlayerTab>('story');
  const [pageIndex, setPageIndex] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);

  // Saved studio Arabic narration audio state
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  // Child-in-scene AI illustration generation state
  const [isGeneratingScene, setIsGeneratingScene] = useState(false);
  const [generatingAllProgress, setGeneratingAllProgress] = useState<string | null>(null);
  const [sceneError, setSceneError] = useState<string | null>(null);
  const [isRetryingStory, setIsRetryingStory] = useState(false);
  const [retryStoryError, setRetryStoryError] = useState<string | null>(null);
  const [isUpgradingGame, setIsUpgradingGame] = useState(false);
  const autoAttemptedPagesRef = useRef<Set<number>>(new Set());

  const effectiveToken = accessToken || experience.accessToken || undefined;
  const authHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Profile-Key': profileKey,
  };

  const product = getProductById(experience.productId);
  const currency = getCurrencyById(experience.currency);
  const pages = experience.storyPages;
  const rawPage = pages[pageIndex] ?? pages[0];

  // Dynamically reflect chosen Page 3 branch on Page 4
  const page3 = pages[2];
  const chosenChoiceObj =
    experience.chosenStoryBranch && page3?.choices
      ? page3.choices.find((c) => c.id === experience.chosenStoryBranch)
      : undefined;

  const currentPageBodyAr =
    rawPage.pageNumber === 4 && chosenChoiceObj?.branchEndingAr
      ? `${chosenChoiceObj.branchEndingAr} ${rawPage.bodyAr.split('. ').slice(1).join('. ') || ''}`.trim()
      : rawPage.bodyAr;

  const pageKey = String(rawPage.pageNumber);
  const hasCustomChildScene = Boolean(experience.pageSceneUrls?.[pageKey]);
  const currentSceneUrl = getStoryPageSceneUrl(
    experience.productId,
    rawPage.pageNumber,
    experience.pageSceneUrls,
  );
  const savedAudioUrl = experience.pageAudioUrls?.[pageKey];

  const recommendations = getRecommendedNextProducts(
    experience.productId,
    allPurchasedProductIds,
    {
      childAge: experience.child.age,
      gameScore: experience.gameScore,
      gameMaxScore: experience.gameMaxScore,
    },
  );

  const stopAudio = () => {
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlayingAudio(false);
  };

  useEffect(() => {
    return () => stopAudio();
  }, []);

  useEffect(() => {
    stopAudio();
    setAudioError(null);
    setSceneError(null);
  }, [pageIndex, activeTab]);

  const persistProgress = async (patch: {
    completedStory?: boolean;
    completedGame?: boolean;
    gameScore?: number;
    gameMaxScore?: number;
    chosenStoryBranch?: 'a' | 'b';
  }) => {
    onExperienceUpdated({ ...experience, ...patch });
    try {
      const res = await fetch(`/api/experiences/${encodeURIComponent(experience.id)}`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ token: effectiveToken, ...patch }),
      });
      if (res.ok) {
        const data = (await res.json()) as { experience?: PurchasedExperience };
        if (data.experience) onExperienceUpdated(data.experience);
      }
    } catch {
      // Non-fatal network error
    }
  };

  const playUrlInAudioElement = (url: string) => {
    stopAudio();
    const audio = new Audio(url);
    audioElRef.current = audio;
    audio.onended = () => setIsPlayingAudio(false);
    audio.onerror = () => {
      setIsPlayingAudio(false);
      setAudioError('تعذّر تشغيل التسجيل الصوتي المحفوظ.');
    };
    setIsPlayingAudio(true);
    audio.play().catch(() => {
      setIsPlayingAudio(false);
      setAudioError('انقر مرة أخرى لتشغيل الصوت في المتصفح.');
    });
  };

  const handleToggleStudioAudio = async () => {
    if (isPlayingAudio) {
      stopAudio();
      return;
    }
    setAudioError(null);

    if (savedAudioUrl) {
      playUrlInAudioElement(savedAudioUrl);
      return;
    }

    setIsGeneratingAudio(true);
    try {
      const res = await fetch(`/api/experiences/${encodeURIComponent(experience.id)}/audio`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          token: effectiveToken,
          pageNumber: rawPage.pageNumber,
          textOverride: `${rawPage.headingAr}. ${currentPageBodyAr}`,
        }),
      });
      const data = (await res.json()) as {
        audioUrl?: string;
        experience?: PurchasedExperience;
        error?: string;
      };
      if (!res.ok || !data.audioUrl) {
        setAudioError(data.error ?? 'تعذّر توليد التسجيل الصوتي العربي حالياً.');
        return;
      }
      if (data.experience) {
        onExperienceUpdated(data.experience);
      }
      playUrlInAudioElement(data.audioUrl);
    } catch {
      setAudioError('تعذّر الاتصال بالخادم لتوليد التسجيل الصوتي.');
    } finally {
      setIsGeneratingAudio(false);
    }
  };

  const handleFallbackBrowserVoice = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    stopAudio();
    const utterance = new SpeechSynthesisUtterance(`${rawPage.headingAr}. ${currentPageBodyAr}`);
    utterance.lang = 'ar-SA';
    utterance.rate = 0.96;
    const arVoice = window.speechSynthesis
      .getVoices()
      .find((v) => v.lang.toLowerCase().startsWith('ar'));
    if (arVoice) utterance.voice = arVoice;
    utterance.onend = () => setIsPlayingAudio(false);
    utterance.onerror = () => setIsPlayingAudio(false);
    setIsPlayingAudio(true);
    window.speechSynthesis.speak(utterance);
  };

  const generateSceneForPageNumber = async (targetPageNum: number): Promise<boolean> => {
    setSceneError(null);
    setIsGeneratingScene(true);
    try {
      const res = await fetch(
        `/api/experiences/${encodeURIComponent(experience.id)}/generate-scene`,
        {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            token: effectiveToken,
            pageNumber: targetPageNum,
          }),
        },
      );
      const data = (await res.json()) as {
        sceneUrl?: string;
        experience?: PurchasedExperience;
        error?: string;
      };
      if (!res.ok || !data.sceneUrl) {
        setSceneError(
          data.error ??
            'تعذّر دمج شخصية الطفل في هذا المشهد حالياً. تأكد من تفعيل Gemini API في Settings > Secrets.',
        );
        return false;
      }
      if (data.experience) {
        onExperienceUpdated(data.experience);
      }
      return true;
    } catch {
      setSceneError('تعذّر الاتصال بالخادم لتوليد المشهد.');
      return false;
    } finally {
      setIsGeneratingScene(false);
    }
  };

  const handleGenerateChildInScene = async () => {
    await generateSceneForPageNumber(rawPage.pageNumber);
  };

  const handleGenerateAllChildScenes = async () => {
    setSceneError(null);
    for (const p of pages) {
      if (experience.pageSceneUrls?.[String(p.pageNumber)]) continue;
      setGeneratingAllProgress(`جارٍ رسم مشهد الصفحة ${p.pageNumber} من ${pages.length}...`);
      const ok = await generateSceneForPageNumber(p.pageNumber);
      if (!ok) break;
    }
    setGeneratingAllProgress(null);
  };

  // Automatic child-in-scene generation when parent opted in (e.g. after 2.5D photo transform)
  useEffect(() => {
    if (
      activeTab === 'story' &&
      experience.autoGenerateChildScenes &&
      geminiConfigured &&
      !hasCustomChildScene &&
      !isGeneratingScene &&
      !autoAttemptedPagesRef.current.has(rawPage.pageNumber)
    ) {
      autoAttemptedPagesRef.current.add(rawPage.pageNumber);
      void generateSceneForPageNumber(rawPage.pageNumber);
    }
  }, [activeTab, rawPage.pageNumber, experience.autoGenerateChildScenes, geminiConfigured, hasCustomChildScene]);

  const handleRetryAiStory = async () => {
    setRetryStoryError(null);
    setIsRetryingStory(true);
    try {
      const res = await fetch(
        `/api/experiences/${encodeURIComponent(experience.id)}/regenerate-story`,
        {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({ token: effectiveToken }),
        },
      );
      const data = (await res.json()) as { experience?: PurchasedExperience; error?: string };
      if (!res.ok || !data.experience) {
        setRetryStoryError(data.error ?? 'تعذّر إعادة توليد القصة بالذكاء الاصطناعي حالياً.');
        return;
      }
      onExperienceUpdated(data.experience);
    } catch {
      setRetryStoryError('تعذّر الاتصال بالخادم لإعادة التوليد.');
    } finally {
      setIsRetryingStory(false);
    }
  };

  const handleNextPage = () => {
    stopAudio();
    if (pageIndex < pages.length - 1) {
      setPageIndex((i) => i + 1);
    } else {
      if (!experience.completedStory) {
        void persistProgress({ completedStory: true });
      }
      setActiveTab(experience.includesGame ? 'game' : 'summary');
    }
  };

  const handleCopyShareLink = async () => {
    let sharePath = experience.shareUrlPath;
    if (!sharePath) {
      try {
        const res = await fetch(
          `/api/experiences/${encodeURIComponent(experience.id)}/share-link`,
          {
            method: 'POST',
            headers: authHeaders,
            body: JSON.stringify({ token: effectiveToken }),
          },
        );
        if (res.ok) {
          const data = (await res.json()) as { shareUrlPath?: string };
          sharePath = data.shareUrlPath ?? '';
        }
      } catch {
        // Ignore network failure
      }
    }
    if (!sharePath) return;
    const fullUrl =
      typeof window !== 'undefined' ? `${window.location.origin}${sharePath}` : sharePath;
    try {
      await navigator.clipboard.writeText(fullUrl);
    } catch {
      // Clipboard fallback
    }
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2200);
  };

  const isFallbackStory =
    experience.storySource === 'fallback_timeout' || experience.storySource === 'fallback_error';
  const generatedSceneCount = Object.keys(experience.pageSceneUrls ?? {}).length;
  const childPortraitUrl = experience.child.character25dUrl || experience.child.avatarUrl;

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
              src={childPortraitUrl}
              alt={experience.child.name}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-full object-contain bg-stone-50 border border-stone-200 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs text-stone-500">
                {experience.isCustomPersonalized ? 'تجربة مخصّصة لهدفك' : product.categoryAr} · رقم
                التجربة <span className="font-mono-code tabular-nums">{experience.id}</span> ·{' '}
                {experience.paymentStatus === 'paid'
                  ? 'مدفوعة'
                  : experience.paymentStatus === 'credit_redeemed'
                    ? 'من الرصيد المسبق'
                    : 'نسخة معاينة'}
              </p>
              <h2 className="font-display text-lg font-bold text-slate-950 truncate">
                {experience.titleAr}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="copy-share-link-btn"
              onClick={handleCopyShareLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-stone-100 hover:bg-stone-200/80 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                  <span>تم نسخ رابط الأجهزة</span>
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
                stopAudio();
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
          <div
            role="tablist"
            aria-label="أقسام التجربة"
            className="inline-flex flex-wrap max-w-full p-1 bg-stone-100 rounded-xl gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'story'}
              onClick={() => setActiveTab('story')}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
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
              onClick={() => setActiveTab('game')}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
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
              onClick={() => setActiveTab('summary')}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'summary'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Award className="w-4 h-4 text-[#C88A2B]" aria-hidden="true" />
              <span>٣. ملخص ودليل ولي الأمر</span>
            </button>
          </div>

          <span className="text-xs text-stone-500">
            البطل: <strong className="text-slate-800">{experience.child.name}</strong> ·{' '}
            {experience.child.age} سنوات
          </span>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-7 overflow-y-auto flex-1 space-y-6">
          {/* Transparent Notice Whenever AI Fallback Occurred (NEVER silently hide fallback!) */}
          {isFallbackStory && (
            <div
              data-testid="fallback-story-notice"
              className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <p className="text-xs font-bold text-amber-950">
                  تنويه شفاف: تم إنشاء هذه النسخة بالمحرّك التربوي البديل
                </p>
                <p className="text-xs text-amber-900 leading-relaxed">
                  {experience.storySourceNoteAr ??
                    'لم يكتمل التوليد المخصص بالذكاء الاصطناعي في الوقت المحدد، فاستخدم الخادم المحرّك التربوي البديل.'}
                </p>
                {retryStoryError && (
                  <p role="alert" className="text-xs text-red-700 font-medium">
                    {retryStoryError}
                  </p>
                )}
              </div>
              <button
                type="button"
                data-testid="retry-ai-story-btn"
                disabled={isRetryingStory || !geminiConfigured}
                onClick={handleRetryAiStory}
                className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-display font-bold text-white bg-amber-900 hover:bg-amber-800 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
              >
                {isRetryingStory ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    <span>جارٍ التوليد المخصص...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>إعادة محاولة التوليد بالذكاء الاصطناعي</span>
                  </>
                )}
              </button>
            </div>
          )}

          {activeTab === 'story' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Visual Spread — Distinct Scene Per Page + Real AI Child-in-Scene Integration */}
              <div className="lg:col-span-5 space-y-3">
                <div className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-stone-200 bg-white">
                  <img
                    data-testid="story-page-scene-img"
                    src={currentSceneUrl}
                    alt={`مشهد الصفحة ${rawPage.pageNumber}: ${rawPage.headingAr}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />
                  <div className="absolute bottom-3 right-3 left-3 flex items-end justify-between gap-3">
                    <div className="text-white">
                      <p className="text-[11px] opacity-90">
                        مشهد الصفحة {rawPage.pageNumber} من {pages.length} ·{' '}
                        {hasCustomChildScene
                          ? `مدمجة فيه شخصية ${experience.child.name}`
                          : 'مشهد مصوّر للقصة'}
                      </p>
                      <p className="font-display text-sm font-bold leading-snug">
                        {rawPage.headingAr}
                      </p>
                    </div>
                    {!hasCustomChildScene && (
                      <div className="w-14 h-14 rounded-xl bg-white/95 p-1 shadow-md shrink-0 overflow-hidden">
                        <img
                          src={childPortraitUrl}
                          alt={experience.child.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Honest Child-in-Scene AI Generation Action (Single Page + All 4 Pages) */}
                <div className="p-3 bg-white border border-stone-200/90 rounded-xl space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-slate-600">
                      {generatingAllProgress
                        ? generatingAllProgress
                        : hasCustomChildScene
                          ? `تم رسم هذا المشهد بدمج شخصية ${experience.child.name} وحفظه في قاعدة البيانات.`
                          : `رسوم القصة جاهزة؛ ويمكنك دمج شخصية ${experience.child.name} داخل هذا المشهد أو داخل الصفحات الأربع كلها.`}
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      data-testid="generate-page-scene-btn"
                      disabled={isGeneratingScene || Boolean(generatingAllProgress) || !geminiConfigured}
                      onClick={handleGenerateChildInScene}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F766E] bg-[#0F766E]/8 hover:bg-[#0F766E]/15 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                    >
                      {isGeneratingScene ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          <span>جارٍ رسم المشهد...</span>
                        </>
                      ) : (
                        <>
                          <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {hasCustomChildScene
                              ? `إعادة رسم الصفحة ${rawPage.pageNumber}`
                              : `ادمج ${experience.child.name} هنا`}
                          </span>
                        </>
                      )}
                    </button>

                    {generatedSceneCount < pages.length && (
                      <button
                        type="button"
                        data-testid="generate-all-scenes-btn"
                        disabled={isGeneratingScene || Boolean(generatingAllProgress) || !geminiConfigured}
                        onClick={handleGenerateAllChildScenes}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-stone-100 hover:bg-stone-200 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                        <span>ارسم الصفحات الـ ٤ كلها</span>
                      </button>
                    )}
                  </div>
                  {!geminiConfigured && (
                    <p className="text-[11px] text-stone-500">
                      توليد المشاهد المدمجة بالشخصية يتطلب تفعيل Gemini API في Settings &gt; Secrets.
                    </p>
                  )}
                  {sceneError && (
                    <p role="alert" className="text-[11px] text-red-700 font-medium">
                      {sceneError}
                    </p>
                  )}
                </div>
              </div>

              {/* Child-Facing Story Text & Branching Choice (ZERO author/parent notes shown to the child!) */}
              <div className="lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-6 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-medium text-stone-500">
                      الصفحة {rawPage.pageNumber} من {pages.length}
                    </span>

                    <button
                      type="button"
                      disabled={isGeneratingAudio}
                      onClick={handleToggleStudioAudio}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F766E] bg-[#0F766E]/8 hover:bg-[#0F766E]/15 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      {isGeneratingAudio ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          <span>جارٍ تجهيز الصوت العربي وحفظه...</span>
                        </>
                      ) : isPlayingAudio ? (
                        <>
                          <VolumeX className="w-4 h-4" aria-hidden="true" />
                          <span>إيقاف القراءة</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-4 h-4" aria-hidden="true" />
                          <span>
                            {savedAudioUrl
                              ? 'استمع بالتسجيل العربي المحفوظ'
                              : 'استمع بصوت الراوي العربي'}
                          </span>
                        </>
                      )}
                    </button>
                  </div>

                  {audioError && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
                      <span>{audioError}</span>
                      <button
                        type="button"
                        onClick={handleFallbackBrowserVoice}
                        className="underline font-semibold text-amber-900 cursor-pointer"
                      >
                        جرّب صوت المتصفح مؤقتاً
                      </button>
                    </div>
                  )}

                  <h3 className="font-display text-2xl font-extrabold text-slate-950 leading-snug">
                    {rawPage.headingAr}
                  </h3>

                  <p
                    data-testid="child-story-body"
                    className="text-base text-slate-700 leading-[1.95]"
                  >
                    {currentPageBodyAr}
                  </p>

                  {rawPage.choices && (
                    <div className="pt-2 space-y-2.5">
                      <p className="text-xs font-semibold text-stone-500">
                        اختر قرار {experience.child.name} لتحديد نهاية الحكاية:
                      </p>
                      {rawPage.choices.map((choice) => {
                        const isChosen = experience.chosenStoryBranch === choice.id;
                        return (
                          <button
                            key={choice.id}
                            type="button"
                            onClick={() => void persistProgress({ chosenStoryBranch: choice.id })}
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
                </div>

                {/* Page indicators + Navigation */}
                <div className="flex items-center justify-between gap-3 pt-4 border-t border-stone-100">
                  <button
                    type="button"
                    disabled={pageIndex === 0}
                    onClick={() => setPageIndex((i) => Math.max(0, i - 1))}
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
                    customScenarios={experience.customScenarios}
                    assessmentDisclaimerAr={experience.parentSummary.assessmentDisclaimerAr}
                    onComplete={(score, maxScore) => {
                      void persistProgress({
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
                    يمكنك إضافة اللعبة التعليمية التفاعلية المرتبطة بهذه التجربة مقابل{' '}
                    <span dir="ltr" className="inline-block font-bold text-slate-900">
                      {currency.upgradeGamePrice.formattedAr}
                    </span>{' '}
                    لمرة واحدة.
                  </p>
                  <button
                    type="button"
                    disabled={isUpgradingGame}
                    onClick={async () => {
                      setIsUpgradingGame(true);
                      try {
                        await onUnlockGameUpgrade(experience);
                      } finally {
                        setIsUpgradingGame(false);
                      }
                    }}
                    className="px-5 py-2.5 text-sm font-display font-bold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-xl cursor-pointer"
                  >
                    {isUpgradingGame
                      ? 'جارٍ فتح اللعبة...'
                      : `أضف اللعبة التعليمية (${currency.upgradeGamePrice.formattedAr})`}
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'summary' && (
            <div className="space-y-6" data-testid="parent-summary-view">
              {/* Completion Certificate + Parent Brief */}
              <div className="bg-white border border-stone-200 rounded-2xl p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                <div className="md:col-span-4 text-center space-y-2.5 p-4 bg-[#FAF9F6] rounded-xl border border-stone-200/70">
                  <img
                    src={childPortraitUrl}
                    alt={experience.child.name}
                    referrerPolicy="no-referrer"
                    className="w-24 h-24 mx-auto object-contain rounded-xl bg-white p-1 border border-stone-200"
                  />
                  <p className="font-display text-lg font-extrabold text-slate-950">
                    أحسنت يا {experience.child.name}!
                  </p>
                  <p className="text-xs text-stone-600">
                    {experience.completedGame && experience.gameMaxScore
                      ? `إجابات مواقف النشاط: ${experience.gameScore} من ${experience.gameMaxScore}`
                      : 'أتممت قراءة المغامرة بنجاح'}
                  </p>
                </div>

                <div className="md:col-span-8 space-y-4">
                  <div>
                    <p className="text-xs font-semibold text-[#0F766E]">
                      قسم مخصّص لولي الأمر فقط
                    </p>
                    <h3 className="font-display text-xl font-bold text-slate-950 mt-0.5">
                      ملخص تجربة «{experience.titleAr}»
                    </h3>
                  </div>

                  <p className="text-sm text-slate-700 leading-relaxed">
                    <strong>الهدف التربوي:</strong> {experience.learningGoalAr}.{' '}
                    {experience.parentSummary.summaryAr}
                  </p>

                  {/* Honest Pedagogical Disclaimer */}
                  <div className="p-3.5 bg-[#FAF9F6] border border-stone-200/90 rounded-xl flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
                    <Info className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{experience.parentSummary.assessmentDisclaimerAr}</span>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-stone-100">
                    <p className="text-xs font-bold text-slate-800">
                      اقتراحات عملية للحوار في البيت اليوم:
                    </p>
                    <ul className="space-y-1.5 text-sm text-slate-600 list-disc pr-5">
                      {experience.parentSummary.dinnerPromptsAr.map((tip) => (
                        <li key={tip}>{tip}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Author / Pedagogical Notes Separated from Child's Reading Screen */}
                  <details className="pt-2 border-t border-stone-100">
                    <summary className="text-xs font-semibold text-stone-600 hover:text-slate-900 cursor-pointer select-none">
                      ملاحظات تربوية لولي الأمر حول بناء صفحات القصة (مخفية عن شاشة الطفل)
                    </summary>
                    <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600 pr-4 list-disc">
                      {pages.map((p) => (
                        <li key={p.pageNumber}>
                          <strong>صفحة {p.pageNumber}:</strong> {p.parentDesignNoteAr}
                        </li>
                      ))}
                    </ul>
                  </details>
                </div>
              </div>

              {/* Smart Repeat-Purchase Recommendations Using Saved Child Profile */}
              <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#0F766E]">
                      ملف {experience.child.name} محفوظ في قاعدة البيانات · بدون إعادة إدخال البيانات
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

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {recommendations.relatedIdeas.map((idea) => (
                    <button
                      key={idea.titleAr}
                      type="button"
                      onClick={() => {
                        stopAudio();
                        onStartNextTopic(idea.baseTemplateId, idea.goalAr);
                      }}
                      className="text-right p-4 rounded-xl border border-stone-200 bg-[#FAF9F6] hover:bg-white hover:border-[#0F766E] transition-all space-y-1.5 cursor-pointer flex flex-col justify-between"
                    >
                      <div className="space-y-1">
                        <p className="text-[11px] font-semibold text-[#0F766E]">{idea.reasonAr}</p>
                        <p className="font-display text-sm font-bold text-slate-950">
                          {idea.titleAr}
                        </p>
                        <p className="text-xs text-slate-600 leading-relaxed">{idea.goalAr}</p>
                      </div>
                      <p className="text-xs font-semibold text-slate-900 pt-2">
                        ابدأها لشخصية {experience.child.name} ←
                      </p>
                    </button>
                  ))}
                </div>

                <div className="pt-3 border-t border-stone-100 flex flex-wrap items-center gap-2">
                  <span className="text-xs text-stone-500">أو اختر تجربة جاهزة أخرى:</span>
                  {recommendations.otherProducts.map((other) => (
                    <button
                      key={other.id}
                      type="button"
                      onClick={() => {
                        stopAudio();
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
