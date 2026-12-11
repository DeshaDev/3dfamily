import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Loader2,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  ARABIC_CHARACTERS,
  ART_STYLE_OPTIONS,
  ASPECT_RATIO_OPTIONS,
  BACKGROUND_OPTIONS,
  EXPRESSION_OPTIONS,
  RESOLUTION_OPTIONS,
  buildNanoBananaPrompt,
  validateGenerationRequest,
  type ArtStyleId,
  type BackgroundStyleId,
  type CharacterId,
  type ExpressionId,
  type GenerationTargetId,
  type ImageAspectRatio,
  type ImageResolution,
} from '../lib/characterEngine';
import { DEFAULT_CHARACTER_IMAGES, HERO_FAMILY_IMAGE_URL } from '../data/characterAssets';

export interface SavedGenerationItem {
  id: string;
  targetId: GenerationTargetId;
  targetLabelAr: string;
  imageUrl: string;
  promptUsed: string;
  resolution: ImageResolution;
  aspectRatio: ImageAspectRatio;
  createdAt: string;
}

interface NanoBananaStudioProps {
  selectedTarget: GenerationTargetId;
  onSelectTarget: (target: GenerationTargetId) => void;
  savedHistory: SavedGenerationItem[];
  onGenerationSuccess: (item: SavedGenerationItem) => void;
  onApplyToCharacterCard: (characterId: CharacterId, imageUrl: string) => void;
  onDeleteHistoryItem: (id: string) => void;
}

const TARGET_OPTIONS: { id: GenerationTargetId; labelAr: string }[] = [
  { id: 'sami', labelAr: 'سامي (بطل الألعاب)' },
  { id: 'boy', labelAr: 'الولد (آدم)' },
  { id: 'girl', labelAr: 'البنت (ليلى)' },
  { id: 'father', labelAr: 'الأب (كريم)' },
  { id: 'mother', labelAr: 'الأم المحجبة (سلمى)' },
  { id: 'family', labelAr: 'العائلة كاملة' },
];

export const NanoBananaStudio: React.FC<NanoBananaStudioProps> = ({
  selectedTarget,
  onSelectTarget,
  savedHistory,
  onGenerationSuccess,
  onApplyToCharacterCard,
  onDeleteHistoryItem,
}) => {
  const [artStyleId, setArtStyleId] = useState<ArtStyleId>('gouache_storybook');
  const [expressionId, setExpressionId] = useState<ExpressionId>('happy_wave');
  const [backgroundId, setBackgroundId] = useState<BackgroundStyleId>('pastel_solid');
  const [resolution, setResolution] = useState<ImageResolution>('2K');
  const [aspectRatio, setAspectRatio] = useState<ImageAspectRatio>('3:4');
  const [customNote, setCustomNote] = useState('');

  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [latestResult, setLatestResult] = useState<SavedGenerationItem | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [appliedNotice, setAppliedNotice] = useState(false);

  const livePrompt = useMemo(
    () =>
      buildNanoBananaPrompt({
        targetId: selectedTarget,
        artStyleId,
        expressionId,
        backgroundId,
        resolution,
        aspectRatio,
        customNote,
      }),
    [selectedTarget, artStyleId, expressionId, backgroundId, resolution, aspectRatio, customNote],
  );

  const currentTargetLabel =
    TARGET_OPTIONS.find((item) => item.id === selectedTarget)?.labelAr ?? 'الشخصية';

  const fallbackPreviewUrl =
    selectedTarget === 'family'
      ? HERO_FAMILY_IMAGE_URL
      : DEFAULT_CHARACTER_IMAGES[selectedTarget];

  const handleTargetChange = (target: GenerationTargetId) => {
    onSelectTarget(target);
    if (target === 'family') {
      setAspectRatio('16:9');
    } else if (aspectRatio === '16:9') {
      setAspectRatio('3:4');
    }
    setErrorMessage(null);
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(livePrompt);
    } catch {
      // Clipboard fallback
    }
    setCopiedPrompt(true);
    window.setTimeout(() => setCopiedPrompt(false), 2000);
  };

  const handleGenerate = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    setAppliedNotice(false);

    const validation = validateGenerationRequest({
      targetId: selectedTarget,
      artStyleId,
      expressionId,
      backgroundId,
      resolution,
      aspectRatio,
      customNote,
    });

    if (!validation.valid) {
      setErrorMessage(validation.errorAr ?? 'يرجى التحقق من الخيارات المدخلة.');
      return;
    }

    setIsGenerating(true);
    try {
      const response = await fetch('/api/generate-character', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetId: selectedTarget,
          artStyleId,
          expressionId,
          backgroundId,
          resolution,
          aspectRatio,
          customNote: customNote.trim(),
        }),
      });

      const payload = (await response.json()) as {
        imageUrl?: string;
        promptUsed?: string;
        resolution?: ImageResolution;
        aspectRatio?: ImageAspectRatio;
        createdAt?: string;
        error?: string;
      };

      if (!response.ok || !payload.imageUrl) {
        setErrorMessage(
          payload.error ?? 'تعذّر إتمام التوليد عبر Nano Banana 3. يرجى المحاولة لاحقاً.',
        );
        return;
      }

      const newItem: SavedGenerationItem = {
        id: `gen-${Date.now()}`,
        targetId: selectedTarget,
        targetLabelAr: currentTargetLabel,
        imageUrl: payload.imageUrl,
        promptUsed: payload.promptUsed ?? livePrompt,
        resolution: payload.resolution ?? resolution,
        aspectRatio: payload.aspectRatio ?? aspectRatio,
        createdAt: payload.createdAt ?? new Date().toISOString(),
      };

      setLatestResult(newItem);
      onGenerationSuccess(newItem);
    } catch {
      setErrorMessage('تعذّر الاتصال بخادم التوليد. تأكد من تشغيل التطبيق وحاول مجدداً.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadPreview = (imageUrl: string, label: string) => {
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `otsimo-${label.replace(/\s+/g, '-')}-nb3.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const displayedResult =
    latestResult && latestResult.targetId === selectedTarget ? latestResult : null;

  const activeBackdropHex =
    selectedTarget === 'family'
      ? '#FBF8F3'
      : (ARABIC_CHARACTERS.find((c) => c.id === selectedTarget)?.backdropHex ?? '#FFFFFF');

  return (
    <section id="studio" className="scroll-mt-20 py-12 sm:py-16 border-t border-slate-200/80 bg-white">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-1.5 pb-8">
          <p className="text-xs font-medium text-slate-500">
            ٠٢. استوديو التوليد المباشر ·{' '}
            <span className="font-mono-code" dir="ltr">
              gemini-nano-banana-3
            </span>
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
            توليد تعبيرات ووضعيات جديدة عبر Nano Banana 3
          </h2>
          <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed">
            خصّص الشخصية، التعبير، الخلفية، والدقة حتى 4K لتوليد نسخ جديدة متسقة مع نفس أسلوب Otsimo
            أو انسخ البرومبت الاحترافي مباشرة.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleGenerate}
            className="lg:col-span-7 space-y-6 bg-[#F8FAFC] border border-slate-200/90 rounded-2xl p-6 sm:p-8"
          >
            <div>
              <span className="block font-display text-sm font-bold text-slate-900 mb-2.5">
                الشخصية المطلوبة
              </span>
              <div className="flex flex-wrap gap-2" role="group" aria-label="اختيار الشخصية">
                {TARGET_OPTIONS.map((option) => {
                  const active = selectedTarget === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleTargetChange(option.id)}
                      className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg border transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0F766E] ${
                        active
                          ? 'bg-[#0F766E] text-white border-[#0F766E]'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:text-slate-950'
                      }`}
                    >
                      {option.labelAr}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block font-display text-sm font-bold text-slate-900 mb-2.5">
                الأسلوب الفني المميّز
              </span>
              <div className="flex flex-wrap gap-2" role="group" aria-label="اختيار الأسلوب الفني">
                {ART_STYLE_OPTIONS.map((styleOpt) => {
                  const active = artStyleId === styleOpt.id;
                  return (
                    <button
                      key={styleOpt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setArtStyleId(styleOpt.id)}
                      className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg border transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0F766E] ${
                        active
                          ? 'bg-[#0F766E] text-white border-[#0F766E]'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:text-slate-950'
                      }`}
                    >
                      {styleOpt.labelAr}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block font-display text-sm font-bold text-slate-900 mb-2.5">
                التعبير والوضعية
              </span>
              <div className="flex flex-wrap gap-2" role="group" aria-label="اختيار التعبير">
                {EXPRESSION_OPTIONS.map((option) => {
                  const active = expressionId === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setExpressionId(option.id)}
                      className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg border transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0F766E] ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {option.labelAr}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block font-display text-sm font-bold text-slate-900 mb-2.5">
                نمط الخلفية
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label="اختيار الخلفية">
                {BACKGROUND_OPTIONS.map((option) => {
                  const active = backgroundId === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setBackgroundId(option.id)}
                      className={`px-3 py-2.5 text-xs font-semibold rounded-lg border transition-colors duration-150 text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0F766E] ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {option.labelAr}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <span className="block font-display text-sm font-bold text-slate-900 mb-2">
                  دقة Nano Banana 3
                </span>
                <div className="inline-flex w-full p-1 bg-slate-200/70 rounded-lg" role="group" aria-label="اختيار الدقة">
                  {RESOLUTION_OPTIONS.map((resOption) => {
                    const active = resolution === resOption;
                    return (
                      <button
                        key={resOption}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setResolution(resOption)}
                        className={`flex-1 py-2 font-mono-code text-xs font-medium rounded-md transition-all cursor-pointer ${
                          active
                            ? 'bg-white text-slate-950 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {resOption}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block font-display text-sm font-bold text-slate-900 mb-2">
                  نسبة الأبعاد
                </span>
                <div className="inline-flex w-full p-1 bg-slate-200/70 rounded-lg" role="group" aria-label="اختيار نسبة الأبعاد">
                  {ASPECT_RATIO_OPTIONS.map((ratio) => {
                    const active = aspectRatio === ratio;
                    return (
                      <button
                        key={ratio}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setAspectRatio(ratio)}
                        className={`flex-1 py-2 font-mono-code text-xs font-medium rounded-md transition-all cursor-pointer ${
                          active
                            ? 'bg-white text-slate-950 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {ratio}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label
                  htmlFor="custom-art-note"
                  className="font-display text-sm font-bold text-slate-900"
                >
                  تفاصيل إضافية اختيارية (ملابس، أداة، لون حجاب...)
                </label>
                <span className="font-mono-code text-xs text-slate-400 tabular-nums">
                  {customNote.trim().length}/240
                </span>
              </div>
              <textarea
                id="custom-art-note"
                rows={2}
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="مثال: يحمل حقيبة مدرسية زرقاء صغيرة، أو حجاب باللون السماوي الفاتح..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
              />
            </div>

            <div className="pt-2">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-600">
                  معاينة البرومبت المرسل إلى Nano Banana 3
                </span>
                <button
                  type="button"
                  onClick={handleCopyPrompt}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:text-[#115E59] cursor-pointer py-1 px-2 rounded"
                >
                  {copiedPrompt ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>تم نسخ البرومبت</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>نسخ البرومبت</span>
                    </>
                  )}
                </button>
              </div>
              <pre
                dir="ltr"
                data-testid="live-prompt-preview"
                className="font-mono-code text-xs text-slate-600 bg-white border border-slate-200 rounded-lg p-3.5 whitespace-pre-wrap leading-relaxed max-h-32 overflow-y-auto"
              >
                {livePrompt}
              </pre>
            </div>

            {errorMessage && (
              <div
                role="alert"
                data-testid="studio-error-banner"
                className="flex items-start gap-3 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-sm leading-relaxed"
              >
                <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold">تنبيه التوليد المباشر</p>
                  <p className="text-amber-900/90 mt-0.5">{errorMessage}</p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="submit"
                disabled={isGenerating}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>جارٍ التوليد عبر Nano Banana 3...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    <span>توليد عبر Nano Banana 3</span>
                  </>
                )}
              </button>

              <p className="text-xs text-slate-500">
                النموذج: <span className="font-mono-code text-slate-700" dir="ltr">gemini-nano-banana-3</span> · الدقة:{' '}
                <span className="font-mono-code text-slate-700">{resolution}</span>
              </p>
            </div>
          </form>

          <div className="lg:col-span-5 space-y-5">
            <div className="bg-[#F8FAFC] border border-slate-200/90 rounded-2xl p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-950">
                    {displayedResult ? 'نتيجة Nano Banana 3 الجديدة' : `معاينة ${currentTargetLabel}`}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {displayedResult
                      ? `${displayedResult.resolution} · ${displayedResult.aspectRatio}`
                      : 'التصميم الأساسي الجاهز للاستخدام'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleDownloadPreview(
                      displayedResult?.imageUrl ?? fallbackPreviewUrl,
                      selectedTarget,
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:text-slate-950 bg-white border border-slate-200 hover:border-slate-300 rounded-lg transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>تحميل</span>
                </button>
              </div>

              <div
                className="relative overflow-hidden rounded-xl border border-slate-200/80 flex items-center justify-center min-h-[340px]"
                style={{ backgroundColor: activeBackdropHex }}
              >
                <img
                  src={displayedResult?.imageUrl ?? fallbackPreviewUrl}
                  alt={`معاينة ${currentTargetLabel}`}
                  referrerPolicy="no-referrer"
                  className={`w-full ${
                    selectedTarget === 'family'
                      ? 'aspect-video object-cover'
                      : 'max-h-[420px] object-contain'
                  }`}
                />

                {isGenerating && (
                  <div className="absolute inset-0 bg-white/80 backdrop-blur-xs flex flex-col items-center justify-center gap-3 p-6 text-center">
                    <Loader2 className="w-7 h-7 text-[#0F766E] animate-spin" aria-hidden="true" />
                    <p className="font-display text-sm font-bold text-slate-900">
                      جارٍ رسم {currentTargetLabel} بدقة {resolution}
                    </p>
                  </div>
                )}
              </div>

              {displayedResult && selectedTarget !== 'family' && (
                <div className="mt-4 pt-4 border-t border-slate-200/80 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onApplyToCharacterCard(selectedTarget, displayedResult.imageUrl);
                      setAppliedNotice(true);
                      window.setTimeout(() => setAppliedNotice(false), 2400);
                    }}
                    className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                  >
                    {appliedNotice ? 'تم اعتمادها في بطاقة الشخصية' : 'اعتمادها في بطاقة الشخصية'}
                  </button>
                  <span className="text-xs text-slate-500">تُحدّث أيضاً بطاقة العائلة</span>
                </div>
              )}
            </div>

            {savedHistory.length > 0 && (
              <div className="bg-[#F8FAFC] border border-slate-200/90 rounded-2xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    النسخ المولّدة مؤخراً ({savedHistory.length})
                  </h3>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {savedHistory.map((item) => (
                    <div
                      key={item.id}
                      className="group relative rounded-lg overflow-hidden border border-slate-200 bg-white"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTarget(item.targetId);
                          setLatestResult(item);
                        }}
                        className="block w-full aspect-square cursor-pointer"
                        aria-label={`عرض نسخة ${item.targetLabelAr}`}
                      >
                        <img
                          src={item.imageUrl}
                          alt={item.targetLabelAr}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteHistoryItem(item.id)}
                        aria-label={`حذف نسخة ${item.targetLabelAr}`}
                        className="absolute top-1.5 left-1.5 p-1.5 rounded bg-white/90 text-slate-600 hover:text-red-600 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
