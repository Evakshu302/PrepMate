import { Router } from 'express';
import * as roadmapController from '../controllers/roadmapController.js';
import { protect } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();
const VALID_TASK_TYPES = new Set(['topic', 'question', 'subject', 'mcq']);

function validateRoadmapFields(body, isCreate) {
  const value = {};

  if (isCreate || body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) return { error: 'Roadmap title is required' };
    if (title.length > 200) return { error: 'Roadmap title must be at most 200 characters' };
    value.title = title;
  }

  if (body.slug !== undefined) {
    if (typeof body.slug !== 'string' || !body.slug.trim()) return { error: 'Slug must be a non-empty string' };
    value.slug = body.slug.trim().toLowerCase();
  }

  if (body.description !== undefined) {
    if (typeof body.description !== 'string') return { error: 'Description must be a string' };
    if (body.description.trim().length > 2000) return { error: 'Description must be at most 2000 characters' };
    value.description = body.description.trim();
  }

  if (body.isPublic !== undefined) {
    if (typeof body.isPublic !== 'boolean') return { error: 'isPublic must be a boolean' };
    value.isPublic = body.isPublic;
  }

  if (body.order !== undefined && body.order !== null && body.order !== '') {
    const order = Number(body.order);
    if (!Number.isFinite(order)) return { error: 'Order must be a number' };
    value.order = order;
  }

  if (!isCreate && Object.keys(value).length === 0) {
    return { error: 'At least one roadmap field is required to update' };
  }

  return { value };
}

function validateTaskFields(body, isCreate) {
  const value = {};

  if (isCreate || body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) return { error: 'Task title is required' };
    if (title.length > 200) return { error: 'Task title must be at most 200 characters' };
    value.title = title;
  }

  if (isCreate || body.type !== undefined) {
    const type = typeof body.type === 'string' ? body.type.trim().toLowerCase() : '';
    if (!VALID_TASK_TYPES.has(type)) {
      return { error: 'Task type must be topic, question, subject, or mcq' };
    }
    value.type = type;
  }

  if (isCreate || body.itemId !== undefined) {
    const itemId = typeof body.itemId === 'string' ? body.itemId.trim() : '';
    if (!itemId) return { error: 'Task itemId is required' };
    value.itemId = itemId;
  }

  if (body.order !== undefined && body.order !== null && body.order !== '') {
    const order = Number(body.order);
    if (!Number.isInteger(order) || order < 0) {
      return { error: 'Order must be a non-negative integer' };
    }
    value.order = order;
  }

  if (body.isRequired !== undefined) {
    if (typeof body.isRequired !== 'boolean') return { error: 'isRequired must be a boolean' };
    value.isRequired = body.isRequired;
  }

  if (!isCreate && Object.keys(value).length === 0) {
    return { error: 'At least one task field is required to update' };
  }

  return { value };
}

function validateToggleTask(body) {
  if (body.completed === undefined) return { value: {} };
  if (typeof body.completed !== 'boolean') {
    return { error: 'completed must be a boolean' };
  }
  return { value: { completed: body.completed } };
}

router.use(protect);

router.get('/', roadmapController.list);
router.get('/:slug', roadmapController.getBySlug);
router.post('/', validateBody((b) => validateRoadmapFields(b, true)), roadmapController.create);
router.put('/:id', validateBody((b) => validateRoadmapFields(b, false)), roadmapController.update);
router.patch('/:id', validateBody((b) => validateRoadmapFields(b, false)), roadmapController.update);
router.delete('/:id', roadmapController.remove);

router.post('/:id/tasks', validateBody((b) => validateTaskFields(b, true)), roadmapController.addTask);
router.patch('/:id/tasks/:taskId', validateBody((b) => validateTaskFields(b, false)), roadmapController.updateTask);
router.delete('/:id/tasks/:taskId', roadmapController.removeTask);

router.post('/:slug/tasks/:taskId/toggle', validateBody(validateToggleTask), roadmapController.toggleTask);

export default router;
