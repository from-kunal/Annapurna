import { randomInt } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { sendPasswordResetEmail, sendVerificationEmail } from '../utils/email.js';

const createToken = (id, sessionVersion = 0) => jwt.sign(
  { id, sessionVersion },
  process.env.JWT_SECRET,
  { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
);

async function createVerificationCode(user) {
  const code = String(randomInt(100000, 1000000));
  user.verificationCodeHash = await bcrypt.hash(code, 10);
  user.verificationCodeExpires = new Date(Date.now() + 10 * 60 * 1000);
  await user.save({ validateBeforeSave: false });
  // Respond without blocking on email: account+code are already saved.
  // Failures are logged; the user can retry via the resend-code flow.
  sendVerificationEmail(user.email, user.name, code).catch((error) =>
    console.error(`Verification email delivery failed for ${user.email}:`, error));
}

async function createPasswordResetCode(user) {
  const code = String(randomInt(100000, 1000000));
  user.passwordResetCodeHash = await bcrypt.hash(code, 10);
  user.passwordResetCodeExpires = new Date(Date.now() + 10 * 60 * 1000);
  user.passwordResetAttempts = 0;
  await user.save({ validateBeforeSave: false });
  try {
    await sendPasswordResetEmail(user.email, user.name, code);
  } catch (error) {
    error.emailDeliveryFailed = true;
    throw error;
  }
}

const userResponse = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  phone: user.phone,
  organizationName: user.organizationName,
  address: user.address
});

export async function register(req, res) {
  let normalizedEmail = '';
  try {
    const { name, email, password, role = 'customer', phone = '', organizationName = '', address = '' } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email and password are required' });
    }

    const allowedRoles = ['customer', 'shopkeeper', 'grocery_store', 'hotel', 'restaurant', 'party_venue', 'ngo'];
    if (!allowedRoles.includes(role)) return res.status(400).json({ message: 'Invalid account type' });
    if (role !== 'customer' && (!phone.trim() || !organizationName.trim() || !address.trim())) {
      return res.status(400).json({ message: 'Organization name, phone number and address are required for this account type' });
    }
    if (password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' });

    normalizedEmail = email.toLowerCase().trim();
    let user = await User.findOne({ email: normalizedEmail });
    if (user?.isVerified) return res.status(409).json({ message: 'An account already exists with this email' });

    if (user) {
      user.name = name.trim();
      user.password = password;
      user.role = role;
      user.phone = phone.trim();
      user.organizationName = organizationName.trim();
      user.address = address.trim();
    } else {
      user = new User({
        name: name.trim(),
        email: normalizedEmail,
        password,
        role,
        phone: phone.trim(),
        organizationName: organizationName.trim(),
        address: address.trim()
      });
    }

    await createVerificationCode(user);
    res.status(201).json({ message: 'Verification code sent', email: normalizedEmail });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'An account already exists with this email' });
    console.error('Registration or verification email delivery failed:', error);
    if (error.emailDeliveryFailed) {
      return res.status(502).json({
        message: 'Could not send the verification email. Use the resend option to try again.',
        email: normalizedEmail,
        verificationPending: true
      });
    }
    res.status(500).json({ message: 'Could not create account' });
  }
}

export async function verifyEmail(req, res) {
  const { email, code } = req.body;
  if (!email || !code) return res.status(400).json({ message: 'Email and verification code are required' });

  const user = await User.findOne({ email: email.toLowerCase().trim() })
    .select('+password +verificationCodeHash +verificationCodeExpires');
  if (!user) return res.status(404).json({ message: 'Account not found' });
  if (user.isVerified) return res.status(400).json({ message: 'Email is already verified' });
  if (!user.verificationCodeHash || !user.verificationCodeExpires) {
    return res.status(400).json({ message: 'Please request a new verification code' });
  }
  if (user.verificationCodeExpires < new Date()) {
    return res.status(400).json({ message: 'Verification code has expired' });
  }

  const matches = await bcrypt.compare(String(code), user.verificationCodeHash);
  if (!matches) return res.status(400).json({ message: 'Invalid verification code' });

  user.isVerified = true;
  user.verificationCodeHash = undefined;
  user.verificationCodeExpires = undefined;
  await user.save();

  res.json({
    message: 'Email verified successfully',
    token: createToken(user._id, user.sessionVersion),
    user: userResponse(user)
  });
}

export async function resendCode(req, res) {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email is required' });
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) return res.status(404).json({ message: 'Account not found' });
    if (user.isVerified) return res.status(400).json({ message: 'Email is already verified' });
    await createVerificationCode(user);
    res.json({ message: 'A new verification code was sent' });
  } catch (error) {
    console.error('Verification email resend failed:', error);
    const status = error.emailDeliveryFailed ? 502 : 500;
    const message = error.emailDeliveryFailed
      ? 'Could not send the verification email. Check the email address or try again shortly.'
      : 'Could not resend verification code';
    res.status(status).json({ message });
  }
}

export async function forgotPassword(req, res) {
  const { email } = req.body;
  if (typeof email !== 'string' || !email.trim()) {
    return res.status(400).json({ message: 'Email is required' });
  }

  try {
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (user?.isVerified) await createPasswordResetCode(user);
    res.json({
      message: 'If a verified account exists for that email, a password reset code has been sent.'
    });
  } catch (error) {
    console.error('Password reset email delivery failed:', error);
    res.status(502).json({ message: 'Could not send the reset code right now. Please try again shortly.' });
  }
}

export async function resetPassword(req, res) {
  try {
    const { email, code, password } = req.body;
    if (typeof email !== 'string' || !email.trim() || !code || typeof password !== 'string' || !password) {
      return res.status(400).json({ message: 'Email, reset code and new password are required' });
    }
    if (!/^\d{6}$/.test(String(code))) {
      return res.status(400).json({ message: 'Reset code must be 6 digits' });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() })
      .select('+passwordResetCodeHash +passwordResetCodeExpires +passwordResetAttempts');
    if (!user?.isVerified || !user.passwordResetCodeHash || !user.passwordResetCodeExpires || user.passwordResetCodeExpires < new Date()) {
      return res.status(400).json({ message: 'Invalid or expired reset code. Request a new one and try again.' });
    }

    const matches = await bcrypt.compare(String(code), user.passwordResetCodeHash);
    if (!matches) {
      user.passwordResetAttempts = (user.passwordResetAttempts || 0) + 1;
      if (user.passwordResetAttempts >= 5) {
        user.passwordResetCodeHash = undefined;
        user.passwordResetCodeExpires = undefined;
        user.passwordResetAttempts = 0;
      }
      await user.save({ validateBeforeSave: false });
      return res.status(400).json({
        message: user.passwordResetCodeHash
          ? 'Invalid reset code. Check it and try again.'
          : 'Too many incorrect attempts. Request a new reset code.'
      });
    }

    user.password = password;
    user.passwordResetCodeHash = undefined;
    user.passwordResetCodeExpires = undefined;
    user.passwordResetAttempts = 0;
    await user.save();
    res.json({ message: 'Password reset successfully. You can now log in.' });
  } catch (error) {
    console.error('Password reset failed:', error);
    res.status(500).json({ message: 'Could not reset your password. Please try again.' });
  }
}

export async function login(req, res) {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });

  const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
  if (!user) return res.status(401).json({ message: 'Invalid email or password' });
  if (!user.isVerified) return res.status(403).json({ message: 'Please verify your email before logging in', emailVerified: false });

  const matches = await user.comparePassword(password);
  if (!matches) return res.status(401).json({ message: 'Invalid email or password' });

  res.json({
    token: createToken(user._id, user.sessionVersion),
    user: userResponse(user)
  });
}

export function getProfile(req, res) {
  res.json({ user: userResponse(req.user) });
}

export async function logoutAll(req, res) {
  try {
    const result = await User.updateOne(
      { _id: req.user._id },
      { $inc: { sessionVersion: 1 } }
    );
    if (!result.matchedCount) return res.status(404).json({ message: 'Account not found' });
    res.json({ message: 'You have been logged out of all devices' });
  } catch (error) {
    console.error('Could not sign out all sessions:', error);
    res.status(500).json({ message: 'Could not log out all devices. Please try again.' });
  }
}
