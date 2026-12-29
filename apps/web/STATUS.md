# GHOR Web — Build Status

> **2026-12-29: Messages.** Conversation list, thread and composer refined on the existing Socket.io and HTTP setup.
> - `/chats` and `/chat/[id]` now live in `app/(product)/(messages)/`; the URLs are the same. Its `layout.tsx` keeps the list and one live connection in place while threads open beside them.
> - `features/chat/useOutbox.ts`: each message gets its id in the browser and every retry reuses it, so the API stores it once. Unconfirmed messages and drafts stay in `sessionStorage` per person and thread, and are never re-sent automatically.
> - A new message is followed only when it's yours or you're at the end. Otherwise a "1 new message" button appears and the text stays put.
> - Opening a thread, or receiving a message while it's visible, marks it and its notifications read, then refreshes every count.
> - Suggested questions are for renters only, fill the box without sending, and are hidden when the home isn't available.
> - Conversation search runs on the loaded list: names, property, locality and the latest message, not older ones.
> - **Deploy `apps/api` first**: an older API rejects the message `id` and has no `/read` route.

> **2026-12-29: My listings.** Rows with separators instead of cards, a filter per status, and the actions each status allows.
> - `features/listings/ownerStatus.ts` names the statuses for owners: Published, In review, Needs changes, Draft, Rented. The filter is in the URL (`?status=in-review`). `StatusBadge` now says "Published" too (was "Live").
> - Actions: submit, continue draft, edit and resubmit, mark as rented (with Undo), relist, view, delete. All use the existing endpoints; the API decides what is allowed.
> - Relisting publishes at once, without another review. Editing a published or rented listing sends it back to review.
> - The reviewer's message to the owner shows on the row, the listing page and the edit page. A listing GHOR has paused shows as "Temporarily hidden".
> - A listing kept only on this device appears as "Unfinished". A saved draft with newer changes here continues in the wizard, not on the edit page.
> - Views and enquiries come from `GET /listings/:id/insights`, one request per row. Consider a batch endpoint if owners have many listings.
> - Needs the matching `apps/api` for the message and "Temporarily hidden"; an older API just omits them.

> **2026-12-29: Listing creation.** `/listing/new` has seven steps: type, location, details, rent and deposit, amenities, photos, preview.
> - `features/listings/create/draft.ts` holds the steps, validation, request body and the copy kept on the device. That copy is per account (`ghor.newListingDraft.v2.<ownerId>`); the old shared v1 copy is adopted once, then removed.
> - The step is in the URL (`?step=`), so browser Back goes back a step. A step can't be opened before the ones it depends on are valid.
> - Nothing is preselected. A PG asks for rent per person; switching between PG and room or flat clears the rent and deposit. A PG that states its bathroom isn't asked about "Attached bath" again.
> - Creating isn't idempotent on the API. The wizard remembers the draft it created and updates it, and after an unanswered request it looks for that draft before creating another.
> - `ListingPreview.tsx` mirrors `listing/[id]/page.tsx`; change both together. `ListingOutcome.tsx` shows the status the API returned, never an assumed one.
> - Shared with the edit page: `ListingFormFields.tsx` and `PhotoUploader.tsx`. A page with a fixed action bar sets `data-bottom-bar`, so toasts sit above it.
> - **Not verified:** a real Cloudinary upload (no local credentials). Submission was tested with the upload stubbed in the browser.
> - **Deploy `apps/api` first**: an older API ignores or rejects clearing the description, deposit or date.

> **2026-12-29: Search and discovery.** Better matching, more filters, true totals, and results that live in the URL.
> - `browseState.ts` is the only code that reads or writes the marketplace query string. `BrowseScreen` keeps no filter state of its own; every search or filter change is one history entry. New parameters: `available`, `near`, `sharing`, `meals`, `bath`, `beds`. Malformed values are ignored.
> - `searchTerms.ts` (localities, other spellings, typed property types) is an exact copy of `apps/api/src/listings/search-terms.ts`. Edit both; an API unit test fails if they differ.
> - Suggestions are matched in the browser, so typing sends no requests. Typing "pg in zoo rd" applies the PG and Zoo Road filters.
> - Filters: PG details (while PG is chosen), availability and furnishing are new. The button counts the matching homes. Counts everywhere are the API's `total`, not how many have loaded.
> - Superseded list, map and count requests are cancelled.
> - Hearts are hidden on an owner's own homes (in `SaveButton`) and now appear on public owner profiles.
> - **Deploy `apps/api` first**: an older API ignores the new filters and sends no `total`.

> **2026-12-29: Saved properties.** Hearts on homepage and search cards, similar homes, the detail page and the map preview, plus a `/saved` page. No folders, sharing or sorting.
> - `features/saved/`: `useSave` (optimistic, rolls back, one request per home at a time) and `SaveButton`. Every heart reads one list of saved ids, and `/saved` filters its cards by it.
> - Guests: `requireAuth({ reason: 'save', onReady })` runs the save on the same page after login or onboarding. `onReady` is for actions that need no navigation.
> - A saved home that is no longer public shows as "No longer available" with no other detail, because the API sends none.
> - Phone tabs when signed in: Explore, Saved, Messages, Alerts (renters) or Listings (owners), Profile. The owners' List tab moved into My listings, which has the same button at the top.

> **2026-12-29: Owner activation.** A renter who picks List your property confirms becoming an owner first, then goes straight to the listing form. Nothing changes the account type without that confirmation.
> - `OwnerActivation.tsx` is the confirmation: a step in `AuthModal` (reasons `list` and `owner`), and the page itself when `/listing/new` is opened directly (`listing/new/layout.tsx`).
> - It calls `POST /api/auth/become-owner`. That route and `/api/auth/onboarding` share `lib/sessionProxy.ts`, which keeps the cookies in step. **Deploy `apps/api` first**: an older API has no such endpoint.
> - Signed-in renters now see "List your property" in the header and account menu. Their phone tab bar is unchanged.
> - The `/listing/new` gate is a courtesy, not access control: the API lets any signed-in account create a listing.

> **2026-12-29: Account settings.** `/profile` is now a settings workspace: `/profile/personal-info`, `/security`, `/privacy` and `/preferences` (`features/account/`). Desktop has a side navigation; phones get a list and one screen per section.
> - Only supported settings are shown. The API has no email, photo, phone change, notification preferences or session list.
> - Privacy copy describes the API's response shapes; update `Privacy.tsx` when those change.
> - Renter → owner: same account, one way. See Owner activation above.
> - The delete-account dialog now matches what the API does (anonymise, keep other people's chats and reviews). The Privacy Policy still says everything is deleted; tracked in the root `STATUS.md`, Immediate blockers.

> **2026-12-29: Contextual sign-in modal.** Guests now sign in over the page they're on; Log in, Chat, Call, Report and List your property all open the modal.
> - `features/auth/components/AuthModal.tsx` is the modal. `PhoneForm.tsx` and `OtpForm.tsx` hold the form logic, shared with `/sign-in` and `/verify-otp`, which stay as the fallback for direct URLs and expired sessions.
> - `features/auth/session.tsx` opens it (`requireAuth`, `guardLink`) and decides what happens next: stay in place, finish the action on the same page through `?intent=chat|call|report`, or do a full load to another page.
> - New members finish in the same modal: name, then role (`useOnboarding.ts`, `OnboardingFields.tsx`, shared with the `/onboarding` fallback page).
> - Interrupted onboarding: signed in without a name. The next protected action, or "Finish setting up" in the account menu, reopens the modal at the name step.
> - Each modal step has its own history entry (`useStepHistory.ts`), so browser Back steps back, then closes the modal.
> - `CommunityCommitment.tsx` is information only. Don't add an "I agree" until consent is stored and the policy is approved.
> - Not tested: Safari/Firefox, real SMS autofill, a production build.

> **2026-12-23: Homepage V2 and PG accepted and published.**
> - **Homepage V2:** illustrated category tabs, discovery rows, results mode and compact cards.
> - **PG category:** a PG tab and row, PG details on cards, the detail page and the create/edit forms, and a per-person rent unit.
> - **Verified at closure:** `tsc` and lint. Before this closure, the PG and Homepage V2 browser flow suites passed. The final production `next build` and smoke test were skipped at closure.
> - **Not done yet:**
>   - Saved properties.
>   - Messaging and owner-experience refinement.
>   - A successful live Cloudinary upload, which needs real credentials.

> **2026-12-22 — Consumer marketplace design pass (uncommitted, awaiting visual review).** The marketplace and the listing detail page were redesigned against the direction in `CLAUDE.md` → "Consumer marketplace direction".
> - **Removed:** the left navigation rail, the filter sidebar and the browse preview panel. `FilterSidebar.tsx`, `PropertyPreview.tsx` and `SearchBox.tsx` are deleted.
> - **Added:**
>   - a horizontal header with an account menu;
>   - the animated segmented search pill, with a phone search sheet;
>   - category toolbar, Filters dialog, photo-carousel cards, a 1–5 column grid and a full-bleed map with display-only pin spreading;
>   - a new detail layout with a full gallery and a sticky contact card or bar.
> - **Updated:** the `app-*` tokens (white, #222, #717171, #DDDDDD, #F7F7F7).
> - Chat and Chats page heights now account for the 81px header.
> - Auth, onboarding and account settings were not redesigned.

> **2026-12-22 — Marketplace is the homepage:** `/` renders the public marketplace directly (`app/(product)/(home)/page.tsx`, which reuses `features/listings/components/BrowseScreen.tsx`). `/browse` permanently redirects to `/` with its query string kept, so there is a single canonical, indexable marketplace URL. Site metadata is now "GHOR — Find Rooms & Flats for Rent in Guwahati", with `metadataBase` from `NEXT_PUBLIC_SITE_URL` (default https://ghor.co.in). The Astro landing (`loopwise-main/`) was retired and archived outside the repo. Browsing needs no account; sign-in is contextual.
>
> *Superseded 2026-12-09 note:* the Astro project had been the sole marketing application, and Next `/` redirected to `/browse`.
>
> Ground truth for what's built vs. missing in this app. Update whenever you finish a chunk of work.
>
> Last updated: 2026-09-30 — **Phase 0 admin foundation (branch `feature/admin-phase-0`, uncommitted).** Supersedes older notes about the admin surface:
> - The **legacy `/admin`** pages now call `apps/api`'s hardened `/legacy-admin/*` routes (`features/admin/api.ts`, `features/reviews/api.ts`). Bulk decisions need a reason; bans, configuration changes and admin roles are no longer possible here (they need TOTP step-up in the new console); the config page is read-only; phone numbers arrive masked. Legacy admin is **off unless `LEGACY_ADMIN_ENABLED=true`** (fail closed, 2026-09-30): otherwise the API 404s and `middleware.ts` redirects `/admin` away. The replacement is the separate console `apps/admin` (admin.ghor.co.in).
> - **P0-11 approval labels:** "Verified"/"Verified by GHOR"/"Reviewed by GHOR before going live" are gone. `features/listings/approval.ts` decides the label: "Approved by GHOR" (manual, including every older listing) or "Automatically approved by GHOR" (automatic approval not yet confirmed by a reviewer). "GHOR Verified" is reserved for the future paid trust programme and is not shown anywhere.
> - **P0-2:** the dead "Continue with Google" button was removed from `/sign-in`.
> - `next.config.ts` sends baseline security headers.
>
> Previously: 2026-09-28 — **Release-candidate pass (uncommitted).** Walked the real app as owner, admin and renter at 1440/1280/1024/768/390/375 (90 page loads, no horizontal overflow).
>
> Fixed:
> - **Nav unread badge on the active "Chats" pill was invisible** (white on white): `cx` only joins classes and doesn't resolve Tailwind conflicts, so `text-navy` lost to `text-white`. Now a prop.
> - **Unread counts for Chats and the bell went stale** until navigation (no polling, focus refetch off). They now refresh every 60s while the tab is visible and on focus.
> - Landing: phones had no way to sign in from the nav.
> - Browse:
>   - A long free-text locality broke its Popular-areas tile.
>   - A filtered/shared URL first fetched the unfiltered feed and budget rail (queries now wait for the URL).
>   - The budget rail was fetched on filtered views where it's hidden.
> - Detail: the hidden phone swipe strip downloaded a 1920px copy of the cover on desktop.
> - Create:
>   - A refresh reopened the wizard at step 1 (it now restores the step).
>   - "2 of 3 uploaded" read like a stuck upload.
>   - A Submit blocked by photos moved the owner back a step with the reason off-screen.
> - Owner/renter surfaces:
>   - Someone else's `/listing/:id/edit` showed the full form (the API refused the save).
>   - An unavailable chat still showed the composer.
>   - "Fix listing" notifications opened the detail page instead of the editor.
>   - Rejected hint read like "still in review".
>   - Two identical "List a property" buttons on desktop My Listings.
> - Notifications:
>   - Now name the sender and the listing (API payload).
> - Accessibility:
>   - Listing cards announced their title twice.
>   - Sign-in phone field, sort select and search had no visible keyboard focus.
> - Profile: raw phone formatting.
>
> Known gaps:
> - My Listings still sends one insights request per card.
> - A returning visitor with an expired session who opens `/` goes to sign-in (middleware only sees that a cookie exists).
> - `lib/legal.ts` still has founder TODOs (support mailbox, grievance officer, operator) that show on /privacy and /terms, which are public-launch blockers but not commit blockers.
>
> Previously: 2026-09-28 — **Pre-commit review (uncommitted).**
> - The upload form now sends the server-pinned `public_id`, `overwrite` and `transformation` from the signature.
> - A 429 from the signature endpoint shows a "too many photos this hour" message.
> - Removed the unused `NEXT_PUBLIC_CLOUDINARY_*` variables and five dead UI-kit components (TextInput, PriceTag, VerifiedBadge, PhoneVerifiedBadge, IconTile).
> - Verified that no Cloudinary secret or key is in the client bundle, and that no source maps ship.
> - Re-verified in the browser on the production build with real Cloudinary: owner create with 3 photos, adding a 4th in Edit, admin approve, renter browse → detail → chat, and owner notifications.
>
> Known gaps:
> - My Listings sends one insights request per card.
> - `next.config` `remotePatterns` allows any `res.cloudinary.com` path. The API already restricts photo URLs to GHOR's own cloud.
>
> Previously: 2026-09-28 — **End-to-end QA with real Cloudinary (uncommitted).** Uploads are now signed (lib/cloudinary.ts + features/listings/api.ts `getUploadSignature`); the web app needs no Cloudinary env vars. Edit Listing gained full photo management (add/remove/reorder/cover via the shared PhotoUploader) and "Save & submit" — a draft with < 3 photos is recoverable; My Listings links it to "Add photos". The create flow's on-device autosave now also restores already-uploaded photos after a refresh. Bugs fixed: new owners bounced to sign-in after onboarding (stale Next prefetch of /browse from the landing page replayed a signed-out redirect — session boundaries now use full page loads); search suggestions stayed open over the filters after clearing; gallery tiles fetched 384px images for 600px slots; hidden mobile gallery image preloaded on desktop; "5 of 3 uploaded" counter; Google sign-in used a browser alert(); admin Reject had no confirmation or feedback (now a confirm dialog + toasts); US-format dates in admin. Verified in the browser: owner (onboarding → 6-step wizard with 1/2/3/5 photos in JPG/PNG/WebP/4000px, interrupted upload + retry, reorder/cover/remove, refresh, submit, URLs persisted), draft recovery via Edit, admin approve/reject/report, renter (search, filters, sort, map, URL/back/forward), detail (mosaic, swipe, viewer keys/thumbnails/Escape), two-account chat with live delivery and unread counts, notifications (destinations, read state), profile/public profile/delete account, landing, and a 14-screen × 6-width overflow sweep. Test accounts and Cloudinary test images removed afterwards. Known gaps: no admin rejection reason (needs a schema field); apps/mobile still uses the old unsigned-preset upload and will fail until it's moved to signed uploads; owners can only delete drafts; three messages in one chat create three separate notifications.
>
> Previously: 2026-09-27 (later) — **Polish pass on `feature/web-redesign-v2` (uncommitted), browser-verified.** New shared pieces: `components/ui/overlay.tsx` (`Dialog` — bottom sheet on phones / modal on desktop with focus trap, Escape, focus restore, scroll lock, enter animations; `useFocusTrap`; `ToastProvider`/`useToast`), `IconButton`, `lib/errors.ts` (`friendlyError` — no more raw "Something went wrong"), global `:focus-visible` ring. Filters, delete-account, report and write-review dialogs moved onto `Dialog` (were bare backdrops with no dialog semantics); photo viewer traps focus. Profile rebuilt as a restrained account page (identity header, grouped lists, delete account as a secondary link). Listing detail: humane "Meet the owner", new "Before you visit" guidance. Notifications: fewer coloured fills. Landing: tighter spacing, hero example label moved to a caption, locality marquee is now a real "Browse by locality" nav linking to `/browse?locality=`, trust section as an evidence list. Quieter filter chips. Create listing: field-level validation with specific messages (rent ₹500–₹2,00,000, title ≥ 8 chars, deposit ≤ 12× rent, no past dates) wired via aria-invalid/aria-describedby, focus moves to the first problem; typed details autosave on the device and restore after refresh (photos can't be stored). Uploads: Cloudinary misconfiguration is detected before any upload — dev builds name the exact env var, production shows a calm message that doesn't blame the photo. Browse filters sync to the URL (deep links, refresh, back). Toasts for status changes, draft deletion, reports, reviews, name edits. New: "Delete draft" (existing owner-guarded endpoint) and a draft with < 3 photos no longer offers a Submit that always fails. Fixes: middleware leaked the original query onto /sign-in and dropped it from `next`; 4xx responses were retried; chat link to a missing conversation showed "Start the conversation". Tested: tsc, eslint, `next build`, API regression 16/16 + security 6/6; Playwright click-through (landing → locality deep link → sign-in → browse/filters/refresh → detail/report/chat → sign out → sign in → wizard validation/autosave/failed upload/submit guard → My Listings delete/status toasts → expired session → broken deep links) and an automated overflow sweep of 7 screens × 1440/1280/1024/768/390/375 (none). Fixtures removed afterwards. Known gap (product, not styling): photos can't be added to a listing after it is created — a draft saved without 3 photos can never be published.
>
> Previously: 2026-09-27 — **Redesign v2 (branch `feature/web-redesign-v2`, uncommitted): product-level UI/UX pass, browser-tested.** Kit: `Button`/`ButtonLink`/`buttonClass`, `TextInput`, `PageHeader`, `.surface`, `.no-scrollbar`, `lift`/`float` shadows. Nav: labelled desktop header with live unread counts + phone bottom tab bar (hidden on screens with their own action bar). Browse: search-led header, `SearchBox` (recent searches on this device, real popular areas, locality names from `features/listings/localities.ts`), sticky filter row with type segment, removable filter tokens, filter bottom sheet, image-first `ListingCard`, desktop list+map split with hover-to-highlight pins, designed zero-inventory state. Listing detail: taller mosaic, full-bleed phone gallery with overlay controls, lightbox with swipe/thumbnails; content built from shared `ListingDetailView` blocks that the create-listing Preview reuses. Create listing: step rail + live search-card preview, locality suggestions, approximate-area map preview via new `GET /listings/geocode-preview`, `PhotoUploader` (uploads on add, per-photo progress, retry, drag reorder, cover), guided description prompts. My Listings: status tabs + inventory cards with real views/enquiries. Chat: two-pane on desktop (`ConversationList`), listing context strip. Notifications: All/Unread, Today/This week/Earlier. Profile: identity card + grouped settings. Owner profile: trust card + listings. Landing: photo-led hero composed as an (explicitly labelled) example listing, two-row marquee, broker-fee strike + countdown to ₹0, interactive discovery demo, illustrative Guwahati map, trust section, bigger CTA. Photos are Unsplash-licensed stock (see `public/landing/photos/README.md`), always labelled as examples/illustrative; old low-res mockup crops removed. Bugs fixed: **"Image upload failed" root cause = placeholder Cloudinary cloud name (`your-cloudinary-cloud-name`) in `.env.local` and both mobile env files — config, not code; uploads now report the real reason and retry**; expired session left every screen erroring (now clears cookies → `/sign-in?next=`); `?next=` was ignored after OTP login (now honoured, same-site paths only); responsive grids without a base column overflowed on phones (31 grids given `grid-cols-1`). Tested: tsc, eslint, `next build`, Playwright at 1440 and 390 with temporary fixtures (removed after): browse/search/map/detail/lightbox/wizard incl. upload failure + submit guard/My Listings/chat send+persist/notifications/profile/sign-out/landing (motion + reduced motion). Not tested: a successful Cloudinary upload (needs real credentials), tablet widths except via breakpoints, Safari/Firefox, admin sub-pages (only inherit tokens). Mobile app (`apps/mobile`) not changed in this pass — parity gap.
>
> Previously: 2026-09-27 — **Full UI/UX redesign ("Blue, Navy & Cream"), browser-tested.** New shared kit `components/ui` (Badge/VerifiedBadge/StatusBadge/PriceTag/Chip/SectionHeader/IconTile/Avatar/EmptyState/Skeleton), Geist display font (self-hosted), cream canvas, navy bands, `.press`/`.skeleton`/`.glass-chip` utilities, `next/image` for Cloudinary (AVIF/WebP), client-side photo compression before upload, favicon. Screens: **landing** rebuilt with GSAP (gpt-taste pass: asymmetric hero, locality marquee, scrubbed broker-story reveal, gapless bento, pinned how-it-works, seeker/owner accordion, navy waitlist) — fabricated social proof removed; **auth** split-screen; **TopNav** with icons/avatar; **browse** (navy search band, server-side debounced search, sticky quick-filter chips, Popular areas / Recently added / Under ₹7,000 from real data, skeletons, designed empty states); **ListingCard** (photo overlays, icon amenities, trust footer); **listing detail** (mosaic + lightbox, key facts, amenity grid, nearby, approximate-area map, owner trust card, sticky contact card / mobile price+Chat bar, share, owner status banner); **create listing** as a 6-step wizard (progress, per-step validation, drag-drop photos with cover selection, preview); **edit** sectioned with re-review warning; **My Listings** owner dashboard (status summary/filter tabs, per-card actions); **owner profile**; **chats** (listing thumb + avatar, preview, unread badges); **chat thread** (listing context, day separators, grouped bubbles, composer); **notifications** (typed icons, Today/Earlier); **profile** (grouped settings); **admin** layout + moderation queue as review cards. Other admin sub-pages (reports/users/config/analytics/reviews) only inherit the new layout/typography — not individually redesigned. Old landing sections, `framer-motion`, `StatusPill` removed. Tested: typecheck, `next build` (clean), browser at 1440/1280/390/375/320 — no horizontal overflow; lightbox keyboard nav; wizard validation; unread badge clears after opening a thread. Not tested: real Cloudinary upload through the wizard (needs real credentials in the browser session), Safari/Firefox, tablet widths other than via responsive classes.
>
> Previously: 2026-09-26 (latest) — code-review fixes: shared de-duplicated refresh in `lib/session.ts` (used by gateway, onboarding, socket-token routes) — fixes random logouts on concurrent requests; listing detail gets **Resubmit for Review** on rejected listings; edit page warns that saving a live listing sends it back for review. See ../api/STATUS.md for the full list.
>
> Previously: 2026-09-26 (later) — **Owner insights UI** (`features/listings/components/ListingInsights.tsx`) on the owner's own listing detail, replacing Similar listings for them: 4 stat tiles + a 30-day single-series column chart (dataviz method: primary blue validated ≥3:1 on white, ≤24px bars, 2px gaps, rounded data-ends, clean 0/10/20 ticks, per-bar hover/focus tooltip incl. that day's inquiries, 'Show as table'). Checked in a real browser at 1280 and 390 with 30 days of seeded data, plus the Filters dialog (desktop modal / phone bottom sheet) — no overflow; fixed a '1 inquiries' plural. No dark mode (none exists app-wide yet).
>
> Previously: 2026-09-26 — **browse Filters dialog** (rent presets + min/max, amenities = all-of, institutions = any-of, hidden until the institutions table is seeded) driving both List and Map; filtered empty state with "Clear everything"; amenity labels centralized in `features/listings/amenities.ts` ("Wi-Fi", "24×7 water"); new `lib/analytics.ts` — `contact_tap` tracked on Call/Chat. `tsc` passes; not live-tested (Supabase pooler outage, see ../api/STATUS.md). Insights UI not built yet.
>
> Previously: 2026-09-25 (map) — **Map view built and, for the first time in this app's history, checked in a real browser** (Playwright, desktop 1280 + phone 390). List/Map toggle on `/browse`; Leaflet + react-leaflet (`features/listings/components/ListingsMap.tsx`, loaded with `next/dynamic` ssr:false), rent-pill pins (ink → primary when active), a `map-preview-card` linking to the listing, auto-fit to pins and on resize. Real-browser testing found and fixed: (1) **`tailwind.config.ts` never scanned `features/`**, so classes used only inside feature components were silently not generated (the map preview card rendered 1070×400 with no z-index) — added the glob; (2) browse search box collapsed to a sliver at phone width; (3) TopNav wrapped/crowded at phone width (now icon-only "+" and no Sign out under `sm`, Profile still has it); (4) missing space in the card's "· Phone Verified". Sign-in → OTP → onboarding → browse → map → listing detail all work end-to-end in the browser. **Production blocker:** OSM's public tile servers forbid heavy production use (and 403 any request without a Referer — confirmed in testing), so a keyed tile provider (MapTiler/Stadia free tier) must be configured via `NEXT_PUBLIC_MAP_TILE_URL` / `EXPO_PUBLIC_MAP_TILE_URL` before launch. Missing `/favicon.ico` (404).
>
> Previously: 2026-09-25 (latest) — **owner profile page, similar listings, sort** built; `next build` passes and the calls are verified live through the BFF. `/owner/[id]` (already in middleware's protected list) shows identity, Phone/ID Verified badges, rating, response rate/time, member-since, last active, and a grid of their listings. Listing detail: owner name links there, shows "Usually replies within …", and a horizontal Similar listings row (hidden when empty). Browse feed: sort select (Newest / Price low→high / high→low). Still missing on browse: rent-range, amenity and institution filter UI (the API supports all three).
>
> Previously: 2026-09-25 (later) — **reviews & ratings built and verified live through the BFF**. `features/reviews/` (api, hooks, `RatingDisplay`, `StarSelector`, `ReviewCard`, `WriteReviewDialog`, `ReviewsSection`). Listing cards and listing detail show `rating-display` (ink star, never gold) or the `New` badge when there are no visible reviews; detail gets a Reviews section with "Show more" paging and a "Write a review" button rendered only when the server says `viewer.canReview`. New `/admin/reviews` page (Visible/Hidden/All filter, Hide/Unhide), linked in the admin nav. `next build` passes. Not yet looked at in a real browser.
>
> Previously: 2026-09-25 — **`/privacy` + `/terms` pages, account deletion, and name edit built**; `next build` passes. Legal pages live in `app/(legal)/` (public, not in middleware's protected list), linked from onboarding, the marketing footer, and `/profile`. Contact email, grievance officer, and operator entity are placeholders in `lib/legal.ts` — **founder must confirm them (and ideally get a lawyer's read) before Play Store submission**. `/profile` gained inline name editing and a typed-confirmation `DeleteAccountDialog`. Verified live 2026-09-25 after `ghor-dev` was restored (it had been inactivity-paused by Supabase) — through this app's own BFF: `/privacy`/`/terms` 200 signed-out, name PATCH via the gateway, DELETE via the gateway, then logout clears both cookies and `/profile` redirects to sign-in. Pages not yet looked at in a real browser.
>
> Previously: 2026-08-19 (yet later the same day) — **no changes in this app**, noted here only for context: `apps/api` shipped push notifications this pass (real delivery, verified against Expo's actual push service — see `../api/STATUS.md`), and `apps/mobile` got the client-side registration call. This app intentionally gets neither — root `CLAUDE.md` is explicit that web has no push, which is exactly why the in-app notifications center built earlier this same day matters more here than on mobile.
>
> Earlier the same day: **Report Listing built and verified live**: `features/reports/` + a `ReportDialog` modal reachable from a small "Report" link on listing detail (non-owner view). First client to call `apps/api`'s reports endpoint since the reports module was built — doing so surfaced a real backend gap (nothing blocked an owner from reporting their own listing), fixed server-side, see `../api/STATUS.md`. Verified live: a seeker's report reached the admin queue, the owner's self-report attempt was correctly rejected after the fix.
>
> Earlier the same day: **notifications, edit-listing, and a real Profile page**, all verified live end-to-end through this app's own routes. `/profile` used to be a dead link (`TopNav` linked to it, no page existed) — fixed, and now home to a Notifications entry point (unread badge on both the Profile row and a bell icon in `TopNav`). The homepage (`/`) now redirects a signed-in visitor straight to `/browse` instead of showing marketing/waitlist copy — see "Homepage fix" below. This app is feature-complete for everything root `CLAUDE.md` scopes into the MVP except reviews, map view, and owner profile pages — see "Not started" below. UI verification is still HTTP-level only, not visual.

## Git state

- This app is now `apps/web` inside the GHOR monorepo (restructured 2026-07-23 from a standalone repo called `ghor-web`). See root `STATUS.md` for the monorepo-wide git state (still no commit anywhere in the repo as of this writing).

## What's built and verified live (2026-08-18)

All of the below was tested against a running `apps/api` (`nest start`, port 3000) and a running `next dev` (port 3100) using real `curl` requests through this app's own route handlers — not just `tsc`/`next build`. Sequence: OTP send → verify (cookies set) → `/auth/me` via gateway → onboarding (role=owner) → create draft listing (3 photos) → publish (draft→pending) → `/listings/mine` → `/browse` gate with/without session → `/sign-in` redirect-away when authenticated → `/institutions` (empty, expected) → logout → gate re-engages → re-login → delete test listing (cleanup).

| Item | Status |
|---|---|
| `lib/apiClient.ts` | ✅ Client-side `apiRequest<T>()`, calls `/api/gateway/*` only — no token handling in browser JS at all |
| `app/api/gateway/[...path]/route.ts` | ✅ BFF proxy — reads httpOnly cookies server-side, attaches Bearer, refresh-and-retry on 401, verified live |
| `app/api/auth/otp/{send,verify}/route.ts`, `app/api/auth/logout/route.ts` | ✅ Session-creating/destroying routes, verified live (cookies set on verify, cleared on logout) |
| `middleware.ts` | ✅ Presence-based route gate — protected routes redirect to `/sign-in` without a session, `/sign-in`+`/verify-otp` redirect to `/browse` with one. Verified live both directions. |
| `features/auth/{api.ts,hooks.ts}` | ✅ `sendPhoneOtp`, `verifyPhoneOtp`, `getProfile`, `completeOnboarding`, `signOut`, `useProfile()` — ported from `apps/mobile`, verified live |
| `features/listings/{api.ts,hooks.ts,components/}` | ✅ Full CRUD + cursor-paginated browse, ported 1:1 from `apps/mobile`'s DTOs, verified live (create/publish/mine/delete all exercised) |
| `features/institutions/{api.ts,hooks.ts}` | ✅ Built, verified live — correctly returns `[]` (table still unseeded, see root STATUS.md) |
| `lib/cloudinary.ts` | ✅ Built (browser `File` → unsigned Cloudinary upload) — **not runtime-tested**, no real `NEXT_PUBLIC_CLOUDINARY_*` credentials configured yet (same gap `apps/mobile`'s upload has, see its STATUS.md). No client-side compression (unlike mobile's `expo-image-manipulator`) — uploads go up at original size, see `lib/cloudinary.ts`'s comment. |
| `app/(auth)/{sign-in,verify-otp,onboarding}/page.tsx` | ✅ Built, verified live via curl against the route handlers. **Not visually tested in a browser** — no UI/hydration check, only HTTP-level verification (status codes, cookie behavior, JSON responses). |
| `app/(product)/layout.tsx` + `components/TopNav.tsx` | ✅ Built — role-conditional links (Listings only for `role=owner`), sign-out. Not visually tested. |
| `app/(product)/browse/page.tsx` | ✅ Built — resolves the previously-open grid-vs-single-column question: responsive 1/2/3-column grid. Not visually tested. |
| `app/(product)/listing/[id]/page.tsx` | ✅ Built — role-conditional CTA (status-transition buttons for owner, Call/Chat placeholder for others). Not visually tested. |
| `app/(product)/listing/new/page.tsx` | ✅ Built — draft vs. publish, amenities, institution tagging, native file input for photos. Not visually tested. |
| `app/(product)/my-listings/page.tsx` | ✅ Built. Not visually tested. |
| `@tanstack/react-query` wired into `app/layout.tsx` via `app/providers.tsx` | ✅ |
| `lib/socket.ts` | ✅ **New 2026-08-18** — Socket.io singleton connection. Fetches a token from `/api/chat/socket-token` before connecting (browser JS can't read the httpOnly session cookie directly — see that route's header comment for why this is a deliberate, narrow exception). |
| `app/api/chat/socket-token/route.ts` | ✅ **New 2026-08-18** — reads the httpOnly `ghor_at` cookie server-side (refreshing via `ghor_rt` if needed) and returns the raw access token to the browser, for the Socket.io handshake only. Verified live: fetched a real token this way and used it to connect to `apps/api`'s `ChatGateway` and exchange a real-time message. |
| `app/api/auth/onboarding/route.ts` | ✅ **New 2026-08-18** — dedicated session-mutating route (not the generic gateway), because `apps/api`'s onboarding endpoint now reissues tokens when a role change happens (see `../api/STATUS.md`'s onboarding bug writeup) and something needs to turn that into updated cookies. `features/auth/api.ts`'s `completeOnboarding()` calls this instead of going through `apiRequest`/`/api/gateway`. |
| `features/chat/{api.ts,hooks.ts,components/QuickReplies.tsx}` | ✅ **New 2026-08-18** — ported from `apps/mobile`'s chat feature folder, ~identical shape (get-or-create conversation, cursor-paginated messages, REST-fallback send). |
| `app/(product)/chats/page.tsx`, `app/(product)/chat/[conversationId]/page.tsx` | ✅ **New 2026-08-18** — conversation list and a real-time thread (Socket.io room join + `message:new` listener, REST fallback, quick-reply chips, auto-scroll-to-bottom). Verified live end-to-end: two browser-simulated sessions (via curl + cookies) created a listing, started a conversation, and exchanged a real-time message through this app's actual `/api/chat/socket-token` → `lib/socket.ts` path, not a shortcut. |
| `app/(product)/listing/[id]/page.tsx`'s `handleChat()` | ✅ **Updated 2026-08-18** — now calls `useCreateConversation()` and navigates to `/chat/[id]`, replacing the previous `alert()` placeholder. |
| `features/admin/{api.ts,hooks.ts}` | ✅ **Updated 2026-09-29** — now calls `apps/api`'s `/legacy-admin/*` routes (the old `/listings/admin/*`, admin `/reports`, `/admin/*` user-token routes were removed). *Originally (2026-08-18):* called the admin-guarded surface all via the existing `/api/gateway` proxy — no new session-handling needed since none of these mutate tokens. |
| `app/admin/layout.tsx` | ✅ **New 2026-08-18** — a deliberately separate surface from `app/(product)` (no shared `TopNav`), per root `CLAUDE.md` §14.10's "cleanly separated from the user-facing app." Gates on `profile.role === 'admin'` client-side as a UX layer; the real authorization boundary is server-side (every `apps/api` admin route 403s a non-admin regardless of what this renders). |
| `app/admin/page.tsx` (listings queue) | ✅ **New 2026-08-18** — pending listings with per-row Approve/Reject plus a checkbox-driven bulk action bar. Verified live: a published listing showed up here and bulk-approve worked through the actual page's underlying query. |
| `app/admin/reports/page.tsx` | ✅ **New 2026-08-18** — open reports with category chips, Dismiss/Confirm actions. Verified live: a report appeared here and Confirm correctly reverted its listing to `pending`. |
| `app/admin/users/page.tsx` | ✅ **Updated 2026-09-29** — marketplace role only (seeker/owner); no admin grant, no Ban/Unban (those moved to `apps/admin` behind step-up); phones masked. *Originally (2026-08-18):* table of all users with name/contact/listing count/join date/banned status, a Ban/Unban toggle (disabled for `role === 'admin'` rows), and **a role `<select>`** (seeker/owner/admin) calling the new `PATCH /admin/users/:id/role` — disabled specifically when the row is the signed-in admin's own account and already `admin`, matching `apps/api`'s self-demotion guard. Verified live against a real `ghor-dev` snapshot, including the promotion endpoint itself (see `../api/STATUS.md`'s admin-module section). |
| `app/admin/config/page.tsx` | ✅ **Updated 2026-09-29** — read-only list of the allowlisted keys (edits need super admin + step-up in `apps/admin`). *Originally (2026-08-18):* listed existing `app_config` rows with inline edit, plus an add-new-key form. Values are parsed as JSON when possible (so `3`, `true`, `"text"` all round-trip correctly) and fall back to a raw string otherwise. Verified live: round-tripped `report_threshold` between `3` and `2`. |
| `app/admin/analytics/page.tsx` | ✅ **New 2026-08-18** — funnel + totals as a stat-card grid, no chart library added (kept deliberately simple — see `../api/STATUS.md`'s note on `shadcn`/`recharts` not being pulled in for this pass). Explicitly tells the reader which funnel numbers are real (`listingViews`) vs. structurally zero because nothing writes those event names yet (`signups`/`contactTaps`/`chatStarted`/`listingsCreated`), rather than presenting all five as equally meaningful. |
| `middleware.ts` | ✅ **Updated 2026-08-18** — `/admin` added to the protected-route prefixes (redirects to `/sign-in` without a session; the role check itself happens in `app/admin/layout.tsx`, not middleware, since middleware only has cookie *presence*, not the profile's actual role). |
| `app/page.tsx` (marketing homepage) | ✅ **Updated 2026-08-19** — now redirects a visitor with a session cookie straight to `/browse` server-side, instead of showing the pre-launch waitlist page to someone who already has an account. Signed-out visitors see the unchanged marketing page. See "Homepage fix" below. |
| `sections/navbar.tsx` | ✅ **Updated 2026-08-19** — added a "Sign In" link/button alongside the existing "Join Waitlist" CTA (was waitlist-only before; the marketing navbar had no path into the real product at all). |
| `features/notifications/{api.ts,hooks.ts}` | ✅ **New 2026-08-19** — calls `apps/api`'s new notifications module via `/api/gateway`. |
| `app/(product)/notifications/page.tsx` | ✅ **New 2026-08-19** — unread-dot list, "Mark all read," tap-to-navigate into the relevant chat/listing (marks that row read on click). |
| `app/(product)/profile/page.tsx` | ✅ **New 2026-08-19** — was previously a dead link (`TopNav` linked to `/profile`, no page existed). Identity card, a Notifications row with unread-count badge, Sign Out. |
| `features/reports/{api.ts,hooks.ts,components/ReportDialog.tsx}` | ✅ **New 2026-08-19 (later same day)** — the first client to call `apps/api`'s reports endpoint. Category-chip + free-text modal, reachable from a "Report" link on listing detail (non-owner view). Building it surfaced and fixed a real backend gap — see `../api/STATUS.md`. |
| `app/(product)/listing/[id]/edit/page.tsx` | ✅ **New 2026-08-19** — content-field editing (title, locality, rent, deposit, description, amenities, institutions); photos shown read-only, not editable (`apps/api`'s update endpoint doesn't touch `images`). Reached via an "Edit Details" button on listing detail (owner-only). |
| `components/TopNav.tsx` | ✅ **Updated 2026-08-19** — added a bell icon with an unread-count badge linking to `/notifications`. |

**Two bugs were fixed during this verification, not before:**
- `AdminService.setBanned()` — banning now revokes outstanding refresh tokens immediately rather than leaving a banned user's existing session valid for up to 30 days. Found while testing the web-rendered admin flow's Ban button.
- *(Historical — `ADMIN_PHONES` no longer promotes during marketplace login since 2026-09-29.)* `AuthService.completeOnboarding()` — was silently demoting an `ADMIN_PHONES`-bootstrapped admin back to seeker/owner the moment they completed onboarding (which happens automatically right after every first-time verify). Found re-testing the admin bootstrap flow through this app's actual sign-in → onboarding sequence, not by curling `apps/api` in isolation. Both are `apps/api` bugs — see `../api/STATUS.md` for the full writeup — but neither surfaced until they were exercised through this app's real request sequence, which is the point of testing at this layer rather than only unit-style against the backend.

## Homepage fix: "the web shows the old website"

The user's literal report was accurate but not a bug: `app/page.tsx` (the marketing/waitlist landing page) hadn't been touched since June 16, predating this entire build — visiting `/` always showed that unchanged page, correctly. The actual gap was that a signed-in user had no reason to ever land there again, and the navbar had no visible path into the real product at all (every CTA was waitlist-only). Fixed with two small, deliberately non-destructive changes: `/` now redirects a visitor with a session cookie straight to `/browse` (signed-out visitors still see the marketing page, unchanged — this isn't a rewrite of the marketing narrative, which is a content/brand decision outside this fix's scope), and the navbar gained a "Sign In" link. The waitlist form itself is untouched — `LAUNCH.md`'s pre-launch supply-seeding strategy still depends on it, so removing it wasn't this fix's call to make.

## Bug fixed this pass: Next.js dev-server crash in `tailwind.config.ts`

Hit live while restarting the dev server mid-session: `next dev` intermittently crashed with `ReferenceError: require is not defined` while compiling the `/` route, because `tailwind.config.ts` called the bare CJS `require("../../design-tokens")` at module scope — Next's dev-server config loader apparently doesn't deterministically choose CJS vs. ESM interpretation for a `.ts` config file in this monorepo layout, and `require` is only a global in the CJS case. Fixed by switching to a proper ESM `import tokensImport from "../../design-tokens"` (works correctly under either interpretation given `esModuleInterop`), plus a new co-located `../../design-tokens.d.ts` ambient type declaration so `tsc` (which has `allowJs: false`) can still type the import without needing to compile the `.js` file itself. `design-tokens.js` itself is untouched — `apps/mobile`'s plain-JS `tailwind.config.js` still `require()`s it directly with no issue, since Metro's bundler is unambiguously CJS. Confirmed fixed: several clean dev-server restarts afterward, no recurrence.

## Known gaps in what's built

- **Nothing has been opened in an actual browser.** Every check above is HTTP-level (curl against route handlers, `tsc --noEmit`, `next build`, and for chat a Node `socket.io-client` script standing in for a real browser tab). No hydration check, no visual check, no click-through of the actual React forms (photo picker, amenity toggles, OTP box auto-advance, the chat input/auto-scroll, etc.) — this is the same class of gap `apps/mobile`'s STATUS.md flags for its own UI (device/simulator never run).
- **Cloudinary upload is untested** — placeholder `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`/`_UPLOAD_PRESET` in `.env.local`, same as `apps/mobile`'s `.env.development`. The create-listing photo-upload path has never actually hit Cloudinary.
- **Editing a listing's photos still isn't built** — content-field editing shipped 2026-08-19 (`/listing/[id]/edit`), but photos are excluded on purpose: `apps/api`'s update endpoint doesn't touch `images` at all, only settable at create time.
- **No sort options or Map/List toggle on `/browse`** — both are documented `apps/mobile`+`apps/web` parity items in root `CLAUDE.md`'s Airbnb-level feature set, neither built on either surface yet.
- **Chat socket token never refreshes for a long-open tab** — same gap as `apps/mobile`'s `socket.ts`: `/api/chat/socket-token` is fetched once per `connectSocket()` call, so a chat tab left open past the 15-minute access-token window silently stops receiving real-time pushes until the page is reloaded/renavigated.

## Not started

- ~~**Account deletion**~~ — built 2026-09-25 (`features/auth/components/DeleteAccountDialog.tsx`), verified live 2026-09-25 via the BFF.
- **Editing phone from Profile** — name editing built 2026-09-25; phone still needs an OTP re-verify flow.
- **Reviews** — `/listing/[id]/review`, review display on listing detail. Depends on `apps/api` having a reviews module (not built).
- **Owner profile page** — `/owner/[id]`.
- **Listing insights** — `/my-listings/[id]/insights`.
- **Map view** — no geocoding, no map SDK integration on either surface yet.
- **`/admin/login`** — not built as a separate page; `/admin` reuses the existing `/sign-in` (phone OTP) flow via `middleware.ts`'s protected-route redirect, then gates on role in `app/admin/layout.tsx`. Root `CLAUDE.md`'s inventory describes Google-auth-gated admin login specifically, which isn't feasible to build differently from the rest of this app's auth until Google OAuth is live — not a gap in the admin dashboard itself.
- ~~**`/privacy` and `/terms` pages**~~ — built 2026-09-25; placeholder contact details in `lib/legal.ts` still need the founder.
- **Final public landing page content** — current page is still framed around waitlist collection.
- **shadcn/ui** — still not installed; the admin dashboard shipped without it (plain Tailwind, matching the rest of this app) rather than adding a new UI-library dependency mid-pass. Worth revisiting once the dashboard has more than five pages and repeated table/dialog patterns start to hurt.
- **Vercel "Root Directory" setting** — not yet configured for the monorepo.

## Suggested next step

Every route root `CLAUDE.md` scopes into the MVP core loop, the admin/trust story, notifications, profile, and report-listing is now built on this app: auth, browse, detail, create, edit, my-listings, chat, notifications, profile, report-listing, and the full `/admin` dashboard. The highest-value next step is still opening this app (and `apps/mobile`) in an actual browser/device once — every layer so far has been verified at the HTTP/cookie/socket-protocol level, never visually, and that's the one class of bug (layout, hydration, a broken click handler) none of this session's testing can catch. After that: account deletion, `/privacy` + `/terms`, then reviews/owner-profile-page/map view once those get prioritized.
