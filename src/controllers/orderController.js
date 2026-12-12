import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import Customer from '../models/Customer.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import HttpError from '../utils/HttpError.js';

const ORDER_STATUSES = ['Pending', 'Confirmed', 'Processing', 'Ready for Pickup', 'Shipped', 'Delivered', 'Cancelled'];
const normalizeMobile = (value) => value.replace(/\D/g, '');

export async function createOrder(req, res) {
  const { name, mobile, address = '', fulfillment, paymentMethod, notes = '', items } = req.body;
  const normalizedMobile = normalizeMobile(mobile);
  if (normalizedMobile.length < 8 || normalizedMobile.length > 15) throw new HttpError(400, 'Enter a valid mobile number.');
  if (fulfillment === 'delivery' && !address.trim()) throw new HttpError(400, 'A delivery address is required.');

  const quantityById = new Map();
  for (const item of items) {
    const key = item.product.toString();
    quantityById.set(key, (quantityById.get(key) || 0) + Number(item.quantity));
  }
  const session = await mongoose.startSession();
  let createdOrder;
  try {
    await session.withTransaction(async () => {
      const customer = await Customer.findOneAndUpdate(
        { mobile: normalizedMobile },
        { $set: { name, address }, $setOnInsert: { mobile: normalizedMobile } },
        { new: true, upsert: true, runValidators: true, session },
      );
      const productIds = [...quantityById.keys()];
      const products = await Product.find({ _id: { $in: productIds }, isActive: true }).session(session);
      if (products.length !== productIds.length) throw new HttpError(400, 'One or more selected products are no longer available.');
      const productById = new Map(products.map((product) => [product.id, product]));
      const orderItems = [];
      let total = 0;
      for (const [productId, quantity] of quantityById) {
        const product = productById.get(productId);
        const reserved = await Product.updateOne(
          { _id: product._id, isActive: true, stock: { $gte: quantity } },
          { $inc: { stock: -quantity, salesCount: quantity } },
          { session },
        );
        if (reserved.modifiedCount !== 1) throw new HttpError(409, `${product.name} does not have enough stock.`);
        const unitPrice = product.discountPrice ?? product.price;
        total += unitPrice * quantity;
        orderItems.push({ product: product._id, name: product.name, image: product.images[0] || '', quantity, unitPrice });
      }
      [createdOrder] = await Order.create([{
        orderId: `SM-${randomBytes(4).toString('hex').toUpperCase()}`,
        customer: customer._id,
        customerName: name,
        mobile: normalizedMobile,
        address: address.trim(),
        items: orderItems,
        subtotal: total,
        total,
        fulfillment,
        paymentMethod,
        notes: notes.trim(),
      }], { session });
      await Customer.updateOne({ _id: customer._id }, { $inc: { orderCount: 1 }, $set: { lastOrderAt: new Date() } }, { session });
    });
  } finally {
    await session.endSession();
  }
  res.status(201).json({ order: createdOrder });
}

export async function listOrders(req, res) {
  const filter = {};
  if (req.query.status && ORDER_STATUSES.includes(req.query.status)) filter.status = req.query.status;
  if (req.query.from || req.query.to) {
    filter.createdAt = {};
    if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
    if (req.query.to) filter.createdAt.$lte = new Date(req.query.to);
  }
  if (req.query.search?.trim()) {
    const search = req.query.search.trim().slice(0, 100);
    filter.$or = [
      { orderId: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
      { customerName: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
      { mobile: normalizeMobile(search) },
    ];
  }
  const limit = Math.min(Number.parseInt(req.query.limit, 10) || 100, 100);
  const orders = await Order.find(filter).populate('customer', 'name mobile').sort({ createdAt: -1 }).limit(limit).lean();
  res.json({ orders, total: await Order.countDocuments(filter) });
}

export async function getOrder(req, res) {
  const order = await Order.findById(req.params.id).populate('customer', 'name mobile').lean();
  if (!order) throw new HttpError(404, 'Order not found.');
  res.json({ order });
}

export async function trackOrder(req, res) {
  const mobile = normalizeMobile(req.query.mobile || '');
  const orderId = req.query.orderId?.trim().toUpperCase();
  if (!orderId || mobile.length < 8) throw new HttpError(400, 'Enter a valid order number and mobile number.');
  const order = await Order.findOne({ orderId, mobile }).select('orderId items status fulfillment createdAt').lean();
  if (!order) throw new HttpError(404, 'We could not find an order matching those details.');
  res.json({ order });
}

export async function updateOrderStatus(req, res) {
  const { status } = req.body;
  if (!ORDER_STATUSES.includes(status)) throw new HttpError(400, 'Choose a valid order status.');
  const session = await mongoose.startSession();
  let updated;
  try {
    await session.withTransaction(async () => {
      const order = await Order.findById(req.params.id).session(session);
      if (!order) throw new HttpError(404, 'Order not found.');
      if (order.status === 'Cancelled' && status !== 'Cancelled') throw new HttpError(409, 'A cancelled order cannot be reopened.');
      if (order.status === 'Delivered' && status === 'Cancelled') throw new HttpError(409, 'A delivered order cannot be cancelled.');
      if (order.status !== 'Cancelled' && status === 'Cancelled') {
        for (const item of order.items) {
          await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity, salesCount: -item.quantity } }, { session });
        }
        await Customer.updateOne({ _id: order.customer }, { $inc: { orderCount: -1 } }, { session });
      }
      if (order.status !== status && status === 'Delivered') {
        await Customer.updateOne({ _id: order.customer }, { $inc: { totalSpent: order.total } }, { session });
      } else if (order.status === 'Delivered' && status !== 'Delivered') {
        await Customer.updateOne({ _id: order.customer }, { $inc: { totalSpent: -order.total } }, { session });
      }
      order.status = status;
      await order.save({ session });
      updated = order;
    });
  } finally {
    await session.endSession();
  }
  res.json({ order: updated });
}

export { ORDER_STATUSES };
