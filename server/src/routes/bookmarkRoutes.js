import { Router } from 'express';
import * as bookmarkController from '../controllers/bookmarkController.js';
import { protect } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

function validateCreateBookmark(body) {
  const itemType = body.itemType !== undefined ? String(body.itemType).trim().toLowerCase() : 'question';
  if (itemType !== 'question') {
    return { error: 'Only question bookmarks are supported' };
  }

  const rawId = body.itemId !== undefined ? body.itemId : body.questionId;
  const itemId = typeof rawId === 'string' ? rawId.trim() : '';
  if (!itemId) {
    return { error: 'itemId (or questionId) is required' };
  }

  return { value: { itemType, itemId } };
}

router.get('/', protect, bookmarkController.list);
router.post('/', protect, validateBody(validateCreateBookmark), bookmarkController.create);
router.delete('/question/:questionId', protect, bookmarkController.removeByQuestion);
router.delete('/:id', protect, bookmarkController.remove);

export default router;
