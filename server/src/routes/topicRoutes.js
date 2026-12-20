import { Router } from 'express';
import * as topicController from '../controllers/topicController.js';
import { protect, restrictTo } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

function validateCreateTopic(body) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name) return { error: 'Topic name is required' };
  if (name.length > 100) return { error: 'Topic name must be at most 100 characters' };

  const value = { name };
  if (body.slug !== undefined) {
    if (typeof body.slug !== 'string' || !body.slug.trim()) return { error: 'Slug must be a non-empty string' };
    value.slug = body.slug.trim().toLowerCase();
  }
  if (body.description !== undefined) {
    if (typeof body.description !== 'string') return { error: 'Description must be a string' };
    value.description = body.description.trim();
  }
  if (body.parentTopic !== undefined && body.parentTopic !== null && body.parentTopic !== '') {
    if (typeof body.parentTopic !== 'string') return { error: 'parentTopic must be a valid id' };
    value.parentTopic = body.parentTopic.trim();
  }
  if (body.order !== undefined) {
    const order = Number(body.order);
    if (!Number.isFinite(order)) return { error: 'Order must be a number' };
    value.order = order;
  }
  return { value };
}

function validateUpdateTopic(body) {
  const value = {};
  if (body.name !== undefined) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name) return { error: 'Topic name cannot be empty' };
    if (name.length > 100) return { error: 'Topic name must be at most 100 characters' };
    value.name = name;
  }
  if (body.slug !== undefined) {
    if (typeof body.slug !== 'string' || !body.slug.trim()) return { error: 'Slug must be a non-empty string' };
    value.slug = body.slug.trim().toLowerCase();
  }
  if (body.description !== undefined) {
    if (typeof body.description !== 'string') return { error: 'Description must be a string' };
    value.description = body.description.trim();
  }
  if (body.parentTopic !== undefined) {
    if (body.parentTopic === null || body.parentTopic === '') {
      value.parentTopic = null;
    } else if (typeof body.parentTopic === 'string') {
      value.parentTopic = body.parentTopic.trim();
    } else {
      return { error: 'parentTopic must be a string or null' };
    }
  }
  if (body.order !== undefined) {
    const order = Number(body.order);
    if (!Number.isFinite(order)) return { error: 'Order must be a number' };
    value.order = order;
  }
  if (Object.keys(value).length === 0) return { error: 'At least one topic field is required to update' };
  return { value };
}

router.get('/', topicController.list);
router.get('/:slug', topicController.getBySlug);
router.post('/', protect, restrictTo('admin'), validateBody(validateCreateTopic), topicController.create);
router.put('/:id', protect, restrictTo('admin'), validateBody(validateUpdateTopic), topicController.update);
router.patch('/:id', protect, restrictTo('admin'), validateBody(validateUpdateTopic), topicController.update);
router.delete('/:id', protect, restrictTo('admin'), topicController.remove);

export default router;
