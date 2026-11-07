# Bank field-service masters and ticket flow

Banks use the existing customer organization and data boundaries. Branch/address
records are service sites, so their assets, requests and work orders remain linked
to the same customer and location used by the current platform.

Open **Bank & service masters** in the admin navigation.

## Configure masters

1. **Banks**: create a bank customer with code, name and contact, or link an existing
   customer. Existing records and customer IDs are preserved when linked.
2. **States / cities**: create states, then cities within the selected state.
3. **Service masters**: maintain regions (state/city), RE locations, service-call
   status labels, remarks, machine types, data service providers, models, clients,
   repair centres, vendors, accessories and paper rolls. Models link to machine
   types and optionally an inventory product; clients link to their bank. RE
   locations can reference an existing regional stock hub/receiving location.
   Repair centres receive a physical REPAIR inventory location.
4. **Branches / addresses**: select the bank, state and city; enter branch code,
   name, address, PIN and optional region/client/contact/GPS information. Branch
   codes are unique within a bank. City/state and client/bank mismatches are rejected.
5. **FSE**: administrators can create an engineer account with a state/city/region
   profile and a dedicated field-stock location. Existing engineers can be mapped
   to their region without changing their account role. Other user details and
   role permissions remain in Users & permissions.
6. **PIN / TID mapping**: link a TID to a bank branch and its PIN. Optionally map its
   device serial, machine type, model and data provider. Register a branch PIN
   before creating a TID. A device already assigned to another bank is rejected.

Masters support editing and, where applicable, active/inactive status. Existing
foreign references are kept for history; referenced cities/regions/models cannot
be moved to incompatible parents. Status labels use the existing workflow codes,
including REOPENED; changing a label does not create a new state transition.

## Daily bank/client file to tickets

Use **Bank file import**. Download the template, select the bank and upload CSV or
Excel (.xlsx), up to 5 MB / 1,000 rows. Bank staff or the BB/operations team can
prepare daily files; authorized operations users import them in the portal.

Columns:

`bank_ticket_no,tid,branch_code,service_type,summary,priority,scheduled_at,product_code,remark_code,description`

Required: bank_ticket_no, service_type, summary, and either a registered TID or
branch_code. Keep TIDs and branch codes as text to preserve leading zeros. If both
TID and branch are supplied they must identify the same site in the selected bank.
Optional priority defaults to Medium. A schedule can use an ISO date/time; product
code refers to inventory SKU and remark code refers to the Remark master.

Select **Validate file**, review the preview, then **Import new tickets**. Preview
does not create records. Invalid rows roll back the import. A bank ticket number is
unique within its bank: identical repeat files return existing tickets, even after
installation, while changed data for the same reference is rejected for review.
Import batches record filename, operator, date and created/existing counts.

The authenticated import API can accept the same CSV/row payload from an approved
integration account. External bank credentials, SFTP endpoints and polling schedules
are not configured by this feature; the portal upload is the implemented file intake.

## Dispatch, assignment and field execution

1. HO receives and puts away devices with the existing WMS process.
2. Dispatch products to the regional office or FSE. Confirm receipt so the device
   is in the FSE's issued stock; available central stock cannot be allocated as if
   it were already in engineer custody.
3. In **Bank tickets**, choose Assign FSE and select the issued device serial for
   an installation/replacement. The registered TID/device and customer restrictions
   are validated centrally, including assignments from existing Work orders pages.
4. The assigned FSE sees bank reference, TID, branch and state/city in the mobile
   work-order screen. They accept, scan and **Confirm device**, check in and start.
   Confirmation requires connectivity and the allocated serial in their own stock.
5. Complete the existing checklist, evidence photos and customer acceptance. On
   successful submission the bank call closes, inventory is installed at that bank's
   branch, and the TID's current device mapping is updated. Other service calls keep
   their existing completion/review behavior.
6. Existing returns, repair, refurbishment and scrap workflows continue to manage
   reverse logistics. Repair-centre masters provide eligible repair destinations.

Bank customer users see only their organization's sites, assets and calls. FSEs
see only their assigned calls/stock. Coordinators and regional users are restricted
to their permitted regions/locations. Administrative master changes and device
confirmation are audited. User accounts retain the existing 13 role policies.

## API and setup

- `GET /api/v1/fsm` - permitted master and import-history data
- `POST /api/v1/fsm/{banks,states,cities,branches,references,terminals}` - create
- `POST /api/v1/fsm/{resource}/:id` - edit the corresponding master
- `POST /api/v1/fsm/fse` and `/fsm/fse/:id/profile` - FSE account/profile
- `POST /api/v1/fsm/tickets/preview` and `/tickets/import` - bank file conversion
- `POST /api/v1/fsm/tickets/:id/assign` - FSE/device assignment
- `POST /api/v1/work-orders/:id/action` with confirm_device - FSE custody confirmation

Existing databases: run `node src/migrate-fsm.js` from `server` before starting the
updated API. This is additive; it does not import the demo SQL or replace live data.
New installations and database exports include the FSM schema through setup.js.

Validation: `npm run test:fsm` runs an isolated integration database covering all
catalogs, bank/geography relationships, scoped access, CSV import, duplicate/conflict
handling, FSE confirmation, evidence, installation and closure. Run existing core,
authentication and inbound checks as regressions. Mobile changes require typecheck
and lint; install a newly built APK to receive mobile-source changes on Android.
