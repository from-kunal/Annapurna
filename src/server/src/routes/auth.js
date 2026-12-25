import express from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { createHash, randomInt, timingSafeEqual } from 'node:crypto'
import User from '../models/User.js'
import { sendVerificationEmail } from '../services/email.js'

const router = express.Router()

const safeUser = (user) => {
  const value = typeof user.toObject === 'function' ? user.toObject() : { ...user }
  delete value.password
  delete value.__v
  delete value.emailVerificationCodeHash
  delete value.emailVerificationExpiresAt
  delete value.emailVerificationSentAt
  delete value.emailVerificationAttempts
  return value
}

const sign = (user) =>
  jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '7d' },
  )

const hashCode = (code) =>
  createHash('sha256').update(code).digest('hex')

const createVerificationCode = () =>
  String(randomInt(100000, 1000000))

const verificationExpiry = () =>
  new Date(Date.now() + 15 * 60 * 1000)

const sendCode = async (user, code) => {
  await sendVerificationEmail(user.email, code)
  user.emailVerificationSentAt = new Date()
  await user.save()
}

// POST /api/auth/register — public, excluding admin accounts.
router.post('/register', async (req, res) => {
  try {
    const name = String(req.body.name || '').trim()
    const email = String(req.body.email || '').trim().toLowerCase()
    const password = String(req.body.password || '')
    const role = req.body.role
    const city = String(req.body.city || '').trim()
    const orgName = String(req.body.orgName || '').trim()
    const phone = String(req.body.phone || '').trim()

    if (!name) return res.status(400).json({ message: 'Name is required' })
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: 'Enter a valid email address' })
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' })
    }
    const organizationType = String(req.body.organizationType || '').trim().toLowerCase()
    // Public registration never grants organization or email verification.
    const emailVerified = false
    const organizationVerified = false
    const isVerifiedOrganization = false
    // Admins are seeded, never self-registered.
    if (!['donor', 'ngo', 'customer', 'supermarket'].includes(role)) {
      return res.status(400).json({ message: 'Role must be donor, ngo, customer, or supermarket' })
    }
    if (!city) return res.status(400).json({ message: 'City is required' })
    if (await User.findOne({ email })) {
      return res.status(409).json({ message: 'An account with this email already exists' })
    }

    const code = createVerificationCode()
    const user = await User.create({
      name,
      email,
      password: await bcrypt.hash(password, 10),
      role,
      // One-off hosts (a wedding, a single event) have no organisation name.
      orgName: orgName || name,
      city,
      phone,
      organizationType,
      organizationVerified,
      isVerifiedOrganization,
      emailVerified,
      emailVerificationCodeHash: hashCode(code),
      emailVerificationExpiresAt: verificationExpiry(),
      emailVerificationAttempts: 0,
    })
    try {
      await sendCode(user, code)
    } catch (error) {
      user.emailVerificationCodeHash = ''
      user.emailVerificationExpiresAt = null
      await user.save()
      console.error(`Verification email could not be sent: ${error.message}`)
      return res.status(503).json({ message: 'Account created, but the verification email could not be sent. Please request a new code.' })
    }
    return res.status(201).json({
      message: 'Account created. Check your email for a verification code.',
      email,
    })
  } catch (error) {
    return res.status(400).json({ message: error.message || 'Could not register' })
  }
})

// POST /api/auth/verify-email — public.
router.post('/verify-email', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase()
  const code = String(req.body.code || '').trim()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ message: 'Enter the email address and 6-digit code' })
  }

  const user = await User.findOne({ email })
  if (!user || user.emailVerified) {
    return res.status(400).json({ message: 'This verification code is invalid or expired' })
  }
  if (
    !user.emailVerificationCodeHash ||
    !user.emailVerificationExpiresAt ||
    user.emailVerificationExpiresAt <= new Date()
  ) {
    return res.status(400).json({ message: 'This verification code is invalid or expired' })
  }
  if (user.emailVerificationAttempts >= 5) {
    return res.status(429).json({ message: 'Too many incorrect codes. Request a new verification code.' })
  }

  const suppliedHash = Buffer.from(hashCode(code), 'hex')
  const storedHash = Buffer.from(user.emailVerificationCodeHash, 'hex')
  const matches =
    suppliedHash.length === storedHash.length &&
    timingSafeEqual(suppliedHash, storedHash)
  if (!matches) {
    const updated = await User.findOneAndUpdate(
      {
        _id: user._id,
        emailVerificationCodeHash: user.emailVerificationCodeHash,
        emailVerificationAttempts: { $lt: 5 },
      },
      { $inc: { emailVerificationAttempts: 1 } },
      { new: true },
    )
    if (!updated || updated.emailVerificationAttempts >= 5) {
      return res.status(429).json({ message: 'Too many incorrect codes. Request a new verification code.' })
    }
    return res.status(400).json({ message: 'This verification code is invalid or expired' })
  }

  const verifiedUser = await User.findOneAndUpdate(
    {
      _id: user._id,
      emailVerified: { $ne: true },
      emailVerificationCodeHash: user.emailVerificationCodeHash,
      emailVerificationExpiresAt: { $gt: new Date() },
      emailVerificationAttempts: { $lt: 5 },
    },
    {
      $set: {
        emailVerified: true,
        emailVerificationCodeHash: '',
        emailVerificationExpiresAt: null,
        emailVerificationSentAt: null,
        emailVerificationAttempts: 0,
      },
    },
    { new: true },
  )
  if (!verifiedUser) {
    return res.status(400).json({ message: 'This verification code is invalid or expired' })
  }
  return res.json({ token: sign(verifiedUser), user: safeUser(verifiedUser) })
})

// POST /api/auth/resend-verification — public; unknown addresses get a generic response.
router.post('/resend-verification', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ message: 'Enter a valid email address' })
  }

  const user = await User.findOne({ email })
  if (!user || user.emailVerified) {
    return res.json({ message: 'If that account needs verification, a code has been sent.' })
  }

  const now = new Date()
  const code = createVerificationCode()
  const cutoff = new Date(now.getTime() - 60 * 1000)
  const updated = await User.findOneAndUpdate(
    {
      _id: user._id,
      emailVerified: { $ne: true },
      $or: [
        { emailVerificationSentAt: null },
        { emailVerificationSentAt: { $exists: false } },
        { emailVerificationSentAt: { $lte: cutoff } },
      ],
    },
    {
      $set: {
        emailVerificationCodeHash: hashCode(code),
        emailVerificationExpiresAt: verificationExpiry(),
        emailVerificationSentAt: now,
        emailVerificationAttempts: 0,
      },
    },
    { new: true },
  )
  if (!updated) {
    return res.status(429).json({ message: 'Please wait a minute before requesting another code.' })
  }

  try {
    await sendVerificationEmail(updated.email, code)
  } catch (error) {
    await User.updateOne(
      { _id: updated._id, emailVerificationCodeHash: hashCode(code) },
      { $set: { emailVerificationCodeHash: '', emailVerificationExpiresAt: null, emailVerificationSentAt: null, emailVerificationAttempts: 0 } },
    )
    console.error(`Verification email could not be resent: ${error.message}`)
    return res.status(503).json({ message: 'The verification email could not be sent. Please try again later.' })
  }
  return res.json({ message: 'If that account needs verification, a code has been sent.' })
})

// POST /api/auth/login — public.
router.post('/login', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase()
  const password = String(req.body.password || '')
  const user = await User.findOne({ email })
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ message: 'Invalid email or password' })
  }
  if (!user.emailVerified) {
    return res.status(403).json({ message: 'Please verify your email before logging in' })
  }
  return res.json({ token: sign(user), user: safeUser(user) })
})

export default router
