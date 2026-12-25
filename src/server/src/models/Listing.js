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
    remainingQuantity: { type: Number, min: 0, default: function () { return this.quantity } },
    unit: { type: String, default: 'meals', trim: true },
    pickupAddress: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    pickupFrom: { type: Date, required: false },
    pickupUntil: { type: Date, required: false },
    donor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    listingType: { type: String, enum: ['donation', 'sale'], default: 'donation' },
    expiresAt: { type: Date, default: null },
    productCategory: { type: String, enum: ['products', 'household', null], default: null },
    productCondition: { type: String, enum: ['new', 'sealed', 'opened', 'used', ''], default: '' },
    imageUrl: { type: String, default: '', trim: true },
    mrp: { type: Number, min: 0, default: null },
    salePrice: { type: Number, min: 0, default: null },
    status: {
      type: String,
      enum: ['available', 'claimed', 'picked_up', 'expired', 'cancelled'],
      default: 'available',
    },
  },
  { timestamps: true },
)

listingSchema.index({ city: 1, status: 1, pickupUntil: 1 })

export default mongoose.model('Listing', listingSchema)
