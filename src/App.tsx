import React, { useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ActiveTab, TopNav } from './components/TopNav';
import { StudioLanding } from './components/StudioLanding';
import { QuizArena } from './components/QuizArena';
import { LeaderboardView } from './components/LeaderboardView';
import { AnalyticsView } from './components/AnalyticsView';
import { ProfileView } from './components/ProfileView';
import { QuizMode } from './types/quiz';

function QuizverseShell() {
  const { prefs, updatePreferences, sessions, leaderboardMe } = useAuth();
  const [activeTab, setActiveTab] = useState<ActiveTab>('studio');
  const [launchMode, setLaunchMode] = useState<QuizMode>('classic');
  const [launchTopic, setLaunchTopic] = useState<string | undefined>(undefined);

  const totalScore =
    leaderboardMe?.totalScore ?? sessions.reduce((sum, s) => sum + s.score, 0);
  const bestStreak =
    leaderboardMe?.bestStreak ?? sessions.reduce((best, s) => Math.max(best, s.bestStreak), 0);
  const totalSessions = leaderboardMe?.quizzesCompleted ?? sessions.length;

  const handleLaunchQuiz = (opts: { mode: QuizMode; topic?: string }) => {
    setLaunchMode(opts.mode);
    setLaunchTopic(opts.topic);
    setActiveTab('play');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F0] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F8FAFC] transition-colors">
      <TopNav activeTab={activeTab} onNavigate={handleNavigate} />

      <main className="flex-1">
        {activeTab === 'studio' && (
          <StudioLanding
            selectedAgeGroup={prefs.ageGroup}
            onSelectAgeGroup={(age) => updatePreferences({ ageGroup: age })}
            onLaunchQuiz={handleLaunchQuiz}
            totalSessions={totalSessions}
            bestStreak={bestStreak}
            totalScore={totalScore}
          />
        )}

        {activeTab === 'play' && (
          <QuizArena
            initialMode={launchMode}
            initialTopic={launchTopic}
            onGoToAnalytics={() => handleNavigate('analytics')}
            onGoToLeaderboard={() => handleNavigate('leaderboard')}
          />
        )}

        {activeTab === 'leaderboard' && (
          <LeaderboardView onPlayNow={() => handleLaunchQuiz({ mode: 'classic' })} />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView
            onLaunchCustomTopic={(topic, mode = 'custom') =>
              handleLaunchQuiz({ mode, topic })
            }
          />
        )}

        {activeTab === 'profile' && <ProfileView />}
      </main>

      <footer className="border-t border-[#E2DFD5] dark:border-[#23304A] mt-16">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <p className="font-display font-semibold text-slate-700 dark:text-slate-300">
            QUIZVERSE
          </p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => handleNavigate('studio')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              Studio
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('play')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              Play
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('leaderboard')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              Leaderboard
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('profile')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              Settings
            </button>
          </div>
          <p>© {new Date().getFullYear()} QUIZVERSE</p>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <QuizverseShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
