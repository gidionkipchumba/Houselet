# Houselets (React + Vite)
npm install && npm run dev      # local at http://localhost:5173
npm run build                   # output in dist/
Cloudflare Pages: build command `npm run build`, output directory `dist`.
Set VITE_WEBHOOK_URL (Make webhook), VITE_SHEET_CSV_URL (published Google Sheet CSV), and VITE_REVIEW_WEBHOOK_URL (review submissions) in Pages > Settings > Environment variables, or copy .env.example to .env locally.
Accounts here are a device-only demo. Replace with Supabase auth for real login.
PWA: manifest and service worker are in public/. Replace the sample Kisii listings in src/data.js or use the Google Sheet.

## Supabase migration plan

1. Replace the device-only account table with Supabase Auth phone OTP. Keep guest browsing open.
2. Create `profiles`, `landlords`, `listings`, `listing_photos`, `viewing_requests`, `saved_listings`, and `verification_events` tables.
3. Store listing status as `draft`, `pending_review`, `verified`, `rented`, or `removed`. Only verified listings should reach public routes.
4. Use row-level security:
   - public read access for verified listings and approved area pages;
   - landlord insert/update access only for rows owned by their landlord profile;
   - requester access only to their own viewing requests;
   - admin-only update access for verification and moderation fields.
5. Use Supabase Storage for listing photos with signed, size-limited uploads and image MIME validation.
6. Move Google Sheet publishing and Make/Telegram notifications behind server-side Edge Functions. The app should call Edge Functions, not expose service-role credentials.
7. Add request statuses (`requested`, `accepted`, `declined`, `completed`, `cancelled`) and timestamps for the student dashboard and landlord inbox.
8. Add audit fields (`created_at`, `updated_at`, `verified_at`, `verified_by`, `last_seen_at`) for trust and moderation.
9. Replace the browser 4-digit PIN only after an OTP migration screen; never keep untrusted PIN data as an account security mechanism.
10. For Cloudflare Pages, keep `/rooms/*` and `/area/*` routes through the existing SPA redirect and add sitemap/canonical metadata generated from database listings.
