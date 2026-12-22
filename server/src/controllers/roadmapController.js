import * as roadmapService from '../services/roadmapService.js';

export async function list(req, res, next) {
  try {
    const data = await roadmapService.listRoadmaps(req.user, req.query);
    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function getBySlug(req, res, next) {
  try {
    const data = await roadmapService.getRoadmapDetail(req.user, req.params.slug);
    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function create(req, res, next) {
  try {
    const roadmap = await roadmapService.createRoadmap(req.user, req.validatedBody);
    return res.status(201).json({
      success: true,
      data: { message: 'Roadmap created successfully', roadmap },
    });
  } catch (err) {
    return next(err);
  }
}

export async function update(req, res, next) {
  try {
    const roadmap = await roadmapService.updateRoadmap(req.user, req.params.id, req.validatedBody);
    return res.json({
      success: true,
      data: { message: 'Roadmap updated successfully', roadmap },
    });
  } catch (err) {
    return next(err);
  }
}

export async function remove(req, res, next) {
  try {
    const result = await roadmapService.deleteRoadmap(req.user, req.params.id);
    return res.json({
      success: true,
      data: { message: 'Roadmap deleted successfully', ...result },
    });
  } catch (err) {
    return next(err);
  }
}

export async function addTask(req, res, next) {
  try {
    const task = await roadmapService.addRoadmapTask(req.user, req.params.id, req.validatedBody);
    return res.status(201).json({
      success: true,
      data: { message: 'Roadmap task added successfully', task },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateTask(req, res, next) {
  try {
    const task = await roadmapService.updateRoadmapTask(
      req.user,
      req.params.id,
      req.params.taskId,
      req.validatedBody,
    );
    return res.json({
      success: true,
      data: { message: 'Roadmap task updated successfully', task },
    });
  } catch (err) {
    return next(err);
  }
}

export async function removeTask(req, res, next) {
  try {
    const result = await roadmapService.deleteRoadmapTask(req.user, req.params.id, req.params.taskId);
    return res.json({
      success: true,
      data: { message: 'Roadmap task deleted successfully', ...result },
    });
  } catch (err) {
    return next(err);
  }
}

export async function toggleTask(req, res, next) {
  try {
    const result = await roadmapService.toggleRoadmapTaskProgress(
      req.user,
      req.params.slug,
      req.params.taskId,
      req.validatedBody?.completed,
    );
    return res.json({
      success: true,
      data: { message: 'Roadmap task progress updated', ...result },
    });
  } catch (err) {
    return next(err);
  }
}
