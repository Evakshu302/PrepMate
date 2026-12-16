import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { config } from '../config/env.js';
import * as authController from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { isValidEmail, normalizeEmail, validatePassword } from '../utils/validators.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: config.env === 'test' ? 200 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts. Please try again later.' } },
});

const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: config.env === 'test' ? 200 : 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts. Please try again later.' } },
});

function validateRegister(body) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = normalizeEmail(body.email);
  if (!name) return { error: 'Name is required' };
  if (name.length > 80) return { error: 'Name must be at most 80 characters' };
  if (!isValidEmail(email)) return { error: 'Please provide a valid email address' };
  const pwError = validatePassword(body.password);
  if (pwError) return { error: pwError };
  return { value: { name, email, password: body.password } };
}

function validateLogin(body) {
  const email = normalizeEmail(body.email);
  if (!isValidEmail(email)) return { error: 'Please provide a valid email address' };
  if (typeof body.password !== 'string' || !body.password) return { error: 'Password is required' };
  return { value: { email, password: body.password } };
}

function validateForgot(body) {
  const email = normalizeEmail(body.email);
  if (!isValidEmail(email)) return { error: 'Please provide a valid email address' };
  return { value: { email } };
}

function validateReset(body) {
  if (typeof body.token !== 'string' || !body.token) return { error: 'Reset token is required' };
  const pwError = validatePassword(body.newPassword);
  if (pwError) return { error: pwError };
  return { value: { token: body.token, newPassword: body.newPassword } };
}

function validateUpdateProfile(body) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name) return { error: 'Name is required' };
  if (name.length > 80) return { error: 'Name must be at most 80 characters' };
  return { value: { name } };
}

function validateChangePassword(body) {
  if (typeof body.currentPassword !== 'string' || !body.currentPassword) {
    return { error: 'Current password is required' };
  }
  const pwError = validatePassword(body.newPassword);
  if (pwError) return { error: pwError };
  return { value: { currentPassword: body.currentPassword, newPassword: body.newPassword } };
}

router.post('/register', authLimiter, validateBody(validateRegister), authController.register);
router.post('/login', authLimiter, validateBody(validateLogin), authController.login);
router.post('/logout', authController.logout);
router.post('/refresh', refreshLimiter, authController.refresh);
router.post('/forgot-password', authLimiter, validateBody(validateForgot), authController.forgotPassword);
router.post('/reset-password', authLimiter, validateBody(validateReset), authController.resetPassword);
router.get('/me', protect, authController.me);
router.patch('/me', protect, validateBody(validateUpdateProfile), authController.updateMe);
router.patch('/password', protect, authLimiter, validateBody(validateChangePassword), authController.changePassword);

export default router;
