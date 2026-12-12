import mongoose from 'mongoose';

const itemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  name: { type: String, required: true, trim: true },
  image: { type: String, default: '' },
  quantity: { type: Number, required: true, min: 1, validate: Number.isInteger },
  unitPrice: { type: Number, required: true, min: 0 },
}, { _id: false });

const orderSchema = new mongoose.Schema({
  orderId: { type: String, required: true, unique: true, index: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
  customerName: { type: String, required: true, trim: true, maxlength: 100 },
  mobile: { type: String, required: true, trim: true, maxlength: 20, index: true },
  address: { type: String, trim: true, maxlength: 500, default: '' },
  city: { type: String, trim: true, maxlength: 100, default: '' },
  state: { type: String, trim: true, maxlength: 100, default: '' },
  pincode: { type: String, trim: true, maxlength: 20, default: '' },
  idempotencyKey: { type: String, trim: true, maxlength: 128, select: false },
  items: { type: [itemSchema], required: true, validate: (items) => items.length > 0 },
  subtotal: { type: Number, required: true, min: 0 },
  total: { type: Number, required: true, min: 0 },
  fulfillment: { type: String, enum: ['pickup', 'delivery'], required: true },
  paymentMethod: { type: String, enum: ['cash_on_delivery', 'cash_at_store'], required: true },
  status: { type: String, enum: ['Pending', 'Confirmed', 'Processing', 'Ready for Pickup', 'Shipped', 'Delivered', 'Cancelled'], default: 'Pending', index: true },
  notes: { type: String, trim: true, maxlength: 500, default: '' },
}, { timestamps: true });

orderSchema.index({ createdAt: -1 });
orderSchema.index(
  { customer: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } },
);
export default mongoose.models.Order || mongoose.model('Order', orderSchema);
