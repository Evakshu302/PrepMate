import mongoose from 'mongoose';
import { MCQs, QuizAttempts, Subjects, Topics } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { assertValidObjectId } from '../utils/identifiers.js';
import { buildPaginationMeta, escapeRegex, parsePagination } from '../utils/pagination.js';

const DIFFICULTIES = new Set(['easy', 'medium', 'hard']);

function formatRef(doc) {
  if (!doc) return null;
  if (typeof doc === 'object' && doc.name) {
    return {
      id: doc._id.toString(),
      name: doc.name,
      slug: doc.slug,
    };
  }
  return doc.toString();
}

function formatMcq(mcq, { includeAnswer = false } = {}) {
  const base = {
    id: mcq._id.toString(),
    subject: formatRef(mcq.subject),
    topic: formatRef(mcq.topic),
    question: mcq.question,
    options: mcq.options || [],
    difficulty: mcq.difficulty || null,
    isActive: mcq.isActive !== false,
    createdAt: mcq.createdAt,
    updatedAt: mcq.updatedAt,
  };

  if (includeAnswer) {
    base.correctOptionIndex = mcq.correctOptionIndex;
    base.explanation = mcq.explanation || '';
  }

  return base;
}

function formatAttemptSummary(attempt) {
  const total = attempt.totalQuestions || 0;
  const score = attempt.score || 0;
  return {
    id: attempt._id.toString(),
    subject: formatRef(attempt.subject),
    score,
    totalQuestions: total,
    percentage: total > 0 ? Math.round((score / total) * 100) : 0,
    timeSpentSeconds: attempt.timeSpentSeconds ?? null,
    completedAt: attempt.completedAt || attempt.createdAt,
  };
}

async function resolveSubjectFilter(subjectParam) {
  if (mongoose.isValidObjectId(subjectParam)) {
    return { id: subjectParam, doc: await Subjects.findById(subjectParam).select('_id name slug').lean() };
  }
  const doc = await Subjects.findOne({ slug: subjectParam.toLowerCase() }).select('_id name slug').lean();
  return { id: doc?._id?.toString() || null, doc };
}

export async function listMcqs(query = {}, user = null) {
  const { page, limit, skip, sort, search } = parsePagination(query, {
    defaultLimit: 20,
    maxLimit: 100,
    allowedSortFields: ['createdAt', 'difficulty'],
    defaultSort: 'createdAt',
  });

  const filter = {};
  const includeInactive = user?.role === 'admin' && query.includeInactive === 'true';
  if (!includeInactive) {
    filter.isActive = { $ne: false };
  }

  if (typeof query.subject === 'string' && query.subject.trim()) {
    const { doc } = await resolveSubjectFilter(query.subject.trim());
    if (!doc) {
      return { items: [], pagination: buildPaginationMeta({ page, limit, total: 0 }) };
    }
    filter.subject = doc._id;
  }

  if (typeof query.topic === 'string' && query.topic.trim()) {
    const topicParam = query.topic.trim();
    if (mongoose.isValidObjectId(topicParam)) {
      filter.topic = topicParam;
    } else {
      const topicDoc = await Topics.findOne({ slug: topicParam.toLowerCase() }).select('_id').lean();
      if (!topicDoc) {
        return { items: [], pagination: buildPaginationMeta({ page, limit, total: 0 }) };
      }
      filter.topic = topicDoc._id;
    }
  }

  if (typeof query.difficulty === 'string' && query.difficulty.trim()) {
    const diff = query.difficulty.trim().toLowerCase();
    if (!DIFFICULTIES.has(diff)) {
      throw ApiError.badRequest('Difficulty must be easy, medium, or hard', 'VALIDATION_ERROR');
    }
    filter.difficulty = diff;
  }

  if (search) {
    filter.question = new RegExp(escapeRegex(search), 'i');
  }

  const includeAnswer = user?.role === 'admin' && query.includeAnswers === 'true';
  const selectFields = includeAnswer ? '' : '-correctOptionIndex -explanation';

  const [items, total] = await Promise.all([
    MCQs.find(filter)
      .populate('subject', 'name slug')
      .populate('topic', 'name slug')
      .select(selectFields)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    MCQs.countDocuments(filter),
  ]);

  return {
    items: items.map((mcq) => formatMcq(mcq, { includeAnswer })),
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

export async function getMcqById(id, user = null, includeAnswersQuery = false) {
  assertValidObjectId(id, 'MCQ');
  const includeAnswer = user?.role === 'admin' && includeAnswersQuery;
  const selectFields = includeAnswer ? '' : '-correctOptionIndex -explanation';

  const filter = { _id: id };
  if (user?.role !== 'admin') {
    filter.isActive = { $ne: false };
  }

  const mcq = await MCQs.findOne(filter)
    .populate('subject', 'name slug')
    .populate('topic', 'name slug')
    .select(selectFields)
    .lean();
  if (!mcq) throw ApiError.notFound('MCQ not found', 'MCQ_NOT_FOUND');

  return formatMcq(mcq, { includeAnswer });
}

export async function checkSingleMcq(id, selectedOptionIndex) {
  assertValidObjectId(id, 'MCQ');
  const mcq = await MCQs.findById(id).lean();
  if (!mcq) throw ApiError.notFound('MCQ not found', 'MCQ_NOT_FOUND');

  const isCorrect = selectedOptionIndex === mcq.correctOptionIndex;
  return {
    mcqId: mcq._id.toString(),
    selectedOptionIndex,
    correctOptionIndex: mcq.correctOptionIndex,
    isCorrect,
    explanation: mcq.explanation || '',
  };
}

export async function createMcq(payload) {
  assertValidObjectId(payload.subject, 'subject');
  const subjectExists = await Subjects.exists({ _id: payload.subject });
  if (!subjectExists) throw ApiError.badRequest('Referenced subject does not exist', 'INVALID_SUBJECT');

  if (payload.topic) {
    assertValidObjectId(payload.topic, 'topic');
    const topicExists = await Topics.exists({ _id: payload.topic });
    if (!topicExists) throw ApiError.badRequest('Referenced topic does not exist', 'INVALID_TOPIC');
  }

  const created = await MCQs.create(payload);
  const populated = await MCQs.findById(created._id)
    .populate('subject', 'name slug')
    .populate('topic', 'name slug')
    .lean();
  return formatMcq(populated, { includeAnswer: true });
}

export async function updateMcq(id, updates) {
  assertValidObjectId(id, 'MCQ');
  const mcq = await MCQs.findById(id);
  if (!mcq) throw ApiError.notFound('MCQ not found', 'MCQ_NOT_FOUND');

  if (updates.subject !== undefined) {
    assertValidObjectId(updates.subject, 'subject');
    const subjectExists = await Subjects.exists({ _id: updates.subject });
    if (!subjectExists) throw ApiError.badRequest('Referenced subject does not exist', 'INVALID_SUBJECT');
    mcq.subject = updates.subject;
  }

  if (updates.topic !== undefined) {
    if (updates.topic === null) {
      mcq.topic = null;
    } else {
      assertValidObjectId(updates.topic, 'topic');
      const topicExists = await Topics.exists({ _id: updates.topic });
      if (!topicExists) throw ApiError.badRequest('Referenced topic does not exist', 'INVALID_TOPIC');
      mcq.topic = updates.topic;
    }
  }

  const assignable = ['question', 'options', 'correctOptionIndex', 'explanation', 'difficulty', 'isActive'];
  for (const field of assignable) {
    if (updates[field] !== undefined) mcq[field] = updates[field];
  }

  await mcq.save();
  const populated = await MCQs.findById(mcq._id)
    .populate('subject', 'name slug')
    .populate('topic', 'name slug')
    .lean();
  return formatMcq(populated, { includeAnswer: true });
}

export async function deleteMcq(id) {
  assertValidObjectId(id, 'MCQ');
  const deleted = await MCQs.findByIdAndDelete(id).select('_id').lean();
  if (!deleted) throw ApiError.notFound('MCQ not found', 'MCQ_NOT_FOUND');
  return { id };
}

export async function submitQuizAttempt({ userId, subject, answers, timeSpentSeconds }) {
  let resolvedSubjectDoc = null;
  if (subject) {
    const resolved = await resolveSubjectFilter(subject);
    if (!resolved.doc) throw ApiError.notFound('Subject not found', 'SUBJECT_NOT_FOUND');
    resolvedSubjectDoc = resolved.doc;
  }

  const mcqIds = answers.map((a) => a.mcqId);
  for (const mcqId of mcqIds) {
    assertValidObjectId(mcqId, 'MCQ');
  }

  const mcqDocs = await MCQs.find({ _id: { $in: mcqIds } }).lean();
  const mcqsById = new Map(mcqDocs.map((m) => [m._id.toString(), m]));

  if (mcqsById.size !== mcqIds.length) {
    throw ApiError.badRequest('One or more MCQs in this quiz do not exist', 'INVALID_MCQ');
  }

  if (resolvedSubjectDoc) {
    const targetSubId = resolvedSubjectDoc._id.toString();
    const mismatch = mcqDocs.some((m) => m.subject?.toString() !== targetSubId);
    if (mismatch) {
      throw ApiError.badRequest('All quiz MCQs must belong to the selected subject', 'SUBJECT_MISMATCH');
    }
  } else {
    const distinctSubjects = new Set(mcqDocs.map((m) => m.subject?.toString()).filter(Boolean));
    if (distinctSubjects.size === 1) {
      const onlySubjectId = Array.from(distinctSubjects)[0];
      resolvedSubjectDoc = await Subjects.findById(onlySubjectId).select('_id name slug').lean();
    }
  }

  let score = 0;
  const questionResults = [];
  const reviewItems = [];

  for (const entry of answers) {
    const mcq = mcqsById.get(entry.mcqId);
    const isCorrect = entry.selectedOptionIndex === mcq.correctOptionIndex;
    if (isCorrect) score += 1;

    questionResults.push({
      mcqId: mcq._id,
      selectedOptionIndex: entry.selectedOptionIndex,
      correctOptionIndex: mcq.correctOptionIndex,
      isCorrect,
      explanation: mcq.explanation || '',
    });

    reviewItems.push({
      mcqId: mcq._id.toString(),
      question: mcq.question,
      options: mcq.options,
      difficulty: mcq.difficulty || null,
      selectedOptionIndex: entry.selectedOptionIndex,
      correctOptionIndex: mcq.correctOptionIndex,
      isCorrect,
      explanation: mcq.explanation || '',
    });
  }

  const attempt = await QuizAttempts.create({
    user: userId,
    subject: resolvedSubjectDoc?._id || undefined,
    questions: questionResults,
    score,
    totalQuestions: questionResults.length,
    ...(timeSpentSeconds !== undefined ? { timeSpentSeconds } : {}),
    completedAt: new Date(),
  });

  return {
    attempt: {
      ...formatAttemptSummary({
        ...attempt.toObject(),
        subject: resolvedSubjectDoc || null,
      }),
      questions: reviewItems,
    },
  };
}

export async function listQuizAttempts(userId, query = {}) {
  const { page, limit, skip, sort } = parsePagination(query, {
    defaultLimit: 20,
    maxLimit: 100,
    allowedSortFields: ['completedAt', 'score', 'createdAt'],
    defaultSort: '-completedAt',
  });

  const filter = { user: new mongoose.Types.ObjectId(userId) };
  if (typeof query.subject === 'string' && query.subject.trim()) {
    const { doc } = await resolveSubjectFilter(query.subject.trim());
    if (!doc) {
      return {
        items: [],
        summary: { totalAttempts: 0, averagePercentage: 0, bestPercentage: 0 },
        pagination: buildPaginationMeta({ page, limit, total: 0 }),
      };
    }
    filter.subject = doc._id;
  }

  const [attempts, total, allForSummary] = await Promise.all([
    QuizAttempts.find(filter)
      .populate('subject', 'name slug')
      .select('-questions')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    QuizAttempts.countDocuments(filter),
    QuizAttempts.find(filter).select('score totalQuestions').lean(),
  ]);

  let avgPct = 0;
  let bestPct = 0;
  if (allForSummary.length > 0) {
    let pctSum = 0;
    for (const a of allForSummary) {
      const pct = a.totalQuestions > 0 ? Math.round((a.score / a.totalQuestions) * 100) : 0;
      pctSum += pct;
      if (pct > bestPct) bestPct = pct;
    }
    avgPct = Math.round(pctSum / allForSummary.length);
  }

  return {
    items: attempts.map(formatAttemptSummary),
    summary: {
      totalAttempts: total,
      averagePercentage: avgPct,
      bestPercentage: bestPct,
    },
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

export async function getQuizAttemptById(userId, userRole, attemptId) {
  assertValidObjectId(attemptId, 'quiz attempt');
  const attempt = await QuizAttempts.findById(attemptId)
    .populate('subject', 'name slug')
    .populate('questions.mcqId', 'question options difficulty')
    .lean();

  if (!attempt) throw ApiError.notFound('Quiz attempt not found', 'QUIZ_ATTEMPT_NOT_FOUND');
  if (attempt.user.toString() !== userId.toString() && userRole !== 'admin') {
    throw ApiError.forbidden('You do not have permission to view this quiz attempt');
  }

  return {
    ...formatAttemptSummary(attempt),
    questions: (attempt.questions || []).map((q) => {
      const mcqDoc = q.mcqId && typeof q.mcqId === 'object' ? q.mcqId : null;
      return {
        mcqId: mcqDoc?._id?.toString() || q.mcqId?.toString() || null,
        question: mcqDoc?.question || 'Question unavailable',
        options: mcqDoc?.options || [],
        difficulty: mcqDoc?.difficulty || null,
        selectedOptionIndex: q.selectedOptionIndex,
        correctOptionIndex: q.correctOptionIndex,
        isCorrect: q.isCorrect,
        explanation: q.explanation || '',
      };
    }),
  };
}
