# WMS Putaway — separate Product S/N scanner (rc.6)

The existing Scan Master Carton screen and its camera pipeline, controls, collection/submission code, manifest matcher and validation callback remain unchanged. Preservation tests compare normalized SHA-256 hashes against commit cb96272, including the host's captureMaster function and every existing server JavaScript module.

After successful master validation, the host dismisses its modal and navigates to one separate, full-screen Product S/N Scanner route. Product-only state is owned by that validated master and logged-in user. A single pending/open route ticket, activation guard, navigate rather than repeated pushes, stale-callback checks and cleanup prevent duplicate product launches or completion callbacks. Back/cancel retains that product session; Discard clears its cache.

The product screen retains the established full-screen purple camera presentation through an independent view. It reuses the unchanged camera engine and controls. It shows the selected/expected running product count, latest-first S/N list, individual selection, Select All, Unselect, Pause/Resume, settings/manual recovery, Clear All, Rescan and Undo (remove the last incorrect unique scan). Removed labels are suppressed from immediate camera re-capture until an explicit rescan/manual recovery.

Product validation occurs per decoded value, so a bad candidate does not discard valid codes from the same batch. It preserves leading zeros, excludes known carton labels, checks expected serial membership when available and prevents case-insensitive duplicates across current and already-mapped products. Extra candidates remain reviewable without automatically overfilling selection. Completion validates the current selection and exact expected count once; failures retain the collection. Existing condition, eligible Destination Bin and product-count checks continue to gate Save Mapping and Put Away.

No active product scan step groups or maps products through an Inner Carton. Historical records, API routes/payload contract, backend logic, roles/permissions, the master screen and unrelated pages are preserved. Only the product route integration and WMS package version change outside the new product modules/tests.

## Actual completed checks

- 110 mobile runtime tests passed, including 21/50-value overlapping batch retention, validation of individual candidates, duplicate suppression, leading zeros, selection, Undo/re-capture suppression, Clear, selected count, repeat/concurrent completion, cancel/reopen, owner/user/stale-route guards and Save readiness.
- TypeScript and Expo lint passed without errors or warnings.
- Expo web export compiled the separate product route successfully. This is a bundle check, not an interactive UI test.
- 51 authenticated HTTP/MySQL checks passed using the new product session through the unchanged backend in a disposable database copy. Cases include correcting the last wrong S/N, Unselect/Select All, one completion, the direct 21-product mapping, bin permissions/capacity/activity, rollback, repeat submission, partial masters and historical references. These use software test serials; they are not optical decoding results.
- Test database/user cleanup succeeded. Production users/assets/ASNs/cartons/movements/tasks were unchanged.
- Master/camera/validator/backend preservation hashes and the unchanged master-validation function passed regression checks.
- ADB reported no connected Android devices.

[HTTP/MySQL results](wms-product-scanner-http-results.json) · [Preservation manifest](wms-product-scanner-preserved-files.json) · [Regression tests](../mobile/tests/product-scanner.test.mjs)

## Pending interaction/device checks

Automatic approval review rejected starting the local Expo preview server with the stated reason "blocked by policy". Interactive browser checks for the new product view could not be performed. The temporary read-only preview harness was removed before packaging; no preview data is included in the release.

Physical Android camera preview, live barcode detection/performance, autofocus/torch/zoom, system Back and actual modal-to-route camera lifecycle testing remain pending. No physical Android or 21/50-label optical scanning success is claimed.

## Verified Android package

[Download WMS 1.4.0-rc.6 APK](https://srv2091881.hstgr.cloud/wms/downloads/WMS-1.4.0-rc.6.apk)

Release build succeeded in 11m 17s. Package local.service360.wms, versionCode 17, size 123,836,232 bytes. The original signing certificate, production API address, ARM64/ARM32/x86_64 support, ZIP 16 KB alignment and all 66 inspected 64-bit native-library ELF alignments passed verification.

APK bundle markers verify the separate product route, selection and Undo controls. Actual release sourcemap content additionally matches the baseline master/camera module hashes. The temporary UI preview is absent. The uploaded APK and full public HTTP download match the verified local package.

SHA-256: `1e49af068135e9fa5b6d067c2ebd888384f5a85fdc615c9313b9b441b0e28a5b`.

Only the additional testing APK was published. No live backend, API, permission, database or unrelated web-client deployment was performed for this update. Package verification is not physical Android testing.
