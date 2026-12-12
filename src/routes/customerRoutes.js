import { Router } from 'express';
import { param } from 'express-validator';
import { getCustomer, listCustomers } from '../controllers/customerController.js';
import { protect, requireAdmin } from '../middleware/auth.js';
import asyncHandler from '../utils/asyncHandler.js';
import validate from '../middleware/validate.js';

const router = Router();
router.use(protect, requireAdmin);
router.get('/', asyncHandler(listCustomers));
router.get('/:id', param('id').isMongoId(), validate, asyncHandler(getCustomer));

export default router;
