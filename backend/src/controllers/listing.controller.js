import FoodListing from '../models/FoodListing.js';
import User from '../models/User.js';
import { sendDonationNotification } from '../utils/email.js';

const retailSellerRoles = ['shopkeeper', 'grocery_store'];
const eventDonorRoles = ['hotel', 'restaurant', 'party_venue'];
const sellerRoles = [...retailSellerRoles, ...eventDonorRoles];
const LISTING_VISIBILITY_DAYS = 15;

const getListingVisibilityCutoff = () => {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - LISTING_VISIBILITY_DAYS);
  return cutoff;
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getSearchFilter = (search) => {
  const term = typeof search === 'string' ? search.trim() : '';
  if (!term) return {};
  const regex = new RegExp(escapeRegex(term), 'i');
  return {
    $or: [
      { name: regex },
      { category: regex },
      { description: regex },
      { shopName: regex },
      { sellerAddress: regex }
    ]
  };
};

const toTwoMonthsMinimum = () => {
  const date = new Date();
  date.setMonth(date.getMonth() + 2);
  return date;
};

async function notifyVerifiedNgos(listing) {
  try {
    const ngos = await User.find({ role: 'ngo', isVerified: true }).select('email').lean();
    if (!ngos.length) {
      listing.ngoNotificationStatus = 'no_recipients';
      listing.ngoNotificationCount = 0;
      await listing.save();
      return { status: 'no_recipients', recipientCount: 0 };
    }

    const recipientCount = await sendDonationNotification(listing, ngos.map((ngo) => ngo.email));
    listing.ngoNotificationStatus = 'sent';
    listing.ngoNotificationCount = recipientCount;
    listing.ngoNotificationError = undefined;
    await listing.save();
    return { status: 'sent', recipientCount };
  } catch (error) {
    listing.ngoNotificationStatus = 'failed';
    listing.ngoNotificationCount = error.acceptedCount || 0;
    listing.ngoNotificationError = error.message.slice(0, 300);
    await listing.save();
    console.error(`NGO notification failed for food listing ${listing._id}:`, error);
    return {
      status: 'failed',
      recipientCount: error.acceptedCount || 0,
      message: 'Donation posted, but some or all NGO email alerts could not be sent.'
    };
  }
}

export async function createListing(req, res) {
  try {
    const role = req.user.role;
    const isRetailSeller = retailSellerRoles.includes(role);
    const isEventDonor = eventDonorRoles.includes(role);
    if (!isRetailSeller && !isEventDonor) {
      return res.status(403).json({ message: 'Only food businesses can add listings' });
    }

    const {
      name, category, quantity, unit, expiryDate, listingType, mrp, description,
      preparedAt, storageNotes, isUnserved
    } = req.body;
    if (!name || !category || !quantity || !unit || !expiryDate || !listingType) {
      return res.status(400).json({ message: 'Complete the food name, category, quantity, unit, expiry date and listing type' });
    }
    if (!['sale', 'donation'].includes(listingType)) {
      return res.status(400).json({ message: 'Listing type must be sale or donation' });
    }
    if (isEventDonor && listingType !== 'donation') {
      return res.status(403).json({ message: 'Hotels, restaurants and party venues can only donate food' });
    }
    if (isEventDonor && (!preparedAt || !storageNotes?.trim() || isUnserved !== true)) {
      return res.status(400).json({
        message: 'Event food donations require preparation time, storage details and confirmation that food is unserved'
      });
    }

    const expiry = new Date(expiryDate);
    const now = new Date();
    if (Number.isNaN(expiry.getTime()) || expiry <= now) {
      return res.status(400).json({ message: 'Food use-by date must be in the future' });
    }

    let prepared = null;
    if (isEventDonor) {
      prepared = new Date(preparedAt);
      if (Number.isNaN(prepared.getTime()) || prepared > now) {
        return res.status(400).json({ message: 'Preparation time must be in the past' });
      }
    } else if (expiry < toTwoMonthsMinimum()) {
      return res.status(400).json({ message: 'Food must have at least 2 months remaining before its expiry date' });
    }

    if (listingType === 'sale' && (!mrp || Number(mrp) <= 0)) {
      return res.status(400).json({ message: 'MRP is required for sale listings' });
    }

    const numericMrp = listingType === 'sale' ? Number(mrp) : undefined;
    const listing = await FoodListing.create({
      seller: req.user._id,
      shopName: req.user.organizationName || req.user.name,
      sellerPhone: req.user.phone,
      sellerAddress: req.user.address,
      preparedAt: prepared,
      storageNotes: isEventDonor ? storageNotes.trim() : undefined,
      isUnserved: isEventDonor ? true : undefined,
      name: name.trim(),
      category: category.trim(),
      quantity: Number(quantity),
      unit,
      expiryDate: expiry,
      listingType,
      mrp: numericMrp,
      discountPercent: listingType === 'sale' ? 50 : undefined,
      salePrice: listingType === 'sale' ? numericMrp * 0.5 : undefined,
      description: description?.trim(),
      ngoNotificationStatus: listingType === 'donation' ? 'pending' : 'not_applicable'
    });

    const notification = listingType === 'donation'
      ? await notifyVerifiedNgos(listing)
      : { status: 'not_applicable', recipientCount: 0 };
    res.status(201).json({ listing, notification });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    console.error('Could not create food listing:', error);
    res.status(500).json({ message: 'Could not add food listing' });
  }
}

export async function retryDonationNotifications(req, res) {
  if (!sellerRoles.includes(req.user.role)) {
    return res.status(403).json({ message: 'Food seller account required' });
  }
  const listing = await FoodListing.findOne({
    _id: req.params.id,
    seller: req.user._id,
    listingType: 'donation'
  });
  if (!listing) return res.status(404).json({ message: 'Donation listing not found' });
  if (listing.ngoNotificationStatus === 'sent') {
    return res.json({ notification: { status: 'sent', recipientCount: listing.ngoNotificationCount } });
  }
  const notification = await notifyVerifiedNgos(listing);
  if (notification.status === 'failed') {
    return res.status(502).json({ notification });
  }
  res.json({ notification });
}

export async function getSales(req, res) {
  if (!['customer', ...retailSellerRoles].includes(req.user.role)) {
    return res.status(403).json({ message: 'Sale listings are available to customers and food sellers' });
  }
  const listings = await FoodListing.find({
    listingType: 'sale',
    status: 'available',
    expiryDate: { $gte: getListingVisibilityCutoff() },
    ...getSearchFilter(req.query.search)
  }).sort({ createdAt: -1 });
  res.json({ listings });
}

export async function getDonations(req, res) {
  if (req.user.role !== 'ngo') {
    return res.status(403).json({ message: 'Donation listings are only visible to NGOs' });
  }
  const listings = await FoodListing.find({
    listingType: 'donation',
    status: 'available',
    expiryDate: { $gte: getListingVisibilityCutoff() },
    ...getSearchFilter(req.query.search)
  }).sort({ createdAt: -1 });
  res.json({ listings });
}

export async function getClaimedDonations(req, res) {
  if (req.user.role !== 'ngo') {
    return res.status(403).json({ message: 'Claimed donations are only visible to NGOs' });
  }
  const organizationName = req.user.organizationName?.trim();
  const organizationMembers = organizationName
    ? await User.find({ role: 'ngo', organizationName })
      .collation({ locale: 'en', strength: 2 })
      .select('_id')
      .lean()
    : [{ _id: req.user._id }];
  const listings = await FoodListing.find({
    listingType: 'donation',
    status: 'claimed',
    claimedBy: { $in: organizationMembers.map((member) => member._id) },
    expiryDate: { $gte: getListingVisibilityCutoff() },
    ...getSearchFilter(req.query.search)
  }).sort({ claimedAt: -1 });
  res.json({ listings });
}

export async function claimDonation(req, res) {
  if (req.user.role !== 'ngo') {
    return res.status(403).json({ message: 'Only NGOs can claim donated food' });
  }
  const now = new Date();
  const listing = await FoodListing.findOneAndUpdate({
    _id: req.params.id,
    listingType: 'donation',
    status: 'available',
    expiryDate: { $gte: now }
  }, {
    $set: { status: 'claimed', claimedBy: req.user._id, claimedAt: now }
  }, { new: true });

  if (!listing) {
    const exists = await FoodListing.exists({ _id: req.params.id, listingType: 'donation' });
    return res.status(exists ? 409 : 404).json({
      message: exists ? 'This donation is no longer available to claim' : 'Donation listing not found'
    });
  }
  res.json({ listing });
}

export async function getMyListings(req, res) {
  if (!sellerRoles.includes(req.user.role)) return res.status(403).json({ message: 'Food seller account required' });
  const listings = await FoodListing.find({
    seller: req.user._id,
    expiryDate: { $gte: getListingVisibilityCutoff() },
    ...getSearchFilter(req.query.search)
  })
    .populate('claimedBy', 'name role phone organizationName address')
    .sort({ createdAt: -1 });
  res.json({ listings });
}
