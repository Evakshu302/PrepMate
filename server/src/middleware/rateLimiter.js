import rateLimit from 'express-rate-limit';
import { config } from '../config/env.js';

export function createRateLimiter({
  windowMs = 60 * 1000,
  max = 100,
  message = 'Too many requests. Please try again later.',
} = {}) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'TOO_MANY_REQUESTS',
        message,
      },
    },
  });
}

const isTest = config.env === 'test';

export const apiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: isTest ? 1000 : 100,
  message: 'Too many requests. Please slow down and try again shortly.',
});

export const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 200 : 20,
  message: 'Too many attempts. Please try again later.',
});

export const refreshLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 200 : 60,
  message: 'Too many attempts. Please try again later.',
});

export const submissionLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: isTest ? 300 : 30,
  message: 'Too many submissions. Please wait a moment before submitting again.',
});
