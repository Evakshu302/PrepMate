import * as subjectService from '../services/subjectService.js';

export async function list(req, res, next) {
  try {
    const data = await subjectService.listSubjects(req.query);
    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function getBySlug(req, res, next) {
  try {
    const subject = await subjectService.getSubjectBySlug(req.params.slug);
    return res.json({ success: true, data: { subject } });
  } catch (err) {
    return next(err);
  }
}

export async function create(req, res, next) {
  try {
    const subject = await subjectService.createSubject(req.validatedBody);
    return res.status(201).json({ success: true, data: { message: 'Subject created successfully', subject } });
  } catch (err) {
    return next(err);
  }
}

export async function update(req, res, next) {
  try {
    const subject = await subjectService.updateSubject(req.params.id, req.validatedBody);
    return res.json({ success: true, data: { message: 'Subject updated successfully', subject } });
  } catch (err) {
    return next(err);
  }
}

export async function remove(req, res, next) {
  try {
    await subjectService.deleteSubject(req.params.id);
    return res.json({ success: true, data: { message: 'Subject deleted successfully' } });
  } catch (err) {
    return next(err);
  }
}
