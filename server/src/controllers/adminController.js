import * as adminService from '../services/adminService.js';

export async function stats(_req, res, next) {
  try {
    const data = await adminService.getPlatformStats();
    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function listUsers(req, res, next) {
  try {
    const data = await adminService.listUsers(req.query);
    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function getUser(req, res, next) {
  try {
    const data = await adminService.getUserDetail(req.params.id);
    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function updateUser(req, res, next) {
  try {
    const user = await adminService.updateUserByAdmin(req.user._id, req.params.id, req.validatedBody);
    return res.json({
      success: true,
      data: { message: 'User updated successfully', user },
    });
  } catch (err) {
    return next(err);
  }
}

export async function deactivateUser(req, res, next) {
  try {
    const user = await adminService.updateUserByAdmin(req.user._id, req.params.id, { isActive: false });
    return res.json({
      success: true,
      data: { message: 'User deactivated successfully', user },
    });
  } catch (err) {
    return next(err);
  }
}

export async function activateUser(req, res, next) {
  try {
    const user = await adminService.updateUserByAdmin(req.user._id, req.params.id, { isActive: true });
    return res.json({
      success: true,
      data: { message: 'User activated successfully', user },
    });
  } catch (err) {
    return next(err);
  }
}

export async function listExperiences(req, res, next) {
  try {
    const data = await adminService.listExperiencesForAdmin(req.query);
    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function moderateExperience(req, res, next) {
  try {
    const experience = await adminService.moderateExperience(req.user, req.params.id, req.validatedBody);
    return res.json({
      success: true,
      data: { message: `Interview experience ${experience.status}`, experience },
    });
  } catch (err) {
    return next(err);
  }
}

export async function moderationQueue(req, res, next) {
  try {
    const data = await adminService.getModerationQueue(req.query);
    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function moderateContent(req, res, next) {
  try {
    const result = await adminService.moderateContentEntity(
      req.user,
      req.params.entityType,
      req.params.id,
      req.validatedBody,
    );
    return res.json({
      success: true,
      data: { message: 'Moderation status updated successfully', ...result },
    });
  } catch (err) {
    return next(err);
  }
}
