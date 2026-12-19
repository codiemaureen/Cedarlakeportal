# Cedar Lake Forms — mobile PO/VPO MVP

Mobile-first, installable Next.js employee app for Cedar Lake Carpentry.

## Included
- Employee email/password login (Supabase)
- Mobile PO/VPO entry with manually entered project names and multiple line items
- Review before submit, multiple submissions per day
- Generated multi-page PDF, private Supabase Storage, email attachment via Resend
- Individual history; admin can review all submissions
- Installable PWA manifest/icon (HTTPS required; browser installation availability varies)

## Getting started
1. `npm install` (Node.js 22+). **Generate and commit package-lock.json** before production deployment.
2. Copy `.env.example` to `.env.local` and fill Supabase URL, publishable key, server-only service role key, Resend API key, verified sender address, and recipient address.
3. In **your Cedar Lake Forms project** (not any other Supabase project), apply `supabase/phase1.sql` if needed, then `supabase/phase2.sql` in SQL Editor.
4. Confirm employee Authentication accounts have matching active `profiles` rows.
5. Verify your sending domain with Resend; sender must be allowed. Set the same environment variables in Vercel, redeploy.
6. Run `npm run dev`, `npm run typecheck`, `npm run lint`, `npm run build`.
7. Test PO and VPO submissions on a phone, verify PDF attachment delivery, check history and admin access.

**Installation:** after HTTPS deployment, on iPhone use Safari > Share > Add to Home Screen; on Android use Chrome > menu > Install app / Add to Home screen. This adds an app icon, not a native App Store listing. Internet connection required for submission.

**Important:** PDFs use a simple branded layout, *not yet an exact copy* of the detailed legacy Acrobat templates. Those templates will need field mapping and continued Adobe testing before replacing the generated PDF.

**Security:** Keep `SUPABASE_SERVICE_ROLE_KEY` and `RESEND_API_KEY` server-only. NEVER prefix with NEXT_PUBLIC_. RLS protects read access. Server routes verify current identity and active profile before privileged writes and protected downloads. Do not enable public signup.

**Known MVP limitations:** No offline queue, no draft autosave, no automatic email retries, no idempotency key across repeated clicks or network retries, and no dedicated admin settings screen. Email failures are saved as failed records for manual follow-up. Do not rely on the app operationally until end-to-end tests pass.


## Builder PO import (development feature)

- From the crew dashboard, open **Import Builder PO**.
- Upload a text-based Robertson Brothers / Newstar (Crystal Reports) PO PDF.
- Import reads the original builder PO number, date, subdivision/project, lot, address, superintendent/contact, model/elevation, terms, purchaser, and all line numbers, descriptions, quantities, unit prices, and amounts.
- Crew reviews the fields, checks off completed builder-scope items, and enters **Additional Work** separately.
- The generated Cedar Lake PDF shows completed checkboxes and original builder line numbers. It prints **builder authorized total separately from additional work**.
- The original builder PDF is saved in a **private** Supabase Storage bucket and linked to the submitted record.
- All parsed values require human review. Currently this parser supports text-based Robertson Brothers / Newstar PO layout only; scanned PDFs, other builder formats, and image-only PDFs are not supported without OCR or additional adapters.

**Database:** Run `supabase/phase3_builder_po.sql` in the Cedar Lake Forms Supabase project before deploying this branch (it adds columns without deleting existing records).

**Configuration:** Existing server-only `SUPABASE_SERVICE_ROLE_KEY` and Resend variables are required. Keep secrets in Netlify environment variables, never in GitHub.

**Testing before giving this to the crew:**
1. Build in CI / Netlify (the importer introduces pinned `unpdf@1.9.1`).
2. Use the reference Robertson builder PDF and verify it parses 21 lines and its builder total is $5,970.25.
3. Check an imported line, add missing work, and verify the PDF shows checkmarks and the separate additional-work section.
4. Verify submitted original and completed PDFs can be downloaded by the submitting employee and administrator, not other employees.
5. Verify Resend delivery and confirm failure handling.

Known limitations: imported PDFs without searchable text require manual entry; no bulk imports, no offline checklists, no automatic scan OCR, no automatic VPO creation for extras, no staged-import cleanup or email retry worker. Do not upload contracts from other builders expecting accurate extraction until an adapter has been tested.


## Job-focused workflow (admin and crew)

Admin-only:
1. Navigate to `/admin`, open **Import builder PO** to review and publish the builder document as a reusable job.
2. Assign employees to the job from `/admin`. Employee accounts cannot upload or publish builder POs.
3. Optionally connect Google Calendar via the read-only iCal feed below, then link each calendar event to its job from `/schedule`.

Crew:
1. Open **My Assigned Jobs** at `/jobs`.
2. Check or uncheck the builder's original scope items; changes persist across sessions.
3. Record **Work missing from the builder PO**, without changing builder-approved pricing.
4. Use **New VPO for this lot** to pre-fill the subdivision, lot, project address, superintendent and missing-work descriptions.
5. Use **Submit checklist** at end of day to save a printable completed-PO PDF and email the office.

### Google Calendar (read-only, no ChatGPT connector needed)

To use your **existing** private work calendar, from Google Calendar on desktop:

1. Open **Settings and sharing** for the work calendar → **Integrate calendar**.
2. Copy **Secret address in iCal format** (NOT public iCal link).
3. In Netlify project environment variables, add `GOOGLE_CALENDAR_ICS_URL` (secret, server/function scope).
4. Redeploy and open `/schedule` as an admin; link schedule events to imported jobs. Assigned crew can see their linked events.

**Never paste the secret iCal URL into source code, GitHub, or public chat.** Anyone holding it can read events. This feed is read-only and currently caches for five minutes. Only linked assigned-job events are shown to employees. This is a first pass: recurring meeting expansion and automatic matching by lot are not implemented. If you can't access a secret iCal link, a Google Calendar API integration with OAuth/service-account delegation is the future alternative.

### Database setup

The additive `supabase/phase4_jobs_calendar.sql` defines jobs, builder PO line items, assignments, checkmarks, and additional work; it also links VPO submissions back to the job. Already applied to the connected Cedar Lake Forms Supabase project.

**Before rollout:** run a successful build on Netlify; import the Robertson sample and confirm every line, validate user-role restrictions, assign a test employee and check cross-account visibility, verify source PDF and completed PDF download, test VPO prefill and Resend delivery. The feature is a DRAFT until those checks pass.

Known limitations: no offline checklist cache, automatic VPO approval or pricing, automated duplicate-prevention for repeat submissions, daily retry queue, or recurrence expansion in Google Calendar. Password recovery remains a separate feature.

### Builder-specific imports
Choose the builder **before** uploading a PO. The selection determines the import adapter and the saved builder name. Robertson Brothers is currently supported (including documents issued by Clawson Schalm, LLC). Pulte Homes, Toll Brothers, and custom builders can be selected for identification, but their import control remains disabled until their PO layouts have been mapped using samples. The legal issuer in the PDF is not used as the builder name.


## Administrator: download a Cedar Lake PO from an imported builder PO

1. Open **Office · Job Management** (`/admin`).
2. Under **Cedar Lake PO Template**, upload the supplied blank `CLC Purchase Order(2).pdf` once. The server checks that it contains the expected fillable fields and stores it in the **private** `forms` bucket at `templates/clc-purchase-order.pdf`. Do not commit client documents or proprietary PDFs to GitHub.
3. Each published builder job now offers **Download CLC PO**. The download is accessible to active administrators only and fills the uploaded CLC template with the builder PO number, subdivision, lot, two-line address, model/elevation, order date, superintendent, purchasing agent, terms, original builder line number, scope, qty, unit, price, amount and authorized total.
4. The office download leaves checkmarks and completion date blank: it represents the original work order, not a submitted completion report. Interactive form-edit buttons are removed and fields are flattened for a clean printable version.
5. If the original PO has more than **27 line items**, the endpoint fails visibly rather than silently omitting contract scope. An extended multi-page template is a follow-up.

The template PDF is not embedded in the repo; the administrator must upload it to Supabase Storage via the new interface. Uploaded template remains private and is reused on each download.

### Future contracted rates

`supabase/phase7_contract_rate_cards.sql` creates private, admin-visible contract records and price line items by builder and subdivision. This is **data structure only**; no contract upload/extraction, price comparison, source-to-contract scope mapping, VPO auto-pricing or approval rules have been implemented yet. A future workflow should verify contract versions and effective dates, match imported builder PO scope codes and units to the active contract, flag missing rates and variances with tolerances, and prefill VPO unit costs from confirmed contract rates. Never silently override builder-authorized totals.
