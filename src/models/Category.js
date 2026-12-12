import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  description: { type: String, trim: true, maxlength: 300, default: '' },
  image: { type: String, trim: true, maxlength: 2048, default: '' },
  isActive: { type: Boolean, default: true, index: true },
}, { timestamps: true });

export default mongoose.models.Category || mongoose.model('Category', categorySchema);
