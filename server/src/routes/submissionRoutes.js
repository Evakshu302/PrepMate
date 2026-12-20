import { Router } from 'express';
import * as executionController from '../controllers/executionController.js';
import { protect } from '../middleware/auth.js';
import { submissionLimiter } from '../middleware/rateLimiter.js';
import { validateBody } from '../middleware/validate.js';
import { validateExecutionBody } from './executeRoutes.js';

const router = Router();

router.get('/', protect, executionController.listSubmissions);
router.get('/:id', protect, executionController.getSubmission);
router.post(
  '/',
  protect,
  submissionLimiter,
  validateBody((b) => validateExecutionBody(b, { allowCustomInput: false })),
  executionController.submit,
);

export default router;
