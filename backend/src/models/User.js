import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, minlength: 8, select: false },
  sessionVersion: { type: Number, default: 0, min: 0 },
  role: {
    type: String,
    enum: ['customer', 'shopkeeper', 'grocery_store', 'hotel', 'restaurant', 'party_venue', 'ngo'],
    default: 'customer',
    required: true
  },
  phone: { type: String, trim: true, maxlength: 20 },
  organizationName: { type: String, trim: true, maxlength: 100 },
  address: { type: String, trim: true, maxlength: 200 },
  isVerified: { type: Boolean, default: false },
  verificationCodeHash: { type: String, select: false },
  verificationCodeExpires: { type: Date, select: false },
  passwordResetCodeHash: { type: String, select: false },
  passwordResetCodeExpires: { type: Date, select: false },
  passwordResetAttempts: { type: Number, default: 0, select: false }
}, { timestamps: true });

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

export default mongoose.model('User', userSchema);
