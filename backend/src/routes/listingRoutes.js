import express from 'express';
import {
  claimDonation,
  createListing,
  getClaimedDonations,
  getDonations,
  getMyListings,
  getSales,
  retryDonationNotifications
} from '../controllers/listing.controller.js';
import { protect } from '../middleware/auth.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = express.Router();

router.post('/', protect, asyncHandler(createListing));
router.post('/:id/notify-ngos', protect, asyncHandler(retryDonationNotifications));
router.get('/sales', protect, asyncHandler(getSales));
router.get('/donations', protect, asyncHandler(getDonations));
router.get('/claimed', protect, asyncHandler(getClaimedDonations));
router.post('/:id/claim', protect, asyncHandler(claimDonation));
router.get('/mine', protect, asyncHandler(getMyListings));
export default router;
