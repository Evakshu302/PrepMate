import { Router } from 'express';
import * as mcqController from '../controllers/mcqController.js';
import { optionalProtect, protect, restrictTo } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();
const DIFFICULTIES = new Set(['easy', 'medium', 'hard']);

function validateMcqFields(body, isCreate) {
  const value = {};

  if (isCreate || body.subject !== undefined) {
    if (typeof body.subject !== 'string' || !body.subject.trim()) {
      return { error: 'Subject id is required' };
    }
    value.subject = body.subject.trim();
  }

  if (body.topic !== undefined) {
    if (body.topic === null || body.topic === '') {
      value.topic = null;
    } else if (typeof body.topic === 'string') {
      value.topic = body.topic.trim();
    } else {
      return { error: 'topic must be a string or null' };
    }
  }

  if (isCreate || body.question !== undefined) {
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    if (!question) return { error: 'Question text is required' };
    value.question = question;
  }

  if (isCreate || body.options !== undefined) {
    if (!Array.isArray(body.options) || body.options.length !== 4) {
      return { error: 'Exactly 4 options are required' };
    }
    const cleanedOptions = body.options.map((o) => (typeof o === 'string' ? o.trim() : ''));
    if (cleanedOptions.some((o) => !o)) {
      return { error: 'All 4 options must be non-empty strings' };
    }
    value.options = cleanedOptions;
  }

  if (isCreate || body.correctOptionIndex !== undefined) {
    const idx = Number(body.correctOptionIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx > 3) {
      return { error: 'correctOptionIndex must be an integer between 0 and 3' };
    }
    value.correctOptionIndex = idx;
  }

  if (body.explanation !== undefined) {
    if (typeof body.explanation !== 'string') return { error: 'explanation must be a string' };
    value.explanation = body.explanation.trim();
  }

  if (body.difficulty !== undefined) {
    if (body.difficulty === null || body.difficulty === '') {
      value.difficulty = undefined;
    } else {
      const diff = typeof body.difficulty === 'string' ? body.difficulty.trim().toLowerCase() : '';
      if (!DIFFICULTIES.has(diff)) return { error: 'Difficulty must be easy, medium, or hard' };
      value.difficulty = diff;
    }
  }

  if (body.isActive !== undefined) {
    if (typeof body.isActive !== 'boolean') return { error: 'isActive must be a boolean' };
    value.isActive = body.isActive;
  }

  if (!isCreate && Object.keys(value).length === 0) {
    return { error: 'At least one MCQ field is required to update' };
  }
  return { value };
}

function validateCheckAnswer(body) {
  const idx = Number(body.selectedOptionIndex);
  if (!Number.isInteger(idx) || idx < 0 || idx > 3) {
    return { error: 'selectedOptionIndex must be an integer between 0 and 3' };
  }
  return { value: { selectedOptionIndex: idx } };
}

router.get('/', optionalProtect, mcqController.list);
router.get('/:id', optionalProtect, mcqController.getById);
router.post('/:id/check', protect, validateBody(validateCheckAnswer), mcqController.checkAnswer);
router.post('/', protect, restrictTo('admin'), validateBody((b) => validateMcqFields(b, true)), mcqController.create);
router.put('/:id', protect, restrictTo('admin'), validateBody((b) => validateMcqFields(b, false)), mcqController.update);
router.patch('/:id', protect, restrictTo('admin'), validateBody((b) => validateMcqFields(b, false)), mcqController.update);
router.delete('/:id', protect, restrictTo('admin'), mcqController.remove);

export default router;
