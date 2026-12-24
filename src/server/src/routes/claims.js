import express from 'express'
import Claim from '../models/Claim.js'
import Listing from '../models/Listing.js'
import mongoose from 'mongoose'
import { protect, role } from '../middleware/auth.js'

const router = express.Router()

// GET /api/claims/mine — NGO donations or customer sales, newest first.
router.get('/mine', protect, role('ngo', 'customer'), async (req, res) => {
  const filter = req.user.role === 'customer'
    ? { customer: req.user.id }
    : { ngo: req.user.id }
  const claims = await Claim.find(filter)
    .populate({
      path: 'listing',
      populate: { path: 'donor', select: 'name orgName city phone role' },
    })
    .sort({ createdAt: -1 })
  return res.json(claims)
})

// DELETE /api/claims/:id — claimant can cancel a pending claim.
router.delete('/:id', protect, role('ngo', 'customer'), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ message: 'Claim not found' })
  }
  const claim = await Claim.findById(req.params.id)
  if (!claim) return res.status(404).json({ message: 'Claim not found' })
  const claimant = req.user.role === 'customer' ? claim.customer : claim.ngo
  if (!claimant || claimant.toString() !== req.user.id) {
    return res.status(403).json({ message: 'Not allowed' })
  }
  if (claim.status !== 'pending') {
    return res.status(400).json({ message: 'Only pending claims can be cancelled' })
  }

  const listing = await Listing.findById(claim.listing)
  if (!listing) return res.status(404).json({ message: 'Listing not found' })
  claim.status = 'cancelled'
  await claim.save()

  if (listing.listingType === 'sale') {
    listing.remainingQuantity = (listing.remainingQuantity || 0) + (claim.quantity || 1)
    listing.status = 'available'
  } else {
    listing.status = 'available'
  }
  await listing.save()
  return res.json({ message: 'Claim cancelled', id: claim._id })
})

export default router
