import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const NANO_BANANA_3_MODEL = 'gemini-nano-banana-3';
const GEMINI_TTS_MODEL = 'gemini-3.8-flash-lite-tts';

// speechMetadata and speechConfig require v1beta on @google/genai >= 3.0.0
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

function mapGeminiErrorToArabic(err: unknown): { status: number; messageAr: string } {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    lower.includes('api key not valid') ||
    lower.includes('403')
  ) {
    return {
      status: 403,
      messageAr:
        'تعذّر التحقق من مفتاح API المدفوع لنموذج Nano Banana 3. يرجى إضافة مفتاح API مفعّل عليه الفوترة من قائمة Settings > Secrets ثم إعادة المحاولة.',
    };
  }

  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      messageAr:
        'تم تجاوز الحصة المجانية أو أن نموذج Nano Banana 3 يتطلب مفتاح API مدفوعاً. يرجى اختيار مفتاح مفعّل عليه الفوترة في Settings > Secrets.',
    };
  }

  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      messageAr:
        'نموذج gemini-nano-banana-3 غير متاح لهذا المفتاح حالياً. تأكد من صلاحيات مفتاح API في Settings > Secrets.',
    };
  }

  return {
    status: 500,
    messageAr: `تعذّر توليد الصورة عبر Nano Banana 3 حالياً: ${raw || 'خطأ غير متوقع في الخادم.'}`,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      model: NANO_BANANA_3_MODEL,
      hasApiKey: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0),
    });
  });

  app.post('/api/generate-character', async (req, res) => {
    const body = (req.body ?? {}) as Partial<GenerationOptions>;
    const validation = validateGenerationRequest(body);

    if (!validation.valid) {
      res.status(400).json({ error: validation.errorAr ?? 'بيانات الطلب غير صالحة.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_API_KEY.trim()) {
      res.status(403).json({
        error:
          'يتطلب نموذج Nano Banana 3 (gemini-nano-banana-3) مفتاح API مدفوعاً مفعّلاً في Settings > Secrets. يمكنك نسخ البرومبت الجاهز أدناه أو إضافة المفتاح لإعادة التوليد المباشر.',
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
        contents: {
          parts: [{ text: promptUsed }],
        },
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
          error: 'لم يُرجع نموذج Nano Banana 3 بيانات صورة في الاستجابة. حاول تعديل الوصف وإعادة المحاولة.',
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

    if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_API_KEY.trim()) {
      res.status(403).json({
        error:
          'مفتاح Gemini API غير مهيّأ لتوليد الصوت الذكي. يمكنك اختيار «صوت المتصفح الفوري» أو إضافة المفتاح في Settings > Secrets.',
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
          if (part.inlineData.mimeType) {
            mimeType = part.inlineData.mimeType;
          }
          break;
        }
      }

      if (!base64Audio) {
        res.status(502).json({
          error: 'لم يُرجع نموذج الصوت بيانات صوتية. جرّب نصاً آخر أو بدّل إلى صوت المتصفح الفوري.',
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

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
