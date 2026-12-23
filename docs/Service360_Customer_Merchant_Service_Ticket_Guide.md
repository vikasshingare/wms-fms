# Service360 service ticket user guide

Customer and Merchant login, master mapping, assignment and service execution

Use this guide to raise a service ticket for an existing customer, assign a Service Man and record service completion. In Service360, Customer and Merchant identify the same organization. Existing customer users keep their current email and password; they do not need a second marketplace account.

## Choose the correct process

| Need | Use this process |
| --- | --- |
| An installation, repair or service request assigned by operations | Service ticket / work order. Merchant raises the request; operations assigns the field engineer. |
| A priced service appointment accepted by an available professional | Services marketplace booking. Merchant chooses a service; an eligible Service Man accepts or operations assigns. |
| View existing customer records | Marketplace Sites, Assets and Requests reuse the existing customer records. |

A marketplace booking and a service ticket are separate records today. They share Customer, Site and optional Asset mappings. Creating a booking does not automatically create or convert a work order. Use the service ticket process below when you need the existing ticket checklist, evidence and closure workflow.

## Overall service ticket flow

Customer master → Customer user → Merchant login → Site and optional installed asset → Service request → Operations assignment → Engineer accepts → Site check in → Work and evidence → Completion → Operations closure

## Open the application

Web: https://srv2091881.hstgr.cloud/service360/

Marketplace: https://srv2091881.hstgr.cloud/service360/#marketplace

Android 1.2.1: https://srv2091881.hstgr.cloud/service360/downloads/Service360-1.2.1.apk

Select Merchant / Customer for the customer login. Select Service Man for the professional login. Use only credentials assigned to you; this guide contains no passwords.

## 1 Prepare the masters and user mapping

An administrator completes these links before a Merchant raises a ticket. Screen access depends on the signed in role and its permissions.

| Record | Map it to | Why it matters |
| --- | --- | --- |
| Customer or Bank | Existing business organization | This is the Merchant organization. Reuse it instead of creating another customer. |
| Customer user | CUSTOMER_USER or CUSTOMER_ADMIN and Customer | Determines the organization whose sites, assets, tickets and bookings the login can access. |
| Site or Branch | Customer plus address and geography | Identifies where the work is performed. Confirm city, PIN and contact details. |
| Installed asset | Correct Customer and Site | Links a service or replacement request to the existing device serial. |
| Product or Model | Device model used by the work order | Used when allocating or installing a matching device. |
| Field engineer user | FIELD_ENGINEER and authorized operational scope | Operations assigns this Service Man to the ticket. |
| Engineer stock | Received transfer and engineer custody | Required before allocating a replacement or installation device. |
| Marketplace service and professional profile | Serviceable PIN codes, skills and approval | Required for marketplace offers; separate from ordinary work order assignment. |

## Administrator checklist

1. Open the existing Customer master and verify the organization details.

2. In Users & permissions, create or edit the customer login. Select the customer role and link the existing Customer organization.

3. Create or verify the customer Site or Branch and its address. Map an installed asset to that same site where applicable.

4. Verify the Field Engineer account. For installation stock, transfer and receive the device into that engineer’s stock before assignment.

5. Ask the customer to sign in with the existing email and password. Confirm the expected organization, sites and assets are visible.

A Customer master alone is not a login. It needs a linked user account. Explicitly pending or suspended marketplace access remains restricted; a Customer mapping does not override that restriction.

## 2 Raise and assign a service ticket

### Merchant creates the request

1. Sign in as Merchant / Customer using the existing customer credentials.

2. Open My requests and choose Raise a service request. The dashboard may also provide a request shortcut.

3. Select the customer site. Choose the installed asset when requesting work on an existing device.

4. Choose the service type: Installation, Service, Replacement, De-installation, Preventive Maintenance or Inspection.

5. Enter a clear summary, fault or work description, priority and scheduled date and time. Select the product or model when applicable.

6. Submit once and record the generated WO reference. Open the request to review its status and later assignment.

Example only: a Merchant reports “POS terminal not connecting” for its own branch and installed serial. This describes how to use the form; no sample ticket or production data is created by this guide.

### Operations assigns the Service Man

1. Open Work orders or Dispatch & assignment and find the generated WO reference.

2. Review Customer, Site, Asset, service type, priority, appointment and SLA due time.

3. Choose Assign engineer and select the appropriate Field Engineer.

4. For installation or replacement, allocate a matching device already issued to that engineer when required. A device reserved for another active order cannot be reused.

5. Save the assignment. Verify the ticket is ASSIGNED and visible in that engineer’s assigned tasks.

### Bank imported tickets

Where the existing bank file import is used, verify the Bank or Customer, Branch or Site and registered TID/device mappings before assignment. For bank Installation or Replacement, the assigned FSE must confirm the allocated device serial before starting installation. Do not create an extra marketplace booking for the same imported ticket.

## 3 Perform the service and close the ticket

1. Sign in to the Service360 Android app as the assigned Service Man or Field Engineer. Open assigned tasks and select the WO reference.

2. Accept the assigned job, then update travel status when leaving for the site.

3. At the site, use Check in. Allow location permission and supply a valid GPS position.

4. For a bank installation or replacement ticket, scan or confirm the allocated device from your own issued stock before starting work.

5. Start the service. Complete every required checklist item and capture the evidence types required by the configured checklist.

6. Enter the resolution. For installation or replacement, scan the correct new device serial; for replacement or de-installation, identify the existing installed device as required.

7. Record the customer confirmation name and acceptance. Submit completion only after all required evidence, checklist, serial and confirmation checks pass.

8. For a standard work order, operations reviews the completed job and uses Approve & close. A successfully completed bank-linked ticket closes automatically under the existing bank workflow.

## Statuses you will see

| Stage | Meaning |
| --- | --- |
| CREATED → ASSIGNED | Request saved, then an engineer assigned. |
| ACCEPTED → EN_ROUTE → CHECKED_IN | Engineer accepts, travels and records site arrival. |
| IN_PROGRESS → COMPLETED → CLOSED | Work performed, required proof submitted and operations closure completed. |
| PENDING | Engineer records a reason for a hold. Resume returns the ticket to ACCEPTED. |
| REOPENED or CANCELLED | Operations action subject to allowed states; reopening requires a reason. |

Merchant follow up: open My requests or Marketplace → Requests to review the existing ticket. Check the assigned engineer, status, resolution and available proof. Requests in the marketplace are a view of existing work orders, not newly duplicated tickets.

## 4 Use marketplace bookings when required

1. Operations creates an active service with price, tax, duration and supported PIN codes. Operations also approves the Service Man profile, skills and PIN coverage.

2. The Service Man goes online. The professional must be approved, available, cover the requested service and PIN, and have no other active marketplace booking.

3. Merchant opens Services marketplace. Verify the mapped Customer name, then select a service and optionally an existing Site and Asset.

4. Enter appointment and PIN. A selected site supplies its saved address and city; a saved site PIN must match. An asset must belong to the same customer and selected site.

5. Choose Get server quote, review the total and choose Confirm booking. Record the booking reference separately from any WO reference.

6. An eligible Service Man accepts an offer, or operations uses manual assignment with an eligibility check. Open the assigned booking and update EN_ROUTE → ARRIVED → IN_PROGRESS with action notes.

7. For additional work, the Service Man proposes a description and amount. A Merchant user in the owning organization approves or rejects the proposal. Approved amounts update the booking total.

Current limit: SMS/OTP and online payment providers are not configured. Marketplace OTP completion and verified closure are unavailable. Do not mark the job closed, payment collected or payout settled based on a booking total. Use the existing service ticket path for the established checklist and closure process; do not duplicate the same job in both paths without operations control.

## Troubleshooting

| Problem | Action |
| --- | --- |
| Customer mapping required | Administrator links the customer user to the existing Customer master. Do not register another account. |
| Site or asset missing | Verify the customer link, site activity and installed asset mapping. Access to other organizations is intentionally denied. |
| No marketplace offers | Check active service, matching PIN and skills, approved profile, online availability and active job capacity. Operations can rebroadcast eligible unassigned work. |
| Completion rejected | Review required checklist, uploaded evidence, customer acceptance and device serial/custody. Refresh after a version conflict. |
| Marketplace closure unavailable | SMS provider configuration and verified completion integration are required. There is no OTP bypass in the current release. |

Scope: this guide reflects Service360 1.2.1 and the inspected service ticket and marketplace implementation. Physical Android end to end testing remains pending. Menu visibility varies by role; no credentials or live customer data are included.
