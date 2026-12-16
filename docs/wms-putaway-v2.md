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
