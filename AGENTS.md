# Workspace instructions

Read root `CLAUDE.md` first ("Current direction" at the top). It is the source of truth.

- **The Next.js marketplace (`apps/web`) is GHOR's public website.** The homepage `/` is the property marketplace. `/browse` permanently redirects to `/` with its query string kept.
- **The standalone Astro landing site (`loopwise-main/`) was retired on 2026-12-22.** It is no longer in the workspace. A local archive is at `../ghor-archive/2026-12-22-astro-landing-retired/` (outside the repository), and the committed source is still in Git history. Reusable copy is in `docs/GHOR-MARKETPLACE-INFO-CONTENT.md`. Don't recreate a separate marketing site.
- **Local development:**
  - Marketplace: `npm run dev` at the root, on port 3100. The web app also needs `API_URL` / `NEXT_PUBLIC_API_URL` pointing at the API.
  - API: `npm run api`, on port 3000, with the local env file loaded.
  - Postgres runs in Docker.
- **Out of scope until approved:** CI/CD, deployment, domain/DNS changes and mobile development. Don't push or deploy without explicit approval.
