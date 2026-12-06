# Reachr

## What it does

Reachr helps job-seekers research Indian startups and organize thoughtful cold-email outreach.

## Setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and fill in the values you need.
3. Start the development server with `npm run dev`.

## Env vars

See `.env.example` for the Supabase, SMTP, and test-recipient environment variable names. Keep credentials in `.env.local`; never commit secrets.

## Data

The `data/` directory is reserved for local project data. Private files matching `data/*.private.*` are ignored by Git.

## Scripts

- `npm run dev` starts the local development server.
- `npm run lint` runs the Next.js ESLint checks.
- `npm run build` creates a production build.
- `npm run start` serves a production build.

## Limitations

This scaffold does not yet connect to Supabase or send email. No email may be sent to a startup; if test sending is implemented, the only permitted recipient is `TEST_RECIPIENT`.
