import { Router } from 'express';
import { uploadImages } from '../controllers/uploadController.js';
import upload from '../middleware/upload.js';
import { protect, requireAdmin } from '../middleware/auth.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = Router();
router.post('/images', protect, requireAdmin, upload.array('images', 8), asyncHandler(uploadImages));

export default router;
