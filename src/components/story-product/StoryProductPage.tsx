import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  Gamepad2,
  Link2,
  Play,
  Sparkles,
  Upload,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  PRICING_OFFERS,
  PRODUCT_TEMPLATES,
  buildPersonalizedStory,
  computeCreditsAfterPurchase,
  createPurchasedExperience,
  formatProductTitleForChild,
  getOfferById,
  getProductById,
  validateExperienceOrder,
  type ChildGender,
  type ChildProfile,
  type OfferTierId,
  type ProductTemplateId,
  type PurchasedExperience,
} from '../../lib/storyProductEngine';
import { PRODUCT_COVER_IMAGES, STORE_HERO_IMAGE_URL } from '../../data/storyProductAssets';
import { DEFAULT_CHARACTER_IMAGES, SAMI_GAME_CHARACTER_URL } from '../../data/characterAssets';
import { ExperiencePlayerModal } from './ExperiencePlayerModal';

interface StoryProductPageProps {
  initialExperienceId?: string | null;
  onOpenStudioPage: () => void;
}

const STORAGE_PROFILE_KEY = 'hikaya_child_profile_v1';
const STORAGE_EXPERIENCES_KEY = 'hikaya_purchased_experiences_v1';
const STORAGE_CREDITS_KEY = 'hikaya_prepaid_credits_v1';

const PRESET_AVATARS: readonly {
  id: string;
  labelAr: string;
  gender: ChildGender;
  defaultNameAr: string;
  url: string;
}[] = [
  {
    id: 'sami',
    labelAr: 'شخصية سامي (2.5D)',
    gender: 'boy',
    defaultNameAr: 'سامي',
    url: SAMI_GAME_CHARACTER_URL,
  },
  {
    id: 'layla',
    labelAr: 'شخصية ليلى',
    gender: 'girl',
    defaultNameAr: 'ليلى',
    url: DEFAULT_CHARACTER_IMAGES.girl,
  },
  {
    id: 'adam',
    labelAr: 'شخصية آدم',
    gender: 'boy',
    defaultNameAr: 'آدم',
    url: DEFAULT_CHARACTER_IMAGES.boy,
  },
];

const DEFAULT_CHILD_PROFILE: ChildProfile = {
  name: 'سامي',
  age: 7,
  gender: 'boy',
  interest: 'كرة القدم والمغامرة',
  avatarUrl: SAMI_GAME_CHARACTER_URL,
  avatarLabel: 'شخصية سامي (2.5D)',
  hasCustomPhoto: false,
};

function loadSavedProfile(): ChildProfile | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ChildProfile>;
    if (!parsed.name || !parsed.avatarUrl) return null;
    return {
      name: String(parsed.name),
      age: Number(parsed.age) || 7,
      gender: parsed.gender === 'girl' ? 'girl' : 'boy',
      interest: String(parsed.interest ?? ''),
      avatarUrl: String(parsed.avatarUrl),
      avatarLabel: String(parsed.avatarLabel ?? 'شخصية محفوظة'),
      hasCustomPhoto: Boolean(parsed.hasCustomPhoto),
    };
  } catch {
    return null;
  }
}

function loadSavedExperiences(): PurchasedExperience[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_EXPERIENCES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PurchasedExperience[]) : [];
  } catch {
    return [];
  }
}

function loadSavedCredits(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_CREDITS_KEY);
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
  } catch {
    return 0;
  }
}

export const StoryProductPage: React.FC<StoryProductPageProps> = ({
  initialExperienceId,
  onOpenStudioPage,
}) => {
  const [savedProfile, setSavedProfile] = useState<ChildProfile | null>(() => loadSavedProfile());
  const [experiences, setExperiences] = useState<PurchasedExperience[]>(() =>
    loadSavedExperiences(),
  );
  const [prepaidCredits, setPrepaidCredits] = useState<number>(() => loadSavedCredits());

  // Builder form state
  const [selectedProductId, setSelectedProductId] = useState<ProductTemplateId>('golden-apple');
  const [selectedOfferId, setSelectedOfferId] = useState<OfferTierId>('story_plus_game');
  const [usePrepaidCredit, setUsePrepaidCredit] = useState(false);

  const [childName, setChildName] = useState<string>(
    () => loadSavedProfile()?.name ?? DEFAULT_CHILD_PROFILE.name,
  );
  const [childAge, setChildAge] = useState<number>(
    () => loadSavedProfile()?.age ?? DEFAULT_CHILD_PROFILE.age,
  );
  const [childGender, setChildGender] = useState<ChildGender>(
    () => loadSavedProfile()?.gender ?? DEFAULT_CHILD_PROFILE.gender,
  );
  const [childInterest, setChildInterest] = useState<string>(
    () => loadSavedProfile()?.interest ?? DEFAULT_CHILD_PROFILE.interest,
  );
  const [avatarUrl, setAvatarUrl] = useState<string>(
    () => loadSavedProfile()?.avatarUrl ?? DEFAULT_CHILD_PROFILE.avatarUrl,
  );
  const [avatarLabel, setAvatarLabel] = useState<string>(
    () => loadSavedProfile()?.avatarLabel ?? DEFAULT_CHILD_PROFILE.avatarLabel,
  );
  const [hasCustomPhoto, setHasCustomPhoto] = useState<boolean>(
    () => loadSavedProfile()?.hasCustomPhoto ?? false,
  );
  const [learningGoal, setLearningGoal] = useState<string>(
    PRODUCT_TEMPLATES[0].defaultGoalAr,
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [isPreviewSpeaking, setIsPreviewSpeaking] = useState(false);

  // Active opened experience modal
  const [activeExperienceId, setActiveExperienceId] = useState<string | null>(null);
  const [copiedExpId, setCopiedExpId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Persist profile, experiences, and prepaid credits in localStorage
  useEffect(() => {
    if (!savedProfile) return;
    try {
      window.localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(savedProfile));
    } catch {
      // Ignore quota errors on large uploaded images
    }
  }, [savedProfile]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_EXPERIENCES_KEY, JSON.stringify(experiences));
    } catch {
      // Ignore storage quota errors
    }
  }, [experiences]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_CREDITS_KEY, String(prepaidCredits));
    } catch {
      // Ignore storage quota errors
    }
  }, [prepaidCredits]);

  // Open deep-linked experience if URL contains ?exp=EXP-XXXX
  useEffect(() => {
    if (initialExperienceId && experiences.some((e) => e.id === initialExperienceId)) {
      setActiveExperienceId(initialExperienceId);
    }
  }, [initialExperienceId, experiences]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const selectedProduct = getProductById(selectedProductId);
  const selectedOffer = getOfferById(selectedOfferId);

  const draftChild: ChildProfile = {
    name: childName.trim() || (childGender === 'girl' ? 'ليلى' : 'سامي'),
    age: childAge,
    gender: childGender,
    interest: childInterest.trim() || 'اللعب والاستكشاف',
    avatarUrl,
    avatarLabel,
    hasCustomPhoto,
  };

  const liveStoryPages = buildPersonalizedStory(selectedProductId, draftChild, learningGoal);
  const liveTitle = formatProductTitleForChild(selectedProduct, draftChild);
  const activeExperience = experiences.find((e) => e.id === activeExperienceId) ?? null;

  const scrollToId = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSelectProductCard = (productId: ProductTemplateId, customGoal?: string) => {
    const product = getProductById(productId);
    setSelectedProductId(productId);
    setLearningGoal(customGoal ?? product.defaultGoalAr);
    setFormError(null);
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

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      // Resize on client canvas so localStorage stays fast and light (0 server cost!)
      const img = new Image();
      img.onload = () => {
        const maxDim = 360;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * scale));
        c.height = Math.max(1, Math.round(img.height * scale));
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, c.width, c.height);
          const compactUrl = c.toDataURL('image/jpeg', 0.88);
          setAvatarUrl(compactUrl);
          setAvatarLabel('صورة طفلك المرفوعة');
          setHasCustomPhoto(true);
          setUploadNotice('تم تجهيز صورة طفلك محلياً على جهازك فوراً وتطبيقها في معاينة القصة.');
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const togglePreviewAudio = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isPreviewSpeaking) {
      window.speechSynthesis.cancel();
      setIsPreviewSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const firstPage = liveStoryPages[0];
    const utterance = new SpeechSynthesisUtterance(
      `${liveTitle}. ${firstPage.headingAr}. ${firstPage.bodyAr}`,
    );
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
  };

  const handleCompletePurchase = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateExperienceOrder({
      childName,
      childAge,
      learningGoal,
    });
    if (!validation.valid) {
      setFormError(validation.errorAr ?? 'يرجى مراجعة بيانات الطفل.');
      return;
    }

    setFormError(null);
    const consumingCredit = usePrepaidCredit && prepaidCredits > 0;
    const effectiveOfferId: OfferTierId = consumingCredit ? 'story_plus_game' : selectedOfferId;

    const cleanProfile: ChildProfile = {
      ...draftChild,
      name: childName.trim(),
    };

    const newExperience = createPurchasedExperience({
      productId: selectedProductId,
      offerId: effectiveOfferId,
      child: cleanProfile,
      learningGoal,
    });

    setSavedProfile(cleanProfile);
    setExperiences((prev) => [newExperience, ...prev]);
    const nextCredits = computeCreditsAfterPurchase(
      prepaidCredits,
      effectiveOfferId,
      consumingCredit,
    );
    setPrepaidCredits(nextCredits);
    setUsePrepaidCredit(nextCredits > 0);
    setActiveExperienceId(newExperience.id);

    // Reflect private shareable link in browser URL without reloading
    try {
      window.history.replaceState(null, '', newExperience.shareUrlPath);
    } catch {
      // Ignore history API issues
    }
  };

  const handleUpdateExperience = (updated: PurchasedExperience) => {
    setExperiences((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
  };

  const handleUnlockGameUpgrade = (experienceId: string) => {
    setExperiences((prev) =>
      prev.map((item) =>
        item.id === experienceId
          ? { ...item, includesGame: true, offerId: 'story_plus_game' }
          : item,
      ),
    );
  };

  const handleCopyListLink = async (exp: PurchasedExperience) => {
    const fullUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${exp.shareUrlPath}`
        : exp.shareUrlPath;
    try {
      await navigator.clipboard.writeText(fullUrl);
    } catch {
      // Clipboard fallback
    }
    setCopiedExpId(exp.id);
    window.setTimeout(() => setCopiedExpId(null), 2000);
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#141B29]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#FAF9F6]/92 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-extrabold tracking-tight text-slate-950 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0F766E] rounded"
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

          <div className="flex items-center shrink-0">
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
                    أخبرنا ماذا تريد أن يتعلم طفلك، وسنصنع له قصة يكون هو بطلها، ولعبة تفاعلية تساعده على فهم الفكرة وتطبيقها — شراء مرة واحدة بلا اشتراك شهري.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    data-testid="hero-start-builder"
                    onClick={() => scrollToId('builder')}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm sm:text-base font-display font-bold text-white bg-[#0F766E] hover:bg-[#115E59] active:scale-[0.99] rounded-xl transition-all whitespace-nowrap cursor-pointer"
                  >
                    <span>صمّم تجربة لطفلك الآن</span>
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => scrollToId('catalog')}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm sm:text-base font-semibold text-slate-800 bg-white hover:bg-stone-100 border border-stone-200 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>استعرض ٤ تجارب جاهزة</span>
                  </button>
                </div>

                <p className="text-xs sm:text-sm text-stone-500">
                  معاينة مجانية قبل الدفع · تبدأ من <span className="font-semibold text-slate-800 tabular-nums">$7.99</span> · رابط خاص دائم للعودة في أي وقت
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

            {/* 4-Part Experience Strip — What Every One-Time Purchase Includes */}
            <div className="pt-8 border-t border-stone-200/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#0F766E] tabular-nums">٠١. شخصية الطفل</p>
                <p className="font-display text-base font-bold text-slate-950">
                  بطل قصته بصورته واسمه
                </p>
                <p className="text-sm text-slate-600 leading-relaxed">
                  اسمه وصورته وشخصيته الرقمية 2.5D متناسقة في جميع المشاهد ومحفوظة لطلباتك القادمة.
                </p>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#0F766E] tabular-nums">٠٢. القصة التفاعلية</p>
                <p className="font-display text-base font-bold text-slate-950">
                  حكاية مشوّقة بصوت واختيارات
                </p>
                <p className="text-sm text-slate-600 leading-relaxed">
                  قصة قصيرة بصوت الراوي يكون الطفل بطلها وتدور حول الموضوع الذي اخترته بالضبط.
                </p>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#0F766E] tabular-nums">٠٣. اللعبة التعليمية</p>
                <p className="font-display text-base font-bold text-slate-950">
                  تطبيق عملي للفكرة باللعب
                </p>
                <p className="text-sm text-slate-600 leading-relaxed">
                  نشاط تفاعلي قصير مرتبط بالقصة يختبر فهم الطفل من خلال اللعب والمواقف اليومية.
                </p>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#0F766E] tabular-nums">٠٤. النهاية وملخص ولي الأمر</p>
                <p className="font-display text-base font-bold text-slate-950">
                  تجربة مكتملة بلا اشتراك
                </p>
                <p className="text-sm text-slate-600 leading-relaxed">
                  رابط دائم يعود إليه طفلك متى شاء، مع ملخص بسيط لك وأفكار لمغامرته القادمة.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: 4 Flagship Products Storefront Catalog */}
        <section id="catalog" className="scroll-mt-20 py-14 sm:py-20 border-b border-stone-200/80">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <p className="text-xs font-semibold text-stone-500">
                  منتجات فعلية جاهزة للتخصيص · كل منتج يعالج موضوعاً تعليمياً واحداً
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950 tracking-tight">
                  اختر المغامرة التي يحتاجها طفلك اليوم
                </h2>
              </div>
              <p className="text-sm text-slate-600 max-w-md">
                قوالب قصصية وألعاب تعليمية مصممة بعناية، نخصّصها باسم طفلك وشخصيته واهتماماته لضمان جودة بصرية متسقة وسعر واضح.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
              {PRODUCT_TEMPLATES.map((product) => {
                const isSelected = selectedProductId === product.id;
                return (
                  <article
                    key={product.id}
                    data-testid={`product-card-${product.id}`}
                    className={`flex flex-col bg-white rounded-2xl overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 ${
                      isSelected
                        ? 'border-2 border-[#0F766E]'
                        : 'border border-stone-200/90'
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
                          <span className="font-semibold text-slate-900 tabular-nums">
                            $11.99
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
                          شراء مرة واحدة · قصة + لعبة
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
          </div>
        </section>

        {/* SECTION 3: Interactive Builder + Free Live Preview + One-Time Checkout */}
        <section id="builder" className="scroll-mt-20 py-14 sm:py-20 bg-white border-b border-stone-200/80">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold text-[#0F766E]">
                التخصيص والمعاينة المجانية قبل الدفع
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950 tracking-tight">
                اصنع تجربة طفلك في ٣ خطوات واضحة
              </h2>
              <p className="text-sm sm:text-[15px] text-slate-600">
                اختر الموضوع وأدخل اسم طفلك وصورته اختيارياً، شاهد معاينة القصة فوراً، ثم افتح التجربة كاملة بعملية شراء واحدة.
              </p>
            </div>

            {/* Saved Child Profile Notice (Repeat-Purchase Convenience — Zero Subscription) */}
            {savedProfile && (
              <div
                data-testid="saved-profile-banner"
                className="p-4 bg-[#FAF9F6] border border-stone-200 rounded-xl flex flex-wrap items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={savedProfile.avatarUrl}
                    alt={savedProfile.name}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full object-contain bg-white border border-stone-200"
                  />
                  <div>
                    <p className="text-xs font-semibold text-[#0F766E] flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4" aria-hidden="true" />
                      <span>شخصية طفلك محفوظة لتسهيل الطلب التالي (بدون اشتراك)</span>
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
                {/* Step 1: Topic & Single Learning Goal */}
                <div className="space-y-4">
                  <h3 className="font-display text-lg font-bold text-slate-950">
                    ١. اختر الموضوع والهدف التعليمي
                  </h3>

                  <div
                    role="group"
                    aria-label="اختيار موضوع التجربة"
                    className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                  >
                    {PRODUCT_TEMPLATES.map((prod) => {
                      const active = selectedProductId === prod.id;
                      return (
                        <button
                          key={prod.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setSelectedProductId(prod.id);
                            setLearningGoal(prod.defaultGoalAr);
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
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="learning-goal-input"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      هدف تعليمي واحد تريد ترسيخه لدى طفلك
                    </label>
                    <input
                      id="learning-goal-input"
                      type="text"
                      value={learningGoal}
                      onChange={(e) => setLearningGoal(e.target.value)}
                      maxLength={180}
                      placeholder="مثال: فهم فوائد التفاح وتشجيعه على أكل الفواكه..."
                      className="w-full px-4 py-3 text-sm bg-[#FAF9F6] border border-stone-200 rounded-xl focus:outline-none focus:border-[#0F766E] focus:bg-white transition-colors"
                    />
                  </div>
                </div>

                {/* Step 2: Child Profile & Optional Photo Upload */}
                <div className="space-y-4 pt-6 border-t border-stone-200/80">
                  <h3 className="font-display text-lg font-bold text-slate-950">
                    ٢. بيانات طفلك وصورته (اختياري)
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
                      اهتمامات طفلك (نُدمجها داخل أحداث القصة)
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

                  {/* Avatar & Photo Upload */}
                  <div className="space-y-3 pt-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-700">
                        شخصية الطفل في القصة واللعبة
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
                              setAvatarLabel(preset.labelAr);
                              setHasCustomPhoto(false);
                              setChildGender(preset.gender);
                              setUploadNotice(null);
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

                    {uploadNotice && (
                      <p className="text-xs text-[#0F766E] font-medium">{uploadNotice}</p>
                    )}
                  </div>
                </div>

                {/* Step 3: Select One-Time Offer */}
                <div className="space-y-3 pt-6 border-t border-stone-200/80">
                  <h3 className="font-display text-lg font-bold text-slate-950">
                    ٣. اختر الباقة (دفع مرة واحدة بدون اشتراك)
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
                            الرصيد المتبقي لديك: {prepaidCredits} تجربة (قصة + لعبة تفاعلية كاملة)
                          </p>
                        </div>
                      </div>
                      <span className="font-display text-sm font-extrabold text-[#0F766E] tabular-nums">
                        $0.00
                      </span>
                    </label>
                  )}

                  {(!usePrepaidCredit || prepaidCredits === 0) && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {PRICING_OFFERS.map((offer) => {
                        const active = selectedOfferId === offer.id;
                        return (
                          <button
                            key={offer.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setSelectedOfferId(offer.id)}
                            className={`text-right p-4 rounded-xl border transition-all flex flex-col justify-between gap-2 cursor-pointer ${
                              active
                                ? 'bg-[#0F766E]/8 border-2 border-[#0F766E]'
                                : 'bg-[#FAF9F6] border-stone-200 hover:border-stone-400'
                            }`}
                          >
                            <div className="space-y-1">
                              <p className="text-[11px] font-semibold text-stone-500">
                                {offer.recommended ? 'العرض الأساسي' : offer.paymentTypeAr}
                              </p>
                              <p className="font-display text-sm font-bold text-slate-950">
                                {offer.titleAr}
                              </p>
                            </div>
                            <p className="font-display text-lg font-extrabold text-slate-950 tabular-nums">
                              {offer.priceLabelAr}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Sticky Contiguous Live Preview & Checkout Module */}
              <div className="lg:col-span-5 lg:sticky lg:top-24 bg-[#FAF9F6] border border-stone-200 rounded-2xl overflow-hidden">
                {/* Live Personalized Storybook Cover Preview */}
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-stone-200">
                  <img
                    src={PRODUCT_COVER_IMAGES[selectedProductId]}
                    alt={liveTitle}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
                  <div className="absolute bottom-4 right-4 left-4 flex items-end justify-between gap-3">
                    <div className="text-white space-y-1">
                      <p className="text-xs opacity-90">
                        معاينة مجانية · {selectedProduct.categoryAr}
                      </p>
                      <h4 className="font-display text-lg sm:text-xl font-extrabold leading-snug">
                        {liveTitle}
                      </h4>
                    </div>
                    <div className="w-16 h-16 rounded-xl bg-white p-1 shadow-md shrink-0 overflow-hidden">
                      <img
                        src={draftChild.avatarUrl}
                        alt={draftChild.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  </div>
                </div>

                {/* Live Excerpt + Audio Preview + One-Time Checkout Button */}
                <div className="p-6 space-y-5">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-stone-500">
                        معاينة الصفحة الأولى لـ«{draftChild.name}»
                      </p>
                      <button
                        type="button"
                        onClick={togglePreviewAudio}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline cursor-pointer"
                      >
                        {isPreviewSpeaking ? (
                          <>
                            <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>إيقاف الصوت</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>استمع للمعاينة</span>
                          </>
                        )}
                      </button>
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed bg-white p-4 rounded-xl border border-stone-200/80">
                      {liveStoryPages[0].bodyAr}
                    </p>
                  </div>

                  {/* Contiguous Order Summary */}
                  <div className="pt-4 border-t border-stone-200/80 space-y-2.5 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">التجربة المخصصة</span>
                      <span className="font-semibold text-slate-900">
                        {usePrepaidCredit && prepaidCredits > 0
                          ? 'قصة + لعبة (من الرصيد)'
                          : selectedOffer.titleAr}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">نظام الدفع</span>
                      <span className="text-slate-800">مرة واحدة · بدون تجديد تلقائي</span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-stone-200/70">
                      <span className="font-display font-bold text-slate-950">الإجمالي</span>
                      <span className="font-display text-xl font-extrabold text-slate-950 tabular-nums">
                        {usePrepaidCredit && prepaidCredits > 0
                          ? '$0.00'
                          : selectedOffer.priceLabelAr}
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

                  <button
                    type="submit"
                    data-testid="complete-purchase-btn"
                    className="w-full py-3.5 px-5 text-sm sm:text-base font-display font-bold text-white bg-[#0F766E] hover:bg-[#115E59] active:scale-[0.99] rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {usePrepaidCredit && prepaidCredits > 0
                        ? `افتح تجربة ${draftChild.name} باستخدام الرصيد`
                        : `أكمل الطلب وافتح تجربة ${draftChild.name} الآن`}
                    </span>
                  </button>

                  <p className="text-[11px] text-stone-500 text-center">
                    تستلم فوراً رابطاً خاصاً للقصة واللعبة وتُحفظ شخصية {draftChild.name} لتسهيل طلبك القادم.
                  </p>
                </div>
              </div>
            </form>
          </div>
        </section>

        {/* SECTION 4: Simple 3-Offer Pricing + Saved Experiences Library */}
        <section id="pricing" className="scroll-mt-20 py-14 sm:py-20 border-b border-stone-200/80">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold text-stone-500">
                نموذج بيع واضح · بلا اشتراكات شهرية ولا إضافات معقّدة
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950 tracking-tight">
                ٣ عروض بسيطة، تدفع فيها مقابل تجربة مكتملة لطفلك
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
              {PRICING_OFFERS.map((offer) => (
                <div
                  key={offer.id}
                  className={`flex flex-col justify-between p-6 rounded-2xl bg-white ${
                    offer.recommended
                      ? 'border-2 border-[#0F766E]'
                      : 'border border-stone-200/90'
                  }`}
                >
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-[#0F766E]">
                        {offer.recommended
                          ? 'العرض الأساسي الموصى به'
                          : offer.paymentTypeAr}
                      </p>
                      <h3 className="font-display text-xl font-extrabold text-slate-950">
                        {offer.titleAr}
                      </h3>
                      <p className="font-display text-3xl font-extrabold text-slate-950 tabular-nums pt-1">
                        {offer.priceLabelAr}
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
              ))}
            </div>
          </div>
        </section>

        {/* Saved Purchased Experiences Library */}
        <section id="my-experiences" className="scroll-mt-20 py-14 sm:py-16">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-stone-500">
                  مكتبة التجارب المشتراة · روابط خاصة دائمة للعودة في أي وقت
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
                    خصّص أول قصة ولعبة لطفلك بالأعلى؛ ستظهر هنا فوراً مع رابطها الخاص الدائم وستُحفظ شخصية طفلك للطلبات القادمة.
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
                            src={exp.child.avatarUrl}
                            alt={exp.child.name}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-xl object-contain bg-[#FAF9F6] border border-stone-200 p-0.5 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs text-stone-500">
                              {prod.categoryAr} ·{' '}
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
                            <span>{exp.completedStory ? 'اكتملت القصة' : 'قصة تفاعلية'}</span>
                          </span>
                          {exp.includesGame && (
                            <span className="inline-flex items-center gap-1">
                              <Gamepad2 className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                              <span>
                                {exp.completedGame && exp.gameMaxScore
                                  ? `اللعبة ${exp.gameScore}/${exp.gameMaxScore}`
                                  : 'لعبة تعليمية'}
                              </span>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-stone-100 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveExperienceId(exp.id)}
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
          <p>حكاية ولعبة لطفلك — A Story Made for Your Child · شراء مرة واحدة لكل تجربة</p>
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
          allPurchasedProductIds={experiences.map((e) => e.productId)}
          remainingCredits={prepaidCredits}
          onClose={() => setActiveExperienceId(null)}
          onUpdateExperience={handleUpdateExperience}
          onUnlockGameUpgrade={handleUnlockGameUpgrade}
          onStartNextTopic={(nextProductId, customGoal) => {
            setActiveExperienceId(null);
            handleSelectProductCard(nextProductId, customGoal);
          }}
        />
      )}
    </div>
  );
};
