import { Router } from 'express';
import { body } from 'express-validator';
import { login, logout, me } from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import asyncHandler from '../utils/asyncHandler.js';
import validate from '../middleware/validate.js';

const router = Router();

router.post('/login',
  body('email').isEmail().withMessage('Enter a valid email address.').toLowerCase(),
  body('password').isString().isLength({ min: 8, max: 128 }).withMessage('Password must be between 8 and 128 characters.'),
  validate,
  asyncHandler(login),
);
router.post('/logout', logout);
router.get('/me', protect, me);

export default router;
