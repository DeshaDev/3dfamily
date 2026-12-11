import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, SlidersHorizontal, X } from 'lucide-react';
import {
  buildNanoBananaPrompt,
  type CharacterProfile,
} from '../lib/characterEngine';

interface CharacterLightboxProps {
  character: CharacterProfile | null;
  imageUrl: string;
  onClose: () => void;
  onCustomizeInStudio: (character: CharacterProfile) => void;
  onDownload: (character: CharacterProfile, imageUrl: string) => void;
}

export const CharacterLightbox: React.FC<CharacterLightboxProps> = ({
  character,
  imageUrl,
  onClose,
  onCustomizeInStudio,
  onDownload,
}) => {
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  useEffect(() => {
    if (!character) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [character, onClose]);

  if (!character) {
    return null;
  }

  const promptText = buildNanoBananaPrompt({
    targetId: character.id,
    expressionId: 'happy_wave',
    backgroundId: 'pastel_solid',
    resolution: '2K',
    aspectRatio: '3:4',
  });

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(promptText);
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 2000);
    }
  };

  const handleCopyHex = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
    } catch {
      // Clipboard may be restricted in headless contexts; still provide confirmation state
    }
    setCopiedHex(hex);
    window.setTimeout(() => setCopiedHex(null), 1600);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lightbox-character-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/65 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-2xl grid grid-cols-1 md:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق نافذة المعاينة"
          className="absolute top-4 left-4 z-10 p-2.5 rounded-lg bg-white/95 hover:bg-slate-100 text-slate-700 hover:text-slate-950 border border-slate-200 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0F766E]"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        <div
          className="md:col-span-5 flex items-center justify-center p-6 border-b md:border-b-0 md:border-l border-slate-200/80"
          style={{ backgroundColor: character.backdropHex }}
        >
          <img
            src={imageUrl}
            alt={`${character.nameAr} — ${character.roleAr}`}
            referrerPolicy="no-referrer"
            className="w-full max-w-[320px] aspect-[3/4] object-cover rounded-xl"
          />
        </div>

        <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div>
              <p className="text-xs font-medium text-slate-500">
                <span>{character.roleAr}</span>
                <span aria-hidden="true" className="mx-1.5 text-slate-300">
                  ·
                </span>
                <span>{character.ageAr}</span>
                <span aria-hidden="true" className="mx-1.5 text-slate-300">
                  ·
                </span>
                <span>أسلوب Otsimo</span>
              </p>
              <h3
                id="lightbox-character-title"
                className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950 mt-1"
              >
                {character.nameAr}
              </h3>
              <p className="text-sm sm:text-[15px] text-slate-600 mt-2 leading-relaxed">
                {character.shortDescAr}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-sm">
              <div>
                <h4 className="font-display font-bold text-slate-900 text-xs mb-1">الأزياء والتفاصيل</h4>
                <p className="text-slate-600 leading-relaxed">{character.outfitAr}</p>
              </div>
              <div>
                <h4 className="font-display font-bold text-slate-900 text-xs mb-1">التعبير والحركة</h4>
                <p className="text-slate-600 leading-relaxed">{character.expressionAr}</p>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <h4 className="font-display font-bold text-slate-900 text-xs mb-3">
                لوحة ألوان الشخصية (اضغط لنسخ الرمز)
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {character.palette.map((swatch) => (
                  <button
                    key={swatch.hex}
                    type="button"
                    onClick={() => handleCopyHex(swatch.hex)}
                    className="flex flex-col items-start p-2.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-slate-50/70 hover:bg-slate-50 transition-colors text-right cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0F766E]"
                  >
                    <span
                      className="w-full h-7 rounded-md border border-black/5 mb-2"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <span className="text-xs font-semibold text-slate-800">{swatch.nameAr}</span>
                    <span className="font-mono-code text-[11px] text-slate-500 mt-0.5" dir="ltr">
                      {copiedHex === swatch.hex ? 'تم النسخ' : swatch.hex}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <div className="flex items-center justify-between gap-2 mb-2">
                <h4 className="font-display font-bold text-slate-900 text-xs">
                  برومبت Nano Banana 3 الجاهز
                </h4>
                <button
                  type="button"
                  onClick={handleCopyPrompt}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:text-[#115E59] cursor-pointer py-1 px-2 rounded focus-visible:outline-2 focus-visible:outline-[#0F766E]"
                >
                  {copiedPrompt ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>تم النسخ</span>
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
                className="font-mono-code text-xs text-slate-600 bg-slate-50 border border-slate-200/80 rounded-lg p-3.5 whitespace-pre-wrap leading-relaxed max-h-28 overflow-y-auto"
              >
                {promptText}
              </pre>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200/80 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onDownload(character, imageUrl)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0F766E]"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>تحميل الصورة</span>
            </button>

            <button
              type="button"
              onClick={() => onCustomizeInStudio(character)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:text-slate-950 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0F766E]"
            >
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              <span>تخصيص وتوليد نسخة جديدة</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
