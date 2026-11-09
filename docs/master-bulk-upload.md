# Warehouse and state master file upload

Open **Warehouse masters** and choose a tab. Every tab provides **Download Excel
template**, **Download CSV template**, a CSV/.xlsx selector, **Validate master
file**, and **Import validated records**. The same controls appear under **Bank &
service masters > States**.

Use a maximum of 1,000 rows / 5 MB. Preview uses the real validations but rolls back
all temporary records and audit entries. Import commits all rows together or none.
Matching records are skipped; existing records with different details are rejected
for manual review. Import does not rename or overwrite operational masters.

## Formats and parent mapping

| Tab | Columns |
| --- | --- |
| Warehouse / Hub | code, name, region |
| Zones | code, name, warehouse_code, warehouse_kind |
| Pallet / bin locations | code, name, warehouse_code, warehouse_kind, zone_code, location_type, capacity |
| Product | sku, name, model, category, units_per_master |
| Product qty | code, name, product_code, units_per_master |
| Combo | code, name, product_codes, quantities |
| Consignor / consignee | code, name, city, address |
| Material source / Transport / Factory | code, name |
| State | state_code, state_name, gst_code |

Create products before packing/combos and warehouses before zones/bins. Warehouse
kind is WAREHOUSE or HUB; it can be omitted if the code identifies exactly one
active parent. Storage location type is BIN or PALLET. Capacity and packing are
positive whole PCS. Product codes use existing SKU values. Combo products and
quantities use parallel pipe-separated lists, e.g. SKU-A|SKU-B and 1|2.

The current schema uses globally unique zone codes within the ZONE master type.
Pallet/bin codes are unique within their warehouse, so the same position can exist
in another warehouse. Existing region and authorized-location checks apply. Only
central administrators create Warehouse/Hub and Product records through import.

## GST state file

State abbreviation (e.g. MH) and GST/TIN code (27) are separate fields. GST codes
are stored as two-character text, preserving 01 through 09. GST values are unique
when provided. A matching existing state with no GST code can have its missing
code filled by import; existing populated GST codes cannot be overwritten by file.

The original supplied `GST_state_code.xlsx` layout is accepted, including its
blank leading column, State Name, TIN number / First Two Digits, and State Code.
State Master also provides downloadable Excel and CSV copies of the 37 supplied
rows. This is a reference snapshot of the user's file, retaining its historical
entries and names; it is not represented as an updated government registry. No
source rows are automatically inserted into the live database.

Uploaded Excel formulas are not executed by the application. Keep identifiers as
text. The blank Excel template includes an initial text-formatted entry row.
Download fresh templates after a schema change.

## Checks and migration

`npm run test:masters` verifies all master types, GST source headers and records,
text codes, permissions, rollback, conflicts and repeat imports in an isolated DB.
Run `node src/migrate-fsm.js` from server for an existing database; the deployment
migration also adds the nullable GST field and unique index without replacing
states or bank data. New-install SQL exports include these changes.
