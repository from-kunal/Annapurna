// The contract suite from API.md. `call` is the only transport detail, so the
// exact same assertions run against the MSW mock (scripts/smoke.mjs) and the
// live Express API (scripts/smoke-api.mjs).

export async function runContract(call, { suffix = '' } = {}) {
  let failures = 0

  function check(condition, label) {
    if (condition) {
      console.log(`ok   ${label}`)
    } else {
      failures += 1
      console.error(`FAIL ${label}`)
    }
  }

  const login = (email, password = 'password123') =>
    call('POST', '/auth/login', { body: { email, password } })

  // ── auth ──────────────────────────────────────────────────────────────
  const ngo = await login('sahara@annapurna.np')
  check(ngo.status === 200 && Boolean(ngo.data.token), 'NGO login returns a token')
  check(!('password' in ngo.data.user), 'login response never contains password')
  check(
    (await login('sahara@annapurna.np', 'wrong-pass')).status === 401,
    'bad password -> 401',
  )

  const donor = await login('hotel@annapurna.np')
  const otherDonor = await login('grand@annapurna.np')
  const admin = await login('admin@annapurna.np')
  check(admin.status === 200 && admin.data.user.role === 'admin', 'seeded admin can log in')

  // ── feed + role guards ────────────────────────────────────────────────
  const feed = await call('GET', '/listings', { token: ngo.data.token })
  check(feed.status === 200 && Array.isArray(feed.data), 'feed returns an array')
  check(
    feed.data.every((l) => l.status === 'available'),
    'feed only contains available listings',
  )
  check(feed.data.every((l) => l.donor?.orgName), 'feed listings have a populated donor')
  check(
    (await call('GET', '/listings', { token: donor.data.token })).status === 403,
    'donor cannot read the NGO feed -> 403',
  )
  check(
    (await call('POST', '/listings', { token: ngo.data.token, body: {} })).status === 403,
    'NGO cannot create a listing -> 403',
  )
  check((await call('GET', '/listings')).status === 401, 'no token -> 401')

  // ── claim lifecycle ───────────────────────────────────────────────────
  const target = feed.data[0]
  check(Boolean(target), 'feed has a listing to claim')

  const claim = await call('POST', `/listings/${target._id}/claim`, {
    token: ngo.data.token,
  })
  check(
    claim.status === 200 && claim.data.listing.status === 'claimed',
    'claim flips available -> claimed',
  )
  check(
    claim.data.claim.status === 'pending' &&
      claim.data.claim.ngo === ngo.data.user._id,
    'claim is created as pending for the calling NGO',
  )

  const feedAfterClaim = await call('GET', '/listings', { token: ngo.data.token })
  check(
    !feedAfterClaim.data.some((l) => l._id === target._id),
    'claimed listing disappears from the feed',
  )
  check(
    (await call('POST', `/listings/${target._id}/claim`, { token: ngo.data.token }))
      .status === 409,
    'double claim -> 409',
  )
  check(
    (await call('POST', '/listings/not-an-id/claim', { token: ngo.data.token })).status ===
      404,
    'unknown listing id -> 404',
  )

  const mine = await call('GET', '/listings/mine', { token: donor.data.token })
  const claimedRow = mine.data.find((l) => l._id === target._id)
  check(
    claimedRow?.claim?.ngo?.orgName === 'Sahara Sewa Samaj',
    'donor /listings/mine includes populated claim.ngo',
  )

  check(
    (
      await call('PATCH', `/listings/${target._id}/complete`, {
        token: otherDonor.data.token,
      })
    ).status === 403,
    'non-owner cannot confirm pickup -> 403',
  )

  const completed = await call('PATCH', `/listings/${target._id}/complete`, {
    token: donor.data.token,
  })
  check(
    completed.status === 200 &&
      completed.data.listing.status === 'picked_up' &&
      completed.data.claim.status === 'completed' &&
      Boolean(completed.data.claim.pickedUpAt),
    'confirm pickup sets picked_up + completed + pickedUpAt',
  )

  const myClaims = await call('GET', '/claims/mine', { token: ngo.data.token })
  check(
    myClaims.data.some((c) => c._id === claim.data.claim._id && c.listing),
    'claim appears in /claims/mine with its listing populated',
  )

  // ── create / validate / cancel ────────────────────────────────────────
  const inOneHour = new Date(Date.now() + 3_600_000).toISOString()
  const inTwoHours = new Date(Date.now() + 7_200_000).toISOString()

  const created = await call('POST', '/listings', {
    token: donor.data.token,
    body: {
      title: 'Test Dal Bhat',
      description: 'Smoke test listing',
      category: 'cooked',
      quantity: 10,
      unit: 'meals',
      pickupAddress: 'Test Road, Dhangadhi',
      city: 'Dhangadhi',
      pickupFrom: inOneHour,
      pickupUntil: inTwoHours,
    },
  })
  check(
    created.status === 201 && created.data.status === 'available',
    'donor can create a listing',
  )
  check(
    created.data.donor?.orgName === 'Hotel Devotee',
    'created listing returns populated donor',
  )

  check(
    (
      await call('POST', '/listings', {
        token: donor.data.token,
        body: { title: 'x', category: 'nope', quantity: 0 },
      })
    ).status === 400,
    'invalid listing payload -> 400',
  )
  check(
    (
      await call('POST', '/listings', {
        token: donor.data.token,
        body: {
          title: 'Backwards window',
          category: 'cooked',
          quantity: 5,
          pickupAddress: 'Road',
          city: 'Dhangadhi',
          pickupFrom: inTwoHours,
          pickupUntil: inOneHour,
        },
      })
    ).status === 400,
    'pickupUntil before pickupFrom -> 400',
  )
  check(
    (await call('DELETE', `/listings/${created.data._id}`, { token: donor.data.token }))
      .status === 200,
    'donor can cancel an available listing',
  )

  // ── stats ─────────────────────────────────────────────────────────────
  const stats = await call('GET', '/stats')
  check(
    stats.status === 200 && typeof stats.data.mealsSaved === 'number',
    'public stats returns mealsSaved without login',
  )
  check(
    Array.isArray(stats.data.last7Days) && stats.data.last7Days.length === 7,
    'stats.last7Days has exactly 7 buckets',
  )
  check(
    Array.isArray(stats.data.byCategory) &&
      stats.data.byCategory.every((r) => '_id' in r),
    'stats.byCategory rows are { _id, meals }',
  )
  check(
    Array.isArray(stats.data.topDonors) && stats.data.topDonors[0]?.donor?.orgName,
    'stats.topDonors rows are populated with donor',
  )
  check(
    stats.data.topDonors.every(
      (row) => row.donor && !('email' in row.donor) && !('phone' in row.donor),
    ),
    'public stats never expose donor contact details',
  )
  check(
    Array.isArray(stats.data.recentActivity) && stats.data.recentActivity.length > 0,
    'stats.recentActivity is populated',
  )
  check(
    (await call('GET', '/stats', { token: donor.data.token })).status === 200,
    'donors can read public stats',
  )
  check(
    (await call('GET', '/stats', { token: ngo.data.token })).status === 200,
    'NGOs can read public stats',
  )

  // ── public and personal donor rankings ────────────────────────────────
  const leaderboard = await call('GET', '/leaderboard')
  check(
    leaderboard.status === 200 &&
      Array.isArray(leaderboard.data.topPosted) &&
      Array.isArray(leaderboard.data.topRescued),
    'public leaderboard returns posted and rescued rankings',
  )
  check(
    leaderboard.data.topPosted.every(
      (row) =>
        Number.isInteger(row.rank) &&
        row.portions > 0 &&
        !('email' in row.donor) &&
        !('phone' in row.donor),
    ),
    'public rankings expose meal totals without donor contact details',
  )
  const donorRank = await call('GET', '/leaderboard/mine', { token: donor.data.token })
  check(
    donorRank.status === 200 &&
      donorRank.data.posted.portions >= donorRank.data.rescued.portions &&
      donorRank.data.donorCount > 0,
    'donor can read personal posted and rescued ranks',
  )
  check(
    (await call('GET', '/leaderboard/mine')).status === 401,
    'personal ranking requires login -> 401',
  )
  check(
    (await call('GET', '/leaderboard/mine', { token: ngo.data.token })).status === 403,
    'NGO cannot read a donor personal ranking -> 403',
  )

  // ── register ──────────────────────────────────────────────────────────
  const registered = await call('POST', '/auth/register', {
    body: {
      name: 'New Donor',
      email: `new-donor${suffix}@annapurna.np`,
      password: 'password123',
      role: 'donor',
      city: 'Dhangadhi',
      orgName: 'New Kitchen',
    },
  })
  check(
    registered.status === 201 && registered.data.user.role === 'donor',
    'register creates a donor and returns a token',
  )
  const eventHost = await call('POST', '/auth/register', {
    body: {
      name: 'Maya Shrestha',
      email: `maya-event${suffix}@annapurna.np`,
      password: 'password123',
      role: 'donor',
      city: 'Dhangadhi',
    },
  })
  check(
    eventHost.status === 201 && eventHost.data.user.orgName === 'Maya Shrestha',
    'one-off event donor can register without an organisation name',
  )
  check(
    (
      await call('POST', '/auth/register', {
        body: {
          name: 'New Donor',
          email: `new-donor${suffix}@annapurna.np`,
          password: 'password123',
          role: 'donor',
          city: 'Dhangadhi',
        },
      })
    ).status === 409,
    'duplicate email -> 409',
  )
  check(
    (
      await call('POST', '/auth/register', {
        body: {
          name: 'Sneaky',
          email: `sneaky${suffix}@x.com`,
          password: 'password123',
          role: 'admin',
          city: 'Dhangadhi',
        },
      })
    ).status === 400,
    'cannot self-register as admin -> 400',
  )

  return failures
}
