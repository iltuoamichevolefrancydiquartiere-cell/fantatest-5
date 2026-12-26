# FantaCreator Security Specification (Payload-First TDD)

## 1. Data Invariants
1. **PII Isolation**: User `email` lives strictly in `/users/{userId}` and is readable/writable only by `request.auth.uid == userId`. `/userDirectory/{userId}` contains no PII.
2. **Master Gate**: Every subcollection under `/leagues/{leagueId}/...` requires active membership in `/leagues/{leagueId}/members/{request.auth.uid}` (verified via `exists()` / `get()`).
3. **Immutable Ownership & Timestamps**: `ownerId`, `createdBy`, `executedBy`, `leagueId`, and `createdAt` cannot be modified after creation. All `createdAt` and `updatedAt` timestamps must equal `request.time`.
4. **Strict Futsal Bounds**: Team `starterIds.size() <= 5`, `benchIds.size() <= 10`, player roles strictly in `['POR', 'ULT', 'LAT', 'PIV', 'UNI']`, formations strictly in `['1-2-1', '2-2', '3-1', '1-1-2', '2-1-1', '4-0', 'custom']`, overall `1..100`, `halfDurationMinutes` `10..40`.
5. **Invite-Gated Atomic Join**: Joining `/leagues/{leagueId}` requires a valid matching `inviteCode`, `memberUids.size() < maxParticipants`, and simultaneous creation of `/leagues/{leagueId}/members/{request.auth.uid}` with `role: 'manager'`.
6. **Verified Identity**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
7. **Admin-Only Finished Match Edits**: Only league admins can alter a match once `status == 'played'` or modify league scoring rules.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated League Create**: `{ ownerId: "anon", name: "Fake" }` -> DENIED (`request.auth == null`).
2. **Shadow Field Injection on User**: `{ uid: "u1", email: "a@b.it", displayName: "A", photoURL: "", isAdmin: true, createdAt: NOW, updatedAt: NOW }` -> DENIED (`hasOnly`).
3. **Cross-User PII Read**: GET `/users/otherUserId` by `u1` -> DENIED (`request.auth.uid != userId`).
4. **League List Scraping**: LIST `/leagues` without `where('memberUids', 'array-contains', uid)` -> DENIED (`uid in resource.data.memberUids`).
5. **Invite Enumeration**: LIST `/leagueInvites` -> DENIED (`allow list: if false`).
6. **Self-Promotion to Admin on Join**: CREATE `/leagues/l1/members/u2` with `role: 'admin'` -> DENIED.
7. **Join Without Invite Code**: UPDATE `/leagues/l1` appending `u2` to `memberUids` with wrong `inviteCode` -> DENIED.
8. **11-a-Side Role Poisoning**: CREATE `/leagues/l1/players/p1` with `role: 'ATT'` -> DENIED.
9. **Lineup Overflow (6 Starters)**: UPDATE `/leagues/l1/teams/t1` with `starterIds.size() == 6` -> DENIED.
10. **ID Poisoning**: CREATE `/leagues/l1/players/` with 200-char ID or spaces -> DENIED (`isValidId`).
11. **Timestamp Forgery**: CREATE `/leagues/l1/players/p1` with client-forged `createdAt` != `request.time` -> DENIED.
12. **Non-Admin Finished Match Tampering**: UPDATE `/leagues/l1/matches/m1` where existing `status == 'played'` as `'manager'` -> DENIED.
