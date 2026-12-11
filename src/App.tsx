import { useEffect, useState } from 'react';
import {
  ARABIC_CHARACTERS,
  type CharacterId,
  type CharacterProfile,
  type GenerationTargetId,
} from './lib/characterEngine';
import { DEFAULT_CHARACTER_IMAGES } from './data/characterAssets';
import { TopBar } from './components/TopBar';
import { SamiShowcaseSection } from './components/SamiShowcaseSection';
import { HeroSection } from './components/HeroSection';
import { CinematicVideoStudio } from './components/CinematicVideoStudio';
import { OtsimoFamilyGame } from './components/OtsimoFamilyGame';
import { CharacterGallery } from './components/CharacterGallery';
import { CharacterLightbox } from './components/CharacterLightbox';
import { NanoBananaStudio, type SavedGenerationItem } from './components/NanoBananaStudio';
import { FamilySheetComposer } from './components/FamilySheetComposer';
import { StyleGuideSection } from './components/StyleGuideSection';
import { StoryProductPage } from './components/story-product/StoryProductPage';

type AppPageId = 'story-product' | 'studio';

interface AppRouteState {
  page: AppPageId;
  expId: string | null;
  expToken: string | null;
  checkoutStatus: string | null;
  checkoutSessionId: string | null;
}

function readInitialRoute(): AppRouteState {
  if (typeof window === 'undefined') {
    return {
      page: 'story-product',
      expId: null,
      expToken: null,
      checkoutStatus: null,
      checkoutSessionId: null,
    };
  }
  const params = new URLSearchParams(window.location.search);
  const pageParam = params.get('page');
  if (pageParam === 'studio') {
    return {
      page: 'studio',
      expId: null,
      expToken: null,
      checkoutStatus: null,
      checkoutSessionId: null,
    };
  }
  return {
    page: 'story-product',
    expId: params.get('exp'),
    expToken: params.get('token'),
    checkoutStatus: params.get('checkout'),
    checkoutSessionId: params.get('session_id'),
  };
}

const STORAGE_HISTORY_KEY = 'otsimo_arabic_nb3_history_v1';

function loadInitialHistory(): SavedGenerationItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [route, setRoute] = useState<AppRouteState>(() => readInitialRoute());
  const [inspectedCharacter, setInspectedCharacter] = useState<CharacterProfile | null>(null);
  const [studioTarget, setStudioTarget] = useState<GenerationTargetId>('sami');
  const [launchGameRequest, setLaunchGameRequest] = useState<{
    characterId: CharacterId;
    seq: number;
  } | null>(null);
  const [customImages, setCustomImages] = useState<Partial<Record<CharacterId, string>>>({});
  const [useCustomMap, setUseCustomMap] = useState<Partial<Record<CharacterId, boolean>>>({});
  const [savedHistory, setSavedHistory] = useState<SavedGenerationItem[]>(() =>
    loadInitialHistory(),
  );

  useEffect(() => {
    const onPopState = () => setRoute(readInitialRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateToPage = (page: AppPageId) => {
    const nextUrl = page === 'studio' ? '/?page=studio' : '/?page=story-product';
    try {
      window.history.pushState(null, '', nextUrl);
    } catch {
      // Ignore history push issues
    }
    setRoute({
      page,
      expId: null,
      expToken: null,
      checkoutStatus: null,
      checkoutSessionId: null,
    });
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(savedHistory.slice(0, 6)));
    } catch {
      // Ignore quota errors on large base64 data URLs in localStorage
    }
  }, [savedHistory]);

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleCustomizeInStudio = (id: CharacterId) => {
    setInspectedCharacter(null);
    setStudioTarget(id);
    scrollToSection('studio');
  };

  const handleDownloadCharacter = (character: CharacterProfile, imageUrl: string) => {
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `otsimo-arabic-${character.id}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleGenerationSuccess = (item: SavedGenerationItem) => {
    setSavedHistory((prev) => [item, ...prev].slice(0, 6));
  };

  const handleApplyToCharacterCard = (characterId: CharacterId, imageUrl: string) => {
    setCustomImages((prev) => ({ ...prev, [characterId]: imageUrl }));
    setUseCustomMap((prev) => ({ ...prev, [characterId]: true }));
  };

  const handleDeleteHistoryItem = (id: string) => {
    setSavedHistory((prev) => prev.filter((item) => item.id !== id));
  };

  const inspectedImageUrl = inspectedCharacter
    ? useCustomMap[inspectedCharacter.id] && customImages[inspectedCharacter.id]
      ? customImages[inspectedCharacter.id]!
      : DEFAULT_CHARACTER_IMAGES[inspectedCharacter.id]
    : '';

  const handlePlayAsSami = () => {
    setLaunchGameRequest((prev) => ({ characterId: 'sami', seq: (prev?.seq ?? 0) + 1 }));
    scrollToSection('play-game');
  };

  if (route.page === 'story-product') {
    return (
      <StoryProductPage
        initialExperienceId={route.expId}
        initialExperienceToken={route.expToken}
        checkoutStatus={route.checkoutStatus}
        checkoutSessionId={route.checkoutSessionId}
        onOpenStudioPage={() => navigateToPage('studio')}
      />
    );
  }

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <TopBar
        onJumpToExport={() => scrollToSection('family-sheet')}
        onOpenStoryProductPage={() => navigateToPage('story-product')}
      />

      <main className="flex-1">
        <SamiShowcaseSection
          onPlayAsSami={handlePlayAsSami}
          onCustomizeSami={() => handleCustomizeInStudio('sami')}
        />

        <OtsimoFamilyGame launchRequest={launchGameRequest} />

        <HeroSection
          onOpenCinema={() => scrollToSection('cinema-studio')}
          onOpenStage={() => scrollToSection('play-game')}
          onOpenStudio={() => scrollToSection('studio')}
        />

        <CinematicVideoStudio />

        <CharacterGallery
          characters={ARABIC_CHARACTERS}
          customImages={customImages}
          useCustomMap={useCustomMap}
          onToggleCustomVersion={(id, useCustom) =>
            setUseCustomMap((prev) => ({ ...prev, [id]: useCustom }))
          }
          onInspect={(character) => setInspectedCharacter(character)}
          onCustomizeInStudio={handleCustomizeInStudio}
          onDownloadCharacter={handleDownloadCharacter}
        />

        <NanoBananaStudio
          selectedTarget={studioTarget}
          onSelectTarget={setStudioTarget}
          savedHistory={savedHistory}
          onGenerationSuccess={handleGenerationSuccess}
          onApplyToCharacterCard={handleApplyToCharacterCard}
          onDeleteHistoryItem={handleDeleteHistoryItem}
        />

        <FamilySheetComposer customImages={customImages} useCustomMap={useCustomMap} />

        <StyleGuideSection />
      </main>

      <footer className="border-t border-slate-200/80 bg-[#F8FAFC] py-8">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm text-slate-500">
          <p>عائلة أوتسيمو العربية — أربع شخصيات متناسقة للأطفال والقصص التعليمية</p>
          <p className="font-mono-code text-xs text-slate-400" dir="ltr">
            gemini-nano-banana-3
          </p>
        </div>
      </footer>

      <CharacterLightbox
        character={inspectedCharacter}
        imageUrl={inspectedImageUrl}
        onClose={() => setInspectedCharacter(null)}
        onCustomizeInStudio={(character) => handleCustomizeInStudio(character.id)}
        onDownload={handleDownloadCharacter}
      />
    </div>
  );
}
