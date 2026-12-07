import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from '../lib/firebase';
import {
  AgeGroup,
  AvatarAccent,
  computeRankTier,
  LeaderboardDoc,
  QuizMode,
  QuizSessionRecord,
  sanitizeDisplayName,
  sanitizeTopic,
  ThemeMode,
  UserProfileDoc,
} from '../types/quiz';

interface GuestPreferences {
  displayName: string;
  ageGroup: AgeGroup;
  avatarAccent: AvatarAccent;
  voiceEnabled: boolean;
  soundEnabled: boolean;
  theme: ThemeMode;
  isPublic: boolean;
}

const DEFAULT_PREFS: GuestPreferences = {
  displayName: 'Guest Explorer',
  ageGroup: 'adults',
  avatarAccent: 'cerulean',
  voiceEnabled: false,
  soundEnabled: true,
  theme: 'light',
  isPublic: true,
};

const LOCAL_PREFS_KEY = 'quizverse_guest_prefs_v1';
const LOCAL_SESSIONS_KEY = 'quizverse_guest_sessions_v1';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  profile: UserProfileDoc | null;
  leaderboardMe: LeaderboardDoc | null;
  sessions: QuizSessionRecord[];
  prefs: GuestPreferences;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  updatePreferences: (patch: Partial<GuestPreferences>) => Promise<void>;
  recordCompletedSession: (input: {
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
  }) => Promise<QuizSessionRecord>;
  refreshSessions: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function loadLocalPrefs(): GuestPreferences {
  try {
    const raw = localStorage.getItem(LOCAL_PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
}

function loadLocalSessions(): QuizSessionRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfileDoc | null>(null);
  const [leaderboardMe, setLeaderboardMe] = useState<LeaderboardDoc | null>(null);
  const [sessions, setSessions] = useState<QuizSessionRecord[]>(() => loadLocalSessions());
  const [prefs, setPrefs] = useState<GuestPreferences>(() => loadLocalPrefs());

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (prefs.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [prefs.theme]);

  const loadUserSessions = useCallback(async (uid: string) => {
    const path = `users/${uid}/sessions`;
    try {
      const q = query(
        collection(db, 'users', uid, 'sessions'),
        where('userId', '==', uid),
        limit(50)
      );
      const snap = await getDocs(q);
      const list: QuizSessionRecord[] = snap.docs.map((d) => {
        const data = d.data();
        const createdAt = data.createdAt;
        const createdAtMs =
          createdAt instanceof Timestamp
            ? createdAt.toMillis()
            : typeof createdAt?.seconds === 'number'
            ? createdAt.seconds * 1000
            : Date.now();
        return {
          sessionId: String(data.sessionId || d.id),
          userId: String(data.userId || uid),
          mode: data.mode as QuizMode,
          topic: String(data.topic || 'General Knowledge'),
          ageGroup: (data.ageGroup || 'adults') as AgeGroup,
          score: Number(data.score || 0),
          correctCount: Number(data.correctCount || 0),
          totalCount: Number(data.totalCount || 1),
          bestStreak: Number(data.bestStreak || 0),
          peakDifficulty: Number(data.peakDifficulty || 1),
          avgResponseSec: Number(data.avgResponseSec || 0),
          durationSec: Number(data.durationSec || 0),
          status: 'completed',
          createdAtMs,
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      setSessions(list);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }, []);

  const bootstrapUserDocs = useCallback(
    async (firebaseUser: User) => {
      const uid = firebaseUser.uid;
      const userDocRef = doc(db, 'users', uid);
      const lbDocRef = doc(db, 'leaderboard', uid);

      let loadedProfile: UserProfileDoc;
      try {
        const snap = await getDoc(userDocRef);
        if (snap.exists()) {
          loadedProfile = snap.data() as UserProfileDoc;
        } else {
          const local = loadLocalPrefs();
          const newProfile: UserProfileDoc = {
            uid,
            displayName: sanitizeDisplayName(firebaseUser.displayName || local.displayName),
            email: (firebaseUser.email || 'player@quizverse.app').slice(0, 120),
            ageGroup: local.ageGroup,
            avatarAccent: local.avatarAccent,
            voiceEnabled: local.voiceEnabled,
            soundEnabled: local.soundEnabled,
            theme: local.theme,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userDocRef, newProfile);
          loadedProfile = newProfile;
        }
        setProfile(loadedProfile);
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      }

      let loadedLb: LeaderboardDoc;
      try {
        const lbSnap = await getDoc(lbDocRef);
        if (lbSnap.exists()) {
          loadedLb = lbSnap.data() as LeaderboardDoc;
        } else {
          const newLb: LeaderboardDoc = {
            userId: uid,
            displayName: loadedProfile!.displayName,
            ageGroup: loadedProfile!.ageGroup,
            avatarAccent: loadedProfile!.avatarAccent,
            totalScore: 0,
            quizzesCompleted: 0,
            correctAnswers: 0,
            totalQuestions: 0,
            bestStreak: 0,
            highestDifficulty: 1,
            rankTier: 'Novice',
            isPublic: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(lbDocRef, newLb);
          loadedLb = newLb;
        }
        setLeaderboardMe(loadedLb);
        setPrefs({
          displayName: loadedProfile!.displayName,
          ageGroup: loadedProfile!.ageGroup,
          avatarAccent: loadedProfile!.avatarAccent,
          voiceEnabled: loadedProfile!.voiceEnabled,
          soundEnabled: loadedProfile!.soundEnabled,
          theme: loadedProfile!.theme,
          isPublic: loadedLb.isPublic,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `leaderboard/${uid}`);
      }

      await loadUserSessions(uid);
    },
    [loadUserSessions]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          await bootstrapUserDocs(firebaseUser);
        } catch (err) {
          console.error('Bootstrap error:', err);
        }
      } else {
        setProfile(null);
        setLeaderboardMe(null);
        setPrefs(loadLocalPrefs());
        setSessions(loadLocalSessions());
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [bootstrapUserDocs]);

  const signIn = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Sign-in was canceled or blocked.';
      setAuthError(msg);
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    await signOutUser();
  }, []);

  const updatePreferences = useCallback(
    async (patch: Partial<GuestPreferences>) => {
      const next: GuestPreferences = {
        ...prefs,
        ...patch,
        displayName:
          patch.displayName !== undefined
            ? sanitizeDisplayName(patch.displayName)
            : prefs.displayName,
      };
      setPrefs(next);
      try {
        localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage limits
      }

      if (!user) return;
      const uid = user.uid;

      try {
        await updateDoc(doc(db, 'users', uid), {
          displayName: next.displayName,
          ageGroup: next.ageGroup,
          avatarAccent: next.avatarAccent,
          voiceEnabled: next.voiceEnabled,
          soundEnabled: next.soundEnabled,
          theme: next.theme,
          updatedAt: serverTimestamp(),
        });
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                displayName: next.displayName,
                ageGroup: next.ageGroup,
                avatarAccent: next.avatarAccent,
                voiceEnabled: next.voiceEnabled,
                soundEnabled: next.soundEnabled,
                theme: next.theme,
              }
            : prev
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
      }

      try {
        if (leaderboardMe) {
          await updateDoc(doc(db, 'leaderboard', uid), {
            displayName: next.displayName,
            ageGroup: next.ageGroup,
            avatarAccent: next.avatarAccent,
            isPublic: next.isPublic,
            updatedAt: serverTimestamp(),
          });
          setLeaderboardMe((prev) =>
            prev
              ? {
                  ...prev,
                  displayName: next.displayName,
                  ageGroup: next.ageGroup,
                  avatarAccent: next.avatarAccent,
                  isPublic: next.isPublic,
                }
              : prev
          );
        } else {
          const freshLb: LeaderboardDoc = {
            userId: uid,
            displayName: next.displayName,
            ageGroup: next.ageGroup,
            avatarAccent: next.avatarAccent,
            totalScore: 0,
            quizzesCompleted: 0,
            correctAnswers: 0,
            totalQuestions: 0,
            bestStreak: 0,
            highestDifficulty: 1,
            rankTier: 'Novice',
            isPublic: next.isPublic,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(doc(db, 'leaderboard', uid), freshLb);
          setLeaderboardMe(freshLb);
        }
      } catch (error) {
        handleFirestoreError(
          error,
          leaderboardMe ? OperationType.UPDATE : OperationType.CREATE,
          `leaderboard/${uid}`
        );
      }
    },
    [leaderboardMe, prefs, user]
  );

  const recordCompletedSession = useCallback(
    async (input: {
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
    }): Promise<QuizSessionRecord> => {
      const sessionId = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      const safeTotal = Math.max(1, Math.min(200, Math.round(input.totalCount)));
      const safeCorrect = Math.max(0, Math.min(safeTotal, Math.round(input.correctCount)));
      const safeScore = Math.max(0, Math.min(500000, Math.round(input.score)));
      const safeStreak = Math.max(0, Math.min(200, Math.round(input.bestStreak)));
      const safePeakDiff = Math.max(1, Math.min(5, Math.round(input.peakDifficulty)));
      const safeAvgResp = Math.max(0, Math.min(300, Number(input.avgResponseSec.toFixed(2))));
      const safeDuration = Math.max(0, Math.min(3600, Math.round(input.durationSec)));
      const safeTopic = sanitizeTopic(input.topic);

      const record: QuizSessionRecord = {
        sessionId,
        userId: user?.uid || 'guest',
        mode: input.mode,
        topic: safeTopic,
        ageGroup: input.ageGroup,
        score: safeScore,
        correctCount: safeCorrect,
        totalCount: safeTotal,
        bestStreak: safeStreak,
        peakDifficulty: safePeakDiff,
        avgResponseSec: safeAvgResp,
        durationSec: safeDuration,
        status: 'completed',
        createdAtMs: Date.now(),
      };

      if (!user) {
        setSessions((prev) => {
          const next = [record, ...prev].slice(0, 50);
          try {
            localStorage.setItem(LOCAL_SESSIONS_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
        return record;
      }

      const uid = user.uid;
      const sessionPath = `users/${uid}/sessions/${sessionId}`;
      try {
        await setDoc(doc(db, 'users', uid, 'sessions', sessionId), {
          sessionId,
          userId: uid,
          mode: input.mode,
          topic: safeTopic,
          ageGroup: input.ageGroup,
          score: safeScore,
          correctCount: safeCorrect,
          totalCount: safeTotal,
          bestStreak: safeStreak,
          peakDifficulty: safePeakDiff,
          avgResponseSec: safeAvgResp,
          durationSec: safeDuration,
          status: 'completed',
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, sessionPath);
      }

      const currentLb = leaderboardMe;
      const nextTotalScore = Math.min(10000000, (currentLb?.totalScore || 0) + safeScore);
      const nextQuizzes = Math.min(100000, (currentLb?.quizzesCompleted || 0) + 1);
      const nextCorrect = Math.min(1000000, (currentLb?.correctAnswers || 0) + safeCorrect);
      const nextTotalQ = Math.min(1000000, (currentLb?.totalQuestions || 0) + safeTotal);
      const nextBestStreak = Math.max(currentLb?.bestStreak || 0, safeStreak);
      const nextHighestDiff = Math.max(currentLb?.highestDifficulty || 1, safePeakDiff);
      const nextRank = computeRankTier(nextTotalScore);

      try {
        if (currentLb) {
          await updateDoc(doc(db, 'leaderboard', uid), {
            displayName: prefs.displayName,
            ageGroup: prefs.ageGroup,
            avatarAccent: prefs.avatarAccent,
            totalScore: nextTotalScore,
            quizzesCompleted: nextQuizzes,
            correctAnswers: nextCorrect,
            totalQuestions: nextTotalQ,
            bestStreak: nextBestStreak,
            highestDifficulty: nextHighestDiff,
            rankTier: nextRank,
            isPublic: prefs.isPublic,
            updatedAt: serverTimestamp(),
          });
          setLeaderboardMe((prev) =>
            prev
              ? {
                  ...prev,
                  totalScore: nextTotalScore,
                  quizzesCompleted: nextQuizzes,
                  correctAnswers: nextCorrect,
                  totalQuestions: nextTotalQ,
                  bestStreak: nextBestStreak,
                  highestDifficulty: nextHighestDiff,
                  rankTier: nextRank,
                }
              : prev
          );
        } else {
          const freshLb: LeaderboardDoc = {
            userId: uid,
            displayName: prefs.displayName,
            ageGroup: prefs.ageGroup,
            avatarAccent: prefs.avatarAccent,
            totalScore: nextTotalScore,
            quizzesCompleted: nextQuizzes,
            correctAnswers: nextCorrect,
            totalQuestions: nextTotalQ,
            bestStreak: nextBestStreak,
            highestDifficulty: nextHighestDiff,
            rankTier: nextRank,
            isPublic: prefs.isPublic,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(doc(db, 'leaderboard', uid), freshLb);
          setLeaderboardMe(freshLb);
        }
      } catch (error) {
        handleFirestoreError(
          error,
          currentLb ? OperationType.UPDATE : OperationType.CREATE,
          `leaderboard/${uid}`
        );
      }

      setSessions((prev) => [record, ...prev].slice(0, 50));
      return record;
    },
    [user, leaderboardMe, prefs]
  );

  const refreshSessions = useCallback(async () => {
    if (user) {
      await loadUserSessions(user.uid);
    } else {
      setSessions(loadLocalSessions());
    }
  }, [user, loadUserSessions]);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        signingIn,
        authError,
        profile,
        leaderboardMe,
        sessions,
        prefs,
        signIn,
        signOut,
        updatePreferences,
        recordCompletedSession,
        refreshSessions,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
