import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CreditCard,
  Gamepad2,
  Globe,
  Info,
  Link2,
  Loader2,
  PenTool,
  Play,
  ShieldCheck,
  Sparkles,
  Upload,
  UserCheck,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import {
  FLAGSHIP_STORE_PRODUCTS,
  MARKET_CURRENCIES,
  PRICING_OFFERS,
  buildPersonalizedStory,
  formatProductTitleForChild,
  getCurrencyById,
  getOfferById,
  getOfferPriceForCurrency,
  getProductById,
  isGoalCustomized,
  validateExperienceOrder,
  type ChildGender,
  type ChildProfile,
  type MarketCurrencyId,
  type OfferTierId,
  type ProductTemplateId,
  type PurchasedExperience,
} from '../../lib/storyProductEngine';
import {
  PRODUCT_COVER_IMAGES,
  STORE_HERO_IMAGE_URL,
  getStoryPageSceneUrl,
} from '../../data/storyProductAssets';
import { DEFAULT_CHARACTER_IMAGES, SAMI_GAME_CHARACTER_URL } from '../../data/characterAssets';
import { ExperiencePlayerModal } from './ExperiencePlayerModal';

interface StoryProductPageProps {
  initialExperienceId?: string | null;
  initialExperienceToken?: string | null;
  checkoutStatus?: string | null;
  checkoutSessionId?: string | null;
  onOpenStudioPage: () => void;
}

const STORAGE_PROFILE_KEY_ID = 'hikaya_server_profile_key_v2';
const STORAGE_CURRENCY_KEY = 'hikaya_market_currency_v2';

function generateCryptoProfileKey(): string {
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `prof_${hex}`;
}

function getOrCreateProfileKey(): string {
  try {
    const existing = window.localStorage.getItem(STORAGE_PROFILE_KEY_ID);
    if (existing && /^[a-zA-Z0-9_-]{24,96}$/.test(existing)) return existing;
    const fresh = generateCryptoProfileKey();
    window.localStorage.setItem(STORAGE_PROFILE_KEY_ID, fresh);
    return fresh;
  } catch {
    return generateCryptoProfileKey();
  }
}

function loadSavedCurrency(): MarketCurrencyId {
  try {
    const raw = window.localStorage.getItem(STORAGE_CURRENCY_KEY);
    if (raw === 'SAR' || raw === 'AED' || raw === 'EGP' || raw === 'USD') return raw;
  } catch {
    // Ignore storage issues
  }
  return 'SAR';
}

const PRESET_AVATARS: readonly {
  id: string;
  labelAr: string;
  gender: ChildGender;
  url: string;
  is25d: boolean;
}[] = [
  {
    id: 'sami',
    labelAr: 'شخصية سامي (2.5D)',
    gender: 'boy',
    url: SAMI_GAME_CHARACTER_URL,
    is25d: true,
  },
  {
    id: 'layla',
    labelAr: 'شخصية ليلى',
    gender: 'girl',
    url: DEFAULT_CHARACTER_IMAGES.girl,
    is25d: false,
  },
  {
    id: 'adam',
    labelAr: 'شخصية آدم',
    gender: 'boy',
    url: DEFAULT_CHARACTER_IMAGES.boy,
    is25d: false,
  },
];

const DEFAULT_CHILD: ChildProfile = {
  name: 'سامي',
  age: 7,
  gender: 'boy',
  interest: 'كرة القدم والمغامرة',
  avatarUrl: SAMI_GAME_CHARACTER_URL,
  avatarLabel: 'شخصية سامي (2.5D)',
  hasCustomPhoto: false,
  hasCharacter25d: true,
  character25dUrl: SAMI_GAME_CHARACTER_URL,
};

export const StoryProductPage: React.FC<StoryProductPageProps> = ({
  initialExperienceId,
  initialExperienceToken,
  checkoutStatus,
  checkoutSessionId,
  onOpenStudioPage,
}) => {
  const [profileKey, setProfileKey] = useState<string>(() => getOrCreateProfileKey());
  const [currencyId, setCurrencyId] = useState<MarketCurrencyId>(() => loadSavedCurrency());
  const [stripeConfigured, setStripeConfigured] = useState<boolean>(false);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean>(false);

  // Server-backed profile, credits, and experiences (SQLite on Express backend)
  const [savedProfile, setSavedProfile] = useState<ChildProfile | null>(null);
  const [experiences, setExperiences] = useState<PurchasedExperience[]>([]);
  const [prepaidCredits, setPrepaidCredits] = useState<number>(0);

  // Builder form state — Primary offer is Story + Game FIRST
  const [selectedProductId, setSelectedProductId] = useState<ProductTemplateId>('golden-apple');
  const [selectedOfferId, setSelectedOfferId] = useState<OfferTierId>('story_plus_game');
  const [usePrepaidCredit, setUsePrepaidCredit] = useState(false);

  const [childName, setChildName] = useState<string>(DEFAULT_CHILD.name);
  const [childAge, setChildAge] = useState<number>(DEFAULT_CHILD.age);
  const [childGender, setChildGender] = useState<ChildGender>(DEFAULT_CHILD.gender);
  const [childInterest, setChildInterest] = useState<string>(DEFAULT_CHILD.interest);
  const [avatarUrl, setAvatarUrl] = useState<string>(DEFAULT_CHILD.avatarUrl);
  const [character25dUrl, setCharacter25dUrl] = useState<string | undefined>(
    DEFAULT_CHILD.character25dUrl,
  );
  const [avatarLabel, setAvatarLabel] = useState<string>(DEFAULT_CHILD.avatarLabel);
  const [hasCustomPhoto, setHasCustomPhoto] = useState<boolean>(false);
  const [hasCharacter25d, setHasCharacter25d] = useState<boolean>(true);
  const [autoGenerateChildScenes, setAutoGenerateChildScenes] = useState<boolean>(false);
  const [learningGoal, setLearningGoal] = useState<string>(
    FLAGSHIP_STORE_PRODUCTS[0].defaultGoalAr,
  );

  // Interactive preview controls (Page 1 / Page 2 preview + studio Arabic audio)
  const [previewPageNum, setPreviewPageNum] = useState<1 | 2>(1);
  const [isPreviewLoadingAudio, setIsPreviewLoadingAudio] = useState(false);
  const [isPreviewSpeaking, setIsPreviewSpeaking] = useState(false);
  const [previewAudioNotice, setPreviewAudioNotice] = useState<string | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  // Photo-to-2.5D transformation state
  const [isTransformingPhoto, setIsTransformingPhoto] = useState(false);
  const [transformNotice, setTransformNotice] = useState<string | null>(null);
  const [transformError, setTransformError] = useState<string | null>(null);

  // Checkout / payment states
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [pendingPreviewOrder, setPendingPreviewOrder] = useState<{
    orderId: string;
    amountFormatted: string;
    messageAr: string;
  } | null>(null);
  const [checkoutBanner, setCheckoutBanner] = useState<string | null>(null);

  // Active opened experience (can come from server library OR cross-device deep link!)
  const [activeExperience, setActiveExperience] = useState<PurchasedExperience | null>(null);
  const [activeAccessToken, setActiveAccessToken] = useState<string | undefined>(
    initialExperienceToken ?? undefined,
  );
  const [sharedLinkError, setSharedLinkError] = useState<string | null>(null);
  const [copiedExpId, setCopiedExpId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Persist currency choice
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_CURRENCY_KEY, currencyId);
    } catch {
      // Ignore storage issues
    }
  }, [currencyId]);

  // 1) Fetch server payment & AI configuration + server-stored parent profile/experiences (via X-Profile-Key header)
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [cfgRes, profRes] = await Promise.all([
          fetch('/api/config/payments'),
          fetch('/api/profile', {
            headers: { 'X-Profile-Key': profileKey },
          }),
        ]);
        if (!active) return;

        if (cfgRes.ok) {
          const cfg = (await cfgRes.json()) as {
            stripeConfigured: boolean;
            geminiConfigured: boolean;
          };
          setStripeConfigured(Boolean(cfg.stripeConfigured));
          setGeminiConfigured(Boolean(cfg.geminiConfigured));
        }

        if (profRes.ok) {
          const data = (await profRes.json()) as {
            profile: ChildProfile | null;
            prepaidCredits: number;
            experiences: PurchasedExperience[];
          };
          setExperiences(Array.isArray(data.experiences) ? data.experiences : []);
          setPrepaidCredits(Number(data.prepaidCredits) || 0);
          if (data.profile) {
            setSavedProfile(data.profile);
            setChildName(data.profile.name);
            setChildAge(data.profile.age);
            setChildGender(data.profile.gender);
            setChildInterest(data.profile.interest);
            setAvatarUrl(data.profile.avatarUrl);
            setAvatarLabel(data.profile.avatarLabel);
            setHasCustomPhoto(Boolean(data.profile.hasCustomPhoto));
            setHasCharacter25d(Boolean(data.profile.hasCharacter25d));
            setCharacter25dUrl(data.profile.character25dUrl);
          }
        }
      } catch {
        // Keep UI usable even if initial fetch fails
      }
    })();
    return () => {
      active = false;
    };
  }, [profileKey]);

  // 2) Cross-device permanent link loader (?exp=EXP-XXXX&token=...)
  useEffect(() => {
    if (!initialExperienceId) return;
    let active = true;
    (async () => {
      try {
        const token = initialExperienceToken ?? '';
        const res = await fetch(
          `/api/experiences/${encodeURIComponent(initialExperienceId)}?token=${encodeURIComponent(token)}`,
          { headers: { 'X-Profile-Key': profileKey } },
        );
        if (!active) return;
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          setSharedLinkError(
            data.error ?? 'تعذّر فتح رابط التجربة. تأكد من نسخ الرابط الكامل مع رمز الوصول الخاص.',
          );
          return;
        }
        const data = (await res.json()) as { experience: PurchasedExperience };
        setSharedLinkError(null);
        setActiveAccessToken(token || undefined);
        setActiveExperience(data.experience);
        setExperiences((prev) =>
          prev.some((e) => e.id === data.experience.id) ? prev : [data.experience, ...prev],
        );
      } catch {
        if (active) setSharedLinkError('تعذّر تحميل التجربة من الخادم حالياً.');
      }
    })();
    return () => {
      active = false;
    };
  }, [initialExperienceId, initialExperienceToken, profileKey]);

  // 3) Verify real Stripe Checkout session upon redirect return
  useEffect(() => {
    if (checkoutStatus === 'cancelled') {
      setCheckoutBanner('تم إلغاء عملية الدفع؛ لم يتم خصم أي مبلغ، وما زال تخصيصك محفوظاً في النموذج.');
      return;
    }
    if (checkoutStatus !== 'success' || !checkoutSessionId) return;

    let active = true;
    setCheckoutBanner('جارٍ التحقق من الدفع وتجهيز تجربة طفلك المخصّصة...');
    (async () => {
      try {
        const res = await fetch('/api/checkout/verify-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: checkoutSessionId }),
        });
        const data = (await res.json()) as {
          experience?: PurchasedExperience;
          prepaidCredits?: number;
          profileKey?: string;
          error?: string;
        };
        if (!active) return;
        if (!res.ok || !data.experience) {
          setCheckoutBanner(data.error ?? 'تعذّر التحقق من حالة الدفع.');
          return;
        }
        setCheckoutBanner('تم تأكيد الدفع بنجاح! تجربتك محفوظة الآن برابط خاص يعمل من أي جهاز.');
        if (data.profileKey) setProfileKey(data.profileKey);
        if (typeof data.prepaidCredits === 'number') setPrepaidCredits(data.prepaidCredits);
        setSavedProfile(data.experience.child);
        setExperiences((prev) => [
          data.experience!,
          ...prev.filter((e) => e.id !== data.experience!.id),
        ]);
        setActiveExperience(data.experience);
        try {
          window.history.replaceState(null, '', data.experience.shareUrlPath);
        } catch {
          // Ignore history error
        }
      } catch {
        if (active) setCheckoutBanner('تعذّر الاتصال بالخادم للتحقق من الدفع.');
      }
    })();
    return () => {
      active = false;
    };
  }, [checkoutStatus, checkoutSessionId]);

  useEffect(() => {
    return () => {
      if (previewAudioRef.current) previewAudioRef.current.pause();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const selectedProduct = getProductById(selectedProductId);
  const selectedOffer = getOfferById(selectedOfferId);
  const currency = getCurrencyById(currencyId);
  const singleOffers = PRICING_OFFERS.filter((o) => !o.isSecondaryBundle);
  const bundleOffer = PRICING_OFFERS.find((o) => o.isSecondaryBundle)!;

  const draftChild: ChildProfile = {
    name: childName.trim() || (childGender === 'girl' ? 'ليلى' : 'سامي'),
    age: childAge,
    gender: childGender,
    interest: childInterest.trim() || 'اللعب والاستكشاف',
    avatarUrl,
    character25dUrl,
    avatarLabel,
    hasCustomPhoto,
    hasCharacter25d,
  };

  const goalIsCustom = isGoalCustomized(selectedProductId, learningGoal);
  const liveStoryPages = buildPersonalizedStory(selectedProductId, draftChild, learningGoal);
  const previewPage = liveStoryPages[previewPageNum - 1] ?? liveStoryPages[0];
  const liveTitle = formatProductTitleForChild(selectedProduct, draftChild, learningGoal);
  const previewSceneUrl = getStoryPageSceneUrl(selectedProductId, previewPageNum);
  const activePortraitUrl = draftChild.character25dUrl || draftChild.avatarUrl;

  const scrollToId = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSelectProductCard = (productId: ProductTemplateId, customGoal?: string) => {
    const product = getProductById(productId);
    setSelectedProductId(productId);
    setLearningGoal(customGoal ?? product.defaultGoalAr);
    setFormError(null);
    setPendingPreviewOrder(null);
    if (prepaidCredits > 0) {
      setUsePrepaidCredit(true);
    }
    scrollToId('builder');
  };

  const handlePhotoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError('يرجى اختيار ملف صورة صالح (PNG أو JPG أو WebP).');
      return;
    }
    setFormError(null);
    setTransformError(null);
    setTransformNotice(null);

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const img = new Image();
      img.onload = () => {
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * scale));
        c.height = Math.max(1, Math.round(img.height * scale));
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, c.width, c.height);
          const compactUrl = c.toDataURL('image/jpeg', 0.9);
          setAvatarUrl(compactUrl);
          setCharacter25dUrl(undefined);
          setAvatarLabel('صورة مرجعية مرفوعة (قبل التحويل لـ 2.5D)');
          setHasCustomPhoto(true);
          setHasCharacter25d(false);
          setTransformNotice(
            'تم رفع الصورة المرجعية. اضغط «حوّل الصورة إلى شخصية 2.5D الآن» لإنشاء شخصية مرسومة حقيقية تُدمج في مشاهد القصة.',
          );
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleTransformPhotoTo25D = async () => {
    if (!hasCustomPhoto || !avatarUrl.startsWith('data:image/')) return;
    setTransformError(null);
    setTransformNotice(null);
    setIsTransformingPhoto(true);
    try {
      const res = await fetch('/api/ai/transform-character', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          photoDataUrl: avatarUrl,
          childName: draftChild.name,
          childAge: draftChild.age,
          childGender: draftChild.gender,
        }),
      });
      const data = (await res.json()) as { character25dUrl?: string; error?: string };
      if (!res.ok || !data.character25dUrl) {
        setTransformError(
          data.error ?? 'تعذّر تحويل الصورة إلى شخصية 2.5D حالياً. تحقق من إعدادات Gemini API.',
        );
        return;
      }
      setCharacter25dUrl(data.character25dUrl);
      setHasCharacter25d(true);
      setAutoGenerateChildScenes(true);
      setAvatarLabel(`شخصية ${draftChild.name} (2.5D مرسومة)`);
      setTransformNotice(
        `تم تحويل صورة ${draftChild.name} فعلياً إلى شخصية 2.5D وحفظها على الخادم، وتم تفعيل خيار دمجها تلقائياً داخل مشاهد القصة!`,
      );
    } catch {
      setTransformError('تعذّر الاتصال بالخادم لتحويل الصورة.');
    } finally {
      setIsTransformingPhoto(false);
    }
  };

  const stopPreviewAudio = () => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPreviewSpeaking(false);
  };

  const togglePreviewAudio = async () => {
    if (isPreviewSpeaking) {
      stopPreviewAudio();
      return;
    }
    setPreviewAudioNotice(null);
    const narrationText = `${liveTitle}. ${previewPage.headingAr}. ${previewPage.bodyAr}`;

    if (geminiConfigured) {
      setIsPreviewLoadingAudio(true);
      try {
        const res = await fetch('/api/ai/narrate-preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: narrationText }),
        });
        const data = (await res.json()) as { audioUrl?: string; error?: string };
        if (res.ok && data.audioUrl) {
          const audio = new Audio(data.audioUrl);
          previewAudioRef.current = audio;
          audio.onended = () => setIsPreviewSpeaking(false);
          audio.onerror = () => setIsPreviewSpeaking(false);
          setIsPreviewSpeaking(true);
          await audio.play();
          return;
        }
        setPreviewAudioNotice(data.error ?? 'تم تشغيل صوت المتصفح المؤقت للمعاينة.');
      } catch {
        setPreviewAudioNotice('تم تشغيل صوت المتصفح المؤقت للمعاينة.');
      } finally {
        setIsPreviewLoadingAudio(false);
      }
    }

    // Honest browser fallback ONLY for quick preview when studio TTS isn't available
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(narrationText);
      utterance.lang = 'ar-SA';
      utterance.rate = 0.96;
      const arVoice = window.speechSynthesis
        .getVoices()
        .find((v) => v.lang.toLowerCase().startsWith('ar'));
      if (arVoice) utterance.voice = arVoice;
      utterance.onend = () => setIsPreviewSpeaking(false);
      utterance.onerror = () => setIsPreviewSpeaking(false);
      setIsPreviewSpeaking(true);
      window.speechSynthesis.speak(utterance);
    }
  };

  const openFulfilledExperience = (
    exp: PurchasedExperience,
    nextCredits: number,
  ) => {
    setSavedProfile(exp.child);
    setExperiences((prev) => [exp, ...prev.filter((item) => item.id !== exp.id)]);
    setPrepaidCredits(nextCredits);
    setUsePrepaidCredit(nextCredits > 0);
    setPendingPreviewOrder(null);
    setActiveAccessToken(exp.accessToken || undefined);
    setActiveExperience(exp);
    if (exp.shareUrlPath) {
      try {
        window.history.replaceState(null, '', exp.shareUrlPath);
      } catch {
        // Ignore history API issues
      }
    }
  };

  const handleCompletePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateExperienceOrder({
      childName,
      childAge,
      learningGoal,
    });
    if (!validation.valid) {
      setFormError(validation.errorAr ?? 'يرجى مراجعة بيانات الطفل والهدف التربوي.');
      return;
    }

    setFormError(null);
    setPendingPreviewOrder(null);
    setIsSubmittingOrder(true);

    try {
      const consumingCredit = usePrepaidCredit && prepaidCredits > 0;
      const res = await fetch('/api/checkout/create-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Profile-Key': profileKey,
        },
        body: JSON.stringify({
          productId: selectedProductId,
          offerId: consumingCredit ? 'story_plus_game' : selectedOfferId,
          currency: currencyId,
          child: draftChild,
          learningGoal: learningGoal.trim(),
          autoGenerateChildScenes,
          usePrepaidCredit: consumingCredit,
        }),
      });
      const data = (await res.json()) as {
        mode?: 'stripe' | 'fulfilled' | 'stripe_unconfigured';
        checkoutUrl?: string;
        orderId?: string;
        amountFormatted?: string;
        messageAr?: string;
        experience?: PurchasedExperience;
        prepaidCredits?: number;
        error?: string;
      };

      if (!res.ok) {
        setFormError(data.error ?? 'تعذّر بدء الطلب حالياً.');
        return;
      }

      if (data.mode === 'stripe' && data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }

      if (data.mode === 'fulfilled' && data.experience) {
        openFulfilledExperience(
          data.experience,
          data.prepaidCredits ?? prepaidCredits,
        );
        return;
      }

      if (data.mode === 'stripe_unconfigured' && data.orderId) {
        setPendingPreviewOrder({
          orderId: data.orderId,
          amountFormatted: data.amountFormatted ?? '',
          messageAr:
            data.messageAr ??
            'بوابة Stripe غير مفعّلة بعد في هذه البيئة؛ يمكنك تأكيد طلب تجريبي في وضع المعاينة.',
        });
      }
    } catch {
      setFormError('تعذّر الاتصال بالخادم لإتمام الطلب.');
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const handleConfirmPreviewOrder = async () => {
    if (!pendingPreviewOrder) return;
    setIsSubmittingOrder(true);
    setFormError(null);
    try {
      const res = await fetch('/api/checkout/demo-fulfill', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Profile-Key': profileKey,
        },
        body: JSON.stringify({ orderId: pendingPreviewOrder.orderId }),
      });
      const data = (await res.json()) as {
        experience?: PurchasedExperience;
        prepaidCredits?: number;
        error?: string;
      };
      if (!res.ok || !data.experience) {
        setFormError(data.error ?? 'تعذّر إتمام الطلب التجريبي.');
        return;
      }
      openFulfilledExperience(
        data.experience,
        data.prepaidCredits ?? prepaidCredits,
      );
    } catch {
      setFormError('تعذّر الاتصال بالخادم.');
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const handleExperienceUpdated = (updated: PurchasedExperience) => {
    setActiveExperience((curr) => (curr?.id === updated.id ? { ...curr, ...updated } : curr));
    setExperiences((prev) =>
      prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)),
    );
  };

  const handleUnlockGameUpgrade = async (exp: PurchasedExperience) => {
    const res = await fetch(`/api/experiences/${encodeURIComponent(exp.id)}/upgrade-game`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Profile-Key': profileKey,
      },
      body: JSON.stringify({ token: activeAccessToken || exp.accessToken, currency: currencyId }),
    });
    const data = (await res.json()) as {
      mode?: string;
      checkoutUrl?: string;
      experience?: PurchasedExperience;
    };
    if (data.mode === 'stripe' && data.checkoutUrl) {
      window.location.href = data.checkoutUrl;
      return;
    }
    if (data.experience) {
      handleExperienceUpdated(data.experience);
    }
  };

  const handleCopyListLink = async (exp: PurchasedExperience) => {
    let pathToCopy = exp.shareUrlPath;
    if (!pathToCopy) {
      try {
        const res = await fetch(`/api/experiences/${encodeURIComponent(exp.id)}/share-link`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Profile-Key': profileKey,
          },
          body: JSON.stringify({ token: activeAccessToken }),
        });
        if (res.ok) {
          const data = (await res.json()) as { shareUrlPath?: string };
          pathToCopy = data.shareUrlPath ?? '';
        }
      } catch {
        // Ignore network failure
      }
    }
    if (!pathToCopy) return;
    const fullUrl =
      typeof window !== 'undefined' ? `${window.location.origin}${pathToCopy}` : pathToCopy;
    try {
      await navigator.clipboard.writeText(fullUrl);
    } catch {
      // Clipboard fallback
    }
    setCopiedExpId(exp.id);
    window.setTimeout(() => setCopiedExpId(null), 2000);
  };

  const primaryOfferPrice = getOfferPriceForCurrency('story_plus_game', currencyId);
  const storyOnlyPrice = getOfferPriceForCurrency('story_only', currencyId);
  const bundlePrice = getOfferPriceForCurrency('bundle_three', currencyId);
  const activeOfferPrice = getOfferPriceForCurrency(selectedOfferId, currencyId);

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#141B29]">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FAF9F6]/92 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          <a
            href="#top"
            className="font-display text-lg font-extrabold tracking-tight text-slate-950 whitespace-nowrap shrink-0 rounded"
          >
            حكاية ولعبة
          </a>

          <nav
            aria-label="التنقل الرئيسي"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#catalog"
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-8 decoration-[#0F766E]"
            >
              التجارب
            </a>
            <a
              href="#builder"
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-8 decoration-[#0F766E]"
            >
              خصّص الآن
            </a>
            <a
              href="#pricing"
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-8 decoration-[#0F766E]"
            >
              الأسعار
            </a>
            <a
              href="#my-experiences"
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-8 decoration-[#0F766E]"
            >
              تجارب طفلي
            </a>
            <button
              type="button"
              data-testid="switch-to-studio-btn"
              onClick={onOpenStudioPage}
              className="text-slate-500 hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-8 decoration-stone-400 cursor-pointer"
            >
              استوديو الشخصيات
            </button>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <label htmlFor="currency-switcher-top" className="sr-only">
              اختر العملة والسوق
            </label>
            <div className="hidden sm:inline-flex items-center gap-1 bg-white border border-stone-200 rounded-lg px-2 py-1.5 text-xs">
              <Globe className="w-3.5 h-3.5 text-stone-500" aria-hidden="true" />
              <select
                id="currency-switcher-top"
                data-testid="currency-switcher"
                value={currencyId}
                onChange={(e) => setCurrencyId(e.target.value as MarketCurrencyId)}
                className="bg-transparent font-semibold text-slate-800 focus:outline-none cursor-pointer"
              >
                {MARKET_CURRENCIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.labelAr}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => scrollToId('builder')}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] active:scale-[0.98] rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              صمّم تجربة طفلك
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Banners for shared links or Stripe checkout return */}
        {(checkoutBanner || sharedLinkError) && (
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-4">
            {checkoutBanner && (
              <div
                role="status"
                className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-950 font-medium"
              >
                {checkoutBanner}
              </div>
            )}
            {sharedLinkError && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-950 font-medium"
              >
                {sharedLinkError}
              </div>
            )}
          </div>
        )}

        {/* SECTION 1: Storefront Hero */}
        <section className="pt-8 pb-12 sm:pt-12 sm:pb-16 border-b border-stone-200/80">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
                <div className="space-y-3">
                  <p className="text-xs sm:text-sm font-semibold text-[#0F766E]">
                    حكاية ولعبة لطفلك · A Little Story. A Fun Game. One Big Lesson.
                  </p>
                  <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-slate-950 tracking-tight leading-[1.18] text-balance">
                    كل فكرة تستحق مغامرة خاصة بطفلك.
                  </h1>
                  <p className="text-base sm:text-[17px] text-slate-600 leading-[1.75] max-w-xl">
                    اختر موضوعاً جاهزاً أو اكتب الهدف التربوي الذي تريده، وسنصنع لطفلك قصة من ٤ مشاهد
                    مختلفة بالصوت العربي ولعبة تفاعلية مرتبطة بالموضوع — شراء مرة واحدة بلا اشتراك.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    data-testid="hero-start-builder"
                    onClick={() => scrollToId('builder')}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm sm:text-base font-display font-bold text-white bg-[#0F766E] hover:bg-[#115E59] active:scale-[0.99] rounded-xl transition-all whitespace-nowrap cursor-pointer"
                  >
                    <span>صمّم قصة + لعبة لطفلك</span>
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => scrollToId('catalog')}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm sm:text-base font-semibold text-slate-800 bg-white hover:bg-stone-100 border border-stone-200 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>استعرض التجارب الجاهزة</span>
                  </button>
                </div>

                <p className="text-xs sm:text-sm text-stone-500">
                  معاينة مجانية قبل الدفع · العرض الأساسي (قصة + لعبة){' '}
                  <span dir="ltr" className="inline-block font-semibold text-slate-900 tabular-nums">
                    {primaryOfferPrice.formattedAr}
                  </span>{' '}
                  · رابط محفوظ يعمل من أي هاتف أو متصفح
                </p>
              </div>

              <div className="lg:col-span-6">
                <div className="relative h-full min-h-[280px] sm:min-h-[360px] rounded-2xl overflow-hidden border border-stone-200/90 bg-white">
                  <img
                    src={STORE_HERO_IMAGE_URL}
                    alt="كتاب قصصي مصوّر مفتوح بجانب جهاز لوحي يعرض لعبة تفاعلية مخصصة للطفل"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            {/* 4-Part Experience Strip — Accurate & Honest Promise */}
            <div className="pt-8 border-t border-stone-200/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#0F766E] tabular-nums">٠١. شخصية الطفل</p>
                <p className="font-display text-base font-bold text-slate-950">
                  شخصية جاهزة أو تحويل صورته لـ 2.5D
                </p>
                <p className="text-sm text-slate-600 leading-relaxed">
                  اختر شخصية جاهزة أو ارفع صورة طفلك لتحويلها لشخصية 2.5D ودمجها داخل مشاهد القصة
                  وحفظها لطلباتك القادمة.
                </p>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#0F766E] tabular-nums">٠٢. القصة والمشاهد</p>
                <p className="font-display text-base font-bold text-slate-950">
                  ٤ مشاهد مختلفة وصوت عربي محفوظ
                </p>
                <p className="text-sm text-slate-600 leading-relaxed">
                  لكل صفحة مشهد بصري مستقل وتسجيل صوتي عربي محفوظ يعمل بجودة ثابتة على كل الأجهزة،
                  ونص مخصّص للهدف الذي تكتبه.
                </p>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#0F766E] tabular-nums">٠٣. اللعبة التعليمية</p>
                <p className="font-display text-base font-bold text-slate-950">
                  مواقف تطبيقية لفتح الحوار
                </p>
                <p className="text-sm text-slate-600 leading-relaxed">
                  نشاط تفاعلي قصير مبني حول نفس الموضوع يساعد طفلك على تجربة الخيارات العملية
                  ومناقشتها معك.
                </p>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#0F766E] tabular-nums">
                  ٠٤. رابط محفوظ وملخص ولي الأمر
                </p>
                <p className="font-display text-base font-bold text-slate-950">
                  تعمل على أي جهاز بدون اشتراك
                </p>
                <p className="text-sm text-slate-600 leading-relaxed">
                  تُحفظ التجربة في قاعدة البيانات برابط خاص آمن يعمل من أي هاتف، مع دليل مستقل لولي
                  الأمر منفصل عن شاشة الطفل.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: 4 Flagship Products + Custom Topic Card */}
        <section id="catalog" className="scroll-mt-20 py-14 sm:py-20 border-b border-stone-200/80">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <p className="text-xs font-semibold text-stone-500">
                  ٤ تجارب مراجعة تربوياً + خيار إنشاء موضوع جديد بالكامل
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950 tracking-tight">
                  اختر المغامرة التي يحتاجها طفلك اليوم
                </h2>
              </div>
              <p className="text-sm text-slate-600 max-w-md">
                يمكنك اختيار إحدى التجارب الأربعة الجاهزة أو كتابة هدف تربوي جديد تماماً مثل «عدم
                الإسراف في الطعام» لبناء قصة ولعبة مخصّصة له.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
              {FLAGSHIP_STORE_PRODUCTS.map((product) => {
                const isSelected = selectedProductId === product.id;
                return (
                  <article
                    key={product.id}
                    data-testid={`product-card-${product.id}`}
                    className={`flex flex-col bg-white rounded-2xl overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 ${
                      isSelected ? 'border-2 border-[#0F766E]' : 'border border-stone-200/90'
                    }`}
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-stone-100 border-b border-stone-100">
                      <img
                        src={PRODUCT_COVER_IMAGES[product.id]}
                        alt={product.defaultTitleAr}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="p-6 flex flex-col flex-1 justify-between gap-5">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2 text-xs text-stone-500">
                          <span>
                            {product.codeAr} · {product.categoryAr} · {product.durationAr}
                          </span>
                          <span
                            dir="ltr"
                            className="inline-block font-semibold text-slate-900 tabular-nums"
                          >
                            {primaryOfferPrice.formattedAr}
                          </span>
                        </div>

                        <h3 className="font-display text-xl font-extrabold text-slate-950">
                          {product.defaultTitleAr}
                        </h3>

                        <p className="text-sm text-slate-700 leading-relaxed">
                          <strong className="text-slate-900">طلب ولي الأمر:</strong>{' '}
                          {product.parentRequestAr}
                        </p>

                        <div className="space-y-1.5 text-sm text-slate-600 leading-relaxed pt-2 border-t border-stone-100">
                          <p>
                            <strong className="text-slate-800">القصة:</strong>{' '}
                            {product.storySummaryAr}
                          </p>
                          <p>
                            <strong className="text-slate-800">اللعبة:</strong>{' '}
                            {product.gameSummaryAr}
                          </p>
                          <p>
                            <strong className="text-slate-800">النتيجة:</strong>{' '}
                            {product.outcomeAr}
                          </p>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-stone-100 flex items-center justify-between gap-3">
                        <span className="text-xs text-stone-500">
                          قصة (٤ مشاهد) + لعبة · شراء مرة واحدة
                        </span>
                        <button
                          type="button"
                          onClick={() => handleSelectProductCard(product.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-display font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <span>خصّصها لطفلك</span>
                          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Dedicated Custom Topic Callout */}
            <div className="p-6 bg-white border border-stone-200/90 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-[#0F766E]/10 text-[#0F766E] flex items-center justify-center shrink-0">
                  <PenTool className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#0F766E]">
                    موضوع جديد بالكامل ضمن إطار محتوى تربوي مضبوط
                  </p>
                  <h3 className="font-display text-lg font-extrabold text-slate-950">
                    لديك موقف مختلف في البيت؟ (مثل: عدم الإسراف في الطعام، ترتيب الألعاب، أو احترام
                    وقت النوم)
                  </h3>
                  <p className="text-sm text-slate-600">
                    اكتب هدفك التربوي بنفسك، وسنؤلف قصة جديدة من ٤ صفحات ومواقف لعبة مخصّصة بالكامل
                    لذلك الهدف — وليست نسخة مكررة من قالب آخر.
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="select-custom-topic-btn"
                onClick={() =>
                  handleSelectProductCard(
                    'custom-topic',
                    'أريد تعليم طفلي عدم الإسراف في الطعام وأخذ الكمية التي يأكلها فقط',
                  )
                }
                className="px-5 py-3 text-sm font-display font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
              >
                اكتب موضوعاً جديداً لطفلك ←
              </button>
            </div>
          </div>
        </section>

        {/* SECTION 3: Interactive Builder + Real Scene Preview + Checkout */}
        <section
          id="builder"
          className="scroll-mt-20 py-14 sm:py-20 bg-white border-b border-stone-200/80"
        >
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <p className="text-xs font-semibold text-[#0F766E]">
                  التخصيص والمعاينة الحقيقية قبل الدفع
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950 tracking-tight">
                  اصنع تجربة طفلك في ٣ خطوات واضحة
                </h2>
              </div>

              {/* Mobile & Builder Currency Picker */}
              <div className="inline-flex items-center gap-2 text-xs bg-[#FAF9F6] border border-stone-200 rounded-xl px-3 py-2 self-start sm:self-auto">
                <Globe className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                <span className="text-stone-600">العملة:</span>
                <select
                  aria-label="اختيار عملة السوق"
                  value={currencyId}
                  onChange={(e) => setCurrencyId(e.target.value as MarketCurrencyId)}
                  className="bg-transparent font-bold text-slate-900 focus:outline-none cursor-pointer"
                >
                  {MARKET_CURRENCIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.labelAr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Saved Child Profile Notice from Server DB */}
            {savedProfile && (
              <div
                data-testid="saved-profile-banner"
                className="p-4 bg-[#FAF9F6] border border-stone-200 rounded-xl flex flex-wrap items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={savedProfile.character25dUrl || savedProfile.avatarUrl}
                    alt={savedProfile.name}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full object-contain bg-white border border-stone-200"
                  />
                  <div>
                    <p className="text-xs font-semibold text-[#0F766E] flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4" aria-hidden="true" />
                      <span>شخصية طفلك محفوظة في قاعدة البيانات (بدون اشتراك)</span>
                    </p>
                    <p className="text-sm font-bold text-slate-900">
                      {savedProfile.name} · {savedProfile.age} سنوات · {savedProfile.interest}
                    </p>
                  </div>
                </div>
                {prepaidCredits > 0 && (
                  <p className="text-xs sm:text-sm font-bold text-[#0F766E] tabular-nums">
                    لديك رصيد مدفوع مسبقاً: {prepaidCredits} تجربة جاهزة
                  </p>
                )}
              </div>
            )}

            <form
              onSubmit={handleCompletePurchase}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
            >
              {/* Form Column (Steps 1, 2, 3) */}
              <div className="lg:col-span-7 space-y-8">
                {/* Step 1: Topic & Custom Goal */}
                <div className="space-y-4">
                  <h3 className="font-display text-lg font-bold text-slate-950">
                    ١. اختر الموضوع أو اكتب هدفاً تربوياً جديداً
                  </h3>

                  <div
                    role="group"
                    aria-label="اختيار موضوع التجربة"
                    className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                  >
                    {FLAGSHIP_STORE_PRODUCTS.map((prod) => {
                      const active = selectedProductId === prod.id;
                      return (
                        <button
                          key={prod.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setSelectedProductId(prod.id);
                            setLearningGoal(prod.defaultGoalAr);
                            setPendingPreviewOrder(null);
                          }}
                          className={`text-right p-3.5 rounded-xl border transition-all cursor-pointer ${
                            active
                              ? 'bg-[#0F766E]/8 border-[#0F766E] text-slate-950'
                              : 'bg-[#FAF9F6] border-stone-200 hover:border-stone-400 text-slate-800'
                          }`}
                        >
                          <p className="text-xs text-stone-500">
                            {prod.codeAr} · {prod.categoryAr}
                          </p>
                          <p className="font-display text-sm font-bold mt-0.5">
                            {prod.defaultTitleAr}
                          </p>
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      aria-pressed={selectedProductId === 'custom-topic'}
                      onClick={() => {
                        setSelectedProductId('custom-topic');
                        setLearningGoal(
                          'أريد تعليم طفلي عدم الإسراف في الطعام وأخذ الكمية التي يأكلها فقط',
                        );
                        setPendingPreviewOrder(null);
                      }}
                      className={`sm:col-span-2 text-right p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                        selectedProductId === 'custom-topic'
                          ? 'bg-[#0F766E]/8 border-[#0F766E] text-slate-950'
                          : 'bg-[#FAF9F6] border-dashed border-stone-300 hover:border-stone-500 text-slate-800'
                      }`}
                    >
                      <div>
                        <p className="text-xs text-[#0F766E] font-semibold">
                          تخصيص كامل للقصّة واللعبة
                        </p>
                        <p className="font-display text-sm font-bold mt-0.5">
                          موضوع جديد من اختيارك (اكتب أي هدف تربوي أدناه)
                        </p>
                      </div>
                      <PenTool className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="learning-goal-input"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      الهدف التربوي المطلوب (إذا عدّلته، يُعاد بناء أحداث القصة ومواقف اللعبة
                      بالكامل حوله)
                    </label>
                    <input
                      id="learning-goal-input"
                      data-testid="learning-goal-input"
                      type="text"
                      value={learningGoal}
                      onChange={(e) => {
                        setLearningGoal(e.target.value);
                        setPendingPreviewOrder(null);
                      }}
                      maxLength={200}
                      placeholder="مثال: أريد تعليم طفلي عدم الإسراف في الطعام..."
                      className="w-full px-4 py-3 text-sm bg-[#FAF9F6] border border-stone-200 rounded-xl focus:outline-none focus:border-[#0F766E] focus:bg-white transition-colors"
                    />
                    {goalIsCustom && (
                      <p className="text-xs text-[#0F766E] font-medium">
                        تم تفعيل وضع التخصيص الكامل: ستُبنى القصة والمواقف التفاعلية خصيصاً لهدف «
                        {learningGoal.trim()}».
                      </p>
                    )}
                  </div>
                </div>

                {/* Step 2: Child Profile & Genuine Photo-to-2.5D Transformation */}
                <div className="space-y-4 pt-6 border-t border-stone-200/80">
                  <h3 className="font-display text-lg font-bold text-slate-950">
                    ٢. بيانات طفلك وشخصيته (مع خيار تحويل صورته إلى 2.5D)
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-1 space-y-1.5">
                      <label
                        htmlFor="child-name-input"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        اسم الطفل
                      </label>
                      <input
                        id="child-name-input"
                        data-testid="child-name-input"
                        type="text"
                        value={childName}
                        onChange={(e) => setChildName(e.target.value)}
                        maxLength={30}
                        placeholder="مثال: سامي أو ليلى"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-stone-200 rounded-xl focus:outline-none focus:border-[#0F766E] focus:bg-white"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="child-age-select"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        العمر
                      </label>
                      <select
                        id="child-age-select"
                        value={childAge}
                        onChange={(e) => setChildAge(Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-stone-200 rounded-xl focus:outline-none focus:border-[#0F766E] focus:bg-white"
                      >
                        {[4, 5, 6, 7, 8, 9, 10, 11, 12].map((age) => (
                          <option key={age} value={age}>
                            {age} سنوات
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-xs font-semibold text-slate-700">النوع</span>
                      <div
                        role="group"
                        aria-label="نوع الطفل"
                        className="grid grid-cols-2 p-1 bg-stone-100 rounded-xl"
                      >
                        <button
                          type="button"
                          aria-pressed={childGender === 'boy'}
                          onClick={() => setChildGender('boy')}
                          className={`py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                            childGender === 'boy'
                              ? 'bg-white text-slate-950 shadow-xs'
                              : 'text-slate-600'
                          }`}
                        >
                          ولد
                        </button>
                        <button
                          type="button"
                          aria-pressed={childGender === 'girl'}
                          onClick={() => setChildGender('girl')}
                          className={`py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                            childGender === 'girl'
                              ? 'bg-white text-slate-950 shadow-xs'
                              : 'text-slate-600'
                          }`}
                        >
                          بنت
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="child-interest-input"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      اهتمامات طفلك (تُدمج داخل أحداث القصة)
                    </label>
                    <input
                      id="child-interest-input"
                      type="text"
                      value={childInterest}
                      onChange={(e) => setChildInterest(e.target.value)}
                      maxLength={80}
                      placeholder="مثال: كرة القدم، الديناصورات، الرسم، القطط..."
                      className="w-full px-4 py-2.5 text-sm bg-[#FAF9F6] border border-stone-200 rounded-xl focus:outline-none focus:border-[#0F766E] focus:bg-white"
                    />
                  </div>

                  {/* Avatar & Real 2.5D Photo Transformation */}
                  <div className="space-y-3 pt-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-700">
                        شخصية الطفل في القصة
                      </span>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F766E] bg-[#0F766E]/8 hover:bg-[#0F766E]/15 rounded-lg transition-colors cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>ارفع صورة طفلك (اختياري)</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      {PRESET_AVATARS.map((preset) => {
                        const active = !hasCustomPhoto && avatarUrl === preset.url;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              setAvatarUrl(preset.url);
                              setCharacter25dUrl(preset.is25d ? preset.url : undefined);
                              setAvatarLabel(preset.labelAr);
                              setHasCustomPhoto(false);
                              setHasCharacter25d(preset.is25d);
                              setChildGender(preset.gender);
                              setTransformNotice(null);
                              setTransformError(null);
                            }}
                            className={`p-2.5 rounded-xl border flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                              active
                                ? 'bg-[#0F766E]/8 border-[#0F766E]'
                                : 'bg-[#FAF9F6] border-stone-200 hover:border-stone-400'
                            }`}
                          >
                            <img
                              src={preset.url}
                              alt={preset.labelAr}
                              referrerPolicy="no-referrer"
                              className="w-14 h-14 object-contain rounded-lg bg-white p-0.5"
                            />
                            <span className="text-xs font-semibold text-slate-800 text-center">
                              {preset.labelAr}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Explicit Photo-to-2.5D Transformation Bar when parent uploads a real photo */}
                    {hasCustomPhoto && (
                      <div className="p-4 rounded-xl bg-[#FAF9F6] border border-stone-200 space-y-3">
                        <div className="flex items-center justify-between gap-3 flex-wrap">
                          <div className="flex items-center gap-3">
                            <img
                              src={activePortraitUrl}
                              alt="معاينة شخصية طفلك"
                              className="w-14 h-14 rounded-xl object-contain bg-white border border-stone-200 p-0.5"
                            />
                            <div className="space-y-0.5">
                              <p className="text-xs font-bold text-slate-900">{avatarLabel}</p>
                              <p className="text-[11px] text-stone-600">
                                {hasCharacter25d
                                  ? 'شخصية 2.5D جاهزة للدمج داخل مشاهد القصة!'
                                  : 'الصورة حالياً مرجعية فقط؛ حوّلها لـ 2.5D لدمجها داخل المشاهد.'}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={isTransformingPhoto || !geminiConfigured}
                            onClick={handleTransformPhotoTo25D}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-display font-bold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                          >
                            {isTransformingPhoto ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                <span>جارٍ التحويل لـ 2.5D...</span>
                              </>
                            ) : (
                              <>
                                <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>حوّل الصورة إلى شخصية 2.5D الآن</span>
                              </>
                            )}
                          </button>
                        </div>

                        {transformNotice && (
                          <p className="text-xs text-[#0F766E] font-medium">{transformNotice}</p>
                        )}
                        {transformError && (
                          <p role="alert" className="text-xs text-red-700 font-medium">
                            {transformError}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Explicit opt-in for automatic child-in-scene AI rendering */}
                    <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-stone-50 border border-stone-200/80 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoGenerateChildScenes}
                        onChange={(e) => setAutoGenerateChildScenes(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-[#0F766E]"
                      />
                      <span className="text-xs text-slate-700 leading-relaxed">
                        <strong className="text-slate-950">
                          توليد مشاهد القصة بدمج شخصية {draftChild.name} تلقائياً عند الفتح (اختياري)
                        </strong>{' '}
                        — بدون تفعيل هذا الخيار ستظهر رسوم القصة المخصّصة لكل صفحة فوراً، مع إمكانية دمج الشخصية لاحقاً بضغطة زر.
                      </span>
                    </label>
                  </div>
                </div>

                {/* Step 3: Select One-Time Offer — Story+Game FIRST, 3-Pack Optional Below */}
                <div className="space-y-3 pt-6 border-t border-stone-200/80">
                  <h3 className="font-display text-lg font-bold text-slate-950">
                    ٣. اختر الباقة (شراء مرة واحدة بدون اشتراك)
                  </h3>

                  {prepaidCredits > 0 && (
                    <label className="flex items-center justify-between gap-3 p-4 rounded-xl border-2 border-[#0F766E] bg-[#0F766E]/6 cursor-pointer">
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={usePrepaidCredit}
                          onChange={(e) => setUsePrepaidCredit(e.target.checked)}
                          className="w-4 h-4 accent-[#0F766E]"
                        />
                        <div>
                          <p className="font-display text-sm font-bold text-slate-950">
                            استخدم ١ رصيد من باقة الـ ٣ تجارب المدفوعة مسبقاً
                          </p>
                          <p className="text-xs text-slate-600">
                            الرصيد المتبقي لديك: {prepaidCredits} تجربة (قصة + لعبة كاملة)
                          </p>
                        </div>
                      </div>
                      <span
                        dir="ltr"
                        className="inline-block font-display text-sm font-extrabold text-[#0F766E] tabular-nums"
                      >
                        0
                      </span>
                    </label>
                  )}

                  {(!usePrepaidCredit || prepaidCredits === 0) && (
                    <div className="space-y-3">
                      {/* Primary Single-Experience Choices (Story + Game FIRST) */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {singleOffers.map((offer) => {
                          const active = selectedOfferId === offer.id;
                          const price = getOfferPriceForCurrency(offer.id, currencyId);
                          return (
                            <button
                              key={offer.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => {
                                setSelectedOfferId(offer.id);
                                setPendingPreviewOrder(null);
                              }}
                              className={`text-right p-4 rounded-xl border transition-all flex flex-col justify-between gap-2 cursor-pointer ${
                                active
                                  ? 'bg-[#0F766E]/8 border-2 border-[#0F766E]'
                                  : 'bg-[#FAF9F6] border-stone-200 hover:border-stone-400'
                              }`}
                            >
                              <div className="space-y-1">
                                <p className="text-[11px] font-semibold text-[#0F766E]">
                                  {offer.paymentTypeAr}
                                </p>
                                <p className="font-display text-base font-bold text-slate-950">
                                  {offer.titleAr}
                                </p>
                                <p className="text-xs text-slate-600 leading-relaxed">
                                  {offer.summaryAr}
                                </p>
                              </div>
                              <p
                                dir="ltr"
                                className="inline-block self-end font-display text-xl font-extrabold text-slate-950 tabular-nums pt-1"
                              >
                                {price.formattedAr}
                              </p>
                            </button>
                          );
                        })}
                      </div>

                      {/* Optional Secondary 3-Pack Savings Strip */}
                      <button
                        type="button"
                        aria-pressed={selectedOfferId === 'bundle_three'}
                        onClick={() => {
                          setSelectedOfferId('bundle_three');
                          setPendingPreviewOrder(null);
                        }}
                        className={`w-full text-right p-3.5 rounded-xl border transition-all flex flex-wrap items-center justify-between gap-3 cursor-pointer ${
                          selectedOfferId === 'bundle_three'
                            ? 'bg-[#0F766E]/8 border-2 border-[#0F766E]'
                            : 'bg-[#FAF9F6] border-dashed border-stone-300 hover:border-stone-500'
                        }`}
                      >
                        <div className="space-y-0.5">
                          <p className="text-[11px] font-semibold text-stone-600">
                            خيار التوفير للطلبات المتكررة · وفّر نحو ٣٠٪ بدون اشتراك
                          </p>
                          <p className="font-display text-sm font-bold text-slate-950">
                            {bundleOffer.titleAr} (ابدأ بهذه التجربة + رصيد تجربتين لوقت لاحق)
                          </p>
                        </div>
                        <span
                          dir="ltr"
                          className="inline-block font-display text-lg font-extrabold text-slate-950 tabular-nums"
                        >
                          {bundlePrice.formattedAr}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Sticky Contiguous Real Scene Preview & Checkout Module */}
              <div className="lg:col-span-5 lg:sticky lg:top-24 bg-[#FAF9F6] border border-stone-200 rounded-2xl overflow-hidden">
                {/* Live Interactive Scene Preview (Flip Page 1 & Page 2!) */}
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-stone-200">
                  <img
                    src={previewSceneUrl}
                    alt={`${liveTitle} — مشهد الصفحة ${previewPageNum}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />

                  {/* Scene Switcher inside Preview */}
                  <div className="absolute top-3 left-3 flex items-center gap-1 bg-slate-950/65 backdrop-blur-xs p-1 rounded-lg text-[11px] text-white">
                    <button
                      type="button"
                      onClick={() => setPreviewPageNum(1)}
                      className={`px-2 py-1 rounded cursor-pointer ${
                        previewPageNum === 1 ? 'bg-white text-slate-950 font-bold' : 'opacity-80'
                      }`}
                    >
                      مشهد ١
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewPageNum(2)}
                      className={`px-2 py-1 rounded cursor-pointer ${
                        previewPageNum === 2 ? 'bg-white text-slate-950 font-bold' : 'opacity-80'
                      }`}
                    >
                      مشهد ٢
                    </button>
                  </div>

                  <div className="absolute bottom-4 right-4 left-4 flex items-end justify-between gap-3">
                    <div className="text-white space-y-1">
                      <p className="text-xs opacity-90">
                        معاينة حية · مشهد {previewPageNum} من ٤
                      </p>
                      <h4 className="font-display text-lg font-extrabold leading-snug">
                        {liveTitle}
                      </h4>
                    </div>
                    <div className="w-16 h-16 rounded-xl bg-white p-1 shadow-md shrink-0 overflow-hidden">
                      <img
                        src={activePortraitUrl}
                        alt={draftChild.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  </div>
                </div>

                {/* Live Excerpt + Studio Audio Preview + Real Checkout */}
                <div className="p-6 space-y-5">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-stone-500">
                        نص الصفحة {previewPageNum} لـ«{draftChild.name}»
                      </p>
                      <button
                        type="button"
                        disabled={isPreviewLoadingAudio}
                        onClick={togglePreviewAudio}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline disabled:opacity-50 cursor-pointer"
                      >
                        {isPreviewLoadingAudio ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            <span>جارٍ تجهيز الصوت...</span>
                          </>
                        ) : isPreviewSpeaking ? (
                          <>
                            <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>إيقاف الصوت</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>استمع للمعاينة الصوتية</span>
                          </>
                        )}
                      </button>
                    </div>
                    <p
                      data-testid="live-preview-text"
                      className="text-sm text-slate-700 leading-relaxed bg-white p-4 rounded-xl border border-stone-200/80"
                    >
                      {previewPage.bodyAr}
                    </p>
                    {previewAudioNotice && (
                      <p className="text-[11px] text-stone-500">{previewAudioNotice}</p>
                    )}
                    <p className="text-[11px] text-stone-500 flex items-start gap-1.5">
                      <Info className="w-3.5 h-3.5 text-[#0F766E] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        في التجربة الكاملة تعرض كل صفحة مشهداً مختلفاً، ويمكنك دمج شخصية{' '}
                        {draftChild.name} داخل كل مشهد وحفظ التسجيل الصوتي العربي على الخادم.
                      </span>
                    </p>
                  </div>

                  {/* Contiguous Order Summary */}
                  <div className="pt-4 border-t border-stone-200/80 space-y-2.5 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">الباقة المختارة</span>
                      <span className="font-semibold text-slate-900">
                        {usePrepaidCredit && prepaidCredits > 0
                          ? 'قصة + لعبة (من الرصيد)'
                          : selectedOffer.titleAr}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">بوابة الدفع</span>
                      <span className="text-slate-800 flex items-center gap-1 text-xs font-medium">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                        <span>
                          {stripeConfigured
                            ? 'Stripe Checkout (دفع آمن لمرة واحدة)'
                            : 'Stripe Checkout (وضع المعاينة)'}
                        </span>
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-stone-200/70">
                      <span className="font-display font-bold text-slate-950">
                        الإجمالي ({currency.regionAr})
                      </span>
                      <span
                        dir="ltr"
                        className="inline-block font-display text-xl font-extrabold text-slate-950 tabular-nums"
                      >
                        {usePrepaidCredit && prepaidCredits > 0
                          ? '0'
                          : activeOfferPrice.formattedAr}
                      </span>
                    </div>
                  </div>

                  {formError && (
                    <p
                      role="alert"
                      className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
                    >
                      {formError}
                    </p>
                  )}

                  {/* Honest Preview-Mode Confirmation Panel when STRIPE_SECRET_KEY is not yet configured */}
                  {pendingPreviewOrder ? (
                    <div
                      data-testid="stripe-preview-panel"
                      className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3"
                    >
                      <p className="text-xs text-amber-950 leading-relaxed font-medium">
                        {pendingPreviewOrder.messageAr}
                      </p>
                      <button
                        type="button"
                        data-testid="confirm-preview-order-btn"
                        disabled={isSubmittingOrder}
                        onClick={handleConfirmPreviewOrder}
                        className="w-full py-3 px-4 text-sm font-display font-bold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2"
                      >
                        {isSubmittingOrder ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            <span>جارٍ بناء القصة وحفظها في قاعدة البيانات...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4" aria-hidden="true" />
                            <span>تأكيد طلب تجريبي (وضع المعاينة) وفتح التجربة</span>
                          </>
                        )}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="submit"
                      data-testid="complete-purchase-btn"
                      disabled={isSubmittingOrder}
                      className="w-full py-3.5 px-5 text-sm sm:text-base font-display font-bold text-white bg-[#0F766E] hover:bg-[#115E59] active:scale-[0.99] disabled:opacity-60 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2"
                    >
                      {isSubmittingOrder ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          <span>جارٍ تجهيز الطلب...</span>
                        </>
                      ) : usePrepaidCredit && prepaidCredits > 0 ? (
                        <>
                          <Sparkles className="w-4 h-4" aria-hidden="true" />
                          <span>افتح تجربة {draftChild.name} باستخدام الرصيد</span>
                        </>
                      ) : (
                        <>
                          <CreditCard className="w-4 h-4" aria-hidden="true" />
                          <span>
                            {stripeConfigured
                              ? `ادفع عبر Stripe وافتح تجربة ${draftChild.name}`
                              : `متابعة الطلب لتجربة ${draftChild.name}`}
                          </span>
                        </>
                      )}
                    </button>
                  )}

                  <p className="text-[11px] text-stone-500 text-center">
                    تُحفظ التجربة في قاعدة البيانات برابط خاص آمن يعمل من أي هاتف أو متصفح.
                  </p>
                </div>
              </div>
            </form>
          </div>
        </section>

        {/* SECTION 4: Pricing Hierarchy (Story+Game FIRST, Story Only second, 3-Pack Optional Below) */}
        <section id="pricing" className="scroll-mt-20 py-14 sm:py-20 border-b border-stone-200/80">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <p className="text-xs font-semibold text-stone-500">
                  شراء مرة واحدة · تسعير مخصّص للأسواق العربية بدون اشتراك شهري
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950 tracking-tight">
                  ابدأ بتجربة واحدة مكتملة لطفلك
                </h2>
              </div>

              <div
                role="group"
                aria-label="اختيار العملة"
                className="inline-flex p-1 bg-stone-200/70 rounded-xl gap-1 self-start"
              >
                {MARKET_CURRENCIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCurrencyId(c.id)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                      currencyId === c.id
                        ? 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {c.code}
                  </button>
                ))}
              </div>
            </div>

            {/* Primary 2 Single-Experience Offers (Story+Game FIRST) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
              {singleOffers.map((offer) => {
                const price = getOfferPriceForCurrency(offer.id, currencyId);
                return (
                  <div
                    key={offer.id}
                    className={`flex flex-col justify-between p-6 sm:p-7 rounded-2xl bg-white ${
                      offer.recommended
                        ? 'border-2 border-[#0F766E]'
                        : 'border border-stone-200/90'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-[#0F766E]">
                          {offer.paymentTypeAr}
                        </p>
                        <h3 className="font-display text-xl font-extrabold text-slate-950">
                          {offer.titleAr}
                        </h3>
                        <p
                          dir="ltr"
                          className="inline-block font-display text-3xl font-extrabold text-slate-950 tabular-nums pt-1"
                        >
                          {price.formattedAr}
                        </p>
                      </div>

                      <p className="text-sm text-slate-600 leading-relaxed">{offer.summaryAr}</p>

                      <ul className="space-y-2.5 pt-3 border-t border-stone-100 text-sm text-slate-700">
                        {offer.perksAr.map((perk) => (
                          <li key={perk} className="flex items-start gap-2">
                            <Check
                              className="w-4 h-4 text-[#0F766E] shrink-0 mt-1"
                              aria-hidden="true"
                            />
                            <span>{perk}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedOfferId(offer.id);
                        setUsePrepaidCredit(false);
                        scrollToId('builder');
                      }}
                      className={`mt-6 w-full py-3 px-4 text-sm font-display font-bold rounded-xl transition-colors cursor-pointer ${
                        offer.recommended
                          ? 'bg-[#0F766E] hover:bg-[#115E59] text-white'
                          : 'bg-stone-100 hover:bg-stone-200/80 text-slate-900'
                      }`}
                    >
                      اختر {offer.titleAr}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Optional 3-Pack Callout AFTER understanding the single experience value */}
            <div className="p-6 rounded-2xl bg-white border border-stone-200/90 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-1.5 max-w-2xl">
                <p className="text-xs font-semibold text-[#0F766E]">
                  {bundleOffer.paymentTypeAr} · بدلاً من{' '}
                  <span dir="ltr" className="inline-block line-through text-stone-400">
                    {currencyId === 'USD'
                      ? '$35.97'
                      : `${primaryOfferPrice.amount * 3} ${currencyId === 'SAR' ? 'ر.س' : currencyId === 'AED' ? 'د.إ' : 'ج.م'}`}
                  </span>
                </p>
                <h3 className="font-display text-lg font-extrabold text-slate-950">
                  تريد التوفير في المواضيع القادمة؟ اختر باقة «{bundleOffer.titleAr}» بـ{' '}
                  <span dir="ltr" className="inline-block text-[#0F766E]">
                    {bundlePrice.formattedAr}
                  </span>
                </h3>
                <p className="text-sm text-slate-600">{bundleOffer.summaryAr}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedOfferId('bundle_three');
                  setUsePrepaidCredit(false);
                  scrollToId('builder');
                }}
                className="px-5 py-3 text-sm font-display font-bold text-slate-900 bg-stone-100 hover:bg-stone-200/80 rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
              >
                اختر باقة ٣ تجارب ({bundlePrice.formattedAr})
              </button>
            </div>
          </div>
        </section>

        {/* Server-Stored Purchased Experiences Library */}
        <section id="my-experiences" className="scroll-mt-20 py-14 sm:py-16">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-stone-500">
                  محفوظة في قاعدة بيانات الخادم · روابط آمنة تعمل على أي هاتف أو متصفح
                </p>
                <h2 className="font-display text-2xl font-extrabold text-slate-950">
                  تجارب طفلي ({experiences.length})
                </h2>
              </div>

              {prepaidCredits > 0 && (
                <p className="text-sm font-bold text-[#0F766E] tabular-nums">
                  الرصيد المدفوع مسبقاً: {prepaidCredits} تجربة متاحة
                </p>
              )}
            </div>

            {experiences.length === 0 ? (
              <div className="p-8 bg-white border border-stone-200/90 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="font-display text-base font-bold text-slate-950">
                    لم تطلب أي تجربة مخصصة بعد
                  </p>
                  <p className="text-sm text-slate-600">
                    خصّص أول قصة ولعبة لطفلك بالأعلى؛ ستُحفظ في قاعدة البيانات فوراً برابط خاص يعمل
                    على أي جهاز.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => scrollToId('builder')}
                  className="px-5 py-2.5 text-sm font-display font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
                >
                  ابدأ أول تجربة
                </button>
              </div>
            ) : (
              <div
                data-testid="purchased-experiences-list"
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
              >
                {experiences.map((exp) => {
                  const prod = getProductById(exp.productId);
                  return (
                    <article
                      key={exp.id}
                      className="bg-white border border-stone-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={exp.child.character25dUrl || exp.child.avatarUrl}
                            alt={exp.child.name}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-xl object-contain bg-[#FAF9F6] border border-stone-200 p-0.5 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs text-stone-500">
                              {exp.isCustomPersonalized ? 'موضوع مخصّص' : prod.categoryAr} ·{' '}
                              <span className="font-mono-code">{exp.id}</span>
                            </p>
                            <h3 className="font-display text-base font-bold text-slate-950 truncate">
                              {exp.titleAr}
                            </h3>
                          </div>
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                          {exp.learningGoalAr}
                        </p>

                        <div className="flex items-center gap-3 text-xs text-stone-500">
                          <span className="inline-flex items-center gap-1">
                            <BookOpen className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                            <span>{exp.completedStory ? 'اكتملت القصة' : 'قصة (٤ مشاهد)'}</span>
                          </span>
                          {exp.includesGame && (
                            <span className="inline-flex items-center gap-1">
                              <Gamepad2 className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                              <span>
                                {exp.completedGame && exp.gameMaxScore
                                  ? `النشاط ${exp.gameScore}/${exp.gameMaxScore}`
                                  : 'لعبة تعليمية'}
                              </span>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-stone-100 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveExperience(exp)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-display font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>افتح التجربة</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyListLink(exp)}
                          aria-label={`نسخ الرابط الخاص لتجربة ${exp.titleAr}`}
                          className="inline-flex items-center gap-1 py-2 px-3 text-xs font-semibold text-slate-700 bg-stone-100 hover:bg-stone-200/80 rounded-lg cursor-pointer"
                        >
                          {copiedExpId === exp.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                              <span>نُسخ</span>
                            </>
                          ) : (
                            <>
                              <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>الرابط</span>
                            </>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-stone-200/80 bg-[#FAF9F6] py-8">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm text-stone-500">
          <p>
            حكاية ولعبة لطفلك — A Story Made for Your Child · القصة فقط{' '}
            <span dir="ltr" className="inline-block">
              {storyOnlyPrice.formattedAr}
            </span>{' '}
            · قصة + لعبة{' '}
            <span dir="ltr" className="inline-block">
              {primaryOfferPrice.formattedAr}
            </span>
          </p>
          <button
            type="button"
            onClick={onOpenStudioPage}
            className="text-slate-700 hover:text-[#0F766E] font-semibold transition-colors cursor-pointer"
          >
            الانتقال إلى استوديو الشخصيات ولعبة سامي ←
          </button>
        </div>
      </footer>

      {activeExperience && (
        <ExperiencePlayerModal
          experience={activeExperience}
          profileKey={profileKey}
          accessToken={activeAccessToken}
          allPurchasedProductIds={experiences.map((e) => e.productId)}
          remainingCredits={prepaidCredits}
          geminiConfigured={geminiConfigured}
          onClose={() => setActiveExperience(null)}
          onExperienceUpdated={handleExperienceUpdated}
          onUnlockGameUpgrade={handleUnlockGameUpgrade}
          onStartNextTopic={(nextProductId, customGoal) => {
            setActiveExperience(null);
            handleSelectProductCard(nextProductId, customGoal);
          }}
        />
      )}
    </div>
  );
};
