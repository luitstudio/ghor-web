# GHOR

GHOR is a rental discovery marketplace for Assam, starting with Guwahati. It lists rooms, flats and paying-guest (PG) homes. Renters contact owners directly, with no brokers. *Ghor* means "home".

## Repository

An npm-workspaces monorepo:

| Path | What it is |
|---|---|
| `apps/web` | Next.js 15 marketplace, the public website. `/` is the marketplace. |
| `apps/api` | NestJS and Prisma API. It is the only code that talks to Postgres. |
| `apps/admin` | The admin console. |
| `apps/mobile` | The Expo app. It does not support PG yet. |
| `docs/` | Product documentation. |

Project context is in [`CLAUDE.md`](CLAUDE.md) and the current build state is in [`STATUS.md`](STATUS.md). Each app also keeps its own `CLAUDE.md` and `STATUS.md`.

## Local development

Requires Node.js (LTS), npm and Docker.

1. `npm ci`
2. Start a local Postgres 16. Copy `apps/api/.env.example` to an env file **outside the repository** and fill in local values. Never commit real values.
3. Set up the database, in `apps/api`:
   - `npx prisma migrate deploy`
   - `npx prisma generate`
4. Optional, in `apps/api`: `npm run dev-sample:seed`. This seeds fictional, clearly labelled sample listings with credited stock photos. It refuses to run against anything except a local development database. Remove them with `npm run dev-sample:remove`.
5. Start the API from the repository root with your env file loaded: `npm run api` (port 3000).
6. Start the web app from the repository root: `npm run dev` (http://localhost:3100). It reads `apps/web/.env.local`, based on `apps/web/.env.local.example`.

Anyone can browse the marketplace. Contacting an owner, listing a property and account pages require phone OTP sign-in. For local sign-in without SMS, the API supports a development-only fixed OTP for allow-listed numbers, configured through environment variables outside the repository. It refuses to start in production or staging, and never applies to admin sign-in.

## Features

- Browse rooms, flats and PGs by locality, type, budget and other filters, as a list or a map. No account needed.
- Phone sign-in over the page you're on, then short onboarding as a renter or an owner.
- Save properties to an account.
- List a property in seven steps, then manage it under My listings. Every listing is reviewed before it goes public.
- Message owners in real time about a specific property.
- Account settings: personal info, security, privacy and preferences.

## Status

This is pre-launch work. There is no production release and no CI. The repository is linked to a Vercel project that builds a read-only design preview with fictional sample data (`SAMPLE_PREVIEW`). Known limitations are in [`STATUS.md`](STATUS.md).

## Releasing

The order matters: the web app depends on API routes that older versions don't have.

1. Configure Cloudinary and production SMS credentials.
2. Back up the production database.
3. In `apps/api`, run `npx prisma migrate deploy`. The latest migrations, `20261223120000_pg_property_type` and `20261229120000_saved_listings`, only add to the schema.
4. Deploy `apps/api` and check `GET /health`.
5. Deploy `apps/web`.

## Licences

- Fonts: OFL. See `apps/web/licenses/fonts/`.
- Illustrative photos: Unsplash licence. See `apps/web/public/landing/photos/README.md` and `apps/api/prisma/dev-sample/photos.json`.
