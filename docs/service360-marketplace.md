> Update 1.2.1: Existing Customer users are the Merchant users, with the same credentials and customer-master mapping. See [Customer-to-Merchant integration](service360-customer-merchant-mapping.md) for the current process. The original 1.2.0 release notes below are historical.

# Service360 marketplace — implementation and operation

Source: `On_Demand_Services_Marketplace_BRD_Technical_Specification.docx`, Desktop, version 1.0, 13 December 2026. The user confirmed **Merchant = customer requesting services** and **Service Man = professional performing services**. Existing WMS and bank/FSM operations remain separate.

## Delivered marketplace core

| Area | Implementation |
| --- | --- |
| Access | Separate Merchant and Service Man selectors, registration and email/password login in Service360 web and Android. Existing JWT, refresh, bcrypt and app-bound sessions remain in use. |
| Participant records | Account type, company/independent network, business, phone, pending/approved/suspended state, approved service skills, PIN coverage and commission percentage. Operations approval requires an audit reason. |
| Catalogue master | Operations creates/edits categories/services, descriptions, integer-paise price, configured tax, duration and serviceable PIN codes; explicit publish switch. No invented live catalogue or pricing is seeded. |
| Merchant | Browse/search services, request a server quote, schedule and book, paginated history, inspect timeline, cancel unstarted work, reschedule unassigned work, approve/reject additional charges, raise a complaint. |
| Service Man | Go online/offline, view eligible in-app offers, accept/reject, assigned booking details, travel/arrival/start/hold/resume, propose additional work, view closed-job earnings. |
| Dispatch | PIN/skill/approval/online matching, five-minute offer expiry, one active booking per professional, row-locked acceptance and single-winner assignment. Operations may rebroadcast or manually assign/reassign eligible professionals with a reason. |
| Operations web | Participant approval/suspension, approved skills and geography, company/independent network, commission configuration, catalogue, paginated live dispatch, status/value summary and complaint resolution. |
| Privacy | Exact address and merchant identity omitted from offer payloads. Only owner, assigned professional or permitted operations account may inspect a booking. WMS sessions, including sessions without an application header, cannot use marketplace routes. |
| Integrity | Server-calculated prices/taxes, per-merchant booking idempotency and payload conflict checking, additional charges applied once after owner approval, audited state transitions. Existing WMS stock and historical carton data are untouched. |

## Where to configure and map masters

Open **Service360 → Services marketplace** using an existing Super Admin, System Admin or HO Operations account.

1. **Catalogue → Add service:** set category, service, price in rupees, tax percentage and serviceable PIN codes. Publish only after checking actual commercial rates.
2. Register a Merchant and a Service Man from the sign-in page or mobile app. Existing customer/engineer logins may instead use **Enrol existing account**. New registrations and existing-account enrollments remain pending. No new default passwords/accounts are created by deployment.
3. **Accounts:** approve the Merchant after your business verification. For the Service Man, select COMPANY or INDEPENDENT, select approved service skills, enter PIN codes and commission percentage, then record the verification reason and approve.
4. The Service Man signs in and goes online. Offers require matching service and PIN, an approved available account and no current active booking.
5. The Merchant chooses the same service and a covered PIN, requests a quote and confirms an appointment. Both parties see their own paginated booking history.
6. Acceptance reveals the full address to the assigned professional. Follow En route → Arrived → In progress. Additional work requires explicit Merchant approval.
7. Operations can inspect live dispatch and rebroadcast an unassigned request when newly approved professionals become available. Expired offers are never silently accepted.

The existing shared Country/State/City masters continue to serve existing WMS/FSM forms. This release uses service PIN coverage; it does **not** silently remap existing geography, warehouses, bank branches or engineers to marketplace profiles.

## Provider-dependent and remaining BRD work

The user confirmed **no SMS or payment provider is configured**. The relevant endpoints explicitly return `503 SMS_NOT_CONFIGURED` / `PAYMENTS_NOT_CONFIGURED`; no OTP is fabricated, no booking is falsely closed and no payment is marked successful. The UI explains these limits. Email/password access continues to work.

This release is the marketplace core, **not completion of every item in the multi-phase BRD**. The following remain unimplemented and must not be represented as working:

- Actual SMS/OTP delivery and verification, completion evidence/checklists, customer OTP closure and replay/attempt enforcement once a provider is selected.
- Real gateway orders/webhooks, cash collection/reconciliation, invoices/refunds, wallet/settlement ledger and payout processing. The earnings query is a read-only calculation for closed records, not a settlement ledger or payout confirmation.
- Document/KYC upload and verification workflows; current participant approval is an audited manual operations decision.
- Tenant/branch SaaS isolation and configuration; this deployment remains the existing single Service360 business. Participant-owned booking isolation is implemented.
- GPS/radius ranking, radius waves, configurable capacity/timeouts, automatic expiry rebroadcast, background matching/outbox workers, push/SMS notifications, live professional tracking and geofence validation. Current offers are PIN-based, expire after five minutes, refresh in-app every 20 seconds and support manual operations rebroadcast.
- Saved address book, multi-service carts, package questionnaires, coupons/referrals, multilingual UX and advanced analytics. A booking currently contains one service.
- Customer ratings UI (the review API validates closed bookings and 1–5 ratings), and payment-independent OTP-verified closing required before real closed-job reviews/earnings can be exercised.

## Schema, API and deployment

Run `npm --prefix server run db:marketplace` with the existing database environment before starting the updated API. `db:setup` also includes this additive migration. SQL: `database/marketplace.sql`. Existing tables are neither dropped nor rewritten.

Marketplace endpoints are namespaced under `/api/v1/marketplace` (the existing `/api` alias also works), preserving current API contracts. Registration and unavailable OTP interfaces are under `/marketplace/access`; authenticated endpoints cover `me`, `services`, `accounts`, `quote`, `bookings`, `offers`, `availability`, `earnings`, `summary` and complaints. Existing auth endpoints remain unchanged.

Role mappings use the established RBAC system: MERCHANT → CUSTOMER_USER with an owned customer record; SERVICE_MAN → FIELD_ENGINEER. `marketplace_accounts` adds the participant type and approval without changing existing role definitions or granting WMS permissions.

Book with a unique `Idempotency-Key` header or `idempotency_key` body field. Include the returned quote total as `expected_total_paise` when booking; a changed catalogue price requires a fresh quote instead of silently charging a different amount. All amounts in API requests/responses are integer paise. Appointment timestamps are ISO 8601 with a timezone; storage and history use UTC. Add-on amounts are inclusive totals and require customer approval.

Release APK identity: Service360 `local.service360.field`, version 1.2.0, versionCode 6. The existing WMS package/version remains separate. Signing uses the existing private release key; no credentials are included in source or documentation. The user-owned `product-ui-preview.tsx` is excluded from release staging.

Local Windows CNG uses `node --require ./tools/windows-expo-glob.cjs .../expo/bin/cli prebuild --platform android --no-install` to normalize Expo's Windows glob patterns. This compatibility shim applies only in the build process; it does not edit dependencies or generated Android files.

## Verification

- Existing mobile regression suite: **110 passed** after the marketplace routing changes.
- Real HTTP/MySQL disposable-schema probe: **32 passed**, including registration approval gating, immutable server pricing, idempotency/conflicts, private address projection, ownership, concurrent acceptance, locked current commission snapshots, simultaneous two-job capacity enforcement, additional-work approval/replay, rescheduling, cancellation, operations permissions/capacity, complaints, audit and WMS-token isolation without headers. Production user counts were unchanged by the test.
- Additional real WMS HTTP/MySQL regression probe against the candidate server source: **51 passed**, covering master validation, direct product mapping, bins/capacity, warehouse authorization and historical records; test database cleanup completed and production counts remained unchanged.
- Marketplace domain unit tests: **5 passed**.
- TypeScript, Expo lint, Service360 web build, WMS web compatibility build and final mobile web export: **passed**.
- Signed Android APK installed and launched on the existing **Android 14 emulator**. Merchant/Service Man selection, registration field rendering and status-bar contrast were checked. No app runtime error was observed. A boot-time emulator System UI ANR recovered after Wait. No registration was submitted to production.
- Live API/database health, SMS-unconfigured response and WMS application-scope denial passed. The complete APK was downloaded over public HTTPS and its SHA256 matched the signed local file. Initial large parallel transfers timed out; resuming with smaller ranges completed verification.
- Local MySQL on port 3307 was stopped, so its migration could not run. The APK uses the successfully migrated live API.
- No physical Android phone is connected. Android installation, touchscreen, camera, GPS, push, SMS and payment-provider tests must be reported as pending unless actually performed.

Repeat backend checks with `tools/verify-marketplace-http.mjs` on the deployment host against an explicitly staged candidate. It creates a disposable schema/user, uses real bcrypt/JWT/HTTP and drops the test schema/user in `finally`. Test participant names and bookings are software test fixtures confined to that schema.

## Release links and emulator evidence

- [Service360 web](https://srv2091881.hstgr.cloud/service360/#marketplace)
- [Service360 1.2.0 Android APK](https://srv2091881.hstgr.cloud/service360/downloads/Service360-1.2.0.apk)
- [Release verification](service360-marketplace-release.json)
- APK SHA256: `211a96b49fd079683278bb047f90c87a7f5424964ca917c820d0fe01cc9c5738`

![Merchant and Service Man login on Android 14](service360-marketplace-evidence/android-login.png)

![Service Man registration fields on Android 14](service360-marketplace-evidence/android-registration.png)
