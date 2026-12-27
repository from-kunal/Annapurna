import mongoose from 'mongoose';

const foodListingSchema = new mongoose.Schema({
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  shopName: { type: String, required: true, trim: true, maxlength: 100 },
  sellerPhone: { type: String, required: true, trim: true, maxlength: 20 },
  sellerAddress: { type: String, trim: true, maxlength: 200 },
  preparedAt: { type: Date },
  storageNotes: { type: String, trim: true, maxlength: 300 },
  isUnserved: { type: Boolean, default: false },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  category: { type: String, required: true, trim: true, maxlength: 50 },
  quantity: { type: Number, required: true, min: 1 },
  unit: { type: String, required: true, enum: ['piece', 'kg', 'pack', 'litre', 'box', 'serving', 'tray'] },
  expiryDate: { type: Date, required: true },
  listingType: { type: String, required: true, enum: ['sale', 'donation'] },
  mrp: { type: Number, min: 1 },
  discountPercent: { type: Number, min: 0, max: 50 },
  salePrice: { type: Number, min: 0 },
  description: { type: String, trim: true, maxlength: 500 },
  status: { type: String, enum: ['available', 'reserved', 'claimed', 'expired'], default: 'available' },
  claimedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  claimedAt: { type: Date },
  ngoNotificationStatus: {
    type: String,
    enum: ['not_applicable', 'pending', 'sent', 'failed', 'no_recipients'],
    default: 'not_applicable'
  },
  ngoNotificationCount: { type: Number, default: 0 },
  ngoNotificationError: { type: String, maxlength: 300 }
}, { timestamps: true });

export default mongoose.model('FoodListing', foodListingSchema);
