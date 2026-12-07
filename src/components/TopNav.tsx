import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export type ActiveTab = 'studio' | 'play' | 'leaderboard' | 'analytics' | 'profile';

interface TopNavProps {
  activeTab: ActiveTab;
  onNavigate: (tab: ActiveTab) => void;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'studio', label: 'Studio' },
  { id: 'play', label: 'Play' },
  { id: 'leaderboard', label: 'Leaderboard' },
  { id: 'analytics', label: 'Analytics' },
];

export function TopNav({ activeTab, onNavigate }: TopNavProps) {
  const { user, signingIn, prefs, signIn } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const primaryLabel = user
    ? prefs.displayName.split(' ')[0].slice(0, 14)
    : signingIn
    ? 'Signing In...'
    : 'Sign In';

  const handlePrimaryAction = () => {
    if (user) {
      onNavigate('profile');
      setMobileOpen(false);
    } else {
      signIn();
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#F6F5F0]/95 dark:bg-[#0B1120]/95 backdrop-blur-md border-b border-[#E2DFD5] dark:border-[#23304A]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          onClick={() => {
            onNavigate('studio');
            setMobileOpen(false);
          }}
          className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0369A1]"
        >
          QUIZVERSE
        </button>

        {/* Zone 2: 4 Clean Single-Line Navigation Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0369A1] ${
                  isActive
                    ? 'text-slate-950 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-[#0369A1] dark:bg-[#38BDF8]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action + Mobile Menu Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={handlePrimaryAction}
            disabled={signingIn}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-[#0369A1] hover:bg-[#075985] dark:bg-[#0284C7] dark:hover:bg-[#0369A1] text-white transition-colors whitespace-nowrap shrink-0 max-w-[140px] truncate disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0369A1]"
          >
            {primaryLabel}
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((o) => !o)}
            className="md:hidden p-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E2DFD5] dark:border-[#23304A] bg-[#F6F5F0] dark:bg-[#0B1120] px-4 py-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onNavigate(item.id);
                  setMobileOpen(false);
                }}
                className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-white dark:bg-[#131C31] text-[#0369A1] dark:text-[#38BDF8]'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-[#131C31]/60'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            onClick={() => {
              onNavigate('profile');
              setMobileOpen(false);
            }}
            className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              activeTab === 'profile'
                ? 'bg-white dark:bg-[#131C31] text-[#0369A1] dark:text-[#38BDF8]'
                : 'text-slate-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-[#131C31]/60'
            }`}
          >
            Profile & Settings
          </button>
        </div>
      )}
    </header>
  );
}
