import mongoose from 'mongoose';

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 160 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  brand: { type: String, trim: true, maxlength: 80, default: '', index: true },
  category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
  description: { type: String, required: true, trim: true, maxlength: 5000 },
  images: [{ type: String, trim: true, maxlength: 2048 }],
  price: { type: Number, required: true, min: 0 },
  discountPrice: { type: Number, min: 0, default: null },
  stock: { type: Number, required: true, min: 0, default: 0, validate: Number.isInteger },
  salesCount: { type: Number, min: 0, default: 0, validate: Number.isInteger },
  specifications: { type: mongoose.Schema.Types.Mixed, default: {} },
  featured: { type: Boolean, default: false, index: true },
  isActive: { type: Boolean, default: true, index: true },
}, { timestamps: true });

productSchema.index({ name: 'text', brand: 'text', description: 'text' });

export default mongoose.models.Product || mongoose.model('Product', productSchema);
