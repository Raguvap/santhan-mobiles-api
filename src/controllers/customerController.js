import Customer from '../models/Customer.js';
import Order from '../models/Order.js';
import HttpError from '../utils/HttpError.js';

export async function listCustomers(req, res) {
  const filter = {};
  if (req.query.search?.trim()) {
    const search = req.query.search.trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [{ name: { $regex: search, $options: 'i' } }, { mobile: { $regex: search, $options: 'i' } }];
  }
  const customers = await Customer.find(filter).sort({ lastOrderAt: -1, createdAt: -1 }).limit(200).lean();
  res.json({ customers });
}

export async function getCustomer(req, res) {
  const customer = await Customer.findById(req.params.id).lean();
  if (!customer) throw new HttpError(404, 'Customer not found.');
  customer.orders = await Order.find({ customer: customer._id }).sort({ createdAt: -1 }).select('orderId total status items createdAt').limit(100).lean();
  res.json({ customer });
}
