import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, BarChart3, Loader2, Sparkles } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { fetchCoachBrief } from '../lib/api';
import {
  AGE_GROUP_CONFIGS,
  CoachBrief,
  DIFFICULTY_NAMES,
  QUIZ_MODE_CONFIGS,
  QuizMode,
} from '../types/quiz';

interface AnalyticsViewProps {
  onLaunchCustomTopic: (topic: string, mode?: QuizMode) => void;
}

export function AnalyticsView({ onLaunchCustomTopic }: AnalyticsViewProps) {
  const { sessions, prefs, user } = useAuth();
  const [coachBrief, setCoachBrief] = useState<CoachBrief | null>(null);
  const [loadingCoach, setLoadingCoach] = useState(false);
  const [coachError, setCoachError] = useState<string | null>(null);

  const summary = useMemo(() => {
    const totalRuns = sessions.length;
    const totalScore = sessions.reduce((acc, s) => acc + s.score, 0);
    const totalCorrect = sessions.reduce((acc, s) => acc + s.correctCount, 0);
    const totalQuestions = sessions.reduce((acc, s) => acc + s.totalCount, 0);
    const accuracy = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;
    const bestStreak = sessions.reduce((acc, s) => Math.max(acc, s.bestStreak), 0);
    const peakDifficulty = sessions.reduce((acc, s) => Math.max(acc, s.peakDifficulty), 1);
    const avgResponse =
      totalRuns > 0
        ? Number((sessions.reduce((acc, s) => acc + s.avgResponseSec, 0) / totalRuns).toFixed(1))
        : 0;
    return {
      totalRuns,
      totalScore,
      totalCorrect,
      totalQuestions,
      accuracy,
      bestStreak,
      peakDifficulty,
      avgResponse,
    };
  }, [sessions]);

  const trendData = useMemo(() => {
    return [...sessions]
      .slice(0, 12)
      .reverse()
      .map((s, idx) => ({
        run: `Run ${idx + 1}`,
        score: s.score,
        accuracy: Math.round((s.correctCount / Math.max(1, s.totalCount)) * 100),
        tier: s.peakDifficulty,
      }));
  }, [sessions]);

  const topicStats = useMemo(() => {
    const map = new Map<string, { correct: number; total: number; runs: number }>();
    for (const s of sessions) {
      const label = s.topic.length > 26 ? `${s.topic.slice(0, 24)}…` : s.topic;
      const cur = map.get(label) || { correct: 0, total: 0, runs: 0 };
      cur.correct += s.correctCount;
      cur.total += s.totalCount;
      cur.runs += 1;
      map.set(label, cur);
    }
    return Array.from(map.entries())
      .map(([topic, val]) => ({
        topic,
        accuracy: Math.round((val.correct / Math.max(1, val.total)) * 100),
        count: val.runs,
      }))
      .sort((a, b) => b.accuracy - a.accuracy)
      .slice(0, 8);
  }, [sessions]);

  const handleGenerateCoachBrief = async () => {
    setLoadingCoach(true);
    setCoachError(null);
    try {
      const result = await fetchCoachBrief(prefs.ageGroup, summary, topicStats);
      setCoachBrief(result);
    } catch (err: unknown) {
      setCoachError(err instanceof Error ? err.message : 'Unable to generate coaching brief.');
    } finally {
      setLoadingCoach(false);
    }
  };

  if (sessions.length === 0) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="max-w-xl mx-auto bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#F0F9FF] dark:bg-[#0369A1]/20 text-[#0369A1] dark:text-[#38BDF8] flex items-center justify-center mx-auto">
            <BarChart3 className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-semibold text-slate-950 dark:text-white">
            Your analytics studio awaits its first run
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Complete a quiz session to unlock accuracy trends, subject mastery charts, response-time telemetry, and Nova’s personalized Gemini study recommendations.
          </p>
          <button
            type="button"
            onClick={() => onLaunchCustomTopic(AGE_GROUP_CONFIGS[prefs.ageGroup].recommendedTopics[0], 'classic')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white text-sm font-medium transition-colors whitespace-nowrap"
          >
            Play Your First Quiz
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Learning Analytics · {user ? 'Synced to Cloud' : 'Stored Locally'} · {summary.totalRuns} Completed Runs
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-slate-950 dark:text-white mt-1">
            Performance & Mastery
          </h1>
        </div>

        <button
          type="button"
          onClick={handleGenerateCoachBrief}
          disabled={loadingCoach}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white text-sm font-medium transition-colors whitespace-nowrap self-start sm:self-auto disabled:opacity-60"
        >
          {loadingCoach ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Analyzing Performance...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              Generate Nova Coaching Brief
            </>
          )}
        </button>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Cumulative Score</p>
          <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-slate-950 dark:text-white mt-1">
            {summary.totalScore.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Across {summary.totalRuns} sessions
          </p>
        </div>
        <div className="bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Overall Accuracy</p>
          <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-emerald-700 dark:text-emerald-400 mt-1">
            {summary.accuracy}%
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {summary.totalCorrect} of {summary.totalQuestions} questions
          </p>
        </div>
        <div className="bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Best Streak</p>
          <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-amber-700 dark:text-amber-400 mt-1">
            {summary.bestStreak}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Avg pace {summary.avgResponse}s / question
          </p>
        </div>
        <div className="bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Peak Adaptive Tier</p>
          <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-[#0369A1] dark:text-[#38BDF8] mt-1">
            Tier {summary.peakDifficulty}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {DIFFICULTY_NAMES[summary.peakDifficulty]}
          </p>
        </div>
      </div>

      {/* Gemini Coaching Brief Panel */}
      {coachError && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-sm text-rose-800 dark:text-rose-200">
          {coachError}
        </div>
      )}

      {coachBrief && (
        <section className="bg-white dark:bg-[#131C31] border border-[#0369A1]/40 dark:border-[#38BDF8]/40 rounded-2xl p-6 sm:p-8 space-y-6">
          <div>
            <p className="text-xs font-medium text-[#0369A1] dark:text-[#38BDF8]">
              Nova’s Personalized Coaching Brief
            </p>
            <h2 className="font-display text-2xl font-semibold text-slate-950 dark:text-white mt-1">
              {coachBrief.headline}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed max-w-3xl">
              {coachBrief.summary}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {coachBrief.recommendations.map((rec, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-[#F6F5F0] dark:bg-[#0B1120] flex flex-col justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                    Suggested Tier {rec.suggestedDifficulty}
                  </p>
                  <h3 className="font-display font-semibold text-base text-slate-950 dark:text-white mt-0.5">
                    {rec.topic}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                    {rec.reason}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onLaunchCustomTopic(rec.topic, 'custom')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0369A1] dark:text-[#38BDF8] hover:underline self-start"
                >
                  Practice This Topic
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Accuracy Trajectory Chart */}
        <div className="bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
              Accuracy Progression
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Percentage correct across your most recent sessions
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="accGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0369A1" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#0369A1" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" strokeOpacity={0.2} />
                <XAxis dataKey="run" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} unit="%" />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E2DFD5',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="accuracy"
                  name="Accuracy"
                  stroke="#0369A1"
                  strokeWidth={2.5}
                  fill="url(#accGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Topic Mastery Chart */}
        <div className="bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
              Subject Mastery Breakdown
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Average accuracy percentage by quiz domain
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topicStats}
                layout="vertical"
                margin={{ top: 8, right: 16, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" strokeOpacity={0.2} />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} unit="%" />
                <YAxis
                  type="category"
                  dataKey="topic"
                  width={130}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E2DFD5',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="accuracy" name="Accuracy %" fill="#D97706" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Session History Table */}
      <div className="bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2DFD5] dark:border-[#23304A]">
          <h2 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
            Recent Studio Sessions
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2DFD5] dark:border-[#23304A] text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-6">Topic</th>
                <th className="py-3 px-4">Mode</th>
                <th className="py-3 px-4 text-right">Score</th>
                <th className="py-3 px-4 text-right">Accuracy</th>
                <th className="py-3 px-4 text-right">Peak Tier</th>
                <th className="py-3 px-6 text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DFD5] dark:divide-[#23304A] text-sm">
              {sessions.slice(0, 15).map((s) => {
                const pct = Math.round((s.correctCount / Math.max(1, s.totalCount)) * 100);
                return (
                  <tr key={s.sessionId} className="hover:bg-[#F6F5F0]/60 dark:hover:bg-[#0B1120]/40">
                    <td className="py-3.5 px-6 font-medium text-slate-950 dark:text-white">
                      {s.topic}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {QUIZ_MODE_CONFIGS[s.mode]?.title || s.mode}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-tabular font-semibold text-slate-950 dark:text-white">
                      {s.score.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                      {pct}% ({s.correctCount}/{s.totalCount})
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-600 dark:text-slate-300">
                      Tier {s.peakDifficulty}
                    </td>
                    <td className="py-3.5 px-6 text-right text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(s.createdAtMs).toLocaleDateString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
