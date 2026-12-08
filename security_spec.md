# Security Specification — KuriSmart Firestore Rules

## 1. Data Invariants
1. **Master Gate & School Ownership**: Every `AcademicRecord` under `/schools/{schoolId}/records/{recordId}` must reference an existing parent `/schools/{schoolId}` document.
2. **Identity Integrity**: `ownerId` and `uid` in created documents must match `request.auth.uid` and remain immutable after creation.
3. **Role Protection**: Self-registration on `/users/{userId}` restricts non-admin users to `role == 'guru'` and prevents users from escalating their own `role`.
4. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` on creation; `createdAt` is immutable on update and `updatedAt` must equal `request.time`.
5. **PII Isolation**: User profiles (`/users/{userId}`) containing `email` are readable only by the profile owner or verified bootstrapped admin.
6. **Zero-Trust Queries**: `allow list` rules evaluate `resource.data.ownerId == request.auth.uid` or verified admin email without performing `get()` or `exists()` lookups.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Reading `/users/u1` or creating `/schools/s1` with `auth == null`.
2. **Unverified Email Write**: Creating `/schools/s1` with `email_verified: false`.
3. **Self-Assigned Admin Role**: Creating `/users/u2` as non-admin with `role: "wakasek"` or `role: "kepsek"`.
4. **Privilege Escalation Update**: Updating `/users/u2` as `u2` to change `role` from `"guru"` to `"wakasek"`.
5. **Shadow / Ghost Field Injection**: Creating `/schools/s1/records/r1` with extra key `isApprovedBySystem: true`.
6. **Owner Spoofing**: Creating `/schools/s1/records/r1` with `ownerId: "victim_uid"` while authenticated as `"attacker_uid"`.
7. **Orphaned Record**: Creating `/schools/nonexistent/records/r1` when parent `/schools/nonexistent` does not exist.
8. **ID Poisoning**: Creating `/schools/bad$id/records/r1` or 500-char ID violating `isValidId()`.
9. **Spoofed Timestamp**: Creating `/schools/s1` with `createdAt` set to a past client timestamp instead of `request.time`.
10. **Immutable Field Mutation**: Updating `/schools/s1/records/r1` to change `schoolId` or `createdAt`.
11. **PII Blanket Read**: User `u2` reading `/users/u1` or listing `/users`.
12. **Terminal State Bypass**: Non-admin attempting to update a record whose `status == 'Terkunci'`.
