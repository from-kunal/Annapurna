import express from 'express'
import mongoose from 'mongoose'
import Listing from '../models/Listing.js'
import Claim from '../models/Claim.js'
import User from '../models/User.js'
import { protect, role } from '../middleware/auth.js'
import { sendDonationNotificationEmail } from '../services/email.js'

const router = express.Router()
const categories = ['cooked', 'raw', 'packaged', 'bakery', 'dairy']
const productCategories = ['products', 'household']

const DONOR_FIELDS = 'name orgName city phone role organizationType organizationVerified isVerifiedOrganization emailVerified'

const listingWindowClosed = (listing, now = new Date()) => {
  const deadline = listing.listingType === 'sale' ? listing.expiresAt : listing.pickupUntil
  return !deadline || deadline < now
}

// Lazy expiry sweep: `available` + pickupUntil < now -> `expired`.
const expireOldListings = () =>
  Listing.updateMany(
    {
      status: 'available',
      $or: [
        { listingType: 'donation', pickupUntil: { $lt: new Date() } },
        { listingType: 'sale', $or: [{ expiresAt: { $lt: new Date() } }, { expiresAt: null }] },
      ],
    },
    { $set: { status: 'expired' } },
  )

// GET /api/listings?city=Dhangadhi&category=cooked — NGO and customer feed.
router.get('/', protect, role('ngo', 'customer'), async (req, res) => {
  await expireOldListings()

  const query = {
    status: 'available',
  }
  if (req.user.role === 'ngo') {
    query.listingType = 'donation'
    query.pickupUntil = { $gte: new Date() }
  } else {
    query.listingType = 'sale'
    query.remainingQuantity = { $gt: 0 }
    query.expiresAt = { $gte: new Date() }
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
router.post('/', protect, role('donor', 'supermarket'), async (req, res) => {
  const body = req.body
  const title = String(body.title || '').trim()
  const listingType = body.listingType || body.mode || body.listingMode || 'donation'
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

  if (listingType === 'sale') {
    const mrp = Number(body.mrp)
    const salePrice = Number(body.salePrice)
    const expiresAt = new Date(body.expiresAt || body.expiry)
    const productCategory = body.productCategory
    const productCondition = String(body.productCondition || '').trim()
    const seller = await User.findById(req.user.id)

    if (seller?.role !== 'supermarket') {
      return res.status(400).json({ message: 'Only supermarkets can create sale listings' })
    }
    if (!seller.organizationVerified && !seller.isVerifiedOrganization) {
      return res.status(400).json({ message: 'Only verified supermarkets can create sale listings' })
    }
    if (category === 'cooked' || !productCategories.includes(productCategory)) {
      return res.status(400).json({ message: 'Sales must be products or household items, not cooked food' })
    }
    if (String(body.unit || '').trim().toLowerCase() === 'meals') {
      return res.status(400).json({ message: 'Sale listings must use a product quantity unit, not meals' })
    }
    if (!Number.isFinite(mrp) || mrp <= 0) {
      return res.status(400).json({ message: 'MRP must be greater than 0' })
    }
    if (!Number.isFinite(salePrice) || salePrice <= 0) {
      return res.status(400).json({ message: 'Sale price must be greater than 0' })
    }
    if (salePrice > mrp * 0.5) {
      return res.status(400).json({ message: 'Sale price must be at most 50 percent of MRP' })
    }
    if (Number.isNaN(expiresAt.getTime())) {
      return res.status(400).json({ message: 'Sale expiry date is invalid' })
    }
    const now = new Date()
    const tomorrow = new Date(now)
    tomorrow.setUTCHours(0, 0, 0, 0)
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1)
    const maxExpiry = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000)
    if (expiresAt < tomorrow || expiresAt > maxExpiry) {
      return res.status(400).json({ message: 'Sale expiry must be from tomorrow through 90 days' })
    }

    const listing = await Listing.create({
      title,
      description: String(body.description || '').trim(),
      category,
      quantity,
      remainingQuantity: quantity,
      unit: String(body.unit || 'pieces').trim() || 'pieces',
      pickupAddress,
      city,
      pickupFrom,
      pickupUntil,
      donor: req.user.id,
      status: 'available',
      listingType: 'sale',
      expiresAt,
      productCategory,
      productCondition,
      imageUrl: String(body.imageUrl || '').trim(),
      mrp,
      salePrice,
    })
    await listing.populate('donor', DONOR_FIELDS)
    return res.status(201).json(listing)
  }
  if (listingType !== 'donation') {
    return res.status(400).json({ message: 'Listing type must be donation or sale' })
  }

  const listing = await Listing.create({
    title,
    description: String(body.description || '').trim(),
    category,
    quantity,
    remainingQuantity: quantity,
    unit: String(body.unit || 'meals').trim() || 'meals',
    pickupAddress,
    city,
    pickupFrom,
    pickupUntil,
    donor: req.user.id,
    status: 'available',
    listingType: 'donation',
  })
  await listing.populate('donor', DONOR_FIELDS)
  const notification = {
    status: 'failed',
    recipientCount: null,
    sentCount: 0,
  }
  try {
    const recipients = await User.find({
      role: 'ngo',
      city: listing.city,
      emailVerified: true,
    }).select('email').lean()
    notification.recipientCount = recipients.length
    if (recipients.length === 0) {
      notification.status = 'no_recipients'
    } else {
      const delivery = await sendDonationNotificationEmail(
        listing,
        recipients.map((recipient) => recipient.email),
      )
      notification.sentCount = delivery.acceptedCount
      notification.status = delivery.acceptedCount === recipients.length
        ? 'sent'
        : delivery.acceptedCount > 0
          ? 'partial'
          : 'failed'
      if (delivery.rejectedCount > 0) {
        console.error('Some donation notification emails were rejected', {
          listingId: listing._id.toString(),
          rejectedCount: delivery.rejectedCount,
        })
      }
    }
  } catch (error) {
    console.error('Donation notification email failed', {
      listingId: listing._id.toString(),
      message: error.message,
    })
  }
  return res.status(201).json({ ...listing.toObject(), notification })
})

// GET /api/listings/mine — donor only, each row with its claim attached.
router.get('/mine', protect, role('donor', 'supermarket'), async (req, res) => {
  await expireOldListings()

  const listings = await Listing.find({ donor: req.user.id }).sort({ createdAt: -1 })
  const claimsByListing = new Map()
  if (listings.length > 0) {
    const claims = await Claim.find({
      listing: { $in: listings.map((listing) => listing._id) },
    })
      .populate('ngo', DONOR_FIELDS)
      .populate('customer', DONOR_FIELDS)
      .sort({ createdAt: -1 })
      .lean()
    for (const claim of claims) {
      const listingId = claim.listing.toString()
      const listingClaims = claimsByListing.get(listingId) || []
      listingClaims.push(claim)
      claimsByListing.set(listingId, listingClaims)
    }
  }

  const result = listings.map((listing) => {
    const claims = claimsByListing.get(listing._id.toString()) || []
    return {
      ...listing.toObject(),
      claim: claims[0] || null,
      claims,
    }
  })
  return res.json(result)
})

// POST /api/listings/:id/claim — NGO claims donations; customers claim sales.
router.post('/:id/claim', protect, role('ngo', 'customer'), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ message: 'Listing not found' })
  }

  const listing = await Listing.findById(req.params.id)
  if (!listing) return res.status(404).json({ message: 'Listing not found' })
  if (listing.status === 'expired' || listingWindowClosed(listing)) {
    return res.status(400).json({ message: 'This pickup window has already closed' })
  }

  if (listing.listingType === 'sale') {
    if (req.user.role !== 'customer') {
      return res.status(403).json({ message: 'Only customers can claim sale listings' })
    }
    const quantity = Number(req.body?.quantity)
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return res.status(400).json({ message: 'Claim quantity must be greater than 0' })
    }
    if (quantity > listing.remainingQuantity) {
      return res.status(400).json({ message: 'Claim quantity exceeds remaining stock' })
    }

    const claimed = await Listing.findOneAndUpdate(
      { _id: listing._id, status: 'available', remainingQuantity: { $gte: quantity } },
      { $inc: { remainingQuantity: -quantity } },
      { new: true },
    )
    if (!claimed) {
      return res.status(409).json({ message: 'This listing has already been claimed' })
    }
    if (claimed.remainingQuantity === 0) {
      claimed.status = 'claimed'
      await claimed.save()
    }

    let claim
    try {
      claim = await Claim.create({
        listing: claimed._id,
        customer: req.user.id,
        quantity,
        status: 'pending',
      })
    } catch (error) {
      claimed.remainingQuantity = (claimed.remainingQuantity || 0) + quantity
      claimed.status = 'available'
      await claimed.save()
      throw error
    }
    await claimed.populate('donor', DONOR_FIELDS)
    return res.json({ listing: claimed, claim })
  }

  if (req.user.role !== 'ngo') {
    return res.status(403).json({ message: 'Only NGOs can claim donation listings' })
  }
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
    quantity: claimed.quantity,
    status: 'pending',
    ngoConfirmed: false,
    donorConfirmed: false,
  })
  await claimed.populate('donor', DONOR_FIELDS)
  return res.json({ listing: claimed, claim })
})

// PATCH /api/listings/:id/complete — donation owner; sale seller or customer confirmation.
router.patch('/:id/complete', protect, role('donor', 'supermarket', 'ngo', 'customer'), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ message: 'Listing not found' })
  }

  const listing = await Listing.findById(req.params.id)
  if (!listing) return res.status(404).json({ message: 'Listing not found' })
  if (listing.listingType === 'sale') {
    const claimId = req.body?.claimId
    if (!mongoose.isValidObjectId(claimId)) {
      return res.status(400).json({ message: 'A valid claimId is required for sale pickup confirmation' })
    }
    const claim = await Claim.findOne({ _id: claimId, listing: listing._id })
    if (!claim) return res.status(404).json({ message: 'Claim not found' })
    if (claim.status !== 'pending') {
      return res.status(400).json({ message: 'This claim is not awaiting pickup' })
    }
    if (req.user.role === 'donor' || req.user.role === 'supermarket') {
      if (listing.donor.toString() !== req.user.id) return res.status(403).json({ message: 'Not allowed' })
      claim.sellerConfirmed = true
      claim.donorConfirmed = true
    } else if (req.user.role === 'customer') {
      if (claim.customer?.toString() !== req.user.id) return res.status(403).json({ message: 'Not allowed' })
      claim.customerConfirmed = true
      claim.ngoConfirmed = true
    } else {
      return res.status(403).json({ message: 'Not allowed' })
    }
    if (claim.sellerConfirmed && claim.customerConfirmed) {
      claim.status = 'completed'
      claim.pickedUpAt = new Date()
    }
    await claim.save()
    const pendingClaim = await Claim.exists({ listing: listing._id, status: 'pending' })
    if (Number(listing.remainingQuantity ?? listing.quantity) === 0) {
      listing.status = pendingClaim ? 'claimed' : 'picked_up'
    } else {
      listing.status = listingWindowClosed(listing) ? 'expired' : 'available'
    }
    await listing.save()
    await listing.populate('donor', DONOR_FIELDS)
    return res.json({ listing, claim })
  }

  if (listing.donor.toString() !== req.user.id) return res.status(403).json({ message: 'Not allowed' })
  if (listing.status !== 'claimed') return res.status(400).json({ message: 'This listing is not awaiting pickup' })
  const claim = await Claim.findOne({ listing: listing._id, status: 'pending' })
  if (!claim) return res.status(400).json({ message: 'No pending claim found for this listing' })
  listing.status = 'picked_up'
  claim.status = 'completed'
  claim.pickedUpAt = new Date()
  claim.donorConfirmed = true
  claim.ngoConfirmed = true
  claim.sellerConfirmed = true
  claim.customerConfirmed = claim.customer ? true : false
  await listing.save()
  await claim.save()
  await listing.populate('donor', DONOR_FIELDS)
  return res.json({ listing, claim })
})

// DELETE /api/listings/:id — donor owner only, available only.
router.delete('/:id', protect, role('donor', 'supermarket'), async (req, res) => {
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

  const claims = await Claim.find({ listing: listing._id })
  if (claims.some((claim) => claim.status === 'pending')) {
    return res.status(400).json({ message: 'Listings with pending reservations cannot be cancelled' })
  }
  if (listing.listingType === 'sale' && claims.length > 0) {
    listing.remainingQuantity = 0
    listing.status = 'cancelled'
    await listing.save()
    return res.json({ message: 'Listing cancelled', id: listing._id })
  }

  await Claim.deleteMany({ listing: listing._id })
  await listing.deleteOne()
  return res.json({ message: 'Listing cancelled', id: listing._id })
})

export default router
