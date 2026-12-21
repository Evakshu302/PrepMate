import * as mcqService from '../services/mcqService.js';

export async function list(req, res, next) {
  try {
    const data = await mcqService.listMcqs(req.query, req.user || null);
    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function getById(req, res, next) {
  try {
    const mcq = await mcqService.getMcqById(
      req.params.id,
      req.user || null,
      req.query.includeAnswers === 'true',
    );
    return res.json({ success: true, data: { mcq } });
  } catch (err) {
    return next(err);
  }
}

export async function checkAnswer(req, res, next) {
  try {
    const result = await mcqService.checkSingleMcq(req.params.id, req.validatedBody.selectedOptionIndex);
    return res.json({ success: true, data: result });
  } catch (err) {
    return next(err);
  }
}

export async function create(req, res, next) {
  try {
    const mcq = await mcqService.createMcq(req.validatedBody);
    return res.status(201).json({ success: true, data: { message: 'MCQ created successfully', mcq } });
  } catch (err) {
    return next(err);
  }
}

export async function update(req, res, next) {
  try {
    const mcq = await mcqService.updateMcq(req.params.id, req.validatedBody);
    return res.json({ success: true, data: { message: 'MCQ updated successfully', mcq } });
  } catch (err) {
    return next(err);
  }
}

export async function remove(req, res, next) {
  try {
    await mcqService.deleteMcq(req.params.id);
    return res.json({ success: true, data: { message: 'MCQ deleted successfully' } });
  } catch (err) {
    return next(err);
  }
}

export async function submitQuiz(req, res, next) {
  try {
    const data = await mcqService.submitQuizAttempt({
      userId: req.user._id,
      ...req.validatedBody,
    });
    return res.status(201).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function listAttempts(req, res, next) {
  try {
    const data = await mcqService.listQuizAttempts(req.user._id, req.query);
    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function getAttempt(req, res, next) {
  try {
    const attempt = await mcqService.getQuizAttemptById(req.user._id, req.user.role, req.params.id);
    return res.json({ success: true, data: { attempt } });
  } catch (err) {
    return next(err);
  }
}
