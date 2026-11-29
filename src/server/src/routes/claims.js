import express from 'express'
import Claim from '../models/Claim.js'
import { protect, role } from '../middleware/auth.js'

const router = express.Router()

// GET /api/claims/mine — NGO only, newest first, listing + donor populated.
router.get('/mine', protect, role('ngo'), async (req, res) => {
  const claims = await Claim.find({ ngo: req.user.id })
    .populate({
      path: 'listing',
      populate: { path: 'donor', select: 'name orgName city phone role' },
    })
    .sort({ createdAt: -1 })
  return res.json(claims)
})

export default router
