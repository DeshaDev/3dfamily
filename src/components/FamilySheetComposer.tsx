import React, { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import {
  ARABIC_CHARACTERS,
  computeFamilySheetLayout,
  type CharacterId,
} from '../lib/characterEngine';
import { DEFAULT_CHARACTER_IMAGES } from '../data/characterAssets';

type SheetBackdrop = 'white' | 'pastel' | 'slate';

interface FamilySheetComposerProps {
  customImages: Partial<Record<CharacterId, string>>;
  useCustomMap: Partial<Record<CharacterId, boolean>>;
}

const SHEET_WIDTH = 2400;
const SHEET_HEIGHT = 1350;

const BACKDROP_STYLES: Record<SheetBackdrop, { labelAr: string; bg: string; text: string; sub: string }> = {
  white: {
    labelAr: 'أبيض نقي',
    bg: '#FFFFFF',
    text: '#0F172A',
    sub: '#64748B',
  },
  pastel: {
    labelAr: 'باستيل دافئ',
    bg: '#FBF8F3',
    text: '#1E293B',
    sub: '#64748B',
  },
  slate: {
    labelAr: 'استوديو رمادي',
    bg: '#F1F5F9',
    text: '#0F172A',
    sub: '#475569',
  },
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export const FamilySheetComposer: React.FC<FamilySheetComposerProps> = ({
  customImages,
  useCustomMap,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [backdrop, setBackdrop] = useState<SheetBackdrop>('pastel');
  const [showHeader, setShowHeader] = useState(true);
  const [showNames, setShowNames] = useState(true);
  const [sheetReady, setSheetReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const loadImage = (src: string): Promise<HTMLImageElement | null> =>
      new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });

    const renderSheet = async () => {
      const style = BACKDROP_STYLES[backdrop];
      const urls = ARABIC_CHARACTERS.map((char) =>
        useCustomMap[char.id] && customImages[char.id]
          ? customImages[char.id]!
          : DEFAULT_CHARACTER_IMAGES[char.id],
      );

      const loadedImages = await Promise.all(urls.map(loadImage));
      if (cancelled) return;

      ctx.fillStyle = style.bg;
      ctx.fillRect(0, 0, SHEET_WIDTH, SHEET_HEIGHT);

      if (showHeader) {
        ctx.direction = 'rtl';
        ctx.textAlign = 'right';
        ctx.fillStyle = style.text;
        ctx.font = '700 54px Cairo, sans-serif';
        ctx.fillText('بطاقة شخصيات العائلة العربية — أسلوب Otsimo', SHEET_WIDTH - 96, 108);

        ctx.fillStyle = style.sub;
        ctx.font = '500 28px Tajawal, sans-serif';
        ctx.fillText(
          'بطل الألعاب سامي · الولد آدم · البنت ليلى · الأب كريم · الأم المحجبة سلمى',
          SHEET_WIDTH - 96,
          156,
        );
      }

      const tiles = computeFamilySheetLayout(
        SHEET_WIDTH,
        SHEET_HEIGHT,
        ARABIC_CHARACTERS.length,
        showHeader,
      );

      // Draw right-to-left order for natural Arabic reading flow
      const orderedChars = [...ARABIC_CHARACTERS].reverse();
      const orderedImgs = [...loadedImages].reverse();

      tiles.forEach((rect, idx) => {
        const char = orderedChars[idx];
        const img = orderedImgs[idx];
        const labelArea = showNames ? 132 : 0;
        const imageBoxHeight = rect.height - labelArea;

        ctx.save();
        drawRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, 28);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
        ctx.stroke();
        ctx.clip();

        ctx.fillStyle = char.backdropHex;
        ctx.fillRect(rect.x, rect.y, rect.width, imageBoxHeight);

        if (img) {
          const scale =
            char.id === 'sami'
              ? Math.min((rect.width - 20) / img.width, (imageBoxHeight - 20) / img.height)
              : Math.max(rect.width / img.width, imageBoxHeight / img.height);
          const drawW = img.width * scale;
          const drawH = img.height * scale;
          const drawX = rect.x + (rect.width - drawW) / 2;
          const drawY =
            char.id === 'sami'
              ? rect.y + (imageBoxHeight - drawH) / 2
              : rect.y + (imageBoxHeight - drawH) * 0.2;
          ctx.drawImage(img, drawX, drawY, drawW, drawH);
        }

        if (showNames) {
          const textBaseY = rect.y + imageBoxHeight;
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(rect.x, textBaseY, rect.width, labelArea);

          ctx.direction = 'rtl';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#0F172A';
          ctx.font = '700 40px Cairo, sans-serif';
          ctx.fillText(char.nameAr, rect.x + rect.width / 2, textBaseY + 56);

          ctx.fillStyle = '#64748B';
          ctx.font = '500 26px Tajawal, sans-serif';
          ctx.fillText(
            `${char.roleAr}  —  ${char.ageAr}`,
            rect.x + rect.width / 2,
            textBaseY + 100,
          );
        }

        ctx.restore();
      });

      setSheetReady(true);
    };

    renderSheet();
    return () => {
      cancelled = true;
    };
  }, [backdrop, showHeader, showNames, customImages, useCustomMap]);

  const handleDownloadSheet = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = 'arabic-otsimo-family-sheet.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <section id="family-sheet" className="scroll-mt-20 py-12 sm:py-16 border-t border-slate-200/80">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-medium text-slate-500">٠٣. تصدير بطاقة العائلة</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
              لوحة الشخصيات المجمّعة بدقة عالية
            </h2>
            <p className="text-sm sm:text-[15px] text-slate-600">
              اجمع الشخصيات الأربع في لوحة مرجعية واحدة بدقة{' '}
              <span className="font-mono-code text-slate-800">2400×1350</span> جاهزة لفرق التصميم أو
              عروض التطبيقات التعليمية.
            </p>
          </div>

          <button
            type="button"
            onClick={handleDownloadSheet}
            disabled={!sheetReady}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap self-start lg:self-auto cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0F766E]"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>تحميل بطاقة العائلة (PNG)</span>
          </button>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-600 ml-1">خلفية اللوحة:</span>
              <div className="inline-flex p-1 bg-slate-100 rounded-lg" role="group" aria-label="اختيار خلفية اللوحة">
                {(Object.keys(BACKDROP_STYLES) as SheetBackdrop[]).map((key) => {
                  const active = backdrop === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setBackdrop(key)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-white text-slate-950 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {BACKDROP_STYLES[key].labelAr}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-sm text-slate-700">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showHeader}
                  onChange={(e) => setShowHeader(e.target.checked)}
                  className="w-4 h-4 accent-[#0F766E] rounded cursor-pointer"
                />
                <span className="text-xs sm:text-sm font-medium">عنوان اللوحة</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showNames}
                  onChange={(e) => setShowNames(e.target.checked)}
                  className="w-4 h-4 accent-[#0F766E] rounded cursor-pointer"
                />
                <span className="text-xs sm:text-sm font-medium">الأسماء والأدوار بالعربية</span>
              </label>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50">
            <canvas
              ref={canvasRef}
              width={SHEET_WIDTH}
              height={SHEET_HEIGHT}
              data-testid="family-sheet-canvas"
              data-ready={sheetReady ? 'true' : 'false'}
              className="w-full h-auto block"
              aria-label="معاينة بطاقة الشخصيات العربية المجمعة"
            />
          </div>
        </div>
      </div>
    </section>
  );
};
