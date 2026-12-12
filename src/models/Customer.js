import mongoose from 'mongoose';

const customerSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  mobile: { type: String, required: true, trim: true, maxlength: 20, unique: true, index: true },
  address: { type: String, trim: true, maxlength: 500, default: '' },
  email: { type: String, lowercase: true, trim: true, maxlength: 254 },
  passwordHash: { type: String, select: false },
  role: { type: String, enum: ['customer'], default: 'customer', required: true },
  orderCount: { type: Number, default: 0, min: 0 },
  totalSpent: { type: Number, default: 0, min: 0 },
  lastOrderAt: { type: Date, default: null },
}, { timestamps: true });

customerSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: 'string', $gt: '' } } });

export default mongoose.models.Customer || mongoose.model('Customer', customerSchema);
