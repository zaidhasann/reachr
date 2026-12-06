# Reachr

## What it does

Reachr helps job-seekers research Indian startups and organize thoughtful cold-email outreach.

## Setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and fill in the values you need.
3. Start the development server with `npm run dev`.

## Env vars

See `.env.example` for the Supabase, SMTP, and test-recipient environment variable names. Keep credentials in `.env.local`; never commit secrets. The service-role key must only be used by server-side code.

## Data

Run `supabase/schema.sql` in the Supabase SQL editor to create the demo tables. Row-level security is disabled for this demo; enable it and add policies before production use. Import an `.xlsx` or `.csv` sheet with:

```bash
npx tsx scripts/import.ts data/sample-outreach.csv
```

The importer prefers a worksheet named `Outreach`, upserts rows in batches of 50, and loads credentials from `.env.local`. The sample row is fictional and uses the reserved `example.com` domain. The `data/` directory is reserved for local project data, and private files matching `data/*.private.*` are ignored by Git.

## Scripts

- `npm run dev` starts the local development server.
- `npm run lint` runs the Next.js ESLint checks.
- `npm run build` creates a production build.
- `npm run start` serves a production build.

## Limitations

Email sending is not implemented. No email may be sent to a startup; if test sending is implemented, the only permitted recipient is `TEST_RECIPIENT`.
