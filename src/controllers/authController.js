import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';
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
