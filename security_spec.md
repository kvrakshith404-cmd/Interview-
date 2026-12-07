# Security Specification (`users/{userId}`)

## 1. Data Invariants
1. A user document `/users/{userId}` can only be read (`get`), created, updated, or deleted by the authenticated owner whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. Collection-wide `list` queries on `/users` are strictly forbidden (`allow list: if false;`) to prevent PII scraping.
3. Document IDs must satisfy `^[a-zA-Z0-9_\\-]+$` and length <= 128.
4. `uid` inside the document MUST equal `request.auth.uid` on create and MUST remain immutable on update (`incoming().uid == existing().uid`).
5. `createdAt` MUST equal `request.time` on create and remain immutable on update. `updatedAt` MUST equal `request.time` on both create and update.
6. Only keys explicitly declared in `firebase-blueprint.json` are permitted on create (`hasAll` + `hasOnly`) and on update (`affectedKeys().hasOnly`).
7. All strings enforce explicit `.size()` boundaries (`name <= 120`, `email <= 200`, `profession <= 100`, `phone <= 32`, `avatarUrl <= 200000`, `bio <= 1000`, etc.) and all arrays are bounded (`skills.size() <= 40`, `lookingFor.size() <= 10`).

## 2. Adversarial Payloads ("Dirty Dozen")
All of the following must return `PERMISSION_DENIED`:
1. Unauthenticated `get` on `/users/uid1`.
2. Authenticated `get` on `/users/uid2` when `auth.uid == 'uid1'` (cross-user PII read).
3. Authenticated `list` query on `/users` (blanket PII enumeration).
4. Authenticated `create` with `email_verified: false` (unverified email spoofing).
5. Authenticated `create` on `/users/uid1` with `uid: 'uid2'` in payload (identity spoofing).
6. Authenticated `create` with extra shadow key `isAdmin: true` (shadow write).
7. Authenticated `create` with forged client `createdAt` (`timestamp` != `request.time`).
8. Authenticated `create` with oversized `name` (> 120 chars) or `bio` (> 1000 chars) (resource poisoning).
9. Authenticated `create` with invalid document ID containing `/` or `..` or > 128 chars.
10. Authenticated `update` attempting to mutate immutable `uid` or `createdAt`.
11. Authenticated `update` with `skills` array exceeding 40 items or wrong item type.
12. Authenticated `delete` on `/users/uid2` when `auth.uid == 'uid1'`.
