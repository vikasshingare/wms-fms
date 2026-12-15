# WMS root-cause verification — 14 December 2026

**Overall acceptance remains pending.** Real Android camera detection and the on-device pallet screen have not been verified. The user cannot connect a phone now. No additional scanner/UI changes or APK rebuild were made in this verification pass.

## Confirmed defect and correction

A real authenticated HTTP test reproduced a server-side pallet validation gap. An inactive pallet was hidden from the mobile options, yet a direct/stale putaway submission to that pallet returned HTTP 200 and placed stock in the disposable test database.

The two relevant server checks now require an active warehouse location: automatic bin recommendations and final putaway confirmation. Confirmation locks the matching master row while validating it. The same inactive-pallet request now returns HTTP 403 and rolls back the receipt/mapping transaction. Routes, payloads, warehouse permissions and database schema remain compatible.

## Actual workflow verification

Tests run against the real Express/MySQL implementation with normal bcrypt login and JWT sessions, on an isolated copy of the live database. A temporary SQL account was restricted to the copied database; its API bound to loopback. All generated serials were software fixtures, not camera detections.

| Stage | Results |
|---|---|
| Before correction | 21 passed, 1 failed: inactive pallet incorrectly accepted |
| Candidate correction | 24 passed, 0 failed |
| Copy of actually deployed code, without candidate override | 24 passed, 0 failed |

The suite verifies saved/unsaved manifests, incorrect box totals, fresh pending-master resolution with product labels first, warehouse-operator scope, auditor write denial, same pallet codes in different warehouses, active/scoped mobile bin options, the pallet-selection readiness gate, wrong-warehouse rejection, capacity rejection, transactional rollback, all 21 assets stored in the selected bin, three configured inner cartons, completed task quantity/location, duplicate asset/movement prevention, removal from pending options, and rejection when no active bin can be recommended.

These are HTTP/database and mobile-helper checks. They do not verify rendering, touch interaction, optical decoding, focus quality or physical scan time.

All three disposable databases and scoped SQL accounts were removed. Recorded live counts remained: 6 users, 103 assets, 12 ASNs, 202 cartons, 231 movements and 7 putaway tasks. Count equality is supporting evidence; isolation is enforced by separate database credentials. Production tables were not used for test submissions.

## Reported barcode

The live database trace for `00078096437` found no carton, asset, leading-zero-normalized match or stored JSON association. There is no associated ASN to report from those records. It cannot be accepted as a registered master by changing permissions or guessing an ASN. A real pending master label or verified receiving information is required to establish its parent relationship.

## Deployment

The backend-only correction is active in `/opt/service360/releases/wms-putaway-20261214T112857Z`. Deployed `server/src/wms.js` SHA-256 is `612c77aadd74043d185fabd9ff2e4350c1b7b9e2da1aa6d35ef1b733917d5565`.

Deployment included a database backup, checked source hashes, atomic application activation, rollback on health failure and HTTP checks for both web apps and the existing rc.3 APK. API health reports `ok` and database `connected`. Production users/assets/ASNs stayed at 6/103/12. The current [WMS 1.4.0-rc.3 APK](https://srv2091881.hstgr.cloud/wms/downloads/WMS-1.4.0-rc.3.apk) remains applicable; the server fix needs no APK replacement.

## Remaining acceptance work

| Required check | Status |
|---|---|
| Physical continuous detection of 21 small labels | Pending; decoded count and elapsed time unmeasured |
| Physical detection of 50 labels | Pending; decoded count and elapsed time unmeasured |
| Actual phone master → inner/product capture → visible pallet selector → submit | Pending |
| Correct parent/ASN for reported unregistered barcode | Unresolved; no association found |

Acceptance requires real labels and an actual connected Android camera, comparison against printed values, raw decoder/collection counts, elapsed scan time, and the complete on-device pallet flow with a registered master. The software/API checks above do not complete this requirement.

## Evidence and repeatability

- [Structured before/after/deployed results](wms-putaway-verification-results.json)
- [Isolated HTTP verification tool](../tools/verify-putaway-http.mjs)
- [Full earlier investigation and barcode trace](wms-live-scanner-investigation.md)

The verification tool runs on the deployment server with local root MySQL access, the API environment loaded by Node, and transpiled mobile helpers named `/root/putaway-labels.cjs`, `/root/carton-scanning.cjs`, `/root/collection.cjs` and `/root/core.cjs`, plus the existing JsBarcode browser distribution at `/root/JsBarcode.all.cjs`. It creates and removes a fresh `service360_scanqa_*` database/account. The optional `SCANNER_VERIFY_WMS_SOURCE` overrides only the isolated API copy for pre-deployment verification. Failing cases return a nonzero process exit status.

Follow-up, 15 December: [ASN-generated barcode verification](wms-asn-generated-barcode-verification.md) expands the authenticated isolated workflow suite to 34 passing checks and verifies all 130 live eligible master/label associations. Physical phone acceptance is still pending.
