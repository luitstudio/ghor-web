# GHOR — Monorepo Build Status

> **2026-12-29: consumer features complete for this phase.** Details are in [apps/web/STATUS.md](apps/web/STATUS.md) and [apps/api/STATUS.md](apps/api/STATUS.md).
>
> **Built (`apps/web`, plus the supporting `apps/api` changes):**
> - Contextual sign-in modal and shorter onboarding.
> - Account settings under `/profile`. The account type is fixed after onboarding; a renter becomes an owner only by confirming it (`POST /auth/become-owner`).
> - Saved properties (`/saved`, up to 200 per person).
> - Search with locality spellings and typed property types, more filters, true totals and shareable URLs.
> - A seven-step listing form with a device-side draft, and My listings with a filter and actions per status.
> - Messages: search, unread and notification sync, safe retry, reconnection, and private handling of homes that are no longer public.
>
> **Release order (nothing is released yet):**
> 1. Back up the production database.
> 2. In `apps/api`: `npx prisma migrate deploy`. Not yet applied outside local databases: `20261223120000_pg_property_type` and `20261229120000_saved_listings`. Both only add to the schema.
> 3. Deploy `apps/api` and check `GET /health`.
> 4. Deploy `apps/web`. An older API has no saved-properties, become-owner or mark-as-read routes and rejects the web's message ids.
>
> **Known limitations:**
> - Real Cloudinary uploads and production SMS are not verified; both need credentials.
> - Not tested on Safari, Firefox or a physical phone. The API e2e suite was not run against these changes.
> - `apps/mobile` is unchanged: no PG, saved properties or account activation.
> - Message search covers the latest message of each conversation, not older ones. Unsent messages and drafts are kept per browser tab.
> - The privacy policy needs correcting before launch (known issue 6 below).
> - The Vercel sample preview (`SAMPLE_PREVIEW`) has no accounts and doesn't apply the newer filters.
> - API lint reports many existing formatting and test-typing errors. Typecheck and build pass.

> **2026-12-23: end of day. Published to https://github.com/luitstudio/ghor-web (public) as a clean snapshot.**
>
> **Shipped (`apps/web`, plus the supporting `apps/api` changes):**
> - A marketplace-first homepage: `/` is the marketplace and `/browse` redirects there. The Astro landing is retired and archived.
> - Figtree typography, with OFL licences in `apps/web/licenses/fonts/`.
> - Consumer navigation: illustrated category tabs (All homes / Rooms / Flats / PG), an animated three-segment search pill, and a phone search sheet.
> - A discovery homepage (rows by area and budget) and a results mode (sticky bar, tokens, grid, map).
> - Discovery cards and large property cards, and a detail gallery with a full-screen viewer.
> - Loading, empty and error states.
> - Public guest browsing, with contextual sign-in.
> - **Paying guest (PG)** as a real property type with optional PG details. Migration `20261223120000_pg_property_type` is additive and has been **applied to the local database only**.
>
> **Local setup:**
> - Postgres in Docker.
> - API: `npm run api`, with its environment kept outside the repo.
> - Web: `npm run dev`, on :3100.
> - Sample data: `npm run dev-sample:seed` in `apps/api`. Local only, 30 fictional listings (6 rooms, 15 flats, 9 PGs); the photos it downloads are git-ignored.
>
> **Not done yet / known limitations:**
> - Contextual auth modal and onboarding redesign.
> - Account settings redesign.
> - Saved properties.
> - Messaging and owner-experience refinement.
> - `apps/mobile` PG support: it shows "Pg" and can't filter or create PGs.
> - Cloudinary and production SMS credentials.
> - Production needs `prisma migrate deploy` for the PG migration before the new API runs there.
>
> Nothing is deployed and CI is not configured on the new repository.
>
> **Kept local only, not published:**
> - Earlier Git history, which contains the retired Astro site's trial fonts and third-party logos.
> - `assets/` design mockups.
> - The admin API audit report.
> - The CI workflow and CODEOWNERS.

> **2026-12-22 — The marketplace is the website:** `apps/web` (Next.js) is GHOR's only public site. `/` renders the property marketplace directly; `/browse` redirects there. The standalone Astro landing (`loopwise-main/`) was retired and archived outside the repo at `../ghor-archive/2026-12-22-astro-landing-retired/`. It is still in Git history, and its reusable copy is in [docs/GHOR-MARKETPLACE-INFO-CONTENT.md](docs/GHOR-MARKETPLACE-INFO-CONTENT.md). Root `npm run dev` starts the marketplace on :3100 and `npm run api` starts the API. Nothing deployed.
>
> *Superseded 2026-12-09 note:* `loopwise-main/` had been the standalone Astro marketing website.

> Top-level pointer. Each workspace keeps its own detailed status file — this one covers only what's true across the whole monorepo (git/workspace state, cross-cutting blockers) plus links to the rest. Update the relevant sub-file when you finish work; update this one when the monorepo-wide facts change.
>
> Last updated: 2026-09-27 — **Phase: security review + full UI/UX redesign ("Blue, Navy & Cream").** (1) **Git baseline committed** — `65d8254 chore: establish GHOR baseline` (303 files, secrets scan clean); the redesign itself is NOT yet committed. (2) **Security review** (manual — the `/security-review` skill needs an `origin` remote, which this repo doesn't have): 5 real findings fixed and verified live — admin role now read from the DB not the JWT claim (demotion is immediate); Google login fails closed without `GOOGLE_CLIENT_ID` (it previously accepted tokens minted for any Google app); listing DTO size limits + Cloudinary-only image URLs; 10 OTPs per number per 24h (SMS-pumping cap); production refuses to boot with placeholder/short JWT secrets. All 16 checks for the earlier 11 bug fixes still pass. (3) **Permission allowlist** — `.claude/settings.json` (3 read-only entries). (4) **Redesign** of every web screen + key mobile pieces — see DESIGN.md "Redesign Amendments" and apps/web/STATUS.md. Web: typechecked, `next build` clean, **browser-tested** (Playwright, 1440/1280/390/375/320) on landing, auth, browse, detail, lightbox, wizard, My Listings, chats, thread, notifications, profile, owner profile, admin queue. Mobile: typechecked + **`expo export --platform android` bundle builds**; **NOT run on a device or emulator**. Two bugs found by browser QA and fixed: nested `<a>` in `Logo` broke hydration (and froze the landing animations); chat unread badge stayed stale after opening a thread.
>
> Previously: 2026-09-26 (latest) — **All 11 bugs from the /code-review pass fixed and verified live** (moderation bypass via edit, report abuse, chats on non-live listings, stale/banned sockets, unbounded socket messages, no resubmit after rejection, push tokens leaking across users on a shared phone, refresh-token + OTP race conditions, web random-logout race, OTP codes logged in production). Details in apps/api/STATUS.md. Honest readiness: backend ~80/100, web ~62/100, mobile ~42/100 (mobile still essentially un-run on a device).
>
> Previously: 2026-09-26 (later) — **Owner insights shipped on web + mobile; browse filters, funnel events, `GET /config` all verified live.** The day's "Supabase is down" episode was actually **this PC's DNS returning unroutable NAT64 IPv6 addresses**, which Prisma's engine (unlike Node) doesn't fall back from — fixed with a Windows IPv4-preference policy; see apps/api/STATUS.md for the diagnosis and how to recognize it next time.
>
> Previously: 2026-09-26 — Browse filters (both clients), real funnel/event tracking + owner-insights API, `GET /config`, removal of the last Supabase-direct client code in apps/mobile, and Prisma connection resilience — all typechecked, **none live-tested**: Supabase's pooler for `ghor-dev` was intermittently stalling Postgres handshakes on both ports (TCP and the project REST API were fine). Owner-insights UI is next.
>
> Previously: 2026-09-25 (map) — **Map view shipped on all three apps using OpenStreetMap** (Nominatim geocoding + Leaflet on web and in a mobile WebView). API verified live; **web verified in a real browser for the first time** (Playwright) — which immediately found a Tailwind config gap (`features/` never scanned) plus three phone-width layout bugs, all fixed. **Root `package.json`/`package-lock.json` had vanished again** (second time; they were already missing at session start) — recreated from `node_modules/.package-lock.json` (name `ghor`, workspaces `apps/*`), lockfile regenerated from the installed tree, all three apps still typecheck. Find out what's deleting them (a sync/cleanup tool on the Desktop folder?) and **make the first git commit** so this can't cost anything again. **Production blocker:** OSM's public tile servers forbid heavy production use (and 403 any request without a Referer — confirmed in testing), so a keyed tile provider (MapTiler/Stadia free tier) must be configured via `NEXT_PUBLIC_MAP_TILE_URL` / `EXPO_PUBLIC_MAP_TILE_URL` before launch.
>
> Previously: 2026-09-25 (latest) — **Owner profile pages, similar listings, and browse sort shipped on all three apps** (API + web verified live; mobile via `tsc`). Fixed a locality-whitespace bug in listing create/update along the way.
>
> Previously: 2026-09-25 (later) — **Reviews & ratings shipped across all three apps** and verified live (API directly + `apps/web` BFF): gated to seekers who've actually sent a message about the listing, live immediately, admin hide/unhide at `/admin/reviews`, denormalized `avgRating`/`reviewCount` shown on cards and detail, owner notified. Mobile verified by `tsc` only.
>
> Previously: 2026-09-25 — **Play Store submission blockers built: `/privacy` + `/terms` (apps/web), account deletion + name edit (apps/api `DELETE`/`PATCH /auth/me`, both clients).** All three apps typecheck; `apps/web`'s `next build` passes. Verified live 2026-09-25 after `ghor-dev` was restored (it had been inactivity-paused by Supabase) — API directly and through `apps/web`'s BFF. Found and fixed a real auth bug in the process: access tokens of deleted/banned users kept working (500s / ban delay) until expiry; `JwtStrategy` now rejects them immediately. Legal pages carry placeholder contact/grievance-officer/entity details in `apps/web/lib/legal.ts` for the founder to confirm.
>
> Previously: 2026-08-19 (yet later the same day) — **push notifications are built and verified live against real Expo infrastructure**, closing root `CLAUDE.md` §7.7's "critical" requirement — the single most-repeated "not done" item across every STATUS.md until now. Backend: `PushService` sends via Expo's push API directly (no credentials required for basic sending), wired into both existing notification triggers (chat messages, listing approve/reject); `POST /push-tokens` lets a client register. Verified with a deliberately fake token — the real Expo endpoint correctly returned `DeviceNotRegistered`, proving the integration is live, not a stub. `apps/mobile` got the client-side registration call, but it's **honestly flagged as untestable here**: Expo Go removed remote push (Android SDK 53+), and `EAS_PROJECT_ID` is still a placeholder — both checked and handled gracefully rather than left to crash. `apps/web` gets no push client at all, by design (root `CLAUDE.md` is explicit web has none — its notifications center is the equivalent). With this, **every backend module and every planned delivery mechanism for the MVP now exists** — what's left is genuinely new work (reviews, map, owner profiles), pure infra/config blockers (hosting, real credentials, institutions data), or clicking through the actual rendered UI, which still hasn't happened beyond `apps/mobile`'s sign-in screen.
>
> Earlier the same day: **Report Listing is built on both clients**, the last "backend exists, no UI calls it" gap: a category-chip + free-text `ReportDialog`, reachable from a small "Report" link on listing detail (non-owner view). Building it against the real endpoint surfaced one more real bug — nothing stopped a listing's own owner from reporting it — fixed server-side (400 now).
>
> Earlier the same day: real device testing started (Android Emulator via Expo Go) and immediately paid for itself — it caught a launch-crashing bug (`expo-notifications` loading remote-push code Expo Go SDK 53+ removed) and a networking gotcha (`localhost` doesn't resolve inside an Android Emulator, needs `10.0.2.2`), neither catchable by `tsc`/curl. The "the web shows the old website" report turned out to be the untouched pre-launch marketing page, correctly rendering (not a bug) — fixed by redirecting signed-in visitors to `/browse`. Shipped: a notifications module (backend + both clients), Edit Listing on both clients, real Profile pages on both clients (web's was a dead link). Found and fixed a second onboarding bug re-verifying `ADMIN_PHONES`: onboarding was silently demoting a freshly-bootstrapped admin back to seeker/owner, meaning the "done" 2026-08-18 admin-bootstrap entry never actually worked through the real app flow until this fix. Also found and fixed, unrelated to the above: this repo's root `package.json`/`package-lock.json` had gone missing from disk entirely — reconstructed, `npm install` re-verified clean; cause unknown. Separately: this repo is now a git repository with zero commits — that changed outside this session's own actions.

## Monorepo state

- Restructured 2026-07-23 from two independent single-commit git repos (`ghor-app`, `ghor-web`) into an npm-workspaces monorepo.
- **Same day, second and bigger change: architecture pivot.** GHOR moved from "Supabase-direct" (client apps talk to Supabase via `supabase-js`, RLS enforces authorization, no custom server) to a **custom NestJS backend** (`apps/api`) that owns auth, business logic, and authorization outright; Postgres is now accessed only through `apps/api` via Prisma. See root `CLAUDE.md`'s "Architecture pivot" note (§3) for the full reasoning and cost. `packages/backend` (the Supabase-RLS-era shared types package) was deleted as part of this — superseded by `apps/api`.
- **This root directory is now a git repository (as of some point around 2026-08-19), but still has zero commits.** Do not assume any of the current working tree is version-controlled or recoverable via git yet — `git log --all` is empty. (It was previously not a repo at all; that changed outside this session's own actions, noted here rather than assumed.)
- `npm install` has been run successfully at the root after adding `apps/api`.
- **Same day, third change: `apps/web` scope expansion.** `apps/web` was landing-page-plus-admin; it's now decided to be a **full third client of `apps/api`**, at feature parity with `apps/mobile` (browse, listing detail, auth, chat, owner tools) — not just marketing/admin. See root `CLAUDE.md` §3's "Scope expansion" note and `LAUNCH.md`'s revised timeline (this pushes the realistic launch to December 2026–January 2027, not September).

## Per-workspace status

| Workspace | Status file | One-line summary |
|---|---|---|
| `apps/mobile` | [apps/mobile/STATUS.md](apps/mobile/STATUS.md) | **Full core loop built, including chat/notifications/edit-listing/profile/report-listing/push-registration**: auth, role-conditional tabs, browse feed, listing detail + edit, create-listing, My Listings, Chats + real-time chat thread, Notifications, real Profile, Report Listing, push registration — all call live `apps/api`. No admin UI, by design. First real device test happened this pass (Android Emulator, Expo Go) — found and fixed a launch crash and an emulator-networking config bug; still not fully clicked-through beyond the auth screens, and push specifically can't be verified end-to-end here (Expo Go + placeholder `EAS_PROJECT_ID`). |
| `apps/web` | [apps/web/STATUS.md](apps/web/STATUS.md) | **Core loop + `/admin` dashboard + notifications + profile + report-listing, all live-verified**: phone OTP auth (via a BFF cookie proxy), browse feed, listing detail + edit, create-listing, My Listings, chat, notifications, profile, report-listing, and listings-queue/reports/users/config/analytics admin pages — verified end-to-end through this app's own routes. Homepage now redirects signed-in visitors to `/browse` instead of showing marketing copy. No push client, by design (root `CLAUDE.md`: web has none). Reviews, map, owner profiles still not built. Not yet opened in an actual browser. |
| `apps/api` | [apps/api/STATUS.md](apps/api/STATUS.md) | **`ghor-dev` is live and migrated** (15 tables). Auth, listings, chat, reports, admin, notifications, **and now push** modules all built and verified end-to-end for real against live requests, a real Socket.io connection, real Expo push infrastructure, and full admin-dashboard/notification/report walkthroughs. Three real bugs found and fixed this pass — two in `AuthService`, one in `ReportsService` — see its STATUS.md. |

## Immediate blockers

0a. **Root `package.json` keeps disappearing** (2026-08-19 and again before 2026-09-25) and the repo has **zero commits**. Commit, and check what's touching the Desktop folder.
0. **`ghor-dev` will keep getting paused by Supabase** after ~7 days idle on the free tier (it happened once already, restored 2026-09-25). If `apps/api` fails to start with `tenant/user ... not found`, restore it from the Supabase dashboard.
1. **Neither client app's UI has been fully clicked through — and this environment has no tool to do that itself.** `apps/mobile` got its first real device run this pass (Android Emulator via Expo Go) and it immediately surfaced two real bugs (see the header note) — proof that this class of testing matters and isn't done yet. `apps/web` has still never been opened in an actual browser at all. No browser-automation or device-simulator tool is available in this environment, so this needs the user (or a future session with different tooling) — see "How to actually test the UI" below. Push registration specifically also needs a real `EAS_PROJECT_ID` and a real dev/production build (not Expo Go) to ever actually confirm end-to-end, on top of just clicking through.
2. **No email delivery on top of `Notification` rows.** Push is now built (see the header note) — email as a second channel on the same rows isn't.
3. **No hosting chosen for `apps/api`.** Recommended default is Railway, not yet set up, not yet a confirmed decision. Doesn't block local dev/testing, but blocks anything beyond that.
4. **`ghor-prod` hasn't been touched at all.** Everything so far (migrations, testing) is against `ghor-dev` only, per root `CLAUDE.md` §14.8's environment-separation rule. `ghor-prod` needs the same migrations applied before it's usable, at some point before launch — not urgent now.
5. **The `institutions` table is empty.** Code-complete (tagging, filtering, type-ahead all work), but there's nothing in it — founder-provided Guwahati list needed, not fabricatable.
6. **Pre-launch: the Privacy Policy is out of date on account deletion** (recorded 2026-12-29). "Keeping and deleting your data" in `apps/web/app/(legal)/privacy/page.tsx` says deletion permanently removes the profile, listings, conversations, messages, reviews and reports. The API actually removes the name, phone, Google ID, push tokens and notifications, archives the listings, and keeps conversations, messages, reviews and reports under "Deleted user" (`AuthService.deleteAccount`). It also points to "Profile → Delete account"; on the web that is now Profile → Privacy. Founder decision, ideally with legal advice: correct the policy or change the behaviour. The policy also needs to mention saved properties, which are stored per account and erased on deletion. Must be settled before launch and before the Play Store data-deletion declaration.

## How to actually test the UI (when you're ready)

1. `cd apps/api && npm run start:dev` — set `ADMIN_PHONES=<your real phone>` in `apps/api/.env` first if you want to log in as an admin and see `/admin`.
2. `cd apps/web && npm run dev` (or `npx next dev -p 3100`), open `http://localhost:3100` in a browser.
3. `cd apps/mobile && npx expo start` — scan the QR with Expo Go, or press `a`/`i` for an emulator if you have Android Studio/Xcode set up. **If using an Android Emulator (not a physical device)**, `apps/mobile/.env.development`'s `EXPO_PUBLIC_API_URL` needs to be `http://10.0.2.2:3000`, not `localhost` — the emulator can't resolve `localhost` to your host machine. A physical device over Expo Go needs your machine's real LAN IP instead. Env var changes need a full Expo restart (`Ctrl+C` then `npm run start`, or `npx expo start -c` if a stale Metro cache seems to be serving an old value), not just an in-app reload.
4. Report back anything broken (layout, a button that doesn't do what it should, a form that doesn't submit) and it'll get fixed.

## Follow-ups from the monorepo restructure, not yet done

- `apps/mobile`: EAS build config needs its root/working directory set to `apps/mobile`.
- `apps/web`: Vercel project needs its Root Directory set to `apps/web` and needs to be told this is an npm-workspaces monorepo, before the next deploy.
- No `.gitignore`-covered secrets have been committed anywhere yet since there's no commit at all — fine for now, but don't let that be the reason a secret slips into the first commit either.

## Roadmap out of the pivot (rough dependency order — updated 2026-07-23 for the web-parity scope)

Each backend module below now has **two** client consumers to wire up, not one — do both before moving to the next module, so neither surface falls permanently behind.

1. ~~Restore `ghor-dev`, run the first Prisma migration against it~~ — **done 2026-08-18.** `ghor-dev` was never actually paused when checked directly (contrary to what an earlier dashboard view suggested); migration `20260818062250_init` applied all 15 tables.
2. ~~Build `apps/api`'s auth module~~ — **done and verified live 2026-08-18**, see `apps/api/STATUS.md`. Phone OTP works end-to-end (dev-console code, real DB rows, real token rotation); Google OAuth is built the same way but untested pending a real `GOOGLE_CLIENT_ID`.
3. ~~Rewrite `apps/mobile`'s auth to call `apps/api`~~ — **done 2026-08-18**, see `apps/mobile/STATUS.md`. Not yet runtime-tested on an actual device/simulator (unlike the backend, which was curl-tested) — that's the one piece of "done" here that's still unverified end-to-end.
4. ~~Build `apps/api`'s listings module~~ — **done and verified live 2026-08-18**, see `apps/api/STATUS.md`. CRUD, cursor-paginated feed, institution-tag filtering, min-photo publish gate, owner-only status transitions (draft→pending, approved↔rented) all confirmed against two real test accounts.
5. ~~Build `apps/mobile`'s browse feed, listing detail, and create-listing screens against the listings module above~~ — **done 2026-08-18**, see `apps/mobile/STATUS.md`. Browse feed (search + filters + infinite scroll), listing detail (role-aware actions, status transitions), create-listing (draft/publish, photo upload, institution tagging), and a new My Listings owner tab are all wired to live `apps/api`. Verified via `tsc --noEmit` only — not yet run on an actual device/simulator, unlike the backend modules which were curl-tested end-to-end.
6. ~~Build `apps/web`'s equivalent auth routes from scratch~~ — **done and verified live 2026-08-18**, see `apps/web/STATUS.md`. Phone OTP auth, onboarding, browse feed (multi-column grid), listing detail, create-listing, and My Listings are all built against a new BFF-proxy session pattern (`app/api/gateway`, httpOnly cookies) and confirmed end-to-end via curl. The browse-feed grid-vs-single-column question is resolved (grid).
7. ~~Build `apps/api`'s chat module, then wire up both clients~~ — **done and verified live 2026-08-18**, see `apps/api/STATUS.md`, `apps/mobile/STATUS.md`, `apps/web/STATUS.md`. REST (get-or-create conversation, cursor-paginated messages, send) + a Socket.io gateway (room-per-conversation, JWT handshake auth) verified via a real `socket.io-client` round trip — twice, once with tokens curled from `apps/api` directly and once with a token obtained through `apps/web`'s actual cookie session via a new `/api/chat/socket-token` route. Both clients' "Chat with Owner" buttons now create/reuse a conversation and open a real thread instead of showing a placeholder.
8. ~~Build `apps/api`'s reports + admin modules, then `apps/web`'s `/admin` dashboard~~ — **done and verified live 2026-08-18**, see `apps/api/STATUS.md`, `apps/web/STATUS.md`. Reports: threshold-based auto-revert-to-pending (replacing the old Postgres trigger) + admin dismiss/confirm. Admin: listings moderation queue with bulk approve/reject, user list + ban (with immediate refresh-token revocation — a bug found and fixed live), app config edit, analytics. Verified through a full walkthrough of `apps/web`'s actual `/admin` routes, not just `apps/api` directly. **Every backend module the MVP scope calls for now exists** — nothing left is "build the next module," only closing already-identified gaps (below).
9. Seed the `institutions` table (founder-provided list — nothing to tag/filter without it, independent of any code above).
10. Pick and configure real hosting for `apps/api` (default recommendation: Railway).
11. ~~Wire push/email delivery on top of `Notification` rows (root `CLAUDE.md` §7.7)~~ — **push done and verified live 2026-08-19**, see `apps/api/STATUS.md`, `apps/mobile/STATUS.md`. `PushService` sends via Expo's real push API (chat messages + listing approve/reject), `POST /push-tokens` registers a device, `apps/mobile` calls it — verified with a fake token that correctly triggered a real `DeviceNotRegistered` response from Expo. Not testable end-to-end here (Expo Go + placeholder `EAS_PROJECT_ID`), but the server side is proven live and the client side fails safe. Email delivery is still not built.
12. ~~Decide and build a real path to a first admin account~~ — **done and verified live 2026-08-19** (the 2026-08-18 entry was premature — see `apps/api/STATUS.md`'s onboarding-bug writeup). `ADMIN_PHONES` env-var bootstrap + `PATCH /admin/users/:id/role` for everyone after the first, now confirmed to survive the real onboarding flow, not just an isolated token check.
13. ~~Build a notifications module + client UI~~ — **done and verified live 2026-08-19**, see `apps/api/STATUS.md`, `apps/mobile/STATUS.md`, `apps/web/STATUS.md`. `GET /notifications`, mark-read/mark-all-read, and the listings module now actually writes `listing_approved`/`listing_rejected` on admin decisions (it never wrote anything before this pass, despite the schema existing since the chat build).
14. ~~Build an edit-listing UI on both clients~~ — **done and verified live 2026-08-19**. Content fields only — `apps/api`'s update endpoint already supported this since the listings module was built, it just had no client UI until now. Photos remain create-only (backend limitation, not a client gap).
15. ~~Build real Profile pages on both clients~~ — **done 2026-08-19**. Identity display, Notifications entry point, Sign Out. `apps/web`'s `/profile` was previously a dead link (nav pointed there, no page existed). Editing name/phone and account deletion still not built on either surface.
16. ~~Report/flag-listing UI on both clients~~ — **done and verified live 2026-08-19**, see `apps/api/STATUS.md`, `apps/mobile/STATUS.md`, `apps/web/STATUS.md`. A category-chip + free-text `ReportDialog` on both clients, calling the reports endpoint that's been ready since the reports module was built. Surfaced and fixed one more real bug: `ReportsService.create()` had no guard against a listing's own owner reporting it (harmless, but wrong) — now a 400. **This was the last "backend's ready and waiting, no client screen calls it" gap** — every backend module and every client screen the MVP scope calls for now exists on both surfaces.
16a. ~~Account deletion, profile name edit, `/privacy` + `/terms`~~ — **built and verified live 2026-09-25.**
17. ~~Reviews~~ — **built and verified live 2026-09-25** on all three apps. ~~Owner profile pages, similar listings, sort~~ — **built 2026-09-25.** ~~Map view~~ — **built 2026-09-25 with OpenStreetMap** (needs a keyed tile provider before launch). ~~Listing insights~~ — **built 2026-09-26** (owner-only, both clients).
18. **Owner ID verification / property verification admin review queues** — the trust fields exist on `Profile`/`Listing`, but no admin-guarded endpoint sets them yet; genuinely new work, not wiring.
19. **Email delivery** as a second channel alongside the push notifications built this pass.

**Now the actual next step**: still opening both client apps in a real browser/device and clicking through them — `apps/mobile`'s first real device run this pass immediately found two bugs no amount of `tsc`/curl testing could have caught, which is exactly why this remains the highest-leverage thing left, not a formality. Every module-level gap that testing *can't* reach without a browser/device is now closed, including push, the last "critical" item root `CLAUDE.md` had called out.

See `LAUNCH.md` for why this roadmap now points to a December 2026–January 2027 launch, not the earlier September estimate.
