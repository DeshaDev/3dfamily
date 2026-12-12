import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import Stripe from 'stripe';
import { GoogleGenAI } from '@google/genai';
import {
  buildNanoBananaPrompt,
  validateGenerationRequest,
  type CharacterId,
  type GenerationOptions,
} from './src/lib/characterEngine.ts';
import {
  CHARACTER_VOICE_PROFILES,
  validateSpeakRequest,
} from './src/lib/stageEngine.ts';
import {
  MARKET_CURRENCIES,
  computeCreditsAfterPurchase,
  createPurchasedExperience,
  getCurrencyById,
  getOfferById,
  getOfferPriceForCurrency,
  getProductById,
  isGoalCustomized,
  validateExperienceOrder,
  type ChildProfile,
  type MarketCurrencyId,
  type OfferTierId,
  type ProductTemplateId,
  type PurchasedExperience,
  type StorySource,
} from './src/lib/storyProductEngine.ts';
import {
  createOrderRecord,
  generateAccessToken,
  generateSecureId,
  getExperienceAuthorized,
  getExperienceByIdRaw,
  getMediaBlob,
  getOrderById,
  getOrderByStripeSession,
  getParentProfileByHash,
  getStorageRuntimeInfo,
  hashProfileKey,
  isValidProfileKey,
  listRedactedExperiencesByProfileHash,
  markOrderFulfilled,
  redactExperienceForList,
  replaceExperienceStoryContent,
  saveExperienceRecord,
  signChildProfileMediaUrls,
  signExperienceMediaUrls,
  signMediaUrl,
  stripMediaSignature,
  updateExperienceAssets,
  updateExperienceProgress,
  updateOrderStripeSession,
  upsertParentProfileByHash,
  verifySignedMediaRequest,
  verifySupabaseLiveConnection,
  type ExperienceAuthCredentials,
  type StoredOrder,
} from './src/server/database.ts';
import {
  generateCustomStoryAndGameAI,
  generateSavedArabicNarrationAI,
  generateSceneWithChildCharacterAI,
  isGeminiConfigured,
  transformChildPhotoTo25DAI,
} from './src/server/aiStoryService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const NANO_BANANA_3_MODEL = 'gemini-nano-banana-3';
const GEMINI_TTS_MODEL = 'gemini-3.8-flash-lite-tts';

const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

function createGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getStripeClient(): Stripe | null {
  const key = (process.env.STRIPE_SECRET_KEY ?? '').trim();
  if (!key) return null;
  return new Stripe(key);
}

function getPublicBaseUrl(req: express.Request): string {
  const envUrl = (process.env.APP_URL ?? '').trim().replace(/\/+$/, '');
  if (envUrl && /^https?:\/\//i.test(envUrl)) return envUrl;
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

function extractProfileKeyFromReq(req: express.Request, bodyKey?: unknown): string | null {
  const fromHeader = typeof req.headers['x-profile-key'] === 'string' ? req.headers['x-profile-key'].trim() : '';
  const fromParam = typeof req.params.profileKey === 'string' ? req.params.profileKey.trim() : '';
  const fromBody = typeof bodyKey === 'string' ? bodyKey.trim() : '';
  const candidate = fromHeader || fromBody || fromParam;
  if (!candidate || !isValidProfileKey(candidate)) return null;
  return candidate;
}

function extractAuthCreds(req: express.Request, bodyToken?: unknown): ExperienceAuthCredentials {
  const queryToken = typeof req.query.token === 'string' ? req.query.token.trim() : '';
  const fromBody = typeof bodyToken === 'string' ? bodyToken.trim() : '';
  const profileKey =
    typeof req.headers['x-profile-key'] === 'string' ? req.headers['x-profile-key'].trim() : '';
  return {
    token: fromBody || queryToken || undefined,
    profileKey: profileKey && isValidProfileKey(profileKey) ? profileKey : undefined,
  };
}

function sanitizeChildProfile(raw: Partial<ChildProfile> | undefined): ChildProfile {
  const gender = raw?.gender === 'girl' ? 'girl' : 'boy';
  const ageNum = Number(raw?.age);
  const safeAge = Number.isFinite(ageNum) ? Math.min(12, Math.max(3, Math.round(ageNum))) : 7;
  const rawAvatar = String(raw?.avatarUrl ?? '').slice(0, 260_000);
  const rawChar25d = raw?.character25dUrl ? String(raw.character25dUrl).slice(0, 500) : undefined;
  return {
    name: String(raw?.name ?? '').trim().slice(0, 30),
    age: safeAge,
    gender,
    interest: String(raw?.interest ?? '').trim().slice(0, 80) || 'اللعب والاستكشاف',
    avatarUrl: rawAvatar ? stripMediaSignature(rawAvatar) : '',
    avatarLabel: String(raw?.avatarLabel ?? 'شخصية الطفل').slice(0, 60),
    hasCustomPhoto: Boolean(raw?.hasCustomPhoto),
    hasCharacter25d: Boolean(raw?.hasCharacter25d),
    character25dUrl: rawChar25d ? stripMediaSignature(rawChar25d) : undefined,
  };
}

function mapGeminiErrorToArabic(err: unknown): { status: number; messageAr: string } {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();

  if (
    lower.includes('gemini_api_key_missing') ||
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    lower.includes('api key not valid') ||
    lower.includes('403')
  ) {
    return {
      status: 403,
      messageAr:
        'يتطلب هذا الإجراء مفتاح Gemini API مفعّلاً في Settings > Secrets. تأكد من المفتاح وأعد المحاولة.',
    };
  }

  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      messageAr:
        'تم تجاوز الحصة المتاحة حالياً لنموذج التوليد. يمكنك التحقق من الفوترة في Settings > Secrets أو المحاولة لاحقاً.',
    };
  }

  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      messageAr: 'النموذج المطلوب غير متاح لهذا المفتاح حالياً في Settings > Secrets.',
    };
  }

  return {
    status: 500,
    messageAr: `تعذّر إكمال الطلب حالياً: ${raw || 'خطأ غير متوقع في الخادم.'}`,
  };
}

const AI_CUSTOM_STORY_TIMEOUT_MS = 22_000;

async function fulfillOrderIntoExperience(
  order: StoredOrder,
  paymentStatus: 'paid' | 'credit_redeemed' | 'demo_preview',
): Promise<PurchasedExperience> {
  // Idempotent: if already fulfilled, return the saved experience directly
  if (order.experienceId) {
    const existing = await getExperienceByIdRaw(order.experienceId);
    if (existing) return existing;
  }

  const draft = order.draftPayload;
  const customized = isGoalCustomized(draft.productId, draft.learningGoal);

  let aiBundle: Awaited<ReturnType<typeof generateCustomStoryAndGameAI>> | null = null;
  let storySource: StorySource = 'template';
  let storySourceNoteAr: string | undefined;

  if (customized) {
    if (!isGeminiConfigured()) {
      storySource = 'fallback_error';
      storySourceNoteAr =
        'تم استخدام المحرّك التربوي البديل لأن مفتاح الذكاء الاصطناعي غير مضاف حالياً في Settings > Secrets.';
    } else {
      try {
        aiBundle = await Promise.race([
          generateCustomStoryAndGameAI({
            productId: draft.productId,
            child: draft.child,
            learningGoal: draft.learningGoal,
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('AI_STORY_TIMEOUT')), AI_CUSTOM_STORY_TIMEOUT_MS),
          ),
        ]);
        storySource = 'ai';
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        console.warn('AI custom story generation fell back to deterministic goal engine:', err);
        if (msg.includes('AI_STORY_TIMEOUT')) {
          storySource = 'fallback_timeout';
          storySourceNoteAr =
            'استغرق التوليد المخصص وقتاً أطول من المتوقع (أكثر من ٢٢ ثانية)، فتم إنشاء التجربة بالمحرّك التربوي البديل حتى لا يتعطل طلبك. يمكنك إعادة محاولة التوليد المخصص في أي وقت من الزر أدناه.';
        } else {
          storySource = 'fallback_error';
          storySourceNoteAr =
            'تعذّر إكمال التوليد المخصص بالذكاء الاصطناعي في هذه اللحظة، فتم إنشاء التجربة بالمحرّك التربوي البديل. يمكنك إعادة المحاولة من الزر أدناه.';
        }
      }
    }
  }

  const expId = generateSecureId('EXP', 3);
  const accessToken = generateAccessToken();

  const exp = createPurchasedExperience({
    id: expId,
    accessToken,
    profileKey: order.profileKeyHash,
    orderId: order.id,
    paymentStatus,
    currency: draft.currency,
    productId: draft.productId,
    offerId: draft.offerId,
    child: draft.child,
    learningGoal: draft.learningGoal,
    storySource,
    storySourceNoteAr,
    autoGenerateChildScenes:
      typeof draft.autoGenerateChildScenes === 'boolean'
        ? draft.autoGenerateChildScenes
        : Boolean(draft.child.hasCharacter25d),
    storyPages: aiBundle?.storyPages,
    customScenarios: aiBundle?.customScenarios,
    parentSummary: aiBundle?.parentSummary,
  });

  if (aiBundle?.titleAr) {
    exp.titleAr = aiBundle.titleAr;
  }

  await saveExperienceRecord(exp, order.profileKeyHash);
  await markOrderFulfilled(order.id, exp.id);

  const profile = await getParentProfileByHash(order.profileKeyHash);
  const nextCredits = computeCreditsAfterPurchase(
    profile?.prepaidCredits ?? 0,
    draft.offerId,
    paymentStatus === 'credit_redeemed',
  );
  await upsertParentProfileByHash(order.profileKeyHash, draft.child, nextCredits);

  return exp;
}

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);

  // Stripe webhook requires raw body BEFORE express.json()
  app.post('/api/webhooks/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
    const stripe = getStripeClient();
    const webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET ?? '').trim();
    if (!stripe || !webhookSecret) {
      res.status(400).send('Stripe webhook not configured');
      return;
    }

    const sig = req.headers['stripe-signature'];
    if (typeof sig !== 'string') {
      res.status(400).send('Missing stripe-signature');
      return;
    }

    try {
      const event = stripe.webhooks.constructEvent(req.body as Buffer, sig, webhookSecret);
      if (event.type === 'checkout.session.completed') {
        const session = event.data.object as Stripe.Checkout.Session;
        const order = await getOrderByStripeSession(session.id);
        if (order && session.payment_status === 'paid') {
          if (order.draftPayload.upgradeExperienceId) {
            const target = await getExperienceByIdRaw(order.draftPayload.upgradeExperienceId);
            if (target) {
              await updateExperienceAssets(
                target.id,
                { token: target.accessToken },
                {
                  includesGame: true,
                  offerId: 'story_plus_game',
                },
              );
              await markOrderFulfilled(order.id, target.id);
            }
          } else {
            await fulfillOrderIntoExperience(order, 'paid');
          }
        }
      }
      res.json({ received: true });
    } catch (err) {
      res.status(400).send(`Webhook Error: ${err instanceof Error ? err.message : 'invalid'}`);
    }
  });

  app.use(express.json({ limit: '8mb' }));

  // Serve private child images & Arabic WAV narration ONLY via short-lived HMAC-signed URLs
  app.get('/api/media/:filename', async (req, res) => {
    try {
      const filename = String(req.params.filename ?? '').trim();
      if (!verifySignedMediaRequest(filename, req.query.exp, req.query.sig)) {
        res.status(403).json({
          error: 'غير مصرّح بتنزيل هذا الملف أو انتهت صلاحية الرابط الموقّع.',
        });
        return;
      }
      const blob = await getMediaBlob(filename);
      if (!blob) {
        res.status(404).json({ error: 'الملف المطلوب غير موجود.' });
        return;
      }
      res.setHeader('Content-Type', blob.mimeType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.send(blob.data);
    } catch {
      res.status(500).json({ error: 'تعذّر قراءة ملف الوسائط.' });
    }
  });

  app.get('/api/health', async (req, res) => {
    const runDeepCheck = req.query.deep === '1' || req.query.deep === 'true';
    const liveCheck = runDeepCheck ? await verifySupabaseLiveConnection() : undefined;
    const storage = getStorageRuntimeInfo();
    res.json({
      ok: true,
      model: NANO_BANANA_3_MODEL,
      hasApiKey: isGeminiConfigured(),
      stripeConfigured: Boolean(getStripeClient()),
      database: storage.engine,
      storage,
      ...(liveCheck ? { liveCheck } : {}),
    });
  });

  app.get('/api/config/payments', (_req, res) => {
    res.json({
      stripeConfigured: Boolean(getStripeClient()),
      geminiConfigured: isGeminiConfigured(),
      storage: getStorageRuntimeInfo(),
      currencies: MARKET_CURRENCIES,
    });
  });

  // --- PARENT PROFILE & SERVER-SIDE EXPERIENCE LIBRARY (NEVER EXPOSES accessToken IN LISTS) ---
  const handleGetProfile: express.RequestHandler = async (req, res) => {
    const profileKey = extractProfileKeyFromReq(req);
    if (!profileKey) {
      res.status(400).json({ error: 'مفتاح الجلسة غير صالح.' });
      return;
    }
    try {
      const keyHash = hashProfileKey(profileKey);
      const profile = await getParentProfileByHash(keyHash);
      const experiences = await listRedactedExperiencesByProfileHash(keyHash);
      res.json({
        profile: profile?.child ? signChildProfileMediaUrls(profile.child) : null,
        prepaidCredits: profile?.prepaidCredits ?? 0,
        experiences: experiences.map((e) => signExperienceMediaUrls(e)),
      });
    } catch (err) {
      console.error('GET /api/profile error:', err instanceof Error ? err.message : err);
      res.status(500).json({ error: 'تعذّر تحميل بيانات الحساب حالياً.' });
    }
  };

  const handlePutProfile: express.RequestHandler = async (req, res) => {
    const profileKey = extractProfileKeyFromReq(req);
    if (!profileKey) {
      res.status(400).json({ error: 'مفتاح الجلسة غير صالح.' });
      return;
    }
    const child = sanitizeChildProfile((req.body ?? {}).child);
    if (child.name.length < 2) {
      res.status(400).json({ error: 'اسم الطفل مطلوب (حرفان على الأقل).' });
      return;
    }
    try {
      const keyHash = hashProfileKey(profileKey);
      const saved = await upsertParentProfileByHash(keyHash, child);
      res.json({
        profile: signChildProfileMediaUrls(saved.child),
        prepaidCredits: saved.prepaidCredits,
      });
    } catch (err) {
      console.error('PUT /api/profile error:', err instanceof Error ? err.message : err);
      res.status(500).json({ error: 'تعذّر حفظ بيانات الطفل حالياً.' });
    }
  };

  app.get('/api/profile', handleGetProfile);
  app.put('/api/profile', handlePutProfile);
  // Keep legacy route path hardened (requires strong key & returns strictly redacted list without accessToken)
  app.get('/api/profile/:profileKey', handleGetProfile);
  app.put('/api/profile/:profileKey', handlePutProfile);

  // --- REAL CHECKOUT (STRIPE + VERIFIED CREDITS + TRANSPARENT PREVIEW MODE) ---
  app.post('/api/checkout/create-session', async (req, res) => {
    const body = (req.body ?? {}) as {
      profileKey?: string;
      productId?: ProductTemplateId;
      offerId?: OfferTierId;
      currency?: MarketCurrencyId;
      child?: Partial<ChildProfile>;
      learningGoal?: string;
      autoGenerateChildScenes?: boolean;
      usePrepaidCredit?: boolean;
    };

    const profileKey = extractProfileKeyFromReq(req, body.profileKey);
    if (!profileKey) {
      res.status(400).json({ error: 'مفتاح الجلسة المشفّر غير صالح؛ يرجى تحديث الصفحة.' });
      return;
    }
    const profileKeyHash = hashProfileKey(profileKey);
    const product = getProductById((body.productId ?? 'golden-apple') as ProductTemplateId);
    const offer = getOfferById((body.offerId ?? 'story_plus_game') as OfferTierId);
    const currency = getCurrencyById(body.currency);
    const child = sanitizeChildProfile(body.child);
    const learningGoal = String(body.learningGoal ?? product.defaultGoalAr).trim();
    const autoGenerateChildScenes =
      typeof body.autoGenerateChildScenes === 'boolean'
        ? body.autoGenerateChildScenes
        : Boolean(child.hasCharacter25d);

    const validation = validateExperienceOrder({
      childName: child.name,
      childAge: child.age,
      learningGoal,
    });
    if (!validation.valid) {
      res.status(400).json({ error: validation.errorAr ?? 'بيانات الطلب غير مكتملة.' });
      return;
    }

    // 1) Prepaid credit redemption (verified strictly against server DB balance)
    if (body.usePrepaidCredit) {
      const existingProfile = await getParentProfileByHash(profileKeyHash);
      if (!existingProfile || existingProfile.prepaidCredits <= 0) {
        res.status(400).json({ error: 'لا يوجد رصيد مسبق كافٍ لهذا الحساب.' });
        return;
      }

      const order: StoredOrder = {
        id: generateSecureId('ORD', 4),
        profileKeyHash,
        productId: product.id,
        offerId: 'story_plus_game',
        currency: currency.id,
        amountMinor: 0,
        amountFormatted: 'من الرصيد المسبق',
        paymentProvider: 'credit',
        paymentStatus: 'pending',
        draftPayload: {
          productId: product.id,
          offerId: 'story_plus_game',
          currency: currency.id,
          child,
          learningGoal,
          autoGenerateChildScenes,
        },
        createdAt: new Date().toISOString(),
      };
      await createOrderRecord(order);
      const experience = await fulfillOrderIntoExperience(order, 'credit_redeemed');
      const updatedProfile = await getParentProfileByHash(profileKeyHash);
      res.json({
        mode: 'fulfilled',
        orderId: order.id,
        experience: signExperienceMediaUrls(experience),
        prepaidCredits: updatedProfile?.prepaidCredits ?? 0,
      });
      return;
    }

    const authoritativePrice = getOfferPriceForCurrency(offer.id, currency.id);
    const order: StoredOrder = {
      id: generateSecureId('ORD', 4),
      profileKeyHash,
      productId: product.id,
      offerId: offer.id,
      currency: currency.id,
      amountMinor: authoritativePrice.minorUnits,
      amountFormatted: authoritativePrice.formattedAr,
      paymentProvider: getStripeClient() ? 'stripe' : 'demo_preview',
      paymentStatus: 'pending',
      draftPayload: {
        productId: product.id,
        offerId: offer.id,
        currency: currency.id,
        child,
        learningGoal,
        autoGenerateChildScenes,
      },
      createdAt: new Date().toISOString(),
    };
    await createOrderRecord(order);

    const stripe = getStripeClient();
    if (!stripe) {
      // Honest response: NEVER pretend Stripe charged a card when STRIPE_SECRET_KEY is not set
      res.json({
        mode: 'stripe_unconfigured',
        orderId: order.id,
        amountFormatted: authoritativePrice.formattedAr,
        messageAr:
          'بوابة الدفع الحقيقية (Stripe Checkout) مربوطة وجاهزة، لكن مفتاح STRIPE_SECRET_KEY غير مضاف بعد في Settings > Secrets. يمكنك تشغيل طلب تجريبي في وضع المعاينة لاختبار توليد التجربة وحفظها في قاعدة البيانات.',
      });
      return;
    }

    try {
      const baseUrl = getPublicBaseUrl(req);
      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        client_reference_id: order.id,
        metadata: {
          orderId: order.id,
          productId: product.id,
          offerId: offer.id,
        },
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: currency.stripeCurrency,
              unit_amount: authoritativePrice.minorUnits,
              product_data: {
                name: `${offer.titleAr} — ${product.defaultTitleAr} (${child.name})`,
                description: learningGoal.slice(0, 160),
              },
            },
          },
        ],
        success_url: `${baseUrl}/?page=story-product&checkout=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${baseUrl}/?page=story-product&checkout=cancelled`,
      });

      await updateOrderStripeSession(order.id, session.id);
      res.json({
        mode: 'stripe',
        checkoutUrl: session.url,
        orderId: order.id,
      });
    } catch (err) {
      res.status(502).json({
        error: `تعذّر إنشاء جلسة الدفع عبر Stripe: ${err instanceof Error ? err.message : 'خطأ غير متوقع'}`,
      });
    }
  });

  // Explicit preview-mode fulfillment (ONLY permitted when STRIPE_SECRET_KEY is unset AND caller owns the order)
  app.post('/api/checkout/demo-fulfill', async (req, res) => {
    if (getStripeClient()) {
      res.status(403).json({
        error: 'الدفع التجريبي معطّل لأن بوابة Stripe الحقيقية مفعّلة.',
      });
      return;
    }
    const orderId = String((req.body ?? {}).orderId ?? '').trim();
    const order = await getOrderById(orderId);
    if (!order) {
      res.status(404).json({ error: 'لم يتم العثور على الطلب المحدد.' });
      return;
    }
    const callerProfileKey = extractProfileKeyFromReq(req, (req.body ?? {}).profileKey);
    if (!callerProfileKey || hashProfileKey(callerProfileKey) !== order.profileKeyHash) {
      res.status(403).json({ error: 'غير مصرّح بتنفيذ هذا الطلب.' });
      return;
    }

    const experience = await fulfillOrderIntoExperience(order, 'demo_preview');
    const updatedProfile = await getParentProfileByHash(order.profileKeyHash);
    res.json({
      mode: 'fulfilled',
      orderId: order.id,
      experience: signExperienceMediaUrls(experience),
      prepaidCredits: updatedProfile?.prepaidCredits ?? 0,
    });
  });

  // Verify real Stripe Checkout session upon return
  app.post('/api/checkout/verify-session', async (req, res) => {
    const stripe = getStripeClient();
    const sessionId = String((req.body ?? {}).sessionId ?? '').trim();
    if (!stripe || !sessionId) {
      res.status(400).json({ error: 'تعذّر التحقق من جلسة الدفع.' });
      return;
    }

    try {
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      if (session.payment_status !== 'paid') {
        res.status(402).json({ error: 'لم يكتمل الدفع بعد في جلسة Stripe.' });
        return;
      }

      const order = await getOrderByStripeSession(session.id);
      if (!order) {
        res.status(404).json({ error: 'لم يتم العثور على الطلب المرتبط بهذه الجلسة.' });
        return;
      }

      if (order.draftPayload.upgradeExperienceId) {
        const target = await getExperienceByIdRaw(order.draftPayload.upgradeExperienceId);
        if (!target) {
          res.status(404).json({ error: 'التجربة المطلوب ترقيتها غير موجودة.' });
          return;
        }
        const upgraded = await updateExperienceAssets(
          target.id,
          { token: target.accessToken },
          {
            includesGame: true,
            offerId: 'story_plus_game',
          },
        );
        await markOrderFulfilled(order.id, target.id);
        const profile = await getParentProfileByHash(order.profileKeyHash);
        res.json({
          experience: upgraded ? signExperienceMediaUrls(upgraded) : null,
          prepaidCredits: profile?.prepaidCredits ?? 0,
        });
        return;
      }

      const experience = await fulfillOrderIntoExperience(order, 'paid');
      const profile = await getParentProfileByHash(order.profileKeyHash);
      res.json({
        experience: signExperienceMediaUrls(experience),
        prepaidCredits: profile?.prepaidCredits ?? 0,
      });
    } catch (err) {
      res.status(502).json({
        error: `تعذّر التحقق من الدفع: ${err instanceof Error ? err.message : 'خطأ غير متوقع'}`,
      });
    }
  });

  // --- CROSS-DEVICE PERMANENT EXPERIENCE ACCESS (BY TOKEN OR OWNER X-Profile-Key) ---
  app.get('/api/experiences/:id', async (req, res) => {
    const id = String(req.params.id ?? '').trim();
    const creds = extractAuthCreds(req);
    const experience = await getExperienceAuthorized(id, creds);
    if (!experience) {
      res.status(404).json({
        error: 'لم يتم العثور على هذه التجربة أو أن رابط الوصول الخاص غير صحيح.',
      });
      return;
    }
    res.json({ experience: signExperienceMediaUrls(redactExperienceForList(experience)) });
  });

  // Explicit share-link retrieval: ONLY returns tokenized URL when requested by owner or valid token holder
  app.post('/api/experiences/:id/share-link', async (req, res) => {
    const id = String(req.params.id ?? '').trim();
    const creds = extractAuthCreds(req, (req.body ?? {}).token);
    const experience = await getExperienceAuthorized(id, creds);
    if (!experience) {
      res.status(403).json({ error: 'غير مصرّح بالحصول على رابط مشاركة هذه التجربة.' });
      return;
    }
    res.json({ shareUrlPath: experience.shareUrlPath });
  });

  app.patch('/api/experiences/:id', async (req, res) => {
    const id = String(req.params.id ?? '').trim();
    const body = (req.body ?? {}) as {
      token?: string;
      completedStory?: boolean;
      completedGame?: boolean;
      gameScore?: number;
      gameMaxScore?: number;
      chosenStoryBranch?: 'a' | 'b';
    };
    const creds = extractAuthCreds(req, body.token);
    const updated = await updateExperienceProgress(id, creds, {
      completedStory: body.completedStory,
      completedGame: body.completedGame,
      gameScore: body.gameScore,
      gameMaxScore: body.gameMaxScore,
      chosenStoryBranch:
        body.chosenStoryBranch === 'a' || body.chosenStoryBranch === 'b'
          ? body.chosenStoryBranch
          : undefined,
    });
    if (!updated) {
      res.status(403).json({ error: 'تعذّر تحديث التقدّم: رابط الوصول غير صالح.' });
      return;
    }
    res.json({ experience: signExperienceMediaUrls(redactExperienceForList(updated)) });
  });

  // Retry custom AI story generation if an experience previously fell back due to timeout/error
  app.post('/api/experiences/:id/regenerate-story', async (req, res) => {
    const id = String(req.params.id ?? '').trim();
    const body = (req.body ?? {}) as { token?: string };
    const creds = extractAuthCreds(req, body.token);
    const existing = await getExperienceAuthorized(id, creds);
    if (!existing) {
      res.status(403).json({ error: 'رابط الوصول غير صالح.' });
      return;
    }

    try {
      const aiBundle = await Promise.race([
        generateCustomStoryAndGameAI({
          productId: existing.productId,
          child: existing.child,
          learningGoal: existing.learningGoalAr,
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('AI_STORY_TIMEOUT')), AI_CUSTOM_STORY_TIMEOUT_MS),
        ),
      ]);

      const updated = await replaceExperienceStoryContent(existing.id, creds, {
        titleAr: aiBundle.titleAr,
        storyPages: aiBundle.storyPages,
        customScenarios: aiBundle.customScenarios,
        parentSummary: aiBundle.parentSummary,
        storySource: 'ai',
        storySourceNoteAr: null,
      });
      res.json({
        experience: updated ? signExperienceMediaUrls(redactExperienceForList(updated)) : null,
      });
    } catch (err) {
      const mapped = mapGeminiErrorToArabic(err);
      res.status(mapped.status).json({ error: mapped.messageAr });
    }
  });

  app.post('/api/experiences/:id/upgrade-game', async (req, res) => {
    const id = String(req.params.id ?? '').trim();
    const body = (req.body ?? {}) as { token?: string; currency?: MarketCurrencyId };
    const creds = extractAuthCreds(req, body.token);
    const existing = await getExperienceAuthorized(id, creds);
    if (!existing) {
      res.status(403).json({ error: 'رابط الوصول غير صالح.' });
      return;
    }
    if (existing.includesGame) {
      res.json({
        mode: 'fulfilled',
        experience: signExperienceMediaUrls(redactExperienceForList(existing)),
      });
      return;
    }

    const currency = getCurrencyById(body.currency ?? existing.currency);
    const upgradePrice = currency.upgradeGamePrice;
    const stripe = getStripeClient();

    if (!stripe) {
      const upgraded = await updateExperienceAssets(existing.id, creds, {
        includesGame: true,
        offerId: 'story_plus_game',
      });
      res.json({
        mode: 'demo_upgraded',
        experience: upgraded ? signExperienceMediaUrls(redactExperienceForList(upgraded)) : null,
      });
      return;
    }

    const order: StoredOrder = {
      id: generateSecureId('UPG', 4),
      profileKeyHash: existing.profileKey ?? hashProfileKey(generateAccessToken()),
      productId: existing.productId,
      offerId: 'story_plus_game',
      currency: currency.id,
      amountMinor: upgradePrice.minorUnits,
      amountFormatted: upgradePrice.formattedAr,
      paymentProvider: 'stripe',
      paymentStatus: 'pending',
      draftPayload: {
        productId: existing.productId,
        offerId: 'story_plus_game',
        currency: currency.id,
        child: existing.child,
        learningGoal: existing.learningGoalAr,
        upgradeExperienceId: existing.id,
      },
      createdAt: new Date().toISOString(),
    };
    await createOrderRecord(order);

    const baseUrl = getPublicBaseUrl(req);
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      client_reference_id: order.id,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: currency.stripeCurrency,
            unit_amount: upgradePrice.minorUnits,
            product_data: {
              name: `إضافة اللعبة التعليمية — ${existing.titleAr}`,
            },
          },
        },
      ],
      success_url: `${baseUrl}/?page=story-product&checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl}${existing.shareUrlPath}`,
    });
    await updateOrderStripeSession(order.id, session.id);
    res.json({ mode: 'stripe', checkoutUrl: session.url });
  });

  // --- REAL PHOTO-TO-2.5D CHARACTER TRANSFORMATION ---
  app.post('/api/ai/transform-character', async (req, res) => {
    const body = (req.body ?? {}) as {
      photoDataUrl?: string;
      childName?: string;
      childAge?: number;
      childGender?: 'boy' | 'girl';
    };

    if (!body.photoDataUrl || !body.photoDataUrl.startsWith('data:image/')) {
      res.status(400).json({ error: 'يرجى رفع صورة صالحة أولاً قبل تحويلها لشخصية 2.5D.' });
      return;
    }

    try {
      const result = await transformChildPhotoTo25DAI({
        photoDataUrl: body.photoDataUrl,
        childName: String(body.childName ?? 'child').trim() || 'child',
        childAge: Number(body.childAge) || 7,
        childGender: body.childGender === 'girl' ? 'girl' : 'boy',
      });
      res.json({
        ...result,
        character25dUrl: signMediaUrl(result.character25dUrl),
      });
    } catch (err) {
      const mapped = mapGeminiErrorToArabic(err);
      res.status(mapped.status).json({ error: mapped.messageAr });
    }
  });

  // --- REAL CHILD-IN-SCENE ILLUSTRATION FOR A STORY PAGE (STORED PERMANENTLY IN DB) ---
  app.post('/api/experiences/:id/generate-scene', async (req, res) => {
    const id = String(req.params.id ?? '').trim();
    const body = (req.body ?? {}) as { token?: string; pageNumber?: number };
    const creds = extractAuthCreds(req, body.token);
    const existing = await getExperienceAuthorized(id, creds);
    if (!existing) {
      res.status(403).json({ error: 'رابط الوصول غير صالح.' });
      return;
    }

    const pageNum = Math.min(4, Math.max(1, Number(body.pageNumber) || 1));
    const page = existing.storyPages.find((p) => p.pageNumber === pageNum) ?? existing.storyPages[0];
    if (!page) {
      res.status(404).json({ error: 'الصفحة غير موجودة.' });
      return;
    }

    try {
      const result = await generateSceneWithChildCharacterAI({
        experienceId: existing.id,
        pageNumber: page.pageNumber,
        scenePromptEn: page.scenePromptEn,
        child: existing.child,
      });

      const updated = await updateExperienceAssets(existing.id, creds, {
        pageSceneUrls: { [String(page.pageNumber)]: result.sceneUrl },
      });
      res.json({
        sceneUrl: signMediaUrl(result.sceneUrl),
        model: result.model,
        experience: updated ? signExperienceMediaUrls(redactExperienceForList(updated)) : null,
      });
    } catch (err) {
      const mapped = mapGeminiErrorToArabic(err);
      res.status(mapped.status).json({ error: mapped.messageAr });
    }
  });

  // --- SAVED STUDIO-QUALITY ARABIC NARRATION WAV AUDIO PER EXPERIENCE PAGE ---
  app.post('/api/experiences/:id/audio', async (req, res) => {
    const id = String(req.params.id ?? '').trim();
    const body = (req.body ?? {}) as { token?: string; pageNumber?: number; textOverride?: string };
    const creds = extractAuthCreds(req, body.token);
    const existing = await getExperienceAuthorized(id, creds);
    if (!existing) {
      res.status(403).json({ error: 'رابط الوصول غير صالح.' });
      return;
    }

    const pageNum = Math.min(4, Math.max(1, Number(body.pageNumber) || 1));
    const existingAudio = existing.pageAudioUrls[String(pageNum)];
    if (existingAudio) {
      res.json({
        audioUrl: signMediaUrl(existingAudio),
        cached: true,
        experience: signExperienceMediaUrls(redactExperienceForList(existing)),
      });
      return;
    }

    const page = existing.storyPages.find((p) => p.pageNumber === pageNum) ?? existing.storyPages[0];
    const narrationText =
      (body.textOverride && body.textOverride.trim()) ||
      `${page.headingAr}. ${page.bodyAr}`;

    try {
      const result = await generateSavedArabicNarrationAI({
        cachePrefix: `audio_${existing.id}_p${pageNum}`,
        textAr: narrationText,
      });
      const updated = await updateExperienceAssets(existing.id, creds, {
        pageAudioUrls: { [String(pageNum)]: result.audioUrl },
      });
      res.json({
        audioUrl: signMediaUrl(result.audioUrl),
        cached: false,
        experience: updated ? signExperienceMediaUrls(redactExperienceForList(updated)) : null,
      });
    } catch (err) {
      const mapped = mapGeminiErrorToArabic(err);
      res.status(mapped.status).json({ error: mapped.messageAr });
    }
  });

  // --- FREE LIVE PREVIEW AUDIO (SERVER GEMINI TTS) ---
  app.post('/api/ai/narrate-preview', async (req, res) => {
    const text = String((req.body ?? {}).text ?? '').trim();
    if (text.length < 5 || text.length > 900) {
      res.status(400).json({ error: 'نص المعاينة الصوتية غير صالح.' });
      return;
    }
    try {
      const result = await generateSavedArabicNarrationAI({
        cachePrefix: 'preview_audio',
        textAr: text,
      });
      res.json({
        ...result,
        audioUrl: signMediaUrl(result.audioUrl),
      });
    } catch (err) {
      const mapped = mapGeminiErrorToArabic(err);
      res.status(mapped.status).json({ error: mapped.messageAr });
    }
  });

  // --- EXISTING STUDIO ROUTES (PRESERVED) ---
  app.post('/api/generate-character', async (req, res) => {
    const body = (req.body ?? {}) as Partial<GenerationOptions>;
    const validation = validateGenerationRequest(body);

    if (!validation.valid) {
      res.status(400).json({ error: validation.errorAr ?? 'بيانات الطلب غير صالحة.' });
      return;
    }

    if (!isGeminiConfigured()) {
      res.status(403).json({
        error:
          'يتطلب نموذج Nano Banana 3 (gemini-nano-banana-3) مفتاح API مدفوعاً مفعّلاً في Settings > Secrets.',
      });
      return;
    }

    const options: GenerationOptions = {
      targetId: body.targetId!,
      artStyleId: body.artStyleId,
      expressionId: body.expressionId!,
      backgroundId: body.backgroundId!,
      resolution: body.resolution!,
      aspectRatio: body.aspectRatio!,
      customNote: body.customNote ?? '',
    };

    const promptUsed = buildNanoBananaPrompt(options);

    try {
      const ai = createGeminiClient();
      const response = await ai.models.generateContent({
        model: NANO_BANANA_3_MODEL,
        contents: { parts: [{ text: promptUsed }] },
        config: {
          imageConfig: {
            aspectRatio: options.aspectRatio,
            imageSize: options.resolution,
          },
        },
      });

      let imageUrl: string | null = null;
      const parts = response.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts) {
        if (part.thought) continue;
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType ?? 'image/png';
          imageUrl = `data:${mime};base64,${part.inlineData.data}`;
          break;
        }
      }

      if (!imageUrl) {
        res.status(502).json({
          error: 'لم يُرجع نموذج Nano Banana 3 بيانات صورة في الاستجابة.',
        });
        return;
      }

      res.json({
        imageUrl,
        promptUsed,
        model: NANO_BANANA_3_MODEL,
        resolution: options.resolution,
        aspectRatio: options.aspectRatio,
        createdAt: new Date().toISOString(),
      });
    } catch (err) {
      const mapped = mapGeminiErrorToArabic(err);
      res.status(mapped.status).json({ error: mapped.messageAr });
    }
  });

  app.post('/api/speak', async (req, res) => {
    const body = (req.body ?? {}) as { characterId?: CharacterId; text?: string };
    const validation = validateSpeakRequest(body);
    if (!validation.valid) {
      res.status(400).json({ error: validation.errorAr ?? 'بيانات النطق غير صالحة.' });
      return;
    }

    if (!isGeminiConfigured()) {
      res.status(403).json({
        error:
          'مفتاح Gemini API غير مهيّأ لتوليد الصوت الذكي. يمكنك إضافة المفتاح في Settings > Secrets.',
      });
      return;
    }

    const characterId = body.characterId as CharacterId;
    const text = (body.text ?? '').trim();
    const voiceProfile = CHARACTER_VOICE_PROFILES[characterId];

    try {
      const response = await ttsAi.models.generateContent({
        model: GEMINI_TTS_MODEL,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text,
                speechMetadata: {
                  style: voiceProfile.styleEn,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: voiceProfile.voiceName,
              },
            },
          },
        },
      });

      let base64Audio: string | undefined;
      let mimeType = 'audio/wav';
      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.inlineData?.data) {
          base64Audio = part.inlineData.data;
          if (part.inlineData.mimeType) mimeType = part.inlineData.mimeType;
          break;
        }
      }

      if (!base64Audio) {
        res.status(502).json({
          error: 'لم يُرجع نموذج الصوت بيانات صوتية.',
        });
        return;
      }

      res.json({
        audioDataUrl: `data:${mimeType};base64,${base64Audio}`,
        characterId,
        voiceName: voiceProfile.voiceName,
        model: GEMINI_TTS_MODEL,
      });
    } catch (err) {
      const mapped = mapGeminiErrorToArabic(err);
      res.status(mapped.status).json({ error: mapped.messageAr });
    }
  });

  return app;
}

async function startServer() {
  const app = createApiApp();

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

const isDirectEntry =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectEntry) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

