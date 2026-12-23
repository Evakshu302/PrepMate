import mongoose from 'mongoose';
import { Bookmarks, Questions, Topics, UserProgress } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta, escapeRegex, parsePagination } from '../utils/pagination.js';
import { assertValidObjectId, isValidSlug, toSlug } from '../utils/identifiers.js';

const DIFFICULTIES = new Set(['easy', 'medium', 'hard']);

function formatQuestionSummary(question, userStatus = null, isBookmarked = false) {
  return {
    id: question._id.toString(),
    title: question.title,
    slug: question.slug,
    topic: question.topic
      ? typeof question.topic === 'object' && question.topic.name
        ? {
            id: question.topic._id.toString(),
            name: question.topic.name,
            slug: question.topic.slug,
          }
        : question.topic.toString()
      : null,
    difficulty: question.difficulty,
    companies: question.companies || [],
    tags: question.tags || [],
    isActive: question.isActive !== false,
    acceptedRate: question.acceptedRate ?? null,
    userStatus,
    isBookmarked,
    createdAt: question.createdAt,
    updatedAt: question.updatedAt,
  };
}

function formatQuestionDetail(question, progressRecord = null, isBookmarked = false, { includeTestCases = false } = {}) {
  const detail = {
    ...formatQuestionSummary(question, progressRecord?.status ?? null, isBookmarked),
    description: question.description,
    constraints: question.constraints || '',
    examples: (question.examples || []).map((ex) => ({
      input: ex.input,
      output: ex.output,
      ...(ex.explanation ? { explanation: ex.explanation } : {}),
    })),
    hints: question.hints || [],
    editorial: question.editorial || '',
    userProgress: progressRecord
      ? {
          status: progressRecord.status,
          attempts: progressRecord.attempts ?? 0,
          solvedAt: progressRecord.solvedAt ?? null,
        }
      : null,
  };

  if (includeTestCases) {
    detail.testCases = (question.testCases || []).map((tc) => ({
      input: tc.input,
      expectedOutput: tc.expectedOutput,
      isHidden: tc.isHidden !== false,
    }));
  }

  return detail;
}

export async function listQuestions(query = {}, user = null) {
  const { page, limit, skip, sort, search } = parsePagination(query, {
    defaultLimit: 20,
    maxLimit: 100,
    allowedSortFields: ['createdAt', 'difficulty', 'title', 'acceptedRate'],
    defaultSort: '-createdAt',
  });

  const filter = {};
  const includeInactive = query.includeInactive === 'true' && user?.role === 'admin';
  if (!includeInactive) {
    filter.isActive = true;
  }

  if (typeof query.difficulty === 'string' && query.difficulty.trim()) {
    const diff = query.difficulty.trim().toLowerCase();
    if (!DIFFICULTIES.has(diff)) {
      throw ApiError.badRequest('Difficulty must be easy, medium, or hard', 'VALIDATION_ERROR');
    }
    filter.difficulty = diff;
  }

  if (typeof query.topic === 'string' && query.topic.trim()) {
    const topicParam = query.topic.trim();
    if (mongoose.isValidObjectId(topicParam)) {
      filter.topic = topicParam;
    } else {
      const topicDoc = await Topics.findOne({ slug: topicParam.toLowerCase() }).select('_id').lean();
      if (!topicDoc) {
        return {
          items: [],
          pagination: buildPaginationMeta({ page, limit, total: 0 }),
        };
      }
      filter.topic = topicDoc._id;
    }
  }

  if (typeof query.company === 'string' && query.company.trim()) {
    filter.companies = new RegExp(`^${escapeRegex(query.company.trim())}$`, 'i');
  }

  if (typeof query.tag === 'string' && query.tag.trim()) {
    filter.tags = new RegExp(`^${escapeRegex(query.tag.trim())}$`, 'i');
  }

  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: pattern }, { tags: pattern }, { companies: pattern }];
  }

  const [questions, total] = await Promise.all([
    Questions.find(filter)
      .populate('topic', 'name slug')
      .select('-testCases -description -editorial -hints -constraints -examples')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Questions.countDocuments(filter),
  ]);

  const statusByQuestion = new Map();
  const bookmarkedIds = new Set();
  if (user?._id && questions.length > 0) {
    const qIds = questions.map((q) => q._id);
    const [progressDocs, bookmarkDocs] = await Promise.all([
      UserProgress.find({ user: user._id, question: { $in: qIds } }).select('question status').lean(),
      Bookmarks.find({ user: user._id, itemType: 'question', itemId: { $in: qIds } }).select('itemId').lean(),
    ]);
    for (const doc of progressDocs) {
      statusByQuestion.set(doc.question.toString(), doc.status);
    }
    for (const bm of bookmarkDocs) {
      bookmarkedIds.add(bm.itemId.toString());
    }
  }

  return {
    items: questions.map((q) =>
      formatQuestionSummary(q, statusByQuestion.get(q._id.toString()) || null, bookmarkedIds.has(q._id.toString())),
    ),
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

export async function getQuestionBySlug(rawSlug, user = null, includeTestCasesQuery = false) {
  const slug = typeof rawSlug === 'string' ? rawSlug.trim().toLowerCase() : '';
  const isAdmin = user?.role === 'admin';
  const filter = { slug };
  if (!isAdmin) {
    filter.isActive = true;
  }

  const includeTestCases = isAdmin && includeTestCasesQuery === true;
  // Never include testCases in any public or non-admin question read.
  const query = Questions.findOne(filter).populate('topic', 'name slug');
  if (includeTestCases) {
    query.select('+testCases');
  } else {
    query.select('-testCases');
  }
  const question = await query.lean();
  if (!question) throw ApiError.notFound('Question not found', 'QUESTION_NOT_FOUND');

  let progressRecord = null;
  let isBookmarked = false;
  if (user?._id) {
    const [prog, bm] = await Promise.all([
      UserProgress.findOne({ user: user._id, question: question._id }).select('status attempts solvedAt').lean(),
      Bookmarks.exists({ user: user._id, itemType: 'question', itemId: question._id }),
    ]);
    progressRecord = prog;
    isBookmarked = Boolean(bm);
  }

  return formatQuestionDetail(question, progressRecord, isBookmarked, { includeTestCases });
}

export async function createQuestion(payload, adminUserId) {
  assertValidObjectId(payload.topic, 'topic');
  const topicExists = await Topics.exists({ _id: payload.topic });
  if (!topicExists) throw ApiError.badRequest('Referenced topic does not exist', 'INVALID_TOPIC');

  const slug = payload.slug ? payload.slug.trim().toLowerCase() : toSlug(payload.title);
  if (!isValidSlug(slug)) {
    throw ApiError.badRequest('Slug may only contain lowercase letters, numbers, and hyphens', 'VALIDATION_ERROR');
  }

  const existing = await Questions.findOne({ slug }).lean();
  if (existing) throw ApiError.conflict('A question with this slug already exists', 'SLUG_TAKEN');

  const created = await Questions.create({
    ...payload,
    slug,
    createdBy: adminUserId,
  });

  const safeQuestion = await Questions.findById(created._id).populate('topic', 'name slug').select('-testCases').lean();
  return formatQuestionDetail(safeQuestion);
}

export async function updateQuestion(id, updates) {
  assertValidObjectId(id, 'question');

  const question = await Questions.findById(id);
  if (!question) throw ApiError.notFound('Question not found', 'QUESTION_NOT_FOUND');

  if (updates.topic !== undefined) {
    assertValidObjectId(updates.topic, 'topic');
    const topicExists = await Topics.exists({ _id: updates.topic });
    if (!topicExists) throw ApiError.badRequest('Referenced topic does not exist', 'INVALID_TOPIC');
    question.topic = updates.topic;
  }

  if (updates.slug !== undefined) {
    const nextSlug = updates.slug.trim().toLowerCase();
    if (!isValidSlug(nextSlug)) {
      throw ApiError.badRequest('Slug may only contain lowercase letters, numbers, and hyphens', 'VALIDATION_ERROR');
    }
    const conflict = await Questions.findOne({ slug: nextSlug, _id: { $ne: id } }).lean();
    if (conflict) throw ApiError.conflict('A question with this slug already exists', 'SLUG_TAKEN');
    question.slug = nextSlug;
  }

  const assignable = [
    'title',
    'description',
    'difficulty',
    'companies',
    'tags',
    'constraints',
    'examples',
    'hints',
    'editorial',
    'testCases',
    'isActive',
  ];
  for (const field of assignable) {
    if (updates[field] !== undefined) question[field] = updates[field];
  }

  await question.save();
  const safeQuestion = await Questions.findById(question._id).populate('topic', 'name slug').select('-testCases').lean();
  return formatQuestionDetail(safeQuestion);
}

export async function deleteQuestion(id) {
  assertValidObjectId(id, 'question');
  const deleted = await Questions.findByIdAndDelete(id).select('_id').lean();
  if (!deleted) throw ApiError.notFound('Question not found', 'QUESTION_NOT_FOUND');
  return { id };
}
