import React, { useState } from 'react';
import { Download, Expand, SlidersHorizontal } from 'lucide-react';
import {
  filterCharacters,
  type CharacterFilter,
  type CharacterId,
  type CharacterProfile,
} from '../lib/characterEngine';
import { DEFAULT_CHARACTER_IMAGES } from '../data/characterAssets';

interface CharacterGalleryProps {
  characters: readonly CharacterProfile[];
  customImages: Partial<Record<CharacterId, string>>;
  useCustomMap: Partial<Record<CharacterId, boolean>>;
  onToggleCustomVersion: (id: CharacterId, useCustom: boolean) => void;
  onInspect: (character: CharacterProfile) => void;
  onCustomizeInStudio: (id: CharacterId) => void;
  onDownloadCharacter: (character: CharacterProfile, imageUrl: string) => void;
}

export const CharacterGallery: React.FC<CharacterGalleryProps> = ({
  characters,
  customImages,
  useCustomMap,
  onToggleCustomVersion,
  onInspect,
  onCustomizeInStudio,
  onDownloadCharacter,
}) => {
  const [activeFilter, setActiveFilter] = useState<CharacterFilter>('all');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const visibleCharacters = filterCharacters(characters, activeFilter);
  const filterTabs: { id: CharacterFilter; label: string; count: number }[] = [
    { id: 'all', label: 'الكل', count: characters.length },
    {
      id: 'children',
      label: 'الأطفال',
      count: characters.filter((c) => c.category === 'children').length,
    },
    {
      id: 'parents',
      label: 'الوالدان',
      count: characters.filter((c) => c.category === 'parents').length,
    },
  ];

  return (
    <section id="characters" className="scroll-mt-20 py-12 sm:py-16">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-slate-200/80">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-500">٠١. مجموعة الشخصيات</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
              سامي وأفراد العائلة العربية
            </h2>
            <p className="text-sm sm:text-[15px] text-slate-600">
              اضغط على أي شخصية لمعاينة تفاصيل التصميم ولوحة الألوان ونسخ برومبت Nano Banana 3 أو تحميلها مباشرة.
            </p>
          </div>

          <div
            role="group"
            aria-label="تصفية الشخصيات حسب الفئة"
            className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start sm:self-auto"
          >
            {filterTabs.map((tab) => {
              const isActive = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setActiveFilter(tab.id)}
                  className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-md transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0F766E] ${
                    isActive
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="mr-1.5 text-slate-400 tabular-nums">{tab.count}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          data-testid="character-grid"
          className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5"
        >
          {visibleCharacters.map((character) => {
            const customUrl = customImages[character.id];
            const isUsingCustom = Boolean(customUrl && useCustomMap[character.id]);
            const activeImageUrl = isUsingCustom && customUrl
              ? customUrl
              : DEFAULT_CHARACTER_IMAGES[character.id];
            const isBroken = Boolean(failedImages[`${character.id}-${activeImageUrl}`]);

            return (
              <article
                key={character.id}
                data-testid={`character-card-${character.id}`}
                className="group flex flex-col bg-white border border-slate-200/90 rounded-2xl overflow-hidden transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div
                  className="relative aspect-[3/4] w-full overflow-hidden border-b border-slate-100"
                  style={{ backgroundColor: character.backdropHex }}
                >
                  {!isBroken ? (
                    <img
                      src={activeImageUrl}
                      alt={`${character.nameAr} — ${character.roleAr} بأسلوب Otsimo`}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({
                          ...prev,
                          [`${character.id}-${activeImageUrl}`]: true,
                        }))
                      }
                      className={`w-full h-full ${
                        character.id === 'sami' ? 'object-contain p-2' : 'object-cover object-top'
                      } transition-transform duration-300 group-hover:scale-[1.02]`}
                    />
                  ) : (
                    <div
                      className="w-full h-full flex flex-col items-center justify-center p-6 text-center"
                      style={{ backgroundColor: character.backdropHex }}
                    >
                      <span className="font-display text-2xl font-bold text-slate-800">
                        {character.nameAr}
                      </span>
                      <span className="text-sm text-slate-500 mt-1">{character.roleAr}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => onInspect(character)}
                    aria-label={`معاينة ${character.nameAr} بحجم كامل`}
                    className="absolute top-3 left-3 p-2.5 rounded-lg bg-white/90 hover:bg-white text-slate-700 hover:text-slate-950 border border-slate-200/80 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0F766E]"
                  >
                    <Expand className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="p-4 flex flex-col flex-1 justify-between gap-3.5">
                  <div className="space-y-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-display text-xl font-bold text-slate-950">
                        {character.nameAr}
                      </h3>
                      <p className="text-xs font-medium text-slate-500 whitespace-nowrap">
                        <span>{character.roleAr}</span>
                        <span aria-hidden="true" className="mx-1.5 text-slate-300">
                          ·
                        </span>
                        <span>{character.ageAr}</span>
                      </p>
                    </div>

                    <p className="text-sm text-slate-600 leading-relaxed">
                      {character.shortDescAr}
                    </p>

                    <div className="flex items-center justify-between pt-1">
                      <div className="flex items-center gap-1.5" aria-label={`لوحة ألوان ${character.nameAr}`}>
                        {character.palette.map((swatch) => (
                          <span
                            key={swatch.hex}
                            title={`${swatch.nameAr} (${swatch.hex})`}
                            className="w-4 h-4 rounded-full border border-black/10"
                            style={{ backgroundColor: swatch.hex }}
                          />
                        ))}
                      </div>
                      <span className="text-xs text-slate-400">
                        {isUsingCustom ? 'نسخة مخصصة' : 'النسخة الأساسية'}
                      </span>
                    </div>

                    {customUrl && (
                      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                        <button
                          type="button"
                          onClick={() => onToggleCustomVersion(character.id, false)}
                          className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                            !isUsingCustom
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          الأساسية
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleCustomVersion(character.id, true)}
                          className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                            isUsingCustom
                              ? 'bg-white text-[#0F766E] shadow-xs'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          Nano Banana 3
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onInspect(character)}
                      aria-label={`تفاصيل شخصية ${character.nameAr}`}
                      className="min-w-0 flex-1 py-2 px-2.5 text-xs font-semibold text-slate-800 hover:text-slate-950 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors duration-150 truncate cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0F766E]"
                    >
                      التفاصيل
                    </button>

                    <button
                      type="button"
                      onClick={() => onCustomizeInStudio(character.id)}
                      aria-label={`تخصيص ${character.nameAr} في استوديو Nano Banana 3`}
                      title="تخصيص وتوليد نسخة جديدة"
                      className="shrink-0 p-2 text-slate-600 hover:text-[#0F766E] hover:bg-[#0F766E]/10 rounded-lg transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0F766E]"
                    >
                      <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDownloadCharacter(character, activeImageUrl)}
                      aria-label={`تحميل صورة ${character.nameAr}`}
                      title="تحميل الصورة"
                      className="shrink-0 p-2 text-slate-600 hover:text-slate-950 hover:bg-slate-100 rounded-lg transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0F766E]"
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
