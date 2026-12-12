import { Router } from 'express';
import { body } from 'express-validator';
import { getSettings, updateSettings } from '../controllers/shopController.js';
import { protect, requireAdmin } from '../middleware/auth.js';
import asyncHandler from '../utils/asyncHandler.js';
import validate from '../middleware/validate.js';

const router = Router();
router.get('/settings', asyncHandler(getSettings));
router.put('/settings', protect, requireAdmin,
  body('name').optional().trim().isLength({ min: 2, max: 120 }),
  body('logo').optional({ checkFalsy: true }).isURL({ protocols: ['http', 'https'], require_protocol: true }).isLength({ max: 2048 }),
  body('address').optional().trim().isLength({ max: 500 }),
  body('phone').optional().trim().isLength({ max: 30 }),
  body('whatsapp').optional().trim().isLength({ max: 30 }),
  body('email').optional({ checkFalsy: true }).isEmail().normalizeEmail(),
  body('hours').optional().trim().isLength({ max: 200 }),
  body('mapUrl').optional({ checkFalsy: true }).isURL({ protocols: ['http', 'https'], require_protocol: true }).isLength({ max: 2048 }),
  body('instagram').optional({ checkFalsy: true }).isURL({ protocols: ['http', 'https'], require_protocol: true }).isLength({ max: 2048 }),
  body('facebook').optional({ checkFalsy: true }).isURL({ protocols: ['http', 'https'], require_protocol: true }).isLength({ max: 2048 }),
  validate, asyncHandler(updateSettings));

export default router;
