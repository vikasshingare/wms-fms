# Putaway — Warehouse Process Guide Version 2.0

## Active workflow

1. Scan and validate one registered Master Carton against its saved inbound manifest and authorized warehouse.
2. Scan the expected number of unique Product S/N barcodes directly. Each product maps to that same master; leading zeros are preserved.
3. Select or scan one eligible Destination Bin after the product count is complete.
4. Save Mapping and Put Away becomes available only with the exact expected product count, a valid condition and an eligible bin. Removing a product invalidates completion and clears the destination selection.

The redesigned master camera UI, retained scan collections, duplicate prevention, selection controls and manual master/product recovery remain available. Product scanning shows mapped-plus-collected count against the actual master quantity, including a partially filled last box. No active mobile Putaway step requires inner carton scanning, entry, grouping, packing configuration or quantity validation.

## Admin and API

Product and pack creation use **Pieces per master carton**. Admin mapping CSV/Excel uses `master_carton_barcode`, `product_barcode`, `condition` and optional `putaway_location`; it validates whole-master product counts before enabling Save. One Destination Bin is required for a submission, and any uploaded location must agree with it.

The existing mapping endpoint is retained. Active clients send the optional `workflow_version: "2.0"` field with direct product rows and `destination_location_id`. The server independently checks manifest readiness, carton identity, expected quantity, uniqueness, warehouse permission, destination activity/product compatibility and capacity. The versioned active path rejects grouped input and missing/mismatched destinations. Existing QC/quarantine rules remain unchanged; destination validation also applies to bad/damaged submissions.

No table or historical record was deleted or migrated. Legacy packing columns remain storage-compatible and expose an additive `units_per_master` total. Existing carton records, `inner_carton_id` / original references, historical transfers, historical API input compatibility, permissions and unrelated outbound/inventory functionality remain intact. New direct receipts create no inner cartons.

## Verification

- 96 mobile runtime tests passed; TypeScript and Expo lint passed without warnings.
- Four admin CSV/Excel logic tests passed; both Service360 and WMS production web builds and the WMS mobile web export passed. Vite reports its existing large-bundle advisory.
- 46 authenticated HTTP/MySQL checks passed against the candidate server modules in an isolated copy of the real schema/data. These use software test serials, not camera output. Cases include 21-product direct receipt and bin mapping, five-product partial master, missing manifest/bin, duplicate/incomplete products, warehouse/RBAC restrictions, inactive/undersized bins, atomic rollback, repeat submission, packing aliases/template format, and preservation of previously grouped product/carton records.
- Temporary test database/user cleanup succeeded; production user, asset, ASN, carton, movement and task counts were unchanged.
- Six read-only checks against the registered live master `FG024M45547257799019` resolve ASN `BHW04000012`, its 40 eligible bin locations and the new Product S/N handoff. This is helper/data verification, not phone UI testing.

[HTTP/MySQL results](wms-putaway-v2-http-results.json) · [Live-master results](wms-master-scanner-ui-live-results.json) · [Repeatable HTTP checks](../tools/verify-putaway-http.mjs)

Physical Android camera, scanning speed, torch/zoom/focus and device navigation/keyboard acceptance remain pending. No Android device testing or live 21/50-label detection success is claimed.

## Published delivery

The updated API, Service360/WMS admin apps and WMS mobile web app are deployed on `srv2091881.hstgr.cloud`. Health reports API `ok` and database `connected`. Deployment created a database backup and kept the previous release for rollback; it ran no schema/data migration.

[WMS admin](https://srv2091881.hstgr.cloud/wms/) · [WMS mobile web](https://srv2091881.hstgr.cloud/wms/mobile/) · [WMS 1.4.0-rc.5 Android APK](https://srv2091881.hstgr.cloud/wms/downloads/WMS-1.4.0-rc.5.apk)

Android package `local.service360.wms`, versionCode 16, 123,814,412 bytes. The release build, original signing certificate, production API URL, ARM64/ARM32/x86_64 support, ZIP 16 KB alignment and 66 inspected 64-bit native ELF alignments passed verification. APK strings and actual Metro sourcemap confirm the direct-product workflow is packaged. The full public HTTP download matches the verified local APK.

SHA-256: `00cab146d6b5bf7f8c4ded9f8d8fdc5fd5351b2fa315f87fd495b0464accb4b0`.

Package/build verification is not physical Android camera or device acceptance testing.

A final read-only review of the deployed admin UI confirmed the product table and creation dialog show only Pieces per master carton. For real ASN BHW04000012, the mapping page shows direct product instructions, Destination Bin and a disabled Save Mapping and Put Away action without a valid file/bin. No production form was saved during this browser review.
