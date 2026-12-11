# Security Specification (`users/{userId}` and subcollections `resumes`, `applications`, `jobAnalyses`, `mockInterviews`, `skillGapReports`, `learningProgress`)

## 1. Data Invariants
1. All documents under `/users/{userId}` and its subcollections (`resumes`, `applications`, `jobAnalyses`, `mockInterviews`, `skillGapReports`, `learningProgress`) can only be accessed (`get`, `list`, `create`, `update`, `delete`) by the authenticated owner whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. Collection-wide `list` queries on `/users` are strictly forbidden (`allow list: if false;`) to prevent PII enumeration.
3. Every subcollection write (`create`, `update`) enforces the Master Gate: parent `/users/{userId}` must exist (`exists(/databases/$(database)/documents/users/$(userId))`).
4. All document IDs (`userId`, `resumeId`, `applicationId`, `jobId`, `interviewId`, `reportId`, `resourceId`) must satisfy `^[a-zA-Z0-9_\\-]+$` and length `1..128`.
5. `uid` inside every document MUST equal `request.auth.uid` on create and remain immutable on update (`incoming().uid == existing().uid`).
6. `createdAt` MUST equal `request.time` on create and remain immutable on update. `updatedAt` MUST equal `request.time` on both create and update.
7. Only keys explicitly declared in `firebase-blueprint.json` are permitted on create (`hasAll` + `hasOnly`) and on update (`affectedKeys().hasOnly`).
8. All strings and arrays enforce explicit `.size()` bounds; `status` on applications is restricted to the 7 valid pipeline states (`Saved`, `Application Started`, `Application Submitted`, `Under Review`, `Interview`, `Rejected`, `Accepted`); `difficulty` on mock interviews is restricted to `Beginner`, `Intermediate`, `Hard`; numeric scores (`compatibilityScore`, `resumeScore`, `totalScore`, `readinessScore`) are bounded `0..100`.
9. Firebase Storage objects under `/resumes/{userId}/{fileName}` are strictly owner-isolated (`request.auth.uid == userId && request.auth.token.email_verified == true`), bounded to <= 10 MB, and restricted to PDF/DOCX/TXT mime types.

## 2. Adversarial Payloads ("Dirty Dozen")
All of the following must return `PERMISSION_DENIED`:
1. Unauthenticated `get` or `list` on `/users/uid1/resumes` or `/users/uid1/applications`.
2. Authenticated `list` on `/users/uid2/mockInterviews` when `auth.uid == 'uid1'` (cross-user read).
3. Authenticated `list` query on `/users` (blanket PII enumeration).
4. Authenticated `create` with `email_verified: false` (unverified email spoofing).
5. Authenticated `create` on `/users/uid1/applications/app1` with `uid: 'uid2'` in payload (identity spoofing).
6. Authenticated `create` on `/users/uid1/resumes/res1` when parent `/users/uid1` does not exist (orphaned subcollection write).
7. Authenticated `create` with extra shadow key `isAdmin: true` or `verified: true` (shadow write).
8. Authenticated `create` with forged client `createdAt` (`timestamp != request.time`).
9. Authenticated `create` on `/users/uid1/mockInterviews/int1` with `totalScore: 500` or `difficulty: 'Impossible'` (value poisoning).
10. Authenticated `create` with invalid document ID containing `/` or `..` or > 128 chars.
11. Authenticated `update` attempting to mutate immutable `uid`, `id`, `resumeId`, `interviewId`, `reportId`, `jobId`, or `createdAt`.
12. Authenticated `update` on `/users/uid1/applications/app1` setting `status: 'HackedStatus'` or `notes` > 1500 chars.
