import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

// Shared server-side Gemini client for fast structured text & quiz generation
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client for Gemini 3.8 TTS (speechMetadata & speechConfig require v1beta)
const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const AGE_PROFILES: Record<string, { label: string; guidance: string; voice: string; voiceStyle: string }> = {
  kids: {
    label: 'Explorers (Ages 6–10)',
    guidance: 'Use warm, vivid, simple vocabulary suitable for children ages 6 to 10. Keep questions joyful, concrete, educational, and encouraging. Avoid obscure jargon.',
    voice: 'Puck',
    voiceStyle: 'Warm, cheerful, encouraging youth science museum host',
  },
  teens: {
    label: 'Scholars (Ages 11–17)',
    guidance: 'Use crisp, stimulating academic language for middle and high school students. Blend curriculum STEM, world history, literature, and modern culture with clever reasoning.',
    voice: 'Zephyr',
    voiceStyle: 'Energetic, sharp, engaging quiz show host',
  },
  adults: {
    label: 'Challengers (Ages 18–45)',
    guidance: 'Craft broadcast-quality, intellectually rich trivia with nuanced distractors, surprising connections, and crisp authoritative explanations.',
    voice: 'Kore',
    voiceStyle: 'Charismatic, articulate prime-time television quiz host',
  },
  seniors: {
    label: 'Masters (Ages 46+)',
    guidance: 'Use clear, dignified, richly contextual phrasing covering history, arts, science, geography, and classic culture. Avoid rushed slang; reward deep knowledge and wisdom.',
    voice: 'Charon',
    voiceStyle: 'Warm, cultured, distinguished studio quiz host with clear diction',
  },
};

const DIFFICULTY_LABELS: Record<number, string> = {
  1: 'Foundational (accessible entry-level facts and clear intuition)',
  2: 'Intermediate (solid general knowledge with thoughtful distractors)',
  3: 'Challenging (cross-disciplinary insight and specific detail)',
  4: 'Advanced (specialist depth and subtle distinctions)',
  5: 'Master (grandmaster-level trivia requiring deep synthesis)',
};

const quizResponseSchema = {
  type: Type.OBJECT,
  properties: {
    studioIntro: {
      type: Type.STRING,
      description: 'A charismatic 1-2 sentence welcome line from Nova the AI quiz host tailored to the topic, mode, and age group.',
    },
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          question: {
            type: Type.STRING,
            description: 'The quiz question prompt. Clear, self-contained, factually verified, and unique.',
          },
          options: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Exactly 4 distinct plausible answer choices.',
          },
          correctIndex: {
            type: Type.INTEGER,
            description: 'Zero-based index (0, 1, 2, or 3) of the single unambiguously correct answer.',
          },
          difficulty: {
            type: Type.INTEGER,
            description: 'Integer difficulty tier from 1 to 5.',
          },
          category: {
            type: Type.STRING,
            description: 'Concise subject sub-category (e.g., Astrophysics, Renaissance Art, Marine Biology).',
          },
          hint: {
            type: Type.STRING,
            description: 'A helpful 1-sentence clue from the host that nudges reasoning without revealing the exact word.',
          },
          explanation: {
            type: Type.STRING,
            description: 'A crisp 1-2 sentence explanation teaching why the correct answer is right.',
          },
          hostCorrect: {
            type: Type.STRING,
            description: 'Short, expressive 1-sentence host praise when the player gets it right.',
          },
          hostWrong: {
            type: Type.STRING,
            description: 'Short, warm 1-sentence host encouragement when the player misses it.',
          },
        },
        required: [
          'question',
          'options',
          'correctIndex',
          'difficulty',
          'category',
          'hint',
          'explanation',
          'hostCorrect',
          'hostWrong',
        ],
      },
    },
  },
  required: ['studioIntro', 'questions'],
};

const coachResponseSchema = {
  type: Type.OBJECT,
  properties: {
    headline: { type: Type.STRING, description: 'Encouraging 6-10 word coaching headline.' },
    summary: { type: Type.STRING, description: 'Two-sentence personalized synthesis of player strengths and growth edge.' },
    recommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          topic: { type: Type.STRING },
          reason: { type: Type.STRING },
          suggestedDifficulty: { type: Type.INTEGER },
        },
        required: ['topic', 'reason', 'suggestedDifficulty'],
      },
    },
  },
  required: ['headline', 'summary', 'recommendations'],
};

function sanitizeString(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen);
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`${label} timed out after ${Math.round(ms / 1000)}s`);
      (err as Error & { status?: number }).status = 504;
      reject(err);
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

function parseGeminiError(err: unknown): { status: number; message: string } {
  const fallback = { status: 500, message: 'Unable to generate quiz questions right now. Please try again.' };
  if (!err) return fallback;

  const errObj = err as { status?: number; code?: number; message?: string };
  let status = typeof errObj.status === 'number' ? errObj.status : typeof errObj.code === 'number' ? errObj.code : 500;
  let rawMessage = typeof errObj.message === 'string' ? errObj.message : String(err);

  // Unwrap nested JSON error blobs returned by @google/genai
  try {
    const parsed = JSON.parse(rawMessage);
    if (parsed?.error) {
      if (typeof parsed.error.code === 'number') status = parsed.error.code;
      if (typeof parsed.error.message === 'string') rawMessage = parsed.error.message;
    }
  } catch {
    // rawMessage is already plain text
  }

  if (status === 503 || /high demand|UNAVAILABLE/i.test(rawMessage)) {
    return {
      status: 503,
      message: 'The AI quiz service is experiencing temporary high demand. Please retry in a moment.',
    };
  }
  if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(rawMessage)) {
    return {
      status: 429,
      message: 'Quiz generation quota is temporarily saturated. Please wait a few seconds and try again.',
    };
  }
  if (status === 504 || /timed out/i.test(rawMessage)) {
    return {
      status: 504,
      message: 'The quiz engine took too long to respond. Please try launching again.',
    };
  }
  if (status === 400 || status === 403 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMessage)) {
    return {
      status,
      message: 'Gemini API access could not be verified. Check the API key in Settings > Secrets.',
    };
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage.slice(0, 220) || fallback.message,
  };
}

async function generateStructuredWithFallback(params: {
  prompt: string;
  systemInstruction: string;
  responseSchema: Record<string, unknown>;
  primaryTimeoutMs?: number;
  fallbackTimeoutMs?: number;
}) {
  const {
    prompt,
    systemInstruction,
    responseSchema,
    primaryTimeoutMs = 10000,
    fallbackTimeoutMs = 14000,
  } = params;

  try {
    const fastRes = await withTimeout(
      ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        },
      }),
      primaryTimeoutMs,
      'Fast Gemini model'
    );
    return { response: fastRes, modelUsed: 'gemini-3.1-flash-lite' };
  } catch (fastErr) {
    console.info(
      'Switching quiz request to gemini-4-hydrogen:',
      parseGeminiError(fastErr).message
    );
    const fallbackRes = await withTimeout(
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      }),
      fallbackTimeoutMs,
      'Secondary Gemini model'
    );
    return { response: fallbackRes, modelUsed: 'gemini-4-hydrogen' };
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', hasGeminiKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  // 1. Dynamic Quiz Generation Endpoint
  app.post('/api/quiz/generate', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({ error: 'Gemini API key is not configured on the server.' });
        return;
      }

      const topic = sanitizeString(req.body?.topic, 80, 'World Knowledge & Science');
      const ageGroup = AGE_PROFILES[req.body?.ageGroup] ? String(req.body.ageGroup) : 'adults';
      const mode = sanitizeString(req.body?.mode, 30, 'classic');
      const difficulty = clampInt(req.body?.difficulty, 1, 5, 2);
      const count = clampInt(req.body?.count, 1, 8, 3);
      const previousQuestions: string[] = Array.isArray(req.body?.previousQuestions)
        ? req.body.previousQuestions.slice(-20).map((q: unknown) => sanitizeString(q, 160))
        : [];

      const profile = AGE_PROFILES[ageGroup];
      const todayKey = new Date().toISOString().slice(0, 10);
      const avoidClause =
        previousQuestions.length > 0
          ? `\nDo NOT repeat or closely paraphrase any of these already-asked questions:\n- ${previousQuestions.join('\n- ')}`
          : '';

      const modeInstruction =
        mode === 'daily'
          ? `This is the Daily Studio Challenge for ${todayKey}. Craft a cohesive, fresh cross-disciplinary set inspired by today's calendar date and timeless discovery.`
          : mode === 'lightning'
          ? 'Keep question stems crisp and punchy (under 18 words) for fast-paced Lightning Blitz play.'
          : mode === 'survival'
          ? 'This is Sudden-Death Survival mode. Make questions razor-sharp, fair, and exhilarating.'
          : 'Balance curiosity, clarity, and intellectual delight for a flagship quiz show round.';

      const prompt = `Generate ${count} unique, factually rock-solid multiple-choice quiz questions on the topic: "${topic}".
Audience Tier: ${profile.label}. ${profile.guidance}
Target Difficulty: Level ${difficulty}/5 — ${DIFFICULTY_LABELS[difficulty]}.
Mode Context: ${modeInstruction}
Variety seed: ${Math.random().toString(36).slice(2, 8)}-${Date.now().toString(36)}.
Requirements:
- Every question MUST have exactly 4 distinct answer options and exactly 1 unambiguously correct answer (correctIndex 0-3).
- Spread correctIndex naturally across 0, 1, 2, and 3 (do not always put the answer at index 0).
- Keep options, hints, explanations, and host reactions concise (1 short sentence each) for snappy broadcast pacing.${avoidClause}`;

      const { response, modelUsed } = await generateStructuredWithFallback({
        prompt,
        systemInstruction:
          'You are Nova, the lead showrunner and quiz architect of QUIZVERSE. Every fact must be accurate, age-appropriate, concise, and strictly conform to the JSON schema.',
        responseSchema: quizResponseSchema,
        primaryTimeoutMs: 11000,
        fallbackTimeoutMs: 12000,
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);

      const normalizedQuestions = (Array.isArray(parsed.questions) ? parsed.questions : [])
        .filter(
          (q: any) =>
            typeof q?.question === 'string' &&
            Array.isArray(q?.options) &&
            q.options.length === 4 &&
            Number.isInteger(q?.correctIndex) &&
            q.correctIndex >= 0 &&
            q.correctIndex <= 3
        )
        .map((q: any, idx: number) => ({
          id: `qv_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          question: String(q.question).trim(),
          options: q.options.map((o: unknown) => String(o).trim()),
          correctIndex: Number(q.correctIndex),
          difficulty: clampInt(q.difficulty, 1, 5, difficulty),
          category: sanitizeString(q.category, 48, topic),
          hint: sanitizeString(q.hint, 220, 'Look closely at the key distinction in the prompt.'),
          explanation: sanitizeString(q.explanation, 360, 'This is the verified answer for this question.'),
          hostCorrect: sanitizeString(q.hostCorrect, 160, 'Spot on! Brilliant deduction.'),
          hostWrong: sanitizeString(q.hostWrong, 160, 'Close call — let us learn from that one and keep moving!'),
        }));

      if (normalizedQuestions.length === 0) {
        res.status(502).json({ error: 'Gemini returned an empty question set. Please retry.' });
        return;
      }

      res.json({
        studioIntro: sanitizeString(
          parsed.studioIntro,
          240,
          `Welcome to QUIZVERSE! Let us explore ${topic} together.`
        ),
        questions: normalizedQuestions,
        modelUsed,
      });
    } catch (err: unknown) {
      const normalized = parseGeminiError(err);
      console.error('Quiz generation error:', normalized.status, normalized.message);
      res.status(normalized.status).json({ error: normalized.message });
    }
  });

  // 2. Host Voice Synthesis Endpoint (Gemini 3.8 Flash Lite TTS)
  app.post('/api/host/speak', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({ error: 'Gemini API key is not configured on the server.' });
        return;
      }

      const text = sanitizeString(req.body?.text, 320);
      if (!text) {
        res.status(400).json({ error: 'Text is required for host speech.' });
        return;
      }

      const ageGroup = AGE_PROFILES[req.body?.ageGroup] ? String(req.body.ageGroup) : 'adults';
      const mood = sanitizeString(req.body?.mood, 40, 'welcoming');
      const profile = AGE_PROFILES[ageGroup];

      const response = await withTimeout(
        ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text,
                  speechMetadata: {
                    style: `${profile.voiceStyle}, ${mood} tone`,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: profile.voice },
              },
            },
          },
        }),
        12000,
        'Host TTS'
      );

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: 'Voice synthesis returned no audio.' });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
      });
    } catch (err: unknown) {
      const normalized = parseGeminiError(err);
      console.error('Host TTS error:', normalized.status, normalized.message);
      res.status(normalized.status).json({ error: normalized.message });
    }
  });

  // 3. Personalized AI Learning & Analytics Coach Endpoint
  app.post('/api/analytics/coach', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({ error: 'Gemini API key is not configured on the server.' });
        return;
      }

      const ageGroup = AGE_PROFILES[req.body?.ageGroup] ? String(req.body.ageGroup) : 'adults';
      const summaryStats = req.body?.stats ?? {};
      const topicBreakdown = Array.isArray(req.body?.topics) ? req.body.topics.slice(0, 12) : [];

      const prompt = `Analyze this QUIZVERSE player's real quiz history and craft a crisp, inspiring coaching brief.
Age Tier: ${AGE_PROFILES[ageGroup].label}
Stats: ${JSON.stringify(summaryStats)}
Topic Breakdown: ${JSON.stringify(topicBreakdown)}
Return a headline, a 2-sentence personalized synthesis citing real numbers, and exactly 3 tailored topic recommendations with suggested difficulty (1-5).`;

      const { response } = await generateStructuredWithFallback({
        prompt,
        systemInstruction:
          'You are Nova, an insightful educational performance coach for QUIZVERSE. Be concise, specific, encouraging, and grounded only in the provided statistics.',
        responseSchema: coachResponseSchema,
        primaryTimeoutMs: 11000,
        fallbackTimeoutMs: 12000,
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err: unknown) {
      const normalized = parseGeminiError(err);
      console.error('Coach analytics error:', normalized.status, normalized.message);
      res.status(normalized.status).json({ error: normalized.message });
    }
  });

  // Vite dev middleware in development, static dist serving in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`QUIZVERSE server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start QUIZVERSE server:', err);
  process.exit(1);
});
