import mongoose from 'mongoose'

export async function connectDB() {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is missing. Copy .env.example to .env and fill it in.')
  }

  mongoose.connection.on('error', (error) => {
    console.error('MongoDB error:', error.message)
  })

  await mongoose.connect(process.env.MONGO_URI)
  console.log('MongoDB connected')
  return mongoose.connection
}
