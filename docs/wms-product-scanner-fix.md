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

Android testing candidate: WMS 1.4.0-rc.6, versionCode 17. Package and public-download verification will be recorded after the build completes.
