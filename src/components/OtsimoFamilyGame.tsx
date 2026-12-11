import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Loader2,
  Maximize2,
  MessageCircle,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import {
  ARABIC_CHARACTERS,
  getCharacterById,
  type CharacterId,
} from '../lib/characterEngine';
import {
  CHARACTER_VOICE_PROFILES,
  validateSpeakRequest,
  type VoiceEngineMode,
} from '../lib/stageEngine';
import { DEFAULT_CHARACTER_IMAGES } from '../data/characterAssets';
import {
  clearActorSpeech,
  createInitialGameWorld,
  stepGameWorld,
  switchActivePlayer,
  triggerActorSpeech,
  type CollectibleStar,
  type GamePhase,
  type GameWorldState,
  type InputSnapshot,
} from '../game/platformerPhysics';
import { renderGameWorld } from '../game/otsimoCharacterRenderer';
import { ensureSamiSpritesLoaded } from '../game/samiSpriteSheet';
import { gameSfx } from '../game/gameAudio';

interface HudSnapshot {
  phase: GamePhase;
  activePlayerId: CharacterId;
  starsCollected: number;
  totalStars: number;
  nearbyNpcId: CharacterId | null;
  playTimeSeconds: number;
  lastCollectedLetter: { letterAr: string; wordAr: string } | null;
}

const KEY_TO_CHAR: Record<string, CharacterId> = {
  '1': 'sami',
  '2': 'boy',
  '3': 'girl',
  '4': 'father',
  '5': 'mother',
};

interface OtsimoFamilyGameProps {
  launchRequest?: { characterId: CharacterId; seq: number } | null;
}

export const OtsimoFamilyGame: React.FC<OtsimoFamilyGameProps> = ({ launchRequest }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const worldRef = useRef<GameWorldState>(createInitialGameWorld('sami', 'title'));
  const keysHeldRef = useRef<Set<string>>(new Set());
  const virtualHeldRef = useRef({ left: false, right: false, down: false, jumpHeld: false });
  const edgesRef = useRef({
    jumpJustPressed: false,
    jumpJustReleased: false,
    dashJustPressed: false,
    interactJustPressed: false,
  });

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const speechAbortRef = useRef<number>(0);

  const [hud, setHud] = useState<HudSnapshot>({
    phase: 'title',
    activePlayerId: 'sami',
    starsCollected: 0,
    totalStars: worldRef.current.stars.length,
    nearbyNpcId: null,
    playTimeSeconds: 0,
    lastCollectedLetter: null,
  });

  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [speechText, setSpeechText] = useState('');
  const [voiceEngine, setVoiceEngine] = useState<VoiceEngineMode>('gemini_tts');
  const [isLoadingSpeech, setIsLoadingSpeech] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);

  // Preload Sami's transparent 100%-likeness game sprites immediately
  useEffect(() => {
    ensureSamiSpritesLoaded();
  }, []);

  // Sync body dataset state for accessibility & verification
  useEffect(() => {
    const mapped = hud.phase === 'victory' ? 'gameover' : hud.phase;
    document.body.dataset.state = mapped;
    return () => {
      delete document.body.dataset.state;
    };
  }, [hud.phase]);

  const stopSpeechAudio = useCallback(() => {
    speechAbortRef.current += 1;
    setIsLoadingSpeech(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    clearActorSpeech(worldRef.current);
  }, []);

  const speakCharacterLine = useCallback(
    async (characterId: CharacterId, rawText: string) => {
      const validation = validateSpeakRequest({ characterId, text: rawText });
      if (!validation.valid) {
        setSpeechError(validation.errorAr ?? 'اكتب جملة عربية أولاً.');
        return;
      }

      const text = rawText.trim();
      setSpeechError(null);
      stopSpeechAudio();
      const requestToken = speechAbortRef.current;

      triggerActorSpeech(worldRef.current, characterId, text, 5.5);

      if (voiceEngine === 'browser_speech') {
        const profile = CHARACTER_VOICE_PROFILES[characterId];
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.lang = 'ar-SA';
          utterance.pitch = profile.browserPitch;
          utterance.rate = profile.browserRate;
          const arVoice = window.speechSynthesis
            .getVoices()
            .find((v) => v.lang.toLowerCase().startsWith('ar'));
          if (arVoice) utterance.voice = arVoice;
          utterance.onend = () => {
            if (speechAbortRef.current === requestToken) {
              clearActorSpeech(worldRef.current, characterId);
            }
          };
          utterance.onerror = () => {
            if (speechAbortRef.current === requestToken) {
              clearActorSpeech(worldRef.current, characterId);
            }
          };
          window.speechSynthesis.speak(utterance);
        } else {
          globalThis.setTimeout(() => {
            if (speechAbortRef.current === requestToken) {
              clearActorSpeech(worldRef.current, characterId);
            }
          }, 2600);
        }
        return;
      }

      setIsLoadingSpeech(true);
      try {
        const response = await fetch('/api/speak', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ characterId, text }),
        });
        const data = (await response.json()) as { audioDataUrl?: string; error?: string };
        if (speechAbortRef.current !== requestToken) return;
        setIsLoadingSpeech(false);

        if (!response.ok || !data.audioDataUrl) {
          setSpeechError(
            data.error ?? 'تعذّر تشغيل صوت Gemini حالياً. يمكنك التبديل إلى «صوت المتصفح».',
          );
          clearActorSpeech(worldRef.current, characterId);
          return;
        }

        if (muted) {
          window.setTimeout(() => {
            if (speechAbortRef.current === requestToken) {
              clearActorSpeech(worldRef.current, characterId);
            }
          }, 2600);
          return;
        }

        const audio = new Audio(data.audioDataUrl);
        audioRef.current = audio;
        audio.onended = () => {
          if (speechAbortRef.current === requestToken) {
            clearActorSpeech(worldRef.current, characterId);
          }
        };
        audio.onerror = () => {
          if (speechAbortRef.current === requestToken) {
            clearActorSpeech(worldRef.current, characterId);
          }
        };
        audio.play().catch(() => {
          window.setTimeout(() => {
            if (speechAbortRef.current === requestToken) {
              clearActorSpeech(worldRef.current, characterId);
            }
          }, 2400);
        });
      } catch {
        if (speechAbortRef.current === requestToken) {
          setIsLoadingSpeech(false);
          setSpeechError('تعذّر الاتصال بخدمة الصوت. يمكنك التبديل إلى «صوت المتصفح».');
          clearActorSpeech(worldRef.current, characterId);
        }
      }
    },
    [muted, stopSpeechAudio, voiceEngine],
  );

  const speakRef = useRef(speakCharacterLine);
  useEffect(() => {
    speakRef.current = speakCharacterLine;
  }, [speakCharacterLine]);

  const startGame = useCallback((chosenChar?: CharacterId) => {
    const world = worldRef.current;
    if (chosenChar) {
      switchActivePlayer(world, chosenChar);
    }
    world.phase = 'playing';
    keysHeldRef.current.clear();
    virtualHeldRef.current = { left: false, right: false, down: false, jumpHeld: false };
    edgesRef.current = {
      jumpJustPressed: false,
      jumpJustReleased: false,
      dashJustPressed: false,
      interactJustPressed: false,
    };
    document.body.dataset.state = 'playing';
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setHud((prev) => ({
      ...prev,
      phase: 'playing',
      activePlayerId: world.activePlayerId,
    }));
  }, []);

  const restartGame = useCallback(() => {
    stopSpeechAudio();
    const currentChar = worldRef.current.activePlayerId;
    worldRef.current = createInitialGameWorld(currentChar, 'playing');
    keysHeldRef.current.clear();
    virtualHeldRef.current = { left: false, right: false, down: false, jumpHeld: false };
    setHud({
      phase: 'playing',
      activePlayerId: currentChar,
      starsCollected: 0,
      totalStars: worldRef.current.stars.length,
      nearbyNpcId: null,
      playTimeSeconds: 0,
      lastCollectedLetter: null,
    });
  }, [stopSpeechAudio]);

  const togglePause = useCallback(() => {
    const world = worldRef.current;
    if (world.phase === 'playing') {
      world.phase = 'paused';
      keysHeldRef.current.clear();
      setHud((prev) => ({ ...prev, phase: 'paused' }));
    } else if (world.phase === 'paused') {
      world.phase = 'playing';
      keysHeldRef.current.clear();
      setHud((prev) => ({ ...prev, phase: 'playing' }));
    }
  }, []);

  const handleSelectCharacter = useCallback((id: CharacterId) => {
    switchActivePlayer(worldRef.current, id);
    setHud((prev) => ({ ...prev, activePlayerId: id }));
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      gameSfx.setMuted(next);
      return next;
    });
  }, []);

  // Autostart query parameter support (?autostart=1)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        startGame();
      }
    }
  }, [startGame]);

  // Direct external launch request (e.g. clicking "العب بشخصية سامي الآن" from Sami Showcase)
  useEffect(() => {
    if (launchRequest) {
      startGame(launchRequest.characterId);
    }
  }, [launchRequest, startGame]);

  // Unified keyboard listener + focus-loss key clearing
  useEffect(() => {
    const isTypingInForm = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      return Boolean(
        el &&
          (el.tagName === 'INPUT' ||
            el.tagName === 'TEXTAREA' ||
            el.tagName === 'SELECT' ||
            el.isContentEditable),
      );
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (isTypingInForm(event.target)) return;
      const world = worldRef.current;
      const code = event.code;
      const key = event.key.toLowerCase();

      // Start from title via Enter or Space
      if (world.phase === 'title' && (code === 'Enter' || code === 'Space')) {
        event.preventDefault();
        startGame();
        return;
      }

      if (code === 'Escape' || key === 'p') {
        if (world.phase === 'playing' || world.phase === 'paused') {
          event.preventDefault();
          togglePause();
        }
        return;
      }

      if (key === 'm') {
        toggleMute();
        return;
      }

      if (key === 'r' && (world.phase === 'playing' || world.phase === 'paused' || world.phase === 'victory')) {
        restartGame();
        return;
      }

      if (KEY_TO_CHAR[event.key]) {
        handleSelectCharacter(KEY_TO_CHAR[event.key]);
        return;
      }

      if (world.phase !== 'playing') return;

      const gameControlKeys = new Set([
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
        'Space',
        'KeyA',
        'KeyD',
        'KeyW',
        'KeyS',
        'KeyE',
        'ShiftLeft',
        'ShiftRight',
      ]);

      if (gameControlKeys.has(code)) {
        event.preventDefault();
      }

      const wasHeld = keysHeldRef.current.has(code);
      keysHeldRef.current.add(code);

      if (!wasHeld) {
        if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
          edgesRef.current.jumpJustPressed = true;
        }
        if (code === 'ShiftLeft' || code === 'ShiftRight') {
          edgesRef.current.dashJustPressed = true;
        }
        if (code === 'KeyE') {
          edgesRef.current.interactJustPressed = true;
        }
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      const code = event.code;
      keysHeldRef.current.delete(code);
      if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
        edgesRef.current.jumpJustReleased = true;
      }
    };

    const clearInputs = () => {
      keysHeldRef.current.clear();
      virtualHeldRef.current = { left: false, right: false, down: false, jumpHeld: false };
    };

    const handleVisibility = () => {
      if (document.hidden) clearInputs();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', handleVisibility);
      stopSpeechAudio();
    };
  }, [handleSelectCharacter, restartGame, startGame, stopSpeechAudio, toggleMute, togglePause]);

  // Mount Canvas + 60 FPS requestAnimationFrame loop ONCE (decoupled from React renders)
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let logicalW = Math.max(320, container.clientWidth);
    let logicalH = Math.max(260, container.clientHeight);

    const syncCanvasSize = () => {
      const rect = container.getBoundingClientRect();
      logicalW = Math.max(320, Math.floor(rect.width));
      logicalH = Math.max(260, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(logicalW * dpr);
      canvas.height = Math.floor(logicalH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncCanvasSize();
    const ro = new ResizeObserver(syncCanvasSize);
    ro.observe(container);

    let rafId = 0;
    let isVisible = true;
    let lastTimestamp = performance.now();
    let lastRenderTimestamp = 0;
    let prevStars = 0;
    let prevNearby: CharacterId | null = null;
    let prevPhase: GamePhase = worldRef.current.phase;
    let letterClearTimer = 0;

    // Render initial static frame immediately
    renderGameWorld(ctx, worldRef.current, logicalW, logicalH);

    const frame = (now: number) => {
      if (!isVisible) {
        rafId = 0;
        return;
      }

      const world = worldRef.current;

      // Throttle idle title-screen animation to ~10 FPS so off-focus idle saves CPU/GPU
      if (world.phase === 'title' && now - lastRenderTimestamp < 100) {
        rafId = window.requestAnimationFrame(frame);
        return;
      }
      lastRenderTimestamp = now;

      const dt = (now - lastTimestamp) / 1000;
      lastTimestamp = now;

      const held = keysHeldRef.current;
      const vHeld = virtualHeldRef.current;
      const edges = edgesRef.current;

      const input: InputSnapshot = {
        left: held.has('ArrowLeft') || held.has('KeyA') || vHeld.left,
        right: held.has('ArrowRight') || held.has('KeyD') || vHeld.right,
        down: held.has('ArrowDown') || held.has('KeyS') || vHeld.down,
        jumpHeld:
          held.has('Space') || held.has('ArrowUp') || held.has('KeyW') || vHeld.jumpHeld,
        jumpJustPressed: edges.jumpJustPressed,
        jumpJustReleased: edges.jumpJustReleased,
        dashJustPressed: edges.dashJustPressed,
        interactJustPressed: edges.interactJustPressed,
      };

      // Consume one-shot edges
      edges.jumpJustPressed = false;
      edges.jumpJustReleased = false;
      edges.dashJustPressed = false;
      edges.interactJustPressed = false;

      const scale = logicalH / world.worldHeight;
      const viewWorldW = logicalW / scale;

      const events = stepGameWorld(world, dt, input, viewWorldW);

      if (events.jumped) gameSfx.playJump();
      if (events.doubleJumped) gameSfx.playDoubleJump();
      if (events.landed) gameSfx.playLand();
      if (events.dashed) gameSfx.playDash();
      if (events.springBounced) gameSfx.playSpring();

      if (events.collectedStar) {
        gameSfx.playCollectStar();
        const star: CollectibleStar = events.collectedStar;
        triggerActorSpeech(
          world,
          world.activePlayerId,
          `حرف ${star.letterAr} — ${star.wordAr}!`,
          2.2,
        );
        world.actors[world.activePlayerId].isSpeaking = false;
        letterClearTimer = 2.4;
        setHud((prev) => ({
          ...prev,
          starsCollected: world.starsCollected,
          lastCollectedLetter: { letterAr: star.letterAr, wordAr: star.wordAr },
        }));
      }

      if (letterClearTimer > 0) {
        letterClearTimer -= Math.min(dt, 0.05);
        if (letterClearTimer <= 0) {
          setHud((prev) =>
            prev.lastCollectedLetter ? { ...prev, lastCollectedLetter: null } : prev,
          );
        }
      }

      if (events.allStarsCollected) {
        gameSfx.playVictory();
      }

      if (events.interactedNpcId) {
        const npcId = events.interactedNpcId;
        const phrases = CHARACTER_VOICE_PROFILES[npcId].quickPhrasesAr;
        const pick = phrases[Math.floor(world.time) % phrases.length];
        void speakRef.current(npcId, pick);
      }

      // Sync discrete HUD changes only (never 60Hz setState)
      if (
        world.starsCollected !== prevStars ||
        world.nearbyNpcId !== prevNearby ||
        world.phase !== prevPhase
      ) {
        prevStars = world.starsCollected;
        prevNearby = world.nearbyNpcId;
        prevPhase = world.phase;
        setHud((prev) => ({
          ...prev,
          phase: world.phase,
          starsCollected: world.starsCollected,
          nearbyNpcId: world.nearbyNpcId,
          playTimeSeconds: Math.round(world.playTimeSeconds),
        }));
      }

      // Expose live test attributes on canvas only when changed (no redundant DOM writes at 60Hz)
      const activeActor = world.actors[world.activePlayerId];
      const nextX = String(Math.round(activeActor.x));
      const nextY = String(Math.round(activeActor.y));
      const nextStars = String(world.starsCollected);
      if (canvas.dataset.playerX !== nextX) canvas.dataset.playerX = nextX;
      if (canvas.dataset.playerY !== nextY) canvas.dataset.playerY = nextY;
      if (canvas.dataset.activeChar !== world.activePlayerId) {
        canvas.dataset.activeChar = world.activePlayerId;
      }
      if (canvas.dataset.stars !== nextStars) canvas.dataset.stars = nextStars;

      renderGameWorld(ctx, world, logicalW, logicalH);
      rafId = window.requestAnimationFrame(frame);
    };

    const startLoop = () => {
      if (!rafId && isVisible) {
        lastTimestamp = performance.now();
        rafId = window.requestAnimationFrame(frame);
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries[0]?.isIntersecting ?? true;
        isVisible = visible;
        if (visible) {
          startLoop();
        } else if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { threshold: 0.05 },
    );
    io.observe(container);

    startLoop();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
    };
  }, []);

  const activeCharProfile = getCharacterById(hud.activePlayerId);
  const activeVoiceProfile = CHARACTER_VOICE_PROFILES[hud.activePlayerId];
  const nearbyNpcProfile = hud.nearbyNpcId ? getCharacterById(hud.nearbyNpcId) : null;

  const handleSpeechFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (worldRef.current.phase === 'title') {
      startGame();
    }
    void speakCharacterLine(hud.activePlayerId, speechText);
  };

  const triggerVirtualJumpDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.blur();
    if (worldRef.current.phase === 'title') startGame();
    virtualHeldRef.current.jumpHeld = true;
    edgesRef.current.jumpJustPressed = true;
  };

  const triggerVirtualJumpUp = () => {
    virtualHeldRef.current.jumpHeld = false;
    edgesRef.current.jumpJustReleased = true;
  };

  const triggerVirtualInteract = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    if (worldRef.current.phase === 'title') startGame();
    if (worldRef.current.nearbyNpcId) {
      edgesRef.current.interactJustPressed = true;
    } else {
      const phrase = activeVoiceProfile.quickPhrasesAr[0];
      void speakCharacterLine(hud.activePlayerId, phrase);
    }
  };

  const wrapperClass = isFullscreen
    ? 'fixed inset-0 z-50 bg-[#EAF5FA] flex flex-col p-3 sm:p-4'
    : 'scroll-mt-20 py-10 sm:py-14 border-t border-slate-200/80 bg-white';

  return (
    <section id="play-game" className={wrapperClass}>
      <div className={isFullscreen ? 'flex flex-col flex-1 min-h-0 w-full max-w-[1440px] mx-auto gap-3' : 'max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-5'}>
        {!isFullscreen && (
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <p className="text-xs font-medium text-slate-500">
                لعبة المغامرة ثنائية الأبعاد · تحكم مباشر بالشخصية والصوت
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
                العب بشخصيتك العربية: امشِ، اقفز، وتحدّث في عالم أوتسيمو
              </h2>
              <p className="text-sm sm:text-[15px] text-slate-600">
                اختر سامي أو آدم أو ليلى أو كريم أو الأم المحجبة سلمى، وتحكّم بها بالكامل كشخصية لعبة حقيقية بالأسهم أو WASD للركض والقفز المزدوج والاندفاع وجمع الحروف والتحدث مع بقية العائلة.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
              <button
                type="button"
                onClick={() => setIsFullscreen(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" aria-hidden="true" />
                <span>وضع ملء الشاشة</span>
              </button>
            </div>
          </div>
        )}

        {/* LIVE 60FPS GAME VIEWPORT */}
        <div
          ref={containerRef}
          className={`relative w-full overflow-hidden rounded-2xl border-2 border-[#D4E6DF] bg-[#EAF5FA] select-none ${
            isFullscreen ? 'flex-1 min-h-[340px]' : 'h-[430px] sm:h-[520px]'
          }`}
        >
          <canvas
            ref={canvasRef}
            data-testid="otsimo-game-canvas"
            className="block w-full h-full"
            aria-label="لعبة عائلة أوتسيمو التفاعلية ثنائية الأبعاد"
          />

          {/* PLAYING HUD (World-matched, zero backdrop-blur over Canvas2D, pointer-events-none wrapper) */}
          {hud.phase !== 'title' && (
            <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
              {/* Top Perimeter HUD Bar */}
              <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
                {/* Character Quick Switcher [1-4] */}
                <div
                  role="group"
                  aria-label="تبديل الشخصية التي تلعب بها"
                  className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 bg-[rgba(255,255,255,0.92)] border border-[#CBDDE4] rounded-xl p-1 shadow-xs"
                >
                  {ARABIC_CHARACTERS.map((char, idx) => {
                    const active = hud.activePlayerId === char.id;
                    return (
                      <button
                        key={char.id}
                        type="button"
                        tabIndex={-1}
                        aria-pressed={active}
                        aria-label={`العب بشخصية ${char.nameAr} (${idx + 1})`}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          handleSelectCharacter(char.id);
                        }}
                        className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-display font-bold transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#0F766E] text-white'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span className="hidden sm:inline font-mono-code text-[10px] opacity-75">
                          {idx + 1}
                        </span>
                        <span>{char.nameAr}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Stars Counter & Utility Icon Buttons */}
                <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
                  <div
                    data-testid="hud-stars-counter"
                    className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-[rgba(255,255,255,0.94)] border border-[#E9D8A6] shadow-xs"
                  >
                    <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" aria-hidden="true">
                      <path
                        d="M12 2.4l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.2l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9L12 2.4z"
                        fill="#F7CE5B"
                        stroke="#9C6B14"
                        strokeWidth="1.6"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <div className="leading-none text-right">
                      <span className="hidden sm:block text-[10px] font-semibold text-slate-500">
                        الحروف
                      </span>
                      <span className="font-display text-sm sm:text-base font-extrabold text-slate-900 tabular-nums">
                        {hud.starsCollected}/{hud.totalStars}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      toggleMute();
                    }}
                    aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
                    title="كتم / تشغيل الصوت (M)"
                    className="p-2 sm:p-2.5 rounded-xl bg-[rgba(255,255,255,0.92)] border border-[#CBDDE4] hover:bg-white text-slate-700 cursor-pointer shadow-xs"
                  >
                    {muted ? (
                      <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      togglePause();
                    }}
                    aria-label={hud.phase === 'paused' ? 'متابعة اللعب' : 'إيقاف مؤقت'}
                    title="إيقاف مؤقت (P / Esc)"
                    className="p-2 sm:p-2.5 rounded-xl bg-[rgba(255,255,255,0.92)] border border-[#CBDDE4] hover:bg-white text-slate-700 cursor-pointer shadow-xs"
                  >
                    {hud.phase === 'paused' ? (
                      <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
                    ) : (
                      <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      restartGame();
                    }}
                    aria-label="إعادة اللعبة"
                    title="إعادة (R)"
                    className="p-2 sm:p-2.5 rounded-xl bg-[rgba(255,255,255,0.92)] border border-[#CBDDE4] hover:bg-white text-slate-700 cursor-pointer shadow-xs"
                  >
                    <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
                  </button>

                  {isFullscreen && (
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setIsFullscreen(false);
                      }}
                      aria-label="الخروج من ملء الشاشة"
                      className="p-2 sm:p-2.5 rounded-xl bg-slate-900 text-white hover:bg-slate-800 cursor-pointer shadow-xs"
                    >
                      <Minimize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {/* Collected Arabic Letter Toast (top-center, never covers characters) */}
              {hud.lastCollectedLetter && (
                <div className="absolute top-16 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-xl bg-[rgba(255,255,255,0.96)] border-2 border-[#F4C44E] shadow-md text-center whitespace-nowrap">
                  <span className="font-display text-sm sm:text-base font-extrabold text-[#0F766E]">
                    أحسنت! حرف {hud.lastCollectedLetter.letterAr} — {hud.lastCollectedLetter.wordAr}
                  </span>
                </div>
              )}

              {/* Bottom Controls Hint + Holdable On-Screen Game Pad */}
              <div className="flex items-end justify-between gap-1.5 sm:gap-2">
                {/* Left/Right/Crouch Holdable Game Pad */}
                <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="تحرك لليمين"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.currentTarget.blur();
                      virtualHeldRef.current.right = true;
                    }}
                    onPointerUp={() => {
                      virtualHeldRef.current.right = false;
                    }}
                    onPointerLeave={() => {
                      virtualHeldRef.current.right = false;
                    }}
                    onPointerCancel={() => {
                      virtualHeldRef.current.right = false;
                    }}
                    className="w-9 h-9 sm:w-11 sm:h-11 flex items-center justify-center rounded-xl bg-[rgba(255,255,255,0.92)] active:bg-[#0F766E] active:text-white border border-[#CBDDE4] text-slate-800 shadow-xs cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="تحرك لليسار"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.currentTarget.blur();
                      virtualHeldRef.current.left = true;
                    }}
                    onPointerUp={() => {
                      virtualHeldRef.current.left = false;
                    }}
                    onPointerLeave={() => {
                      virtualHeldRef.current.left = false;
                    }}
                    onPointerCancel={() => {
                      virtualHeldRef.current.left = false;
                    }}
                    className="w-9 h-9 sm:w-11 sm:h-11 flex items-center justify-center rounded-xl bg-[rgba(255,255,255,0.92)] active:bg-[#0F766E] active:text-white border border-[#CBDDE4] text-slate-800 shadow-xs cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="انحناء"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.currentTarget.blur();
                      virtualHeldRef.current.down = true;
                    }}
                    onPointerUp={() => {
                      virtualHeldRef.current.down = false;
                    }}
                    onPointerLeave={() => {
                      virtualHeldRef.current.down = false;
                    }}
                    onPointerCancel={() => {
                      virtualHeldRef.current.down = false;
                    }}
                    className="w-9 h-9 sm:w-11 sm:h-11 flex items-center justify-center rounded-xl bg-[rgba(255,255,255,0.92)] active:bg-[#0F766E] active:text-white border border-[#CBDDE4] text-slate-800 shadow-xs cursor-pointer"
                  >
                    <ArrowDown className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                  </button>
                </div>

                {/* Single clean borderless keyboard control hint on desktop */}
                <p className="hidden md:block text-xs font-medium text-slate-700 bg-[rgba(255,255,255,0.78)] px-3 py-1 rounded-lg">
                  الأسهم / WASD للمشي · Space للقفز المزدوج · Shift للاندفاع · E للتحدث · 1–5 لتبديل الشخصية
                </p>

                {/* Jump / Dash / Talk Action Pad */}
                <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      edgesRef.current.dashJustPressed = true;
                    }}
                    aria-label="اندفاع سريع"
                    className="h-9 w-9 sm:h-11 sm:w-auto sm:px-3 flex items-center justify-center gap-1.5 rounded-xl bg-[rgba(255,255,255,0.92)] hover:bg-white border border-[#CBDDE4] text-slate-800 text-xs font-display font-bold shadow-xs cursor-pointer"
                  >
                    <Wind className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                    <span className="hidden sm:inline">اندفاع</span>
                  </button>

                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={triggerVirtualInteract}
                    aria-label={nearbyNpcProfile ? `تحدث مع ${nearbyNpcProfile.nameAr}` : 'تحدث بصوت الشخصية'}
                    className={`h-9 w-9 sm:h-11 sm:w-auto sm:px-3.5 flex items-center justify-center gap-1.5 rounded-xl border text-xs font-display font-bold shadow-xs cursor-pointer ${
                      nearbyNpcProfile
                        ? 'bg-[#0F766E] text-white border-[#0F766E]'
                        : 'bg-[rgba(255,255,255,0.92)] text-slate-800 border-[#CBDDE4]'
                    }`}
                  >
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                    <span className="hidden sm:inline">
                      {nearbyNpcProfile ? `تحدث مع ${nearbyNpcProfile.nameAr}` : 'تحدّث'}
                    </span>
                  </button>

                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="قفز"
                    onPointerDown={triggerVirtualJumpDown}
                    onPointerUp={triggerVirtualJumpUp}
                    onPointerLeave={triggerVirtualJumpUp}
                    onPointerCancel={triggerVirtualJumpUp}
                    className="h-9 px-3 sm:h-11 sm:px-4 flex items-center gap-1 sm:gap-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] active:scale-95 text-white text-xs font-display font-bold shadow-sm cursor-pointer whitespace-nowrap"
                  >
                    <ArrowUp className="w-4 h-4" aria-hidden="true" />
                    <span>قفز</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TITLE OVERLAY (Diegetic over live scrolling parallax Otsimo world, zero backdrop-blur) */}
          {hud.phase === 'title' && (
            <div className="absolute inset-0 z-20 flex items-center justify-center p-4 bg-[rgba(234,245,250,0.45)]">
              <div className="w-full max-w-2xl rounded-2xl bg-[rgba(255,255,255,0.96)] border-2 border-[#C8DED6] shadow-xl p-5 sm:p-7 text-center space-y-5">
                <div className="space-y-1.5">
                  <svg
                    viewBox="0 0 320 46"
                    className="w-64 h-10 mx-auto"
                    aria-hidden="true"
                  >
                    <rect x="6" y="4" width="308" height="38" rx="19" fill="#0F766E" />
                    <circle cx="32" cy="23" r="8" fill="#F7CE5B" />
                    <circle cx="288" cy="23" r="8" fill="#F09A7E" />
                    <text
                      x="160"
                      y="28"
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontFamily="Cairo, sans-serif"
                      fontWeight="800"
                      fontSize="18"
                    >
                      مغامرة سامي وعائلة أوتسيمو
                    </text>
                  </svg>
                  <p className="text-sm text-slate-600">
                    اختر شخصيتك وابدأ الركض والقفز والتحدث بالعربية داخل العالم
                  </p>
                </div>

                {/* Starting character selector */}
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2" role="group" aria-label="اختر شخصيتك للعب">
                  {ARABIC_CHARACTERS.map((char) => {
                    const selected = hud.activePlayerId === char.id;
                    return (
                      <button
                        key={char.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => handleSelectCharacter(char.id)}
                        className={`flex flex-col items-center p-2 rounded-xl border-2 transition-all cursor-pointer ${
                          selected
                            ? 'border-[#0F766E] bg-[#0F766E]/8'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <img
                          src={DEFAULT_CHARACTER_IMAGES[char.id]}
                          alt={char.nameAr}
                          referrerPolicy="no-referrer"
                          className="w-12 h-14 object-contain bg-white rounded-lg mb-1"
                        />
                        <span className="font-display text-xs font-bold text-slate-900">
                          {char.nameAr}
                        </span>
                        <span className="text-[10px] text-slate-500">{char.roleAr}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    data-start="true"
                    onClick={() => startGame()}
                    className="w-full py-3 px-6 text-base font-display font-extrabold text-white bg-[#0F766E] hover:bg-[#115E59] active:scale-[0.99] rounded-xl transition-all cursor-pointer shadow-sm"
                  >
                    ابدأ اللعب بشخصية {activeCharProfile.nameAr}
                  </button>
                  <p className="text-xs text-slate-500">
                    الأسهم أو WASD للحركة · Space للقفز المزدوج · Shift للاندفاع · E للتحدث
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* PAUSE MODAL */}
          {hud.phase === 'paused' && (
            <div className="absolute inset-0 z-20 flex items-center justify-center p-4 bg-[rgba(15,23,42,0.35)]">
              <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-xl p-6 text-center space-y-4">
                <h3 className="font-display text-2xl font-extrabold text-slate-950">إيقاف مؤقت</h3>
                <p className="text-sm text-slate-600 tabular-nums">
                  الحروف المجمّعة: {hud.starsCollected} / {hud.totalStars}
                </p>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={togglePause}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-display font-bold text-sm cursor-pointer"
                  >
                    متابعة اللعب
                  </button>
                  <button
                    type="button"
                    onClick={restartGame}
                    className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-display font-bold text-sm cursor-pointer"
                  >
                    إعادة من البداية
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* VICTORY MODAL */}
          {hud.phase === 'victory' && (
            <div className="absolute inset-0 z-20 flex items-center justify-center p-4 bg-[rgba(15,23,42,0.35)]">
              <div className="w-full max-w-md rounded-2xl bg-white border-2 border-[#F4C44E] shadow-xl p-6 text-center space-y-4">
                <h3 className="font-display text-2xl font-extrabold text-[#0F766E]">
                  أحسنت يا {activeCharProfile.nameAr}! جمعت كل الحروف
                </h3>
                <div className="grid grid-cols-2 gap-3 text-center">
                  <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200">
                    <p className="text-xs text-slate-500">الحروف العربية</p>
                    <p className="font-display text-xl font-extrabold text-slate-950 tabular-nums">
                      {hud.starsCollected}/{hud.totalStars}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200">
                    <p className="text-xs text-slate-500">الوقت</p>
                    <p className="font-display text-xl font-extrabold text-slate-950 tabular-nums">
                      {hud.playTimeSeconds} ث
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  data-start="true"
                  onClick={restartGame}
                  className="w-full py-3 px-5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-display font-bold text-sm cursor-pointer"
                >
                  العب مجدداً
                </button>
              </div>
            </div>
          )}
        </div>

        {/* LIVE VOICE & TALKING DOCK DIRECTLY BELOW GAME VIEWPORT */}
        <div className="bg-[#F8FAFC] border border-slate-200/90 rounded-2xl p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <form
              onSubmit={handleSpeechFormSubmit}
              className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
            >
              <label htmlFor="game-character-speech" className="sr-only">
                اكتب جملة عربية لتتحدث بها الشخصية
              </label>
              <input
                id="game-character-speech"
                type="text"
                value={speechText}
                onChange={(e) => setSpeechText(e.target.value)}
                placeholder={`اجعل ${activeCharProfile.nameAr} يتكلم أثناء اللعب... اكتب أي جملة عربية هنا`}
                className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15"
              />
              <button
                type="submit"
                disabled={isLoadingSpeech}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 text-white text-sm font-display font-bold whitespace-nowrap cursor-pointer"
              >
                {isLoadingSpeech ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>جارٍ النطق...</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                    <span>تحدّث بصوت {activeCharProfile.nameAr}</span>
                  </>
                )}
              </button>
            </form>

            {/* Voice Engine Segmented Switch */}
            <div
              role="group"
              aria-label="محرك صوت الشخصية"
              className="inline-flex p-1 bg-slate-200/70 rounded-xl shrink-0 self-start md:self-auto"
            >
              <button
                type="button"
                aria-pressed={voiceEngine === 'gemini_tts'}
                onClick={() => {
                  setVoiceEngine('gemini_tts');
                  setSpeechError(null);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  voiceEngine === 'gemini_tts'
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                صوت Gemini
              </button>
              <button
                type="button"
                aria-pressed={voiceEngine === 'browser_speech'}
                onClick={() => {
                  setVoiceEngine('browser_speech');
                  setSpeechError(null);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  voiceEngine === 'browser_speech'
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                صوت المتصفح
              </button>
            </div>
          </div>

          {/* Quick 1-click phrases for the active playable character */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">جُمل سريعة:</span>
            {activeVoiceProfile.quickPhrasesAr.map((phrase, idx) => (
              <button
                key={idx}
                type="button"
                disabled={isLoadingSpeech}
                onClick={() => {
                  if (worldRef.current.phase === 'title') startGame();
                  setSpeechText(phrase);
                  void speakCharacterLine(hud.activePlayerId, phrase);
                }}
                className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-[#0F766E]/60 text-xs text-slate-700 transition-colors cursor-pointer"
              >
                {phrase}
              </button>
            ))}
          </div>

          {speechError && (
            <div
              role="alert"
              className="flex items-center gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-xs"
            >
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
              <span>{speechError}</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
