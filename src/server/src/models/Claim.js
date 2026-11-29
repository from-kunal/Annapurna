import mongoose from 'mongoose'

const claimSchema = new mongoose.Schema(
  {
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
    ngo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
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
