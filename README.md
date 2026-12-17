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
