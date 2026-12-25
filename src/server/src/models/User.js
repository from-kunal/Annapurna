import mongoose from 'mongoose'

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 6 },
    role: { type: String, enum: ['donor', 'ngo', 'customer', 'supermarket', 'admin'], required: true },
    organizationType: {
      type: String,
      enum: ['individual', 'restaurant', 'hotel', 'canteen', 'ngo', 'supermarket', 'grocery', 'other', ''],
      default: '',
      trim: true,
    },
    organizationVerified: { type: Boolean, default: false },
    isVerifiedOrganization: { type: Boolean, default: false },
    emailVerified: { type: Boolean, default: false },
    emailVerificationCodeHash: { type: String, default: '' },
    emailVerificationExpiresAt: { type: Date, default: null },
    emailVerificationSentAt: { type: Date, default: null },
    emailVerificationAttempts: { type: Number, default: 0 },
    // Optional: an individual posting one-off surplus has no organisation,
    // so registration defaults this to `name`.
    orgName: { type: String, default: '', trim: true },
    city: { type: String, required: true, trim: true },
    phone: { type: String, default: '', trim: true },
  },
  { timestamps: true },
)

export default mongoose.model('User', userSchema)
