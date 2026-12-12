import mongoose from 'mongoose';

const adminSchema = new mongoose.Schema({
  name: { type: String, trim: true, maxlength: 100, default: 'Store administrator' },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254, index: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['admin'], default: 'admin', required: true },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

export default mongoose.models.Admin || mongoose.model('Admin', adminSchema);
