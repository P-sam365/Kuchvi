/**
 * Phase 0 Security Specification Test Suite (Dirty Dozen Adversarial Payloads)
 * Verifies that every adversarial payload violates our Eight-Pillar Firestore rules invariants.
 */

export interface AdversarialCase {
  id: number;
  name: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
  reason: string;
}

export const DIRTY_DOZEN_CASES: AdversarialCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on Profile Create',
    path: '/users/userA',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'userA', displayName: 'Alice', email: 'a@example.com', isAdmin: true },
    reason: 'Rejected by isValidUserProfile data.keys().hasOnly(...)'
  },
  {
    id: 2,
    name: 'Cross-User Profile PII Read',
    path: '/users/userA',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'Rejected by isOwner(userId) gate'
  },
  {
    id: 3,
    name: 'Unverified Email Write',
    path: '/users/userA',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Rejected by isVerifiedUser() checking email_verified == true'
  },
  {
    id: 4,
    name: 'UID Spoofing on Profile Create',
    path: '/users/userA',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'userB', displayName: 'Spoofer' },
    reason: 'Rejected by data.uid == request.auth.uid && data.uid == userId'
  },
  {
    id: 5,
    name: 'Immutable createdAt Tampering',
    path: '/users/userA',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { createdAt: '1999-01-01T00:00:00Z' },
    reason: 'Rejected by incoming().createdAt == existing().createdAt and affectedKeys().hasOnly'
  },
  {
    id: 6,
    name: 'Client-Spoofed Timestamp on Leaderboard',
    path: '/leaderboard/userA',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00Z', updatedAt: '2020-01-01T00:00:00Z' },
    reason: 'Rejected by incoming().createdAt == request.time'
  },
  {
    id: 7,
    name: 'Orphaned Session Creation Without Parent Profile',
    path: '/users/userA/sessions/sess_001',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Rejected by Master Gate exists(/databases/$(database)/documents/users/$(userId))'
  },
  {
    id: 8,
    name: 'Terminal State Violation on Completed Quiz Session',
    path: '/users/userA/sessions/sess_001',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { score: 999999 },
    reason: 'Rejected by allow update: if false on immutable completed sessions'
  },
  {
    id: 9,
    name: 'Path Variable ID Poisoning',
    path: '/users/userA/sessions/' + 'x'.repeat(200),
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Rejected by isValidId(sessionId) <= 128 chars regex guard'
  },
  {
    id: 10,
    name: 'Leaderboard Score Bounds Violation',
    path: '/leaderboard/userA',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { totalScore: -500, highestDifficulty: 99 },
    reason: 'Rejected by isValidLeaderboardEntry numeric range guards'
  },
  {
    id: 11,
    name: 'Private Leaderboard Unfiltered Scraping',
    path: '/leaderboard',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    reason: 'Rejected by allow list: if isSignedIn() && resource.data.isPublic == true'
  },
  {
    id: 12,
    name: 'Value Poisoning on Allowed Update Field',
    path: '/users/userA',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { displayName: 'A'.repeat(500) },
    reason: 'Rejected by isValidUserProfile displayName.size() <= 60'
  }
];
