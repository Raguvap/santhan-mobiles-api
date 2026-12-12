import Customer from '../models/Customer.js';
import Order from '../models/Order.js';
import HttpError from '../utils/HttpError.js';

const normalizeMobile = (value) => value.replace(/\D/g, '');

export async function getMyProfile(req, res) {
  res.json({ customer: req.customer });
}

export async function updateMyProfile(req, res) {
  const customer = req.customer;
  if (req.body.name !== undefined) customer.name = req.body.name;
  if (req.body.email !== undefined) customer.email = req.body.email.toLowerCase();
  if (req.body.mobile !== undefined) customer.mobile = normalizeMobile(req.body.mobile);
  if (req.body.address !== undefined) customer.address = req.body.address;
  try {
    await customer.save();
  } catch (error) {
    if (error.code === 11000) {
      if (error.keyPattern?.email) throw new HttpError(409, 'An account with this email already exists.');
      if (error.keyPattern?.mobile) throw new HttpError(409, 'An account with this mobile number already exists.');
    }
    throw error;
  }
  res.json({
    customer: {
      id: customer.id,
      name: customer.name,
      email: customer.email,
      mobile: customer.mobile,
      address: customer.address,
      role: 'customer',
    },
  });
}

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
