# Annapurna — Frontend ↔ Backend API Contract

**Status: frozen.** This is the exact contract the React client in `src/client/` is
written against. If the Express server matches this document, the two halves
join with zero frontend changes. If a field is renamed or a shape changes, the
frontend breaks — so treat this file as the source of truth, not the original
architecture notes.

- Audience: the backend developer (and any agent joining the repo).
- Region: **Sudurpashchim province, Nepal** only.
- Stack assumed: Node + Express + Mongoose + JWT, MongoDB Atlas.
- Mock implementation of every endpoint lives in
  `src/client/src/api/mock/handlers.js` and is verified by `npm run test:mock`
  (59 checks). Use it as executable documentation.

---

## 1. Base URL and prefix

The client's axios instance is created once in `src/client/src/api/api.js`:

```js
axios.create({ baseURL: import.meta.env.VITE_API_URL })
```

Every call is written as a resource path (`/auth/login`, `/listings`, …).
Therefore **`VITE_API_URL` must include the `/api` prefix**:

| Environment | `VITE_API_URL` |
|---|---|
| Mock backend (MSW) | `/api` |
| Local Express | `http://localhost:5000/api` |
| Render | `https://annapurna-api.onrender.com/api` |

All endpoints below are relative to that base. CORS must allow the Vercel
origin and send `Authorization`.

---

## 2. Authentication

`POST /auth/login` and `POST /auth/verify-email` return:

```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "_id": "665f...",
    "name": "Priya Chaudhary",
    "email": "sahara@annapurna.np",
    "role": "ngo",
    "orgName": "Sahara Sewa Samaj",
    "city": "Dhangadhi",
    "phone": "+977-9812345678",
    "createdAt": "2026-08-01T09:00:00.000Z",
    "updatedAt": "2026-08-01T09:00:00.000Z"
  }
}
```

Rules:

- `user` **must never contain `password`** (the mock strips it; do the same).
- The JWT payload must be `{ id, role }` (the mock uses `{ id, role, exp }`).
  The client never reads the payload; only the server does.
- The client stores the token and user in `localStorage` (`token`, `user`) and
  sends `Authorization: Bearer <token>` on every request.
- There is **no** `GET /auth/me` in the contract. On refresh the client trusts
  the stored user object. Do not add a dependency on `/auth/me`.
- Missing/invalid token → `401 { "message": "Please log in" }` or
  `{ "message": "Session expired" }`.
- Wrong role → `403 { "message": "Not allowed" }`; unverified email also
  returns `403` at login.

Two middlewares, exactly as in the spec:

```js
const protect = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1]
  if (!token) return res.status(401).json({ message: 'Please log in' })
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET) // { id, role }
    next()
  } catch {
    res.status(401).json({ message: 'Session expired' })
  }
}
const role = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ message: 'Not allowed' })
```

---

## 3. Error format

Every non-2xx response is JSON with a single human-readable `message`:

```json
{ "message": "This listing has already been claimed" }
```

The client renders `error.response.data.message` directly in a red banner or
toast. Do not return `{ error: ... }`, arrays, or HTML.

| Status | Meaning |
|---|---|
| 400 | Validation failed / wrong state (expired, not claimed, bad window) |
| 401 | No token / invalid token |
| 403 | Authenticated but wrong role or not the owner |
| 404 | Resource not found |
| 409 | Conflict — listing already claimed, email already registered |
| 429 | Verification request cooldown or too many incorrect codes |
| 503 | Email delivery unavailable |
| 500 | Unexpected server error |

---

## 4. Enums (must match exactly)

```
users.role          donor | ngo | customer | supermarket | admin
listings.category   cooked | raw | packaged | bakery | dairy
listings.status     available | claimed | picked_up | expired | cancelled
claims.status       pending | completed | cancelled
listings.listingType donation | sale
listings.productCategory products | household
```

`listings.unit` is a free string. The UI offers: `meals`, `kg`, `packs`,
`pieces`, `litres`. Default is `meals`.

---

## 5. Object shapes

### PublicUser (used when populating `donor` / `ngo`)

Only these fields — the client renders `orgName`, `name`, `city`, `phone`:

```json
{
  "_id": "usr_donor_1",
  "name": "Bikash Joshi",
  "orgName": "Hotel Devotee",
  "city": "Dhangadhi",
  "phone": "+977-9800000002",
  "role": "donor"
}
```

### Listing

```json
{
  "_id": "lst_001",
  "title": "30 Dal Bhat Tarkari Sets",
  "description": "Freshly cooked dal, bhat, aloo tarkari and achar.",
  "category": "cooked",
  "quantity": 30,
  "unit": "meals",
  "pickupAddress": "Hospital Road, Dhangadhi-4, Kailali",
  "city": "Dhangadhi",
  "pickupFrom": "2026-11-28T14:35:00.000Z",
  "pickupUntil": "2026-11-28T15:35:00.000Z",
  "donor": "usr_donor_1",
  "status": "available",
  "listingType": "donation",
  "remainingQuantity": 30,
  "expiresAt": null,
  "productCategory": null,
  "productCondition": "",
  "imageUrl": "",
  "mrp": null,
  "salePrice": null,
  "createdAt": "2026-11-28T14:00:00.000Z",
  "updatedAt": "2026-11-28T14:00:00.000Z"
}
```

`pickupFrom` / `pickupUntil` are ISO-8601 UTC strings. The UI renders them in
`Asia/Kathmandu` (UTC+05:45), so send real instants, not `"8:00 PM"`.

### ListingWithDonor

A `Listing` with `donor` replaced by a `PublicUser` object:

```json
{ "...listing fields...", "donor": { "_id": "...", "orgName": "Hotel Devotee", "city": "Dhangadhi", "phone": "+977-9800000002", "name": "Bikash Joshi", "role": "donor" } }
```

### Claim

```json
{
  "_id": "clm_001",
  "listing": "lst_009",
  "ngo": "usr_ngo_1",
  "status": "pending",
  "quantity": 30,
  "donorConfirmed": false,
  "ngoConfirmed": false,
  "sellerConfirmed": false,
  "customerConfirmed": false,
  "pickedUpAt": null,
  "createdAt": "2026-11-28T14:40:00.000Z",
  "updatedAt": "2026-11-28T14:40:00.000Z"
}
```

`pickedUpAt` is `null` until the donor confirms pickup, then an ISO string.

### ClaimWithParticipant (used inside `/listings/mine`)

`Claim` + populated `ngo` or `customer` (`PublicUser`), depending on the
listing type.

---

## 6. Endpoints

### 6.1 `POST /auth/register` — public

Request:

```json
{
  "name": "Bikash Joshi",
  "email": "hotel@annapurna.np",
  "password": "password123",
  "role": "donor",
  "orgName": "Hotel Devotee",
  "city": "Dhangadhi",
  "phone": "+977-9800000002"
}
```

- `role` must be `donor`, `ngo`, `customer`, or `supermarket`. **`admin` must
  be rejected with 400** — admins are seeded, never self-registered.
- `password` min 6 characters, bcrypt-hashed before saving.
- `email` lowercased, unique.
- `role` may be `donor`, `ngo`, `customer`, or `supermarket`.
- Optional organisation field: `organizationType`. Verification flags are
  server-managed and ignored when sent by a public client.
- `orgName` — required in the client for kitchens and NGOs; optional for a
  donor posting one-off event surplus. It is the name shown on listing cards.
  If missing or blank, default it to `name` so an individual host can register
  without inventing an organisation name.
- `city` required.
- `phone` optional.

Responses: `201 { message, email }` (no session yet) · `400` validation ·
`409` email exists · `503` email delivery unavailable. A six-digit code is sent
through Gmail SMTP and expires after 15 minutes.

---

### 6.2 `POST /auth/login` — public

Request: `{ "email": "hotel@annapurna.np", "password": "password123" }`

Responses: `200 { token, user }` · `401 { "message": "Invalid email or password" }` ·
`403 { "message": "Please verify your email before logging in" }`.

### 6.2.1 `POST /auth/verify-email` — public

Request: `{ "email": "new@example.com", "code": "123456" }`.
The code is single-use, expires after 15 minutes, is stored hashed, and permits
at most five incorrect attempts before a new code is required.

Responses: `200 { token, user }` · `400` invalid or expired code · `429` too many
incorrect attempts. A successful
verification marks the user email verified and starts their session.

### 6.2.2 `POST /auth/resend-verification` — public

Request: `{ "email": "new@example.com" }`. Codes can be resent no more than once
per minute. Unknown addresses receive a generic success response.

Responses: `200 { message }` · `400` invalid email · `429` resend cooldown ·
`503` email delivery unavailable.

---

### 6.3 `GET /listings?city=Dhangadhi&category=cooked` — NGO and customer

Returns a **bare array** (not `{ listings: [...] }`).

NGOs receive available donations whose pickup window is open. Customers receive
available sale listings with stock remaining and an unexpired `expiresAt`.
Both feeds support optional `city` and `category` filters and populate the
donor.

- The response never includes `claimed`, `picked_up`, `expired` or `cancelled`
  rows.
- Sweep expired listings first so a stale row can never appear.
- `category=all` may be sent; treat it as “no filter”.
- Response items are `ListingWithDonor`.

> **Frontend note:** the feed page requests `?city=` only and filters by
> category in the browser, because the chip counts (`🍛 Cooked · 4`) need the
> full city feed. The `category` param must still work — other clients and the
> contract test use it.

---

### 6.4 `POST /listings` — donor or supermarket

Request:

```json
{
  "title": "30 Dal Bhat Tarkari Sets",
  "description": "Freshly cooked dal, bhat, aloo tarkari and achar.",
  "category": "cooked",
  "quantity": 30,
  "unit": "meals",
  "pickupAddress": "Hospital Road, Dhangadhi-4, Kailali",
  "city": "Dhangadhi",
  "pickupFrom": "2026-11-28T14:35:00.000Z",
  "pickupUntil": "2026-11-28T15:35:00.000Z"
}
```

Validation, in this order (return the first failure with 400):

1. `title` non-empty
2. `category` ∈ enum
3. `quantity` is a finite number > 0
4. `pickupAddress` non-empty
5. `city` non-empty
6. `pickupFrom` / `pickupUntil` parse as dates
7. `pickupUntil > pickupFrom`

`donor` is taken from `req.user.id` — never from the body.
`status` is forced to `available`. `unit` defaults to `meals`.

Response: `201 ListingWithDonor`. Donation responses include a `notification`
object:

```json
{
  "status": "sent",
  "recipientCount": 4,
  "sentCount": 4
}
```

Only email-verified users with role `ngo` and the exact same `city` as the
listing are notified; the app has no distance data, so same-city is its
definition of nearby. Sale listings do not send alerts. Recipients are BCC'd
to protect their email addresses. Notification status is `sent`, `partial`,
`failed`, or `no_recipients`; the mock uses `mocked` and never sends mail.
`sentCount` is the number accepted by the SMTP provider, not a guarantee of
inbox delivery. The listing is saved before email is attempted and remains
successful (`201`) if notification delivery fails.

Sale listings use `listingType: "sale"` (legacy aliases `mode` /
`listingMode` are accepted). Sellers must have role `supermarket` and a
verified organization. Sales require
`productCategory: "products" | "household"`, must not use the cooked category,
`mrp > 0`, `salePrice > 0`, and `salePrice <= 0.5 * mrp`.
`unit` defaults to `pieces` for sale listings and cannot be `meals`.
`expiresAt` must be at least tomorrow and no more than 90 days from now.

---

### 6.5 `GET /listings/mine` — donor or supermarket

Returns the caller's listings, newest first, with all associated claims
populated. `claim` remains as a compatibility alias for the newest claim;
`claims` is the authoritative array for sale reservations:

```json
[
  {
    "_id": "lst_009",
    "title": "60 Veg Chowmein Plates",
    "status": "claimed",
    "...": "...",
    "claim": {
      "_id": "clm_001",
      "listing": "lst_009",
      "status": "pending",
      "pickedUpAt": null,
      "createdAt": "2026-11-28T14:40:00.000Z",
      "ngo": {
        "_id": "usr_ngo_1",
        "name": "Priya Chaudhary",
        "orgName": "Sahara Sewa Samaj",
        "city": "Dhangadhi",
        "phone": "+977-9812345678",
        "role": "ngo"
      }
    },
    "claims": [
      {
        "_id": "clm_001",
        "listing": "lst_009",
        "status": "pending",
        "quantity": 2,
        "customer": {
          "_id": "usr_customer_1",
          "name": "Sita Sharma",
          "orgName": "Sita Sharma",
          "role": "customer"
        }
      }
    ]
  }
]
```

- `claim` is `null` and `claims` is empty when nobody has claimed the listing.
- For donations, the donor dashboard renders `claim.ngo` and confirms pickup
  when the listing is `claimed`. For sales, it renders each customer in
  `claims` and offers a separate confirmation for each pending reservation.

---

### 6.6 `POST /listings/:id/claim` — NGO or customer

Response: `200 { "listing": ListingWithDonor, "claim": Claim }`

Rules (all server-enforced):

- `404` if the listing does not exist.
- `400` if `status === 'expired'` or `pickupUntil < now`
  (`"This pickup window has already closed"`).
- `409` if `status !== 'available'`
  (`"This listing has already been claimed"`).
- Otherwise, atomically: set `listing.status = 'claimed'`, create a `claim`
  with `status: 'pending'` and `ngo = req.user.id`.
- Use `findOneAndUpdate({ _id, status: 'available' }, …)` (or a transaction)
  so two NGOs racing cannot both claim.

The client uses the returned `listing._id` to remove the card from the feed
instantly — no refetch.

For sale listings, customers claim with `{ "quantity": 2 }`. The claim must not
exceed `remainingQuantity`; successful claims atomically decrement stock.
Sale listings remain available while stock remains and become claimed at zero.
Each customer reservation is a separate pending claim and is shown in
`GET /listings/mine`.

### 6.6a `DELETE /claims/:id` — claimant only

Cancels a pending claim and restores `quantity` to sale stock. Donation claims
restore their listing to `available`. A claim cannot be cancelled after either
party has confirmed pickup.

---

### 6.7 `PATCH /listings/:id/complete` — pickup confirmation

Response: `200 { "listing": ListingWithDonor, "claim": Claim }`

For donations, the listing owner confirms pickup without a request body. For
sale reservations, the customer and seller each confirm the same reservation:

```json
{ "claimId": "clm_001" }
```

- A seller can confirm only claims on their own listing; a customer can confirm
  only their own reservation.
- Each sale reservation is completed independently once both confirmations
  arrive. Its `pickedUpAt` is set then.
- A sale listing stays `claimed` while stock is zero and any reservations are
  pending; it becomes `picked_up` only after all reserved stock is collected.
- Donation pickup is confirmed by the listing owner and sets the listing to
  `picked_up`.

---

### 6.8 `DELETE /listings/:id` — donor owner only

Response: `200 { "message": "Listing cancelled", "id": "lst_001" }`

Rules:

- `404` unknown listing.
- `403` not the owner.
- `400` if `status !== 'available'` or a sale listing has pending reservations.
- A sale listing with reservation history is closed with
  `status = 'cancelled'` and its history is retained. A listing without sale
  claim history is hard-deleted with any associated claims.

---

### 6.9 `GET /claims/mine` — NGO or customer

Returns the caller's claims, newest first, with the listing populated:

```json
[
  {
    "_id": "clm_002",
    "listing": {
      "_id": "lst_010",
      "title": "25 Veg Sandwich Packs",
      "quantity": 25,
      "unit": "meals",
      "city": "Dhangadhi",
      "pickupAddress": "Hospital Road, Dhangadhi-4, Kailali",
      "pickupFrom": "...",
      "pickupUntil": "...",
      "status": "picked_up",
      "donor": { "_id": "...", "orgName": "Hotel Devotee", "phone": "+977-...", "city": "Dhangadhi", "name": "Bikash Joshi", "role": "donor" }
    },
    "ngo": "usr_ngo_1",
    "status": "completed",
    "pickedUpAt": "2026-11-27T15:00:00.000Z",
    "createdAt": "...",
    "updatedAt": "..."
  }
]
```

`listing` may be `null` if it was deleted; the UI handles that row.

---

### 6.10 `GET /stats` — public

Returns aggregated impact data for the public impact dashboard. The endpoint
does not require authentication. Donor data is limited to public display fields;
never include email or phone.

```json
{
  "mealsSaved": 1248,
  "byCategory": [
    { "_id": "cooked", "meals": 474 },
    { "_id": "bakery", "meals": 274 },
    { "_id": "packaged", "meals": 224 },
    { "_id": "dairy", "meals": 150 },
    { "_id": "raw", "meals": 125 }
  ],
  "topDonors": [
    {
      "_id": "usr_donor_1",
      "meals": 312,
      "donor": {
        "_id": "usr_donor_1",
        "name": "Bikash Joshi",
        "orgName": "Hotel Devotee",
        "city": "Dhangadhi"
      }
    }
  ],
  "last7Days": [
    { "date": "2026-11-22", "meals": 18 },
    { "date": "2026-11-23", "meals": 35 },
    { "date": "2026-11-24", "meals": 30 },
    { "date": "2026-11-25", "meals": 20 },
    { "date": "2026-11-26", "meals": 50 },
    { "date": "2026-11-27", "meals": 25 },
    { "date": "2026-11-28", "meals": 60 }
  ],
  "activeListings": 8,
  "pickupsCompleted": 9,
  "totalDonors": 5,
  "totalNGOs": 3,
  "recentActivity": [
    {
      "id": "act_pick_clm_002",
      "type": "pickup",
      "message": "Sahara Sewa Samaj completed pickup — 25 meals, 25 Veg Sandwich Packs",
      "at": "2026-11-27T15:00:00.000Z"
    }
  ]
}
```

Field rules:

| Field | Rule |
|---|---|
| `mealsSaved` | `sum(listing.quantity)` over `status: 'picked_up'` |
| `byCategory` | same filter, grouped by `category`; `_id` is the enum string |
| `topDonors` | same filter, grouped by donor, top 5; `donor` contains only `_id`, `name`, `orgName`, `city` |
| `last7Days` | exactly 7 entries, oldest → newest, `date` = `YYYY-MM-DD` in **Asia/Kathmandu**, `meals` from completed claims |
| `activeListings` | count of `available` and `pickupUntil >= now` |
| `pickupsCompleted` | count of `picked_up` |
| `totalDonors` / `totalNGOs` | counts of users by role |
| `recentActivity` | newest 6 events, `type` ∈ `listing \| claim \| pickup \| expired \| cancelled` |

⚠️ The original architecture doc's aggregation returns `topDonors[].donor` as
an **array** because of `$lookup`. The client expects an **object** — add
`{ $unwind: '$donor' }` after the lookup, or map it in JS.

⚠️ `last7Days`, `activeListings`, `pickupsCompleted`, `totalDonors`,
`totalNGOs` and `recentActivity` are **additions required by the design**
(the original doc only listed `mealsSaved`, `byCategory`, `topDonors`). The
impact dashboard degrades gracefully if they are missing, but the charts and KPIs
will be empty — implement them.

### 6.11 `GET /leaderboard` — public

Returns the top 10 donors in two independent all-time rankings. Only
`unit: "meals"` listings count as portions; never add kilograms, packs, pieces
or litres together as though they were portions.

```json
{
  "topPosted": [
    {
      "rank": 1,
      "donor": {
        "_id": "usr_donor_1",
        "name": "Bikash Joshi",
        "orgName": "Hotel Devotee",
        "city": "Dhangadhi"
      },
      "portions": 120,
      "postings": 3
    }
  ],
  "topRescued": [
    {
      "rank": 1,
      "donor": {
        "_id": "usr_donor_1",
        "name": "Bikash Joshi",
        "orgName": "Hotel Devotee",
        "city": "Dhangadhi"
      },
      "portions": 80,
      "pickups": 2
    }
  ]
}
```

- `topPosted` sums meal portions across retained donor listings, regardless of
  status. Unclaimed cancellations are deleted; sale listings with reservation
  history remain retained with `status = 'cancelled'`.
- `topRescued` sums meal portions only for `picked_up` listings.
- Rank ties share the same rank; the next rank is skipped (`1, 1, 3`).
- Only public donor display fields may be returned. Never include email or
  phone numbers.

### 6.12 `GET /leaderboard/mine` — donor only

Returns the caller's all-time rank, including when they are outside the public
top 10:

```json
{
  "donorCount": 86,
  "posted": { "rank": 3, "portions": 120, "postings": 3 },
  "rescued": { "rank": 5, "portions": 80, "pickups": 2 }
}
```

`rank` is `null` until the donor has at least one qualifying meal portion.
Wrong role → `403`; missing/invalid token → `401`.

---

## 7. Status-code matrix

| Endpoint | 200/201 | 400 | 401 | 403 | 404 | 409 | 429 | 503 |
|---|---|---|---|---|---|---|---|---|
| `POST /auth/register` | 201 | ✓ | — | — | — | ✓ | — | ✓ |
| `POST /auth/login` | 200 | — | ✓ | ✓ (unverified email) | — | — | — | — |
| `POST /auth/verify-email` | 200 | ✓ | — | — | — | — | — | — |
| `POST /auth/resend-verification` | 200 | ✓ | — | — | — | — | ✓ | ✓ |
| `GET /listings` | 200 | — | ✓ | ✓ (other roles) | — | — |
| `POST /listings` | 201 | ✓ | ✓ | ✓ (other roles) | — | — |
| `GET /listings/mine` | 200 | — | ✓ | ✓ (other roles) | — | — |
| `POST /listings/:id/claim` | 200 | ✓ | ✓ | ✓ (other roles) | ✓ | ✓ |
| `PATCH /listings/:id/complete` | 200 | ✓ | ✓ | ✓ (other roles) | ✓ | — |
| `DELETE /listings/:id` | 200 | ✓ | ✓ | ✓ (other roles) | ✓ | — |
| `GET /claims/mine` | 200 | — | ✓ | ✓ (other roles) | — | — |
| `GET /stats` | 200 | — | — | — | — | — |
| `GET /leaderboard` | 200 | — | — | — | — | — |
| `GET /leaderboard/mine` | 200 | — | ✓ | ✓ | — | — |

---

## 8. Client call map (what calls what)

| Page / slice | Call |
|---|---|
| `pages/Login.jsx` | `POST /auth/login` |
| `pages/Register.jsx` | `POST /auth/register` |
| `pages/VerifyEmail.jsx` | `POST /auth/verify-email` · `POST /auth/resend-verification` |
| `pages/Feed.jsx` | `GET /listings?city=` · `POST /listings/:id/claim` |
| `pages/MyClaims.jsx` | `GET /claims/mine` · `PATCH /listings/:id/complete` · `DELETE /claims/:id` |
| `pages/MyListings.jsx` | `GET /listings/mine` · `PATCH /listings/:id/complete` · `DELETE /listings/:id` |
| `pages/AddListing.jsx` | `POST /listings` |
| `pages/AdminDashboard.jsx` (`/admin`, `/leaderboard`) | `GET /stats` · `GET /leaderboard` |
| `pages/Landing.jsx` | none (static marketing numbers) |
| `pages/MyListings.jsx` | `GET /leaderboard/mine` |

No other network calls exist. No direct Mongo, no sockets.

---

## 9. Dates, times and timezone

- Store and transport: ISO-8601 UTC (`2026-11-28T14:35:00.000Z`).
- Display: always `Asia/Kathmandu` (UTC+05:45). Helpers live in
  `src/client/src/lib/format.js`.
- `AddListing` builds the ISO strings from `<input type="time">` using
  `+05:45`, and rolls `pickupUntil` to the next day when the window crosses
  midnight.
- Expiry: `available` + `pickupUntil < now` → `expired`. The mock sweeps on
  every relevant request; the real server should do the same (lazy sweep) plus
  optionally a cron job.

---

## 10. Deliberate decisions / deviations from the original notes

1. **Region is Nepal (Sudurpashchim).** The only service location is Dhangadhi. `city` remains a free string in Mongo.
2. **Ratings and distances are gone.** The preview showed ⭐ 4.9 and “1.8 km”;
   the schema has neither `rating` nor coordinates, so the card does not show
   them. Do not add them to the contract without a design change.
3. **No `/api/auth/me`.** Session is restored from `localStorage`.
4. **`VITE_API_URL` includes `/api`.**
5. **`GET /listings` returns a bare array.**
6. **Claim/complete return `{ listing, claim }`** (the original Redux snippet
   read `data.listing` — that still works).
7. **`DELETE` returns `{ message, id }`**, not `204`.
8. **Stats additions** listed in §6.10.
9. **Search is client-side.** No `q` param; do not add one.
10. **Landing impact numbers are static.** The public impact dashboard uses
    aggregated `/stats` data; the landing page keeps its marketing placeholders.
11. **Add Food is its own route** (`/add-food`) per the original route table,
    not an inline form on the donor page.
12. **No receipt download.** The preview's “View receipt” button was dropped —
    there is no receipt model.
13. **Cancelling is only allowed while `available`.**

---

## 11. Environment variables

Backend (`src/server/.env`):

```
PORT=5000
MONGO_URI=mongodb+srv://...
JWT_SECRET=change-me
JWT_EXPIRES_IN=7d
CLIENT_ORIGIN=http://localhost:5173,https://your-app.vercel.app
```

Frontend (`src/client/.env`):

```
VITE_API_URL=http://localhost:5000/api
VITE_USE_MOCK=false
```

Deployment: Vercel (client) → Render (API) → Atlas M0. Set `VITE_API_URL` on
Vercel, `MONGO_URI` / `JWT_SECRET` / `JWT_EXPIRES_IN` / `CLIENT_ORIGIN` / `PORT` on Render, whitelist
`0.0.0.0/0` on Atlas for the hackathon.

---

## 12. Seed script requirements

Run `npm run seed` from the repo root, or `node seed.js` inside
`src/server/`. The seed should create:

- 1 admin (`admin@annapurna.np` / `password123`)
- 5 donors, 3 NGOs (same emails as the mock seed in
  `src/client/src/api/mock/seed.js`)
- ~12 available listings around Dhangadhi
- 1 claimed listing with a pending claim
- 8 completed pickups spread over the last 7 days (so the chart is non-empty)
- 1 expired listing

Copy the mock seed verbatim — it is already realistic and the demo script
depends on those names.

---

## 13. Verifying the contract

```bash
npm run test:mock     # 42 assertions against the MSW mock implementation
```

For the live Express API:

```bash
npm run seed
npm run dev:server
npm run test:api
```

Use `API_URL=http://localhost:5055/api npm run test:api` to override the API
base URL. If all 42 checks pass against the real server, the integration is
done.
