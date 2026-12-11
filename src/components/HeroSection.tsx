import React, { useState } from 'react';
import { Film, SlidersHorizontal, Volume2 } from 'lucide-react';
import { HERO_FAMILY_IMAGE_URL } from '../data/characterAssets';

interface HeroSectionProps {
  onOpenCinema: () => void;
  onOpenStage: () => void;
  onOpenStudio: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  onOpenCinema,
  onOpenStage,
  onOpenStudio,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <section id="top" className="pt-8 pb-12 sm:pt-12 sm:pb-16">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-8 lg:p-10">
            <div className="space-y-5">
              <p className="text-xs sm:text-sm font-medium text-slate-500">
                <span>أربع شخصيات عربية أصلية</span>
                <span aria-hidden="true" className="mx-2 text-slate-300">
                  ·
                </span>
                <span>رسم غواش قصصي يدوي</span>
              </p>

              <h1
                className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold tracking-tight text-slate-950 leading-[1.2]"
                style={{ textWrap: 'balance' }}
              >
                عائلة عربية بهوية قصصية مرسومة يدوياً بعيداً عن القوالب المكررة
              </h1>

              <p className="text-[15px] sm:text-base text-slate-600 leading-[1.75] max-w-prose">
                تصميم فني خاص مستلهم من أفلام الرسوم المتحركة اليدوية بألوان الغواش وملمس الورق
                القطني وتفاصيل عربية أصيلة — يضم آدم المستكشف، ليلى الراوية، الأب كريم بنظارته
                الدائرية، والأم المحجبة سلمى، مع إمكانية التخصيص عبر{' '}
                <span
                  className="font-mono-code text-[13px] text-slate-800 whitespace-nowrap inline-block"
                  dir="ltr"
                >
                  gemini-nano-banana-3
                </span>
                .
              </p>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenCinema}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] active:scale-[0.98] rounded-lg transition-all duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
              >
                <Film className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>المشهد السينمائي (٢٠ ثانية)</span>
              </button>

              <button
                type="button"
                onClick={onOpenStage}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:text-slate-950 bg-slate-100 hover:bg-slate-200/70 rounded-lg transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
              >
                <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>العب بالشخصيات</span>
              </button>

              <button
                type="button"
                onClick={onOpenStudio}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-sm font-semibold text-slate-600 hover:text-slate-950 bg-slate-50 hover:bg-slate-100 border border-slate-200/80 rounded-lg transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
              >
                <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Nano Banana 3</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 flex">
            <div className="relative w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-[#FBF8F3] min-h-[260px] sm:min-h-[360px] lg:h-full">
              {!imgFailed ? (
                <img
                  src={HERO_FAMILY_IMAGE_URL}
                  alt="لوحة فنية مرسومة بالغواش للعائلة العربية الأربع في فناء مشمس: الأب كريم والأم المحجبة سلمى والولد آدم والبنت ليلى"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#F7F4EC] via-[#FAF3EC] to-[#F3F5F4]">
                  <p className="font-display text-xl font-bold text-slate-800">
                    عائلة أوتسيمو العربية
                  </p>
                  <p className="text-sm text-slate-500 mt-1">
                    الأب كريم · الأم المحجبة سلمى · الولد آدم · البنت ليلى
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 border border-slate-200/90 bg-white rounded-xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b lg:border-b-0 border-l border-slate-200/80 text-right">
            <p className="font-display text-xl sm:text-2xl font-bold text-slate-950 tabular-nums">
              ٤ شخصيات
            </p>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              مستكشف · راوية · معماري · أم محجبة
            </p>
          </div>
          <div className="p-4 sm:p-5 border-b lg:border-b-0 lg:border-l border-slate-200/80 text-right">
            <p className="font-display text-xl sm:text-2xl font-bold text-slate-950">
              غواش قصصي يدوي
            </p>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              لمسة فرشاة حقيقية بعيداً عن الفيكتور المكرر
            </p>
          </div>
          <div className="p-4 sm:p-5 border-l border-slate-200/80 text-right">
            <p className="font-display text-xl sm:text-2xl font-bold text-slate-950">
              <span dir="ltr" className="inline-block">
                Nano Banana 3
              </span>
            </p>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              يدعم دقة 1K / 2K / 4K والقص المفرّغ
            </p>
          </div>
          <div className="p-4 sm:p-5 text-right">
            <p className="font-display text-xl sm:text-2xl font-bold text-slate-950">
              جاهز للتصدير
            </p>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              تنزيل فردي أو بطاقة عائلة مجمّعة
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
