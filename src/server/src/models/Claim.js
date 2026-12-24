import mongoose from 'mongoose'

const claimSchema = new mongoose.Schema(
  {
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
    ngo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    quantity: { type: Number, default: 1, min: 1 },
    donorConfirmed: { type: Boolean, default: false },
    ngoConfirmed: { type: Boolean, default: false },
    sellerConfirmed: { type: Boolean, default: false },
    customerConfirmed: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['pending', 'completed', 'cancelled'],
      default: 'pending',
    },
    pickedUpAt: { type: Date, default: null },
  },
  { timestamps: true },
)

claimSchema.index({ listing: 1 })
claimSchema.index({ ngo: 1, createdAt: -1 })

export default mongoose.model('Claim', claimSchema)
