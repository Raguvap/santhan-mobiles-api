import { Router } from 'express';
import { body, header, param, query } from 'express-validator';
import { cancelMyOrder, createCustomerOrder, createLegacyOrder, getMyOrder, getOrder, listMyOrders, listOrders, trackOrder, updateOrderStatus } from '../controllers/orderController.js';
import { protect, protectCustomer, requireAdmin } from '../middleware/auth.js';
import asyncHandler from '../utils/asyncHandler.js';
import validate from '../middleware/validate.js';

const router = Router();
router.get('/track', query('orderId').trim().isLength({ min: 5, max: 30 }), query('mobile').isString().isLength({ min: 8, max: 25 }), validate, asyncHandler(trackOrder));
router.get('/my-orders', protectCustomer, asyncHandler(listMyOrders));
router.get('/my-orders/:id', protectCustomer, param('id').isMongoId(), validate, asyncHandler(getMyOrder));
router.post('/my-orders/:id/cancel', protectCustomer, param('id').isMongoId(), validate, asyncHandler(cancelMyOrder));
router.post('/checkout',
  protectCustomer,
  header('Idempotency-Key').matches(/^[A-Za-z0-9._:-]{8,128}$/),
  body('address').isString().trim().isLength({ min: 3, max: 500 }),
  body('city').isString().trim().isLength({ min: 2, max: 100 }),
  body('state').isString().trim().isLength({ min: 2, max: 100 }),
  body('pincode').isString().trim().matches(/^\d{6}$/).withMessage('Enter a valid 6-digit PIN code.'),
  body('notes').optional().trim().isLength({ max: 500 }),
  validate, asyncHandler(createCustomerOrder));
router.post('/',
  body('name').trim().isLength({ min: 2, max: 100 }),
  body('mobile').trim().matches(/^[0-9+() -]{8,20}$/),
  body('address').optional().trim().isLength({ max: 500 }),
  body('fulfillment').isIn(['pickup', 'delivery']),
  body('paymentMethod').isIn(['cash_on_delivery', 'cash_at_store']),
  body('notes').optional().trim().isLength({ max: 500 }),
  body('items').isArray({ min: 1, max: 20 }),
  body('items.*.product').isMongoId(),
  body('items.*.quantity').isInt({ min: 1, max: 100 }).toInt(),
  validate, asyncHandler(createLegacyOrder));
router.get('/', protect, requireAdmin,
  query('status').optional().isIn(['Pending', 'Confirmed', 'Processing', 'Ready for Pickup', 'Shipped', 'Delivered', 'Cancelled']),
  query('from').optional().isISO8601(),
  query('to').optional().isISO8601(),
  validate, asyncHandler(listOrders));
router.get('/:id', protect, requireAdmin, param('id').isMongoId(), validate, asyncHandler(getOrder));
router.put('/:id/status', protect, requireAdmin, param('id').isMongoId(), body('status').isString().trim(), validate, asyncHandler(updateOrderStatus));

export default router;
