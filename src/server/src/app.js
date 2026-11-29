import express from 'express'
import cors from 'cors'
import authRoutes from './routes/auth.js'
import listingRoutes from './routes/listings.js'
import claimRoutes from './routes/claims.js'
import statsRoutes from './routes/stats.js'
import leaderboardRoutes from './routes/leaderboard.js'

const app = express()

// CLIENT_ORIGIN accepts a comma-separated list (local + deployed frontend).
const origins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

app.use(
  cors({
    origin: origins,
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
)
app.use(express.json())

app.get('/api/health', (_req, res) => res.json({ ok: true }))
app.use('/api/auth', authRoutes)
app.use('/api/listings', listingRoutes)
app.use('/api/claims', claimRoutes)
app.use('/api/stats', statsRoutes)
app.use('/api/leaderboard', leaderboardRoutes)

// Unknown route -> the same { message } shape as every other error.
app.use((req, res) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` })
})

// Central error handler so clients always get JSON, never an HTML stack trace.
app.use((error, _req, res, _next) => {
  console.error(error)
  res.status(500).json({ message: 'Server error' })
})

export default app
