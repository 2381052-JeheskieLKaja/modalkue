# ModalKue Firestore Security Specification (Phase 0)

## 1. Data Invariants

1. **Ownership Isolation**: Every `/users/{userId}` document and subcollection document (`ingredients`, `recipes`, `calculationHistory`) belongs strictly to `userId`. Only the authenticated owner (`request.auth.uid == userId`) with verified email (`request.auth.token.email_verified == true` for writes) may access or mutate them.
2. **Parent Existence (Master Gate)**: Subcollection writes (`ingredients`, `recipes`, `calculationHistory`) require the parent `/users/{userId}` profile document to exist (`exists(...)`) or be created atomically in the same batch (`existsAfter(...)` on create).
3. **Immutable Ownership & Creation Time**: `uid` / `ownerId` and `createdAt` can never be mutated after creation. `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
4. **Strict Field Boundaries & Types**: No shadow/ghost fields (`keys().hasOnly(...)`), strict string `.size()` bounds, valid ID pattern (`^[a-zA-Z0-9_\-]+$`, max 128 chars), bounded arrays (`items.size() >= 1 && items.size() <= 60`, `snapshots.size() <= 50`), numeric range checks (`purchaseQty > 0`, `yieldQty > 0`, `1 <= targetMargin <= 95`, prices `>= 0`).
5. **Query Security**: `allow list` never trusts client filters without rule-side `resource.data.ownerId == request.auth.uid`, and `allow list` never calls `get()` or `exists()`. User profile listing (`/users`) is disabled (`allow list: if false`).

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Be Denied)

1. **Unauthenticated Read/Write**: Read or write `/users/{uid}/recipes/{id}` with `request.auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: Create an ingredient with `request.auth.uid == userId` and `request.auth.token.email_verified == false` -> `PERMISSION_DENIED`.
3. **Cross-Tenant Read/List**: User B attempts `get` or `list` on `/users/userA/recipes` -> `PERMISSION_DENIED`.
4. **Identity Spoofing on Create**: User A creates `/users/userA/ingredients/ing_1` with `ownerId: "userB"` -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: User A creates `/users/userA/recipes/rec_1` with an extra field `isAdmin: true` -> `PERMISSION_DENIED`.
6. **ID Poisoning (Invalid/Oversized Document ID)**: Create `/users/userA/ingredients/bad$id` or 200-char ID -> `PERMISSION_DENIED`.
7. **Client Timestamp Forgery**: Create `/users/userA/ingredients/ing_1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> `PERMISSION_DENIED`.
8. **Immutable Field Mutation**: Update `/users/userA/recipes/rec_1` attempting to alter `ownerId` or `createdAt` -> `PERMISSION_DENIED`.
9. **Value Poisoning (Out-of-Range Margin / Negative Price)**: Update recipe with `targetMargin: 150` or `sellingPrice: -5000` -> `PERMISSION_DENIED`.
10. **Oversized String DoS**: Update ingredient with 500-char `name` (`> 120` limit) -> `PERMISSION_DENIED`.
11. **Unbounded / Empty Items Array**: Create recipe with `items: []` or `items` exceeding 60 items or invalid first item shape -> `PERMISSION_DENIED`.
12. **PII / User Enumeration**: Authenticated User B attempts `get` or `list` on `/users/userA` or `/users` -> `PERMISSION_DENIED`.
