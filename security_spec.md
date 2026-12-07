# QUIZVERSE Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **PII Isolation**: `/users/{userId}` stores private PII (`email`) and preferences. Only the authenticated owner (`request.auth.uid == userId`) can `get`, `create`, or `update` their own profile. Listing `/users` is strictly forbidden.
2. **Public Standings Isolation**: `/leaderboard/{userId}` contains zero PII (no email, phone, or address). `list` queries are strictly gated on `isSignedIn() && resource.data.isPublic == true`. Only the verified owner (`request.auth.uid == userId`) can create or update their own leaderboard document.
3. **Master Gate Relational Sync**: `/users/{userId}/sessions/{sessionId}` requires an existing parent `/users/{userId}` document (`exists(...)`). Sessions are immutable once created (`status == 'completed'`), preventing retroactive score tampering.
4. **Temporal & Schema Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time`. All document IDs must pass `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars). Every string field has explicit `.size()` bounds. No shadow fields allowed (`hasOnly`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Profile Create**: Adding `isAdmin: true` to `/users/{uid}`.
2. **Cross-User Profile Read (PII Leak)**: User B calling `get` on `/users/userA`.
3. **Unverified Email Write**: Creating `/users/{uid}` with `email_verified: false`.
4. **UID Spoofing on Profile Create**: Creating `/users/userA` with `uid: "userB"`.
5. **Immutable `createdAt` Tampering**: Updating `/users/userA` and altering `createdAt`.
6. **Client-Spoofed Timestamp**: Creating `/leaderboard/userA` with client timestamp instead of `request.time`.
7. **Orphaned Session Creation**: Creating `/users/userA/sessions/sess1` when `/users/userA` does not exist.
8. **Terminal State Violation (Session Score Tampering)**: Updating an already-completed `/users/userA/sessions/sess1` to inflate `score`.
9. **Path Variable ID Poisoning**: Creating `/users/userA/sessions/` with a 200-char ID containing spaces/slashes.
10. **Leaderboard Score Bounds Violation**: Updating `/leaderboard/userA` with `totalScore: -500` or `highestDifficulty: 99`.
11. **Private Leaderboard Scraping**: Listing `/leaderboard` without filtering `isPublic == true`, or reading a non-owner document where `isPublic == false`.
12. **Value Poisoning on Allowed Update Field**: Updating `/users/userA` `displayName` to a 500-character string or a boolean.
