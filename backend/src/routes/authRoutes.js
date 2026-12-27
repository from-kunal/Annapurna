import express from 'express';
import {
  forgotPassword,
  getProfile,
  login,
  logoutAll,
  register,
  resendCode,
  resetPassword,
  verifyEmail
} from '../controllers/auth.controller.js';
import { protect } from '../middleware/auth.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = express.Router();

router.post('/register', asyncHandler(register));
router.post('/verify-email', asyncHandler(verifyEmail));
router.post('/resend-code', asyncHandler(resendCode));
router.post('/forgot-password', asyncHandler(forgotPassword));
router.post('/reset-password', asyncHandler(resetPassword));
router.post('/login', asyncHandler(login));
router.get('/me', protect, getProfile);
router.post('/logout-all', protect, asyncHandler(logoutAll));

export default router;
