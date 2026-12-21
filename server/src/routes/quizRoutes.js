import { Router } from 'express';
import * as mcqController from '../controllers/mcqController.js';
import { protect } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();
const MAX_QUIZ_QUESTIONS = 100;

function validateQuizSubmission(body) {
  if (!Array.isArray(body.answers) || body.answers.length === 0) {
    return { error: 'answers must be a non-empty array' };
  }
  if (body.answers.length > MAX_QUIZ_QUESTIONS) {
    return { error: `Quiz attempts cannot exceed ${MAX_QUIZ_QUESTIONS} questions` };
  }

  const seenIds = new Set();
  const cleanedAnswers = [];
  for (const item of body.answers) {
    if (!item || typeof item !== 'object') {
      return { error: 'Each answer must be an object with mcqId and selectedOptionIndex' };
    }
    const mcqId = typeof item.mcqId === 'string' ? item.mcqId.trim() : '';
    if (!mcqId) return { error: 'Each answer must include mcqId' };
    if (seenIds.has(mcqId)) return { error: 'Duplicate mcqId entries are not allowed in a quiz submission' };
    seenIds.add(mcqId);

    const idx = Number(item.selectedOptionIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx > 3) {
      return { error: 'selectedOptionIndex must be an integer between 0 and 3' };
    }
    cleanedAnswers.push({ mcqId, selectedOptionIndex: idx });
  }

  const value = { answers: cleanedAnswers };

  if (body.subject !== undefined && body.subject !== null && body.subject !== '') {
    if (typeof body.subject !== 'string') return { error: 'subject must be a valid subject id or slug' };
    value.subject = body.subject.trim();
  }

  if (body.timeSpentSeconds !== undefined) {
    const secs = Number(body.timeSpentSeconds);
    if (!Number.isFinite(secs) || secs < 0) {
      return { error: 'timeSpentSeconds must be a non-negative number' };
    }
    value.timeSpentSeconds = Math.round(secs);
  }

  return { value };
}

router.post('/attempts', protect, validateBody(validateQuizSubmission), mcqController.submitQuiz);
router.get('/attempts', protect, mcqController.listAttempts);
router.get('/attempts/:id', protect, mcqController.getAttempt);

export default router;
