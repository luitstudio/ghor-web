# GHOR — preserved content for marketplace info pages and footer

Saved 2026-12-22 when the standalone Astro landing site (`loopwise-main/`) was retired and the Next.js marketplace became the homepage. This is source copy for future marketplace informational pages (About, How it works, FAQ, For owners) and the footer. Nothing here is built yet.

Several answers were written before launch ("We're preparing for launch"). Update the wording before reusing them on a live marketplace that already shows homes. Don't publish claims the product doesn't support.

## About GHOR

- Tagline: **Renting, made simpler.** / **Find a place. Make it home.**
- Summary: Discover rooms and flats across Guwahati. Connect directly with property owners, without the brokerage.
- Why we built GHOR: *Finding a home shouldn't feel like a full-time job.* Endless calls. Scattered listings. Unnecessary brokerage. Finding a rental can be more complicated than it needs to be. We're building GHOR to make that experience simpler, more direct and more human.
- Closing line: *Your next chapter starts with GHOR.* A simpler way to find your place in Guwahati. Making renting simpler, starting with Guwahati.

## How it works: four steps

| Step | Title | Copy | Problem it replaces |
|---|---|---|---|
| 01 | Discover | Explore rooms and flats across Guwahati. | Scattered listings |
| 02 | Connect | Get in touch directly with property owners. | Unnecessary brokerage |
| 03 | Visit | Arrange a visit and explore the property. | Endless calls |
| 04 | Move in | Choose your space and begin your next chapter. | |

Longer feature copy:
- **Discover — Find a space that feels like you.** From your first room to your next apartment. Discover rental spaces that fit your lifestyle, location and budget.
- **Connect — Straight to the owner.** Ask questions. Discuss details. Connect directly with property owners and take the next step without unnecessary middlemen.
- **Explore — More clarity. Less uncertainty.** Explore property details, locations and available information before deciding which space is right for you.

## Who it's for

| Audience | Copy |
|---|---|
| Students | Find your space for the next academic chapter. |
| Professionals & families | Discover a home that fits your everyday life. |
| Property owners | Connect directly with people looking for a home. |

Rental types: Rooms ("A space of your own"), Flats ("Room for everyday life"), Direct connections ("Start with the owner"), Guwahati ("Where our story begins").

## Rental FAQs (pre-launch wording)

- **What is GHOR?** We're building GHOR to make renting simpler, starting with rooms and flats in Guwahati and direct connections with property owners.
- **Where is GHOR launching?** GHOR is starting with Guwahati. *(Pre-launch: "We're preparing for launch.")*
- **Can I connect directly with property owners?** GHOR helps you connect directly with property owners, ask questions and discuss details without unnecessary middlemen.
- **What types of properties can I discover?** Rooms and flats for rent in Guwahati. Availability depends on current listings.
- **Is GHOR designed for property owners too?** Yes. GHOR helps property owners connect directly with people looking for a home.
- **When can I start using GHOR?** *(Pre-launch: "A launch date has not yet been confirmed." Replace at launch.)*

## Property owners

Only the audience line and the FAQ answer above exist; the landing site had no dedicated owner page. Root `CLAUDE.md` §2 has the product facts for a future "For owners" page: free listing, moderation before going live, in-app chat, and the photo minimum.

## Contact and support

None existed. The landing footer had a "Contact" link with no destination and no email or phone. A real support channel must be decided before a Contact page is built.

## Terms and Privacy

These are already in the marketplace: `apps/web/app/(legal)/terms` and `apps/web/app/(legal)/privacy`. The landing footer only linked to them.

## Footer links on the landing site

About · Contact · Find a Home · For Owners · Privacy Policy · Terms of Service. In the old site every one of these pointed to `#`.

## Visual assets

- Licensed landing photography (Unsplash) stays in `apps/web/public/landing/photos/`, which has its own README.
- The full Astro source, its `public/ghor/` derivatives and `ASSET-PROVENANCE.md` are in the local archive listed in `STATUS.md`, and in Git history.
