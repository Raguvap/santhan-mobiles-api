import { Router } from 'express';
import { body } from 'express-validator';
import { customerLogin, customerLogout, customerMe, login, logout, me, signup } from '../controllers/authController.js';
import { protect, protectCustomer } from '../middleware/auth.js';
import asyncHandler from '../utils/asyncHandler.js';
import validate from '../middleware/validate.js';

const router = Router();

router.post('/signup',
  body('name').isString().trim().isLength({ min: 2, max: 100 }),
  body('email').isEmail().normalizeEmail().isLength({ max: 254 }),
  body('mobile').isString().trim().matches(/^[0-9+() -]{8,20}$/)
    .custom((value) => {
      const digits = value.replace(/\D/g, '');
      return digits.length >= 8 && digits.length <= 15;
    }),
  body('password').isString().isLength({ min: 8, max: 128 }),
  validate,
  asyncHandler(signup),
);
router.post('/customer/login',
  body('email').isEmail().normalizeEmail(),
  body('password').isString().isLength({ min: 8, max: 128 }),
  validate,
  asyncHandler(customerLogin),
);
router.post('/customer/logout', customerLogout);
router.get('/customer/me', protectCustomer, asyncHandler(customerMe));
router.post('/login',
  body('email').isEmail().withMessage('Enter a valid email address.').toLowerCase(),
  body('password').isString().isLength({ min: 8, max: 128 }).withMessage('Password must be between 8 and 128 characters.'),
  validate,
  asyncHandler(login),
);
router.post('/logout', logout);
router.get('/me', protect, me);

export default router;
