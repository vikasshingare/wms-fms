# Master submission correction — rc.4

The change targets the exact `Use scanned master` submission boundary, preserving the existing pending-carton API, warehouse scope, manifest rules, packing validation and final putaway payload.

## Reproduced failure

The old handler submitted `collected` derived from the last React render. It did not read the mutable camera session at the moment the button was pressed. Pending manual text was also ignored unless `Collect entered values` had already been pressed. Thus an earlier render containing `00078096437` could still be submitted after the valid generated master `FG024M45547257799019` had entered the current session, reproducing `No pending master carton label matched` against the live authorized records.

This is a reproducible software submission defect under the tested timing/input condition. Without handset logs, it is not proof that this timing was the cause of every reported phone failure.

## Fix

Capture pauses before submission. `submitScanSession` includes pending manual input, reads the current collection, applies existing parent/duplicate exclusions and configured-count validation, then invokes the existing parent validator. Only successful validation clears the session and invokes the explicit success callback. Master success opens Inner Carton scanning; Cancel/Back closes the scanner separately. Failed validation retains the collected values and does not advance.

The existing fresh `/inbound/putaway-options` lookup remains authoritative. No barcode is hardcoded in the application. Registered carton/ASN linkage, manifest state, warehouse permissions and eligible pallet filtering are unchanged. Older direct-mapping transfers keep their existing exception to the inner-carton step.

## Tests

A read-only test using `admin@gmail.com`'s stored authorization and the real live records passed four checks:

1. The old rendered list reproduces the lookup error while the current session contains the valid master.
2. Current-session submission accepts `FG024M45547257799019`, resolves ASN `BHW04000012`, finds 40 eligible pallet/bin locations, and hands off to scanner stage `inner` once.
3. Pending manual text for that master is included without a separate collection tap and makes the same handoff.
4. Unknown `00078096437` alone remains blocked, retained, and does not trigger success/navigation or fabricate an ASN.

No mock record or invented ASN was used. These checks exercise the actual mobile submission and stage-selection helpers against live database/business-handler data; they do not render or operate the actual phone UI. No production database writes or authentication-token fabrication was performed.

The existing 79 mobile runtime tests passed. TypeScript and Expo lint passed. The Android test APK is being rebuilt as `1.4.0-rc.4`, versionCode 15; rc.3 does not contain this client-side correction.

Physical Android button/navigation, camera decoding and the 21/50-label performance tests remain pending because a phone is unavailable. This pass is scoped to master submission/handoff; it does not claim implementation of the separate mixed-format grouping request.

[Live-data verification results](wms-master-submit-verification-results.json) · [Repeatable check](../tools/verify-master-submit.mjs)

## rc.4 package verification

Android release build succeeded in 11m 25s. Package `local.service360.wms`, versionName `1.4.0-rc.4`, versionCode 15, size 123,800,040 bytes. The existing signing certificate, production API address, all three Android ABIs, ZIP 16 KB alignment and all 66 inspected 64-bit ELF alignments passed verification. APK strings and indexed Metro sourcemap confirm the actual `LiveBarcodeScanner` → `submitScanSession` call and `onSubmitted={completeMasterScan}` wiring are bundled.

SHA-256: `2777e3d65bd8d2e6b562b6c42378c129ffd433a6961fa03f1ab5557524febfc0`.

The committed live-data verification script was rerun successfully for all four cases. This is still software/data-flow verification, not physical Android UI or camera acceptance.

[Download WMS 1.4.0-rc.4 APK](https://srv2091881.hstgr.cloud/wms/downloads/WMS-1.4.0-rc.4.apk). The uploaded APK and full public HTTP download match the verified SHA-256. API health reports `ok` and database `connected`. Only this additional testing APK was published; no production API/permission/schema or inventory data change was made for this submission correction.
