# Security Specification — iKIDS SERVICE

## 1. Data Invariants
1. **Default-Deny Baseline**: Every unmatched path under `/databases/{database}/documents` is denied for both read and write.
2. **RBAC Without Custom Claims**: Roles (`owner`, `staff`, `pending`) are resolved exclusively from `/users/$(request.auth.uid)` plus the verified bootstrapped owner email `ikidsservicecisoka@gmail.com` (`request.auth.token.email_verified == true`).
3. **Zero Privilege Escalation**: Non-owner users registering at `/users/{userId}` can only create their own document with `role == 'pending'` and can never modify their own `role`.
4. **PII Isolation (Split Collection)**: Full customer phone numbers (`wa`) and transfer proof images (`buktiTransfer`) reside solely in `/service_orders/{orderId}`, readable only by verified `staff` or `owner`. Public warranty/nota lookups read strictly via single-document `get` on `/public_notas/{notaKode}` which omits full phone numbers and disables `list`.
5. **Owner-Only Financial Records**: `/expenses/{expenseId}` and `/backups/{backupId}` allow read/write strictly to `owner`. Destructive deletes on `skus`, `stock_in`, `stock_out`, `service_orders`, and `public_notas` are restricted to `owner`.
6. **Temporal & Identity Integrity**: Every write verifies `createdAt == request.time` on create, preserves `createdAt`/`createdBy` on update, validates `updatedAt == request.time`, and matches `createdBy == request.auth.uid`.
7. **Terminal State Locking**: Once a `service_orders` document reaches `status` of `'Diambil'` or `'Batal'`, staff may no longer mutate it; only `owner` may override.
8. **Path ID & String Size Hardening**: Single-document operations validate `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars), every string enforces `.size()`, and every array in `backups` enforces bounded size (`<= 500`) and element type check.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Self-Role Escalation**: Non-owner creates `/users/attackerUid` with `{ role: "owner", ... }`.
2. **Role Tampering on Update**: Staff updates `/users/staffUid` changing `role` from `"staff"` to `"owner"`.
3. **Unverified Admin Email Spoof**: User with `email: "ikidsservicecisoka@gmail.com"` and `email_verified: false` lists `/expenses`.
4. **Pending User Data Scrape**: Authenticated user with `role: "pending"` lists `/service_orders`.
5. **Public Nota Enumeration**: Unauthenticated user performs `list` on `/public_notas`.
6. **Public Private-Order Read**: Unauthenticated user performs `get` on `/service_orders/IKS-20261211-0001`.
7. **Shadow Field Injection**: Staff creates `/skus/sku1` with extra ghost field `{ isApproved: true }`.
8. **Negative Stock / Value Poisoning**: Staff updates `/skus/sku1` with `{ stok: "banyak" }` or `{ modal: -5000 }`.
9. **Staff Expense Read/Write**: Staff attempts to read or create `/expenses/exp1`.
10. **Staff Terminal Order Edit**: Staff updates a `service_orders` document whose existing `status == "Diambil"`.
11. **Backdated Timestamp Forgery**: Staff creates `/stock_in/in1` with client timestamp `createdAt` != `request.time`.
12. **ID Poisoning**: Staff creates `/skus/../../admin$bad` exceeding regex/length guard.
