import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import connectDB from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import cartRoutes from './routes/cartRoutes.js';
import customerRoutes from './routes/customerRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import productRoutes from './routes/productRoutes.js';
import shopRoutes from './routes/shopRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import errorHandler from './middleware/errorHandler.js';
import asyncHandler from './utils/asyncHandler.js';
import HttpError from './utils/HttpError.js';

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',').map((origin) => origin.trim()).filter(Boolean);
if (process.env.NODE_ENV !== 'production' && !process.env.VERCEL) {
  allowedOrigins.push('http://localhost:5173', 'http://127.0.0.1:5173');
}
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new HttpError(403, 'This website is not allowed to access the API.'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Idempotency-Key'],
}));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false, message: { message: 'Too many sign-in attempts. Try again in 15 minutes.' } });
const orderLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false, message: { message: 'Too many order attempts. Please try again later.' } });

const requireDatabase = asyncHandler(async (req, res, next) => {
  await connectDB();
  next();
});

app.get('/', (req, res) => res.json({ message: 'Santhan Mobiles API is running.', status: 'ok' }));
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.get('/api/health/db', asyncHandler(async (req, res) => {
  const connection = await connectDB();
  await connection.db.admin().ping();
  res.json({ status: 'ok', database: 'connected' });
}));

app.use('/api/auth/login', loginLimiter);
app.use('/api/auth/customer/login', loginLimiter);
app.use('/api/auth/signup', loginLimiter);
app.use('/api/orders', orderLimiter);
app.use('/api/auth', requireDatabase, authRoutes);
app.use('/api/products', requireDatabase, productRoutes);
app.use('/api/categories', requireDatabase, categoryRoutes);
app.use('/api/cart', requireDatabase, cartRoutes);
app.use('/api/orders', requireDatabase, orderRoutes);
app.use('/api/customers', requireDatabase, customerRoutes);
app.use('/api/shop', requireDatabase, shopRoutes);
app.use('/api/uploads', requireDatabase, uploadRoutes);
app.use('/api/admin/dashboard', requireDatabase, dashboardRoutes);
app.use('/api', (req, res, next) => next(new HttpError(404, 'API endpoint not found.')));
app.use(errorHandler);

export default app;
