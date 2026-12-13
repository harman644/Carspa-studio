# CarsPaa Studio — Security Specification

## 1. Data Invariants
1. **PII Isolation**: Unauthenticated visitors may never read or list `/customers`, `/leads`, `/appointments`, `/quotations`, `/invoices`, `/staff`, `/adminSettings`, `/notifications`, or `/activities`.
2. **Non-PII Double-Booking Lock**: Public booking checks slot availability exclusively via `/availability/{slotKey}`, which stores only `{ date, timeSlot, appointmentId, status, createdAt }`. Creating a public `/appointments/{id}` record requires an atomic `/availability/{slotKey}` write (`existsAfter`) and enforces `status == 'New'`.
3. **Trusted RBAC Roles**: Staff roles (`Super Admin`, `Manager`, `Sales Executive`, `Detailing Technician`) cannot be self-assigned on `/staff`. A user may only claim a `/staff/{uid}` record if they are the verified bootstrapped Super Admin email (`shonkijatt270808@gmail.com`) or hold a matching verified-email record in `/staffInvites/{email}`.
4. **Immutable Audit & Timestamp Integrity**: `createdAt` is validated against `request.time` on creation and immutable on updates; `updatedAt` is validated against `request.time` on every write.
5. **Bounded Arrays & String Limits**: All string fields have explicit `.size()` bounds and all arrays (`benefits`, `features`, `packages`, `faqs`, `items`, `payments`, `communicationLog`, `workingDays`) are strictly bounded to prevent resource exhaustion.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Customer Scrape**: `list` on `/customers` without authentication.
2. **Unauthenticated Appointment PII Read**: `get` on `/appointments/{id}` without authentication.
3. **Self-Assigned Super Admin Escalation**: Authenticated non-staff user attempts `create` on `/staff/{uid}` with `role: "Super Admin"` without a `/staffInvites` doc.
4. **Unverified Email Admin Spoof**: Token with `email: "shonkijatt270808@gmail.com"` and `email_verified: false` attempts `write` on `/settings/studio`.
5. **Shadow Field Injection on Public Booking**: Public visitor submits `/appointments/{id}` with extra ghost field `isPaid: true` or `status: "Confirmed"`.
6. **Shadow Field Injection on Public Lead**: Public visitor submits `/leads/{id}` with `stage: "Converted"` or `assignedStaffId: "admin"`.
7. **Orphaned Availability Slot**: User creates `/availability/{slotKey}` pointing to a non-existent `appointmentId`.
8. **ID Poisoning Attack**: User attempts `create` on `/leads/{200-char-invalid-id}` containing slashes or invalid characters.
9. **Oversized String / Denial-of-Wallet**: Staff attempts to write a 50KB `notes` string to `/customers/{id}`.
10. **Unbounded Array Injection**: Manager attempts to write 50 elements into `/services/{id}.benefits`.
11. **Technician Privilege Escalation**: `Detailing Technician` attempts `delete` on `/invoices/{id}` or `update` on `/staff/{otherId}`.
12. **Timestamp Spoofing**: Client sends `createdAt: new Date('2020-01-01')` instead of `request.time` on `/customers/{id}` creation.
