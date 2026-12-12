import mongoose from 'mongoose';

const shopSettingsSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120, default: 'Santhan Mobiles' },
  logo: { type: String, trim: true, maxlength: 2048, default: '' },
  address: { type: String, trim: true, maxlength: 500, default: '' },
  phone: { type: String, trim: true, maxlength: 30, default: '' },
  whatsapp: { type: String, trim: true, maxlength: 30, default: '' },
  email: { type: String, lowercase: true, trim: true, maxlength: 254, default: '' },
  hours: { type: String, trim: true, maxlength: 200, default: '' },
  mapUrl: { type: String, trim: true, maxlength: 2048, default: '' },
  instagram: { type: String, trim: true, maxlength: 2048, default: '' },
  facebook: { type: String, trim: true, maxlength: 2048, default: '' },
}, { timestamps: true });

export default mongoose.models.ShopSettings || mongoose.model('ShopSettings', shopSettingsSchema);
