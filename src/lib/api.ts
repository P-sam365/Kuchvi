import { AgeGroup, CoachBrief, QuizMode, QuizQuestion } from '../types/quiz';

export interface GenerateQuizPayload {
  topic: string;
  ageGroup: AgeGroup;
  mode: QuizMode;
  difficulty: number;
  count: number;
  previousQuestions?: string[];
}

export interface GenerateQuizResponse {
  studioIntro: string;
  questions: QuizQuestion[];
  modelUsed?: string;
}

export interface RequestOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

export async function generateQuizBatch(
  payload: GenerateQuizPayload,
  options: RequestOptions = {}
): Promise<GenerateQuizResponse> {
  const { signal: externalSignal, timeoutMs = 25000 } = options;
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const res = await fetch('/api/quiz/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Quiz generation failed (${res.status}).`);
    }
    return data as GenerateQuizResponse;
  } catch (err: unknown) {
    if (timedOut) {
      throw new Error('Request timed out while generating questions. Please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export async function fetchHostSpeechAudio(
  text: string,
  ageGroup: AgeGroup,
  mood: string
): Promise<{ audioBase64: string; mimeType: string }> {
  const res = await fetch('/api/host/speak', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, ageGroup, mood }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Voice synthesis failed.');
  }
  return data as { audioBase64: string; mimeType: string };
}

export async function fetchCoachBrief(
  ageGroup: AgeGroup,
  stats: Record<string, unknown>,
  topics: Array<{ topic: string; accuracy: number; count: number }>
): Promise<CoachBrief> {
  const res = await fetch('/api/analytics/coach', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ageGroup, stats, topics }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Unable to generate coaching brief.');
  }
  return data as CoachBrief;
}
