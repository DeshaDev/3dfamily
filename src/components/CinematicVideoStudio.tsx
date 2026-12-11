import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CloudLightning,
  CloudRain,
  Download,
  Film,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CinemaAudioEngine } from '../cinema/cinemaAudio';
import { renderCinemaFrame } from '../cinema/cinemaRenderer';
import {
  CINEMA_LIGHTNING_EVENTS,
  DEFAULT_CINEMA_DURATION_SEC,
  DEFAULT_CINEMA_SHOTS,
  evaluateCinemaFrame,
  formatTimecode,
  type CinemaSceneConfig,
  type RainIntensity,
  type RescuerId,
} from '../cinema/storyboardEngine';

const CANVAS_W = 1280;
const CANVAS_H = 720;
const INITIAL_PREVIEW_SEC = 6.75; // Showcase dramatic lightning + book overhead + expression on initial view!

const RAIN_OPTIONS: Array<{ id: RainIntensity; label: string }> = [
  { id: 'light', label: 'مطر خفيف' },
  { id: 'medium', label: 'مطر متوسط' },
  { id: 'storm', label: 'عاصفة رعدية' },
];

export const CinematicVideoStudio: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<CinemaAudioEngine | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameMsRef = useRef<number | null>(null);
  const timeRef = useRef<number>(INITIAL_PREVIEW_SEC);
  const isInitialPreviewRef = useRef<boolean>(true);
  const spokenShotsRef = useRef<Set<string>>(new Set());
  const voiceCacheRef = useRef<Map<string, string>>(new Map());
  const inFlightVoiceRef = useRef<Map<string, Promise<string | null>>>(new Map());

  const [isPlaying, setIsPlaying] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [displayTime, setDisplayTime] = useState<number>(INITIAL_PREVIEW_SEC);
  const [activeShotIndex, setActiveShotIndex] = useState<number>(1);

  const [rainIntensity, setRainIntensity] = useState<RainIntensity>('storm');
  const [letterbox, setLetterbox] = useState<boolean>(true);
  const [rescuer, setRescuer] = useState<RescuerId>('father');
  const [muted, setMuted] = useState<boolean>(false);
  const [voiceoverEnabled, setVoiceoverEnabled] = useState<boolean>(true);
  const [customSubtitles, setCustomSubtitles] = useState<Partial<Record<string, string>>>({});

  const config: CinemaSceneConfig = useMemo(
    () => ({
      durationSec: DEFAULT_CINEMA_DURATION_SEC,
      rainIntensity,
      letterbox,
      rescuer,
      customSubtitles,
    }),
    [rainIntensity, letterbox, rescuer, customSubtitles],
  );

  const configRef = useRef<CinemaSceneConfig>(config);
  configRef.current = config;

  const voiceoverEnabledRef = useRef<boolean>(voiceoverEnabled);
  voiceoverEnabledRef.current = voiceoverEnabled;

  const mutedRef = useRef<boolean>(muted);
  mutedRef.current = muted;

  const drawAtTime = useCallback((t: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const frame = evaluateCinemaFrame(t, configRef.current);
    renderCinemaFrame(ctx, CANVAS_W, CANVAS_H, frame, {
      letterbox: configRef.current.letterbox,
      rescuer: configRef.current.rescuer,
    });
    return frame;
  }, []);

  // Initialize & dispose Web Audio engine
  useEffect(() => {
    const engine = new CinemaAudioEngine();
    audioRef.current = engine;
    return () => {
      engine.dispose();
      audioRef.current = null;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    audioRef.current?.setMuted(muted);
    if (muted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [muted]);

  // Re-render paused frame immediately when any director control changes
  useEffect(() => {
    if (!isPlaying && !isExporting) {
      const frame = drawAtTime(timeRef.current);
      if (frame) {
        setActiveShotIndex(frame.shot.index);
      }
    }
  }, [config, isPlaying, isExporting, drawAtTime]);

  const fetchVoiceBase64 = useCallback(
    async (speaker: 'girl' | 'father' | 'mother', text: string): Promise<string | null> => {
      const cacheKey = `${speaker}|${text}`;
      const cached = voiceCacheRef.current.get(cacheKey);
      if (cached) return cached;

      const existing = inFlightVoiceRef.current.get(cacheKey);
      if (existing) return existing;

      const req = (async () => {
        try {
          const res = await fetch('/api/speak', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ characterId: speaker, text }),
          });
          if (!res.ok) return null;
          const data = (await res.json()) as { audioBase64?: string };
          if (!data.audioBase64) return null;
          voiceCacheRef.current.set(cacheKey, data.audioBase64);
          return data.audioBase64;
        } catch {
          return null;
        } finally {
          inFlightVoiceRef.current.delete(cacheKey);
        }
      })();

      inFlightVoiceRef.current.set(cacheKey, req);
      return req;
    },
    [],
  );

  // Gently prefetch only the upcoming shot (1 request at a time) to prevent TTS burst rate limits
  const prefetchSingleShotVoice = useCallback(
    (shotIndex: number) => {
      if (!voiceoverEnabledRef.current || mutedRef.current) return;
      const shot = DEFAULT_CINEMA_SHOTS[shotIndex];
      if (!shot) return;
      const frameSample = evaluateCinemaFrame(shot.startSec + 2.0, configRef.current);
      const speaker = frameSample.subtitle.speaker;
      if (speaker === 'girl' || speaker === 'father' || speaker === 'mother') {
        void fetchVoiceBase64(speaker, frameSample.subtitle.text);
      }
    },
    [fetchVoiceBase64],
  );

  const speakShotDialogue = useCallback(
    async (shotId: string, speaker: 'girl' | 'father' | 'mother', text: string) => {
      if (!voiceoverEnabledRef.current || mutedRef.current) return;
      if (spokenShotsRef.current.has(shotId)) return;
      spokenShotsRef.current.add(shotId);

      const audioBase64 = await fetchVoiceBase64(speaker, text);
      if (audioBase64 && audioRef.current) {
        const played = await audioRef.current.playSpokenAudioBase64(audioBase64);
        if (played) return;
      }

      // Graceful browser Arabic speech fallback if Gemini TTS unavailable
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(text);
          utter.lang = 'ar-SA';
          utter.pitch = speaker === 'girl' ? 1.32 : speaker === 'mother' ? 1.1 : 0.86;
          utter.rate = 1.02;
          window.speechSynthesis.speak(utter);
        } catch {
          // Ignore speech synthesis errors
        }
      }
    },
    [fetchVoiceBase64],
  );

  // Playback animation loop (runs ONLY while playing or exporting so paused idle = 0% CPU)
  useEffect(() => {
    if (!isPlaying && !isExporting) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastFrameMsRef.current = null;
      audioRef.current?.stop();
      audioRef.current?.stopVoice();
      return;
    }

    const initialFrame = evaluateCinemaFrame(timeRef.current, configRef.current);
    audioRef.current?.start(initialFrame.weather.rainDensity);
    prefetchSingleShotVoice(initialFrame.shot.index);

    let lastUiSyncMs = 0;

    const tick = (nowMs: number) => {
      if (lastFrameMsRef.current === null) {
        lastFrameMsRef.current = nowMs;
      }
      const dtSec = Math.min(0.08, Math.max(0, (nowMs - lastFrameMsRef.current) / 1000));
      lastFrameMsRef.current = nowMs;

      const nextTime = timeRef.current + dtSec;
      const duration = configRef.current.durationSec;

      if (nextTime >= duration) {
        timeRef.current = duration;
        const finalFrame = drawAtTime(duration);
        setDisplayTime(duration);
        if (finalFrame) setActiveShotIndex(finalFrame.shot.index);
        if (isExporting) {
          setExportProgress(100);
        }
        setIsPlaying(false);
        audioRef.current?.stop();
        return;
      }

      timeRef.current = nextTime;
      const frame = drawAtTime(nextTime);

      if (frame) {
        audioRef.current?.updateRain(frame.weather.rainDensity);
        audioRef.current?.triggerShotScoreOnce(frame.shot.index);

        for (const ev of CINEMA_LIGHTNING_EVENTS) {
          if (nextTime >= ev.peakSec && nextTime <= ev.peakSec + 0.3) {
            audioRef.current?.triggerThunderOnce(ev.id, ev.strength);
          }
        }

        // Trigger synchronized Arabic character speech right on the shot's speaking window!
        if (
          frame.subtitle.isSpeakingNow &&
          (frame.subtitle.speaker === 'girl' ||
            frame.subtitle.speaker === 'father' ||
            frame.subtitle.speaker === 'mother')
        ) {
          void speakShotDialogue(frame.shot.id, frame.subtitle.speaker, frame.subtitle.text);
        }

        if (nowMs - lastUiSyncMs >= 80) {
          lastUiSyncMs = nowMs;
          setDisplayTime(nextTime);
          setActiveShotIndex(frame.shot.index);
          if (isExporting) {
            setExportProgress(Math.min(99, Math.round((nextTime / duration) * 100)));
          }
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastFrameMsRef.current = null;
    };
  }, [isPlaying, isExporting, drawAtTime, speakShotDialogue, prefetchSingleShotVoice]);

  const handleTogglePlay = () => {
    if (isExporting) return;
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }

    if (isInitialPreviewRef.current || timeRef.current >= config.durationSec - 0.15) {
      isInitialPreviewRef.current = false;
      timeRef.current = 0;
      setDisplayTime(0);
      setActiveShotIndex(0);
      audioRef.current?.resetTriggers();
      spokenShotsRef.current.clear();
    }
    setIsPlaying(true);
  };

  const handleRestart = () => {
    if (isExporting) return;
    isInitialPreviewRef.current = false;
    timeRef.current = 0;
    setDisplayTime(0);
    setActiveShotIndex(0);
    audioRef.current?.resetTriggers();
    spokenShotsRef.current.clear();
    drawAtTime(0);
    setIsPlaying(true);
  };

  const handleSeek = (targetSec: number) => {
    if (isExporting) return;
    isInitialPreviewRef.current = false;
    const clamped = Math.max(0, Math.min(config.durationSec, targetSec));
    timeRef.current = clamped;
    setDisplayTime(clamped);
    audioRef.current?.resetTriggers();
    audioRef.current?.stopVoice();
    spokenShotsRef.current.clear();
    const frame = drawAtTime(clamped);
    if (frame) {
      setActiveShotIndex(frame.shot.index);
    }
  };

  const handleJumpToShot = (shotStartSec: number, previewOffsetSec = 1.8) => {
    if (isExporting) return;
    isInitialPreviewRef.current = false;
    const target = Math.min(config.durationSec - 0.1, shotStartSec + previewOffsetSec);
    handleSeek(target);
  };

  const handleExportVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas || isExporting) return;

    if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
      setExportMessage('المتصفح الحالي لا يدعم تصدير الفيديو المباشر (MediaRecorder).');
      return;
    }

    setExportMessage(null);
    setIsPlaying(false);
    isInitialPreviewRef.current = false;
    timeRef.current = 0;
    setDisplayTime(0);
    setActiveShotIndex(0);
    setExportProgress(0);
    audioRef.current?.resetTriggers();
    spokenShotsRef.current.clear();

    // Pre-warm Shot 1 voice cleanly before recording starts
    prefetchSingleShotVoice(0);

    try {
      const videoStream = canvas.captureStream(30);
      const audioStream = audioRef.current?.getAudioStream();
      const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
      if (audioStream && !muted) {
        tracks.push(...audioStream.getAudioTracks());
      }
      const combined = new MediaStream(tracks);

      const preferredTypes = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ];
      const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
      const recorder = mimeType
        ? new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 4_800_000 })
        : new MediaRecorder(combined);

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'otsimo-layla-rain-animated-20s.webm';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 4000);

        setIsExporting(false);
        setExportProgress(100);
        setExportMessage('تم تصدير الفيلم المتحرك (20 ثانية) بالصوت والحوار والمطر بنجاح!');
      };

      setIsExporting(true);
      recorder.start(250);

      const checkDone = window.setInterval(() => {
        if (timeRef.current >= configRef.current.durationSec - 0.02) {
          window.clearInterval(checkDone);
          if (recorder.state !== 'inactive') {
            recorder.stop();
          }
        }
      }, 150);
    } catch {
      setIsExporting(false);
      setExportMessage('تعذّر بدء تسجيل الفيديو في هذا المتصفح.');
    }
  };

  return (
    <section
      id="cinema-studio"
      className="scroll-mt-16 py-12 sm:py-16 border-t border-slate-200/80 bg-[#F1F5F9]/75"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#0F766E]">
              <Film className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>محرّك تحريك الشخصيات السينمائي بالكود · حركة كاملة + تعابير + تزامن شفاه</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950 tracking-tight">
              فيلم متحرك ٢٠ ثانية: مطر ورعد وليلى بلا شمسية
            </h2>
            <p className="text-sm sm:text-[15px] text-slate-600 max-w-2xl leading-relaxed">
              تحريك كامل لمفاصل الشخصيات وتعابير الوجه والعيون وحركة الشفاه المتزامنة مع الصوت
              العربي — ليلى تمشي وتنظر للسماء وترفع كتابها فوق رأسها وترکض تحت المطر، ثم يهرع
              إليها الأب كريم أو الأم سلمى بالمظلة ويتفاعلان معاً حتى العودة للبيت.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportVideo}
              disabled={isExporting}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 active:scale-[0.98] rounded-xl transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {isExporting
                  ? `جاري التصدير... ${exportProgress}%`
                  : 'تصدير الفيلم 20 ثانية (WebM)'}
              </span>
            </button>
          </div>
        </div>

        {/* Main Cinema Stage Card */}
        <div className="bg-[#0B1120] border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
          {/* 16:9 HD Cinema Viewport */}
          <div
            data-testid="cinema-stage"
            data-cinema-time={displayTime.toFixed(2)}
            data-cinema-shot={activeShotIndex}
            data-cinema-playing={isPlaying ? 'true' : 'false'}
            data-portraits-ready="true"
            className="relative w-full aspect-video bg-[#070B14]"
          >
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              data-testid="cinema-canvas"
              className="w-full h-full block object-contain"
              aria-label="فيلم متحرك مدته عشرون ثانية لليلى تحت المطر والرعد بلا شمسية"
            />
          </div>

          {/* Transport Bar & Deterministic Timeline Scrubber */}
          <div className="p-4 sm:p-5 bg-[#0F172A] border-t border-slate-800/90 space-y-4">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="font-medium text-slate-200">
                  {DEFAULT_CINEMA_SHOTS[activeShotIndex]?.titleAr}
                </span>
                <span className="font-mono-code tabular-nums text-slate-300" dir="ltr">
                  {formatTimecode(displayTime)} / {formatTimecode(DEFAULT_CINEMA_DURATION_SEC)}
                </span>
              </div>

              <div className="relative flex items-center">
                <label htmlFor="cinema-timeline-scrubber" className="sr-only">
                  شريط الوقت للمشهد السينمائي
                </label>
                <input
                  id="cinema-timeline-scrubber"
                  type="range"
                  min={0}
                  max={DEFAULT_CINEMA_DURATION_SEC}
                  step={0.05}
                  value={displayTime}
                  disabled={isExporting}
                  onChange={(e) => handleSeek(parseFloat(e.target.value))}
                  className="w-full h-2 accent-[#14B8A6] bg-slate-700/80 rounded-lg cursor-pointer"
                />
              </div>

              {/* Clickable Shot Markers */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {DEFAULT_CINEMA_SHOTS.map((shot) => {
                  const isActive = activeShotIndex === shot.index;
                  const jumpOffset =
                    shot.index === 0
                      ? 2.2
                      : shot.index === 1
                        ? 1.75
                        : shot.index === 2
                          ? 2.2
                          : 2.8;
                  return (
                    <button
                      key={shot.id}
                      type="button"
                      disabled={isExporting}
                      onClick={() => handleJumpToShot(shot.startSec, jumpOffset)}
                      className={`text-right px-3 py-2 rounded-lg border text-xs transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#0F766E]/25 border-[#14B8A6] text-white font-semibold'
                          : 'bg-slate-800/60 border-slate-700/80 text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate">{shot.titleAr}</span>
                        <span className="font-mono-code text-[11px] text-slate-400 shrink-0" dir="ltr">
                          {shot.startSec}–{shot.endSec}s
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Playback & Director Controls Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  disabled={isExporting}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>إيقاف مؤقت</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>تشغيل الفيلم</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleRestart}
                  disabled={isExporting}
                  aria-label="إعادة التشغيل من البداية"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>إعادة</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
                >
                  {muted ? (
                    <>
                      <VolumeX className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
                      <span>مكتوم</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-4 h-4 text-[#14B8A6] shrink-0" aria-hidden="true" />
                      <span>صوت ومطر</span>
                    </>
                  )}
                </button>
              </div>

              {/* Director Modifiers */}
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="شدة المطر"
                  className="inline-flex items-center bg-slate-800/90 p-1 rounded-lg border border-slate-700/80"
                >
                  <CloudRain className="w-3.5 h-3.5 text-sky-400 mx-1.5 shrink-0" aria-hidden="true" />
                  {RAIN_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRainIntensity(opt.id)}
                      className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer ${
                        rainIntensity === opt.id
                          ? 'bg-sky-500/25 text-sky-200 font-semibold'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div
                  role="group"
                  aria-label="شخصية الإنقاذ في المشهد الرابع"
                  className="inline-flex items-center bg-slate-800/90 p-1 rounded-lg border border-slate-700/80"
                >
                  <button
                    type="button"
                    onClick={() => setRescuer('father')}
                    className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer ${
                      rescuer === 'father'
                        ? 'bg-amber-500/25 text-amber-200 font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    إنقاذ: الأب كريم
                  </button>
                  <button
                    type="button"
                    onClick={() => setRescuer('mother')}
                    className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer ${
                      rescuer === 'mother'
                        ? 'bg-amber-500/25 text-amber-200 font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    إنقاذ: الأم سلمى
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setLetterbox((v) => !v)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                    letterbox
                      ? 'bg-slate-700 text-white border-slate-500'
                      : 'bg-slate-800/80 text-slate-400 border-slate-700 hover:text-slate-200'
                  }`}
                >
                  إطار سينمائي 2.39:1
                </button>

                <button
                  type="button"
                  onClick={() => setVoiceoverEnabled((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                    voiceoverEnabled
                      ? 'bg-[#0F766E]/30 text-teal-200 border-[#14B8A6]'
                      : 'bg-slate-800/80 text-slate-400 border-slate-700 hover:text-slate-200'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>حوار صوتي (Gemini)</span>
                </button>
              </div>
            </div>

            {exportMessage && (
              <p className="text-xs sm:text-sm text-teal-300 bg-teal-950/60 border border-teal-800/80 rounded-lg px-3 py-2">
                {exportMessage}
              </p>
            )}
          </div>
        </div>

        {/* Editable Shot-by-Shot Storyboard Deck */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {DEFAULT_CINEMA_SHOTS.map((shot) => {
            const isActive = activeShotIndex === shot.index;
            const currentCaption =
              customSubtitles[shot.id] !== undefined
                ? customSubtitles[shot.id]!
                : shot.index === 3 && rescuer === 'mother'
                  ? 'لا تقلقي يا حبيبتي ليلى، ماما أحضرت لكِ المظلة... لنعد إلى البيت!'
                  : shot.subtitleAr;

            return (
              <div
                key={shot.id}
                className={`bg-white rounded-xl border p-4 transition-all ${
                  isActive
                    ? 'border-[#0F766E] ring-2 ring-[#0F766E]/15'
                    : 'border-slate-200/90 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-bold text-slate-900 truncate">{shot.titleAr}</span>
                  <span
                    className="font-mono-code text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 whitespace-nowrap shrink-0"
                    dir="ltr"
                  >
                    {shot.startSec}s–{shot.endSec}s
                  </span>
                </div>

                <p className="text-xs text-slate-500 mb-3 flex items-center gap-1.5">
                  <CloudLightning className="w-3.5 h-3.5 text-[#0F766E] shrink-0" aria-hidden="true" />
                  <span>{shot.cameraMoveAr}</span>
                </p>

                <label
                  htmlFor={`caption-${shot.id}`}
                  className="block text-[11px] font-medium text-slate-500 mb-1"
                >
                  نص الحوار / الترجمة داخل المشهد
                </label>
                <input
                  id={`caption-${shot.id}`}
                  type="text"
                  value={currentCaption}
                  onChange={(e) =>
                    setCustomSubtitles((prev) => ({
                      ...prev,
                      [shot.id]: e.target.value,
                    }))
                  }
                  className="w-full text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 focus:outline-none focus:border-[#0F766E]"
                />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
