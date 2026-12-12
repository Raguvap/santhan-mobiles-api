import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import Cart from '../models/Cart.js';
import Customer from '../models/Customer.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import HttpError from '../utils/HttpError.js';

const ORDER_STATUSES = ['Pending', 'Confirmed', 'Processing', 'Ready for Pickup', 'Shipped', 'Delivered', 'Cancelled'];
const normalizeMobile = (value) => value.replace(/\D/g, '');

export async function createLegacyOrder(req, res) {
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
        { mobile: normalizedMobile, passwordHash: { $exists: false } },
        { $setOnInsert: { name, mobile: normalizedMobile, address, role: 'customer' } },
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
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.mobile) {
      throw new HttpError(409, 'Use your customer account to place an order with this mobile number.');
    }
    throw error;
  } finally {
    await session.endSession();
  }
  res.status(201).json({ order: createdOrder });
}

export async function createCustomerOrder(req, res) {
  const { address, city, state, pincode, notes = '' } = req.body;
  const idempotencyKey = req.get('Idempotency-Key');
  const customerId = req.customer._id;
  const existingOrder = await Order.findOne({ customer: customerId, idempotencyKey });
  if (existingOrder) return res.json({ order: existingOrder });

  const session = await mongoose.startSession();
  let createdOrder;
  let wasCreated = false;
  try {
    await session.withTransaction(async () => {
      const alreadyCreated = await Order.findOne({ customer: customerId, idempotencyKey }).session(session);
      if (alreadyCreated) {
        createdOrder = alreadyCreated;
        return;
      }

      const cart = await Cart.findOne({ customer: customerId }).session(session);
      if (!cart?.items.length) throw new HttpError(400, 'Your cart is empty.');
      const quantityById = new Map();
      for (const item of cart.items) {
        const key = item.product.toString();
        quantityById.set(key, (quantityById.get(key) || 0) + item.quantity);
      }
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
        customer: customerId,
        customerName: req.customer.name,
        mobile: req.customer.mobile,
        address: address.trim(),
        city: city.trim(),
        state: state.trim(),
        pincode: pincode.trim(),
        idempotencyKey,
        items: orderItems,
        subtotal: total,
        total,
        fulfillment: 'delivery',
        paymentMethod: 'cash_on_delivery',
        notes: notes.trim(),
      }], { session });
      await Customer.updateOne({ _id: customerId }, { $inc: { orderCount: 1 }, $set: { lastOrderAt: new Date() } }, { session });
      await Cart.updateOne({ _id: cart._id, customer: customerId }, { $set: { items: [] } }, { session });
      wasCreated = true;
    });
  } catch (error) {
    if (error.code === 11000) {
      createdOrder = await Order.findOne({ customer: customerId, idempotencyKey });
      if (createdOrder) return res.json({ order: createdOrder });
    }
    throw error;
  } finally {
    await session.endSession();
  }
  res.status(wasCreated ? 201 : 200).json({ order: createdOrder });
}

export async function listMyOrders(req, res) {
  const limit = Math.min(Number.parseInt(req.query.limit, 10) || 50, 100);
  const orders = await Order.find({ customer: req.customer._id })
    .sort({ createdAt: -1 }).limit(limit).lean();
  res.json({ orders });
}

export async function getMyOrder(req, res) {
  const order = await Order.findOne({ _id: req.params.id, customer: req.customer._id }).lean();
  if (!order) throw new HttpError(404, 'Order not found.');
  res.json({ order });
}

export async function cancelMyOrder(req, res) {
  const session = await mongoose.startSession();
  let cancelledOrder;
  try {
    await session.withTransaction(async () => {
      const order = await Order.findOne({ _id: req.params.id, customer: req.customer._id }).session(session);
      if (!order) throw new HttpError(404, 'Order not found.');
      if (order.status !== 'Pending') throw new HttpError(409, 'Only pending orders can be cancelled.');

      for (const item of order.items) {
        await Product.updateOne(
          { _id: item.product },
          { $inc: { stock: item.quantity, salesCount: -item.quantity } },
          { session },
        );
      }
      await Customer.updateOne({ _id: order.customer }, { $inc: { orderCount: -1 } }, { session });
      order.status = 'Cancelled';
      await order.save({ session });
      cancelledOrder = order;
    });
  } finally {
    await session.endSession();
  }
  res.json({ order: cancelledOrder });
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
