import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  HelpCircle,
  Heart,
  Loader2,
  Play,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  TrendingUp,
  Trophy,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { fetchHostSpeechAudio, generateQuizBatch } from '../lib/api';
import { playBase64WavWithLipSync, playStudioTone, stopHostAudio } from '../lib/audio';
import {
  AGE_GROUP_CONFIGS,
  AgeGroup,
  AnsweredQuestion,
  CURATED_TOPICS,
  DIFFICULTY_NAMES,
  HostMood,
  QUIZ_MODE_CONFIGS,
  QuizMode,
  QuizQuestion,
} from '../types/quiz';
import { NovaHost } from './NovaHost';

interface QuizArenaProps {
  initialMode: QuizMode;
  initialTopic?: string;
  onGoToAnalytics: () => void;
  onGoToLeaderboard: () => void;
}

type Phase = 'setup' | 'loading' | 'playing' | 'summary';

const OPTION_KEYS = ['A', 'B', 'C', 'D'];

export function QuizArena({
  initialMode,
  initialTopic,
  onGoToAnalytics,
  onGoToLeaderboard,
}: QuizArenaProps) {
  const { prefs, updatePreferences, recordCompletedSession, user, signIn } = useAuth();

  // Setup state
  const [phase, setPhase] = useState<Phase>('setup');
  const [mode, setMode] = useState<QuizMode>(initialMode);
  const [topic, setTopic] = useState<string>(initialTopic || CURATED_TOPICS[0].name);
  const [customTopic, setCustomTopic] = useState<string>('');
  const [untimedRelaxed, setUntimedRelaxed] = useState<boolean>(
    prefs.ageGroup === 'kids' || prefs.ageGroup === 'seniors'
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Active game state
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [difficulty, setDifficulty] = useState<number>(
    AGE_GROUP_CONFIGS[prefs.ageGroup].defaultDifficulty
  );
  const [peakDifficulty, setPeakDifficulty] = useState<number>(1);
  const [difficultyNote, setDifficultyNote] = useState<string>('Calibrated to your selected tier');
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [lives, setLives] = useState(3);
  const [timeLeft, setTimeLeft] = useState<number>(25);
  const [totalBlitzLeft, setTotalBlitzLeft] = useState<number>(90);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [isRevealed, setIsRevealed] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [eliminatedOptions, setEliminatedOptions] = useState<number[]>([]);
  const [fiftyFiftyUsedCount, setFiftyFiftyUsedCount] = useState(0);
  const [history, setHistory] = useState<AnsweredQuestion[]>([]);
  const [fetchingAdaptive, setFetchingAdaptive] = useState(false);
  const [prefetchError, setPrefetchError] = useState<string | null>(null);
  const [loadingSeconds, setLoadingSeconds] = useState(0);
  const [savingResult, setSavingResult] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Host Nova state
  const [hostMood, setHostMood] = useState<HostMood>('idle');
  const [hostMessage, setHostMessage] = useState<string>(
    'Select your mode and subject—I will generate a brand-new set of questions live.'
  );
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [lipSyncLevel, setLipSyncLevel] = useState(0);

  const sessionStartRef = useRef<number>(Date.now());
  const questionStartRef = useRef<number>(Date.now());
  const askedStemsRef = useRef<string[]>([]);
  const lastSpokenRef = useRef<{ text: string; mood: string }>({ text: '', mood: 'welcoming' });
  const finishedRef = useRef(false);
  const launchAbortRef = useRef<AbortController | null>(null);
  const fetchingAdaptiveRef = useRef(false);

  const ageConfig = AGE_GROUP_CONFIGS[prefs.ageGroup];
  const modeConfig = QUIZ_MODE_CONFIGS[mode];
  const currentQuestion = questions[currentIdx] || null;
  const effectiveTopic =
    mode === 'daily'
      ? `Daily Global Broadcast (${new Date().toISOString().slice(0, 10)})`
      : mode === 'custom'
      ? customTopic.trim() || 'Curiosity & Discovery'
      : topic;

  useEffect(() => {
    setMode(initialMode);
    if (initialTopic) {
      if (initialMode === 'custom') {
        setCustomTopic(initialTopic);
      } else {
        setTopic(initialTopic);
      }
    }
  }, [initialMode, initialTopic]);

  useEffect(() => {
    return () => {
      stopHostAudio();
      launchAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (phase !== 'loading') {
      setLoadingSeconds(0);
      return;
    }
    const id = setInterval(() => {
      setLoadingSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [phase]);

  const speakWithNova = useCallback(
    async (text: string, moodHint: string) => {
      lastSpokenRef.current = { text, mood: moodHint };
      if (!prefs.voiceEnabled) return;
      try {
        setIsSpeaking(true);
        const { audioBase64 } = await fetchHostSpeechAudio(text, prefs.ageGroup, moodHint);
        await playBase64WavWithLipSync(
          audioBase64,
          (lvl) => setLipSyncLevel(lvl),
          () => {
            setIsSpeaking(false);
            setLipSyncLevel(0);
          }
        );
      } catch {
        setIsSpeaking(false);
        setLipSyncLevel(0);
      }
    },
    [prefs.voiceEnabled, prefs.ageGroup]
  );

  const finishQuiz = useCallback(
    async (finalHistory: AnsweredQuestion[], finalScore: number, finalBestStreak: number, finalPeakDiff: number) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      stopHostAudio();
      setPhase('summary');
      playStudioTone('complete', prefs.soundEnabled);

      const correctCount = finalHistory.filter((h) => h.isCorrect).length;
      const totalCount = Math.max(1, finalHistory.length);
      const accuracy = Math.round((correctCount / totalCount) * 100);
      const durationSec = Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 1000));
      const avgResponseSec =
        finalHistory.length > 0
          ? finalHistory.reduce((acc, h) => acc + h.responseSec, 0) / finalHistory.length
          : 0;

      const closingMsg =
        accuracy >= 80
          ? `Outstanding finish! ${correctCount} of ${totalCount} correct for ${finalScore.toLocaleString()} points—reaching Tier ${finalPeakDiff}.`
          : accuracy >= 50
          ? `Solid studio run! You scored ${finalScore.toLocaleString()} points with ${accuracy}% accuracy and a ${finalBestStreak}-question streak.`
          : `Great warm-up! Every miss sharpens your map—review the explanations below and come back stronger.`;

      setHostMood(accuracy >= 70 ? 'celebrating' : 'encouraging');
      setHostMessage(closingMsg);
      speakWithNova(closingMsg, accuracy >= 70 ? 'celebratory' : 'warm and encouraging');

      setSavingResult(true);
      try {
        await recordCompletedSession({
          mode,
          topic: effectiveTopic,
          ageGroup: prefs.ageGroup,
          score: finalScore,
          correctCount,
          totalCount,
          bestStreak: finalBestStreak,
          peakDifficulty: finalPeakDiff,
          avgResponseSec,
          durationSec,
        });
        setSavedNotice(
          user
            ? 'Session saved to your cloud profile and global leaderboard.'
            : 'Saved locally on this device. Sign in with Google to join the global leaderboard.'
        );
      } catch (err) {
        console.error('Save session error:', err);
        setSavedNotice('Completed locally—cloud sync encountered an error.');
      } finally {
        setSavingResult(false);
      }
    },
    [effectiveTopic, mode, prefs.ageGroup, prefs.soundEnabled, recordCompletedSession, speakWithNova, user]
  );

  // Background adaptive replenishment when difficulty shifts or deck runs low
  const replenishAdaptiveQuestions = useCallback(
    async (
      targetDifficulty: number,
      replaceUpcoming: boolean,
      batchCount = 3,
      overrideTopic?: string
    ) => {
      if (fetchingAdaptiveRef.current) return;
      fetchingAdaptiveRef.current = true;
      setFetchingAdaptive(true);
      setPrefetchError(null);
      try {
        const batch = await generateQuizBatch(
          {
            topic: overrideTopic || effectiveTopic,
            ageGroup: prefs.ageGroup,
            mode,
            difficulty: targetDifficulty,
            count: batchCount,
            previousQuestions: askedStemsRef.current.slice(-18),
          },
          { timeoutMs: 25000 }
        );
        askedStemsRef.current = [
          ...askedStemsRef.current,
          ...batch.questions.map((q) => q.question),
        ];
        setQuestions((prev) => {
          if (replaceUpcoming) {
            const kept = prev.slice(0, currentIdx + 1);
            const isFixed = mode === 'classic' || mode === 'daily' || mode === 'custom';
            const remainingNeeded = isFixed
              ? Math.max(0, QUIZ_MODE_CONFIGS[mode].questionCount - kept.length)
              : batchCount;
            const incomingSlice = batch.questions.slice(0, Math.max(1, remainingNeeded));
            const tail =
              kept.length + incomingSlice.length < prev.length
                ? prev.slice(kept.length + incomingSlice.length)
                : [];
            return [...kept, ...incomingSlice, ...tail];
          }
          return [...prev, ...batch.questions];
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unable to load upcoming questions.';
        setPrefetchError(msg);
      } finally {
        fetchingAdaptiveRef.current = false;
        setFetchingAdaptive(false);
      }
    },
    [currentIdx, effectiveTopic, mode, prefs.ageGroup]
  );

  // Cancel active launch cleanly
  const handleCancelLoading = useCallback(() => {
    launchAbortRef.current?.abort();
    launchAbortRef.current = null;
    setPhase('setup');
    setHostMood('idle');
    setHostMessage('Launch canceled. Adjust your topic or mode whenever you are ready.');
  }, []);

  // Start a new Gemini-generated quiz session (3-question fast-start + background prefetch)
  const startQuiz = useCallback(async () => {
    launchAbortRef.current?.abort();
    const controller = new AbortController();
    launchAbortRef.current = controller;

    setErrorMsg(null);
    setPrefetchError(null);
    stopHostAudio();
    finishedRef.current = false;
    const startDiff = AGE_GROUP_CONFIGS[prefs.ageGroup].defaultDifficulty;
    setDifficulty(startDiff);
    setPeakDifficulty(startDiff);
    setDifficultyNote(`Starting at Tier ${startDiff} (${DIFFICULTY_NAMES[startDiff]})`);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setLives(QUIZ_MODE_CONFIGS[mode].lives ?? 3);
    setHistory([]);
    setCurrentIdx(0);
    setSelectedIndex(null);
    setIsRevealed(false);
    setShowHint(false);
    setEliminatedOptions([]);
    setFiftyFiftyUsedCount(0);
    setSavedNotice(null);
    askedStemsRef.current = [];

    setPhase('loading');
    setLoadingSeconds(0);
    setHostMood('thinking');
    setHostMessage(`Synthesizing opening ${effectiveTopic} questions for ${ageConfig.name}...`);

    try {
      const targetTotal = QUIZ_MODE_CONFIGS[mode].questionCount;
      const starterCount = Math.min(3, targetTotal);
      const result = await generateQuizBatch(
        {
          topic: effectiveTopic,
          ageGroup: prefs.ageGroup,
          mode,
          difficulty: startDiff,
          count: starterCount,
        },
        { signal: controller.signal, timeoutMs: 25000 }
      );

      if (controller.signal.aborted) return;

      setQuestions(result.questions);
      askedStemsRef.current = result.questions.map((q) => q.question);
      sessionStartRef.current = Date.now();
      questionStartRef.current = Date.now();
      setTimeLeft(ageConfig.questionTimerSec);
      setTotalBlitzLeft(QUIZ_MODE_CONFIGS.lightning.totalTimeSec ?? 90);
      setPhase('playing');
      setHostMood('speaking');
      setHostMessage(result.studioIntro);
      speakWithNova(result.studioIntro, 'welcoming and enthusiastic');

      // Quietly prefetch remaining questions in the background while player answers Question 1
      const remaining = Math.min(5, Math.max(0, targetTotal - result.questions.length));
      if (remaining > 0) {
        void replenishAdaptiveQuestions(startDiff, false, remaining, effectiveTopic);
      }
    } catch (err: unknown) {
      if (controller.signal.aborted && (err as Error)?.name === 'AbortError') {
        return;
      }
      const msg = err instanceof Error ? err.message : 'Unable to reach Gemini quiz service.';
      setErrorMsg(msg);
      setPhase('setup');
      setHostMood('encouraging');
      setHostMessage('We hit a snag reaching the quiz engine. Please try launching again.');
    }
  }, [
    ageConfig.name,
    ageConfig.questionTimerSec,
    effectiveTopic,
    mode,
    prefs.ageGroup,
    replenishAdaptiveQuestions,
    speakWithNova,
  ]);

  // Evaluate player's answer (or timeout)
  const submitAnswer = useCallback(
    (choiceIndex: number | null) => {
      if (isRevealed || !currentQuestion) return;

      const responseSec = Math.max(0.3, (Date.now() - questionStartRef.current) / 1000);
      const isCorrect = choiceIndex === currentQuestion.correctIndex;

      setSelectedIndex(choiceIndex);
      setIsRevealed(true);

      let nextStreak = isCorrect ? streak + 1 : 0;
      const nextBestStreak = Math.max(bestStreak, nextStreak);
      setStreak(nextStreak);
      setBestStreak(nextBestStreak);

      // Score formula: Base (100 * tier) + speed bonus + streak bonus - hint deduction
      let pointsEarned = 0;
      if (isCorrect) {
        const base = 100 * currentQuestion.difficulty;
        const speedBonus =
          !untimedRelaxed && mode !== 'lightning'
            ? Math.round((timeLeft / ageConfig.questionTimerSec) * 80)
            : 35;
        const streakBonus = Math.min(250, (nextStreak - 1) * 45);
        const hintPenalty = showHint ? 35 : 0;
        pointsEarned = Math.max(50, base + speedBonus + streakBonus - hintPenalty);
      }

      const nextScore = score + pointsEarned;
      setScore(nextScore);

      // Adaptive difficulty logic
      let nextDifficulty = difficulty;
      let nextPeak = peakDifficulty;
      if (isCorrect && nextStreak >= 2 && difficulty < 5) {
        nextDifficulty = difficulty + 1;
        nextPeak = Math.max(peakDifficulty, nextDifficulty);
        setDifficulty(nextDifficulty);
        setPeakDifficulty(nextPeak);
        setDifficultyNote(`Streak bonus! Escalated to Tier ${nextDifficulty} (${DIFFICULTY_NAMES[nextDifficulty]})`);
        replenishAdaptiveQuestions(nextDifficulty, true);
      } else if (!isCorrect && difficulty > 1) {
        nextDifficulty = difficulty - 1;
        setDifficulty(nextDifficulty);
        setDifficultyNote(`Calibrated to Tier ${nextDifficulty} (${DIFFICULTY_NAMES[nextDifficulty]}) for steady momentum`);
        replenishAdaptiveQuestions(nextDifficulty, true);
      } else {
        setDifficultyNote(`Holding steady at Tier ${nextDifficulty} (${DIFFICULTY_NAMES[nextDifficulty]})`);
      }

      const entry: AnsweredQuestion = {
        question: currentQuestion,
        selectedIndex: choiceIndex,
        isCorrect,
        responseSec,
        pointsEarned,
        usedHint: showHint,
      };
      const nextHistory = [...history, entry];
      setHistory(nextHistory);

      // Survival mode shield loss
      let nextLives = lives;
      if (mode === 'survival' && !isCorrect) {
        nextLives = Math.max(0, lives - 1);
        setLives(nextLives);
      }

      if (isCorrect) {
        playStudioTone(nextStreak >= 3 ? 'streak' : 'correct', prefs.soundEnabled);
        setHostMood(nextStreak >= 2 ? 'impressed' : 'celebrating');
        setHostMessage(currentQuestion.hostCorrect);
        speakWithNova(currentQuestion.hostCorrect, 'celebratory');
      } else {
        playStudioTone('wrong', prefs.soundEnabled);
        setHostMood('encouraging');
        const msg =
          choiceIndex === null
            ? `Time expired on that one. ${currentQuestion.hostWrong}`
            : currentQuestion.hostWrong;
        setHostMessage(msg);
        speakWithNova(msg, 'warm and encouraging');
      }

      // Check immediate Survival game-over
      if (mode === 'survival' && nextLives === 0) {
        setTimeout(() => {
          finishQuiz(nextHistory, nextScore, nextBestStreak, nextPeak);
        }, 1800);
      }
    },
    [
      ageConfig.questionTimerSec,
      bestStreak,
      currentQuestion,
      difficulty,
      finishQuiz,
      history,
      isRevealed,
      lives,
      mode,
      peakDifficulty,
      prefs.soundEnabled,
      replenishAdaptiveQuestions,
      score,
      showHint,
      speakWithNova,
      streak,
      timeLeft,
      untimedRelaxed,
    ]
  );

  // Per-question timer (for Classic, Survival, Daily, Custom when not relaxed)
  useEffect(() => {
    if (phase !== 'playing' || isRevealed || untimedRelaxed || mode === 'lightning') return;
    if (timeLeft <= 0) {
      submitAnswer(null);
      return;
    }
    if (timeLeft <= 5 && timeLeft > 0) {
      setHostMood('urgent');
      playStudioTone('tick', prefs.soundEnabled);
    }
    const id = setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearTimeout(id);
  }, [phase, isRevealed, untimedRelaxed, mode, timeLeft, submitAnswer, prefs.soundEnabled]);

  // Global 90s clock for Lightning Blitz
  useEffect(() => {
    if (phase !== 'playing' || mode !== 'lightning') return;
    if (totalBlitzLeft <= 0) {
      finishQuiz(history, score, bestStreak, peakDifficulty);
      return;
    }
    if (totalBlitzLeft <= 10) {
      setHostMood('urgent');
      playStudioTone('tick', prefs.soundEnabled);
    }
    const id = setTimeout(() => setTotalBlitzLeft((t) => t - 1), 1000);
    return () => clearTimeout(id);
  }, [phase, mode, totalBlitzLeft, finishQuiz, history, score, bestStreak, peakDifficulty, prefs.soundEnabled]);

  // Keyboard shortcuts (1-4 to answer, Enter for next question)
  useEffect(() => {
    if (phase !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (!isRevealed && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (!eliminatedOptions.includes(idx)) {
          submitAnswer(idx);
        }
      } else if (isRevealed && e.key === 'Enter') {
        handleNextQuestion();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleNextQuestion = () => {
    stopHostAudio();
    const isFixedLength = mode === 'classic' || mode === 'daily' || mode === 'custom';
    const targetLen = QUIZ_MODE_CONFIGS[mode].questionCount;

    if (isFixedLength && currentIdx + 1 >= targetLen) {
      finishQuiz(history, score, bestStreak, peakDifficulty);
      return;
    }

    const nextIndex = currentIdx + 1;

    // Trigger background prefetch whenever fewer than 2 upcoming questions remain
    const stillNeeded = isFixedLength ? targetLen - questions.length : 4;
    if (stillNeeded > 0 && nextIndex + 2 >= questions.length) {
      void replenishAdaptiveQuestions(difficulty, false, Math.min(4, stillNeeded));
    }

    setCurrentIdx(nextIndex);
    setSelectedIndex(null);
    setIsRevealed(false);
    setShowHint(false);
    setEliminatedOptions([]);
    setTimeLeft(ageConfig.questionTimerSec);
    questionStartRef.current = Date.now();

    const nextQ = questions[nextIndex];
    if (nextQ) {
      setHostMood('speaking');
      setHostMessage(`Question ${nextIndex + 1} · ${nextQ.category}. Take your best shot.`);
      playStudioTone('select', prefs.soundEnabled);
    } else {
      setHostMood('thinking');
      setHostMessage('Cueing the next adaptive question for you...');
    }
  };

  const handleUseFiftyFifty = () => {
    if (!currentQuestion || isRevealed || eliminatedOptions.length > 0 || fiftyFiftyUsedCount >= 2) return;
    const wrongIndices = [0, 1, 2, 3].filter((i) => i !== currentQuestion.correctIndex);
    const shuffled = wrongIndices.sort(() => Math.random() - 0.5).slice(0, 2);
    setEliminatedOptions(shuffled);
    setFiftyFiftyUsedCount((c) => c + 1);
    playStudioTone('select', prefs.soundEnabled);
    setHostMood('speaking');
    setHostMessage('Fifty-fifty activated—two distractors removed from the board.');
  };

  const handleRevealHint = () => {
    if (!currentQuestion || isRevealed || showHint) return;
    setShowHint(true);
    playStudioTone('select', prefs.soundEnabled);
    setHostMood('speaking');
    setHostMessage(currentQuestion.hint);
    speakWithNova(currentQuestion.hint, 'helpful and conspiratorial');
  };

  const handleToggleVoice = () => {
    const next = !prefs.voiceEnabled;
    if (!next) stopHostAudio();
    updatePreferences({ voiceEnabled: next });
  };

  const handleReplaySpeech = () => {
    if (lastSpokenRef.current.text) {
      speakWithNova(lastSpokenRef.current.text, lastSpokenRef.current.mood);
    }
  };

  // --- SETUP SCREEN ---
  if (phase === 'setup') {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Configuration Studio (8 cols) */}
          <div className="lg:col-span-8 bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl p-6 sm:p-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E2DFD5] dark:border-[#23304A]">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Studio Setup · {ageConfig.name} ({ageConfig.ageRange})
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-950 dark:text-white mt-1">
                  Configure your live quiz round
                </h1>
              </div>
              <div className="flex items-center gap-1 p-1 bg-[#F6F5F0] dark:bg-[#0B1120] rounded-lg">
                {(['kids', 'teens', 'adults', 'seniors'] as AgeGroup[]).map((ag) => (
                  <button
                    key={ag}
                    type="button"
                    onClick={() => {
                      updatePreferences({ ageGroup: ag });
                      setUntimedRelaxed(ag === 'kids' || ag === 'seniors');
                    }}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      prefs.ageGroup === ag
                        ? 'bg-white dark:bg-[#1E293B] text-slate-950 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    {AGE_GROUP_CONFIGS[ag].name}
                  </button>
                ))}
              </div>
            </div>

            {errorMsg && (
              <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex items-start gap-3 text-sm text-rose-800 dark:text-rose-200">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium">Quiz generation interrupted</p>
                  <p className="text-xs mt-0.5 opacity-90">{errorMsg}</p>
                </div>
              </div>
            )}

            {/* Mode Selection */}
            <div className="space-y-3">
              <label className="block text-sm font-semibold text-slate-900 dark:text-white">
                01. Choose Quiz Mode
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {(Object.keys(QUIZ_MODE_CONFIGS) as QuizMode[]).map((mKey) => {
                  const cfg = QUIZ_MODE_CONFIGS[mKey];
                  const active = mode === mKey;
                  return (
                    <button
                      key={mKey}
                      type="button"
                      onClick={() => setMode(mKey)}
                      className={`text-left p-4 rounded-xl border transition-all ${
                        active
                          ? 'border-[#0369A1] dark:border-[#38BDF8] bg-[#F0F9FF]/60 dark:bg-[#0369A1]/15'
                          : 'border-[#E2DFD5] dark:border-[#23304A] hover:border-slate-400 dark:hover:border-slate-600'
                      }`}
                    >
                      <p className="font-display font-semibold text-sm text-slate-950 dark:text-white">
                        {cfg.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {cfg.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Topic Selection or Custom Prompt */}
            {mode === 'custom' ? (
              <div className="space-y-3">
                <label
                  htmlFor="custom-topic-input"
                  className="block text-sm font-semibold text-slate-900 dark:text-white"
                >
                  02. Name Your Custom Topic
                </label>
                <input
                  id="custom-topic-input"
                  type="text"
                  maxLength={80}
                  value={customTopic}
                  onChange={(e) => setCustomTopic(e.target.value)}
                  placeholder="e.g., Deep Sea Bioluminescence, Roman Engineering, Jazz Theory, Quantum Mechanics..."
                  className="w-full px-4 py-3 rounded-xl border border-[#D8D4C8] dark:border-[#2A3B5B] bg-[#F6F5F0]/50 dark:bg-[#0B1120] text-slate-950 dark:text-white placeholder:text-slate-400 focus:outline-2 focus:outline-[#0369A1]"
                />
                <div className="flex flex-wrap gap-2 pt-1">
                  {ageConfig.recommendedTopics.map((rec) => (
                    <button
                      key={rec}
                      type="button"
                      onClick={() => setCustomTopic(rec)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#F6F5F0] dark:bg-[#0B1120] text-slate-700 dark:text-slate-300 hover:text-[#0369A1] dark:hover:text-[#38BDF8] transition-colors"
                    >
                      {rec}
                    </button>
                  ))}
                </div>
              </div>
            ) : mode === 'daily' ? (
              <div className="p-5 rounded-xl bg-[#F6F5F0] dark:bg-[#0B1120] border border-[#E2DFD5] dark:border-[#23304A]">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Daily Broadcast · {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                </p>
                <p className="text-sm text-slate-800 dark:text-slate-200 mt-1.5 leading-relaxed">
                  Nova will assemble six cross-disciplinary questions spanning science, history, arts, and world affairs specifically calibrated for {ageConfig.name}.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-semibold text-slate-900 dark:text-white">
                    02. Select Subject Domain
                  </label>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Tailored for {ageConfig.name}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {CURATED_TOPICS.map((item) => {
                    const active = topic === item.name;
                    return (
                      <button
                        key={item.name}
                        type="button"
                        onClick={() => setTopic(item.name)}
                        className={`flex items-center justify-between px-4 py-3 rounded-xl border text-left transition-colors ${
                          active
                            ? 'border-[#0369A1] dark:border-[#38BDF8] bg-[#F0F9FF]/60 dark:bg-[#0369A1]/15 text-slate-950 dark:text-white'
                            : 'border-[#E2DFD5] dark:border-[#23304A] text-slate-700 dark:text-slate-300 hover:bg-[#F6F5F0]/70 dark:hover:bg-[#0B1120]/60'
                        }`}
                      >
                        <span className="text-sm font-medium truncate">{item.name}</span>
                        <span className="text-xs text-slate-400 dark:text-slate-500 ml-2 shrink-0">
                          {item.category}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Studio Pacing & Audio Toggles */}
            <div className="pt-4 border-t border-[#E2DFD5] dark:border-[#23304A] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-5 text-sm">
                {mode !== 'lightning' && (
                  <label className="inline-flex items-center gap-2.5 cursor-pointer text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={untimedRelaxed}
                      onChange={(e) => setUntimedRelaxed(e.target.checked)}
                      className="w-4 h-4 rounded accent-[#0369A1]"
                    />
                    <span>Untimed relaxed mode</span>
                  </label>
                )}
                <label className="inline-flex items-center gap-2.5 cursor-pointer text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={prefs.soundEnabled}
                    onChange={(e) => updatePreferences({ soundEnabled: e.target.checked })}
                    className="w-4 h-4 rounded accent-[#0369A1]"
                  />
                  <span>Studio chimes</span>
                </label>
              </div>

              <button
                type="button"
                onClick={startQuiz}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-xl bg-[#0369A1] hover:bg-[#075985] dark:bg-[#0284C7] dark:hover:bg-[#0369A1] text-white font-medium text-sm sm:text-base transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                Start Quiz Session
              </button>
            </div>
          </div>

          {/* Right: Live Host Nova Preview (4 cols) */}
          <div className="lg:col-span-4 space-y-4">
            <NovaHost
              mood="idle"
              message={`Ready when you are! We are configured for ${modeConfig.title} at ${ageConfig.name} pacing.`}
              ageGroup={prefs.ageGroup}
              isSpeaking={isSpeaking}
              lipSyncLevel={lipSyncLevel}
              voiceEnabled={prefs.voiceEnabled}
              onToggleVoice={handleToggleVoice}
            />
            <div className="bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl p-5 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <SlidersHorizontal className="w-4 h-4 text-[#0369A1] dark:text-[#38BDF8]" />
                Adaptive Difficulty Engine
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Two consecutive correct answers automatically elevate the next Gemini question batch up a tier (up to Tier 5 Master). Missing a question recalibrates downward to keep momentum steady.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- LOADING SCREEN ---
  if (phase === 'loading') {
    const statusNote =
      loadingSeconds >= 12
        ? 'High demand detected—switching to low-latency Gemini studio backup...'
        : 'Synthesizing opening questions, clues, and adaptive explanations...';

    return (
      <div className="max-w-[920px] mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-5">
            <NovaHost
              mood="thinking"
              message={hostMessage}
              ageGroup={prefs.ageGroup}
              isSpeaking={false}
              lipSyncLevel={0}
              voiceEnabled={prefs.voiceEnabled}
              onToggleVoice={handleToggleVoice}
            />
          </div>
          <div className="md:col-span-7 bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl p-8 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-[#0369A1] dark:text-[#38BDF8]">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span className="text-sm font-medium">Preparing live broadcast deck</span>
              </div>
              <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                {loadingSeconds}s
              </span>
            </div>
            <h2 className="font-display text-2xl font-semibold text-slate-950 dark:text-white">
              {effectiveTopic}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {statusNote} Calibrated for {ageConfig.name} ({ageConfig.ageRange}) at Tier {difficulty}.
            </p>
            <div className="space-y-3 pt-2">
              <div className="h-2 rounded-full bg-[#ECEAE2] dark:bg-[#1E293B] overflow-hidden">
                <div
                  className="h-full bg-[#0369A1] dark:bg-[#38BDF8] rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(92, 18 + loadingSeconds * 6)}%` }}
                />
              </div>
              <div className="flex items-center justify-between gap-4 pt-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Press 1–4 to answer, Enter to advance.
                </p>
                <button
                  type="button"
                  onClick={handleCancelLoading}
                  className="px-4 py-2 rounded-lg border border-[#D8D4C8] dark:border-[#2A3B5B] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-[#F6F5F0] dark:hover:bg-[#1A2640] transition-colors whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- SUMMARY SCREEN ---
  if (phase === 'summary') {
    const correctCount = history.filter((h) => h.isCorrect).length;
    const totalCount = Math.max(1, history.length);
    const accuracyPct = Math.round((correctCount / totalCount) * 100);
    const avgTime =
      history.length > 0
        ? (history.reduce((acc, h) => acc + h.responseSec, 0) / history.length).toFixed(1)
        : '0.0';

    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl p-6 sm:p-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E2DFD5] dark:border-[#23304A]">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {modeConfig.title} · {effectiveTopic} · {ageConfig.name}
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-semibold text-slate-950 dark:text-white mt-1">
                  Broadcast Complete
                </h1>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-xs text-slate-500 dark:text-slate-400">Final Score</p>
                <p className="font-mono-tabular text-3xl font-semibold text-[#0369A1] dark:text-[#38BDF8]">
                  {score.toLocaleString()} pts
                </p>
              </div>
            </div>

            {/* 4-column tabular KPI summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-[#F6F5F0] dark:bg-[#0B1120]">
                <p className="text-xs text-slate-500 dark:text-slate-400">Accuracy</p>
                <p className="font-mono-tabular text-2xl font-semibold text-slate-950 dark:text-white mt-1">
                  {accuracyPct}%
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {correctCount} of {totalCount}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#F6F5F0] dark:bg-[#0B1120]">
                <p className="text-xs text-slate-500 dark:text-slate-400">Best Streak</p>
                <p className="font-mono-tabular text-2xl font-semibold text-slate-950 dark:text-white mt-1">
                  {bestStreak}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">In a row</p>
              </div>
              <div className="p-4 rounded-xl bg-[#F6F5F0] dark:bg-[#0B1120]">
                <p className="text-xs text-slate-500 dark:text-slate-400">Peak Tier</p>
                <p className="font-mono-tabular text-2xl font-semibold text-slate-950 dark:text-white mt-1">
                  Tier {peakDifficulty}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {DIFFICULTY_NAMES[peakDifficulty]}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#F6F5F0] dark:bg-[#0B1120]">
                <p className="text-xs text-slate-500 dark:text-slate-400">Avg Pace</p>
                <p className="font-mono-tabular text-2xl font-semibold text-slate-950 dark:text-white mt-1">
                  {avgTime}s
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Per question</p>
              </div>
            </div>

            {savedNotice && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#F0F9FF] dark:bg-[#0369A1]/15 border border-[#BAE6FD] dark:border-[#0369A1]/40 text-sm text-slate-800 dark:text-slate-200">
                <span>{savingResult ? 'Saving session...' : savedNotice}</span>
                {!user && (
                  <button
                    type="button"
                    onClick={signIn}
                    className="px-3.5 py-1.5 rounded-lg bg-[#0369A1] text-white text-xs font-medium hover:bg-[#075985] whitespace-nowrap self-start sm:self-auto"
                  >
                    Sign In with Google
                  </button>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={startQuiz}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white text-sm font-medium transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                Play Again
              </button>
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="px-5 py-2.5 rounded-xl border border-[#D8D4C8] dark:border-[#2A3B5B] text-slate-900 dark:text-white text-sm font-medium hover:bg-[#F6F5F0] dark:hover:bg-[#1A2640] transition-colors whitespace-nowrap"
              >
                Change Mode or Topic
              </button>
              <button
                type="button"
                onClick={onGoToAnalytics}
                className="px-5 py-2.5 rounded-xl text-sm font-medium text-[#0369A1] dark:text-[#38BDF8] hover:underline whitespace-nowrap"
              >
                View Analytics
              </button>
              <button
                type="button"
                onClick={onGoToLeaderboard}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-300 hover:underline whitespace-nowrap"
              >
                <Trophy className="w-4 h-4" />
                Leaderboard
              </button>
            </div>

            {/* Question-by-Question Review */}
            <div className="space-y-4 pt-4 border-t border-[#E2DFD5] dark:border-[#23304A]">
              <h2 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
                Question Review & Explanations
              </h2>
              <div className="divide-y divide-[#E2DFD5] dark:divide-[#23304A]">
                {history.map((item, idx) => (
                  <div key={item.question.id} className="py-4 space-y-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-semibold text-slate-950 dark:text-white">
                        {idx + 1}. {item.question.question}
                      </p>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap shrink-0 ${
                          item.isCorrect
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {item.isCorrect ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            +{item.pointsEarned} pts
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3.5 h-3.5" />
                            Missed
                          </>
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Correct answer:{' '}
                      <span className="font-semibold text-slate-900 dark:text-slate-200">
                        {item.question.options[item.question.correctIndex]}
                      </span>
                      {!item.isCorrect && item.selectedIndex !== null && (
                        <> · Your answer: {item.question.options[item.selectedIndex]}</>
                      )}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {item.question.explanation}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-4">
            <NovaHost
              mood={hostMood}
              message={hostMessage}
              ageGroup={prefs.ageGroup}
              isSpeaking={isSpeaking}
              lipSyncLevel={lipSyncLevel}
              voiceEnabled={prefs.voiceEnabled}
              onToggleVoice={handleToggleVoice}
              onReplaySpeech={handleReplaySpeech}
            />
          </div>
        </div>
      </div>
    );
  }

  // --- ACTIVE PLAYING STAGE ---
  const totalFixed = modeConfig.questionCount;
  const isEndless = mode === 'lightning' || mode === 'survival';

  if (!currentQuestion) {
    return (
      <div className="max-w-[920px] mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-5">
            <NovaHost
              mood="thinking"
              message={prefetchError ? 'We hit a brief delay loading the next question.' : 'Cueing your next adaptive question...'}
              ageGroup={prefs.ageGroup}
              isSpeaking={false}
              lipSyncLevel={0}
              voiceEnabled={prefs.voiceEnabled}
              onToggleVoice={handleToggleVoice}
            />
          </div>
          <div className="md:col-span-7 bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl p-8 space-y-5">
            {fetchingAdaptive ? (
              <>
                <div className="flex items-center gap-2.5 text-[#0369A1] dark:text-[#38BDF8]">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span className="text-sm font-medium">Loading next adaptive question</span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Calibrating Tier {difficulty} ({DIFFICULTY_NAMES[difficulty]}) questions for {effectiveTopic}.
                </p>
              </>
            ) : (
              <>
                <p className="font-display text-xl font-semibold text-slate-950 dark:text-white">
                  {prefetchError || 'Next question batch needs a retry'}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => replenishAdaptiveQuestions(difficulty, false, 3)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white text-sm font-medium transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Retry Next Batch
                  </button>
                  <button
                    type="button"
                    onClick={() => finishQuiz(history, score, bestStreak, peakDifficulty)}
                    className="px-4 py-2.5 rounded-xl border border-[#D8D4C8] dark:border-[#2A3B5B] text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-[#F6F5F0] dark:hover:bg-[#1A2640] transition-colors whitespace-nowrap"
                  >
                    Finish & View Results
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  const progressLabel = isEndless
    ? `Question ${currentIdx + 1}`
    : `Question ${currentIdx + 1} of ${totalFixed}`;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left/Main Interactive Quiz Stage (8 cols) */}
        <div className="lg:col-span-8 space-y-5">
          {/* Unobtrusive Top Studio HUD */}
          <div className="bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-slate-950 dark:text-white whitespace-nowrap">
                {progressLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate max-w-[180px]">{currentQuestion.category}</span>
            </div>

            <div className="flex items-center gap-5 font-mono-tabular text-sm">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 mr-1.5 font-sans">Score</span>
                <span className="font-semibold text-slate-950 dark:text-white">
                  {score.toLocaleString()}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 mr-1.5 font-sans">Streak</span>
                <span className="font-semibold text-amber-700 dark:text-amber-400">{streak}</span>
              </div>
              {mode === 'survival' && (
                <div className="flex items-center gap-1" aria-label={`${lives} shields remaining`}>
                  {[0, 1, 2].map((idx) => (
                    <Heart
                      key={idx}
                      className={`w-4 h-4 ${
                        idx < lives
                          ? 'text-rose-600 fill-rose-600 dark:text-rose-400 dark:fill-rose-400'
                          : 'text-slate-300 dark:text-slate-700'
                      }`}
                    />
                  ))}
                </div>
              )}
              {mode === 'lightning' ? (
                <div
                  className={`inline-flex items-center gap-1.5 font-semibold ${
                    totalBlitzLeft <= 15
                      ? 'text-rose-700 dark:text-rose-400'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  <Clock className="w-4 h-4" />
                  {totalBlitzLeft}s
                </div>
              ) : !untimedRelaxed ? (
                <div
                  className={`inline-flex items-center gap-1.5 font-semibold ${
                    timeLeft <= 5
                      ? 'text-rose-700 dark:text-rose-400'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  <Clock className="w-4 h-4" />
                  {timeLeft}s
                </div>
              ) : (
                <span className="text-xs font-sans text-slate-500 dark:text-slate-400">Relaxed</span>
              )}
            </div>
          </div>

          {/* Question Card */}
          <div className="bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tier {currentQuestion.difficulty} ({DIFFICULTY_NAMES[currentQuestion.difficulty]}) · {modeConfig.title}
              </p>
              <div className="flex items-center gap-1" aria-label={`Difficulty ${currentQuestion.difficulty} of 5`}>
                {[1, 2, 3, 4, 5].map((tier) => (
                  <span
                    key={tier}
                    className={`h-1.5 w-5 rounded-full transition-colors ${
                      tier <= currentQuestion.difficulty
                        ? 'bg-[#0369A1] dark:bg-[#38BDF8]'
                        : 'bg-[#E2DFD5] dark:bg-[#23304A]'
                    }`}
                  />
                ))}
              </div>
            </div>

            <h2 className={`font-display font-semibold text-slate-950 dark:text-white ${ageConfig.textScaleClass}`}>
              {currentQuestion.question}
            </h2>

            {/* 4 Answer Options */}
            <div className="grid grid-cols-1 gap-3">
              {currentQuestion.options.map((opt, idx) => {
                const isEliminated = eliminatedOptions.includes(idx);
                const isCorrectOpt = idx === currentQuestion.correctIndex;
                const isChosen = idx === selectedIndex;

                let stateClasses =
                  'border-[#E2DFD5] dark:border-[#23304A] bg-[#F6F5F0]/45 dark:bg-[#0B1120]/50 hover:border-[#0369A1] dark:hover:border-[#38BDF8] hover:bg-white dark:hover:bg-[#17223A] text-slate-900 dark:text-slate-100';

                if (isRevealed) {
                  if (isCorrectOpt) {
                    stateClasses =
                      'border-emerald-600 dark:border-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100';
                  } else if (isChosen && !isCorrectOpt) {
                    stateClasses =
                      'border-rose-600 dark:border-rose-400 bg-rose-50 dark:bg-rose-950/40 text-rose-950 dark:text-rose-100';
                  } else {
                    stateClasses =
                      'border-[#E2DFD5]/60 dark:border-[#23304A]/60 bg-transparent text-slate-400 dark:text-slate-500';
                  }
                } else if (isEliminated) {
                  stateClasses =
                    'border-dashed border-slate-300 dark:border-slate-700 opacity-40 cursor-not-allowed line-through text-slate-400';
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={isRevealed || isEliminated}
                    onClick={() => submitAnswer(idx)}
                    className={`w-full text-left rounded-xl border transition-all duration-150 flex items-center justify-between gap-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0369A1] ${ageConfig.optionPaddingClass} ${stateClasses}`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="font-mono-tabular text-xs font-semibold w-7 h-7 rounded-lg border border-current/25 flex items-center justify-center shrink-0">
                        {OPTION_KEYS[idx]}
                      </span>
                      <span className="font-medium leading-snug">{opt}</span>
                    </div>

                    {isRevealed && isCorrectOpt && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap shrink-0">
                        <CheckCircle2 className="w-4 h-4" />
                        Correct
                      </span>
                    )}
                    {isRevealed && isChosen && !isCorrectOpt && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 whitespace-nowrap shrink-0">
                        <XCircle className="w-4 h-4" />
                        Your Pick
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Hint Disclosure */}
            {showHint && !isRevealed && (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-sm text-amber-950 dark:text-amber-100">
                <span className="font-semibold">Nova’s Clue: </span>
                {currentQuestion.hint}
              </div>
            )}

            {/* Lifelines or Post-Answer Explanation & Next CTA */}
            {!isRevealed ? (
              <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2DFD5] dark:border-[#23304A]">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={showHint}
                    onClick={handleRevealHint}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D8D4C8] dark:border-[#2A3B5B] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-[#F6F5F0] dark:hover:bg-[#1A2640] disabled:opacity-45 transition-colors whitespace-nowrap"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    Ask Nova for Clue
                  </button>
                  <button
                    type="button"
                    disabled={eliminatedOptions.length > 0 || fiftyFiftyUsedCount >= 2}
                    onClick={handleUseFiftyFifty}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D8D4C8] dark:border-[#2A3B5B] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-[#F6F5F0] dark:hover:bg-[#1A2640] disabled:opacity-45 transition-colors whitespace-nowrap"
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    50 / 50 ({2 - fiftyFiftyUsedCount} left)
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    stopHostAudio();
                    setPhase('setup');
                  }}
                  className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  End Round
                </button>
              </div>
            ) : (
              <div className="pt-4 border-t border-[#E2DFD5] dark:border-[#23304A] space-y-4">
                <div className="p-4 rounded-xl bg-[#F6F5F0] dark:bg-[#0B1120] space-y-1">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Insight & Explanation
                  </p>
                  <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                    {currentQuestion.explanation}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {fetchingAdaptive ? 'Calibrating next adaptive tier...' : difficultyNote}
                  </span>
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white text-sm font-medium transition-colors whitespace-nowrap"
                  >
                    {!isEndless && currentIdx + 1 >= Math.min(totalFixed, questions.length)
                      ? 'View Final Results'
                      : 'Next Question'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Animated Humanoid Host Nova + Adaptive Engine Readout (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          <NovaHost
            mood={hostMood}
            message={hostMessage}
            ageGroup={prefs.ageGroup}
            isSpeaking={isSpeaking}
            lipSyncLevel={lipSyncLevel}
            voiceEnabled={prefs.voiceEnabled}
            onToggleVoice={handleToggleVoice}
            onReplaySpeech={handleReplaySpeech}
          />

          <div className="bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                <TrendingUp className="w-4 h-4 text-[#0369A1] dark:text-[#38BDF8]" />
                Adaptive Calibration
              </span>
              <span className="font-mono-tabular text-xs font-semibold text-[#0369A1] dark:text-[#38BDF8]">
                Tier {difficulty} / 5
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {difficultyNote}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
