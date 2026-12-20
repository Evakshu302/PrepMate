import { Router } from 'express';
import * as subjectController from '../controllers/subjectController.js';
import { protect, restrictTo } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

function validateSubjectFields(body, isCreate) {
  const value = {};

  if (isCreate || body.name !== undefined) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name) return { error: 'Subject name is required' };
    if (name.length > 100) return { error: 'Subject name must be at most 100 characters' };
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

  if (body.order !== undefined) {
    const order = Number(body.order);
    if (!Number.isFinite(order)) return { error: 'Order must be a number' };
    value.order = order;
  }

  if (!isCreate && Object.keys(value).length === 0) {
    return { error: 'At least one subject field is required to update' };
  }
  return { value };
}

router.get('/', subjectController.list);
router.get('/:slug', subjectController.getBySlug);
router.post('/', protect, restrictTo('admin'), validateBody((b) => validateSubjectFields(b, true)), subjectController.create);
router.put('/:id', protect, restrictTo('admin'), validateBody((b) => validateSubjectFields(b, false)), subjectController.update);
router.patch('/:id', protect, restrictTo('admin'), validateBody((b) => validateSubjectFields(b, false)), subjectController.update);
router.delete('/:id', protect, restrictTo('admin'), subjectController.remove);

export default router;
