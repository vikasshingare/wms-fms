# ASN-generated master barcode verification

Date: 15 December 2026. **The data-generation and software matching path is verified; physical Android detection is still pending.**

## What is generated and matched

ASN creation generates a complete master-carton barcode and stores it in `cartons.barcode`. The row references its `asn_id`, `asn_line_id`, `product_id` and receiving `location_id`. The ASN number is a separate reference and is not the master-carton barcode.

The label endpoint returns that exact stored barcode. The web label component passes `label.barcode` to the existing CODE128 encoder. Reprints read the stored value; they do not generate a replacement serial. The mobile scanner collection preserves the complete string, and `resolvePendingMaster` compares it with the fresh authorized pending-carton response, returning the canonical carton and ASN.

A generated barcode is registered immediately at ASN creation. Putaway eligibility additionally requires a saved inbound manifest, an unprocessed master, remaining receipt quantity and warehouse access. Registration alone does not remove those checks.

## Completed checks

**34 authenticated HTTP/MySQL checks passed** against the deployed implementation in a disposable database copy. The expanded checks verify:

- The generated carton references the exact ASN, product line and receiving warehouse in MySQL.
- Label data returns the stored barcode and correct ASN reference.
- The actual JsBarcode CODE128 encoder accepts the complete generated value.
- Reprinting keeps the same registered barcode.
- The mobile collection retains it once, without suffix extraction or numeric conversion.
- Two cartons generated under one ASN have distinct registered codes and each resolves to the correct carton.
- The ASN reference is not mistaken for a master-carton barcode.
- After manifest saving, the pending API exposes the unchanged generated/printed value and the mobile software matcher accepts it.
- Existing manifest, pallet, capacity, rollback, duplicate and warehouse-permission checks continue to pass.

The completed probe cleaned up its temporary database and scoped account. Live counts remained 6 users, 103 assets, 12 ASNs, 202 cartons, 231 movements and 7 putaway tasks. A preliminary probe stopped at the offline browser-library loader; that harness-only issue was corrected before the complete 34-check run. Application code was not changed.

## Live registered data

A separate read-only check for `admin@gmail.com` compared **130 eligible registered masters across four ASNs** through the deployed label/pending business handlers and the current mobile matcher. All 130 matched with no inconsistent carton/ASN/product-line/warehouse association. This was a business-handler comparison, not an authenticated phone session.

One confirmed live example:

| Field | Value |
|---|---|
| Generated master barcode | `FG024M45547257799019` |
| Carton ID | 201 |
| ASN | `BHW04000012` |
| Warehouse | `BHW04` |
| Manifest | Saved: 2 good boxes |
| Master quantity | 24 pieces |
| Eligible pallets | Includes `R1-P1-L0`, `R1-P1-L1`, `R1-P1-L2` |

The other master generated under that ASN is `FG024M42664458932184` (carton 202). These are separate registered masters, not interchangeable identifiers. The example's configured quantity remains 24; a 21-label read does not change its packaging requirement.

## Limits and next acceptance step

This verifies generated identifiers, label data, CODE128 encoding and software acceptance of those values. It does **not** verify optical decoding of a rendered/printed image, the actual phone's raw decoder output, camera speed, or on-device button/navigation behavior. No Android device is connected; the user previously reported that a phone cannot be connected now.

The earlier reported `00078096437` is not among the registered pending master codes and had no stored association in the live trace. It must not be substituted for a generated master or assigned an invented ASN. If the phone rejects a generated barcode, its exact collected value/error or scan-session export must be compared with the stored full barcode to reproduce that remaining failure.

No application change, permissions change, deployment or APK rebuild was justified by a mapping defect in these checks. Overall phone acceptance remains pending.

[Structured verification evidence](wms-asn-barcode-verification-results.json) · [Repeatable verification tool](../tools/verify-putaway-http.mjs)
