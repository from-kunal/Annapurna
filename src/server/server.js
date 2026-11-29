import './src/config/env.js'
import app from './src/app.js'
import { connectDB } from './src/config/db.js'

const port = process.env.PORT || 5000

connectDB()
  .then(() => {
    app.listen(port, () => {
      console.log(`Annapurna API listening on http://localhost:${port}/api`)
    })
  })
  .catch((error) => {
    console.error(error.message)
    process.exit(1)
  })
