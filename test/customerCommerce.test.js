import assert from 'node:assert/strict';
import test from 'node:test';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import Admin from '../src/models/Admin.js';
import Cart from '../src/models/Cart.js';
import Customer from '../src/models/Customer.js';
import Order from '../src/models/Order.js';
import Product from '../src/models/Product.js';
import { signup } from '../src/controllers/authController.js';
import { createCustomerOrder, createLegacyOrder, getMyOrder } from '../src/controllers/orderController.js';
import { protect } from '../src/middleware/auth.js';

const originalSecret = process.env.JWT_SECRET;
process.env.JWT_SECRET = 'test-only-jwt-secret-that-is-long-enough';

function stub(target, key, implementation) {
  const original = target[key];
  target[key] = implementation;
  return () => { target[key] = original; };
}

function query(value) {
  return {
    session: async () => value,
    lean: async () => value,
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); },
  };
}

function response() {
  return {
    statusCode: 200,
    body: null,
    cookieName: null,
    status(code) { this.statusCode = code; return this; },
    cookie(name) { this.cookieName = name; return this; },
    json(value) { this.body = value; return this; },
  };
}

test('signup hashes the password and assigns only the customer role', async () => {
  let saved;
  const restores = [
    stub(Customer, 'findOne', async () => null),
    stub(Customer, 'create', async (value) => {
      saved = value;
      return { ...value, id: 'customer-id', address: '' };
    }),
  ];
  try {
    const res = response();
    await signup({
      body: {
        name: 'Test Customer',
        email: 'customer@example.com',
        mobile: '+91 98765 43210',
        password: 'strong-pass-123',
        role: 'admin',
      },
    }, res);

    assert.equal(saved.role, 'customer');
    assert.equal(saved.mobile, '919876543210');
    assert.notEqual(saved.passwordHash, 'strong-pass-123');
    assert.equal(await bcrypt.compare('strong-pass-123', saved.passwordHash), true);
    assert.equal(res.cookieName, 'sm_customer');
    assert.equal(res.body.customer.role, 'customer');
    assert.equal('passwordHash' in res.body.customer, false);
  } finally { restores.reverse().forEach((restore) => restore()); }
});

test('signup reports duplicate email addresses as a conflict', async () => {
  const restores = [
    stub(Customer, 'findOne', async () => null),
    stub(Customer, 'create', async () => {
      const error = new Error('Duplicate email index.');
      error.code = 11000;
      error.keyPattern = { email: 1 };
      throw error;
    }),
  ];
  try {
    await assert.rejects(
      signup({ body: { name: 'Test Customer', email: 'customer@example.com', mobile: '9876543210', password: 'strong-pass-123' } }, response()),
      (error) => error.status === 409 && /email already exists/i.test(error.message),
    );
  } finally { restores.reverse().forEach((restore) => restore()); }
});

test('signup upgrades an existing guest customer without losing their record', async () => {
  const guest = {
    id: 'existing-customer-id',
    name: 'Guest',
    mobile: '9876543210',
    address: 'Existing address',
    async save() { return this; },
  };
  const restores = [
    stub(Customer, 'findOne', async () => guest),
    stub(Customer, 'create', async () => { throw new Error('Should upgrade guest rather than create a new customer.'); }),
  ];
  try {
    const res = response();
    await signup({
      body: { name: 'Registered Customer', email: 'customer@example.com', mobile: '9876543210', password: 'strong-pass-123' },
    }, res);
    assert.equal(guest.email, 'customer@example.com');
    assert.equal(guest.name, 'Registered Customer');
    assert.notEqual(guest.passwordHash, 'strong-pass-123');
    assert.equal(res.body.customer.id, 'existing-customer-id');
  } finally { restores.reverse().forEach((restore) => restore()); }
});

test('legacy orders can still be placed without a customer password', async () => {
  const legacyCustomer = new Customer({ name: 'Guest Customer', mobile: '9876543210' });
  await legacyCustomer.validate();
});

test('admin middleware rejects a customer-role JWT', async () => {
  const token = jwt.sign({ sub: '000000000000000000000001', role: 'customer' }, process.env.JWT_SECRET);
  const restore = stub(Admin, 'findById', () => { throw new Error('Admin lookup must not run for a customer JWT.'); });
  try {
    let caught;
    await protect({ cookies: { sm_admin: token } }, {}, (error) => { caught = error; });
    assert.equal(caught?.status, 403);
  } finally { restore(); }
});

test('checkout uses current database prices and clears the cart within the transaction', async () => {
  const customerId = new mongoose.Types.ObjectId();
  const productId = new mongoose.Types.ObjectId();
  const product = { _id: productId, id: productId.toString(), name: 'Phone', images: ['image-url'], price: 1200, discountPrice: 999 };
  const cart = { _id: new mongoose.Types.ObjectId(), items: [{ product: productId, quantity: 2 }] };
  let reservation;
  let createdOrder;
  let clearedCart = false;
  const session = { withTransaction: async (callback) => callback(), endSession: async () => {} };
  const restores = [
    stub(mongoose, 'startSession', async () => session),
    stub(Order, 'findOne', () => query(null)),
    stub(Cart, 'findOne', () => query(cart)),
    stub(Product, 'find', () => ({ session: async () => [product] })),
    stub(Product, 'updateOne', async (filter, update) => { reservation = { filter, update }; return { modifiedCount: 1 }; }),
    stub(Order, 'create', async ([value]) => { createdOrder = value; return [value]; }),
    stub(Customer, 'updateOne', async () => ({ modifiedCount: 1 })),
    stub(Cart, 'updateOne', async () => { clearedCart = true; return { modifiedCount: 1 }; }),
  ];
  try {
    const res = response();
    await createCustomerOrder({
      customer: { _id: customerId, name: 'Test Customer', mobile: '9876543210' },
      body: { address: '1 Test Road', city: 'Chennai', state: 'Tamil Nadu', pincode: '600001', total: 1, items: [] },
      get: () => 'retry-key-123456',
    }, res);

    assert.equal(res.statusCode, 201);
    assert.equal(createdOrder.total, 1998);
    assert.equal(createdOrder.items[0].unitPrice, 999);
    assert.equal(reservation.filter.stock.$gte, 2);
    assert.equal(reservation.update.$inc.stock, -2);
    assert.equal(clearedCart, true);
  } finally { restores.reverse().forEach((restore) => restore()); }
});

test('legacy guest checkout keeps using current product prices', async () => {
  const customerId = new mongoose.Types.ObjectId();
  const productId = new mongoose.Types.ObjectId();
  const customer = { _id: customerId };
  const product = { _id: productId, id: productId.toString(), name: 'Phone', images: [], price: 1200, discountPrice: 999 };
  let createdOrder;
  const session = { withTransaction: async (callback) => callback(), endSession: async () => {} };
  const restores = [
    stub(mongoose, 'startSession', async () => session),
    stub(Customer, 'findOneAndUpdate', async () => customer),
    stub(Product, 'find', () => ({ session: async () => [product] })),
    stub(Product, 'updateOne', async () => ({ modifiedCount: 1 })),
    stub(Order, 'create', async ([value]) => { createdOrder = value; return [value]; }),
    stub(Customer, 'updateOne', async () => ({ modifiedCount: 1 })),
  ];
  try {
    const res = response();
    await createLegacyOrder({
      body: {
        name: 'Guest Customer', mobile: '9876543210', address: '1 Test Road',
        fulfillment: 'delivery', paymentMethod: 'cash_on_delivery',
        items: [{ product: productId.toString(), quantity: 2 }],
      },
    }, res);
    assert.equal(res.statusCode, 201);
    assert.equal(createdOrder.total, 1998);
  } finally { restores.reverse().forEach((restore) => restore()); }
});

test('legacy guest checkout cannot place orders against a registered customer account', async () => {
  const session = { withTransaction: async (callback) => callback(), endSession: async () => {} };
  const duplicateMobile = new Error('Duplicate customer mobile.');
  duplicateMobile.code = 11000;
  duplicateMobile.keyPattern = { mobile: 1 };
  const restores = [
    stub(mongoose, 'startSession', async () => session),
    stub(Customer, 'findOneAndUpdate', async () => { throw duplicateMobile; }),
  ];
  try {
    await assert.rejects(
      createLegacyOrder({
        body: {
          name: 'Guest Customer', mobile: '9876543210', address: '1 Test Road',
          fulfillment: 'delivery', paymentMethod: 'cash_on_delivery',
          items: [{ product: new mongoose.Types.ObjectId().toString(), quantity: 1 }],
        },
      }, response()),
      (error) => error.status === 409,
    );
  } finally { restores.reverse().forEach((restore) => restore()); }
});

test('insufficient stock does not create an order or clear the cart', async () => {
  const customerId = new mongoose.Types.ObjectId();
  const productId = new mongoose.Types.ObjectId();
  const product = { _id: productId, id: productId.toString(), name: 'Phone', images: [], price: 1200, discountPrice: null };
  const cart = { _id: new mongoose.Types.ObjectId(), items: [{ product: productId, quantity: 2 }] };
  let createdOrder = false;
  let clearedCart = false;
  const session = { withTransaction: async (callback) => callback(), endSession: async () => {} };
  const restores = [
    stub(mongoose, 'startSession', async () => session),
    stub(Order, 'findOne', () => query(null)),
    stub(Cart, 'findOne', () => query(cart)),
    stub(Product, 'find', () => ({ session: async () => [product] })),
    stub(Product, 'updateOne', async () => ({ modifiedCount: 0 })),
    stub(Order, 'create', async () => { createdOrder = true; return []; }),
    stub(Customer, 'updateOne', async () => ({ modifiedCount: 1 })),
    stub(Cart, 'updateOne', async () => { clearedCart = true; return { modifiedCount: 1 }; }),
  ];
  try {
    await assert.rejects(
      createCustomerOrder({
        customer: { _id: customerId, name: 'Test Customer', mobile: '9876543210' },
        body: { address: '1 Test Road', city: 'Chennai', state: 'Tamil Nadu', pincode: '600001' },
        get: () => 'stock-check-key-123',
      }, response()),
      (error) => error.status === 409,
    );
    assert.equal(createdOrder, false);
    assert.equal(clearedCart, false);
  } finally { restores.reverse().forEach((restore) => restore()); }
});

test('a repeated idempotency key returns its existing order without reserving stock again', async () => {
  const existingOrder = { orderId: 'SM-EXISTING' };
  let sessionStarted = false;
  const restores = [
    stub(Order, 'findOne', () => query(existingOrder)),
    stub(mongoose, 'startSession', async () => { sessionStarted = true; throw new Error('Session should not start for a retry.'); }),
  ];
  try {
    const res = response();
    await createCustomerOrder({
      customer: { _id: new mongoose.Types.ObjectId() },
      body: {},
      get: () => 'retry-key-123456',
    }, res);
    assert.equal(res.body.order, existingOrder);
    assert.equal(sessionStarted, false);
  } finally { restores.reverse().forEach((restore) => restore()); }
});

test('customer order lookup scopes the database query to the authenticated customer', async () => {
  const customerId = new mongoose.Types.ObjectId();
  let filter;
  const restore = stub(Order, 'findOne', (value) => { filter = value; return query(null); });
  try {
    await assert.rejects(
      getMyOrder({ params: { id: new mongoose.Types.ObjectId().toString() }, customer: { _id: customerId } }, response()),
      (error) => error.status === 404,
    );
    assert.equal(filter.customer, customerId);
  } finally { restore(); }
});

test.after(() => {
  if (originalSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalSecret;
});
