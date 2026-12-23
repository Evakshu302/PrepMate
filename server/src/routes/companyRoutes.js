import { Router } from 'express';
import validator from 'validator';
import * as companyController from '../controllers/companyController.js';
import { optionalProtect, protect, restrictTo } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

function validateCompanyFields(body, isCreate) {
  const value = {};

  if (isCreate || body.name !== undefined) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name) return { error: 'Company name is required' };
    if (name.length > 100) return { error: 'Company name must be at most 100 characters' };
    value.name = name;
  }

  if (body.slug !== undefined) {
    if (typeof body.slug !== 'string' || !body.slug.trim()) return { error: 'Slug must be a non-empty string' };
    value.slug = body.slug.trim().toLowerCase();
  }

  if (body.description !== undefined) {
    if (typeof body.description !== 'string') return { error: 'Description must be a string' };
    if (body.description.trim().length > 1000) return { error: 'Description must be at most 1000 characters' };
    value.description = body.description.trim();
  }

  if (body.logo !== undefined) {
    if (body.logo === null || body.logo === '') {
      value.logo = '';
    } else if (typeof body.logo === 'string') {
      const logo = body.logo.trim();
      if (logo && !validator.isURL(logo, { require_protocol: true })) {
        return { error: 'Logo must be a valid URL starting with http:// or https://' };
      }
      value.logo = logo;
    } else {
      return { error: 'Logo must be a URL string' };
    }
  }

  if (body.website !== undefined) {
    if (body.website === null || body.website === '') {
      value.website = '';
    } else if (typeof body.website === 'string') {
      const website = body.website.trim();
      if (website && !validator.isURL(website, { require_protocol: true })) {
        return { error: 'Website must be a valid URL starting with http:// or https://' };
      }
      value.website = website;
    } else {
      return { error: 'Website must be a URL string' };
    }
  }

  if (body.isActive !== undefined) {
    if (typeof body.isActive !== 'boolean') return { error: 'isActive must be a boolean' };
    value.isActive = body.isActive;
  }

  if (!isCreate && Object.keys(value).length === 0) {
    return { error: 'At least one company field is required to update' };
  }

  return { value };
}

router.get('/', optionalProtect, companyController.list);
router.get('/:slug', optionalProtect, companyController.getBySlug);
router.post('/', protect, restrictTo('admin'), validateBody((b) => validateCompanyFields(b, true)), companyController.create);
router.put('/:id', protect, restrictTo('admin'), validateBody((b) => validateCompanyFields(b, false)), companyController.update);
router.patch('/:id', protect, restrictTo('admin'), validateBody((b) => validateCompanyFields(b, false)), companyController.update);
router.delete('/:id', protect, restrictTo('admin'), companyController.remove);

export default router;
