import { Router } from 'express';
import * as experienceController from '../controllers/experienceController.js';
import { optionalProtect, protect } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

function validateCreateExperience(body) {
  const company = typeof body.company === 'string' ? body.company.trim() : '';
  if (!company) return { error: 'Company id is required' };

  const title = typeof body.title === 'string' ? body.title.trim() : '';
  if (!title) return { error: 'Title is required' };
  if (title.length > 200) return { error: 'Title must be at most 200 characters' };

  const experience = typeof body.experience === 'string' ? body.experience.trim() : '';
  if (!experience) return { error: 'Experience text is required' };
  if (experience.length > 20000) return { error: 'Experience text must be at most 20000 characters' };

  const value = { company, title, experience };
  if (body.role !== undefined && body.role !== null) {
    if (typeof body.role !== 'string') return { error: 'Role must be a string' };
    if (body.role.trim().length > 100) return { error: 'Role must be at most 100 characters' };
    if (body.role.trim()) value.role = body.role.trim();
  }

  return { value };
}

router.get('/', optionalProtect, experienceController.list);
router.post('/', protect, validateBody(validateCreateExperience), experienceController.create);
router.delete('/:id', protect, experienceController.remove);

export default router;
