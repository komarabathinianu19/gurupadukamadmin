# Gurupadukam admin console

React + Vite site on the **same Firebase project** as the mobile app (keys are in `.env`). Shows a short premium brand splash (emblem + gold wordmark, pure CSS, no video) every time it opens; edit `SHOW_MS` in `src/Splash.tsx` to change how long. The emblem is `public/logo.png`.

## Test mode (default, free Firebase plan, no Blaze)
`VITE_TEST_MODE=true` in `.env`. Activate / Deactivate writes straight to Firestore, so no Cloud Functions are needed. It requires the **test rules** from the user-app project (`firestore.test.rules`, deployed with `npx firebase-tools deploy --only firestore`).

### One-time admin setup (about 3 minutes, all in the Firebase console)
1. **Authentication → Sign-in method → Email/Password → Enable → Save.**
2. **Authentication → Users → Add user**: enter an email and a password for yourself. Copy the **User UID** shown in the list.
3. **Firestore Database → Start collection** (or "Add collection") named `admins` → **Document ID: paste your User UID** → add one field, for example `enabled` (boolean) = `true` → Save.
4. Run the site (below) and sign in with that email and password.

## Run / publish
- `npm install && npm run dev` → http://localhost:5173
- `npm run deploy` publishes to Firebase Hosting (free; enable Hosting in the console first and run `npx firebase-tools login` once).

## Going live later
Set `VITE_TEST_MODE=false`, deploy the production rules + Cloud Functions from the user-app project (Blaze plan), and create the admin with `functions/scripts/set-admin.mjs` as described there.

## Support tickets
Sidebar -> **Support** lists every ticket raised in the app (devotees and purohits) with its ticket ID, sender, topic and status, updating live; the sidebar badge shows how many are open.
Open a ticket to read the problem, view the attached proof picture, and write a **solution**. The user is notified in the app and either confirms it is solved (ticket closes) or sends it back (it shows again under "Open" as reopened). You can also **close** a ticket yourself with an optional note.
Needs the latest Firestore rules from the user-app project: `npx firebase-tools deploy --only firestore`.

## Dashboard and account management
- **Dashboard** (first page): live statistics. People (devotees, purohits, merchants, products, deactivated accounts), Money (platform earnings, registration fees, booking fees kept / on hold / refunded, wallet balances, marketplace sales, delivery charges), bookings and orders (counts, in progress, cancelled), a 30-day activity chart (bookings, orders, sign-ups), status breakdowns, top services / purohits / shops, purohits by city, and a "Needs attention" list.
- **Deactivate / reactivate** devotees, purohits and merchants from their pages (button on every row). A written reason is required to deactivate (quick-pick reasons are offered) and is saved in the `adminAudit` log and on the account.
  - Devotee: cannot book or order, and the app shows an "Account deactivated" screen with the reason.
  - Purohit: removed from the devotee app and locked out of the dashboard.
  - Merchant: shop hidden from the Marketplace (via a public `blockedMerchants` marker), no new orders, merchant app shows the restricted screen.
  - Re-activating a purohit or merchant needs the ₹1 registration payment to be verified.
- **Merchants** and **Orders** pages are new; **Payments** now has a Booking fees tab.
- Needs the latest Firestore rules: paste `FULL_FIRESTORE_RULES_PASTE_THIS.txt` in Firebase > Firestore > Rules > Publish.
- Production note: in production mode only purohit deactivation has a Cloud Function (`adminSetPurohitStatus`); add matching functions for devotees and merchants before switching `VITE_TEST_MODE` to false.

## Posters (Home banners and Events & Festivals)
- **Posters** page: upload as many pictures as you like for the Home slider ("Home banners", best 1280 x 720) and the "Events & Festivals" strip (best 1000 x 620). Pictures are resized and compressed in the browser, so any photo works. Choose "Fill (crop edges)" or "Show whole picture".
- Each poster can be reordered (Earlier / Later), hidden or shown, edited (replace the picture, title, tap action) or deleted. A tap can do nothing, open the Marketplace, open Explore, or open a web link.
- The user app shows them live. If no poster is active for a place, the app falls back to its built-in pictures.
- Needs the latest Firestore rules (adds the `posters` collection; only admins can write, everyone can read).
