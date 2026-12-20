import { Router } from 'express';
import * as questionController from '../controllers/questionController.js';
import { optionalProtect, protect, restrictTo } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

const DIFFICULTIES = new Set(['easy', 'medium', 'hard']);

function normalizeStringArray(arr, fieldName) {
  if (!Array.isArray(arr)) return { error: `${fieldName} must be an array of strings` };
  const cleaned = arr.map((item) => (typeof item === 'string' ? item.trim() : '')).filter(Boolean);
  return { value: cleaned };
}

function validateExamples(examples) {
  if (!Array.isArray(examples)) return { error: 'examples must be an array' };
  const cleaned = [];
  for (const ex of examples) {
    if (!ex || typeof ex !== 'object' || typeof ex.input !== 'string' || typeof ex.output !== 'string') {
      return { error: 'Each example must include input and output strings' };
    }
    cleaned.push({
      input: ex.input,
      output: ex.output,
      ...(typeof ex.explanation === 'string' && ex.explanation.trim() ? { explanation: ex.explanation.trim() } : {}),
    });
  }
  return { value: cleaned };
}

function validateTestCases(testCases) {
  if (!Array.isArray(testCases)) return { error: 'testCases must be an array' };
  const cleaned = [];
  for (const tc of testCases) {
    if (!tc || typeof tc !== 'object' || typeof tc.input !== 'string' || typeof tc.expectedOutput !== 'string') {
      return { error: 'Each test case must include input and expectedOutput strings' };
    }
    cleaned.push({
      input: tc.input,
      expectedOutput: tc.expectedOutput,
      isHidden: tc.isHidden !== false,
    });
  }
  return { value: cleaned };
}

function validateQuestionFields(body, isCreate) {
  const value = {};

  if (isCreate || body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) return { error: 'Title is required' };
    if (title.length > 200) return { error: 'Title must be at most 200 characters' };
    value.title = title;
  }

  if (body.slug !== undefined) {
    if (typeof body.slug !== 'string' || !body.slug.trim()) return { error: 'Slug must be a non-empty string' };
    value.slug = body.slug.trim().toLowerCase();
  }

  if (isCreate || body.description !== undefined) {
    if (typeof body.description !== 'string' || !body.description.trim()) {
      return { error: 'Description is required' };
    }
    value.description = body.description;
  }

  if (isCreate || body.topic !== undefined) {
    if (typeof body.topic !== 'string' || !body.topic.trim()) return { error: 'Topic id is required' };
    value.topic = body.topic.trim();
  }

  if (isCreate || body.difficulty !== undefined) {
    const diff = typeof body.difficulty === 'string' ? body.difficulty.trim().toLowerCase() : '';
    if (!DIFFICULTIES.has(diff)) return { error: 'Difficulty must be easy, medium, or hard' };
    value.difficulty = diff;
  }

  if (body.companies !== undefined) {
    const res = normalizeStringArray(body.companies, 'companies');
    if (res.error) return res;
    value.companies = res.value;
  }

  if (body.tags !== undefined) {
    const res = normalizeStringArray(body.tags, 'tags');
    if (res.error) return res;
    value.tags = res.value;
  }

  if (body.hints !== undefined) {
    const res = normalizeStringArray(body.hints, 'hints');
    if (res.error) return res;
    value.hints = res.value;
  }

  if (body.constraints !== undefined) {
    if (typeof body.constraints !== 'string') return { error: 'constraints must be a string' };
    value.constraints = body.constraints.trim();
  }

  if (body.editorial !== undefined) {
    if (typeof body.editorial !== 'string') return { error: 'editorial must be a string' };
    value.editorial = body.editorial.trim();
  }

  if (body.examples !== undefined) {
    const res = validateExamples(body.examples);
    if (res.error) return res;
    value.examples = res.value;
  }

  if (body.testCases !== undefined) {
    const res = validateTestCases(body.testCases);
    if (res.error) return res;
    value.testCases = res.value;
  }

  if (body.isActive !== undefined) {
    if (typeof body.isActive !== 'boolean') return { error: 'isActive must be a boolean' };
    value.isActive = body.isActive;
  }

  if (!isCreate && Object.keys(value).length === 0) {
    return { error: 'At least one question field is required to update' };
  }
  return { value };
}

router.get('/', optionalProtect, questionController.list);
router.get('/:slug', optionalProtect, questionController.getBySlug);
router.post('/', protect, restrictTo('admin'), validateBody((b) => validateQuestionFields(b, true)), questionController.create);
router.put('/:id', protect, restrictTo('admin'), validateBody((b) => validateQuestionFields(b, false)), questionController.update);
router.patch('/:id', protect, restrictTo('admin'), validateBody((b) => validateQuestionFields(b, false)), questionController.update);
router.delete('/:id', protect, restrictTo('admin'), questionController.remove);

export default router;
