import mongoose from 'mongoose';
import { Activities, MCQs, MockInterviews, Questions } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { assertValidObjectId } from '../utils/identifiers.js';
import { buildPaginationMeta, escapeRegex, parsePagination } from '../utils/pagination.js';

const INTERVIEW_TYPES = new Set(['dsa', 'core-cs', 'mixed', 'behavioral']);
const INTERVIEW_DIFFICULTIES = new Set(['easy', 'medium', 'hard', 'mixed']);
const INTERVIEW_STATUSES = new Set(['scheduled', 'completed', 'cancelled']);

function formatQuestionPrompt(q) {
  const title = typeof q.title === 'string' ? q.title.trim() : '';
  const description = typeof q.description === 'string' ? q.description.trim() : '';
  if (title && description) return `${title}\n\n${description}`;
  return title || description || 'Practice Problem';
}

function formatMcqPrompt(mcq) {
  const stem = typeof mcq.question === 'string' ? mcq.question.trim() : '';
  const options = Array.isArray(mcq.options)
    ? mcq.options.map((opt, idx) => `${String.fromCharCode(65 + idx)}. ${opt}`).join('\n')
    : '';
  return options ? `${stem}\n\n${options}` : stem;
}

function serializeInterviewQuestion(q) {
  return {
    id: q._id.toString(),
    prompt: q.prompt,
    category: q.category || null,
    referenceType: q.referenceType || 'custom',
    referenceId: q.referenceId ? q.referenceId.toString() : null,
    referenceSlug: q.referenceSlug || null,
    difficulty: q.difficulty || null,
    userAnswer: q.userAnswer || '',
    submittedAt: q.submittedAt || null,
    selfScore: q.selfScore ?? null,
    notes: q.notes || '',
  };
}

function serializeInterview(doc) {
  const questions = Array.isArray(doc.questions) ? doc.questions.map(serializeInterviewQuestion) : [];
  const answeredCount = questions.filter((item) => item.userAnswer.trim().length > 0).length;
  const scoredQuestions = questions.filter((item) => typeof item.selfScore === 'number');
  const averageSelfScore = scoredQuestions.length
    ? Number((scoredQuestions.reduce((sum, item) => sum + item.selfScore, 0) / scoredQuestions.length).toFixed(2))
    : null;

  return {
    id: doc._id.toString(),
    user: doc.user.toString(),
    title: doc.title || 'Mock Interview Session',
    role: doc.role || null,
    interviewType: doc.interviewType || 'mixed',
    difficulty: doc.difficulty || 'mixed',
    status: doc.status,
    scheduledAt: doc.scheduledAt || null,
    completedAt: doc.completedAt || null,
    duration: doc.duration ?? null,
    feedback: doc.feedback || '',
    rating: doc.rating ?? null,
    questions,
    stats: {
      totalQuestions: questions.length,
      answeredCount,
      averageSelfScore,
    },
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

async function resolveSelectedQuestions({
  questionIds = [],
  mcqIds = [],
  prompts = [],
  autoPickCount = 0,
  interviewType = 'mixed',
  difficulty = 'mixed',
  existingReferenceIds = new Set(),
}) {
  const resolved = [];
  const seenRefs = new Set(existingReferenceIds);

  if (questionIds.length > 0) {
    questionIds.forEach((id) => assertValidObjectId(id, 'question'));
    const docs = await Questions.find({ _id: { $in: questionIds }, isActive: true })
      .select('title slug description difficulty topic')
      .populate('topic', 'name')
      .lean();
    const byId = new Map(docs.map((doc) => [doc._id.toString(), doc]));
    for (const id of questionIds) {
      const doc = byId.get(id);
      if (!doc) {
        throw ApiError.notFound(`Question ${id} not found`, 'QUESTION_NOT_FOUND');
      }
      const key = `question:${id}`;
      if (seenRefs.has(key)) continue;
      seenRefs.add(key);
      resolved.push({
        prompt: formatQuestionPrompt(doc).slice(0, 2000),
        category: doc.topic?.name || 'DSA',
        referenceType: 'question',
        referenceId: doc._id,
        referenceSlug: doc.slug,
        difficulty: doc.difficulty,
      });
    }
  }

  if (mcqIds.length > 0) {
    mcqIds.forEach((id) => assertValidObjectId(id, 'mcq'));
    const docs = await MCQs.find({ _id: { $in: mcqIds } })
      .select('question options difficulty topic subject')
      .populate('topic', 'name')
      .populate('subject', 'name')
      .lean();
    const byId = new Map(docs.map((doc) => [doc._id.toString(), doc]));
    for (const id of mcqIds) {
      const doc = byId.get(id);
      if (!doc) {
        throw ApiError.notFound(`MCQ ${id} not found`, 'MCQ_NOT_FOUND');
      }
      const key = `mcq:${id}`;
      if (seenRefs.has(key)) continue;
      seenRefs.add(key);
      resolved.push({
        prompt: formatMcqPrompt(doc).slice(0, 2000),
        category: doc.subject?.name || doc.topic?.name || 'Core CS',
        referenceType: 'mcq',
        referenceId: doc._id,
        difficulty: doc.difficulty,
      });
    }
  }

  for (const item of prompts) {
    resolved.push({
      prompt: item.prompt,
      category: item.category || (interviewType === 'behavioral' ? 'Behavioral' : 'Custom'),
      referenceType: 'custom',
      difficulty: item.difficulty,
    });
  }

  if (autoPickCount > 0) {
    const difficultyFilter = difficulty !== 'mixed' ? { difficulty } : {};
    if (interviewType === 'dsa' || interviewType === 'mixed') {
      const excludedQuestionIds = [...seenRefs]
        .filter((key) => key.startsWith('question:'))
        .map((key) => new mongoose.Types.ObjectId(key.slice('question:'.length)));
      const dsaNeeded = interviewType === 'mixed' ? Math.ceil(autoPickCount / 2) : autoPickCount;
      const dsaFilter = {
        isActive: true,
        ...difficultyFilter,
        ...(excludedQuestionIds.length ? { _id: { $nin: excludedQuestionIds } } : {}),
      };
      const dsaDocs = await Questions.find(dsaFilter)
        .sort({ createdAt: -1 })
        .limit(dsaNeeded)
        .select('title slug description difficulty topic')
        .populate('topic', 'name')
        .lean();
      for (const doc of dsaDocs) {
        seenRefs.add(`question:${doc._id.toString()}`);
        resolved.push({
          prompt: formatQuestionPrompt(doc).slice(0, 2000),
          category: doc.topic?.name || 'DSA',
          referenceType: 'question',
          referenceId: doc._id,
          referenceSlug: doc.slug,
          difficulty: doc.difficulty,
        });
      }
    }

    if (interviewType === 'core-cs' || interviewType === 'mixed') {
      const remaining = Math.max(0, autoPickCount - resolved.length);
      const mcqNeeded = interviewType === 'core-cs' ? autoPickCount : remaining;
      if (mcqNeeded > 0) {
        const excludedMcqIds = [...seenRefs]
          .filter((key) => key.startsWith('mcq:'))
          .map((key) => new mongoose.Types.ObjectId(key.slice('mcq:'.length)));
        const mcqFilter = {
          ...difficultyFilter,
          ...(excludedMcqIds.length ? { _id: { $nin: excludedMcqIds } } : {}),
        };
        const mcqDocs = await MCQs.find(mcqFilter)
          .sort({ createdAt: -1 })
          .limit(mcqNeeded)
          .select('question options difficulty topic subject')
          .populate('topic', 'name')
          .populate('subject', 'name')
          .lean();
        for (const doc of mcqDocs) {
          seenRefs.add(`mcq:${doc._id.toString()}`);
          resolved.push({
            prompt: formatMcqPrompt(doc).slice(0, 2000),
            category: doc.subject?.name || doc.topic?.name || 'Core CS',
            referenceType: 'mcq',
            referenceId: doc._id,
            difficulty: doc.difficulty,
          });
        }
      }
    }
  }

  return resolved;
}

async function getOwnedInterview(userId, interviewId) {
  assertValidObjectId(interviewId, 'mock interview');
  const interview = await MockInterviews.findById(interviewId);
  if (!interview) {
    throw ApiError.notFound('Mock interview not found', 'MOCK_INTERVIEW_NOT_FOUND');
  }
  if (interview.user.toString() !== userId.toString()) {
    throw ApiError.forbidden('You do not have access to this mock interview', 'FORBIDDEN');
  }
  return interview;
}

async function recordCompletionActivity(userId, interview) {
  const existing = await Activities.findOne({
    user: userId,
    type: 'mock-completed',
    referenceId: interview._id,
  }).lean();
  if (existing) return;

  await Activities.create({
    user: userId,
    type: 'mock-completed',
    referenceId: interview._id,
    metadata: {
      title: interview.title || 'Mock Interview Session',
      role: interview.role || null,
      interviewType: interview.interviewType || 'mixed',
      rating: interview.rating ?? null,
    },
  });
}

export async function getUserInterviewPerformance(userId) {
  const interviews = await MockInterviews.find({ user: userId })
    .sort({ completedAt: -1, createdAt: -1 })
    .lean();

  let scheduledCount = 0;
  let completedCount = 0;
  let cancelledCount = 0;
  let ratingSum = 0;
  let ratedCount = 0;
  let totalQuestions = 0;
  let answeredQuestions = 0;
  let selfScoreSum = 0;
  let selfScoredCount = 0;

  for (const item of interviews) {
    if (item.status === 'scheduled') scheduledCount += 1;
    else if (item.status === 'completed') completedCount += 1;
    else if (item.status === 'cancelled') cancelledCount += 1;

    if (typeof item.rating === 'number') {
      ratingSum += item.rating;
      ratedCount += 1;
    }

    const qs = Array.isArray(item.questions) ? item.questions : [];
    totalQuestions += qs.length;
    for (const q of qs) {
      if (typeof q.userAnswer === 'string' && q.userAnswer.trim()) {
        answeredQuestions += 1;
      }
      if (typeof q.selfScore === 'number') {
        selfScoreSum += q.selfScore;
        selfScoredCount += 1;
      }
    }
  }

  return {
    totalInterviews: interviews.length,
    scheduledCount,
    completedCount,
    cancelledCount,
    averageRating: ratedCount ? Number((ratingSum / ratedCount).toFixed(2)) : null,
    ratedCount,
    totalQuestions,
    answeredQuestions,
    averageSelfScore: selfScoredCount ? Number((selfScoreSum / selfScoredCount).toFixed(2)) : null,
  };
}

export async function listUserMockInterviews(userId, query = {}) {
  const { page, limit, skip, sort, search } = parsePagination(query, {
    defaultLimit: 20,
    maxLimit: 100,
    allowedSortFields: ['createdAt', 'scheduledAt', 'completedAt', 'rating', 'status'],
    defaultSort: '-createdAt',
  });

  const filter = { user: userId };
  if (typeof query.status === 'string' && INTERVIEW_STATUSES.has(query.status.trim().toLowerCase())) {
    filter.status = query.status.trim().toLowerCase();
  }
  if (typeof query.interviewType === 'string' && INTERVIEW_TYPES.has(query.interviewType.trim().toLowerCase())) {
    filter.interviewType = query.interviewType.trim().toLowerCase();
  }
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: pattern }, { role: pattern }];
  }

  const [docs, total, summary] = await Promise.all([
    MockInterviews.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    MockInterviews.countDocuments(filter),
    getUserInterviewPerformance(userId),
  ]);

  return {
    items: docs.map(serializeInterview),
    pagination: buildPaginationMeta({ page, limit, total }),
    summary,
  };
}

export async function createMockInterview(userId, payload) {
  const questions = await resolveSelectedQuestions({
    questionIds: payload.questionIds,
    mcqIds: payload.mcqIds,
    prompts: payload.prompts,
    autoPickCount: payload.autoPickCount,
    interviewType: payload.interviewType,
    difficulty: payload.difficulty,
  });

  const interview = await MockInterviews.create({
    user: userId,
    title: payload.title || (payload.role ? `${payload.role} Mock Interview` : 'Mock Interview Session'),
    role: payload.role,
    interviewType: payload.interviewType || 'mixed',
    difficulty: payload.difficulty || 'mixed',
    status: 'scheduled',
    scheduledAt: payload.scheduledAt || new Date(),
    duration: payload.duration ?? 45,
    questions,
  });

  return serializeInterview(interview);
}

export async function getMockInterviewById(userId, interviewId) {
  const interview = await getOwnedInterview(userId, interviewId);
  return serializeInterview(interview);
}

export async function updateMockInterview(userId, interviewId, updates) {
  const interview = await getOwnedInterview(userId, interviewId);

  if (updates.title !== undefined) interview.title = updates.title;
  if (updates.role !== undefined) interview.role = updates.role;
  if (updates.interviewType !== undefined && INTERVIEW_TYPES.has(updates.interviewType)) {
    interview.interviewType = updates.interviewType;
  }
  if (updates.difficulty !== undefined && INTERVIEW_DIFFICULTIES.has(updates.difficulty)) {
    interview.difficulty = updates.difficulty;
  }
  if (updates.scheduledAt !== undefined) interview.scheduledAt = updates.scheduledAt;
  if (updates.duration !== undefined) interview.duration = updates.duration;
  if (updates.feedback !== undefined) interview.feedback = updates.feedback;
  if (updates.rating !== undefined) interview.rating = updates.rating;

  if (updates.status !== undefined && INTERVIEW_STATUSES.has(updates.status)) {
    interview.status = updates.status;
    if (updates.status === 'completed' && !interview.completedAt) {
      interview.completedAt = new Date();
    }
  }

  await interview.save();

  if (interview.status === 'completed') {
    await recordCompletionActivity(userId, interview);
  }

  return serializeInterview(interview);
}

export async function addQuestionsToInterview(userId, interviewId, payload) {
  const interview = await getOwnedInterview(userId, interviewId);
  if (interview.status === 'cancelled') {
    throw ApiError.badRequest('Cannot add questions to a cancelled mock interview', 'INTERVIEW_CANCELLED');
  }

  const existingRefs = new Set();
  for (const q of interview.questions) {
    if (q.referenceId && (q.referenceType === 'question' || q.referenceType === 'mcq')) {
      existingRefs.add(`${q.referenceType}:${q.referenceId.toString()}`);
    }
  }

  const added = await resolveSelectedQuestions({
    questionIds: payload.questionIds,
    mcqIds: payload.mcqIds,
    prompts: payload.prompts,
    autoPickCount: payload.autoPickCount,
    interviewType: interview.interviewType || 'mixed',
    difficulty: interview.difficulty || 'mixed',
    existingReferenceIds: existingRefs,
  });

  if (added.length === 0) {
    throw ApiError.badRequest('No new questions matched your selection', 'NO_QUESTIONS_ADDED');
  }

  interview.questions.push(...added);
  await interview.save();

  return serializeInterview(interview);
}

export async function submitInterviewAnswers(userId, interviewId, answers) {
  const interview = await getOwnedInterview(userId, interviewId);
  if (interview.status === 'cancelled') {
    throw ApiError.badRequest('Cannot submit answers to a cancelled mock interview', 'INTERVIEW_CANCELLED');
  }

  const byQuestionId = new Map(interview.questions.map((q) => [q._id.toString(), q]));
  const now = new Date();

  for (const entry of answers) {
    const questionDoc = byQuestionId.get(entry.questionId);
    if (!questionDoc) {
      throw ApiError.notFound(`Interview question ${entry.questionId} not found`, 'INTERVIEW_QUESTION_NOT_FOUND');
    }
    if (entry.userAnswer !== undefined) {
      questionDoc.userAnswer = entry.userAnswer;
      questionDoc.submittedAt = now;
    }
    if (entry.selfScore !== undefined) {
      questionDoc.selfScore = entry.selfScore;
    }
    if (entry.notes !== undefined) {
      questionDoc.notes = entry.notes;
    }
  }

  await interview.save();
  return serializeInterview(interview);
}

export async function completeMockInterview(userId, interviewId, payload = {}) {
  const interview = await getOwnedInterview(userId, interviewId);
  if (interview.status === 'cancelled') {
    throw ApiError.badRequest('Cannot complete a cancelled mock interview', 'INTERVIEW_CANCELLED');
  }

  if (Array.isArray(payload.answers) && payload.answers.length > 0) {
    const byQuestionId = new Map(interview.questions.map((q) => [q._id.toString(), q]));
    const now = new Date();
    for (const entry of payload.answers) {
      const questionDoc = byQuestionId.get(entry.questionId);
      if (!questionDoc) {
        throw ApiError.notFound(`Interview question ${entry.questionId} not found`, 'INTERVIEW_QUESTION_NOT_FOUND');
      }
      if (entry.userAnswer !== undefined) {
        questionDoc.userAnswer = entry.userAnswer;
        questionDoc.submittedAt = now;
      }
      if (entry.selfScore !== undefined) questionDoc.selfScore = entry.selfScore;
      if (entry.notes !== undefined) questionDoc.notes = entry.notes;
    }
  }

  if (payload.feedback !== undefined) interview.feedback = payload.feedback;
  if (payload.rating !== undefined) interview.rating = payload.rating;
  if (payload.duration !== undefined) interview.duration = payload.duration;

  interview.status = 'completed';
  interview.completedAt = interview.completedAt || new Date();

  await interview.save();
  await recordCompletionActivity(userId, interview);

  const summary = await getUserInterviewPerformance(userId);
  return {
    interview: serializeInterview(interview),
    summary,
  };
}

export async function deleteMockInterview(userId, interviewId) {
  const interview = await getOwnedInterview(userId, interviewId);
  await MockInterviews.deleteOne({ _id: interview._id });
  return { deletedId: interview._id.toString() };
}
