# WMS master scanner UI — rc.5

The Master Carton scanner now uses an edge-to-edge camera surface with aspect-preserving cover rendering, corner guides, translucent WMS-purple overlays, live decoder telemetry, retained barcode selections and a fixed safe-area action. Small portrait screens use a compact header; landscape places the collection beside the preview. Permission/manual fallback and validation errors remain visible without blocking Back or settings.

Torch, device zoom, focus, exposure, resolution and format handlers reuse the existing scanner engine. The zero-copy frame pipeline, permissions, barcode identity, deduplication, current-session submission, fresh authorized manifest lookup and pallet filtering are preserved. The subsequent Version 2.0 update replaces the old grouped Putaway handoff with direct Product S/N scanning; see wms-putaway-v2.md. Historical records and existing API routes/permissions remain compatible.

Selection applies only to Master Carton submission. New labels are selected automatically until Unselect All; repeated detections do not restore deselected values. Select All re-enables automatic selection. Explicit manual entries are selected before validation. Failed validation retains values/selections; success clears the session and uses the existing success callback. Non-master scanner submission retains its collection semantics. Active Product S/N capture additionally enforces the expected master quantity.

## Completed verification

- 96 mobile runtime tests passed, including selection filtering, duplicate selection retention, all-unselected rejection, pending manual submission, failed-validation retention, clear/reset and non-master regression checks.
- TypeScript and Expo lint passed with no errors or warnings.
- Browser UI review at 320×568, 390×844 and 844×390; layout geometry tests additionally cover safe-area insets and tablet sizing. This is browser testing, not Android testing.
- Actual rendered manual-entry controls exercised: duplicate collection, individual selection, Select All, Unselect All, Pause/Resume retention, resolution and advanced-controls toggles, Clear All, Rescan, Back and controlled rejection feedback. The temporary UI harness performed no backend request and was removed before packaging.
- Six read-only live-data/helper regression checks passed for registered master `FG024M45547257799019`, ASN `BHW04000012` and 40 eligible pallet/bin locations. Selected registered master resolves successfully; an unselected master is not submitted; unknown `00078096437` remains blocked. The success handoff now opens Product S/N scanning directly. No stock or mapping writes were made.

[Live-data results](wms-master-scanner-ui-live-results.json) · [Repeatable verification](../tools/verify-master-submit.mjs)

## Pending device acceptance

No Android phone was connected. Real camera preview/cropping, torch, optical/device zoom, autofocus/exposure, rotation, system permission dialogs, keyboard/navigation safe areas and live barcode detection/performance must still be verified on physical Android hardware. No 21/50-label timing or physical scanning success is claimed. Browser manual entry and software test vectors are not optical scanning results.

Android candidate: WMS 1.4.0-rc.5, versionCode 16. Release build succeeded in 19m 9s. Existing signing certificate, production API address, three ABIs, 16 KB ZIP alignment and 66 native-library alignments verified. Bundle markers and actual Metro sourcemap verify the new UI and direct Putaway component. Physical Android acceptance remains pending.

[Download APK](https://srv2091881.hstgr.cloud/wms/downloads/WMS-1.4.0-rc.5.apk). Size: 123,814,412 bytes. SHA-256: `00cab146d6b5bf7f8c4ded9f8d8fdc5fd5351b2fa315f87fd495b0464accb4b0`. The full public HTTP download matches the signed local APK.
