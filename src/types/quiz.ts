export type AgeGroup = 'kids' | 'teens' | 'adults' | 'seniors';
export type QuizMode = 'classic' | 'lightning' | 'survival' | 'daily' | 'custom';
export type AvatarAccent = 'cerulean' | 'amber' | 'emerald' | 'slate';
export type ThemeMode = 'light' | 'dark';
export type RankTier = 'Novice' | 'Contender' | 'Scholar' | 'Virtuoso' | 'Grandmaster';

export type HostMood =
  | 'idle'
  | 'thinking'
  | 'speaking'
  | 'celebrating'
  | 'encouraging'
  | 'impressed'
  | 'urgent';

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  difficulty: number;
  category: string;
  hint: string;
  explanation: string;
  hostCorrect: string;
  hostWrong: string;
}

export interface AnsweredQuestion {
  question: QuizQuestion;
  selectedIndex: number | null;
  isCorrect: boolean;
  responseSec: number;
  pointsEarned: number;
  usedHint: boolean;
}

export interface UserProfileDoc {
  uid: string;
  displayName: string;
  email: string;
  ageGroup: AgeGroup;
  avatarAccent: AvatarAccent;
  voiceEnabled: boolean;
  soundEnabled: boolean;
  theme: ThemeMode;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LeaderboardDoc {
  userId: string;
  displayName: string;
  ageGroup: AgeGroup;
  avatarAccent: AvatarAccent;
  totalScore: number;
  quizzesCompleted: number;
  correctAnswers: number;
  totalQuestions: number;
  bestStreak: number;
  highestDifficulty: number;
  rankTier: RankTier;
  isPublic: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface QuizSessionRecord {
  sessionId: string;
  userId: string;
  mode: QuizMode;
  topic: string;
  ageGroup: AgeGroup;
  score: number;
  correctCount: number;
  totalCount: number;
  bestStreak: number;
  peakDifficulty: number;
  avgResponseSec: number;
  durationSec: number;
  status: 'completed';
  createdAtMs: number;
}

export interface CoachRecommendation {
  topic: string;
  reason: string;
  suggestedDifficulty: number;
}

export interface CoachBrief {
  headline: string;
  summary: string;
  recommendations: CoachRecommendation[];
}

export interface AgeGroupConfig {
  id: AgeGroup;
  name: string;
  ageRange: string;
  hostRole: string;
  description: string;
  defaultDifficulty: number;
  questionTimerSec: number;
  textScaleClass: string;
  optionPaddingClass: string;
  recommendedTopics: string[];
}

export const AGE_GROUP_CONFIGS: Record<AgeGroup, AgeGroupConfig> = {
  kids: {
    id: 'kids',
    name: 'Explorers',
    ageRange: 'Ages 6–10',
    hostRole: 'Curious Science Guide',
    description: 'Clear language, generous pacing, joyful discoveries, and encouraging hints.',
    defaultDifficulty: 1,
    questionTimerSec: 35,
    textScaleClass: 'text-lg sm:text-xl leading-relaxed',
    optionPaddingClass: 'py-4 px-5 text-base sm:text-lg',
    recommendedTopics: ['Dinosaurs & Prehistory', 'Space & Planets', 'Animal Kingdom', 'World Wonders'],
  },
  teens: {
    id: 'teens',
    name: 'Scholars',
    ageRange: 'Ages 11–17',
    hostRole: 'Academic Quiz Mentor',
    description: 'Curriculum STEM, world history, literature, and rapid-fire reasoning.',
    defaultDifficulty: 2,
    questionTimerSec: 25,
    textScaleClass: 'text-base sm:text-lg leading-relaxed',
    optionPaddingClass: 'py-3.5 px-5 text-base',
    recommendedTopics: ['Physics & Space', 'World History', 'Coding & Logic', 'Literature & Myth'],
  },
  adults: {
    id: 'adults',
    name: 'Challengers',
    ageRange: 'Ages 18–45',
    hostRole: 'Studio Broadcast Host',
    description: 'Broadcast-tempo trivia, nuanced distractors, and adaptive Elo difficulty scaling.',
    defaultDifficulty: 3,
    questionTimerSec: 20,
    textScaleClass: 'text-base sm:text-lg leading-relaxed',
    optionPaddingClass: 'py-3.5 px-5 text-base',
    recommendedTopics: ['Science & Cosmos', 'Global Geopolitics', 'Cinema & Architecture', 'Economics & Tech'],
  },
  seniors: {
    id: 'seniors',
    name: 'Masters',
    ageRange: 'Ages 46+',
    hostRole: 'Classic Salon Host',
    description: 'Unhurried clarity, large high-contrast controls, and deep cultural & historical breadth.',
    defaultDifficulty: 3,
    questionTimerSec: 40,
    textScaleClass: 'text-lg sm:text-xl leading-relaxed',
    optionPaddingClass: 'py-4 px-6 text-lg min-h-[56px]',
    recommendedTopics: ['20th Century History', 'Classical Arts & Music', 'Botany & Natural World', 'World Geography'],
  },
};

export interface QuizModeConfig {
  id: QuizMode;
  title: string;
  subtitle: string;
  description: string;
  questionCount: number;
  hasTimer: boolean;
  lives?: number;
  totalTimeSec?: number;
}

export const QUIZ_MODE_CONFIGS: Record<QuizMode, QuizModeConfig> = {
  classic: {
    id: 'classic',
    title: 'Adaptive Studio',
    subtitle: '8 Questions · Dynamic Scaling',
    description: 'Flagship broadcast round. Difficulty rises on 2-answer streaks and calibrates if you miss.',
    questionCount: 8,
    hasTimer: true,
  },
  lightning: {
    id: 'lightning',
    title: 'Lightning Blitz',
    subtitle: '90 Seconds · Speed Multiplier',
    description: 'Answer as many Gemini-generated questions as possible before the studio clock expires.',
    questionCount: 15,
    hasTimer: true,
    totalTimeSec: 90,
  },
  survival: {
    id: 'survival',
    title: 'Survival Gauntlet',
    subtitle: '3 Lives · Escalating Tiers',
    description: 'Endure escalating difficulty tiers from Foundational to Master with only three studio shields.',
    questionCount: 15,
    hasTimer: true,
    lives: 3,
  },
  daily: {
    id: 'daily',
    title: 'Daily Broadcast',
    subtitle: '6 Questions · Today’s Global Set',
    description: 'A cohesive cross-disciplinary challenge calibrated specifically to today’s calendar date.',
    questionCount: 6,
    hasTimer: true,
  },
  custom: {
    id: 'custom',
    title: 'Custom Topic Studio',
    subtitle: 'Any Subject · Live AI Synthesis',
    description: 'Name any niche passion—from Byzantine architecture to deep-sea biology—for an instant bespoke quiz.',
    questionCount: 6,
    hasTimer: true,
  },
};

export const CURATED_TOPICS = [
  { name: 'Science & Cosmos', category: 'STEM' },
  { name: 'World History & Civilizations', category: 'Humanities' },
  { name: 'Geography & Earth Systems', category: 'Earth' },
  { name: 'Art, Architecture & Design', category: 'Culture' },
  { name: 'Technology & Invention', category: 'Innovation' },
  { name: 'Literature, Myth & Language', category: 'Letters' },
  { name: 'Natural World & Biology', category: 'Life Science' },
  { name: 'Music, Film & Stage', category: 'Arts' },
];

export const DIFFICULTY_NAMES: Record<number, string> = {
  1: 'Foundational',
  2: 'Intermediate',
  3: 'Challenging',
  4: 'Advanced',
  5: 'Master',
};

// Synchronized verbatim with firebase-blueprint.json bounds
export const SCHEMA_LIMITS = {
  DISPLAY_NAME_MAX: 60,
  TOPIC_MAX: 80,
  ID_PATTERN: /^[a-zA-Z0-9_-]{1,128}$/,
} as const;

export function computeRankTier(totalScore: number): RankTier {
  if (totalScore >= 25000) return 'Grandmaster';
  if (totalScore >= 12000) return 'Virtuoso';
  if (totalScore >= 5000) return 'Scholar';
  if (totalScore >= 1500) return 'Contender';
  return 'Novice';
}

export function sanitizeDisplayName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX);
  return cleaned.length >= 1 ? cleaned : 'Studio Player';
}

export function sanitizeTopic(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, SCHEMA_LIMITS.TOPIC_MAX);
  return cleaned.length >= 1 ? cleaned : 'World Knowledge';
}

export const GENERATED_ASSETS = {
  heroStage: '/src/assets/images/quizverse_hero_stage_1796628806637.jpg',
  hostPortrait: '/src/assets/images/quizverse_host_portrait_1796628807299.jpg',
  modeArena: '/src/assets/images/quizverse_mode_arena_1796628808114.jpg',
  modeExpedition: '/src/assets/images/quizverse_mode_expedition_1796628808513.jpg',
} as const;
