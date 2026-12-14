# WMS live multi-barcode scanner investigation — candidate 1.4.0-rc.1

Date: 14 December 2026. Status: implementation candidate; physical-camera acceptance pending.

## Findings and root-cause boundary

Confirmed source defects: the previous live result path required two overlapping observations within a short tracker lifetime before publishing identities. Moving or intermittently readable labels could therefore decode without reaching the collection. A coordinate-conversion exception could also discard an otherwise decoded frame. The master picker replaced its candidate list on each frame and closed on a single candidate, preventing a durable review session. These are result-delivery/state defects, not proof that ML Kit itself returned zero on the reported phone.

The exact reason the reported physical scene produced zero native decodes is NOT established. A working preview and the historical offline 4/4 check do not establish live decoding. Only the text request arrived in this attachment directory; the referenced carton photograph is absent. `adb devices -l` found no connected phone. Resolution, actual focus, printed module size, lighting, orientation on that phone, native errors and raw decoder counts still require observation.

## Existing implementation inspected

VisionCamera, its barcode scanner and camera worklets are version 5.2.5. The Android scanner uses bundled ML Kit 17.3.0. Inspected the single scanner, batch scanner, queue/tracker, coordinates, Putaway integration, installed TypeScript contracts, native HybridBarcodeScanner and InputImage conversion, and the offline decoder diagnostic.

The live YUV path uses InputImage.fromMediaImage with CameraX image rotation metadata. The installed scanner's synchronous method waits for ML Kit via Tasks.await on the dedicated background frame runtime. The image remains alive until the method and coordinate copying finish, then frame.dispose runs in finally. This is already background processing, not a UI-thread decoder. The installed asynchronous runner contains an unsupported scheduleOnRuntime TODO; switching blindly to it would reduce reliability. Retained the supported background callback with dropFramesWhileBusy backpressure. No native package replacement or database migration.

Offline diagnostics use a sharp, preloaded image; live frames depend on optics, focus, exposure, actual selected resolution and movement. Historical offline results are not new physical test results.

## Changes

- Forward every nonempty decoded result immediately, without the 180 ms pre-decode delay or the tracker's two-hit acceptance gate. Tracking is now optional overlay presentation, independent of collection identity.
- Catch optional coordinate conversion failures per barcode; retain raw values even when overlay geometry is unavailable. Center filtering remains explicit for other existing scanner consumers; Putaway collection uses the whole frame.
- Default Putaway collection to 1920×1080 YUV target resolution and nine 1D serial formats. Actual device dimensions/format/orientation, frame count, last decoded count and decode duration appear in diagnostics. Target resolution is a request, not a guarantee.
- Retain torch and zoom, optional exposure controls, tap focus and continuous center focus where the device supports them. Operators may choose 720p or enable QR/Data Matrix if needed.
- New temporary Map-based collection accumulates every complete printable decoded string across frames, preserving leading zeroes and case. Repeated identical strings do not add rows. Existing warehouse validation still applies its established case-insensitive duplicate rules.
- The session supports 1,000 unique values with an explicit capacity error, without silently evicting earlier results. No 3–4 label cap. No hardcoded reference serials or fabricated camera detections.
- Virtualized results list displays all values, checkboxes, unique/selected counts, Select All, Deselect All, Clear All, Rescan, pause/resume and manual entry. Deselect All also disables automatic selection of later reads until Select All is used. Existing selections survive further frames.
- Collections survive scanner Back/reopen and app backgrounding while the Putaway page stays mounted. Backgrounding pauses acquisition. Explicit Clear/Rescan, successful Continue and Discard clear the corresponding session. They are in-memory drafts, not persisted across process termination or page unmount.
- Camera collection does not post stock or modify mappings. Only selected values enter atomic validation on Continue. If any selected value fails, no partial batch is added and the collected list remains available for correction.
- Existing API payload, authentication, warehouse scope, product configuration, transfer ownership, destination eligibility and final submit remain in place. Completing valid inner selection reveals pallet/bin selection; missing product mappings must still be completed before stock submission.

## Workflow constraint requiring explicit acceptance

The existing warehouse model assigns one master carton per Putaway draft. The master camera now retains multiple candidates, but the operator must choose ONE valid pending master to preserve that model. Multiple selection is available for inner cartons and products, within the selected master's configured capacity and ownership rules. A scan of 50 product serials cannot be submitted as 50 master cartons or automatically assigned to unknown inner cartons. Thus the request's final criterion for multi-selection at the *master* step is not implemented as a multi-master warehouse transaction. This candidate must not be described as satisfying all acceptance criteria.

## Files

- mobile/src/scanning/ScanCameraEngine.native.tsx — background delivery, per-code geometry isolation, diagnostics, focus and controls.
- mobile/src/scanning/ScanCamera.types.ts — frame diagnostics contract and optional controls.
- mobile/src/scanning/ScanCamera.tsx — browser format mappings; browser remains a fallback, not native multi-code acceptance evidence.
- mobile/src/scanning/collection.ts — session identity, selection, counters and diagnostics CSV.
- mobile/src/components/LiveBarcodeScanner.tsx — collection/review camera UI and selected-only continuation.
- mobile/src/app/warehouse-putaway.tsx — scoped master/inner/product sessions and existing destination flow.
- mobile/src/lib/carton-scanning.ts — atomic inner/product batch validation.
- mobile/tests/scanner-collection.test.mjs and mobile/tests/carton-scanning.test.mjs — retention/selection/atomicity regressions.
- mobile/app.config.js — candidate Android version 1.4.0-rc.1, versionCode 12; Service360 version unchanged.

## Completed automated checks

69 Node runtime tests passed, zero failures. New software-vector checks retain 1, 5, 10, 20, 30, 40, 50, 75 and 250 distinct strings across overlapping batches; test empty subsequent frames, repeat suppression, stable selection, clear/rescan state, leading zeroes/case, capacity without eviction, diagnostic CSV, and atomic rejection. These tests inject decoded strings into collection logic. They do not exercise a camera, decode physical labels, establish speed, prove preview stability or certify absence of device-specific lifecycle/UI issues.

TypeScript and Expo lint results and APK verification are recorded in the release notes below once finished.

## Physical test matrix — not run

| Physical labels | Native decoded | Unique retained | Duplicates prevented | Scan duration | Mean time/new value | Missed/incorrect |
|---|---|---|---|---|---|---|
| 1 | Pending | Pending | Pending | Pending | Pending | Pending |
| 5 | Pending | Pending | Pending | Pending | Pending | Pending |
| 10 | Pending | Pending | Pending | Pending | Pending | Pending |
| 20 | Pending | Pending | Pending | Pending | Pending | Pending |
| 30 | Pending | Pending | Pending | Pending | Pending | Pending |
| 40 | Pending | Pending | Pending | Pending | Pending | Pending |
| 50 | Pending | Pending | Pending | Pending | Pending | Pending |
| 50+ | Pending | Pending | Pending | Pending | Pending | Pending |

Also pending: real duplicate labels, multiple rows/columns, edge positions, rotations, small labels, varying lighting, physical Clear/Rescan/selection, phone background/foreground, sustained preview responsiveness and authenticated end-to-end Putaway submission. No simulated results are presented as camera measurements.

## How to finish physical acceptance

Connect the Android phone with USB debugging authorized and provide the missing carton photo for comparison. Open Putaway → scan master; confirm frame count, actual dimensions and last decoder count. If frames increase but last decoder remains zero, record focus/lighting/native logs before changing collection code. If frames remain zero, investigate camera frame output/runtime lifecycle. Review/choose one valid master, then scan configured inner cartons and products, Continue, choose a scoped pallet/bin, and submit with an authorized test account.

For each physical count, start a fresh session and record the physical label count separately. Export collected values from Settings / manual before Continue. CSV includes exact strings, selected flags, camera/manual source, first-read timestamps, duplicate observations prevented, elapsed wall time and mean elapsed time to new camera reads. Elapsed time includes pauses and review, so record active scan duration separately. Compare every value with printed serials; the software cannot know missed/incorrect labels without ground truth. Repeated sightings count as duplicate observations, not extra physical items. Camera and manually entered values must be reported separately.

Google's ML Kit guidance explains that narrow barcode modules need sufficient pixels, and high-resolution input can help small labels: [Android barcode scanning guidance](https://developers.google.com/ml-kit/vision/barcode-scanning/android). Zoom cannot restore missing print/image detail. Data Matrix has center-specific restrictions; it is excluded from the default 1D profile. No guarantee that 50 small labels decode in one frame.

## Release disposition

This is a test candidate, not an accepted production fix. Keep the live default WMS 1.3.3 and database unchanged while physical tests are pending. A signed candidate APK can be installed for those tests. Installing versionCode 12 upgrades the same WMS application; Android normally prevents returning to code 11 without uninstalling, so preserve any local drafts first.

### Check log

- `npm --prefix mobile run test:runtime`: 69 passed, 0 failed.
- `npm --prefix mobile run typecheck`: passed.
- `npm --prefix mobile run lint`: passed.
- `git diff --check`: passed (line-ending normalization notices only).
- Android platform-tools `adb devices -l`: no connected devices; physical acceptance unavailable.

### Signed candidate verification

Android release build succeeded (14m 54s). APK: `WMS-1.4.0-rc.1.apk`, package `local.service360.wms`, versionCode 12; minimum Android API 24, target 36; arm64-v8a, armeabi-v7a and x86_64 included. Existing release signing certificate verified. ZIP 16 KB alignment and all 66 inspected 64-bit ELF libraries passed alignment checks. Production API URL verified in the bundled code; the previous local QA endpoint is absent. New collection UI and diagnostics strings verified in the Hermes bundle, accounting for both UTF-8 and UTF-16 string storage.

SHA-256: `ca257eb304b0b0607b96a6a6fb3ad98b161b21637c2453df9d6cb12e011fdd06`.

Source implementation: [fee8370](https://github.com/vikasshingare/wms-fms/commit/fee8370503e1510db27c3e435bccd1c626efbcb3).

Barcode input still follows the existing WMS printable-character, 100-character and surrounding-whitespace normalization rules. No numeric conversion, suffix-only matching or serial-number shortening was added. Installing/launching this candidate and its new UI on a real phone has not been verified in this session.

Candidate download: [WMS 1.4.0-rc.1 APK — physical testing pending](https://srv2091881.hstgr.cloud/wms/downloads/WMS-1.4.0-rc.1.apk). Uploaded server-file SHA-256 matches the verified local APK. HTTP range requests return 206 with the expected total size of 123,796,336 bytes. Live WMS and Service360 web pages both returned HTTP 200; API health reports `ok` and database `connected`. No live application activation, service restart, SQL changes or stock write was performed.

Full public HTTP byte verification completed by downloading eight ranges, checking each range size, concatenating them in order, and comparing the complete resulting file's SHA-256 with the signed local APK. The hashes match: `ca257eb304b0b0607b96a6a6fb3ad98b161b21637c2453df9d6cb12e011fdd06`. The slow redundant single-stream download was cancelled after this successful full-file verification. This download check is artifact integrity evidence, not physical-camera acceptance evidence.

## Targeted optimization follow-up — 14 December 2026

Source inspection found remaining avoidable UI work: every successful decoder frame projected all corner coordinates, updated the tracker and triggered overlay/diagnostic React updates before invoking the collection callback. This is a code-level bottleneck candidate; its share of physical-device runtime has not been measured.

The full-frame path now delivers decoded identities to the existing collection first. A small frame-delivery gate limits optional overlay projection, tracking and diagnostic state updates to at most 10 per second. It does not delay, filter, queue or drop decoded identities; there are no timers and no retained camera frames. The explicit center-region path retains per-frame geometry because its acceptance rule depends on positions. Resetting camera activity resets the presentation clock. No UI controls, API, database, permissions, Putaway mappings or submission rules changed.

Existing 1080p target, YUV media-image path, rotation metadata, supported continuous focus, format restriction and drop-frames-while-busy backpressure remain in place. More speculative resolution/focus/native changes are deferred until physical evidence exists. Native ML Kit still examines subsequent frames to discover new labels; disabling decoding just because previously seen labels remain visible could miss new labels. Duplicate observations remain suppressed by the collection and do not rebuild its list.

Automated regression suite: 72 tests passed, including 21-value retention and 21/50 rapid-batch delivery checks proving that overlay coalescing does not drop collection results. Those are software tests with supplied decoded strings, not real barcode-decoding results or camera performance measurements.

| Physical Android test | Decoded count | Scan time | Status |
|---|---|---|---|
| 21 printed barcodes | Not measured | Not measured | Pending — no connected Android camera |
| 50 printed barcodes | Not measured | Not measured | Pending — no connected Android camera |

`adb devices -l` again returned no devices. The original physical zero-decoding cause, sustained preview responsiveness and real 21/50-label accuracy/speed are still unverified. Connect an authorized Android phone with USB debugging and the physical labels to complete these tests. Do not describe this as physically accepted or as a measured speed increase.

This follow-up changes source only. The previously published 1.4.0-rc.1 APK does not include this additional overlay optimization. No replacement APK or live deployment was performed in this follow-up.

Follow-up validation: TypeScript typecheck passed, Expo lint passed, and git diff whitespace checks passed. These checks do not establish physical scanner speed or accuracy.

## Latest Android testing APK — WMS 1.4.0-rc.2

Built from the latest scanner optimization plus version metadata commit `9a56083`. Android release build succeeded in 13m 6s. This APK includes the coalesced overlay optimization from `03de3ed`; its `lastPresentation` implementation marker was verified in the Hermes bundle.

- Package: `local.service360.wms`; versionName `1.4.0-rc.2`, versionCode `13`.
- Size: 123,797,204 bytes; ARM64, ARM32 and x86_64 included.
- Existing release signing certificate verified; ZIP 16 KB alignment and all 66 inspected 64-bit native ELF libraries passed.
- Production API address verified; previous local QA endpoint absent.
- TypeScript and Expo lint passed for this build. The preceding scanner source regression suite passed 72 tests.
- APK SHA-256: `fac5e141f9035ce89c6e296f3304f87cc3026b12cf968bde6fc216e4ed04bca8`.

Physical Android camera tests with 21 and 50 printed labels remain pending. This build/package verification does not certify scanner speed or accuracy.

Published testing download: [WMS 1.4.0-rc.2 APK](https://srv2091881.hstgr.cloud/wms/downloads/WMS-1.4.0-rc.2.apk). Server-side SHA-256 matches the verified local APK. The public URL returns HTTP 200 and the expected 123,797,204-byte content length. Downloaded all 16 HTTP ranges, verified their sizes, concatenated them in order, and confirmed the complete public download has the same SHA-256. API health reports `ok`, database `connected`. Only the additional testing APK was published; the running web/API release and database were not changed.

## Automatic capture and pending-master correction — WMS 1.4.0-rc.3

Confirmed source defects addressed: the previous master picker preselected the first decoded candidate, so a product serial could be sent to master validation even when the actual master was also visible. The lookup used a cached options snapshot and strict numeric/string ID equality. These can produce a false client-side pending-manifest error; the specific user's failing label/ASN has been requested to establish whether their case also involves missing data or scope.

The camera now collects all new values automatically, with no barcode checkboxes or Select/Deselect actions. Existing Clear, Rescan, manual-entry fallback, Complete, parent-level steps and final pallet submission remain. Already mapped labels and recognized parent labels stay visible but are excluded from duplicate/wrong-level product submission.

On master continuation the app fetches `/inbound/putaway-options` again, matches the complete scanned batch against only those authorized pending master labels, uses the returned canonical barcode and normalized ID comparison, validates the ASN/warehouse link and packing configuration, then fetches eligible pallet/bin locations for that warehouse and product. Product labels appearing first no longer mask the actual master. Multiple matching pending masters are rejected because the existing draft supports one master. A product serial with no known parent mapping cannot invent a master; genuinely missing saved manifests and unauthorized warehouses remain blocked with explicit guidance. No global lookup, permission bypass, new API or database change was introduced.

Camera changes are limited to preferring the installed SDK's physical wide-angle ranking and retrying supported continuous center focus when layout becomes ready after camera startup. A synchronous running ref covers event order before React state commits. Existing 1080p YUV target, rotation metadata, background ML Kit processing, frame disposal, busy-frame backpressure, immediate multi-frame accumulation and coalesced overlays remain. Hardware-specific quality/speed improvements have not been measured.

79 automated tests passed. New tests cover product-first/master-later batches, canonical labels, string/numeric IDs, ambiguous masters, missing manifests, inconsistent warehouse links, invalid packing configuration, automatic retention of 21 complete serials with parent/duplicate exclusion, and 21 products mapped to configured inner cartons with a warehouse/product-scoped pallet. These are software tests with supplied decoded strings, not camera measurements. TypeScript and Expo lint passed.

Actual Android verification remains **pending**: platform-tools `adb devices -l` returned no connected devices. For 21 and 50 physical labels, decoded count, retained count, scan time, missed values and accuracy are all unmeasured. No physical zero-decoder root cause or successful 21-label scan is claimed. The operator still needs to scan the actual master label and the configured inner/product levels; unknown product-to-inner ownership cannot safely be inferred from unrelated serials.

The collection also now reports when decoded labels fail existing WMS printable-character/length validation, rather than silently leaving the readable list empty. This does not strip control characters, shorten IDs, or relax server rules. It distinguishes native decoding from downstream validation rejection. No claim is made that this is the user's physical camera failure without a raw-value/device log.

### Actual barcode investigation: `00078096437`

Read-only inspection of the live server on 14 December 2026 found:

| Check | Result |
|---|---|
| Running API environment + its own `server/src/db.js` connection | Database `service360` |
| Exact `cartons.barcode` match | 0 records |
| Exact `assets.serial` match | 0 records |
| Leading-zero-normalized carton/asset match | 0 records |
| Exact text search across every JSON column, including transfer mappings and sync/audit metadata | 0 matching rows |
| Eligible pending master before any per-user warehouse filtering | 0 records |

The deployed `/inbound/putaway-options` implementation was also inspected: it joins saved manifest entries to uncompleted ASNs and returns EXPECTED master cartons within permitted locations. This barcode cannot appear as a registered pending master in that API because there is no carton record for it, independently of per-user scope. No associated ASN, parent master, inner carton or pallet can be identified from the available live records. It is not valid to invent an ASN or label this value definitively as a product/inner carton merely from its digits. Newly scanned product or inner labels may not exist until mapping, so they must be captured under the actual pending ASN master, not used as an unregistered master.

The local server-configured MySQL connection returned `ECONNREFUSED`; no conclusion is drawn about local database contents. The live results were confirmed using the API's actual environment file without printing credentials or creating a login token. No database writes, permission changes, manifest creation or fabricated association occurred.

### rc.3 build verification

Android release build succeeded in 14m 6s. APK package `local.service360.wms`, version `1.4.0-rc.3`, versionCode 14, size 123,798,288 bytes. Existing signing certificate, production API URL, three Android ABIs, ZIP 16 KB alignment and all 66 inspected 64-bit ELF alignments passed. The APK includes automatic master-resolution and validation-warning strings; the generated indexed Metro sourcemap confirms the wide-angle device preference and synchronous focus lifecycle ref. Latest source regression rerun: 79 passed, 0 failed. No actual Android camera scan count or scan duration was measured.

APK SHA-256: `c51b926061b44220dfe8b592fd8413c224375f080c2cbae6a4ca41a3ae13b6d8`.

The extended trace was also rerun through the API's own configured connection: database `service360`, 15 JSON columns checked with no matches, zero leading-zero-normalized carton/asset matches and zero pending-master candidates before user scope. These results do not identify any associated ASN for `00078096437`.

Latest testing download: [WMS 1.4.0-rc.3 APK](https://srv2091881.hstgr.cloud/wms/downloads/WMS-1.4.0-rc.3.apk). Uploaded server-file checksum and complete public HTTP download checksum match the verified APK. Public URL returns HTTP 200 with the expected 123,798,288-byte size; API health is `ok` and database `connected`. Only the testing APK was published. Running web/API code, database contents and permissions were not changed. Physical Android scanning remains pending.

Latest verification status: see [WMS root-cause verification](wms-root-cause-verification.md). Real HTTP tests identified and reproduced an inactive-pallet acceptance defect, corrected in the backend and verified with 24 passing checks against a copy of the deployed code. Physical camera and on-device pallet acceptance remain pending; the user cannot connect a phone now. No further scanner UI changes or APK rebuild were made in that pass.
