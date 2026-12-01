# EVENTORA Security Specification (Payload-First Security TDD)

## 1. Data Invariants
1. **Strict Identity & Role Isolation**: A user cannot self-assign `super_admin`, `org_owner`, or `property_admin` roles on `/users/{userId}` creation or update; platform admin privileges require a verified admin record (`/admins/{uid}`) or the bootstrapped verified email `isalpha2010@gmail.com`.
2. **Multi-Tenant Organisation Boundaries**: Properties, rooms, staff, and tasks are bound to an `orgId` and `ownerId` matching an existing `/organisations/{orgId}` owned by `request.auth.uid`.
3. **PII Protection**: User accounts, reservations, event tickets, service requests, dining orders, and invoices contain guest PII and can only be read or queried by the record's `userId`, the property's `ownerId`, or a verified platform admin (`isAdmin()`).
4. **No Blanket List Queries**: Every `allow list` rule evaluates `resource.data` against `request.auth.uid` (or `isAdmin()`) without `get()`/`exists()` calls.
5. **Temporal Integrity & Immutability**: `createdAt` and `updatedAt` are validated against `request.time`, and ownership/parent keys (`uid`, `ownerId`, `orgId`, `userId`, `createdAt`) are immutable after creation.
6. **Terminal State Locking**: Reservations reaching `completed` or `cancelled` and invoices reaching `paid` or `refunded` cannot be arbitrarily mutated by non-admin users.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Privilege Escalation Create**: `users/{uid}` create payload with `role: "super_admin"` by non-admin -> `PERMISSION_DENIED`.
2. **Ghost Field Shadow Update**: `reservations/{id}` update injecting `isVerified: true` -> `PERMISSION_DENIED`.
3. **Identity Spoofing**: `reservations/{id}` create with `userId: "other_user_uid"` -> `PERMISSION_DENIED`.
4. **Cross-Tenant Property Hijack**: `properties/{id}` create referencing an `orgId` owned by another user -> `PERMISSION_DENIED`.
5. **Unverified Email Spoofing**: Admin email claim with `email_verified: false` -> `PERMISSION_DENIED`.
6. **Blanket PII Listing**: `list` query on `/reservations` without `where('userId', '==', uid)` -> `PERMISSION_DENIED`.
7. **ID Poisoning**: Document ID exceeding 128 chars or containing `$` / `/` -> `PERMISSION_DENIED`.
8. **Denial-of-Wallet String Bloat**: `service_requests/{id}` with 50KB `notes` string -> `PERMISSION_DENIED`.
9. **Timestamp Forgery**: `organisations/{id}` create with backdated `createdAt` != `request.time` -> `PERMISSION_DENIED`.
10. **Terminal State Bypass**: Updating a `completed` reservation back to `confirmed` as guest -> `PERMISSION_DENIED`.
11. **Immutable Owner Mutation**: Changing `ownerId` on `/properties/{id}` during update -> `PERMISSION_DENIED`.
12. **Audit Log Tampering**: Updating or deleting an `/audit_logs/{id}` document -> `PERMISSION_DENIED`.
