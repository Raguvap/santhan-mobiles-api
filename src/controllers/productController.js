import mongoose from 'mongoose';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import HttpError from '../utils/HttpError.js';
import slugify from '../utils/slugify.js';

function productPayload(body, currentProduct) {
  const payload = {};
  for (const field of ['name', 'brand', 'category', 'description', 'price', 'discountPrice', 'stock', 'images', 'specifications', 'featured', 'isActive']) {
    if (Object.hasOwn(body, field)) payload[field] = body[field];
  }
  const name = payload.name ?? currentProduct?.name;
  const brand = payload.brand ?? currentProduct?.brand;
  if (name) payload.slug = slugify([name, brand].filter(Boolean).join(' '));
  if (payload.discountPrice === null || payload.discountPrice === '') payload.discountPrice = null;
  return payload;
}

function validatePrice(price, discountPrice) {
  if (discountPrice != null && Number(discountPrice) >= 0 && Number(discountPrice) > Number(price)) {
    throw new HttpError(400, 'Discount price cannot be greater than the regular price.');
  }
}

export async function listProducts(req, res) {
  const { search, category, brand, featured, sort } = req.query;
  const filter = { isActive: true };
  if (category) {
    if (mongoose.isValidObjectId(category)) filter.category = category;
    else {
      const found = await Category.findOne({ slug: category, isActive: true }).select('_id');
      if (!found) return res.json({ products: [], total: 0 });
      filter.category = found._id;
    }
  }
  if (brand) filter.brand = brand;
  if (featured === 'true') filter.featured = true;
  if (req.query.onSale === 'true') filter.$expr = { $and: [{ $ne: ['$discountPrice', null] }, { $lt: ['$discountPrice', '$price'] }] };
  if (search?.trim()) filter.$text = { $search: search.trim().slice(0, 100) };
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 24, 1), 100);
  const page = Math.min(Math.max(Number.parseInt(req.query.page, 10) || 1, 1), 10000);
  const sortBy = sort === 'price_asc' ? { price: 1 } : sort === 'price_desc' ? { price: -1 } : sort === 'newest' ? { createdAt: -1 } : sort === 'best_selling' ? { salesCount: -1, createdAt: -1 } : { featured: -1, createdAt: -1 };
  const [products, total] = await Promise.all([
    Product.find(filter).populate('category', 'name slug').sort(sortBy).skip((page - 1) * limit).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);
  res.json({ products, total, page, pages: Math.ceil(total / limit) });
}

export async function listAdminProducts(req, res) {
  const filter = {};
  if (req.query.search?.trim()) filter.$text = { $search: req.query.search.trim().slice(0, 100) };
  const limit = Math.min(Number.parseInt(req.query.limit, 10) || 100, 100);
  const products = await Product.find(filter).populate('category', 'name slug').sort({ updatedAt: -1 }).limit(limit).lean();
  res.json({ products, total: await Product.countDocuments(filter) });
}

export async function getProduct(req, res) {
  const product = await Product.findOne({ _id: req.params.id, isActive: true }).populate('category', 'name slug').lean();
  if (!product) throw new HttpError(404, 'Product not found.');
  res.json({ product });
}

export async function getAdminProduct(req, res) {
  const product = await Product.findById(req.params.id).populate('category', 'name slug').lean();
  if (!product) throw new HttpError(404, 'Product not found.');
  res.json({ product });
}

export async function createProduct(req, res) {
  const payload = productPayload(req.body);
  validatePrice(payload.price, payload.discountPrice);
  const category = await Category.findById(payload.category);
  if (!category) throw new HttpError(400, 'Choose a valid product category.');
  const product = await Product.create(payload);
  await product.populate('category', 'name slug');
  res.status(201).json({ product });
}

export async function updateProduct(req, res) {
  const current = await Product.findById(req.params.id);
  if (!current) throw new HttpError(404, 'Product not found.');
  const payload = productPayload(req.body, current);
  if (payload.category && !await Category.exists({ _id: payload.category })) throw new HttpError(400, 'Choose a valid product category.');
  validatePrice(payload.price ?? current.price, payload.discountPrice === undefined ? current.discountPrice : payload.discountPrice);
  const product = await Product.findByIdAndUpdate(
    req.params.id,
    { $set: payload },
    { new: true, runValidators: true },
  );
  if (!product) throw new HttpError(404, 'Product not found.');
  await product.populate('category', 'name slug');
  res.json({ product });
}

export async function deleteProduct(req, res) {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) throw new HttpError(404, 'Product not found.');
  res.json({ message: 'Product deleted.' });
}
