import mongoose from 'mongoose'

const listingSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    category: {
      type: String,
      enum: ['cooked', 'raw', 'packaged', 'bakery', 'dairy'],
      required: true,
    },
    quantity: { type: Number, required: true, min: 0 },
    unit: { type: String, default: 'meals', trim: true },
    pickupAddress: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    pickupFrom: { type: Date, required: true },
    pickupUntil: { type: Date, required: true },
    donor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['available', 'claimed', 'picked_up', 'expired'],
      default: 'available',
    },
  },
  { timestamps: true },
)

listingSchema.index({ city: 1, status: 1, pickupUntil: 1 })

export default mongoose.model('Listing', listingSchema)
