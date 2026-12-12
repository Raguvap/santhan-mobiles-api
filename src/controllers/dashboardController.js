import Category from '../models/Category.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';

export async function getDashboard(req, res) {
  const [totalProducts, totalCategories, totalOrders, pendingOrders, completedOrders, sales, recentOrders, lowStockProducts] = await Promise.all([
    Product.countDocuments({}),
    Category.countDocuments({}),
    Order.countDocuments({}),
    Order.countDocuments({ status: { $in: ['Pending', 'Confirmed', 'Processing'] } }),
    Order.countDocuments({ status: 'Delivered' }),
    Order.aggregate([{ $match: { status: 'Delivered' } }, { $group: { _id: null, total: { $sum: '$total' } } }]),
    Order.find({}).populate('customer', 'name').sort({ createdAt: -1 }).limit(6).lean(),
    Product.find({ isActive: true, stock: { $lte: 5 } }).select('name stock').sort({ stock: 1 }).limit(8).lean(),
  ]);
  res.json({ dashboard: { totalProducts, totalCategories, totalOrders, pendingOrders, completedOrders, totalSales: sales[0]?.total || 0, recentOrders, lowStockProducts } });
}
