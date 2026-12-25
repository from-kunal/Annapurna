# Annapurna — Food Bridge · Sudurpashchim

A surplus-food rescue platform for **Sudurpashchim province, Nepal**.
Restaurants, hotels and canteens post surplus food; verified NGOs claim it and
collect it within a pickup window. An admin dashboard tracks the impact.

This repository contains the **frontend** (React + Vite), a **complete
in-browser mock backend**, and an **Express + MongoDB API** under `src/`.

```text
src/
├── client/   # React frontend and MSW mock
└── server/   # Express and MongoDB API
```

---

## Quick start

From the repo root:

```bash
npm run setup     # install both workspaces
npm run dev
```

Open http://localhost:5173. The app starts with the mock backend enabled
(`VITE_USE_MOCK=true`), so no database or API is required.
Mock registration shows a demo verification code on the verification page.
Real API registration sends the code through Gmail SMTP; configure a Google
App Password in `src/server/.env`.

The root `package.json` uses npm workspaces for both applications:

| Root command | Runs |
|---|---|
| `npm run dev` | Start `src/client` with Vite |
| `npm run dev:server` | Start `src/server` with Node watch mode |
| `npm run seed` | Seed MongoDB with demo accounts and listings |
| `npm run build` | Build `src/client` |
| `npm run test:mock` | Run mock contract assertions |
| `npm run test:api` | Run contract assertions against a live API |
| `npm run mock:init` | Regenerate the `src/client` MSW worker |

### Demo accounts (password `password123`)

| Role | Email |
|---|---|
| NGO | `sahara@annapurna.np` |
| Donor | `hotel@annapurna.np` |
| Admin | `admin@annapurna.np` |

---

## Screens

1. **Landing** — hero, impact strip, three-step explainer.
2. **NGO live feed** — city switcher, category chips with counts, search, sort,
   live pickup countdowns, one-tap claim.
3. **NGO my claims** — pending / completed / cancelled, donor contact and
   pickup window.
4. **Donor my listings** — status-tracked rows, confirm pickup, cancel.
5. **Donor add food** — full form with a live NGO-card preview.
6. **Admin impact** — KPIs, 7-day bar chart, category doughnut, top donors,
   posted/rescued donor rankings, recent activity, CSV export.
7. **Public donor rankings** — all-time portions posted and rescued, plus each
   donor's private rank card on My Listings.
8. **Auth** — login and role-aware registration.

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server on :5173 |
| `npm run build` | Production build |
| `npm run preview` | Serve the production build |
| `npm run test:mock` | 59 API-contract assertions against the mock backend |
| `npm run test:api` | 59 API-contract assertions against a live API |
| `npm run mock:init` | Regenerate the MSW service worker |

---

## Connecting the real backend

Set `MONGO_URI`, `GMAIL_USER`, and `GMAIL_APP_PASSWORD` in
`src/server/.env`, then run:

```bash
npm run seed
npm run dev:server
```

Use `API_URL=http://localhost:5055/api npm run test:api` to run the contract
suite against a different live API base URL.

```bash
# src/client/.env
VITE_API_URL=http://localhost:5000/api
VITE_USE_MOCK=false
```

The full contract — endpoints, shapes, enums, status codes and the six stats
fields the dashboard needs — is in [`API.md`](./API.md).

If you are an agent or developer joining this repo, read
[`AGENTS.md`](./AGENTS.md) first: it has the folder map, conventions, handoff
checklist and demo script.

---

## Stack

React 19 · Vite 6 · Redux Toolkit · React Router 7 · Tailwind CSS 4 ·
Chart.js 4 · axios · MSW 2

Backend: Node · Express · MongoDB · Mongoose · JWT · bcrypt · Nodemailer (Gmail SMTP)

When a donor posts a food donation, the API emails email-verified NGOs in the
same city. Their addresses are BCC'd; sale listings do not trigger alerts.
“Nearby” currently means same city because the app does not collect location
coordinates. Gmail SMTP uses `GMAIL_USER` and a Google-generated
`GMAIL_APP_PASSWORD`; notification delivery status is returned with the
created listing, and a mail failure does not undo the donation.

---

## Deployment readiness

`render.yaml` prepares the Express API service on Render.

Before deploying:

1. Create a production MongoDB database and add its connection string.
2. Let Render generate a new `JWT_SECRET`; do not reuse the local value.
3. Set `CLIENT_ORIGIN` to the deployed frontend origin.
4. Set `GMAIL_USER` and `GMAIL_APP_PASSWORD` to the sender's Gmail address and
   Google-generated App Password. Do not use the account password.
5. Set `VITE_API_URL` to `https://<api-service>.onrender.com/api`.
6. Set `VITE_USE_MOCK=false`.
7. Deploy `annapurna-api`, then deploy `annapurna-client`.
8. Run `npm run seed` only when the production database should receive demo data.

No credentials or local `.env` files are stored in Git.

### GitHub Pages frontend with a Render API

The React frontend can instead be hosted on GitHub Pages while the Express API
remains on Render:

1. Deploy only `annapurna-api` from `render.yaml` on Render.
2. In GitHub, open **Settings → Pages** and set the source to **GitHub Actions**.
3. Under **Settings → Secrets and variables → Actions → Variables**, add
   `VITE_API_URL` with the full Render API URL, ending in `/api`.
4. Set the Render API's `CLIENT_ORIGIN` to `https://from-kunal.github.io`.
5. Run the **Deploy frontend to GitHub Pages** workflow, or push a commit to
   `main` after adding the variable.

The site URL is `https://from-kunal.github.io/Annapurna/`. GitHub Pages hosts
only the frontend; the API and MongoDB must remain on a backend/database host.
