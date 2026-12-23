import * as experienceService from '../services/experienceService.js';

export async function list(req, res, next) {
  try {
    const data = await experienceService.listExperiences(req.query, req.user);
    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function create(req, res, next) {
  try {
    const experience = await experienceService.createExperience(req.user._id, req.validatedBody);
    return res.status(201).json({
      success: true,
      data: { message: 'Interview experience submitted for moderation', experience },
    });
  } catch (err) {
    return next(err);
  }
}

export async function remove(req, res, next) {
  try {
    const result = await experienceService.deleteExperience(req.user, req.params.id);
    return res.json({
      success: true,
      data: { message: 'Interview experience deleted successfully', ...result },
    });
  } catch (err) {
    return next(err);
  }
}
