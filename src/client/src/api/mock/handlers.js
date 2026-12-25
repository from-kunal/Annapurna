// MSW handlers — a complete, spec-shaped implementation of the REST
// endpoints in API.md. Behaviour mirrors the Express controllers the backend
// dev will write, including status codes and error messages.

import { http, HttpResponse, delay } from 'msw'
import { db, save, newId } from './db'
import { sign, verify } from './token'
import { CATEGORIES } from '../../lib/constants'
import { nepalDateKey } from '../../lib/format'

const CATEGORY_VALUES = CATEGORIES.map((c) => c.value)
const LATENCY = 180

const json = (data, status = 200) => HttpResponse.json(data, { status })
const fail = (message, status) => HttpResponse.json({ message }, { status })
const nowIso = () => new Date().toISOString()

const safeUser = (u) => {
  if (!u) return null
  const {
    password,
    emailVerificationCode,
    emailVerificationExpiresAt,
    emailVerificationSentAt,
    emailVerificationAttempts,
    ...rest
  } = u
  // Contract guarantees both timestamps on every user payload.
  return { ...rest, updatedAt: rest.updatedAt || rest.createdAt }
}

const publicUser = (u) =>
  u
    ? {
        _id: u._id,
        name: u.name,
        orgName: u.orgName,
        city: u.city,
        phone: u.phone,
        role: u.role,
      }
    : null

const populateDonor = (listing) => ({
  ...listing,
  donor: publicUser(db.users.find((u) => u._id === listing.donor)),
})

/** Who is calling? Reads the bearer token exactly like `protect` middleware. */
function authenticate(request) {
  const header = request.headers.get('Authorization') || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return { error: fail('Please log in', 401) }

  const payload = verify(token)
  if (!payload) return { error: fail('Session expired', 401) }

  const user = db.users.find((u) => u._id === payload.id)
  if (!user) return { error: fail('Session expired', 401) }

  return { user }
}

/** `authenticate` + the role guard from the spec. */
function authorize(request, ...roles) {
  const { user, error } = authenticate(request)
  if (error) return { error }
  if (!roles.includes(user.role)) return { error: fail('Not allowed', 403) }
  return { user }
}

function listingWindowClosed(listing, now = Date.now()) {
  const sale = (listing.listingType || listing.mode || listing.listingMode) === 'sale'
  const deadline = sale ? listing.expiresAt || listing.expiry : listing.pickupUntil
  const timestamp = new Date(deadline).getTime()
  return !Number.isFinite(timestamp) || timestamp < now
}

/** available -> expired once the pickup window closes. */
function sweepExpired() {
  const now = Date.now()
  let changed = false
  for (const listing of db.listings) {
    const sale = (listing.listingType || listing.mode || listing.listingMode) === 'sale'
    if (
      listing.status === 'available' &&
      listingWindowClosed(listing, now)
    ) {
      listing.status = 'expired'
      listing.updatedAt = nowIso()
      changed = true
    }
  }
  if (changed) save()
}

function getLeaderboard() {
  const donors = db.users
    .filter((user) => user.role === 'donor')
    .map((user) => {
      const mealListings = db.listings.filter(
        (listing) => listing.donor === user._id && listing.unit === 'meals',
      )
      const rescuedListings = mealListings.filter(
        (listing) => listing.status === 'picked_up',
      )
      const publicDonor = {
        _id: user._id,
        name: user.name,
        orgName: user.orgName || user.name,
        city: user.city,
      }

      return {
        donor: publicDonor,
        posted: {
          portions: mealListings.reduce(
            (total, listing) => total + Number(listing.quantity || 0),
            0,
          ),
          postings: mealListings.length,
        },
        rescued: {
          portions: rescuedListings.reduce(
            (total, listing) => total + Number(listing.quantity || 0),
            0,
          ),
          pickups: rescuedListings.length,
        },
      }
    })

  const rankBy = (metric) => {
    const records = donors
      .filter((row) => row[metric].portions > 0)
      .sort(
        (a, b) =>
          b[metric].portions - a[metric].portions ||
          a.donor.orgName.localeCompare(b.donor.orgName),
      )

    let rank = 0
    let previousPortions = null
    return records.map((row, index) => {
      if (row[metric].portions !== previousPortions) rank = index + 1
      previousPortions = row[metric].portions
      return { rank, donor: row.donor, ...row[metric] }
    })
  }

  return {
    donorCount: donors.length,
    posted: rankBy('posted'),
    rescued: rankBy('rescued'),
  }
}

export const handlers = [
  // ── POST /api/auth/register ────────────────────────────────────────────
  http.post('/api/auth/register', async ({ request }) => {
    await delay(LATENCY)
    const body = await request.json().catch(() => ({}))

    const name = String(body.name || '').trim()
    const email = String(body.email || '').trim().toLowerCase()
    const password = String(body.password || '')
    const role = body.role
    const city = String(body.city || '').trim()
    const orgName = String(body.orgName || '').trim()
    const phone = String(body.phone || '').trim()
    const organizationType = String(body.organizationType || (role === 'supermarket' ? 'supermarket' : '')).trim()
    const organizationVerified = false
    const isVerifiedOrganization = false
    const emailVerified = false

    if (!name) return fail('Name is required', 400)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Enter a valid email address', 400)
    if (password.length < 6) return fail('Password must be at least 6 characters', 400)
    if (!['donor', 'ngo', 'customer', 'supermarket'].includes(role)) {
      return fail('Role must be donor, ngo, customer or supermarket', 400)
    }
    if (!city) return fail('City is required', 400)
    if (db.users.some((u) => u.email === email)) {
      return fail('An account with this email already exists', 409)
    }

    const verificationCode = String(Math.floor(100000 + Math.random() * 900000))
    const user = {
      _id: newId('usr'),
      name,
      email,
      password, // mock only — the real server bcrypt-hashes this
      role,
      orgName: orgName || name,
      city,
      phone,
      organizationType,
      organizationVerified,
      isVerifiedOrganization,
      emailVerified,
      emailVerificationCode: verificationCode,
      emailVerificationExpiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      emailVerificationSentAt: nowIso(),
      emailVerificationAttempts: 0,
      createdAt: nowIso(),
    }
    db.users.push(user)
    save()

    return json({
      message: 'Account created. Enter the demo code to verify your email.',
      email,
      demoVerificationCode: verificationCode,
    }, 201)
  }),

  // ── POST /api/auth/verify-email ────────────────────────────────────────
  http.post('/api/auth/verify-email', async ({ request }) => {
    await delay(LATENCY)
    const body = await request.json().catch(() => ({}))
    const email = String(body.email || '').trim().toLowerCase()
    const code = String(body.code || '').trim()
    const user = db.users.find((item) => item.email === email)

    if (
      !user ||
      user.emailVerified ||
      !user.emailVerificationExpiresAt ||
      new Date(user.emailVerificationExpiresAt).getTime() <= Date.now()
    ) {
      return fail('This verification code is invalid or expired', 400)
    }
    if ((user.emailVerificationAttempts || 0) >= 5) {
      return fail('Too many incorrect codes. Request a new verification code.', 429)
    }
    if (user.emailVerificationCode !== code) {
      user.emailVerificationAttempts = (user.emailVerificationAttempts || 0) + 1
      save()
      return user.emailVerificationAttempts >= 5
        ? fail('Too many incorrect codes. Request a new verification code.', 429)
        : fail('This verification code is invalid or expired', 400)
    }

    user.emailVerified = true
    delete user.emailVerificationCode
    delete user.emailVerificationExpiresAt
    delete user.emailVerificationSentAt
    delete user.emailVerificationAttempts
    save()
    return json({ token: sign(user), user: safeUser(user) })
  }),

  // ── POST /api/auth/resend-verification ─────────────────────────────────
  http.post('/api/auth/resend-verification', async ({ request }) => {
    await delay(LATENCY)
    const body = await request.json().catch(() => ({}))
    const email = String(body.email || '').trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return fail('Enter a valid email address', 400)
    }
    const user = db.users.find((item) => item.email === email)
    if (!user || user.emailVerified) {
      return json({ message: 'If that account needs verification, a code has been sent.' })
    }
    if (Date.now() - new Date(user.emailVerificationSentAt).getTime() < 60_000) {
      return fail('Please wait a minute before requesting another code.', 429)
    }

    const verificationCode = String(Math.floor(100000 + Math.random() * 900000))
    user.emailVerificationCode = verificationCode
    user.emailVerificationExpiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString()
    user.emailVerificationSentAt = nowIso()
    user.emailVerificationAttempts = 0
    save()
    return json({
      message: 'A new demo code is ready.',
      demoVerificationCode: verificationCode,
    })
  }),

  // ── POST /api/auth/login ───────────────────────────────────────────────
  http.post('/api/auth/login', async ({ request }) => {
    await delay(LATENCY)
    const body = await request.json().catch(() => ({}))
    const email = String(body.email || '').trim().toLowerCase()
    const password = String(body.password || '')

    const user = db.users.find((u) => u.email === email)
    if (!user || user.password !== password) {
      return fail('Invalid email or password', 401)
    }
    if (!user.emailVerified) {
      return fail('Please verify your email before logging in', 403)
    }

    return json({ token: sign(user), user: safeUser(user) })
  }),

  // ── GET /api/listings?city=X&category=Y ────────────────────────────────
  http.get('/api/listings', async ({ request }) => {
    await delay(LATENCY)
    const { user, error } = authorize(request, 'ngo', 'customer')
    if (error) return error

    sweepExpired()

    const url = new URL(request.url)
    const city = url.searchParams.get('city')
    const category = url.searchParams.get('category')
    const now = Date.now()

    let rows = db.listings.filter((l) => {
      if (l.status !== 'available') return false
      const sale = (l.listingType || l.mode || l.listingMode) === 'sale'
      if (user.role === 'customer') {
        return sale &&
          Number(l.remainingQuantity ?? l.quantity) > 0 &&
          new Date(l.expiresAt || l.expiry).getTime() >= now
      }
      return !sale && new Date(l.pickupUntil).getTime() >= now
    })
    if (city) rows = rows.filter((l) => l.city === city)
    if (category && category !== 'all') {
      rows = rows.filter((l) => l.category === category)
    }

    rows = [...rows].sort(
      (a, b) => new Date(a.pickupUntil) - new Date(b.pickupUntil),
    )

    return json(rows.map(populateDonor))
  }),

  // ── POST /api/listings ─────────────────────────────────────────────────
  http.post('/api/listings', async ({ request }) => {
    await delay(LATENCY)
    const { user, error } = authorize(request, 'donor', 'supermarket')
    if (error) return error

    const body = await request.json().catch(() => ({}))
    const title = String(body.title || '').trim()
    const description = String(body.description || '').trim()
    const category = body.category
    const quantity = Number(body.quantity)
    const mode = body.listingType || body.mode || body.listingMode || 'donation'
    const defaultUnit = mode === 'sale' ? 'pieces' : 'meals'
    const unit = String(body.unit || defaultUnit).trim() || defaultUnit
    const pickupAddress = String(body.pickupAddress || '').trim()
    const city = String(body.city || '').trim()
    const from = new Date(body.pickupFrom)
    const until = new Date(body.pickupUntil)
    const mrp = body.mrp === '' || body.mrp == null ? null : Number(body.mrp)
    const salePrice =
      body.salePrice === '' || body.salePrice == null ? null : Number(body.salePrice)
    const expiryDate = body.expiresAt || body.expiry
      ? new Date(body.expiresAt || body.expiry)
      : null
    const expiry = expiryDate && !Number.isNaN(expiryDate.getTime())
      ? expiryDate.toISOString()
      : null
    const remainingQuantity =
      body.remainingQuantity == null ? quantity : Number(body.remainingQuantity)
    const productCategory = body.productCategory || null
    const productCondition = String(body.productCondition || '').trim()
    const imageUrl = String(body.imageUrl || '').trim()

    if (!title) return fail('Title is required', 400)
    if (!CATEGORY_VALUES.includes(category)) return fail('Choose a valid category', 400)
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return fail('Quantity must be greater than 0', 400)
    }
    if (!pickupAddress) return fail('Pickup address is required', 400)
    if (!city) return fail('City is required', 400)
    if (Number.isNaN(from.getTime())) return fail('Pickup start time is invalid', 400)
    if (Number.isNaN(until.getTime())) return fail('Pickup end time is invalid', 400)
    if (until <= from) return fail('Pickup end must be after pickup start', 400)
    if (!['donation', 'sale'].includes(mode)) {
      return fail('Listing mode must be donation or sale', 400)
    }
    if (mode === 'sale' && (!Number.isFinite(mrp) || !Number.isFinite(salePrice))) {
      return fail('MRP and sale price are required for sale listings', 400)
    }
    if (mode === 'sale' && mrp <= 0) {
      return fail('MRP must be greater than 0', 400)
    }
    if (mode === 'sale' && salePrice <= 0) {
      return fail('Sale price must be greater than 0', 400)
    }
    if (!Number.isFinite(remainingQuantity) || remainingQuantity <= 0 || remainingQuantity > quantity) {
      return fail('Remaining quantity must be greater than 0 and not exceed quantity', 400)
    }
    if (expiry && Number.isNaN(new Date(expiry).getTime())) {
      return fail('Expiry date is invalid', 400)
    }
    if (mode === 'sale') {
      if (user.role !== 'supermarket') {
        return fail('Only supermarkets can create sale listings', 400)
      }
      if (!user.organizationVerified && !user.isVerifiedOrganization) {
        return fail('Only verified supermarkets can create sale listings', 400)
      }
      if (category === 'cooked') {
        return fail('Sales must be products or household items, not cooked food', 400)
      }
      if (unit.trim().toLowerCase() === 'meals') {
        return fail('Sale listings must use a product quantity unit, not meals', 400)
      }
      if (!['products', 'household'].includes(productCategory)) {
        return fail('Sales must be products or household items, not cooked food', 400)
      }
      if (salePrice > mrp * 0.5) {
        return fail('Sale price must be at most 50 percent of MRP', 400)
      }
      if (!expiry) return fail('Sale expiry date is required', 400)
      const expires = new Date(expiry).getTime()
      const now = Date.now()
      if (expires < now + 24 * 60 * 60 * 1000 || expires > now + 90 * 24 * 60 * 60 * 1000) {
        return fail('Sale expiry must be from tomorrow through 90 days', 400)
      }
    }

    const listing = {
      _id: newId('lst'),
      title,
      description,
      category,
      quantity,
      unit,
      pickupAddress,
      city,
      pickupFrom: from.toISOString(),
      pickupUntil: until.toISOString(),
      mode,
      listingMode: mode,
      listingType: mode,
      mrp,
      salePrice,
      expiry,
      expiresAt: expiry,
      productCategory,
      productCondition,
      imageUrl,
      remainingQuantity,
      donor: user._id,
      status: 'available',
      createdAt: nowIso(),
      updatedAt: nowIso(),
    }
    db.listings.unshift(listing)
    save()

    const response = populateDonor(listing)
    if (mode === 'donation') {
      response.notification = {
        status: 'mocked',
        recipientCount: db.users.filter(
          (candidate) =>
            candidate.role === 'ngo' &&
            candidate.city === listing.city &&
            candidate.emailVerified,
        ).length,
        sentCount: 0,
      }
    }
    return json(response, 201)
  }),

  // ── GET /api/listings/mine ─────────────────────────────────────────────
  http.get('/api/listings/mine', async ({ request }) => {
    await delay(LATENCY)
    const { user, error } = authorize(request, 'donor', 'supermarket')
    if (error) return error

    sweepExpired()

    const rows = db.listings
      .filter((l) => l.donor === user._id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((listing) => {
        const claims = db.claims
          .filter((c) => c.listing === listing._id)
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
          .map((claim) => ({
            ...claim,
            ngo: publicUser(db.users.find((u) => u._id === claim.ngo)),
            customer: publicUser(db.users.find((u) => u._id === claim.customer)),
          }))
        return {
          ...listing,
          claim: claims[0] || null,
          claims,
        }
      })

    return json(rows)
  }),

  // ── POST /api/listings/:id/claim ───────────────────────────────────────
  http.post('/api/listings/:id/claim', async ({ request, params }) => {
    await delay(LATENCY)
    const { user, error } = authorize(request, 'ngo', 'customer')
    if (error) return error
    const body = await request.json().catch(() => ({}))

    sweepExpired()
    const listing = db.listings.find((l) => l._id === params.id)
    if (!listing) return fail('Listing not found', 404)
    if (listing.status === 'expired') {
      return fail('This pickup window has already closed', 400)
    }
    if (listing.status !== 'available') {
      return fail('This listing has already been claimed', 409)
    }
    const sale = (listing.listingType || listing.mode || listing.listingMode) === 'sale'
    if (sale && user.role !== 'customer') {
      return fail('Only customers can claim sale listings', 403)
    }
    if (!sale && user.role !== 'ngo') {
      return fail('Only NGOs can claim donation listings', 403)
    }
    const available = Number(listing.remainingQuantity ?? listing.quantity)
    const quantity = body.quantity == null ? available : Number(body.quantity)
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return fail('Claim quantity must be greater than 0', 400)
    }
    if (quantity > available) {
      return fail('Claim quantity exceeds remaining stock', 400)
    }

    listing.remainingQuantity = available - quantity
    listing.status = listing.remainingQuantity <= 0 ? 'claimed' : 'available'
    listing.updatedAt = nowIso()

    const claim = {
      _id: newId('clm'),
      listing: listing._id,
      ngo: user.role === 'ngo' ? user._id : null,
      customer: user.role === 'customer' ? user._id : null,
      claimant: user._id,
      quantity,
      status: 'pending',
      donorConfirmed: false,
      ngoConfirmed: false,
      sellerConfirmed: false,
      customerConfirmed: false,
      pickedUpAt: null,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    }
    db.claims.unshift(claim)
    save()

    return json({ listing: populateDonor(listing), claim })
  }),

  // ── PATCH /api/listings/:id/complete ───────────────────────────────────
  http.patch('/api/listings/:id/complete', async ({ request, params }) => {
    await delay(LATENCY)
    const { user, error } = authorize(request, 'donor', 'supermarket', 'ngo', 'customer')
    if (error) return error
    const body = await request.json().catch(() => ({}))

    const listing = db.listings.find((l) => l._id === params.id)
    if (!listing) return fail('Listing not found', 404)
    const sale = (listing.listingType || listing.mode || listing.listingMode) === 'sale'
    if (sale && !body.claimId) {
      return fail('A valid claimId is required for sale pickup confirmation', 400)
    }
    const claim = sale
      ? db.claims.find((c) => c._id === body.claimId && c.listing === listing._id)
      : db.claims.find((c) => c.listing === listing._id && c.status === 'pending')
    if (!claim) {
      return sale
        ? fail('Claim not found', 404)
        : fail('No pending claim found for this listing', 400)
    }
    if (claim.status !== 'pending') {
      return fail('This claim is not awaiting pickup', 400)
    }
    const isSeller = listing.donor === user._id
    const isClaimant =
      claim.ngo === user._id ||
      claim.customer === user._id ||
      claim.claimant === user._id
    if (!isSeller && !isClaimant) return fail('Not allowed', 403)
    if (sale) {
      if (isSeller) {
        claim.sellerConfirmed = true
        claim.donorConfirmed = true
      } else if (user.role === 'customer' && claim.customer === user._id) {
        claim.customerConfirmed = true
        claim.ngoConfirmed = true
      } else {
        return fail('Not allowed', 403)
      }
      if (claim.sellerConfirmed && claim.customerConfirmed) {
        claim.status = 'completed'
        claim.pickedUpAt = nowIso()
      }
      const hasPendingClaims = db.claims.some(
        (row) => row.listing === listing._id && row.status === 'pending' && row._id !== claim._id,
      )
      if (Number(listing.remainingQuantity ?? listing.quantity) === 0) {
        listing.status = hasPendingClaims || claim.status === 'pending' ? 'claimed' : 'picked_up'
      } else {
        listing.status = listingWindowClosed(listing) ? 'expired' : 'available'
      }
    } else {
      if (listing.status !== 'claimed') {
        return fail('This listing is not awaiting pickup', 400)
      }
      if (!isSeller) return fail('Not allowed', 403)
      claim.sellerConfirmed = true
      claim.donorConfirmed = true
      claim.ngoConfirmed = true
      claim.status = 'completed'
      claim.pickedUpAt = nowIso()
      listing.status = 'picked_up'
    }
    listing.updatedAt = nowIso()
    claim.updatedAt = nowIso()
    save()

    return json({ listing: populateDonor(listing), claim })
  }),

  // ── DELETE /api/listings/:id ───────────────────────────────────────────
  http.delete('/api/listings/:id', async ({ request, params }) => {
    await delay(LATENCY)
    const { user, error } = authorize(request, 'donor', 'supermarket')
    if (error) return error

    // Sweep first: a listing whose window has closed must be `expired`,
    // never silently deleted while it still looks available.
    sweepExpired()

    const index = db.listings.findIndex((l) => l._id === params.id)
    if (index === -1) return fail('Listing not found', 404)
    const listing = db.listings[index]
    if (listing.donor !== user._id) return fail('Not allowed', 403)
    if (listing.status !== 'available') {
      return fail('Only available listings can be cancelled', 400)
    }

    const claims = db.claims.filter((c) => c.listing === listing._id)
    if (claims.some((claim) => claim.status === 'pending')) {
      return fail('Listings with pending reservations cannot be cancelled', 400)
    }
    if ((listing.listingType || listing.mode || listing.listingMode) === 'sale' && claims.length > 0) {
      listing.remainingQuantity = 0
      listing.status = 'cancelled'
      listing.updatedAt = nowIso()
      save()
      return json({ message: 'Listing cancelled', id: listing._id })
    }

    db.listings.splice(index, 1)
    db.claims = db.claims.filter((c) => c.listing !== listing._id)
    save()

    return json({ message: 'Listing cancelled', id: listing._id })
  }),

  // ── GET /api/claims/mine ───────────────────────────────────────────────
  http.get('/api/claims/mine', async ({ request }) => {
    await delay(LATENCY)
    const { user, error } = authorize(request, 'ngo', 'customer')
    if (error) return error

    const rows = db.claims
      .filter((c) => c.claimant === user._id || c.ngo === user._id || c.customer === user._id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((claim) => {
        const listing = db.listings.find((l) => l._id === claim.listing)
        return {
          ...claim,
          listing: listing ? populateDonor(listing) : null,
        }
      })

    return json(rows)
  }),

  // ── DELETE /api/claims/:id — cancel a pending claim and restore stock ──
  http.delete('/api/claims/:id', async ({ request, params }) => {
    await delay(LATENCY)
    const { user, error } = authorize(request, 'ngo', 'customer')
    if (error) return error
    const claim = db.claims.find((c) => c._id === params.id)
    if (!claim) return fail('Claim not found', 404)
    if (claim.claimant !== user._id && claim.ngo !== user._id && claim.customer !== user._id) {
      return fail('Not allowed', 403)
    }
    if (claim.status !== 'pending') {
      return fail('Only pending claims can be cancelled', 400)
    }
    if (claim.donorConfirmed || claim.ngoConfirmed || claim.sellerConfirmed || claim.customerConfirmed) {
      return fail('A confirmed pickup cannot be cancelled', 400)
    }
    const listing = db.listings.find((l) => l._id === claim.listing)
    if (!listing) return fail('Listing not found', 404)
    claim.status = 'cancelled'
    claim.updatedAt = nowIso()
    if ((listing.listingType || listing.mode || listing.listingMode) === 'sale') {
      listing.remainingQuantity = Number(listing.remainingQuantity ?? listing.quantity) + Number(claim.quantity || 1)
      listing.status = listingWindowClosed(listing) ? 'expired' : 'available'
    } else {
      listing.status = listingWindowClosed(listing) ? 'expired' : 'available'
    }
    listing.updatedAt = nowIso()
    save()
    return json({ message: 'Claim cancelled', id: claim._id })
  }),

  // ── GET /api/leaderboard ──────────────────────────────────────────────
  http.get('/api/leaderboard', async () => {
    await delay(LATENCY)
    const leaderboard = getLeaderboard()
    return json({
      topPosted: leaderboard.posted.slice(0, 10),
      topRescued: leaderboard.rescued.slice(0, 10),
    })
  }),

  // ── GET /api/leaderboard/mine ─────────────────────────────────────────
  http.get('/api/leaderboard/mine', async ({ request }) => {
    await delay(LATENCY)
    const { user, error } = authorize(request, 'donor')
    if (error) return error

    const leaderboard = getLeaderboard()
    const posted = leaderboard.posted.find((row) => row.donor._id === user._id)
    const rescued = leaderboard.rescued.find((row) => row.donor._id === user._id)
    return json({
      donorCount: leaderboard.donorCount,
      posted: posted
        ? { rank: posted.rank, portions: posted.portions, postings: posted.postings }
        : { rank: null, portions: 0, postings: 0 },
      rescued: rescued
        ? { rank: rescued.rank, portions: rescued.portions, pickups: rescued.pickups }
        : { rank: null, portions: 0, pickups: 0 },
    })
  }),

  // ── GET /api/stats ─────────────────────────────────────────────────────
  http.get('/api/stats', async () => {
    await delay(LATENCY)

    sweepExpired()

    const pickedUp = db.listings.filter((l) => l.status === 'picked_up')
    const mealsSaved = pickedUp.reduce((sum, l) => sum + Number(l.quantity || 0), 0)

    const categoryTotals = {}
    for (const listing of pickedUp) {
      categoryTotals[listing.category] =
        (categoryTotals[listing.category] || 0) + Number(listing.quantity || 0)
    }
    const byCategory = Object.entries(categoryTotals)
      .map(([category, meals]) => ({ _id: category, meals }))
      .sort((a, b) => b.meals - a.meals)

    const donorTotals = {}
    for (const listing of pickedUp) {
      donorTotals[listing.donor] =
        (donorTotals[listing.donor] || 0) + Number(listing.quantity || 0)
    }
    const topDonors = Object.entries(donorTotals)
      .map(([id, meals]) => {
        const donor = db.users.find((u) => u._id === id)
        return {
          _id: id,
          meals,
          donor: donor
            ? {
                _id: donor._id,
                name: donor.name,
                orgName: donor.orgName,
                city: donor.city,
              }
            : null,
        }
      })
      .sort((a, b) => b.meals - a.meals)
      .slice(0, 5)

    // Last 7 days (Kathmandu dates), meals per day from completed claims.
    const last7Days = []
    for (let i = 6; i >= 0; i -= 1) {
      last7Days.push({ date: nepalDateKey(Date.now() - i * 86_400_000), meals: 0 })
    }
    for (const claim of db.claims) {
      if (claim.status !== 'completed' || !claim.pickedUpAt) continue
      const bucket = last7Days.find((d) => d.date === nepalDateKey(claim.pickedUpAt))
      if (!bucket) continue
      const listing = db.listings.find((l) => l._id === claim.listing)
      bucket.meals += Number(listing?.quantity || 0)
    }

    const activeListings = db.listings.filter(
      (l) => l.status === 'available' && new Date(l.pickupUntil).getTime() >= Date.now(),
    ).length

    const activity = []
    for (const listing of db.listings) {
      const donor = db.users.find((u) => u._id === listing.donor)
      if (listing.status === 'cancelled') {
        activity.push({
          id: `act_cancel_${listing._id}`,
          type: 'cancelled',
          message: `${donor?.orgName || donor?.name || 'Donor'} cancelled remaining stock of ${listing.title}`,
          at: listing.updatedAt,
        })
      } else if (listing.status === 'expired') {
        activity.push({
          id: `act_exp_${listing._id}`,
          type: 'expired',
          message: `${listing.quantity} ${listing.unit} of ${listing.title} auto-expired`,
          at: listing.updatedAt,
        })
      } else {
        activity.push({
          id: `act_new_${listing._id}`,
          type: 'listing',
          message: `${donor?.orgName || donor?.name} posted ${listing.quantity} ${listing.unit} of ${listing.title}`,
          at: listing.createdAt,
        })
      }
    }
    for (const claim of db.claims) {
      const listing = db.listings.find((l) => l._id === claim.listing)
      const ngo = db.users.find((u) => u._id === claim.ngo)
      if (claim.status === 'completed' && claim.pickedUpAt) {
        activity.push({
          id: `act_pick_${claim._id}`,
          type: 'pickup',
          message: `${ngo?.orgName} completed pickup — ${listing?.quantity} ${listing?.unit}, ${listing?.title}`,
          at: claim.pickedUpAt,
        })
      } else if (claim.status === 'pending') {
        activity.push({
          id: `act_claim_${claim._id}`,
          type: 'claim',
          message: `${ngo?.orgName} claimed ${listing?.title}`,
          at: claim.createdAt,
        })
      }
    }
    const recentActivity = activity
      .sort((a, b) => new Date(b.at) - new Date(a.at))
      .slice(0, 6)

    return json({
      mealsSaved,
      byCategory,
      topDonors,
      last7Days,
      activeListings,
      pickupsCompleted: pickedUp.length,
      totalDonors: db.users.filter((u) => u.role === 'donor').length,
      totalNGOs: db.users.filter((u) => u.role === 'ngo').length,
      recentActivity,
    })
  }),
]
