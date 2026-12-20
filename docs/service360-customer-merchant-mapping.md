# Customer = Merchant: Service360 mapping

The existing Customer master and customer login are the Merchant identity. Do not create a second account for an existing customer.

## Login and configuration

1. In **Users & permissions**, use role **CUSTOMER_USER** or **CUSTOMER_ADMIN** and select the existing customer organization. Legacy customer-role logins are supported too.
2. Sign in to Service360 web or Android using the **same email and password**, choosing **Merchant / Customer**. A valid existing customer login automatically receives Merchant access; no marketplace enrollment or duplicate registration is required.
3. If a customer has no user login, an administrator creates a customer-role user and maps it to that existing Customer master. A Customer business record alone has no password.
4. New public registrations still require approval. Explicit pending/suspended marketplace profiles are never automatically approved. Users without a valid customer mapping cannot book or access Merchant resources.

## Process mapping

Customer master → Customer user/login → Merchant access → existing site/branch → optional existing device/asset → service quote → booking → eligible Service Man → acceptance/execution → customer-organization approval of additional work.

- Merchant **Sites**, **Assets** and **Requests** reuse existing Service360 records and provide search and pagination. Existing service requests remain in their original workflow; they are not copied into duplicate marketplace jobs.
- The booking stores the authenticated customer ID, selected site ID and optional asset ID. The submitted customer ID is ignored. A selected site must belong to the customer and be active; the device must belong to that customer and the selected site. A saved site PIN must match.
- Site address/city come from the existing site master. The Service Man sees mapped customer/site/device details only after assignment; offers contain approximate area information.
- Customer users in the same organization share its bookings and can approve its additional-work requests. Other organizations are denied.
- A booking retains its saved customer association if the creator is later moved to another customer. Old bookings without a verifiable saved organization retain creator-only access; no historical organization is guessed or bulk-backfilled.
- Optional marketplace rows hold onboarding restrictions or access overrides. They are not a second user/login system. Customer name/contact metadata comes from the existing customer master.

## Deployment and checks

- Fresh schema: database/marketplace.sql. Existing installations: database/marketplace-customer-mapping.sql. The upgrade is additive and does not change users, passwords, customer masters, stock or historical carton records.
- The Node marketplace migration executes both SQL files on one connection, including the MySQL prepared upgrade statements.
- Real isolated HTTP/MySQL checks: 47 passed, including same-organization sharing, foreign-resource rejection, customer/site/device links, approval gating, creator reassignment, and existing-customer login without profile duplication.
- Domain checks: 8 passed. Existing mobile checks: 110 passed. WMS HTTP/MySQL regression checks: 51 passed; production counts remained unchanged.
- SMS/OTP, payments and previously documented incomplete BRD features remain unchanged. No physical Android device test is claimed.

[Service360 web](https://srv2091881.hstgr.cloud/service360/#marketplace) · [Android 1.2.1](https://srv2091881.hstgr.cloud/service360/downloads/Service360-1.2.1.apk)

Live release 1.2.1: verified the existing customer credential through the actual production login API, automatic Merchant access, and matching customer organization. No duplicate user or password reset. Public HTTPS APK download SHA-256 matches the signed build. Emulator installation and login rendering observed; Android System UI showed a not-responding dialog, so authenticated native workflow remains unverified. Physical device testing remains pending. See service360-customer-mapping-release.json and the emulator screenshot for evidence.
