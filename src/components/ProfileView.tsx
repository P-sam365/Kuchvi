import React, { useEffect, useState } from 'react';
import { Check, LogOut, Moon, Sun, UserCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  AGE_GROUP_CONFIGS,
  AgeGroup,
  AvatarAccent,
  SCHEMA_LIMITS,
} from '../types/quiz';

const ACCENTS: Array<{ id: AvatarAccent; label: string; swatch: string }> = [
  { id: 'cerulean', label: 'Cerulean', swatch: 'bg-[#0369A1]' },
  { id: 'amber', label: 'Brass Amber', swatch: 'bg-amber-600' },
  { id: 'emerald', label: 'Emerald', swatch: 'bg-emerald-700' },
  { id: 'slate', label: 'Obsidian', swatch: 'bg-slate-800' },
];

export function ProfileView() {
  const { user, signingIn, authError, prefs, leaderboardMe, signIn, signOut, updatePreferences } =
    useAuth();

  const [nameDraft, setNameDraft] = useState(prefs.displayName);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    setNameDraft(prefs.displayName);
  }, [prefs.displayName]);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updatePreferences({ displayName: nameDraft });
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2200);
    } finally {
      setSaving(false);
    }
  };

  const initials = prefs.displayName
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const activeSwatch = ACCENTS.find((a) => a.id === prefs.avatarAccent)?.swatch || 'bg-[#0369A1]';

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      <div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Account & Personalization · Age Experience · Privacy Controls
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-slate-950 dark:text-white mt-1">
          Player Profile
        </h1>
      </div>

      {/* Account Card */}
      <section className="bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center font-display text-xl font-bold text-white shrink-0 ${activeSwatch}`}
          >
            {initials}
          </div>
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-950 dark:text-white">
              {prefs.displayName}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {user
                ? `${user.email} · ${leaderboardMe?.rankTier || 'Novice'} Rank`
                : 'Guest mode (stored on this device)'}
            </p>
          </div>
        </div>

        <div>
          {user ? (
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#D8D4C8] dark:border-[#2A3B5B] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-[#F6F5F0] dark:hover:bg-[#1A2640] transition-colors whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={signIn}
              disabled={signingIn}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white text-sm font-medium transition-colors whitespace-nowrap"
            >
              <UserCheck className="w-4 h-4" />
              {signingIn ? 'Signing In...' : 'Sign In with Google'}
            </button>
          )}
        </div>
      </section>

      {authError && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-sm text-rose-800 dark:text-rose-200">
          {authError}
        </div>
      )}

      {/* Identity & Age Experience Form */}
      <section className="bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl p-6 sm:p-8 space-y-8">
        <form onSubmit={handleSaveName} className="space-y-3">
          <label
            htmlFor="display-name-input"
            className="block text-sm font-semibold text-slate-900 dark:text-white"
          >
            Studio Display Name
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              id="display-name-input"
              type="text"
              maxLength={SCHEMA_LIMITS.DISPLAY_NAME_MAX}
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              className="flex-1 px-4 py-2.5 rounded-xl border border-[#D8D4C8] dark:border-[#2A3B5B] bg-[#F6F5F0]/50 dark:bg-[#0B1120] text-slate-950 dark:text-white focus:outline-2 focus:outline-[#0369A1]"
            />
            <button
              type="submit"
              disabled={saving || !nameDraft.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-sm font-medium hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors whitespace-nowrap disabled:opacity-50"
            >
              {savedToast ? (
                <>
                  <Check className="w-4 h-4" />
                  Saved
                </>
              ) : (
                'Save Name'
              )}
            </button>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Shown on the global leaderboard (your email address is never shared publicly).
          </p>
        </form>

        {/* Monogram Accent */}
        <div className="space-y-3 pt-6 border-t border-[#E2DFD5] dark:border-[#23304A]">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">Monogram Accent</p>
          <div className="flex flex-wrap gap-3">
            {ACCENTS.map((accent) => {
              const active = prefs.avatarAccent === accent.id;
              return (
                <button
                  key={accent.id}
                  type="button"
                  onClick={() => updatePreferences({ avatarAccent: accent.id })}
                  className={`inline-flex items-center gap-2.5 px-4 py-2 rounded-xl border text-sm font-medium transition-colors ${
                    active
                      ? 'border-[#0369A1] dark:border-[#38BDF8] bg-[#F0F9FF]/60 dark:bg-[#0369A1]/15 text-slate-950 dark:text-white'
                      : 'border-[#E2DFD5] dark:border-[#23304A] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className={`w-3.5 h-3.5 rounded-full ${accent.swatch}`} />
                  {accent.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Age Experience Tier */}
        <div className="space-y-3 pt-6 border-t border-[#E2DFD5] dark:border-[#23304A]">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            Age-Calibrated Experience
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(['kids', 'teens', 'adults', 'seniors'] as AgeGroup[]).map((ag) => {
              const cfg = AGE_GROUP_CONFIGS[ag];
              const active = prefs.ageGroup === ag;
              return (
                <button
                  key={ag}
                  type="button"
                  onClick={() => updatePreferences({ ageGroup: ag })}
                  className={`text-left p-4 rounded-xl border transition-colors ${
                    active
                      ? 'border-[#0369A1] dark:border-[#38BDF8] bg-[#F0F9FF]/60 dark:bg-[#0369A1]/15'
                      : 'border-[#E2DFD5] dark:border-[#23304A] hover:bg-[#F6F5F0]/50 dark:hover:bg-[#0B1120]/50'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display font-semibold text-sm text-slate-950 dark:text-white">
                      {cfg.name}
                    </span>
                    <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                      {cfg.ageRange}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {cfg.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Studio Preferences */}
        <div className="space-y-4 pt-6 border-t border-[#E2DFD5] dark:border-[#23304A]">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            Studio Environment & Privacy
          </p>

          <div className="flex items-center justify-between gap-4 py-2">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">Color Mode</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Switch between Daylight Alabaster and Obsidian Broadcast Dark.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#F6F5F0] dark:bg-[#0B1120] rounded-lg">
              <button
                type="button"
                onClick={() => updatePreferences({ theme: 'light' })}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  prefs.theme === 'light'
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                Light
              </button>
              <button
                type="button"
                onClick={() => updatePreferences({ theme: 'dark' })}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  prefs.theme === 'dark'
                    ? 'bg-[#1E293B] text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                Dark
              </button>
            </div>
          </div>

          <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                Nova Spoken Voice (Gemini TTS)
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Synthesize live voice audio with real-time lip-sync during quiz rounds.
              </p>
            </div>
            <input
              type="checkbox"
              checked={prefs.voiceEnabled}
              onChange={(e) => updatePreferences({ voiceEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#0369A1]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                Studio Sound Chimes
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Gentle tactile audio cues for correct answers, streaks, and countdowns.
              </p>
            </div>
            <input
              type="checkbox"
              checked={prefs.soundEnabled}
              onChange={(e) => updatePreferences({ soundEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#0369A1]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                Appear on Global Leaderboard
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Display your alias, age division, and cumulative score in public standings.
              </p>
            </div>
            <input
              type="checkbox"
              checked={prefs.isPublic}
              onChange={(e) => updatePreferences({ isPublic: e.target.checked })}
              className="w-4 h-4 accent-[#0369A1]"
            />
          </label>
        </div>
      </section>
    </div>
  );
}
