import * as executionService from '../services/executionService.js';
import { getSupportedLanguages } from '../utils/judge0.js';

export async function getLanguages(_req, res) {
  return res.json({
    success: true,
    data: {
      languages: getSupportedLanguages(),
    },
  });
}

export async function run(req, res, next) {
  try {
    const executor = req.app?.get('judge0Executor');
    const result = await executionService.runCode(req.validatedBody, executor ? { executor } : undefined);
    return res.json({ success: true, data: result });
  } catch (err) {
    return next(err);
  }
}

export async function submit(req, res, next) {
  try {
    const executor = req.app?.get('judge0Executor');
    const result = await executionService.submitCode(
      { userId: req.user._id, ...req.validatedBody },
      executor ? { executor } : undefined,
    );
    return res.status(201).json({ success: true, data: result });
  } catch (err) {
    return next(err);
  }
}

export async function listSubmissions(req, res, next) {
  try {
    const result = await executionService.listUserSubmissions(req.user._id, req.query);
    return res.json({ success: true, data: result });
  } catch (err) {
    return next(err);
  }
}

export async function getSubmission(req, res, next) {
  try {
    const submission = await executionService.getSubmissionById(req.user._id, req.user.role, req.params.id);
    return res.json({ success: true, data: { submission } });
  } catch (err) {
    return next(err);
  }
}
