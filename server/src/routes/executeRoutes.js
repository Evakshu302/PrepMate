import { Router } from 'express';
import * as executionController from '../controllers/executionController.js';
import { protect } from '../middleware/auth.js';
import { submissionLimiter } from '../middleware/rateLimiter.js';
import { validateBody } from '../middleware/validate.js';
import { getLanguageSpec } from '../utils/judge0.js';

const router = Router();
const MAX_CODE_LENGTH = 50000;
const MAX_CUSTOM_INPUT_LENGTH = 10000;

export function validateExecutionBody(body, { allowCustomInput = false } = {}) {
  const questionId = typeof body.questionId === 'string' ? body.questionId.trim() : '';
  const questionSlug = typeof body.questionSlug === 'string' ? body.questionSlug.trim() : '';
  if (!questionId && !questionSlug) {
    return { error: 'questionId or questionSlug is required' };
  }

  const language = typeof body.language === 'string' ? body.language.trim().toLowerCase() : '';
  if (!getLanguageSpec(language)) {
    return { error: 'Supported languages are cpp, java, and python' };
  }

  const code = typeof body.code === 'string' ? body.code : '';
  if (!code.trim()) return { error: 'Source code is required' };
  if (code.length > MAX_CODE_LENGTH) {
    return { error: `Source code must be at most ${MAX_CODE_LENGTH} characters` };
  }

  const value = {
    ...(questionId ? { questionId } : {}),
    ...(questionSlug ? { questionSlug } : {}),
    language,
    code,
  };

  if (allowCustomInput && body.customInput !== undefined) {
    if (typeof body.customInput !== 'string') {
      return { error: 'customInput must be a string' };
    }
    if (body.customInput.length > MAX_CUSTOM_INPUT_LENGTH) {
      return { error: `customInput must be at most ${MAX_CUSTOM_INPUT_LENGTH} characters` };
    }
    value.customInput = body.customInput;
  }

  return { value };
}

router.get('/languages', executionController.getLanguages);
router.post(
  '/run',
  protect,
  submissionLimiter,
  validateBody((b) => validateExecutionBody(b, { allowCustomInput: true })),
  executionController.run,
);
router.post(
  '/submit',
  protect,
  submissionLimiter,
  validateBody((b) => validateExecutionBody(b, { allowCustomInput: false })),
  executionController.submit,
);

export default router;
