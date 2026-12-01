import express from 'express';
import {
  register,
  login,
  getMe,
  sendRegisterOtp,
  forgotPassword,
  resetPassword
} from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

// Registration & OTP
router.post('/send-registration-otp', sendRegisterOtp);
router.post('/register', register);

// Login & Current User
router.post('/login', login);
router.get('/me', protect, getMe);

// Password Reset (Link-based, NO OTP)
router.post('/forgot-password', forgotPassword);
router.post('/reset-password/:token', resetPassword);

export default router;
