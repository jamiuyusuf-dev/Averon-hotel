# AVERON Hotel & Suites

A full hotel website: animated 3D hero, rooms, live availability, online booking, guest booking lookup and cancellation, gallery, contact form and an admin dashboard. **No packages to install.** It only needs Node.js 22.13 or newer. Payments use Paystack, email uses Brevo, the database is Turso (or a local SQLite file on your computer).

## Run it (VS Code)
1. Open this folder in VS Code (File > Open Folder).
2. Copy `.env.example` to `.env`. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD`, then the Paystack and Brevo keys.
3. Open the terminal and run: `npm start`  (or `npm run dev` to auto-restart while editing)
4. Visit http://localhost:3000  ·  Admin: http://localhost:3000/admin

Run the tests with `npm test` (`TEST_TURSO=1 npm test` runs them through the Turso client against a stand-in).

## What is where
- `public/` the website (HTML, `css/style.css`, `js/`). `js/hero3d.js` is the Three.js hero.
- `backend/server.js` the server and API. `backend/content.js` hotel name, address, rooms, FAQ and sample reviews.
- `backend/db.js` database, `paystack.js` payments, `mail.js` emails, `auth.js` staff accounts.
- `data/averon.db` local database, created on first run when Turso is not set.

## Make it yours
- Edit `backend/content.js` (name, address, phone, rooms, prices, FAQ). Rooms are copied into the database on first run; to re-load them, delete `data/averon.db` (or the `rooms` table in Turso). Later, change prices and room counts in Admin > Rooms & rates.
- Replace the sample reviews in `content.js` with real ones before launch.
- Photos: the site currently uses free Unsplash photos as placeholders (list and photographer credits in `public/js/photos-remote.js`; they need internet). To use your own photo for any slot, add a file with the name in `public/images/SHOT-LIST.md`. Your file wins over the Unsplash one. To swap an Unsplash photo, change its `photo-…` id in `photos-remote.js`.
- Colours and fonts are variables at the top of `public/css/style.css`.

## Set up the services
1. **Paystack:** Dashboard > Settings > API Keys & Webhooks. Copy the **test secret key** into `PAYSTACK_SECRET_KEY`. After deploying, set the test webhook URL to `https://YOUR-SITE/api/paystack/webhook`. If you generate a webhook signing secret, put it in `PAYSTACK_WEBHOOK_SECRET`. Pay with the test cards listed in Paystack's documentation. Going live: swap in the `sk_live_` key and set the live webhook URL too.
2. **Turso:** `turso db create averon`, then `turso db show averon --url` and `turso db tokens create averon`.
3. **Brevo:** verify a sender, create an API key (not an SMTP key), set `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `HOTEL_EMAIL`. If Brevo restricts API access by IP address, allow your host.

## How booking works
The server calculates the price and checks the room is free in the same database statement that saves the booking, so the last room cannot be sold twice. With Paystack on, an unpaid room is held for `HOLD_MINUTES`; a successful payment confirms it automatically. The server verifies every payment with Paystack. Cancelling a paid booking marks it **Refund due**: send the refund from Paystack, then mark it refunded in Admin. Guest and hotel get emails on booking, confirmation and cancellation.

## Guest accounts (sign up and sign in)
Guests can create an account at `/signup` and sign in at `/login`. `/account` shows their bookings, with a **Pay with Paystack** button for unpaid ones and a cancel button. Passwords are hashed with scrypt and sessions last 30 days. Signing in fills in the booking form automatically. Guests can still book without an account.

## Paying with Paystack
After a guest presses **Confirm reservation**, the site shows the booking and sends them straight to Paystack's checkout page. Put your key in `.env` as `PAYSTACK_SECRET_KEY` (Paystack dashboard > Settings > API Keys & Webhooks; use the `sk_test_` key for the demo). Without a key the site falls back to bank transfer details.

## Staff accounts
The first owner comes from `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Owners invite others in Admin > Staff. Staff handle bookings and messages; owners also change rates, manage accounts, mark refunds and see login history. Five wrong passwords lock an account for 15 minutes. The IP address in login history is what the request reported, so treat it as a hint.

## Go live on Render
1. Push this folder to a GitHub repository (`.env` is ignored).
2. Render > New > Blueprint > pick the repository. Fill in the values from `.env.example`; set `SITE_URL` to your `https://` address.
3. Add your domain under the service's Settings > Custom Domains and follow the DNS records shown. Render provides HTTPS. Update `SITE_URL` and the Paystack webhook URL to the new domain.

## Before real guests
- Real address, phone, email, prices, reviews and photos (see "Make it yours").
- Live Paystack keys, a Brevo sender on your own domain, a privacy policy and written refund terms.
