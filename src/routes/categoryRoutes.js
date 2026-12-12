import { Router } from 'express';
import { body, param } from 'express-validator';
import { createCategory, deleteCategory, listCategories, updateCategory } from '../controllers/categoryController.js';
import { protect, requireAdmin } from '../middleware/auth.js';
import asyncHandler from '../utils/asyncHandler.js';
import validate from '../middleware/validate.js';

const router = Router();
router.get('/manage', protect, requireAdmin, asyncHandler(listCategories));
router.get('/', asyncHandler(listCategories));
router.post('/', protect, requireAdmin,
  body('name').trim().isLength({ min: 2, max: 80 }),
  body('description').optional().trim().isLength({ max: 300 }),
  body('image').optional({ checkFalsy: true }).isURL({ protocols: ['http', 'https'], require_protocol: true }).isLength({ max: 2048 }),
  validate, asyncHandler(createCategory));
router.put('/:id', protect, requireAdmin, param('id').isMongoId(),
  body('name').optional().trim().isLength({ min: 2, max: 80 }),
  body('description').optional().trim().isLength({ max: 300 }),
  body('image').optional({ checkFalsy: true }).isURL({ protocols: ['http', 'https'], require_protocol: true }).isLength({ max: 2048 }),
  body('isActive').optional().isBoolean().toBoolean(),
  validate, asyncHandler(updateCategory));
router.delete('/:id', protect, requireAdmin, param('id').isMongoId(), validate, asyncHandler(deleteCategory));

export default router;
