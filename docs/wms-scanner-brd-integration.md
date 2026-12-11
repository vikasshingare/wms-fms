# Intelligent matrix scanner integration — WMS 1.3.3

This adapts Intelligent_Matrix_Barcode_Scanner_BRD.docx to the existing React Native / Expo SDK 58 app. The document's Flutter proposal is not a migration instruction. The master → inner carton → unique product hierarchy and server authorization remain authoritative.

## Native packages

| Package | Version | Purpose |
| --- | --- | --- |
| react-native-vision-camera | 5.2.5 | Native CameraX camera, preview, focus, zoom and lifecycle |
| react-native-vision-camera-barcode-scanner | 5.2.5 | ML Kit multi-label decoding |
| react-native-vision-camera-worklets | 5.2.5 | Native frame-processing runtime |
| react-native-nitro-modules | 0.37.2 | Native bindings |
| react-native-nitro-image | 0.15.2 | In-memory decoder test image |
| react-native-worklets / react-native-reanimated | SDK 58 compatible | Frame throttling and shared state |
| expo-file-system / expo-sharing | SDK 58 compatible | Local CSV file and explicit export |

Package versions are locked. The VisionCamera/Nitro wrappers declare MIT licensing; Google ML Kit has its own SDK terms. The scanner package uses the bundled com.google.mlkit:barcode-scanning:17.3.0 model, not a first-use downloaded Play Services model. No paid SDK, YOLO weights or external image-processing service is added.

References: https://visioncamera.margelo.com/docs/barcode-scanner and https://developers.google.com/ml-kit/vision/barcode-scanning/android

## Implemented scope

- Native multi-code frames, copied barcode results and deterministic frame disposal; decoding stays off the React UI thread. A bounded 180 ms processing interval and busy-frame dropping avoid a growing frame backlog.
- Eight configured formats: Code 128, Code 39, EAN-13/8, UPC-A/E, QR and Data Matrix. Narrow warehouse formats are the default for batch mapping. ML Kit only recognizes a Data Matrix crossing the image center; it does not support several spatially separated Data Matrix labels in one image.
- Android ML Kit upright-image points are converted back to raw buffer coordinates before SDK sensor-to-preview conversion. This corrects the 5.2.5 decoder rotation contract without copying/rotating YUV buffers. SDK conversions handle preview crop/scale and pixel density, with clamped overlay bounds. Full-frame mode retains decoded identities when optional preview geometry is missing or outside the preview; center-only mode requires an in-region position. Only valid preview boxes are drawn, and the preview uses contain scaling. Reverify this contract when upgrading the native scanner. Lightweight IoU association and exponential smoothing are observation stabilization, not a full SORT tracker or physical-unit identity system.
- Explicit permission handling, camera pause/resume, foreground and route lifecycle, manual fallback, device-dependent torch/zoom/focus and standard/detail resolution.
- Master scanner validates before closing. Several visible labels require operator selection. Rejected labels remain retryable.
- One serialized validation queue covers camera and manual/pasted batches. Accepted serialized barcodes count once, rejected codes do not count, original spelling and leading zeroes are preserved, and a stopped queue cannot invoke queued warehouse callbacks.
- WMS carton mapping and outbound verification always use unique product identities. Scanning does not bypass packing limits, warehouse scope, FIFO or gate verification.
- Scan sessions & counting is a separate, non-posting aid. Unique mode counts values once. Physical count mode requires an operator confirmation and explicit re-arm after replacing the physical items; stationary labels cannot silently inflate quantities. The decoder can miss or merge identical labels: operators must verify each batch and add missed physical items manually. This is an assisted count, pending a warehouse pilot.
- Last 10 local sessions per user, up to 1,000 unique codes each, stored as individual records to avoid Android per-entry limits; CSV exports values, formats, quantities and accepted-read timestamps. Saved batch labels must be revalidated by the current warehouse flow before reuse.
- A public device scanner check exposes only local camera test results, not account data or inventory APIs. A bundled four-label Code 128 test checks the native decoder and leading zeroes independently of camera optics. Test labels are synthetic and are never posted as stock.
- Web keeps the Expo camera/manual fallback; it does not claim native matrix performance. Existing Service360 public APK is preserved.

## Deferred BRD phases and acceptance limits

The center region is an acceptance filter, not decoder ROI cropping. No custom barcode detector, optical flow, full SORT/Kalman tracker, crop enhancement, super-resolution or sharp-frame buffer is claimed. These are later BRD phases and need separate baseline-versus-optimized measurements. There is no promise of a fixed read distance or damaged-label success rate.

The native decoder check does not test physical lens resolution, illumination, blur, tracking under motion or different phone hardware. A real Android phone pilot remains required for measured distance bands, eight-format coverage, orientation/overlay alignment, repeated identical EAN physical counts, thermal/battery behavior and a long-session soak. Record phone model, OS, label dimensions, lighting, distance, success/read totals and median/p95 time-to-read. Do not mark the BRD's pilot sign-off complete from emulator or unit tests.

## Build and operate

Run npm --prefix mobile run typecheck, npm --prefix mobile run lint and npm --prefix mobile run test:runtime. Build a new Android binary with tools/Build-Android-Apps.ps1 -Variants wms; the old APK and Expo Go cannot supply the new native modules. CNG configuration is in app.config.js; generated Android code is not hand-edited.

After installing: sign-in screen → Check device barcode scanner → Run offline multi-label decoder check, then Start camera check. Operational scans remain under Inbound putaway and Outbound pick & ship. Drawer → Scan sessions & counting opens the non-posting history/count/export aid. CSV barcode columns should be imported as text in spreadsheet applications to retain leading zeroes; export also neutralizes formula-leading text.
## Verification

TypeScript and Expo lint passed. All 53 mobile runtime tests passed, including 27 carton, scanner queue, duplicate, tracker, count and CSV checks. Both admin production builds and the WMS production web export passed. The signed WMS 1.3.3 (version code 11) release targets Android 36, supports Android 24+, and includes arm64-v8a, armeabi-v7a and x86_64. The existing signing identity is retained. APK signature, 16 KB ZIP alignment and all 66 packaged 64-bit ELF load alignments were checked. The bundled native decoder read all four synthetic Code 128 labels, including leading zeroes, on Android emulators. Live camera decoding and duplicate suppression were observed; emulator image-file optics did not establish reliable multi-label camera coverage or preview alignment. Physical-device pilot acceptance remains outstanding. Devices without torch or exposure support do not receive those controlled camera settings.

## Inner carton collection (1.3.3)

A successful master scan opens the multiple-inner-carton camera immediately. Collect all inner labels before capturing products; a pallet is required before good-stock putaway. Newest accepted cartons appear first with a paginated list, and case-insensitive duplicates are rejected. Edit or remove from the live list first drains and closes the camera queue. The draft allows selecting any inner for product scanning. Edits preserve valid product mappings; removing an inner removes only its product scans. Transfer corrections cannot change original product ownership. All changes remain an unsaved draft until Confirm mapping and put away.

## Full-screen putaway sequence (1.3.3)

Scan one master. The inner-carton camera occupies the available screen between a pinned count header and Complete scanning footer. The counter shows unique scanned / required cartons; completion requires the configured count. Review/manual entry pauses the camera and keeps edit/remove controls. Back preserves the draft without completing it.

Complete scanning drains the validation queue. Existing validated product mappings are reused. New cartons with missing product identities still need product-barcode scans, before submission; pallet selection opens immediately after inner Complete, and no synthetic serial numbers are created. Choose an authorized pallet/bin after inner Complete; submit after all required product mappings are complete. Corrections or removals invalidate completion/location as appropriate.

Version-only local builds can pass service360VersionName and service360VersionCode to tools/android-short-paths.gradle, matching app.config.js. This preserves generated native sources and compiled objects. Native dependency or plugin changes still require CNG prebuild.

## Pallet visibility correction (1.3.3)

Location selection depends on inner-scan completion, independently of product-mapping completion. Submit still requires the complete product mapping. The pallet selector appears above the scan list after Complete. Options come from fresh authorized warehouse masters and a fresh bootstrap location list, retaining product restrictions and supporting numeric/string IDs. An empty list has a clear message and refresh action. Selecting a pallet survives subsequent product scans; changing inner carton structure still invalidates completion and destination.
