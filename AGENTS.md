# AGENTS.md — Annapurna handoff

Read this first if you are a new agent or developer joining this repo.
`API.md` is the frozen frontend ↔ backend contract. This file explains what
already exists, how it works, and how to join your half to it without touching
the other half.

---

## 1. What this project is

**Annapurna** is a surplus-food rescue bridge for **Sudurpashchim province,
Nepal**. Restaurants, hotels and canteens post surplus food; verified NGOs
claim it and collect it within a pickup window. An admin dashboard tracks
meals saved.

The core loop is three states:

```
available ──(NGO claims)──► claimed ──(donor confirms pickup)──► picked_up
    │
    └──(pickupUntil passes)──► expired
```

Everything else in the UI is decoration around that loop.

### Current state (2026-11-28)

| Part | Status |
|---|---|
| `src/client/` — React frontend | **Complete and building** |
| Mock backend (MSW, in-browser) | **Complete, contract checks passing** |
| `src/server/` — Express + Mongo backend | **Implemented** — configure MongoDB and seed |
| Deployment | Not done |

The frontend is fully clickable today against the mock backend. Every screen,
role guard, state transition and chart works.

---

## 2. Ground rules

1. **Do not rename API fields.** `API.md` is the contract. The React code reads
   exact names (`pickupUntil`, `orgName`, `pickedUpAt`, `claim.ngo.orgName`, …).
2. **The client never talks to Mongo.** Only the Express API.
3. **Role enforcement is server-side.** Hiding a button is not security.
4. **`listing.status` is the single source of truth** for what a card shows.
5. **Times are ISO UTC on the wire, Asia/Kathmandu on screen.**
6. **No new dependencies without a reason.** The stack is deliberately the
   spec's stack: React, Vite, Redux Toolkit, React Router, Tailwind, Chart.js,
   axios.

---

## 3. Run it

```bash
npm run setup                 # install root and client dependencies
npm run dev                   # from the repo root -> http://localhost:5173
npm run dev:server            # from the repo root -> http://localhost:5000
npm run seed                  # seed the configured MongoDB
```

The root `package.json` uses npm workspaces for `src/client/` and `src/server/`, so `dev`, `dev:server`, `seed`, `build`,
`preview`, `test:mock`, `test:api` and `mock:init` work from the repo root.

The app boots with `VITE_USE_MOCK=true`, so MSW intercepts `/api/*` and serves
in-browser demo data. No database, no server needed.

```bash
npm run build        # production build (must stay green)
npm run test:mock    # API-contract assertions against the mock
npm run test:api     # API-contract assertions against a live API
npm run mock:init    # regenerate public/mockServiceWorker.js after msw upgrade
```

### Demo accounts (password `password123`)

| Role | Email | Sees |
|---|---|---|
| NGO | `sahara@annapurna.np` | Live feed, claims |
| Donor | `hotel@annapurna.np` | My listings, add food |
| Admin | `admin@annapurna.np` | Impact dashboard |

The login page has one-click buttons that fill these in.

---

## 4. Folder map

```
Annapurna/
├── API.md                    ← the contract (read before writing server code)
├── AGENTS.md                 ← this file
├── README.md
├── package.json              ← root scripts for client and backend
├── src/
│   ├── client/
│   │   ├── .env                  VITE_API_URL=/api, VITE_USE_MOCK=true
│   │   ├── public/mockServiceWorker.js
│   │   ├── scripts/
│   │   │   ├── smoke.mjs         contract assertions (runs against the mock)
│   │   │   └── run-smoke.mjs     esbuild wrapper so Node can run it
│   │   └── src/
        ├── api/
        │   ├── api.js        the ONLY axios instance + JWT interceptor
        │   └── mock/
        │       ├── handlers.js   all API endpoints, spec-shaped
        │       ├── db.js         in-memory DB, persisted to localStorage
        │       ├── seed.js       demo users/listings/claims
        │       └── token.js      fake JWT sign/verify
        ├── app/store.js      configureStore with 6 slices
        ├── features/
        │   ├── auth/authSlice.js        login, register, logout
        │   ├── listings/listingsSlice.js feed, mine, create, claim, complete, cancel
        │   ├── claims/claimsSlice.js     my claims
        │   ├── stats/statsSlice.js       impact stats
        │   ├── leaderboard/leaderboardSlice.js public + donor rankings
        │   └── ui/uiSlice.js             toasts
        ├── components/       Navbar, Brand, ListingCard, Charts, ProtectedRoute,
        │                     AuthLayout, Toast, EmptyState
        ├── lib/              constants, format (Nepal time), storage, useNow, useToast
        ├── pages/            Landing, Login, Register, Feed, MyClaims,
        │                     MyListings, AddListing, AdminDashboard,
        │                     Leaderboard, NotFound
        ├── App.jsx           all routes
        ├── main.jsx          MSW bootstrap + Provider + Router
        └── index.css         Tailwind v4 tokens + component classes
│   └── server/
│       ├── .env                  MONGO_URI, JWT_SECRET, JWT_EXPIRES_IN, PORT,
│       │                         CLIENT_ORIGIN
│       ├── server.js             Express entry point
│       ├── seed.js               demo users, listings and claims
│       └── src/
        ├── app.js
        ├── config/{db,env}.js
        ├── middleware/auth.js
        ├── models/{User,Listing,Claim}.js
        └── routes/{auth,listings,claims,stats,leaderboard}.js
```

---

## 5. How the frontend is wired

- **One axios instance** (`src/api/api.js`) with `baseURL = VITE_API_URL`
  (which includes `/api`) and a request interceptor that adds
  `Authorization: Bearer <token>` from `localStorage`.
- **Response interceptor**: on `401` from a non-auth endpoint it clears the
  session and redirects to `/login`. On `401` from `/auth/*` it lets the form
  show the error.
- **Redux Toolkit** holds server data. Components never call axios directly —
  they dispatch thunks from a slice. Keep it that way.
- **`ProtectedRoute`** is a layout route wrapping role-specific routes. It is a
  convenience, not a security boundary.
- **`useToast()`** (`src/lib/useToast.js`) is the standard way to show feedback.
- **Errors**: `apiMessage(error)` extracts `{ message }` from the API response.
- **`ListingCard`** is the only place the feed card markup lives; the Add Food
  page reuses it for a live preview.

### Adding a page (the pattern)

1. Add a thunk to the relevant slice (or a new slice).
2. Add the page under `src/pages/`.
3. Add the route in `App.jsx` inside the right `<ProtectedRoute role="…">`.
4. Add the nav link in `src/components/Navbar.jsx` (`LINKS`).
5. If the endpoint is new, add it to `API.md` **and** to the mock handlers.

---

## 6. The mock backend

- Runs in the browser via MSW. `main.jsx` starts the worker **before** React
  mounts, so the first render already has data.
- Data lives in `src/api/mock/db.js`, persisted to
  `localStorage['annapurna.mockdb.v1']`.
- It **re-seeds after 2 hours** (or on schema-version bump) so pickup
  countdowns are always live for a demo. User-created listings are lost on
  re-seed — that is intentional.
- To wipe it manually: DevTools → Application → Local Storage → delete
  `annapurna.mockdb.v1`, then reload.
- The mock enforces the same roles, status codes and error messages as the
  real server. If you change behaviour, change it in `handlers.js` **and**
  `API.md`, then run `npm run test:mock`.

### Switching to the real backend

1. Configure `src/server/.env`, then run `npm run seed`.
2. Start the backend with `npm run dev:server`.
3. In `src/client/.env`:
   ```
   VITE_API_URL=http://localhost:5000/api
   VITE_USE_MOCK=false
   ```
4. Restart `npm run dev`. No source changes are needed — that is the point of
   the contract.

---

## 7. What the backend must implement (checklist)

- [x] `POST /api/auth/register` — donor/ngo only, bcrypt, JWT `{ id, role }`
- [x] `POST /api/auth/login` — returns `{ token, user }`, no password field
- [x] `protect` + `role(...)` middleware
- [x] `User`, `Listing`, `Claim` models exactly as in `API.md` §5
- [x] `GET /api/listings` — NGO, available + not expired, `?city` `?category`
- [x] `POST /api/listings` — donor, validation order from `API.md` §6.4
- [x] `GET /api/listings/mine` — donor, with `claim.ngo` populated
- [x] `POST /api/listings/:id/claim` — NGO, atomic, `409` on double claim
- [x] `PATCH /api/listings/:id/complete` — owner only, sets `pickedUpAt`
- [x] `DELETE /api/listings/:id` — owner only, available only
- [x] `GET /api/claims/mine` — NGO, listing populated
- [x] `GET /api/stats` — public aggregate dashboard data, **including the six extra fields** in
      `API.md` §6.10
- [x] `GET /api/leaderboard` — public top-10 posted and rescued portions
- [x] `GET /api/leaderboard/mine` — donor-only personal rank outside the top 10
- [x] Lazy expiry sweep (`available` + `pickupUntil < now` → `expired`)
- [x] CORS for the configured client origin, `Authorization` allowed
- [x] `seed.js` with the same emails/names as `src/client/src/api/mock/seed.js`
- [ ] Run `npm run test:api` against the real API

The fastest path: read `src/client/src/api/mock/handlers.js`. It is a complete
reference implementation of every endpoint, including validation messages and
status codes. Port it to Express.

---

## 8. Deliberate decisions (do not “fix” these)

| Decision | Why |
|---|---|
| JavaScript + JSX, not TypeScript | Matches the original spec's file layout |
| Region = Dhangadhi, Sudurpashchim, Nepal | Explicit product decision; only Dhangadhi is served |
| No rating / distance on cards | Not in the schema; would need backend fields |
| No `/auth/me` | Session restored from `localStorage` |
| `VITE_API_URL` includes `/api` | So thunks read `/listings`, matching the spec's Redux example |
| `GET /listings` returns a bare array | Simpler; the slice assigns it directly to `feed` |
| Claim/complete return `{ listing, claim }` | Lets Redux update two slices from one response |
| Category filtering is client-side in the feed | Chip counts need the full city feed |
| Search is client-side | No `q` param in the contract |
| Landing impact numbers are static | The public impact dashboard uses aggregated stats; landing numbers remain marketing placeholders |
| Add Food is `/add-food`, not inline | Follows the original route table |
| “View receipt” dropped | No receipt model exists |
| Cancel only while `available` | Avoids deleting a listing an NGO has claimed |

---

## 9. Demo script (technical trace)

1. Log in as **Hotel Devotee** (`hotel@annapurna.np`).
2. `/add-food` → post “30 Dal Bhat Tarkari Sets”, cooked, 30 meals, 8–9 PM.
   → `POST /listings` → card appears under `/my-listings` as **Available**.
3. Log out, log in as **Sahara Sewa Samaj** (`sahara@annapurna.np`).
4. `/feed` → the listing is on top (soonest pickup) with a live countdown.
5. Click **Claim** → `POST /listings/:id/claim` → card vanishes instantly
   (Redux filters the feed) and the toast points to **My Claims**.
6. `/my-claims` → row shows donor name, phone, pickup window, **Pending**.
7. Log out, log back in as the donor → `/my-listings` shows **Claimed** with
   “🤝 Sahara Sewa Samaj · phone” and **Confirm Pickup**.
8. Click **Confirm Pickup** → `PATCH /listings/:id/complete` → row flips to
   **Picked Up** with “+30 meals added to your impact total”.
9. Log in as **Admin** → `/admin` → meals saved increased by 30, the 7-day bar
   chart, category doughnut, top donors and activity feed all update.
10. Export CSV → downloads the current impact snapshot.

---

## 10. Gotchas / troubleshooting

| Symptom | Cause / fix |
|---|---|
| Blank page, network errors | `public/mockServiceWorker.js` missing → `npm run mock:init` |
| Feed is empty | Mock DB seeded > 2 h ago and not re-seeded? Reload. Or the city has no live listings — switch city. |
| Login fails | Wrong password; mock password is `password123` |
| Times look wrong | UI renders Asia/Kathmandu; server must send ISO UTC |
| `npm run test:mock` fails with module not found | Run `npm run setup` from the repo root |
| Atlas connection fails | Verify the IP is whitelisted or use a temporary local MongoDB for verification |
| Live API is empty or unavailable | Run `npm run seed`, then `npm run dev:server` and set `API_URL` for `npm run test:api` |
| Tailwind class does nothing | Tokens live in `@theme` in `index.css`; use `bg-forest`, `text-saffron-dk`, etc. |
| StrictMode double fetch in dev | Expected; harmless GET duplication |
| Charts empty | `/stats` is missing `last7Days` / `byCategory` — see `API.md` §6.10 |

---

## 11. Open questions for the human

- The service location is confirmed as Dhangadhi only.
- Do we want Nepali-language copy, or English-only for the demo?
- Should the landing impact numbers be wired to a public, read-only stats
  endpoint later? (Currently static.)
- Phone/OTP verification for NGOs is out of scope — should it be mentioned on
  the landing page as “verified NGOs”?
