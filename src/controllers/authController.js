import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';
import Customer from '../models/Customer.js';
import HttpError from '../utils/HttpError.js';

function cookieOptions() {
  const sameSite = process.env.COOKIE_SAME_SITE || (process.env.NODE_ENV === 'production' ? 'none' : 'lax');
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' || sameSite === 'none',
    sameSite,
    path: '/',
    maxAge: 8 * 60 * 60 * 1000,
  };
}

function customerCookieOptions() {
  const sameSite = process.env.COOKIE_SAME_SITE || (process.env.NODE_ENV === 'production' ? 'none' : 'lax');
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' || sameSite === 'none',
    sameSite,
    path: '/',
    maxAge: 30 * 24 * 60 * 60 * 1000,
  };
}

function customerPayload(customer) {
  return {
    id: customer.id,
    name: customer.name,
    email: customer.email,
    mobile: customer.mobile,
    address: customer.address,
    role: 'customer',
  };
}

function signCustomerIn(customer, res) {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be configured with at least 32 characters.');
  const token = jwt.sign({ sub: customer.id, role: 'customer' }, process.env.JWT_SECRET, { expiresIn: '30d', algorithm: 'HS256' });
  res.cookie('sm_customer', token, customerCookieOptions());
}

const normalizeMobile = (value) => value.replace(/\D/g, '');

export async function signup(req, res) {
  const { name, email, mobile, password } = req.body;
  const normalizedMobile = normalizeMobile(mobile);
  const passwordHash = await bcrypt.hash(password, 12);
  let customer;
  try {
    const existing = await Customer.findOne({ mobile: normalizedMobile, passwordHash: { $exists: false } });
    if (existing) {
      if (existing.email && existing.email !== email.toLowerCase()) {
        throw new HttpError(409, 'This mobile number is already linked to another email address.');
      }
      existing.name = name;
      existing.email = email.toLowerCase();
      existing.passwordHash = passwordHash;
      existing.role = 'customer';
      customer = await existing.save();
    } else {
      customer = await Customer.create({
        name,
        email: email.toLowerCase(),
        mobile: normalizedMobile,
        passwordHash,
        role: 'customer',
      });
    }
  } catch (error) {
    if (error.code === 11000) {
      if (error.keyPattern?.email) throw new HttpError(409, 'An account with this email already exists.');
      if (error.keyPattern?.mobile) throw new HttpError(409, 'An account with this mobile number already exists.');
    }
    throw error;
  }
  signCustomerIn(customer, res);
  res.status(201).json({ customer: customerPayload(customer) });
}

export async function customerLogin(req, res) {
  const customer = await Customer.findOne({
    email: req.body.email.toLowerCase(),
    role: 'customer',
    passwordHash: { $exists: true },
  }).select('+passwordHash');
  const passwordMatches = customer && await bcrypt.compare(req.body.password, customer.passwordHash);
  if (!passwordMatches) throw new HttpError(401, 'Email or password is incorrect.');
  signCustomerIn(customer, res);
  res.json({ customer: customerPayload(customer) });
}

export function customerLogout(req, res) {
  const options = customerCookieOptions();
  delete options.maxAge;
  res.clearCookie('sm_customer', options);
  res.json({ message: 'Signed out.' });
}

export function customerMe(req, res) {
  res.json({ customer: customerPayload(req.customer) });
}

export async function login(req, res) {
  const email = req.body.email.toLowerCase();
  const admin = await Admin.findOne({ email, isActive: true }).select('+passwordHash');
  const passwordMatches = admin && await bcrypt.compare(req.body.password, admin.passwordHash);
  if (!passwordMatches) throw new HttpError(401, 'Email or password is incorrect.');
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be configured with at least 32 characters.');
  const token = jwt.sign({ sub: admin.id, role: admin.role }, process.env.JWT_SECRET, { expiresIn: '8h', algorithm: 'HS256' });
  res.cookie('sm_admin', token, cookieOptions());
  res.json({ admin: { id: admin.id, name: admin.name, email: admin.email, role: admin.role } });
}

export function logout(req, res) {
  const options = cookieOptions();
  delete options.maxAge;
  res.clearCookie('sm_admin', options);
  res.json({ message: 'Signed out.' });
}

export function me(req, res) {
  res.json({ admin: { id: req.admin.id, name: req.admin.name, email: req.admin.email, role: req.admin.role } });
}
