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
   +----------+----------+---------+--> Next.js App Router
                                         |--> deterministic parsing, matching, email generation
                                         |--> Supabase Postgres (server routes use service role)
                                         `--> SMTP test send -> TEST_RECIPIENT only

scripts/import.ts  -> Supabase startups
scripts/verify.ts  -> MX lookup -> Supabase status updates + data/verify-report.json
```

## Setup

1. Install Node.js and dependencies:

   ```bash
   npm install
   ```

2. Create a Supabase project. In its SQL editor, run
   [`supabase/schema.sql`](./supabase/schema.sql).
3. Copy `.env.example` to `.env.local` and add your Supabase URL, anon key, and
   service-role key. Keep `.env.local` private; it is ignored by Git.
4. Optionally add SMTP settings and set `TEST_RECIPIENT` to an inbox you
   control. Test sending is unavailable until all required SMTP variables and
   `TEST_RECIPIENT` are configured.
5. Import a startup file and check MX records if desired:

   ```bash
   npm run import -- data/sample-outreach.csv
   npm run verify
   ```

6. Start the app:

   ```bash
   npm run dev
   ```

Open `http://localhost:3000`. To try the workflow without importing manually,
select **Load sample data** on the landing page. It uses fictional candidate
details and a reserved `example.com` contact. If a profile already exists in
your browser workspace, Reachr asks before replacing it with the demo profile.

## Env vars

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser Supabase client key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side Supabase access; never expose or commit it |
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

The Supabase schema has row-level security disabled for this demo. Do not use
this configuration with real candidate data or expose the project publicly;
add authentication and appropriate RLS policies before production use.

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
3. Run `supabase/schema.sql` against the Supabase project before using the app.
4. Deploy and open the generated URL. For production use, first add
   authentication, enable RLS with suitable policies, and review all server
   routes and data-retention requirements.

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
- The app is a demo without authentication, and RLS is disabled. It is not
  suitable for public or multi-user production use as configured.
- PDF extraction is deterministic by default and may need manual correction.
  Ollama is optional and only runs against a configured local endpoint.
- Startup matches and company/contact details are only as complete and current
  as the imported data.
- MX records indicate mail-server configuration, not that a specific mailbox
  exists. SMTP recipient verification is not implemented.
