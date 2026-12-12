import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import Admin from '../models/Admin.js';
import Category from '../models/Category.js';
import slugify from '../utils/slugify.js';

const defaultCategories = [
  'Smartphones',
  'Feature Phones',
  'Mobile Accessories',
  'Chargers',
  'Earphones and Headphones',
  'Bluetooth Speakers',
  'Power Banks',
  'Mobile Cases and Covers',
  'Screen Guards',
  'Smart Watches',
];

try {
  await connectDB();
  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME = 'Store administrator' } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) {
    throw new Error('Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters in the backend environment.');
  }
  const email = ADMIN_EMAIL.trim().toLowerCase();
  const existing = await Admin.findOne({ email });
  if (existing) throw new Error('An administrator with ADMIN_EMAIL already exists. No account was changed.');
  await Admin.create({ name: ADMIN_NAME, email, passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12) });
  for (const name of defaultCategories) {
    await Category.updateOne({ slug: slugify(name) }, { $setOnInsert: { name, slug: slugify(name) } }, { upsert: true });
  }
  console.log('Admin created and default categories ensured.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
