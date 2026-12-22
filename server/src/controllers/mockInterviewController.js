import * as mockInterviewService from '../services/mockInterviewService.js';

export async function list(req, res, next) {
  try {
    const data = await mockInterviewService.listUserMockInterviews(req.user._id, req.query);
    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function summary(req, res, next) {
  try {
    const data = await mockInterviewService.getUserInterviewPerformance(req.user._id);
    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function create(req, res, next) {
  try {
    const interview = await mockInterviewService.createMockInterview(req.user._id, req.validatedBody);
    return res.status(201).json({
      success: true,
      data: { message: 'Mock interview created successfully', interview },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getById(req, res, next) {
  try {
    const interview = await mockInterviewService.getMockInterviewById(req.user._id, req.params.id);
    return res.json({ success: true, data: { interview } });
  } catch (err) {
    return next(err);
  }
}

export async function update(req, res, next) {
  try {
    const interview = await mockInterviewService.updateMockInterview(
      req.user._id,
      req.params.id,
      req.validatedBody,
    );
    return res.json({
      success: true,
      data: { message: 'Mock interview updated successfully', interview },
    });
  } catch (err) {
    return next(err);
  }
}

export async function addQuestions(req, res, next) {
  try {
    const interview = await mockInterviewService.addQuestionsToInterview(
      req.user._id,
      req.params.id,
      req.validatedBody,
    );
    return res.status(201).json({
      success: true,
      data: { message: 'Interview questions added successfully', interview },
    });
  } catch (err) {
    return next(err);
  }
}

export async function submitAnswers(req, res, next) {
  try {
    const interview = await mockInterviewService.submitInterviewAnswers(
      req.user._id,
      req.params.id,
      req.validatedBody.answers,
    );
    return res.json({
      success: true,
      data: { message: 'Interview answers saved successfully', interview },
    });
  } catch (err) {
    return next(err);
  }
}

export async function complete(req, res, next) {
  try {
    const result = await mockInterviewService.completeMockInterview(
      req.user._id,
      req.params.id,
      req.validatedBody,
    );
    return res.json({
      success: true,
      data: { message: 'Mock interview completed successfully', ...result },
    });
  } catch (err) {
    return next(err);
  }
}

export async function remove(req, res, next) {
  try {
    const result = await mockInterviewService.deleteMockInterview(req.user._id, req.params.id);
    return res.json({
      success: true,
      data: { message: 'Mock interview deleted successfully', ...result },
    });
  } catch (err) {
    return next(err);
  }
}
