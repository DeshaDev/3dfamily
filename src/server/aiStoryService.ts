import fs from 'fs';
import path from 'path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  ChildProfile,
  CustomGameScenario,
  ParentSummaryPayload,
  PersonalizedStoryPage,
  ProductTemplateId,
} from '../lib/storyProductEngine.ts';
import { getMediaBlob, saveMediaBuffer, stripMediaSignature } from './database.ts';

const TEXT_STORY_MODEL = 'gemini-4-hydrogen';
const CHARACTER_25D_MODEL = 'gemini-nano-banana-3';
const SCENE_IMAGE_MODEL = 'gemini-3.1-flash-lite-image';
const ARABIC_TTS_MODEL = 'gemini-3.8-flash-lite-tts';

function getAiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const ttsClient = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
}

export interface GeneratedStoryBundle {
  titleAr: string;
  storyPages: PersonalizedStoryPage[];
  customScenarios: CustomGameScenario[];
  parentSummary: ParentSummaryPayload;
}

/**
 * Generates an original 4-page Arabic storybook + 4 tailored interactive game scenarios
 * strictly aligned with the parent's exact learning goal (scientific & pedagogical guardrails enforced).
 */
export async function generateCustomStoryAndGameAI(params: {
  productId: ProductTemplateId;
  child: ChildProfile;
  learningGoal: string;
}): Promise<GeneratedStoryBundle> {
  if (!isGeminiConfigured()) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }

  const ai = getAiClient();
  const genderLabel = params.child.gender === 'girl' ? 'بنت (مؤنث)' : 'ولد (مذكر)';

  const prompt = `
أنت مؤلف كتب أطفال وتربوي عربي محترف تكتب تجربة تعليمية مخصصة لمرة واحدة.
بيانات الطفل:
- الاسم: ${params.child.name}
- العمر: ${params.child.age} سنوات
- النوع النحوي (التزم بالتذكير أو التأنيث بدقة في كل فعل وضمير): ${genderLabel}
- اهتمامات الطفل لدمجها طبيعياً في الأحداث: ${params.child.interest}
- الهدف التربوي الذي طلبه ولي الأمر حرفياً: «${params.learningGoal}»

المطلوب إنتاج JSON مطابق للمخطط بالضبط مع الالتزام الصارم بالقواعد التالية:
1. القصة يجب أن تدور بالكامل حول الهدف المطلوب («${params.learningGoal}») — لا تستخدم قصة قوالب أخرى مثل التفاحة إذا كان الهدف مختلفاً!
2. اللغة العربية الفصحى البسيطة والدافئة المناسبة لعمر ${params.child.age} سنوات، بدون وعظ جاف.
3. الدقة العلمية والتربوية: لا تذكر أي ادعاءات طبية غير دقيقة (مثل ادعاء أن فاكهة معينة تشفي الأمراض أو تقوي المناعة ضد البرد)، بل قدّم معلومات متوازنة وصحيحة.
4. فصل ملاحظات ولي الأمر: نص الصفحة (bodyAr) مخصص للطفل فقط ولا يحتوي أي ملاحظات تصميمية؛ ضع الملاحظة التربوية في الحقل المنفصل parentDesignNoteAr.
5. الصفحة ٣ يجب أن تحتوي خيارين عمليين (choices) بـ id = "a" و id = "b"، وكل خيار يملك branchEndingAr يناسب نهاية الصفحة ٤.
6. أنشئ ٤ مواقف تفاعلية (customScenarios) قصيرة وواقعية من حياة الطفل اليومية حول الهدف نفسه («${params.learningGoal}»)، كل موقف له خياران واضحان (أحدهما isBest: true والآخر isBest: false) مع تغذية راجعة مشجعة.
7. في assessmentDisclaimerAr، وضّح لولي الأمر بأمانة أن نتيجة اللعبة تعكس إجابات الطفل على مواقف افتراضية لفتح الحوار وليست قياساً لسلوكه الواقعي.
8. لكل صفحة، اكتب scenePromptEn بالإنجليزية يصف مشهداً بصرياً مختلفاً تماماً (warm boutique 2.5D storybook illustration, no text) يظهر فيه بطل القصة في الحدث المحدد لتلك الصفحة.
`;

  const response = await ai.models.generateContent({
    model: TEXT_STORY_MODEL,
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          titleAr: { type: Type.STRING },
          storyPages: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                pageNumber: { type: Type.INTEGER },
                headingAr: { type: Type.STRING },
                bodyAr: { type: Type.STRING },
                parentDesignNoteAr: { type: Type.STRING },
                scenePromptEn: { type: Type.STRING },
                choices: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      labelAr: { type: Type.STRING },
                      outcomeLineAr: { type: Type.STRING },
                      branchEndingAr: { type: Type.STRING },
                    },
                    required: ['id', 'labelAr', 'outcomeLineAr', 'branchEndingAr'],
                  },
                },
              },
              required: ['pageNumber', 'headingAr', 'bodyAr', 'parentDesignNoteAr', 'scenePromptEn'],
            },
          },
          customScenarios: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                situationAr: { type: Type.STRING },
                options: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      labelAr: { type: Type.STRING },
                      isBest: { type: Type.BOOLEAN },
                      feedbackAr: { type: Type.STRING },
                    },
                    required: ['id', 'labelAr', 'isBest', 'feedbackAr'],
                  },
                },
              },
              required: ['id', 'situationAr', 'options'],
            },
          },
          parentSummary: {
            type: Type.OBJECT,
            properties: {
              summaryAr: { type: Type.STRING },
              dinnerPromptsAr: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              assessmentDisclaimerAr: { type: Type.STRING },
            },
            required: ['summaryAr', 'dinnerPromptsAr', 'assessmentDisclaimerAr'],
          },
        },
        required: ['titleAr', 'storyPages', 'customScenarios', 'parentSummary'],
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  const parsed = JSON.parse(rawText) as GeneratedStoryBundle;
  if (!Array.isArray(parsed.storyPages) || parsed.storyPages.length < 4) {
    throw new Error('INVALID_STORY_OUTPUT');
  }

  // Normalize page numbers and ensure Page 3 choice IDs are strictly 'a' | 'b'
  const normalizedPages: PersonalizedStoryPage[] = parsed.storyPages.slice(0, 4).map((p, idx) => {
    const pageNumber = idx + 1;
    const normalizedChoices =
      pageNumber === 3 && Array.isArray(p.choices) && p.choices.length >= 2
        ? ([
            {
              id: 'a' as const,
              labelAr: String(p.choices[0].labelAr),
              outcomeLineAr: String(p.choices[0].outcomeLineAr),
              branchEndingAr: String(p.choices[0].branchEndingAr ?? ''),
            },
            {
              id: 'b' as const,
              labelAr: String(p.choices[1].labelAr),
              outcomeLineAr: String(p.choices[1].outcomeLineAr),
              branchEndingAr: String(p.choices[1].branchEndingAr ?? ''),
            },
          ] as const)
        : undefined;

    return {
      pageNumber,
      headingAr: String(p.headingAr),
      bodyAr: String(p.bodyAr),
      parentDesignNoteAr: String(p.parentDesignNoteAr || ''),
      scenePromptEn: String(p.scenePromptEn || ''),
      choices: normalizedChoices,
    };
  });

  const normalizedScenarios: CustomGameScenario[] = (parsed.customScenarios ?? [])
    .slice(0, 4)
    .map((s, idx) => ({
      id: String(s.id || `ai-sc-${idx + 1}`),
      situationAr: String(s.situationAr),
      options: (s.options ?? []).slice(0, 2).map((o, oIdx) => ({
        id: String(o.id || `opt-${oIdx + 1}`),
        labelAr: String(o.labelAr),
        isBest: Boolean(o.isBest),
        feedbackAr: String(o.feedbackAr),
      })),
    }));

  return {
    titleAr: String(parsed.titleAr),
    storyPages: normalizedPages,
    customScenarios: normalizedScenarios,
    parentSummary: {
      summaryAr: String(parsed.parentSummary?.summaryAr || ''),
      dinnerPromptsAr: (parsed.parentSummary?.dinnerPromptsAr ?? []).slice(0, 3).map(String),
      assessmentDisclaimerAr:
        String(parsed.parentSummary?.assessmentDisclaimerAr || '') ||
        'تعكس درجة اللعبة إجابات الطفل عن مواقف افتراضية داخل النشاط ولا تُعدّ قياساً مباشراً لسلوكه الواقعي.',
    },
  };
}

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(
    dataUrl.trim(),
  );
  if (!match) return null;
  const mime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  return { mimeType: mime, data: match[2] };
}

/**
 * Loads an image from either a data URL, `/api/media/...` (stored in DB), or workspace local asset path
 * so it can be passed as inlineData reference to Gemini image generation.
 */
export async function loadReferenceImageForAI(
  imageUrl: string,
): Promise<{ mimeType: string; data: string } | null> {
  if (!imageUrl) return null;
  if (imageUrl.startsWith('data:image/')) {
    return parseDataUrl(imageUrl);
  }

  if (imageUrl.startsWith('/api/media/')) {
    const canonical = stripMediaSignature(imageUrl);
    const filename = canonical.slice('/api/media/'.length);
    const blob = await getMediaBlob(filename);
    if (!blob) return null;
    return { mimeType: blob.mimeType, data: blob.data.toString('base64') };
  }

  let filePath: string | null = null;
  if (imageUrl.startsWith('/src/assets/') || imageUrl.startsWith('/assets/')) {
    const rel = imageUrl.startsWith('/assets/') ? `public${imageUrl}` : imageUrl.slice(1);
    const base = path.resolve(process.cwd());
    const resolved = path.resolve(base, rel);
    if (resolved.startsWith(base + path.sep) && fs.existsSync(resolved)) {
      filePath = resolved;
    }
  }

  if (!filePath) return null;
  const buf = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const mimeType =
    ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  return { mimeType, data: buf.toString('base64') };
}

/**
 * Genuine photo-to-2.5D character transformation using Gemini Nano Banana 3.
 * Preserves the child's exact facial likeness, hair, expression, and clothing palette in warm 2.5D storybook style.
 */
export async function transformChildPhotoTo25DAI(params: {
  photoDataUrl: string;
  childName: string;
  childAge: number;
  childGender: 'boy' | 'girl';
}): Promise<{ character25dUrl: string; model: string }> {
  if (!isGeminiConfigured()) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  const parsed = parseDataUrl(params.photoDataUrl);
  if (!parsed) {
    throw new Error('INVALID_IMAGE_DATA');
  }

  const ai = getAiClient();
  const genderEn = params.childGender === 'girl' ? 'girl' : 'boy';
  const prompt = `Transform the child in this reference photo into a faithful, highly recognizable 2.5D Pixar/boutique children's picture-book character portrait (full-body standing pose, friendly warm smile). Preserve the EXACT facial features, eyebrows, eyes, nose, skin tone, hairstyle, hair texture, and age (${params.childAge}-year-old Arab ${genderEn}) with 100% likeness. Dress them neatly in colorful casual children's storybook clothing inspired by their photo. Place them centered on a clean pure white studio background (#FFFFFF) with soft warm studio lighting, crisp painterly 2.5D storybook shading, no text, no watermark, no frame.`;

  const response = await ai.models.generateContent({
    model: CHARACTER_25D_MODEL,
    contents: {
      parts: [
        { inlineData: { mimeType: parsed.mimeType, data: parsed.data } },
        { text: prompt },
      ],
    },
    config: {
      imageConfig: {
        aspectRatio: '1:1',
        imageSize: '1K',
      },
    },
  });

  for (const part of response.candidates?.[0]?.content?.parts ?? []) {
    if (part.thought) continue;
    if (part.inlineData?.data) {
      const mime = part.inlineData.mimeType ?? 'image/png';
      const ext = mime.includes('jpeg') ? 'jpg' : mime.includes('webp') ? 'webp' : 'png';
      const buffer = Buffer.from(part.inlineData.data, 'base64');
      const savedUrl = await saveMediaBuffer(`char25d_${params.childName}`, ext, buffer);
      return { character25dUrl: savedUrl, model: CHARACTER_25D_MODEL };
    }
  }

  throw new Error('NO_IMAGE_RETURNED');
}

/**
 * Generates an illustrated storybook scene for a specific page WITH the child's actual character
 * integrated naturally as the protagonist inside the scene!
 */
export async function generateSceneWithChildCharacterAI(params: {
  experienceId: string;
  pageNumber: number;
  scenePromptEn: string;
  child: ChildProfile;
}): Promise<{ sceneUrl: string; model: string }> {
  if (!isGeminiConfigured()) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }

  const refUrl = params.child.character25dUrl || params.child.avatarUrl;
  const refImage = await loadReferenceImageForAI(refUrl);
  const ai = getAiClient();

  const genderEn = params.child.gender === 'girl' ? 'girl' : 'boy';
  const textPrompt = refImage
    ? `Create a warm, rich boutique 2.5D illustrated children's picture-book scene (4:3 horizontal spread). Feature the EXACT child character shown in the reference image (${params.child.age}-year-old Arab ${genderEn}) as the main hero naturally integrated into this scene — keeping their exact face, hairstyle, skin tone, and outfit consistent. Scene action: ${params.scenePromptEn}. Soft painterly gouache and 2.5D depth lighting, warm storybook color palette, no text, no watermark, no speech bubbles.`
    : `Create a warm, rich boutique 2.5D illustrated children's picture-book scene (4:3 horizontal spread) featuring a cheerful ${params.child.age}-year-old Arab ${genderEn} as the hero. Scene action: ${params.scenePromptEn}. Soft painterly gouache and 2.5D lighting, no text, no watermark.`;

  const parts: Array<{ inlineData?: { mimeType: string; data: string }; text?: string }> = [];
  if (refImage) {
    parts.push({ inlineData: { mimeType: refImage.mimeType, data: refImage.data } });
  }
  parts.push({ text: textPrompt });

  const response = await ai.models.generateContent({
    model: SCENE_IMAGE_MODEL,
    contents: { parts },
    config: {
      imageConfig: {
        aspectRatio: '4:3',
      },
    },
  });

  for (const part of response.candidates?.[0]?.content?.parts ?? []) {
    if (part.thought) continue;
    if (part.inlineData?.data) {
      const mime = part.inlineData.mimeType ?? 'image/png';
      const ext = mime.includes('jpeg') ? 'jpg' : mime.includes('webp') ? 'webp' : 'png';
      const buffer = Buffer.from(part.inlineData.data, 'base64');
      const savedUrl = await saveMediaBuffer(
        `scene_${params.experienceId}_p${params.pageNumber}`,
        ext,
        buffer,
      );
      return { sceneUrl: savedUrl, model: SCENE_IMAGE_MODEL };
    }
  }

  throw new Error('NO_SCENE_IMAGE_RETURNED');
}

/**
 * Generates high-quality natural Arabic storybook narration WAV audio via Gemini TTS
 * and saves it to disk so every device plays consistent studio narration.
 */
export async function generateSavedArabicNarrationAI(params: {
  cachePrefix: string;
  textAr: string;
}): Promise<{ audioUrl: string; model: string }> {
  if (!isGeminiConfigured()) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }

  const response = await ttsClient.models.generateContent({
    model: ARABIC_TTS_MODEL,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: params.textAr.trim().slice(0, 1200),
            speechMetadata: {
              style:
                'Warm, gentle, expressive Modern Standard Arabic children storybook narrator with clear articulation and calm engaging pace',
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
            voiceName: 'Kore',
          },
        },
      },
    },
  });

  for (const part of response.candidates?.[0]?.content?.parts ?? []) {
    if (part.inlineData?.data) {
      const wavBuffer = Buffer.from(part.inlineData.data, 'base64');
      const audioUrl = await saveMediaBuffer(params.cachePrefix, 'wav', wavBuffer);
      return { audioUrl, model: ARABIC_TTS_MODEL };
    }
  }

  throw new Error('NO_AUDIO_RETURNED');
}
