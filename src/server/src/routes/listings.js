import express from 'express'
import mongoose from 'mongoose'
import Listing from '../models/Listing.js'
import Claim from '../models/Claim.js'
import { protect, role } from '../middleware/auth.js'

const router = express.Router()
const categories = ['cooked', 'raw', 'packaged', 'bakery', 'dairy']

const DONOR_FIELDS = 'name orgName city phone role'

// Lazy expiry sweep: `available` + pickupUntil < now -> `expired`.
const expireOldListings = () =>
  Listing.updateMany(
    { status: 'available', pickupUntil: { $lt: new Date() } },
    { $set: { status: 'expired' } },
  )

// GET /api/listings?city=Dhangadhi&category=cooked — NGO only.
router.get('/', protect, role('ngo'), async (req, res) => {
  await expireOldListings()

  const query = {
    status: 'available',
    pickupUntil: { $gte: new Date() },
  }
  if (req.query.city) query.city = req.query.city
  if (req.query.category && req.query.category !== 'all') {
    query.category = req.query.category
  }

  const listings = await Listing.find(query)
    .populate('donor', DONOR_FIELDS)
    .sort({ pickupUntil: 1 })
  return res.json(listings)
})

// POST /api/listings — donor only.
router.post('/', protect, role('donor'), async (req, res) => {
  const body = req.body
  const title = String(body.title || '').trim()
  const category = body.category
  const quantity = Number(body.quantity)
  const pickupAddress = String(body.pickupAddress || '').trim()
  const city = String(body.city || '').trim()
  const pickupFrom = new Date(body.pickupFrom)
  const pickupUntil = new Date(body.pickupUntil)

  // Validation order is fixed by API.md §6.4.
  if (!title) return res.status(400).json({ message: 'Title is required' })
  if (!categories.includes(category)) {
    return res.status(400).json({ message: 'Choose a valid category' })
  }
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return res.status(400).json({ message: 'Quantity must be greater than 0' })
  }
  if (!pickupAddress) {
    return res.status(400).json({ message: 'Pickup address is required' })
  }
  if (!city) return res.status(400).json({ message: 'City is required' })
  if (Number.isNaN(pickupFrom.getTime())) {
    return res.status(400).json({ message: 'Pickup start time is invalid' })
  }
  if (Number.isNaN(pickupUntil.getTime())) {
    return res.status(400).json({ message: 'Pickup end time is invalid' })
  }
  if (pickupUntil <= pickupFrom) {
    return res.status(400).json({ message: 'Pickup end must be after pickup start' })
  }

  const listing = await Listing.create({
    title,
    description: String(body.description || '').trim(),
    category,
    quantity,
    unit: String(body.unit || 'meals').trim() || 'meals',
    pickupAddress,
    city,
    pickupFrom,
    pickupUntil,
    donor: req.user.id,
    status: 'available',
  })
  await listing.populate('donor', DONOR_FIELDS)
  return res.status(201).json(listing)
})

// GET /api/listings/mine — donor only, each row with its claim attached.
router.get('/mine', protect, role('donor'), async (req, res) => {
  await expireOldListings()

  const listings = await Listing.find({ donor: req.user.id }).sort({ createdAt: -1 })
  const result = []
  for (const listing of listings) {
    const claim = await Claim.findOne({ listing: listing._id })
      .populate('ngo', DONOR_FIELDS)
      .sort({ createdAt: -1 })
    result.push({ ...listing.toObject(), claim })
  }
  return res.json(result)
})

// POST /api/listings/:id/claim — NGO only, atomic.
router.post('/:id/claim', protect, role('ngo'), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ message: 'Listing not found' })
  }

  const listing = await Listing.findById(req.params.id)
  if (!listing) return res.status(404).json({ message: 'Listing not found' })
  if (listing.status === 'expired' || listing.pickupUntil < new Date()) {
    return res.status(400).json({ message: 'This pickup window has already closed' })
  }

  // The status filter makes two NGOs racing safe: only one wins.
  const claimed = await Listing.findOneAndUpdate(
    { _id: listing._id, status: 'available' },
    { $set: { status: 'claimed' } },
    { new: true },
  )
  if (!claimed) {
    return res.status(409).json({ message: 'This listing has already been claimed' })
  }

  const claim = await Claim.create({
    listing: claimed._id,
    ngo: req.user.id,
    status: 'pending',
  })
  await claimed.populate('donor', DONOR_FIELDS)
  return res.json({ listing: claimed, claim })
})

// PATCH /api/listings/:id/complete — donor owner only.
router.patch('/:id/complete', protect, role('donor'), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ message: 'Listing not found' })
  }

  const listing = await Listing.findById(req.params.id)
  if (!listing) return res.status(404).json({ message: 'Listing not found' })
  if (listing.donor.toString() !== req.user.id) {
    return res.status(403).json({ message: 'Not allowed' })
  }
  if (listing.status !== 'claimed') {
    return res.status(400).json({ message: 'This listing is not awaiting pickup' })
  }

  const claim = await Claim.findOne({ listing: listing._id, status: 'pending' })
  if (!claim) {
    return res.status(400).json({ message: 'No pending claim found for this listing' })
  }

  listing.status = 'picked_up'
  await listing.save()
  claim.status = 'completed'
  claim.pickedUpAt = new Date()
  await claim.save()
  await listing.populate('donor', DONOR_FIELDS)
  return res.json({ listing, claim })
})

// DELETE /api/listings/:id — donor owner only, available only.
router.delete('/:id', protect, role('donor'), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ message: 'Listing not found' })
  }

  await expireOldListings()
  const listing = await Listing.findById(req.params.id)
  if (!listing) return res.status(404).json({ message: 'Listing not found' })
  if (listing.donor.toString() !== req.user.id) {
    return res.status(403).json({ message: 'Not allowed' })
  }
  if (listing.status !== 'available') {
    return res.status(400).json({ message: 'Only available listings can be cancelled' })
  }

  await Claim.deleteMany({ listing: listing._id })
  await listing.deleteOne()
  return res.json({ message: 'Listing cancelled', id: listing._id })
})

export default router
