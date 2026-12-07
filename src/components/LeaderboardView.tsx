import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { Award, Lock, RefreshCw, Trophy } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { AGE_GROUP_CONFIGS, AgeGroup, AvatarAccent, LeaderboardDoc } from '../types/quiz';

const ACCENT_BG: Record<AvatarAccent, string> = {
  cerulean: 'bg-[#0369A1] text-white',
  amber: 'bg-amber-600 text-white',
  emerald: 'bg-emerald-700 text-white',
  slate: 'bg-slate-800 text-white',
};

export function LeaderboardView({ onPlayNow }: { onPlayNow: () => void }) {
  const { user, authReady, signingIn, signIn, leaderboardMe } = useAuth();
  const [entries, setEntries] = useState<LeaderboardDoc[]>([]);
  const [loading, setLoading] = useState(false);
  const [division, setDivision] = useState<'all' | AgeGroup>('all');

  const fetchLeaderboard = useCallback(async () => {
    if (!authReady || !user) return;
    setLoading(true);
    const path = 'leaderboard';
    try {
      const q = query(
        collection(db, path),
        where('isPublic', '==', true),
        limit(50)
      );
      const snap = await getDocs(q);
      const rows = snap.docs.map((d) => d.data() as LeaderboardDoc);
      rows.sort((a, b) => b.totalScore - a.totalScore);
      setEntries(rows);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    } finally {
      setLoading(false);
    }
  }, [authReady, user]);

  useEffect(() => {
    fetchLeaderboard();
  }, [fetchLeaderboard]);

  const filteredEntries = useMemo(() => {
    if (division === 'all') return entries;
    return entries.filter((e) => e.ageGroup === division);
  }, [entries, division]);

  const myRank = useMemo(() => {
    if (!user) return null;
    const idx = filteredEntries.findIndex((e) => e.userId === user.uid);
    return idx >= 0 ? idx + 1 : null;
  }, [filteredEntries, user]);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      {/* Header & Division Filter */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Global Standings · Verified Players · Updated Live
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-slate-950 dark:text-white mt-1">
            Studio Leaderboard
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-xl overflow-x-auto">
            {(['all', 'kids', 'teens', 'adults', 'seniors'] as const).map((div) => (
              <button
                key={div}
                type="button"
                onClick={() => setDivision(div)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  division === div
                    ? 'bg-[#0369A1] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {div === 'all' ? 'All Divisions' : AGE_GROUP_CONFIGS[div].name}
              </button>
            ))}
          </div>

          {user && (
            <button
              type="button"
              onClick={fetchLeaderboard}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D8D4C8] dark:border-[#2A3B5B] bg-white dark:bg-[#131C31] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-[#F6F5F0] dark:hover:bg-[#1A2640] transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          )}
        </div>
      </div>

      {/* Unauthenticated Gate */}
      {!user ? (
        <div className="bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl p-8 sm:p-12 text-center max-w-2xl mx-auto space-y-5">
          <div className="w-12 h-12 rounded-xl bg-[#F0F9FF] dark:bg-[#0369A1]/20 text-[#0369A1] dark:text-[#38BDF8] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="font-display text-2xl font-semibold text-slate-950 dark:text-white">
            Sign in to view global standings
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-md mx-auto">
            Sign in with your Google account to sync your QUIZVERSE score, climb age-division rankings, and preserve your performance analytics across devices.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={signIn}
              disabled={signingIn}
              className="px-6 py-2.5 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white text-sm font-medium transition-colors whitespace-nowrap"
            >
              {signingIn ? 'Signing In...' : 'Sign In with Google'}
            </button>
            <button
              type="button"
              onClick={onPlayNow}
              className="px-5 py-2.5 rounded-xl border border-[#D8D4C8] dark:border-[#2A3B5B] text-slate-900 dark:text-white text-sm font-medium hover:bg-[#F6F5F0] dark:hover:bg-[#1A2640] transition-colors whitespace-nowrap"
            >
              Play as Guest
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Current Player Standing Strip */}
          {leaderboardMe && (
            <div className="bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl p-5 sm:p-6 grid grid-cols-2 sm:grid-cols-4 gap-6">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Your Standing</p>
                <p className="font-mono-tabular text-2xl font-semibold text-[#0369A1] dark:text-[#38BDF8] mt-1">
                  {myRank ? `#${myRank}` : leaderboardMe.isPublic ? 'Unranked' : 'Hidden'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Cumulative Score</p>
                <p className="font-mono-tabular text-2xl font-semibold text-slate-950 dark:text-white mt-1">
                  {leaderboardMe.totalScore.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Studio Rank</p>
                <p className="font-display text-2xl font-semibold text-slate-950 dark:text-white mt-1">
                  {leaderboardMe.rankTier}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Best Streak</p>
                <p className="font-mono-tabular text-2xl font-semibold text-slate-950 dark:text-white mt-1">
                  {leaderboardMe.bestStreak} · Tier {leaderboardMe.highestDifficulty}
                </p>
              </div>
            </div>
          )}

          {/* Standings Table */}
          <div className="bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl overflow-hidden">
            {loading ? (
              <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">
                Loading global standings...
              </div>
            ) : filteredEntries.length === 0 ? (
              <div className="p-12 text-center space-y-4">
                <Trophy className="w-8 h-8 text-amber-500 mx-auto" />
                <p className="font-display text-xl font-semibold text-slate-950 dark:text-white">
                  No standings in this division yet
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Complete a quiz round to claim the opening spot on the board.
                </p>
                <button
                  type="button"
                  onClick={onPlayNow}
                  className="px-5 py-2.5 rounded-xl bg-[#0369A1] text-white text-sm font-medium hover:bg-[#075985] transition-colors whitespace-nowrap"
                >
                  Start a Quiz Round
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2DFD5] dark:border-[#23304A] text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-3.5 px-5 w-16">Rank</th>
                      <th className="py-3.5 px-5">Player</th>
                      <th className="py-3.5 px-5">Division</th>
                      <th className="py-3.5 px-5 text-right">Score</th>
                      <th className="py-3.5 px-5 text-right">Accuracy</th>
                      <th className="py-3.5 px-5 text-right">Best Streak</th>
                      <th className="py-3.5 px-5 text-right">Runs</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2DFD5] dark:divide-[#23304A] text-sm">
                    {filteredEntries.map((row, idx) => {
                      const isMe = row.userId === user.uid;
                      const acc =
                        row.totalQuestions > 0
                          ? Math.round((row.correctAnswers / row.totalQuestions) * 100)
                          : 0;
                      const initials = row.displayName
                        .split(' ')
                        .map((w) => w[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase();

                      return (
                        <tr
                          key={row.userId}
                          className={
                            isMe
                              ? 'bg-[#F0F9FF]/70 dark:bg-[#0369A1]/15'
                              : 'hover:bg-[#F6F5F0]/60 dark:hover:bg-[#0B1120]/40 transition-colors'
                          }
                        >
                          <td className="py-4 px-5 font-mono-tabular font-semibold text-slate-900 dark:text-white">
                            {idx === 0 ? (
                              <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                                <Award className="w-4 h-4" />1
                              </span>
                            ) : (
                              `#${idx + 1}`
                            )}
                          </td>
                          <td className="py-4 px-5">
                            <div className="flex items-center gap-3">
                              <div
                                className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-semibold shrink-0 ${
                                  ACCENT_BG[row.avatarAccent] || ACCENT_BG.cerulean
                                }`}
                              >
                                {initials}
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium text-slate-950 dark:text-white truncate">
                                  {row.displayName} {isMe ? '(You)' : ''}
                                </p>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  {row.rankTier} · Peak Tier {row.highestDifficulty}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-4 px-5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {AGE_GROUP_CONFIGS[row.ageGroup]?.name || 'Challengers'}
                          </td>
                          <td className="py-4 px-5 text-right font-mono-tabular font-semibold text-slate-950 dark:text-white">
                            {row.totalScore.toLocaleString()}
                          </td>
                          <td className="py-4 px-5 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                            {acc}%
                          </td>
                          <td className="py-4 px-5 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                            {row.bestStreak}
                          </td>
                          <td className="py-4 px-5 text-right font-mono-tabular text-slate-600 dark:text-slate-400">
                            {row.quizzesCompleted}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
