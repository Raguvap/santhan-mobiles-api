import { Router } from 'express';
import { getDashboard } from '../controllers/dashboardController.js';
import { protect, requireAdmin } from '../middleware/auth.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = Router();
router.get('/', protect, requireAdmin, asyncHandler(getDashboard));

export default router;
