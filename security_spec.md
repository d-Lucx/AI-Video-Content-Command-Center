# Firestore Security Specification

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`channels`, `packages`, `creditState`, `creditLogs`, `plannerDays`) belongs exclusively to the verified Firebase user whose `request.auth.uid == userId`.
2. Subcollection documents cannot exist without a valid parent `/users/{userId}` workspace document (`existsAfter` / `exists` check).
3. All document IDs (`userId`, `channelId`, `packageId`, `stateId`, `logId`, `dayId`) match `^[a-zA-Z0-9_-]+$` and are at most 128 characters.
4. `ownerId` and `createdAt` are immutable after document creation. `createdAt` and `updatedAt` are validated against `request.time` (server timestamps).
5. Unverified email tokens (`email_verified != true`) are denied all read/write access.
6. Every collection enforces strict key allowlists (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update) to reject ghost/shadow fields and arbitrary payload bloat.
7. List queries enforce `resource.data.ownerId == request.auth.uid` at the rule level without calling `get()` or `exists()`.

## 2. Dirty Dozen Adversarial Payloads
1. **Unauthenticated read/write**: `auth = null` reading `/users/u1/channels/ch1` -> `PERMISSION_DENIED`.
2. **Unverified email write**: `auth = { uid: 'u1', token: { email_verified: false } }` creating channel -> `PERMISSION_DENIED`.
3. **Cross-user get**: `auth = { uid: 'u2', token: { email_verified: true } }` reading `/users/u1/packages/pkg1` -> `PERMISSION_DENIED`.
4. **Cross-user list scraping**: `u2` listing `/users/u1/creditLogs` -> `PERMISSION_DENIED`.
5. **Identity spoofing on create**: `u1` creating channel in `/users/u1/channels/c1` with `ownerId: 'u2'` -> `PERMISSION_DENIED`.
6. **Shadow / ghost field injection on create**: `u1` creating channel with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
7. **Shadow / ghost field injection on update**: `u1` updating channel with `affectedKeys` including `isDefault` or `ownerId` -> `PERMISSION_DENIED`.
8. **ID poisoning**: `u1` creating `/users/u1/channels/bad$id..slash` -> `PERMISSION_DENIED`.
9. **Resource exhaustion / oversized string**: `u1` creating channel with `visualStylePreset` > 1500 chars -> `PERMISSION_DENIED`.
10. **Array bloat**: `u1` creating package with `hashtags` array of 50 items (limit 20) -> `PERMISSION_DENIED`.
11. **Client timestamp forgery**: `u1` creating log with client-forged `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
12. **Credit pool bounds violation**: `u1` updating `creditState/current` with `dailyCreditsUsed: 999` (> 50) or `monthlyBonusUsed: -5` -> `PERMISSION_DENIED`.
