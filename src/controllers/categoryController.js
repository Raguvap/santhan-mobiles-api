import Category from '../models/Category.js';
import Product from '../models/Product.js';
import HttpError from '../utils/HttpError.js';
import slugify from '../utils/slugify.js';

export async function listCategories(req, res) {
  const filter = req.admin ? {} : { isActive: true };
  const categories = await Category.find(filter).sort({ name: 1 }).lean();
  const counts = await Product.aggregate([
    { $match: { isActive: true } },
    { $group: { _id: '$category', count: { $sum: 1 } } },
  ]);
  const countById = new Map(counts.map((row) => [row._id.toString(), row.count]));
  res.json({ categories: categories.map((item) => ({ ...item, productCount: countById.get(item._id.toString()) || 0 })) });
}

export async function createCategory(req, res) {
  const category = await Category.create({
    name: req.body.name,
    slug: slugify(req.body.name),
    description: req.body.description || '',
    image: req.body.image || '',
  });
  res.status(201).json({ category });
}

export async function updateCategory(req, res) {
  const category = await Category.findById(req.params.id);
  if (!category) throw new HttpError(404, 'Category not found.');
  if (req.body.name !== undefined) {
    category.name = req.body.name;
    category.slug = slugify(req.body.name);
  }
  for (const field of ['description', 'image', 'isActive']) {
    if (req.body[field] !== undefined) category[field] = req.body[field];
  }
  await category.save();
  res.json({ category });
}

export async function deleteCategory(req, res) {
  const [category, products] = await Promise.all([
    Category.findById(req.params.id),
    Product.exists({ category: req.params.id }),
  ]);
  if (!category) throw new HttpError(404, 'Category not found.');
  if (products) throw new HttpError(409, 'Move or delete this category’s products before deleting it.');
  await category.deleteOne();
  res.json({ message: 'Category deleted.' });
}
