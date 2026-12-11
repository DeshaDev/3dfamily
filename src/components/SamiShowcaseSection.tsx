import React, { useState } from 'react';
import { Download, Gamepad2, Image as ImageIcon, Sparkles } from 'lucide-react';
import {
  SAMI_CUTOUT_WHITE_URL,
  SAMI_ORIGINAL_PHOTO_URL,
  SAMI_SPRITE_URLS,
} from '../data/characterAssets';

interface SamiShowcaseSectionProps {
  onPlayAsSami: () => void;
  onCustomizeSami: () => void;
}

type SamiPoseKey = keyof typeof SAMI_SPRITE_URLS;

const POSE_OPTIONS: readonly { id: SamiPoseKey; labelAr: string; filename: string }[] = [
  { id: 'standing', labelAr: 'الوقوف', filename: 'sami-game-standing.jpg' },
  { id: 'runA', labelAr: 'الركض ١', filename: 'sami-game-run-1.jpg' },
  { id: 'runB', labelAr: 'الركض ٢', filename: 'sami-game-run-2.jpg' },
  { id: 'jump', labelAr: 'القفز', filename: 'sami-game-jump.jpg' },
];

export const SamiShowcaseSection: React.FC<SamiShowcaseSectionProps> = ({
  onPlayAsSami,
  onCustomizeSami,
}) => {
  const [cutoutView, setCutoutView] = useState<'white' | 'original'>('white');
  const [activePose, setActivePose] = useState<SamiPoseKey>('standing');

  const currentPoseMeta =
    POSE_OPTIONS.find((p) => p.id === activePose) ?? POSE_OPTIONS[0];
  const currentSpriteUrl = SAMI_SPRITE_URLS[activePose];

  const triggerDownload = (url: string, filename: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <section
      id="sami-studio"
      className="scroll-mt-20 pt-5 pb-8 sm:pt-7 sm:pb-10 bg-gradient-to-b from-white to-[#F8FAFC] border-b border-slate-200/80"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold text-[#C82333]">
              شخصية الألعاب المخصصة · قص احترافي بخلفية بيضاء + شبه ١٠٠٪ داخل اللعبة
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-950 tracking-tight leading-tight">
              شخصية «سامي» الحقيقية جاهزة للّعب والتحميل
            </h1>
            <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed">
              نفس وجه سامي وملامحه وشعره وقميصه الكاروهات تماماً: قص نقي على خلفية بيضاء، وشخصية ألعاب متكاملة بوضعيات الوقوف والركض والقفز تلعب بها مباشرة بنفس الشكل داخل اللعبة.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
            <button
              type="button"
              data-testid="play-sami-cta"
              onClick={onPlayAsSami}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-display font-bold text-white bg-[#0F766E] hover:bg-[#115E59] active:scale-[0.99] rounded-xl transition-all whitespace-nowrap cursor-pointer shadow-xs"
            >
              <Gamepad2 className="w-4 h-4" aria-hidden="true" />
              <span>العب بشخصية سامي الآن</span>
            </button>

            <button
              type="button"
              onClick={onCustomizeSami}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
              <span>وضعيات جديدة لسامي</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* Card 1: Pure White Background Cutout */}
          <article
            data-testid="sami-cutout-card"
            className="flex flex-col bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-950">
                  ١. قص احترافي بخلفية بيضاء نقية
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  خلفية بيضاء خالصة <span className="font-mono-code">#FFFFFF</span> مع حواف شعر طبيعية دقيقة
                </p>
              </div>

              <div
                role="group"
                aria-label="مقارنة قص الخلفية البيضاء بالصورة الأصلية"
                className="inline-flex p-1 bg-slate-100 rounded-lg"
              >
                <button
                  type="button"
                  aria-pressed={cutoutView === 'white'}
                  onClick={() => setCutoutView('white')}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    cutoutView === 'white'
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  خلفية بيضاء
                </button>
                <button
                  type="button"
                  aria-pressed={cutoutView === 'original'}
                  onClick={() => setCutoutView('original')}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    cutoutView === 'original'
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  الأصلية
                </button>
              </div>
            </div>

            <div className="flex-1 bg-white p-3 sm:p-4 flex items-center justify-center min-h-[300px]">
              <img
                src={cutoutView === 'white' ? SAMI_CUTOUT_WHITE_URL : SAMI_ORIGINAL_PHOTO_URL}
                alt={
                  cutoutView === 'white'
                    ? 'سامي — صورة مقصوصة باحترافية على خلفية بيضاء نقية'
                    : 'الصورة الأصلية قبل إزالة الخلفية'
                }
                referrerPolicy="no-referrer"
                className="max-h-[340px] w-full object-contain rounded-xl"
              />
            </div>

            <div className="px-5 py-4 bg-[#F8FAFC] border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 text-xs text-slate-600">
                <ImageIcon className="w-4 h-4 text-slate-400" aria-hidden="true" />
                <span>جاهز للبطاقات والبروفايل والتصميم</span>
              </div>

              <button
                type="button"
                onClick={() => triggerDownload(SAMI_CUTOUT_WHITE_URL, 'sami-white-background.jpg')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-800 hover:text-slate-950 bg-white border border-slate-200 hover:border-slate-300 rounded-lg transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>تحميل القص (خلفية بيضاء)</span>
              </button>
            </div>
          </article>

          {/* Card 2: Full-Body 100% Likeness Playable Game Character + Action Poses */}
          <article
            data-testid="sami-game-char-card"
            className="flex flex-col bg-white border-2 border-[#0F766E]/25 rounded-2xl overflow-hidden shadow-xs"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-950">
                  ٢. شخصية الألعاب «سامي» — شبه ١٠٠٪
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  نفس الشخصية التي تلعب وتجري وتقفز بها مباشرة داخل اللعبة
                </p>
              </div>

              <div
                role="group"
                aria-label="وضعيات شخصية سامي في اللعبة"
                className="inline-flex p-1 bg-slate-100 rounded-lg"
              >
                {POSE_OPTIONS.map((pose) => (
                  <button
                    key={pose.id}
                    type="button"
                    aria-pressed={activePose === pose.id}
                    onClick={() => setActivePose(pose.id)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      activePose === pose.id
                        ? 'bg-white text-[#0F766E] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {pose.labelAr}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 bg-white p-3 sm:p-4 flex items-center justify-center min-h-[300px]">
              <img
                src={currentSpriteUrl}
                alt={`شخصية الألعاب سامي — وضعية ${currentPoseMeta.labelAr} بشبه ١٠٠٪ على خلفية بيضاء`}
                referrerPolicy="no-referrer"
                className="max-h-[340px] w-full object-contain rounded-xl"
              />
            </div>

            <div className="px-5 py-4 bg-[#F8FAFC] border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={onPlayAsSami}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-display font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors cursor-pointer"
              >
                <Gamepad2 className="w-4 h-4" aria-hidden="true" />
                <span>ابدأ اللعب بسامي</span>
              </button>

              <button
                type="button"
                onClick={() => triggerDownload(currentSpriteUrl, currentPoseMeta.filename)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-800 hover:text-slate-950 bg-white border border-slate-200 hover:border-slate-300 rounded-lg transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>تحميل وضعية «{currentPoseMeta.labelAr}»</span>
              </button>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
};
