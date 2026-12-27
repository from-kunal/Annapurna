# Annapurna 2.0 Architecture

## What this project does

Annapurna helps food businesses share food that might otherwise go to waste.
The app supports two kinds of business accounts:

- **Retail sellers:** shopkeepers and grocery stores can post discounted food
  for customers or donate it to NGOs.
- **Event donors:** hotels, restaurants, and party venues can post donations
  of safe, unserved event food. They must provide preparation and storage
  details.

NGOs browse available donations and claim a whole listing. Customers browse
discounted sale offers. Sellers can review their listings and see who claimed
a donation. Account registration includes email verification, and users can
request password resets.

## System overview

```mermaid
flowchart LR
  User[Customer, seller, event donor, or NGO]
  React[React + Vite frontend]
  Redux[Redux Toolkit auth state]
  Context[Theme context]
  Axios[Axios API client]
  Express[Express API]
  Controllers[Controllers]
  Mongo[(MongoDB)]
  SMTP[Gmail SMTP or OAuth2]

  User --> React
  React --> Redux
  React --> Context
  React --> Axios
  Axios --> Express
  Express --> Controllers
  Controllers --> Mongo
  Controllers --> SMTP
```

The browser talks to the Express API; it never connects to MongoDB directly.
The frontend and backend are separate npm projects in `frontend/` and
`backend/`.

## Frontend

The frontend is a React 18 single-page app built with Vite.

- **`frontend/src/main.jsx`** mounts React Redux, the theme provider, and
  browser routing.
- **`frontend/src/App.jsx`** defines the routes. On startup, it asks the API
  for the current profile when a saved token exists.
- **`frontend/src/store/`** contains the Redux Toolkit store and auth slice.
  Redux is currently used for authentication, while listing and dashboard
  data is held in page component state.
- **`frontend/src/context/ThemeContext.jsx`** provides light/dark theme state
  and saves the selection in local storage.
- **`frontend/src/api/axios.js`** is the shared Axios client. It adds the
  bearer token saved as `annapurna_token`.
- **`frontend/src/pages/`** contains screens such as the home page, dashboard,
  claims, login, registration, verification, and password reset.
- **`frontend/src/components/`** contains reusable navigation, route
  protection, and listing-related UI.

The usual page data flow is: a page calls the shared API client, stores the
response in component state, and React renders the updated view. Authentication
uses Redux async thunks.

## Backend

The backend is an Express API using MongoDB through Mongoose.

- **`backend/src/server.js`** loads environment variables, connects to
  MongoDB, and starts the HTTP server only after the connection succeeds.
- **`backend/src/app.js`** configures CORS, JSON parsing, cookies, health
  checks, route mounts, 404 responses, and the central error handler.
- **`backend/src/routes/`** maps HTTP endpoints to middleware and controller
  functions.
- **`backend/src/controllers/`** implements authentication and food-listing
  behavior.
- **`backend/src/middleware/auth.js`** validates bearer JWTs, verifies the
  account is active, and checks its session version.
- **`backend/src/models/`** defines the MongoDB `User` and `FoodListing`
  schemas.
- **`backend/src/utils/`** contains email sending and the async route wrapper.

The server is the authority for authentication and permissions. Frontend route
protection improves navigation but is not a security boundary.

## Main data model

### User

`User` stores a person's name and email, hashed password, account role,
organization and contact details, email-verification state, password-reset
state, and a session version used to invalidate old tokens.

Passwords are hashed by a Mongoose save hook. Verification and password-reset
codes are stored as hashes with expiration times, not as plain text.

### FoodListing

`FoodListing` stores the food name/category, quantity/unit, expiry date,
donor/seller details, listing type, and status. Event donations can also
include preparation time, storage notes, and confirmation that the food is
unserved.

The listing itself records a donation claim using `claimedBy` and `claimedAt`;
there is no separate claim collection in this version. The model also stores
the status and count of NGO email notifications.

## Typical flows

### Register and sign in

1. The frontend posts registration details to `/api/auth/register`.
2. The backend validates the role and details, hashes the password, and emails
   a short-lived verification code.
3. The user submits the code to `/api/auth/verify-email`.
4. After verification, login returns a JWT and public user details.
5. The frontend saves the token in local storage; Axios attaches it to future
   requests.
6. `/api/auth/me` refreshes the profile when the app starts. A session-version
   change lets the backend invalidate tokens after “log out all.”

Password reset uses `/api/auth/forgot-password` and
`/api/auth/reset-password`.

### Post a donation

1. A permitted seller submits a listing to `POST /api/listings`.
2. The server validates the role and listing-specific requirements, then saves
   the listing.
3. For donations, the server emails verified NGO accounts and stores the
   notification result on the listing.
4. The response includes both the listing and notification status. A failed
   email does not mean the listing itself failed; the seller can retry through
   `POST /api/listings/:id/notify-ngos`.

Hotels, restaurants, and party venues can only donate. Their donations require
a preparation time in the past, storage details, and an explicit
“unserved” confirmation. Retail sellers can sell or donate; their food must
have at least two months remaining before expiry.

### Claim a donation

1. NGOs load `GET /api/listings/donations`.
2. Claiming uses a conditional database update: the listing must still be
   available and unexpired.
3. A successful claim sets the listing to `claimed` and records the NGO and
   claim time. The atomic condition prevents two NGOs from claiming the same
   donation simultaneously.
4. `GET /api/listings/claimed` shows claimed donations for the NGO's
   organization, and the seller's `GET /api/listings/mine` response includes
   claimant details.

### Browse sale listings

Customers load `GET /api/listings/sales`. A sale listing includes its MRP,
50%-discounted price, quantity, and expiry. The current listing routes expose
the sale feed; donation claiming is the implemented claim action.

## Donation email behavior

When a donation is posted, the backend selects accounts with role `ngo` and
`isVerified: true`. This version does not filter recipients by city or
distance. Recipient email addresses are sent as BCC in batches of up to 40.
The email includes food details, expiry, donor contact information, and any
event preparation/storage notes.

Notification state is saved on the listing: `pending`, `sent`, `failed`,
`no_recipients`, or `not_applicable`. Sellers can retry notifications for
their donation listings. Email configuration supports Gmail OAuth2 or regular
SMTP credentials; see `backend/.env.example`. Use an App Password for the
SMTP fallback, never a personal Google account password.

## API route map

All routes are mounted under `/api`.

| Route group | Main endpoints |
|---|---|
| `/auth` | Register, verify/resend code, login, profile, forgot/reset password, log out all sessions |
| `/listings` | Create listing, list sales/donations, list claimed donations, claim donation, view seller listings, retry NGO alerts |
| `/health` | API health check |

`backend/src/routes/` defines the precise methods and paths. Authentication
uses a bearer JWT in the `Authorization` header.

## Repository map

```text
Anapurna2.0/
├── ARCHITECTURE.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── app.js
│       ├── server.js
│       ├── config/       MongoDB connection
│       ├── controllers/  Authentication and listing behavior
│       ├── middleware/   JWT authentication
│       ├── models/       User and FoodListing schemas
│       ├── routes/       Express route definitions
│       └── utils/        Email and async route helper
└── frontend/
    ├── .env.example
    ├── package.json
    └── src/
        ├── api/          Axios client
        ├── components/   Reusable interface
        ├── context/      Theme context
        ├── pages/        Application screens
        └── store/        Redux store and auth slice
```

## Running locally

Install dependencies in each project:

```bash
cd backend
npm install
npm run dev
```

In another terminal:

```bash
cd frontend
npm install
npm run dev
```

The frontend defaults to `http://localhost:5000/api`; set `VITE_API_URL` in
`frontend/.env` if the API runs elsewhere. Configure `backend/.env` from
`backend/.env.example` with `MONGO_URI`, `JWT_SECRET`, the allowed client
origin, and email settings. Keep real credentials out of Git.
