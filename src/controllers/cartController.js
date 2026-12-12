import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import HttpError from '../utils/HttpError.js';

async function getOrCreateCart(customerId) {
  let cart = await Cart.findOne({ customer: customerId });
  if (!cart) {
    try {
      cart = await Cart.create({ customer: customerId, items: [] });
    } catch (error) {
      if (error.code !== 11000) throw error;
      cart = await Cart.findOne({ customer: customerId });
    }
  }
  return cart;
}

async function populatedCart(customerId) {
  const cart = await getOrCreateCart(customerId);
  await cart.populate('items.product', 'name images price discountPrice stock isActive');
  return cart;
}

export async function getCart(req, res) {
  const cart = await populatedCart(req.customer._id);
  res.json({ cart: { items: cart.items } });
}

export async function addCartItem(req, res) {
  const product = await Product.findOne({ _id: req.body.productId, isActive: true })
    .select('name stock');
  if (!product) throw new HttpError(404, 'Product not found or unavailable.');
  const cart = await getOrCreateCart(req.customer._id);
  const item = cart.items.find((entry) => entry.product.equals(product._id));
  const quantity = (item?.quantity || 0) + req.body.quantity;
  if (quantity > product.stock) throw new HttpError(409, `Only ${product.stock} ${product.name} available in stock.`);
  if (item) item.quantity = quantity;
  else cart.items.push({ product: product._id, quantity });
  await cart.save();
  await cart.populate('items.product', 'name images price discountPrice stock isActive');
  res.status(201).json({ cart: { items: cart.items } });
}

export async function updateCartItem(req, res) {
  const cart = await getOrCreateCart(req.customer._id);
  const item = cart.items.id(req.params.itemId);
  if (!item) throw new HttpError(404, 'Cart item not found.');
  const product = await Product.findOne({ _id: item.product, isActive: true }).select('name stock');
  if (!product) throw new HttpError(404, 'Product not found or unavailable.');
  if (req.body.quantity > product.stock) throw new HttpError(409, `Only ${product.stock} ${product.name} available in stock.`);
  item.quantity = req.body.quantity;
  await cart.save();
  await cart.populate('items.product', 'name images price discountPrice stock isActive');
  res.json({ cart: { items: cart.items } });
}

export async function removeCartItem(req, res) {
  const cart = await getOrCreateCart(req.customer._id);
  const item = cart.items.id(req.params.itemId);
  if (!item) throw new HttpError(404, 'Cart item not found.');
  item.deleteOne();
  await cart.save();
  await cart.populate('items.product', 'name images price discountPrice stock isActive');
  res.json({ cart: { items: cart.items } });
}
