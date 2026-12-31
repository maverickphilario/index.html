# Security Specification — Catatan BAB Cloud Sync (Passwordless / No Google)

## 1. Data Invariants
1. **No Password, No Google, Authenticated Writes:** Every read/write requires a valid Firebase Anonymous Auth session (`request.auth != null`). No `email` or `photoURL` PII is stored.
2. **High-Entropy Secret Key Addressing (No Enumeration):** All profiles live under `/syncProfiles/{syncKey}` where `syncKey` MUST match `^CB-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$` (22 chars, 16 crypto-random alphanumeric chars). Listing `/syncProfiles` is strictly forbidden (`allow list: if false;`).
3. **Master Gate Relational Sync:** Creating or updating a `BabRecord` or `LifestyleCheckin` requires the parent `/syncProfiles/{syncKey}` document to exist.
4. **Strict Key Allowlists, Types & Server Timestamps:** `hasAll` + `hasOnly` enforced on create, `affectedKeys().hasOnly(...)` on update, `ownerId == request.auth.uid` on create, `createdAt` immutable and equal to `request.time` on create, `updatedAt == request.time` on create & update.
5. **Query Enforcer:** Every subcollection `allow list` validates `resource.data.syncKey == syncKey`.
6. **ID Poisoning Guard:** All document IDs (`recordId`, `checkinId`) match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and `syncKey` enforces exact 22-char format.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return `PERMISSION_DENIED`)
1. **Unauthenticated read:** Request without `request.auth` reads `/syncProfiles/CB-AAAA-BBBB-CCCC-DDDD`.
2. **Profile enumeration:** Authenticated user lists `/syncProfiles`.
3. **Weak/guessable syncKey:** Authenticated user creates `/syncProfiles/budi`.
4. **Mismatched syncKey field:** Create `/syncProfiles/CB-AAAA-BBBB-CCCC-DDDD` with `syncKey: "CB-1111-2222-3333-4444"`.
5. **Identity spoofing on create:** Create record with `ownerId: "someoneElse"` != `request.auth.uid`.
6. **Shadow/ghost field on create:** Create profile with `{ isAdmin: true }`.
7. **Shadow/ghost field on update:** Update record with `{ verified: true }`.
8. **Client-forged timestamp:** Create record with past client timestamp instead of `request.time`.
9. **Value poisoning (Bristol out of range):** Create record with `type: 99`.
10. **String size exhaustion:** Create record with a 5,000-char `note`.
11. **Unbounded array poisoning:** Create check-in with 25 entries in `foods` or `foods[0]` as a number.
12. **ID poisoning:** Create record with `recordId = "bad id!@#"`.
