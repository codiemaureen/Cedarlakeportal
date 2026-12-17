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
