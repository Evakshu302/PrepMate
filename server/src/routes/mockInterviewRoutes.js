import { Router } from 'express';
import * as mockInterviewController from '../controllers/mockInterviewController.js';
import { protect } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

const VALID_TYPES = new Set(['dsa', 'core-cs', 'mixed', 'behavioral']);
const VALID_DIFFICULTIES = new Set(['easy', 'medium', 'hard', 'mixed']);
const VALID_STATUSES = new Set(['scheduled', 'completed', 'cancelled']);
const VALID_PROMPT_DIFFICULTIES = new Set(['easy', 'medium', 'hard']);

function parsePromptsList(rawPrompts) {
  if (rawPrompts === undefined) return { value: [] };
  if (!Array.isArray(rawPrompts)) return { error: 'prompts must be an array' };
  if (rawPrompts.length > 20) return { error: 'At most 20 custom prompts can be added at once' };

  const parsed = [];
  for (const item of rawPrompts) {
    if (typeof item === 'string') {
      const prompt = item.trim();
      if (!prompt) return { error: 'Custom prompts cannot be empty' };
      if (prompt.length > 2000) return { error: 'Custom prompt must be at most 2000 characters' };
      parsed.push({ prompt });
    } else if (item && typeof item === 'object') {
      const prompt = typeof item.prompt === 'string' ? item.prompt.trim() : '';
      if (!prompt) return { error: 'Each custom question requires a non-empty prompt' };
      if (prompt.length > 2000) return { error: 'Custom prompt must be at most 2000 characters' };
      const entry = { prompt };
      if (item.category !== undefined) {
        if (typeof item.category !== 'string' || item.category.trim().length > 100) {
          return { error: 'Category must be a string up to 100 characters' };
        }
        entry.category = item.category.trim();
      }
      if (item.difficulty !== undefined && item.difficulty !== null && item.difficulty !== '') {
        const diff = String(item.difficulty).trim().toLowerCase();
        if (!VALID_PROMPT_DIFFICULTIES.has(diff)) {
          return { error: 'Prompt difficulty must be easy, medium, or hard' };
        }
        entry.difficulty = diff;
      }
      parsed.push(entry);
    } else {
      return { error: 'Each prompt must be a string or question object' };
    }
  }
  return { value: parsed };
}

function parseIdArray(raw, label) {
  if (raw === undefined) return { value: [] };
  if (!Array.isArray(raw)) return { error: `${label} must be an array` };
  if (raw.length > 20) return { error: `At most 20 ${label} can be selected at once` };
  const cleaned = [];
  for (const entry of raw) {
    const id = typeof entry === 'string' ? entry.trim() : '';
    if (!id) return { error: `Each entry in ${label} must be a non-empty id` };
    cleaned.push(id);
  }
  return { value: cleaned };
}

function parseAnswersList(rawAnswers) {
  if (!Array.isArray(rawAnswers) || rawAnswers.length === 0) {
    return { error: 'answers must be a non-empty array' };
  }
  if (rawAnswers.length > 50) {
    return { error: 'At most 50 answers can be submitted at once' };
  }

  const parsed = [];
  for (const item of rawAnswers) {
    if (!item || typeof item !== 'object') return { error: 'Each answer must be an object' };
    const questionId = typeof item.questionId === 'string' ? item.questionId.trim() : '';
    if (!questionId) return { error: 'Each answer requires questionId' };

    const entry = { questionId };
    if (item.userAnswer !== undefined) {
      if (typeof item.userAnswer !== 'string') return { error: 'userAnswer must be a string' };
      if (item.userAnswer.length > 10000) return { error: 'userAnswer must be at most 10000 characters' };
      entry.userAnswer = item.userAnswer.trim();
    }
    if (item.selfScore !== undefined && item.selfScore !== null && item.selfScore !== '') {
      const score = Number(item.selfScore);
      if (!Number.isInteger(score) || score < 1 || score > 5) {
        return { error: 'selfScore must be an integer between 1 and 5' };
      }
      entry.selfScore = score;
    }
    if (item.notes !== undefined) {
      if (typeof item.notes !== 'string') return { error: 'notes must be a string' };
      if (item.notes.length > 2000) return { error: 'notes must be at most 2000 characters' };
      entry.notes = item.notes.trim();
    }
    if (entry.userAnswer === undefined && entry.selfScore === undefined && entry.notes === undefined) {
      return { error: 'Each answer entry must include userAnswer, selfScore, or notes' };
    }
    parsed.push(entry);
  }
  return { value: parsed };
}

function validateCreateInterview(body) {
  const value = {};

  if (body.title !== undefined) {
    if (typeof body.title !== 'string') return { error: 'Title must be a string' };
    const title = body.title.trim();
    if (title.length > 200) return { error: 'Title must be at most 200 characters' };
    if (title) value.title = title;
  }

  if (body.role !== undefined && body.role !== null) {
    if (typeof body.role !== 'string') return { error: 'Role must be a string' };
    const role = body.role.trim();
    if (role.length > 120) return { error: 'Role must be at most 120 characters' };
    if (role) value.role = role;
  }

  const interviewType =
    body.interviewType !== undefined ? String(body.interviewType).trim().toLowerCase() : 'mixed';
  if (!VALID_TYPES.has(interviewType)) {
    return { error: 'interviewType must be dsa, core-cs, mixed, or behavioral' };
  }
  value.interviewType = interviewType;

  const difficulty =
    body.difficulty !== undefined ? String(body.difficulty).trim().toLowerCase() : 'mixed';
  if (!VALID_DIFFICULTIES.has(difficulty)) {
    return { error: 'difficulty must be easy, medium, hard, or mixed' };
  }
  value.difficulty = difficulty;

  if (body.scheduledAt !== undefined && body.scheduledAt !== null && body.scheduledAt !== '') {
    const parsedDate = new Date(body.scheduledAt);
    if (Number.isNaN(parsedDate.getTime())) return { error: 'scheduledAt must be a valid date' };
    value.scheduledAt = parsedDate;
  }

  if (body.duration !== undefined && body.duration !== null && body.duration !== '') {
    const duration = Number(body.duration);
    if (!Number.isFinite(duration) || duration < 5 || duration > 240) {
      return { error: 'Duration must be between 5 and 240 minutes' };
    }
    value.duration = Math.round(duration);
  }

  if (body.autoPickCount !== undefined && body.autoPickCount !== null && body.autoPickCount !== '') {
    const count = Number(body.autoPickCount);
    if (!Number.isInteger(count) || count < 0 || count > 10) {
      return { error: 'autoPickCount must be an integer between 0 and 10' };
    }
    value.autoPickCount = count;
  } else {
    value.autoPickCount = 0;
  }

  const questionIdsRes = parseIdArray(body.questionIds, 'questionIds');
  if (questionIdsRes.error) return questionIdsRes;
  value.questionIds = questionIdsRes.value;

  const mcqIdsRes = parseIdArray(body.mcqIds, 'mcqIds');
  if (mcqIdsRes.error) return mcqIdsRes;
  value.mcqIds = mcqIdsRes.value;

  const promptsRes = parsePromptsList(body.prompts);
  if (promptsRes.error) return promptsRes;
  value.prompts = promptsRes.value;

  return { value };
}

function validateUpdateInterview(body) {
  const value = {};

  if (body.title !== undefined) {
    if (typeof body.title !== 'string' || !body.title.trim()) return { error: 'Title cannot be empty' };
    if (body.title.trim().length > 200) return { error: 'Title must be at most 200 characters' };
    value.title = body.title.trim();
  }
  if (body.role !== undefined) {
    if (body.role === null || body.role === '') {
      value.role = undefined;
    } else if (typeof body.role === 'string') {
      if (body.role.trim().length > 120) return { error: 'Role must be at most 120 characters' };
      value.role = body.role.trim();
    } else {
      return { error: 'Role must be a string' };
    }
  }
  if (body.interviewType !== undefined) {
    const interviewType = String(body.interviewType).trim().toLowerCase();
    if (!VALID_TYPES.has(interviewType)) {
      return { error: 'interviewType must be dsa, core-cs, mixed, or behavioral' };
    }
    value.interviewType = interviewType;
  }
  if (body.difficulty !== undefined) {
    const difficulty = String(body.difficulty).trim().toLowerCase();
    if (!VALID_DIFFICULTIES.has(difficulty)) {
      return { error: 'difficulty must be easy, medium, hard, or mixed' };
    }
    value.difficulty = difficulty;
  }
  if (body.status !== undefined) {
    const status = String(body.status).trim().toLowerCase();
    if (!VALID_STATUSES.has(status)) {
      return { error: 'status must be scheduled, completed, or cancelled' };
    }
    value.status = status;
  }
  if (body.scheduledAt !== undefined) {
    const parsedDate = new Date(body.scheduledAt);
    if (Number.isNaN(parsedDate.getTime())) return { error: 'scheduledAt must be a valid date' };
    value.scheduledAt = parsedDate;
  }
  if (body.duration !== undefined) {
    const duration = Number(body.duration);
    if (!Number.isFinite(duration) || duration < 5 || duration > 240) {
      return { error: 'Duration must be between 5 and 240 minutes' };
    }
    value.duration = Math.round(duration);
  }
  if (body.feedback !== undefined) {
    if (typeof body.feedback !== 'string') return { error: 'Feedback must be a string' };
    if (body.feedback.length > 5000) return { error: 'Feedback must be at most 5000 characters' };
    value.feedback = body.feedback.trim();
  }
  if (body.rating !== undefined && body.rating !== null && body.rating !== '') {
    const rating = Number(body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return { error: 'Rating must be an integer between 1 and 5' };
    }
    value.rating = rating;
  }

  if (Object.keys(value).length === 0) {
    return { error: 'At least one interview field is required to update' };
  }
  return { value };
}

function validateAddQuestions(body) {
  const questionIdsRes = parseIdArray(body.questionIds, 'questionIds');
  if (questionIdsRes.error) return questionIdsRes;

  const mcqIdsRes = parseIdArray(body.mcqIds, 'mcqIds');
  if (mcqIdsRes.error) return mcqIdsRes;

  const promptsRes = parsePromptsList(body.prompts);
  if (promptsRes.error) return promptsRes;

  let autoPickCount = 0;
  if (body.autoPickCount !== undefined && body.autoPickCount !== null && body.autoPickCount !== '') {
    const count = Number(body.autoPickCount);
    if (!Number.isInteger(count) || count < 0 || count > 10) {
      return { error: 'autoPickCount must be an integer between 0 and 10' };
    }
    autoPickCount = count;
  }

  if (
    questionIdsRes.value.length === 0 &&
    mcqIdsRes.value.length === 0 &&
    promptsRes.value.length === 0 &&
    autoPickCount === 0
  ) {
    return { error: 'Provide questionIds, mcqIds, prompts, or autoPickCount' };
  }

  return {
    value: {
      questionIds: questionIdsRes.value,
      mcqIds: mcqIdsRes.value,
      prompts: promptsRes.value,
      autoPickCount,
    },
  };
}

function validateSubmitAnswers(body) {
  if (Array.isArray(body.answers)) {
    const res = parseAnswersList(body.answers);
    if (res.error) return res;
    return { value: { answers: res.value } };
  }
  const singleRes = parseAnswersList([body]);
  if (singleRes.error) return singleRes;
  return { value: { answers: singleRes.value } };
}

function validateCompleteInterview(body) {
  const value = {};
  if (body.feedback !== undefined) {
    if (typeof body.feedback !== 'string') return { error: 'Feedback must be a string' };
    if (body.feedback.length > 5000) return { error: 'Feedback must be at most 5000 characters' };
    value.feedback = body.feedback.trim();
  }
  if (body.rating !== undefined && body.rating !== null && body.rating !== '') {
    const rating = Number(body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return { error: 'Rating must be an integer between 1 and 5' };
    }
    value.rating = rating;
  }
  if (body.duration !== undefined && body.duration !== null && body.duration !== '') {
    const duration = Number(body.duration);
    if (!Number.isFinite(duration) || duration < 5 || duration > 240) {
      return { error: 'Duration must be between 5 and 240 minutes' };
    }
    value.duration = Math.round(duration);
  }
  if (body.answers !== undefined) {
    const res = parseAnswersList(body.answers);
    if (res.error) return res;
    value.answers = res.value;
  }
  return { value };
}

router.use(protect);

router.get('/', mockInterviewController.list);
router.get('/summary', mockInterviewController.summary);
router.post('/', validateBody(validateCreateInterview), mockInterviewController.create);
router.get('/:id', mockInterviewController.getById);
router.patch('/:id', validateBody(validateUpdateInterview), mockInterviewController.update);
router.delete('/:id', mockInterviewController.remove);
router.post('/:id/questions', validateBody(validateAddQuestions), mockInterviewController.addQuestions);
router.post('/:id/answers', validateBody(validateSubmitAnswers), mockInterviewController.submitAnswers);
router.post('/:id/complete', validateBody(validateCompleteInterview), mockInterviewController.complete);

export default router;
