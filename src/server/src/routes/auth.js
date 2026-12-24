import express from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import User from '../models/User.js'

const router = express.Router()

const safeUser = (user) => {
  const value = typeof user.toObject === 'function' ? user.toObject() : { ...user }
  delete value.password
  delete value.__v
  return value
}

const sign = (user) =>
  jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '7d' },
  )

// POST /api/auth/register — public, donors and NGOs only.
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
    // Verification flags can only be set by seeded/demo data or an admin flow.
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
    })
    return res.status(201).json({ token: sign(user), user: safeUser(user) })
  } catch (error) {
    return res.status(400).json({ message: error.message || 'Could not register' })
  }
})

// POST /api/auth/login — public.
router.post('/login', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase()
  const password = String(req.body.password || '')
  const user = await User.findOne({ email })
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ message: 'Invalid email or password' })
  }
  return res.json({ token: sign(user), user: safeUser(user) })
})

export default router
