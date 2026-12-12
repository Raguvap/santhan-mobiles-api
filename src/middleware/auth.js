import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';
import Customer from '../models/Customer.js';
import asyncHandler from '../utils/asyncHandler.js';
import HttpError from '../utils/HttpError.js';

export const protect = asyncHandler(async (req, res, next) => {
  const token = req.cookies?.sm_admin;
  if (!token || !process.env.JWT_SECRET) throw new HttpError(401, 'Please sign in to continue.');
  let payload;
  try { payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] }); }
  catch { throw new HttpError(401, 'Your session has expired. Please sign in again.'); }
  if (payload.role !== 'admin') throw new HttpError(403, 'Administrator access is required.');
  const admin = await Admin.findById(payload.sub).select('name email role isActive');
  if (!admin || !admin.isActive || admin.role !== 'admin') throw new HttpError(401, 'Your admin account is not available.');
  req.admin = admin;
  next();
});

export function requireAdmin(req, res, next) {
  if (req.admin?.role !== 'admin') return next(new HttpError(403, 'Administrator access is required.'));
  next();
}

export const protectCustomer = asyncHandler(async (req, res, next) => {
  const token = req.cookies?.sm_customer;
  if (!token || !process.env.JWT_SECRET) throw new HttpError(401, 'Please sign in to continue.');
  let payload;
  try { payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] }); }
  catch { throw new HttpError(401, 'Your session has expired. Please sign in again.'); }
  if (payload.role !== 'customer') throw new HttpError(401, 'Your customer session is not available.');
  const customer = await Customer.findById(payload.sub).select('name email mobile address role');
  if (!customer || customer.role !== 'customer') throw new HttpError(401, 'Your customer account is not available.');
  req.customer = customer;
  next();
});
