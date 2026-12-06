# Reachr

Reachr is a demo cold-outreach workspace for job-seekers researching Indian
startups. It helps organize a confirmed candidate profile, rank startup matches,
review grounded email drafts, and track follow-ups.

## What it does

- Extracts profile facts from a text-based PDF CV, then lets you edit and confirm
  them before saving.
- Imports startup contacts from `.xlsx` and `.csv` sheets and ranks them against
  profile skills, preferences, and location.
- Generates editable email drafts using only confirmed profile facts and facts
  present in the startup row.
- Tracks drafts and outreach statuses, notes, and follow-ups.
- Includes fictional sample data for trying the workflow.

## Architecture

```text
Browser: Profile -> Matches -> Review -> Track
   |          |          |         |
   +----------+----------+---------+--> Next.js App Router + Supabase Auth
                                         |--> deterministic parsing, matching, email generation
                                         |--> Supabase Postgres (RLS: profiles/outreach per user)
                                         `--> SMTP test send -> TEST_RECIPIENT only

scripts/import.ts  -> service role -> shared Supabase startup catalog
scripts/verify.ts  -> MX lookup -> service role startup status updates + report
```

## Setup

1. Install Node.js and dependencies:

   ```bash
   npm install
   ```

2. Create a Supabase project. In **Authentication → Providers**, enable Email.
   Set the Supabase Site URL and allow redirect URLs for your local and
   deployed app (for example, `http://localhost:3000/auth/callback`).
3. In the SQL editor, run [`supabase/schema.sql`](./supabase/schema.sql). This
   enables RLS and creates ownership policies for profiles and outreach.
4. Copy `.env.example` to `.env.local` and add your Supabase project URL, anon
   key, and service-role key. Keep `.env.local` private; it is ignored by Git.
5. Optionally add SMTP settings and set `TEST_RECIPIENT` to an inbox you
   control. Test sending is unavailable until all required SMTP variables and
   `TEST_RECIPIENT` are configured.
6. Import a startup file and check MX records if desired:

   ```bash
   npm run import -- data/sample-outreach.csv
   npm run verify
   ```

7. Start the app:

   ```bash
   npm run dev
   ```

Open `http://localhost:3000` and sign in using the emailed magic link. To try
the workflow without importing manually, select **Load sample data** on the
landing page. It uses fictional candidate details and a reserved `example.com`
contact. If your account already has a profile, Reachr asks before replacing it
with the demo profile.

## Env vars

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase Auth and user-scoped client access |
| `SUPABASE_SERVICE_ROLE_KEY` | Privileged startup import/sample-data operations; never expose or commit it |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Optional SMTP transport for test emails |
| `TEST_RECIPIENT` | The only permitted email destination |
| `OLLAMA_URL` | Optional local Ollama endpoint for profile extraction |
| `OLLAMA_MODEL` | Optional local model name |

Never put credentials in source files or commit `.env.local`. No paid APIs are
required.

## Data

`data/sample-outreach.csv` contains a fictional sample row using `example.com`.
The importer accepts `.xlsx` or `.csv`, prefers a worksheet named `Outreach`,
normalizes values, removes duplicate `(domain, email)` pairs, and upserts in
batches of 50.

`scripts/verify.ts` checks DNS MX records for unchecked startups, limits
concurrency, and writes `data/verify-report.json`. It does **not** make SMTP
`RCPT TO` checks, detect catch-all mailboxes, or verify that an address exists;
statuses for domains with MX records remain `unknown`. Its hit rate is the
percentage of startup rows whose domain has an MX record. Port 25 is often
blocked on home networks and cloud hosts.

The schema enables row-level security on all three tables. Authenticated users
can read the shared startup catalog, but can only read or modify the profile
whose ID matches their Supabase Auth user ID and outreach rows whose
`profile_id` matches that ID. Startup writes are restricted to trusted
service-role scripts and the fixed bundled sample import endpoint.

Existing demo profiles used browser-generated IDs and existing outreach rows
have no owner. The new policies intentionally make those legacy rows
inaccessible to signed-in users; do not bulk-assign them to an account without
verifying who owns each record. Re-import or recreate a profile after signing
in.

## Scripts

- `npm run dev` — start the development server.
- `npm run build` — create a production build.
- `npm run start` — serve a production build.
- `npm run lint` — run ESLint.
- `npx tsc --noEmit` — run the TypeScript check.
- `npm run import -- <path>` — import an `.xlsx` or `.csv` startup sheet.
- `npm run verify` — check startup MX records and save a report.
- `npm run test:profile` — test profile extraction.
- `npm run test:match` — test match scoring.
- `npm run test:email` — test email fact selection and generation.
- `npm run test:tracker` — test tracker calculations and CSV export.

## Deploy to Vercel

1. Push the project to a Git provider and import the repository in Vercel.
2. Set the required Supabase variables in the Vercel project's Environment
   Variables. Add SMTP settings and `TEST_RECIPIENT` only if you need test-send
   functionality.
3. Configure Supabase Email Auth and add the deployed callback URL to the
   allowed redirect URLs.
4. Run `supabase/schema.sql` against the Supabase project before using the app.
5. Deploy and sign in. Review auth email delivery, allowed redirects, data
   retention, and any organization-specific access requirements.

Do not store secrets in `next.config.*`, source code, or repository variables
that are exposed to client builds. Only `NEXT_PUBLIC_*` values are intentionally
available to the browser.

## Founder-email pipeline

1. Import a startup dataset or load the bundled fictional sample.
2. Add a CV, review the extracted profile facts, and confirm the details to
   save.
3. Open **Matches** to score startups and inspect the reasons for each match.
4. Draft an email and check the **Facts used** list. Generated copy is limited
   to confirmed profile facts and the startup's stored company, description,
   and funding details; missing facts are omitted.
5. Edit and save the draft. **Send test to myself** sends to
   `process.env.TEST_RECIPIENT` only; the server ignores any recipient supplied
   by the browser. The subject is prefixed with `[TEST]`.
6. Update status and notes in **Tracker**. **Mark as sent manually** only
   updates the tracker; it does not send an email.

## Limitations

- **No real emails are sent to startups.** The only mail action is an explicit
  test send to `TEST_RECIPIENT`; it is blocked if that address matches the
  startup contact.
- Email-link authentication and per-user profile/outreach RLS are enabled.
  Configure Supabase Auth redirect URLs and email delivery before deployment.
- Legacy rows created before ownership was added are not automatically
  associated with an account and remain hidden by RLS.
- PDF extraction is deterministic by default and may need manual correction.
  Ollama is optional and only runs against a configured local endpoint.
- Startup matches and company/contact details are only as complete and current
  as the imported data.
- MX records indicate mail-server configuration, not that a specific mailbox
  exists. SMTP recipient verification is not implemented.
