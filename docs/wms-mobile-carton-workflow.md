# WMS mobile carton workflow (1.2.0)

## Packing setup
Warehouse masters → Product master defines **products per inner carton** and **inner cartons per master carton**. Product qty can override this for an ASN. The ASN captures the configuration as a snapshot, so later master changes do not alter existing cartons. Expected quantities remain in pieces; boxes are calculated.

## Inbound
1. Open the drawer → Inbound manifests. Select an ASN and save good, bad and damaged **master box counts**.
2. Open Scan & put away. Scan/enter the master carton and select or scan its warehouse pallet/bin.
3. Scan a separate inner carton label. Capture its product barcodes, then repeat for the next inner.
4. Use continuous camera scanning, capture a frame containing several labels, or paste/type missing barcodes one per line. Repeated accepted labels count once; invalid labels stay available for correction.
5. Confirm mapping and putaway. The server checks packing quantities and warehouse permissions and saves the master → inner → product relationships atomically.

A partial final box/inner is supported. Bad/damaged stock follows the existing quarantine process. Legacy direct-product transfers preserve their original mapping instead of inventing inner cartons.

## Inventory
Drawer → Pallet / bin inventory → Warehouse → Zone → Pallet/bin/level. Search by product, SKU, master, inner or product barcode. Product summary and individual product records are paginated. Each product shows its current position and carton labels.

## Outbound
1. Create an internal, external or field-engineer transfer using available PCS, or open an existing order.
2. Generate the FIFO pick list to reserve stock and see the source position and carton/product labels.
3. Scan planned masters, inners and products. Confirm the complete pick.
4. At the gate, scan them again, enter transport details and confirm ship-out.
5. Warehouse transfers create the destination ASN while preserving the original carton/product identity. Loose products only require their product labels.

## Compatibility and verification
- Existing admin serial-only flows and product-only CSV mappings remain supported.
- No database migration is needed: existing carton parent and product association fields store the hierarchy.
- Warehouse authorization applies to mapping, stock lookup and transfers.
- Automated tests cover configuration, partial inners, rollback, duplicate scans, immutable mappings, FIFO proof, gate proof, transfer receiving and warehouse scope. Manual UI tests cover putaway, pallet stock and a full pick/ship flow in an isolated database.
- Camera behavior uses Expo SDK 58 APIs; physical label recognition still needs a real device/camera check.