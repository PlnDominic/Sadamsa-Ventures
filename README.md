# Sadamsa Parts — Ghana Automotive Spare Parts Marketplace

Multi-dealer marketplace for vehicle parts (model years 2000–2025). Buyers search by exact vehicle fitment,
compare local dealers in GH₵, then call/WhatsApp. Dealers pay a monthly subscription (Hubtel). Web first, Expo mobile later.

## Layout
- `apps/web` — Next.js (App Router) buyer site; dealer portal + admin console to follow
- `packages/shared` — domain constants, GHS/phone helpers, zod schemas (shared with the future Expo app)
- `supabase/migrations` — schema, RLS, `search_listings()` fitment search
- `supabase/seed.sql` — 54 launch models, 12 categories, 119 parts, regions, placeholder plan (generations intentionally not seeded)
- `supabase/tests/acceptance.sql` — DB-level checks for AC-01/02/03/04/10/12/14

## Run
```bash
pnpm install
cp apps/web/.env.example apps/web/.env.local   # add Supabase URL + anon key
pnpm dev
```
Apply migrations then seed with the Supabase CLI (`supabase db push && psql … -f supabase/seed.sql`).

## Decisions
Anonymous browsing; OTP only for garage/inquiries/reviews. Dealers may publish while verification is pending
(but need an active/trial/grace subscription). Payments via Hubtel (webhook-verified, idempotent). Catalogue curated manually.

## Dealer side (built)
Phone-OTP sign-in, shop registration, dashboard (counts, billing status, free-trial start), listings management
(publish / pause / sold / archive, stock updates), guided listing form (category, part, multi-vehicle fitment with year
ranges, OEM number, price modes, up to 8 photos compressed client-side with EXIF stripped), billing page.
Run `supabase/tests/*.sql` against a scratch DB to verify RLS and the end-to-end dealer flow.

Requires in Supabase: Phone auth enabled with an SMS provider (Ghana provider via auth hook, or Twilio for testing).

## Buyer listing page (built)
`/listing/[id]`: photo gallery, fitment chips with confidence labels, "fits your vehicle" banner (from `?model=&year=`),
protected phone reveal + WhatsApp deep link (prefilled with listing title/ID/vehicle), enquiry form with consent,
directions, save/share/report, Product JSON-LD. Dealer numbers are never in page HTML: they come from
`reveal_dealer_contact()` which is **service-role only** and rate-limited by salted IP hash (set `SUPABASE_SERVICE_ROLE_KEY`
and `CONTACT_HASH_SALT` on the server; never expose them to the browser). Each reveal/enquiry is logged to `inquiries`.

## Dealer enquiries inbox (built)
`/dealer/inquiries`: tabs (Needs reply / Calls & WhatsApp / Responded / Closed) with counts, nav badge and dashboard tile,
listing title + price, buyer message, buyer phone only when consent was given, one-tap Call / WhatsApp buyer,
status actions (responded / fulfilled / closed), pagination. Form enquiries require a phone number and consent
(no in-app chat in v1). A DB trigger lets dealers change only an inquiry's status.

## Requests, saved and account (built)
- `/request` (my requests + offers), `/request/new` (post a request, optional photo, consent required, 5/day cap in the DB), `/dealer/requests` (eligible dealers see open requests and send one offer each), `/favorites`, `/account` (name, sign out, delete account).
- A buyer reveals a dealer's number from an offer through `POST /api/offers/:id/reveal` (service-role `reveal_offer_contact`, rate limited, buyer must own the request).
- Account deletion calls `delete_account_data` then removes the auth user; dealer owners are told to contact support first.
- Migration 8 closes a leak: dealer phone columns are no longer readable through the REST API. Owners read them via `dealer_private_contact()`; buyers only get them through the reveal routes. `requireDealer` now scopes to the signed-in user's own shop.
- Aurora green (`--pop`, #19E68C) is the third colour, used for counts, request actions and offers. Tests: `supabase/tests/requests.sql`, `phone_privacy.sql`.

## Admin console (built)
`/admin` (staff only; non-staff get a 404): overview counts, dealer review (`/admin/dealers`, verify / needs info / reject / suspend with a mandatory reason), manual subscription grants, report moderation (remove listing, suspend dealer, dismiss), plans, settings (trial, publish-while-pending, listing expiry, reveal limits), team roles, audit log.
- Moderators see Reports and the audit log only; admins see everything.
- Critical actions are database functions (`admin_review_dealer`, `admin_grant_subscription`, `admin_resolve_report`, `admin_set_role`) that check the caller's role and write the audit log in the same transaction. Plan and setting edits are audited by trigger. Tests: `supabase/tests/admin.sql`.
- **First admin:** role changes need an admin, so promote yourself once in the Supabase SQL editor after signing in with your phone:
  `update profiles set role = 'admin' where phone = '+233XXXXXXXXX';`

## Not built yet
Dealer notifications for new enquiries (push/SMS/email), admin console (verification, plans, moderation), Hubtel billing + webhooks,
shop profile editing + verification document upload, request-a-part, favorites/garage, dealer staff, CSV import.
