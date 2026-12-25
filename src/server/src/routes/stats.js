import express from 'express'
import Listing from '../models/Listing.js'
import Claim from '../models/Claim.js'
import User from '../models/User.js'

const router = express.Router()

const nepalDateKey = (value = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kathmandu',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(value))
  const get = (type) => parts.find((part) => part.type === type)?.value
  return `${get('year')}-${get('month')}-${get('day')}`
}

// GET /api/stats — public impact dashboard.
router.get('/', async (_req, res) => {
  await Listing.updateMany(
    { status: 'available', pickupUntil: { $lt: new Date() } },
    { $set: { status: 'expired' } },
  )

  const [
    pickedUp,
    completed,
    activeListings,
    totalDonors,
    totalNGOs,
    listingActivity,
    claimActivity,
  ] = await Promise.all([
    Listing.find({ status: 'picked_up' })
      .select('category quantity donor')
      .lean(),
    Claim.find({
      status: 'completed',
      pickedUpAt: { $ne: null },
    })
      .select('pickedUpAt listing')
      .populate('listing', 'quantity')
      .lean(),
    Listing.countDocuments({
      status: 'available',
      pickupUntil: { $gte: new Date() },
    }),
    User.countDocuments({ role: 'donor' }),
    User.countDocuments({ role: 'ngo' }),
    Listing.find()
      .select('status donor title quantity unit createdAt updatedAt')
      .populate('donor', 'name orgName')
      .sort({ updatedAt: -1 })
      .lean(),
    Claim.find()
      .select('status pickedUpAt listing ngo createdAt updatedAt')
      .populate('listing', 'title quantity unit')
      .populate('ngo', 'orgName')
      .sort({ updatedAt: -1 })
      .lean(),
  ])
  const mealsSaved = pickedUp.reduce((sum, listing) => sum + listing.quantity, 0)

  const categories = {}
  const donors = {}
  for (const listing of pickedUp) {
    categories[listing.category] = (categories[listing.category] || 0) + listing.quantity
    const id = listing.donor.toString()
    donors[id] = (donors[id] || 0) + listing.quantity
  }

  const byCategory = Object.entries(categories)
    .map(([_id, meals]) => ({ _id, meals }))
    .sort((a, b) => b.meals - a.meals)

  const topRows = Object.entries(donors)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
  const topDonorRecords = topRows.length
    ? await User.find({ _id: { $in: topRows.map(([id]) => id) } })
        .select('name orgName city')
        .lean()
    : []
  const donorsById = new Map(
    topDonorRecords.map((donor) => [donor._id.toString(), donor]),
  )
  const topDonors = topRows.flatMap(([id, meals]) => {
    const donor = donorsById.get(id)
    return donor ? [{ _id: id, meals, donor }] : []
  })

  // Exactly 7 buckets, oldest -> newest, keyed by Asia/Kathmandu dates.
  const last7Days = []
  for (let i = 6; i >= 0; i -= 1) {
    const date = new Date(Date.now() - i * 86_400_000)
    last7Days.push({ date: nepalDateKey(date), meals: 0 })
  }
  for (const claim of completed) {
    const bucket = last7Days.find((row) => row.date === nepalDateKey(claim.pickedUpAt))
    if (bucket) bucket.meals += claim.listing?.quantity || 0
  }

  const pickupsCompleted = pickedUp.length

  const activity = []
  for (const listing of listingActivity) {
    if (listing.status === 'cancelled') {
      activity.push({
        id: `act_cancel_${listing._id}`,
        type: 'cancelled',
        message: `${listing.donor?.orgName || listing.donor?.name || 'Donor'} cancelled remaining stock of ${listing.title}`,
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
        message: `${listing.donor?.orgName || listing.donor?.name || 'Donor'} posted ${listing.quantity} ${listing.unit} of ${listing.title}`,
        at: listing.createdAt,
      })
    }
  }
  for (const claim of claimActivity) {
    if (claim.status === 'completed' && claim.pickedUpAt) {
      activity.push({
        id: `act_pick_${claim._id}`,
        type: 'pickup',
        message: `${claim.ngo?.orgName || 'NGO'} completed pickup — ${claim.listing?.quantity || 0} ${claim.listing?.unit || 'meals'}, ${claim.listing?.title || 'listing'}`,
        at: claim.pickedUpAt,
      })
    } else if (claim.status === 'pending') {
      activity.push({
        id: `act_claim_${claim._id}`,
        type: 'claim',
        message: `${claim.ngo?.orgName || 'NGO'} claimed ${claim.listing?.title || 'a listing'}`,
        at: claim.createdAt,
      })
    }
  }
  const recentActivity = activity
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, 6)

  return res.json({
    mealsSaved,
    byCategory,
    topDonors,
    last7Days,
    activeListings,
    pickupsCompleted,
    totalDonors,
    totalNGOs,
    recentActivity,
  })
})

export default router
