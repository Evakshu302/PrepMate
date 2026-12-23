import * as companyService from '../services/companyService.js';

export async function list(req, res, next) {
  try {
    const data = await companyService.listCompanies(req.query, req.user);
    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function getBySlug(req, res, next) {
  try {
    const data = await companyService.getCompanyBySlug(req.params.slug, req.user);
    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function create(req, res, next) {
  try {
    const company = await companyService.createCompany(req.validatedBody);
    return res.status(201).json({
      success: true,
      data: { message: 'Company created successfully', company },
    });
  } catch (err) {
    return next(err);
  }
}

export async function update(req, res, next) {
  try {
    const company = await companyService.updateCompany(req.params.id, req.validatedBody);
    return res.json({
      success: true,
      data: { message: 'Company updated successfully', company },
    });
  } catch (err) {
    return next(err);
  }
}

export async function remove(req, res, next) {
  try {
    const result = await companyService.deleteCompany(req.params.id);
    return res.json({
      success: true,
      data: { message: 'Company deleted successfully', ...result },
    });
  } catch (err) {
    return next(err);
  }
}
