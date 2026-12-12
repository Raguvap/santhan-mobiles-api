import { Router } from 'express';
import { body, param } from 'express-validator';
import { addCartItem, getCart, removeCartItem, updateCartItem } from '../controllers/cartController.js';
import { protectCustomer } from '../middleware/auth.js';
import asyncHandler from '../utils/asyncHandler.js';
import validate from '../middleware/validate.js';

const router = Router();
router.use(protectCustomer);
router.get('/', asyncHandler(getCart));
router.post('/',
  body('productId').isMongoId(),
  body('quantity').isInt({ min: 1, max: 100 }).toInt(),
  validate,
  asyncHandler(addCartItem),
);
router.put('/:itemId',
  param('itemId').isMongoId(),
  body('quantity').isInt({ min: 1, max: 100 }).toInt(),
  validate,
  asyncHandler(updateCartItem),
);
router.delete('/:itemId',
  param('itemId').isMongoId(),
  validate,
  asyncHandler(removeCartItem),
);

export default router;
