import { Router } from 'express';
import * as adminController from '../controllers/adminController.js';
import { protect, restrictTo } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();
const VALID_ROLES = new Set(['student', 'admin']);
const VALID_EXP_STATUSES = new Set(['pending', 'approved', 'rejected']);

function normalizeStringArray(arr, label) {
  if (!Array.isArray(arr)) return { error: `${label} must be an array of strings` };
  const cleaned = arr.map((item) => (typeof item === 'string' ? item.trim() : '')).filter(Boolean);
  return { value: cleaned.slice(0, 30) };
}

function validateUpdateUser(body) {
  const value = {};

  if (body.name !== undefined) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name) return { error: 'Name cannot be empty' };
    if (name.length > 80) return { error: 'Name must be at most 80 characters' };
    value.name = name;
  }

  if (body.role !== undefined) {
    const role = typeof body.role === 'string' ? body.role.trim().toLowerCase() : '';
    if (!VALID_ROLES.has(role)) return { error: 'Role must be student or admin' };
    value.role = role;
  }

  if (body.isActive !== undefined) {
    if (typeof body.isActive !== 'boolean') return { error: 'isActive must be a boolean' };
    value.isActive = body.isActive;
  }

  if (body.skills !== undefined) {
    const res = normalizeStringArray(body.skills, 'skills');
    if (res.error) return res;
    value.skills = res.value;
  }

  if (body.targetCompanies !== undefined) {
    const res = normalizeStringArray(body.targetCompanies, 'targetCompanies');
    if (res.error) return res;
    value.targetCompanies = res.value;
  }

  if (Object.keys(value).length === 0) {
    return { error: 'At least one user field is required to update' };
  }

  return { value };
}

function validateModerateExperience(body) {
  let status = '';
  if (typeof body.status === 'string') {
    status = body.status.trim().toLowerCase();
  } else if (typeof body.action === 'string') {
    const action = body.action.trim().toLowerCase();
    if (action === 'approve') status = 'approved';
    else if (action === 'reject') status = 'rejected';
    else if (action === 'pending') status = 'pending';
  }

  if (!VALID_EXP_STATUSES.has(status)) {
    return { error: 'Status (or action) must resolve to approved, rejected, or pending' };
  }

  const value = { status };
  if (body.moderationNote !== undefined && body.moderationNote !== null) {
    if (typeof body.moderationNote !== 'string') return { error: 'moderationNote must be a string' };
    if (body.moderationNote.trim().length > 1000) {
      return { error: 'moderationNote must be at most 1000 characters' };
    }
    value.moderationNote = body.moderationNote.trim();
  }

  return { value };
}

function validateModerateContent(body) {
  const value = {};

  if (body.status !== undefined) {
    const status = typeof body.status === 'string' ? body.status.trim().toLowerCase() : '';
    if (!VALID_EXP_STATUSES.has(status)) return { error: 'status must be pending, approved, or rejected' };
    value.status = status;
  }

  if (body.isActive !== undefined) {
    if (typeof body.isActive !== 'boolean') return { error: 'isActive must be a boolean' };
    value.isActive = body.isActive;
  }

  if (body.moderationNote !== undefined && body.moderationNote !== null) {
    if (typeof body.moderationNote !== 'string') return { error: 'moderationNote must be a string' };
    if (body.moderationNote.trim().length > 1000) {
      return { error: 'moderationNote must be at most 1000 characters' };
    }
    value.moderationNote = body.moderationNote.trim();
  }

  if (value.status === undefined && value.isActive === undefined) {
    return { error: 'Provide isActive or status to moderate content' };
  }

  return { value };
}

router.use(protect, restrictTo('admin'));

router.get('/stats', adminController.stats);
router.get('/users', adminController.listUsers);
router.get('/users/:id', adminController.getUser);
router.patch('/users/:id', validateBody(validateUpdateUser), adminController.updateUser);
router.post('/users/:id/deactivate', adminController.deactivateUser);
router.post('/users/:id/activate', adminController.activateUser);

router.get('/experiences', adminController.listExperiences);
router.patch('/experiences/:id/moderate', validateBody(validateModerateExperience), adminController.moderateExperience);

router.get('/moderation', adminController.moderationQueue);
router.patch('/moderation/:entityType/:id', validateBody(validateModerateContent), adminController.moderateContent);

export default router;
