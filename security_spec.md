# Relay Firestore Security Specification

## Data Invariants
1. **Zero Poster PII**: Public `/drops/{dropId}` documents never store email addresses, display names, or phone numbers. Only `ownerId` (UID) and a pseudonymous `insider#NNNN` handle are stored.
2. **Ownership Integrity**: Creating a drop requires `request.auth != null`, `request.auth.token.email_verified == true`, and `incoming().ownerId == request.auth.uid`.
3. **Immutable Metadata**: `ownerId`, `createdAt`, `atsUrl`, `verifiedHostname`, `verificationStatus`, `company`, `dept`, `role`, `insider`, `slug`, `maxSlots` cannot be altered after creation during a slot-claim update.
4. **HTTPS-Only Verified URLs**: Every `atsUrl` must match `^https://[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(/.*)?$` and stay within `12..600` characters, preventing `javascript:`, `data:`, and `http:` injection.
5. **Bounded Slot Accounting**: `slots` is strictly `0 <= slots <= maxSlots` (with `1 <= maxSlots <= 25`), and non-owner slot-claim updates may only decrement `slots` by exactly `1` while incrementing `clickCount` by exactly `1` and updating `updatedAt == request.time`.
6. **Strict Schema Enforcement**: No shadow/unknown fields allowed on `create`; updates strictly allowlist `affectedKeys().hasOnly(...)`.
7. **Terminal Exhaustion Lock**: Non-owner claim updates are rejected once `existing().slots <= 0`.

## Dirty Dozen Adversarial Payloads
1. **Unauthenticated Create**: Create `/drops/drop_1` with `auth: null` -> DENIED.
2. **Unverified Email Create**: Create with `email_verified: false` -> DENIED.
3. **Identity Spoofing**: Create with `ownerId: "victim_uid"` while signed in as `"attacker_uid"` -> DENIED.
4. **Shadow Field Injection**: Create with extra field `isAdminVerified: true` -> DENIED.
5. **XSS URL Scheme**: Create with `atsUrl: "javascript:alert(1)"` -> DENIED.
6. **Plain HTTP URL**: Create with `atsUrl: "http://evil.example/apply"` -> DENIED.
7. **Client Timestamp Forgery**: Create with backdated `createdAt` not equal to `request.time` -> DENIED.
8. **ID Poisoning**: Create with 200-char document ID or invalid characters (`$bad!id`) -> DENIED.
9. **Non-Owner Delete**: Delete `/drops/drop_1` as a user whose UID != `resource.data.ownerId` -> DENIED.
10. **Non-Owner URL Hijack**: Update `atsUrl` as a non-owner -> DENIED.
11. **Value Poisoning on Claim**: Non-owner sets `slots: 999` or `slots: -5` during claim -> DENIED.
12. **Exhausted Slot Claim**: Non-owner tries to claim when `existing().slots == 0` -> DENIED.
