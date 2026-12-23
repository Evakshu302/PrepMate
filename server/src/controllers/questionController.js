import * as questionService from '../services/questionService.js';

export async function list(req, res, next) {
  try {
    const data = await questionService.listQuestions(req.query, req.user || null);
    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function getBySlug(req, res, next) {
  try {
    const includeTestCases = req.query.includeTestCases === 'true';
    const question = await questionService.getQuestionBySlug(req.params.slug, req.user || null, includeTestCases);
    return res.json({ success: true, data: { question } });
  } catch (err) {
    return next(err);
  }
}

export async function create(req, res, next) {
  try {
    const question = await questionService.createQuestion(req.validatedBody, req.user._id);
    return res.status(201).json({ success: true, data: { message: 'Question created successfully', question } });
  } catch (err) {
    return next(err);
  }
}

export async function update(req, res, next) {
  try {
    const question = await questionService.updateQuestion(req.params.id, req.validatedBody);
    return res.json({ success: true, data: { message: 'Question updated successfully', question } });
  } catch (err) {
    return next(err);
  }
}

export async function remove(req, res, next) {
  try {
    await questionService.deleteQuestion(req.params.id);
    return res.json({ success: true, data: { message: 'Question deleted successfully' } });
  } catch (err) {
    return next(err);
  }
}
