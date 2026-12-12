import { Router } from 'express';
import { body, param } from 'express-validator';
import { getCustomer, getMyProfile, listCustomers, updateMyProfile } from '../controllers/customerController.js';
import { protect, protectCustomer, requireAdmin } from '../middleware/auth.js';
import asyncHandler from '../utils/asyncHandler.js';
import validate from '../middleware/validate.js';

const router = Router();
router.get('/me', protectCustomer, asyncHandler(getMyProfile));
router.put('/me', protectCustomer,
  body('name').optional().isString().trim().isLength({ min: 2, max: 100 }),
  body('email').optional().isEmail().normalizeEmail().isLength({ max: 254 }),
  body('mobile').optional().isString().trim().matches(/^[0-9+() -]{8,20}$/)
    .custom((value) => {
      const digits = value.replace(/\D/g, '');
      return digits.length >= 8 && digits.length <= 15;
    }),
  body('address').optional().isString().trim().isLength({ max: 500 }),
  validate, asyncHandler(updateMyProfile));
router.use(protect, requireAdmin);
router.get('/', asyncHandler(listCustomers));
router.get('/:id', param('id').isMongoId(), validate, asyncHandler(getCustomer));

export default router;
