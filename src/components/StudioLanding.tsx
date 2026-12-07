import React, { useState } from 'react';
import { ArrowRight, Compass, Flame, Layers, Sparkles, Timer } from 'lucide-react';
import {
  AGE_GROUP_CONFIGS,
  AgeGroup,
  GENERATED_ASSETS,
  QUIZ_MODE_CONFIGS,
  QuizMode,
} from '../types/quiz';

interface StudioLandingProps {
  selectedAgeGroup: AgeGroup;
  onSelectAgeGroup: (age: AgeGroup) => void;
  onLaunchQuiz: (opts: { mode: QuizMode; topic?: string }) => void;
  totalSessions: number;
  bestStreak: number;
  totalScore: number;
}

const AGE_ORDER: AgeGroup[] = ['kids', 'teens', 'adults', 'seniors'];

export function StudioLanding({
  selectedAgeGroup,
  onSelectAgeGroup,
  onLaunchQuiz,
  totalSessions,
  bestStreak,
  totalScore,
}: StudioLandingProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [arenaImgFailed, setArenaImgFailed] = useState(false);
  const [expeditionImgFailed, setExpeditionImgFailed] = useState(false);
  const [hostImgFailed, setHostImgFailed] = useState(false);

  const activeAge = AGE_GROUP_CONFIGS[selectedAgeGroup];

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-16">
      {/* Section 1: Balanced Two-Column Studio Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between py-2">
          <div className="space-y-6">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              AI-Powered Broadcast Quiz Studio · Adaptive Difficulty · Live Host Nova
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold tracking-tight text-slate-950 dark:text-white leading-[1.06] max-w-xl">
              Every question crafted live for the way you think.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Step onto the QUIZVERSE stage with Nova, your animated humanoid AI host. Experience fresh Gemini-generated questions calibrated in real time to your age tier, curiosity, and mastery level.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                onClick={() => onLaunchQuiz({ mode: 'classic' })}
                className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-[#0369A1] hover:bg-[#075985] dark:bg-[#0284C7] dark:hover:bg-[#0369A1] text-white font-medium text-sm sm:text-base transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0369A1]"
              >
                Enter Quiz Studio
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onLaunchQuiz({ mode: 'daily', topic: 'Daily Global Broadcast' })}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#D8D4C8] dark:border-[#2A3B5B] bg-white dark:bg-[#131C31] hover:bg-[#EFECE4] dark:hover:bg-[#1A2640] text-slate-900 dark:text-slate-100 font-medium text-sm sm:text-base transition-colors whitespace-nowrap"
              >
                Play Daily Broadcast
              </button>
            </div>
          </div>

          {/* Quiet Proof / Personal Record Strip */}
          <div className="mt-10 pt-6 border-t border-[#E2DFD5] dark:border-[#23304A] grid grid-cols-3 gap-6">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Active Tier</p>
              <p className="font-display text-lg font-semibold text-slate-900 dark:text-white mt-0.5 truncate">
                {activeAge.name}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Your Score</p>
              <p className="font-mono-tabular text-lg font-semibold text-slate-900 dark:text-white mt-0.5">
                {totalScore.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Best Streak</p>
              <p className="font-mono-tabular text-lg font-semibold text-slate-900 dark:text-white mt-0.5">
                {bestStreak} · {totalSessions} {totalSessions === 1 ? 'run' : 'runs'}
              </p>
            </div>
          </div>
        </div>

        {/* Right Hero Architectural Stage Visual */}
        <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-[#E2DFD5] dark:border-[#23304A] bg-[#162033] min-h-[320px] lg:min-h-[440px]">
          {!heroImgFailed ? (
            <img
              src={GENERATED_ASSETS.heroStage}
              alt="QUIZVERSE architectural broadcast studio stage with warm oak and brass podiums"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full object-cover lg:h-full"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#1B2B48] to-[#0F172A] text-slate-200 p-8">
              <Compass className="w-10 h-10 text-amber-400 mb-3" />
              <p className="font-display text-xl font-semibold">QUIZVERSE Broadcast Stage</p>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/25 to-transparent" />
          <div className="absolute bottom-0 inset-x-0 p-6 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs text-amber-300/95 font-medium">
                Live Adaptive Engine · Zero Repeated Questions
              </p>
              <p className="font-display text-xl sm:text-2xl font-semibold text-white mt-1">
                Hosted by Nova across five mastery tiers
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Full-Width 4-Column Age-Specific Experience Selector */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-950 dark:text-white">
              Choose your age-calibrated studio
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-1">
              Vocabulary, timer pacing, typography scale, and Nova’s hosting persona adapt automatically.
            </p>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
            Selected: {activeAge.name} ({activeAge.ageRange})
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {AGE_ORDER.map((ageId) => {
            const cfg = AGE_GROUP_CONFIGS[ageId];
            const isSelected = selectedAgeGroup === ageId;
            return (
              <button
                key={ageId}
                type="button"
                onClick={() => onSelectAgeGroup(ageId)}
                className={`text-left p-5 rounded-2xl border transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0369A1] ${
                  isSelected
                    ? 'bg-white dark:bg-[#131C31] border-[#0369A1] dark:border-[#38BDF8] shadow-sm'
                    : 'bg-white/70 dark:bg-[#131C31]/60 border-[#E2DFD5] dark:border-[#23304A] hover:bg-white dark:hover:bg-[#131C31]'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2 mb-2">
                  <h3 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
                    {cfg.name}
                  </h3>
                  <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {cfg.ageRange}
                  </span>
                </div>
                <p className="text-xs font-medium text-[#0369A1] dark:text-[#38BDF8] mb-2">
                  {cfg.hostRole} · {cfg.questionTimerSec}s pace
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {cfg.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 3: Signature Quiz Modes & Featured Editorial Showcases */}
      <section className="space-y-6">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-950 dark:text-white">
            Five ways to challenge your mind
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-1">
            Launch directly into any format below or synthesize a custom quiz on any subject imaginable.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Featured Card 1: Adaptive Studio */}
          <div className="lg:col-span-5 bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl overflow-hidden flex flex-col">
            <div className="aspect-[4/3] bg-slate-200 dark:bg-slate-800 overflow-hidden">
              {!arenaImgFailed ? (
                <img
                  src={GENERATED_ASSETS.modeArena}
                  alt="Brass astrolabe, ceramic stopwatch, and frosted prisms on slate tabletop"
                  referrerPolicy="no-referrer"
                  onError={() => setArenaImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-slate-800 text-amber-300">
                  <Layers className="w-8 h-8" />
                </div>
              )}
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {QUIZ_MODE_CONFIGS.classic.subtitle}
                </p>
                <h3 className="font-display text-xl font-semibold text-slate-950 dark:text-white mt-1">
                  {QUIZ_MODE_CONFIGS.classic.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                  {QUIZ_MODE_CONFIGS.classic.description}
                </p>
              </div>
              <button
                onClick={() => onLaunchQuiz({ mode: 'classic' })}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-sm font-medium hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                Start Adaptive Studio
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Featured Card 2: Curated Expedition / Custom Studio */}
          <div className="lg:col-span-4 bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl overflow-hidden flex flex-col">
            <div className="aspect-[4/3] bg-slate-200 dark:bg-slate-800 overflow-hidden">
              {!expeditionImgFailed ? (
                <img
                  src={GENERATED_ASSETS.modeExpedition}
                  alt="Sunlit museum cabinet with ivory globe, botanical prints, crystal, and compass"
                  referrerPolicy="no-referrer"
                  onError={() => setExpeditionImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-slate-800 text-emerald-300">
                  <Sparkles className="w-8 h-8" />
                </div>
              )}
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {QUIZ_MODE_CONFIGS.custom.subtitle}
                </p>
                <h3 className="font-display text-xl font-semibold text-slate-950 dark:text-white mt-1">
                  {QUIZ_MODE_CONFIGS.custom.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                  {QUIZ_MODE_CONFIGS.custom.description}
                </p>
              </div>
              <button
                onClick={() => onLaunchQuiz({ mode: 'custom' })}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#D8D4C8] dark:border-[#2A3B5B] text-slate-900 dark:text-white text-sm font-medium hover:bg-[#F6F5F0] dark:hover:bg-[#1A2640] transition-colors whitespace-nowrap"
              >
                Create Custom Topic
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Right Column: Meet Nova + Compact Speed/Survival Modes */}
          <div className="lg:col-span-3 flex flex-col gap-4">
            <div className="bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl overflow-hidden flex-1 flex flex-col">
              <div className="h-44 bg-[#142038] overflow-hidden relative">
                {!hostImgFailed ? (
                  <img
                    src={GENERATED_ASSETS.hostPortrait}
                    alt="Editorial portrait of Nova, the humanoid AI quiz host"
                    referrerPolicy="no-referrer"
                    onError={() => setHostImgFailed(true)}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-amber-300 font-display text-lg">
                    Nova · AI Host
                  </div>
                )}
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Animated Host · Optional Gemini Voice
                  </p>
                  <h3 className="font-display text-lg font-semibold text-slate-950 dark:text-white mt-1">
                    Meet Nova
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                    Reacts live with facial expressions, voice lip-sync, hints, and tailored coaching.
                  </p>
                </div>
              </div>
            </div>

            <button
              onClick={() => onLaunchQuiz({ mode: 'lightning' })}
              className="text-left p-5 rounded-2xl bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] hover:border-[#0369A1] dark:hover:border-[#38BDF8] transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-semibold text-base text-slate-950 dark:text-white">
                  Lightning Blitz
                </span>
                <Timer className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                90 seconds · Speed multipliers
              </p>
            </button>

            <button
              onClick={() => onLaunchQuiz({ mode: 'survival' })}
              className="text-left p-5 rounded-2xl bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] hover:border-[#0369A1] dark:hover:border-[#38BDF8] transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-semibold text-base text-slate-950 dark:text-white">
                  Survival Gauntlet
                </span>
                <Flame className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                3 shields · Escalating master tiers
              </p>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
