import { Router } from 'express';
import { body, param } from 'express-validator';
import { createProduct, deleteProduct, getAdminProduct, getProduct, listAdminProducts, listProducts, updateProduct } from '../controllers/productController.js';
import { protect, requireAdmin } from '../middleware/auth.js';
import asyncHandler from '../utils/asyncHandler.js';
import validate from '../middleware/validate.js';

const router = Router();
const productFields = [
  body('name').optional().trim().isLength({ min: 2, max: 160 }),
  body('brand').optional().trim().isLength({ max: 80 }),
  body('category').optional().isMongoId(),
  body('description').optional().trim().isLength({ min: 1, max: 5000 }),
  body('price').optional().isFloat({ min: 0 }).toFloat(),
  body('discountPrice').optional({ nullable: true }).isFloat({ min: 0 }).toFloat(),
  body('stock').optional().isInt({ min: 0, max: 1000000 }).toInt(),
  body('images').optional().isArray({ max: 8 }),
  body('images.*').optional().isURL({ protocols: ['http', 'https'], require_protocol: true }).isLength({ max: 2048 }),
  body('specifications').optional().isObject(),
  body('featured').optional().isBoolean().toBoolean(),
  body('isActive').optional().isBoolean().toBoolean(),
];

router.get('/manage', protect, requireAdmin, asyncHandler(listAdminProducts));
router.get('/manage/:id', protect, requireAdmin, param('id').isMongoId(), validate, asyncHandler(getAdminProduct));
router.get('/', asyncHandler(listProducts));
router.get('/:id', param('id').isMongoId(), validate, asyncHandler(getProduct));
router.post('/', protect, requireAdmin,
  body('name').trim().isLength({ min: 2, max: 160 }),
  body('category').isMongoId(),
  body('description').trim().isLength({ min: 1, max: 5000 }),
  body('price').isFloat({ min: 0 }).toFloat(),
  body('stock').isInt({ min: 0, max: 1000000 }).toInt(),
  ...productFields,
  validate, asyncHandler(createProduct),
);
router.put('/:id', protect, requireAdmin, param('id').isMongoId(), ...productFields, validate, asyncHandler(updateProduct));
router.delete('/:id', protect, requireAdmin, param('id').isMongoId(), validate, asyncHandler(deleteProduct));

export default router;
