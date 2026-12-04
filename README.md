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

## Not built yet
Listing detail + protected contact reveal, dealer portal, admin console, OTP auth, Hubtel billing, request-a-part (`/request`), image upload.
