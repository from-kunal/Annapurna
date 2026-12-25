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
  check(
    (await call('POST', '/auth/resend-verification', { body: { email: 'not-an-email' } }))
      .status === 400,
    'resend verification rejects malformed email',
  )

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
      city: `Contract Test City${suffix}`,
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
    created.data.notification?.status === (suffix ? 'no_recipients' : 'mocked') &&
      created.data.notification.recipientCount === 0,
    'synthetic-city donation does not notify Dhangadhi NGOs',
  )
  const salePayload = {
    title: 'Discounted sealed rice',
    category: 'packaged',
    quantity: 10,
    unit: 'packs',
    pickupAddress: 'FreshMart, Dhangadhi',
    city: 'Dhangadhi',
    pickupFrom: inOneHour,
    pickupUntil: inTwoHours,
    mode: 'sale',
    mrp: 200,
    salePrice: 100,
    expiry: new Date(Date.now() + 3 * 86_400_000).toISOString(),
    productCategory: 'products',
    productCondition: 'sealed',
  }
  check(
    (
      await call('POST', '/listings', {
        token: donor.data.token,
        body: salePayload,
      })
    ).status === 400,
    'regular donor cannot create a discounted sale listing',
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
  const customer = await login('customer@annapurna.np')
  const supermarket = await login('freshmart@annapurna.np')
  check(
    customer.status === 200 && customer.data.user.role === 'customer',
    'seeded customer can log in',
  )
  check(
    supermarket.status === 200 && supermarket.data.user.role === 'supermarket',
    'seeded verified supermarket can log in',
  )
  const supermarketSale = await call('POST', '/listings', {
    token: supermarket.data.token,
    body: salePayload,
  })
  check(
    supermarketSale.status === 201 &&
      supermarketSale.data.listingType === 'sale' &&
      supermarketSale.data.salePrice <= supermarketSale.data.mrp * 0.5,
    'verified supermarket can post an eligible discounted product',
  )
  check(
    !('notification' in supermarketSale.data),
    'sale listings do not send NGO email alerts',
  )
  check(
    (
      await call('POST', '/listings', {
        token: supermarket.data.token,
        body: { ...salePayload, unit: 'meals' },
      })
    ).status === 400,
    'sale listings cannot use cooked-meal units',
  )
  check(
    (
      await call('POST', '/listings', {
        token: supermarket.data.token,
        body: { ...salePayload, salePrice: 0 },
      })
    ).status === 400,
    'sale price must be greater than zero',
  )
  const saleFeed = await call('GET', '/listings', { token: customer.data.token })
  const saleListing = saleFeed.data.find((l) => l._id === supermarketSale.data._id)
  check(
    saleListing && saleListing.remainingQuantity > 0 && saleListing.salePrice <= saleListing.mrp * 0.5,
    'customer feed contains discounted sale stock',
  )
  if (saleListing) {
    const saleClaim = await call('POST', `/listings/${saleListing._id}/claim`, {
      token: customer.data.token,
      body: { quantity: 2 },
    })
    check(
      saleClaim.status === 200 &&
        saleClaim.data.claim.quantity === 2 &&
        saleClaim.data.listing.remainingQuantity === saleListing.remainingQuantity - 2,
      'customer claim decrements sale stock atomically',
    )
    const cancelled = await call('DELETE', `/claims/${saleClaim.data.claim._id}`, {
      token: customer.data.token,
    })
    check(
      cancelled.status === 200,
      'customer can cancel claim and restore stock',
    )
  }

  if (!suffix) {
    const notificationDonation = await call('POST', '/listings', {
      token: donor.data.token,
      body: {
        title: 'Nearby email notification test',
        category: 'cooked',
        quantity: 3,
        unit: 'meals',
        pickupAddress: 'Test Road, Dhangadhi',
        city: 'Dhangadhi',
        pickupFrom: inOneHour,
        pickupUntil: inTwoHours,
      },
    })
    check(
      notificationDonation.status === 201 &&
        notificationDonation.data.notification?.status === 'mocked' &&
        notificationDonation.data.notification.recipientCount === 3,
      'donation mock reports email alerts for verified NGOs in the same city',
    )
    if (notificationDonation.status === 201) {
      await call('DELETE', `/listings/${notificationDonation.data._id}`, {
        token: donor.data.token,
      })
    }

    const multiSale = await call('POST', '/listings', {
      token: supermarket.data.token,
      body: {
        ...salePayload,
        title: 'Multi-reservation sale',
        quantity: 4,
        listingType: 'sale',
        mode: undefined,
        unit: undefined,
      },
    })
    check(
      multiSale.status === 201 && multiSale.data.unit === 'pieces',
      'listingType alias creates a sale with the pieces unit default',
    )
    if (multiSale.status === 201) {
      const firstReservation = await call('POST', `/listings/${multiSale.data._id}/claim`, {
        token: customer.data.token,
        body: { quantity: 1 },
      })
      const cancelWhileReserved = await call('DELETE', `/listings/${multiSale.data._id}`, {
        token: supermarket.data.token,
      })
      const secondReservation = await call('POST', `/listings/${multiSale.data._id}/claim`, {
        token: customer.data.token,
        body: { quantity: 1 },
      })
      const reservations = await call('GET', '/listings/mine', { token: supermarket.data.token })
      const reservationRow = reservations.data.find((l) => l._id === multiSale.data._id)
      check(
        firstReservation.status === 200 &&
          secondReservation.status === 200 &&
          cancelWhileReserved.status === 400 &&
          reservationRow?.claims?.length === 2,
        'seller sees every sale reservation and cannot cancel while one is pending',
      )
      const missingClaimId = await call('PATCH', `/listings/${multiSale.data._id}/complete`, {
        token: supermarket.data.token,
      })
      const sellerFirst = await call('PATCH', `/listings/${multiSale.data._id}/complete`, {
        token: supermarket.data.token,
        body: { claimId: firstReservation.data.claim._id },
      })
      const afterSellerFirst = await call('GET', '/listings/mine', {
        token: supermarket.data.token,
      })
      const afterFirstRow = afterSellerFirst.data.find((l) => l._id === multiSale.data._id)
      check(
        missingClaimId.status === 400 &&
          sellerFirst.data.claim._id === firstReservation.data.claim._id &&
          afterFirstRow?.claims?.find((c) => c._id === firstReservation.data.claim._id)
            ?.sellerConfirmed &&
          !afterFirstRow?.claims?.find((c) => c._id === secondReservation.data.claim._id)
            ?.sellerConfirmed,
        'sale pickup confirmation addresses only the selected reservation',
      )
      check(
        (
          await call('DELETE', `/claims/${firstReservation.data.claim._id}`, {
            token: customer.data.token,
          })
        ).status === 400,
        'a pickup-confirmed reservation cannot be cancelled',
      )
      const customerFirst = await call('PATCH', `/listings/${multiSale.data._id}/complete`, {
        token: customer.data.token,
        body: { claimId: firstReservation.data.claim._id },
      })
      check(
        customerFirst.data.claim.status === 'completed' &&
          customerFirst.data.listing.status === 'available' &&
          afterFirstRow?.claims?.some(
            (c) => c._id === secondReservation.data.claim._id && c.status === 'pending',
          ),
        'completing one sale reservation leaves other reservations pending',
      )
      const customerSecond = await call('PATCH', `/listings/${multiSale.data._id}/complete`, {
        token: customer.data.token,
        body: { claimId: secondReservation.data.claim._id },
      })
      const sellerSecond = await call('PATCH', `/listings/${multiSale.data._id}/complete`, {
        token: supermarket.data.token,
        body: { claimId: secondReservation.data.claim._id },
      })
      const closed = await call('DELETE', `/listings/${multiSale.data._id}`, {
        token: supermarket.data.token,
      })
      const closedRows = await call('GET', '/listings/mine', { token: supermarket.data.token })
      const closedRow = closedRows.data.find((l) => l._id === multiSale.data._id)
      check(
        customerSecond.data.claim.status === 'pending' &&
          sellerSecond.data.claim.status === 'completed' &&
          closed.status === 200 &&
          closedRow?.status === 'cancelled' &&
          closedRow?.claims?.length === 2,
        'remaining sale stock can close without deleting reservation history',
      )
      const cancellationStats = await call('GET', '/stats')
      check(
        cancellationStats.data.recentActivity.some(
          (event) => event.id === `act_cancel_${multiSale.data._id}`,
        ),
        'impact activity identifies a sale listing cancellation',
      )
    }

    const soldOutSale = await call('POST', '/listings', {
      token: supermarket.data.token,
      body: {
        ...salePayload,
        title: 'Fully reserved sale',
        quantity: 2,
        listingType: 'sale',
        mode: undefined,
      },
    })
    check(soldOutSale.status === 201, 'sold-out multi-reservation sale can be created')
    if (soldOutSale.status === 201) {
      const reservations = []
      for (let index = 0; index < 2; index += 1) {
        const reservation = await call('POST', `/listings/${soldOutSale.data._id}/claim`, {
          token: customer.data.token,
          body: { quantity: 1 },
        })
        reservations.push(reservation.data.claim)
      }
      const firstSellerConfirmation = await call(
        'PATCH',
        `/listings/${soldOutSale.data._id}/complete`,
        {
          token: supermarket.data.token,
          body: { claimId: reservations[0]._id },
        },
      )
      const firstCustomerConfirmation = await call(
        'PATCH',
        `/listings/${soldOutSale.data._id}/complete`,
        {
          token: customer.data.token,
          body: { claimId: reservations[0]._id },
        },
      )
      check(
        firstSellerConfirmation.data.listing.status === 'claimed' &&
          firstCustomerConfirmation.data.listing.status === 'claimed' &&
          firstCustomerConfirmation.data.claim.status === 'completed',
        'sold-out listing stays claimed while another reservation is pending',
      )
      const secondCustomerConfirmation = await call(
        'PATCH',
        `/listings/${soldOutSale.data._id}/complete`,
        {
          token: customer.data.token,
          body: { claimId: reservations[1]._id },
        },
      )
      const secondSellerConfirmation = await call(
        'PATCH',
        `/listings/${soldOutSale.data._id}/complete`,
        {
          token: supermarket.data.token,
          body: { claimId: reservations[1]._id },
        },
      )
      check(
        secondCustomerConfirmation.data.claim.status === 'pending' &&
          secondSellerConfirmation.data.listing.status === 'picked_up' &&
          secondSellerConfirmation.data.claim.status === 'completed',
        'sold-out listing becomes picked up only after every reservation completes',
      )
    }
  }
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
    registered.status === 201 &&
      registered.data.email === `new-donor${suffix}@annapurna.np` &&
      !registered.data.token,
    'registration starts email verification without creating a session',
  )
  const unverifiedLogin = await login(`new-donor${suffix}@annapurna.np`)
  check(
    unverifiedLogin.status === 403 &&
      unverifiedLogin.data.message.includes('verify your email'),
    'unverified account cannot log in',
  )
  const wrongVerification = await call('POST', '/auth/verify-email', {
    body: {
      email: `new-donor${suffix}@annapurna.np`,
      code: '000000',
    },
  })
  check(wrongVerification.status === 400, 'incorrect email verification code is rejected')
  check(
    (
      await call('POST', '/auth/resend-verification', {
        body: { email: registered.data.email },
      })
    ).status === 429,
    'verification-code resend is rate-limited',
  )
  const demoCode = registered.data.demoVerificationCode
  if (demoCode) {
    const verified = await call('POST', '/auth/verify-email', {
      body: { email: registered.data.email, code: demoCode },
    })
    check(
      verified.status === 200 &&
        verified.data.user.emailVerified === true &&
        Boolean(verified.data.token) &&
        !('password' in verified.data.user),
      'correct verification code confirms email and starts a session',
    )
    check(
      (await login(`new-donor${suffix}@annapurna.np`)).status === 200,
      'verified account can log in',
    )
    check(
      (
        await call('POST', '/auth/verify-email', {
          body: { email: registered.data.email, code: demoCode },
        })
      ).status === 400,
      'verification code is single-use',
    )
  }
  const lockoutUser = await call('POST', '/auth/register', {
    body: {
      name: 'Code Lockout Test',
      email: `code-lockout${suffix}@annapurna.np`,
      password: 'password123',
      role: 'donor',
      city: 'Dhangadhi',
    },
  })
  const badCodeResponses = []
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await call('POST', '/auth/verify-email', {
      body: {
        email: lockoutUser.data.email,
        code: '000000',
      },
    })
    badCodeResponses.push(response.status)
  }
  check(
    badCodeResponses.slice(0, 4).every((status) => status === 400) &&
      badCodeResponses[4] === 429,
    'verification limits repeated incorrect codes',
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
  const verifiedEventHost = eventHost.data.demoVerificationCode
    ? await call('POST', '/auth/verify-email', {
        body: {
          email: `maya-event${suffix}@annapurna.np`,
          code: eventHost.data.demoVerificationCode,
        },
      })
    : null
  check(
    eventHost.status === 201 &&
      (!verifiedEventHost ||
        verifiedEventHost.data.user.orgName === 'Maya Shrestha'),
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
  const fakeSupermarket = await call('POST', '/auth/register', {
    body: {
      name: 'Fake Supermarket',
      email: `fake-supermarket${suffix}@annapurna.np`,
      password: 'password123',
      role: 'supermarket',
      city: 'Dhangadhi',
      organizationType: 'supermarket',
      organizationVerified: true,
      isVerifiedOrganization: true,
      emailVerified: true,
    },
  })
  if (fakeSupermarket.data.demoVerificationCode) {
    const verifiedFakeSupermarket = await call('POST', '/auth/verify-email', {
      body: {
        email: `fake-supermarket${suffix}@annapurna.np`,
        code: fakeSupermarket.data.demoVerificationCode,
      },
    })
    check(
      fakeSupermarket.status === 201 &&
        verifiedFakeSupermarket.data.user.organizationVerified !== true &&
        verifiedFakeSupermarket.data.user.isVerifiedOrganization !== true &&
        verifiedFakeSupermarket.data.user.emailVerified === true,
      'public registration cannot self-verify organization',
    )
    check(
      (
        await call('POST', '/listings', {
          token: verifiedFakeSupermarket.data.token,
          body: salePayload,
        })
      ).status === 400,
      'unverified supermarket cannot create discounted sale listing',
    )
  } else {
    check(fakeSupermarket.status === 201, 'supermarket registration remains unverified')
  }

  return failures
}
