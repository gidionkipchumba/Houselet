# Houselets (React + Vite)
npm install && npm run dev      # local at http://localhost:5173
npm run build                   # output in dist/
Cloudflare Pages: build command `npm run build`, output directory `dist`.
Set `VITE_WEBHOOK_URL` (Make webhook), `VITE_WEBHOOK_SECRET`, `VITE_SHEET_CSV_URL` (published Google Sheet CSV), and `VITE_REVIEW_WEBHOOK_URL` (review submissions) in Pages > Settings > Environment variables, or copy `.env.example` to `.env` locally.
Accounts here are a device-only demo. Replace with Supabase auth for real login.
PWA: manifest and service worker are in public/. Replace the sample Kisii listings in src/data.js or use the Google Sheet.

### Listing freshness and move-in costs

The Google Sheet should include `move_in_fees` and `availability_checked_at` columns; see `listings-template.csv`. Put a numeric amount such as `KES 1,000` or `0` in `move_in_fees`. Use an ISO date (`YYYY-MM-DD`) or timestamp for `availability_checked_at`, and update it only after someone has checked with the landlord or caretaker. Houselets labels checks from the last 7 days as recently confirmed, older checks with their date, and missing/invalid dates as unconfirmed. This is separate from the property verification date.

Listing cards and room pages show a known upfront estimate from first-month rent plus a fixed listed deposit and any numeric one-time fees. If the deposit is missing or not a fixed amount, no total is shown. Unlisted or non-numeric fees are called out so the estimate is not mistaken for a guaranteed final amount.

## Make.com viewing requests and listing reports

The room page sends `viewing_request` and `listing_report` events to the URL in `VITE_WEBHOOK_URL`. Both forms validate the name and Kenyan phone number, strip HTML from text, limit messages to 500 characters, include a honeypot, and block successful repeat submissions for 30 seconds. A missing URL or secret is demo/configuration mode: nothing is sent or saved as a sent viewing request.

### Create the Make scenario

1. In Make, create a scenario and add **Webhooks > Custom webhook**. Create a webhook, copy its URL, and use **Run once** while sending a test event so Make can detect the fields.
2. Add a filter between the webhook and the next module. Require `secret` **Equal to** your chosen secret value. Requests that do not match stop here. Do not put that value in a public document or expose it in Telegram.
3. Add a **Router** after the filter.
4. On route one, add **Google Sheets > Add a row**, select the spreadsheet and worksheet, and map the fields below.
5. On route two, add **Telegram Bot > Send a text message** and select your bot/chat. Map the event fields into the message.
6. Turn the scenario on. The router sends each accepted request to both routes.

Use these Google Sheet column headings in row 1, in this order:

```text
type, listingId, listingTitle, area, rent, name, phone, preferredDate, preferredTime, message, submittedAt, pageUrl
```

Map `secret` only to the filter; do not store it in the sheet or include it in Telegram.

Telegram message template:

```text
New {{type}}: {{listingTitle}} ({{area}}) from {{name}}, {{phone}}. Rent: KES {{rent}}. Preferred: {{preferredDate}} {{preferredTime}}. Message: {{message}}
```

### Test the webhook

In PowerShell, replace the URL and secret placeholders with your Make values:

```powershell
curl.exe --request POST "https://hook.example.make.com/your-webhook-id" `
  --header "Content-Type: application/json" `
  --data-raw '{"type":"viewing_request","listingId":"room-123","listingTitle":"Example bedsitter","area":"Mwembe","rent":6500,"name":"Test Student","phone":"0712 345 678","preferredDate":"2026-12-22","preferredTime":"14:00","message":"Test request","submittedAt":"2026-12-20T10:00:00.000Z","pageUrl":"https://houselets.example/room/123","secret":"replace-with-your-secret"}'
```

### Configure Cloudflare Pages

In **Workers & Pages > your Pages project > Settings > Environment variables**, add `VITE_WEBHOOK_URL` and `VITE_WEBHOOK_SECRET` for the environments you use (Production and Preview). Save the settings and redeploy; Vite embeds `VITE_` variables at build time.

**Security note:** Anything with a `VITE_` prefix is included in frontend code and can be seen by visitors. The Make filter is a basic check, not a way to keep this secret from users. Limit abuse with Make scenario controls/rate limits and monitoring. For stronger protection, move webhook calls behind a Cloudflare Pages Function or another server-side endpoint that keeps the secret off the client and applies rate limiting.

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
