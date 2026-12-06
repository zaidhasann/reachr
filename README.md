# Reachr

## What it does

Reachr helps job-seekers research Indian startups and organize thoughtful cold-email outreach.

## Setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and fill in the values you need.
3. Start the development server with `npm run dev`.

## Env vars

See `.env.example` for Supabase, SMTP, test-recipient, and optional local Ollama settings. Keep credentials in `.env.local`; never commit secrets. The service-role key must only be used by server-side code. Ollama is optional and is only called when `OLLAMA_URL` is set.

## Data

Run `supabase/schema.sql` in the Supabase SQL editor to create the demo tables. Row-level security is disabled for this demo; enable it and add policies before production use. Import an `.xlsx` or `.csv` sheet with:

```bash
npx tsx scripts/import.ts data/sample-outreach.csv
```

The importer prefers a worksheet named `Outreach`, upserts rows in batches of 50, and loads credentials from `.env.local`. The sample row is fictional and uses the reserved `example.com` domain. The `data/` directory is reserved for local project data, and private files matching `data/*.private.*` are ignored by Git.

Run MX verification for unchecked startups with `npm run verify`. It checks DNS MX records only; recipient-level SMTP RCPT and catch-all probes are not performed, so addresses with MX records remain `unknown`. The report is saved to `data/verify-report.json`, and its hit rate measures the share of rows with MX records. Port 25 is often blocked on home networks and cloud hosts.

On `/profile`, upload a PDF to extract profile facts. Extraction is deterministic by default; an optional local Ollama model can improve extraction when configured. Review and confirm the facts before saving.

On `/matches`, compare every imported startup with the saved profile. Scores and reasons are written to `outreach`; filters can narrow the ranked list by location, contact type, score, and email status.

On `/startup/[id]`, review company and contact details, see match reasons and score contributions, and mark the startup as skipped. Draft email opens the editable review at `/emails/[outreachId]`; generated copy uses only saved profile and startup facts.

On `/emails/[outreachId]`, edit the generated email and review its “Facts used” list. Test sends are only delivered to `TEST_RECIPIENT`; the server ignores client-provided recipients and blocks a test recipient that matches the startup contact. “Mark as sent manually” only updates the tracker and does not send mail.

On `/tracker`, view outreach status, dates, scores, and notes. Status changes save optimistically; CSV exports include the currently filtered rows, and sent items older than five days are flagged for follow-up.

## Scripts

- `npm run dev` starts the local development server.
- `npm run lint` runs the Next.js ESLint checks.
- `npm run build` creates a production build.
- `npm run start` serves a production build.
- `npm run test:profile` runs profile extraction and PDF upload tests.
- `npm run test:match` runs startup ranking tests.
- `npm run test:email` tests fact-based email generation.
- `npm run test:tracker` tests tracker summaries, follow-up, and CSV export.
- `npm run verify` checks MX records for unchecked startups and saves a report.

## Limitations

Only explicit test sends to `TEST_RECIPIENT` are supported. The API ignores client-provided recipients and rejects a test recipient that matches the startup contact. No email may ever be sent to a startup.
