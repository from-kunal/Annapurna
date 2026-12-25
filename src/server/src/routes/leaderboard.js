import express from 'express'
import Listing from '../models/Listing.js'
import User from '../models/User.js'
import { protect, role } from '../middleware/auth.js'

const router = express.Router()

// Builds both all-time rankings. Only `unit: 'meals'` counts as portions —
// kilograms, packs, pieces and litres are never added together.
async function getLeaderboard() {
  const [donors, listingTotals] = await Promise.all([
    User.find({ role: 'donor' }).select('name orgName city').lean(),
    Listing.aggregate([
      { $match: { unit: 'meals' } },
      {
        $group: {
          _id: '$donor',
          postedPortions: { $sum: '$quantity' },
          postings: { $sum: 1 },
          rescuedPortions: {
            $sum: {
              $cond: [{ $eq: ['$status', 'picked_up'] }, '$quantity', 0],
            },
          },
          pickups: {
            $sum: {
              $cond: [{ $eq: ['$status', 'picked_up'] }, 1, 0],
            },
          },
        },
      },
    ]),
  ])
  const totalsByDonor = new Map(
    listingTotals
      .filter((totals) => totals._id)
      .map((totals) => [totals._id.toString(), totals]),
  )
  const records = donors.map((donor) => {
    const totals = totalsByDonor.get(donor._id.toString())
    return {
      donor: {
        _id: donor._id,
        name: donor.name,
        orgName: donor.orgName || donor.name,
        city: donor.city,
      },
      posted: {
        portions: totals?.postedPortions || 0,
        postings: totals?.postings || 0,
      },
      rescued: {
        portions: totals?.rescuedPortions || 0,
        pickups: totals?.pickups || 0,
      },
    }
  })

  const rankBy = (metric) => {
    const ranked = records
      .filter((row) => row[metric].portions > 0)
      .sort(
        (a, b) =>
          b[metric].portions - a[metric].portions ||
          (a.donor.orgName || '').localeCompare(b.donor.orgName || ''),
      )
    let rank = 0
    let previous = null
    return ranked.map((row, index) => {
      if (row[metric].portions !== previous) rank = index + 1
      previous = row[metric].portions
      return { rank, donor: row.donor, ...row[metric] }
    })
  }

  return { donorCount: donors.length, posted: rankBy('posted'), rescued: rankBy('rescued') }
}

// GET /api/leaderboard — public, top 10 in each ranking.
router.get('/', async (_req, res) => {
  const leaderboard = await getLeaderboard()
  return res.json({
    topPosted: leaderboard.posted.slice(0, 10),
    topRescued: leaderboard.rescued.slice(0, 10),
  })
})

// GET /api/leaderboard/mine — donor only, personal rank even outside the top 10.
router.get('/mine', protect, role('donor'), async (req, res) => {
  const leaderboard = await getLeaderboard()
  const posted = leaderboard.posted.find(
    (row) => row.donor._id.toString() === req.user.id,
  )
  const rescued = leaderboard.rescued.find(
    (row) => row.donor._id.toString() === req.user.id,
  )
  return res.json({
    donorCount: leaderboard.donorCount,
    posted: posted
      ? { rank: posted.rank, portions: posted.portions, postings: posted.postings }
      : { rank: null, portions: 0, postings: 0 },
    rescued: rescued
      ? { rank: rescued.rank, portions: rescued.portions, pickups: rescued.pickups }
      : { rank: null, portions: 0, pickups: 0 },
  })
})

export default router
