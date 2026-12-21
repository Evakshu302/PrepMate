import mongoose from 'mongoose';
import { Activities, Bookmarks, Questions, UserProgress } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { assertValidObjectId } from '../utils/identifiers.js';
import { buildPaginationMeta, escapeRegex, parsePagination } from '../utils/pagination.js';

const DIFFICULTIES = new Set(['easy', 'medium', 'hard']);

function formatQuestionForBookmark(question, userStatus = null) {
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
    userStatus,
    isBookmarked: true,
  };
}

export async function listUserBookmarks(userId, query = {}) {
  const { page, limit, skip, search } = parsePagination(query, {
    defaultLimit: 20,
    maxLimit: 100,
    allowedSortFields: ['createdAt'],
    defaultSort: '-createdAt',
  });

  if (typeof query.difficulty === 'string' && query.difficulty.trim()) {
    const diff = query.difficulty.trim().toLowerCase();
    if (!DIFFICULTIES.has(diff)) {
      throw ApiError.badRequest('Difficulty must be easy, medium, or hard', 'VALIDATION_ERROR');
    }
  }

  const bookmarkDocs = await Bookmarks.find({
    user: new mongoose.Types.ObjectId(userId),
    itemType: 'question',
  })
    .sort({ createdAt: -1 })
    .lean();

  if (bookmarkDocs.length === 0) {
    return {
      items: [],
      pagination: buildPaginationMeta({ page, limit, total: 0 }),
    };
  }

  const questionIds = bookmarkDocs.map((b) => b.itemId);
  const qFilter = { _id: { $in: questionIds }, isActive: true };

  if (typeof query.difficulty === 'string' && query.difficulty.trim()) {
    qFilter.difficulty = query.difficulty.trim().toLowerCase();
  }
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    qFilter.$or = [{ title: pattern }, { tags: pattern }, { companies: pattern }];
  }

  const [questions, progressDocs] = await Promise.all([
    Questions.find(qFilter)
      .populate('topic', 'name slug')
      .select('-testCases -description -editorial -hints -constraints -examples')
      .lean(),
    UserProgress.find({ user: userId, question: { $in: questionIds } })
      .select('question status')
      .lean(),
  ]);

  const questionsById = new Map(questions.map((q) => [q._id.toString(), q]));
  const statusByQuestion = new Map(progressDocs.map((p) => [p.question.toString(), p.status]));

  const matchedItems = [];
  for (const bm of bookmarkDocs) {
    const q = questionsById.get(bm.itemId.toString());
    if (!q) continue;
    matchedItems.push({
      id: bm._id.toString(),
      itemType: bm.itemType,
      itemId: bm.itemId.toString(),
      createdAt: bm.createdAt,
      question: formatQuestionForBookmark(q, statusByQuestion.get(q._id.toString()) || null),
    });
  }

  const total = matchedItems.length;
  const pagedItems = matchedItems.slice(skip, skip + limit);

  return {
    items: pagedItems,
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

export async function addQuestionBookmark(userId, questionId) {
  assertValidObjectId(questionId, 'question');

  const question = await Questions.findOne({ _id: questionId, isActive: true })
    .populate('topic', 'name slug')
    .select('-testCases -description -editorial -hints -constraints -examples')
    .lean();
  if (!question) throw ApiError.notFound('Question not found', 'QUESTION_NOT_FOUND');

  const existing = await Bookmarks.findOne({
    user: userId,
    itemType: 'question',
    itemId: question._id,
  }).lean();
  if (existing) {
    throw ApiError.conflict('Question is already bookmarked', 'BOOKMARK_ALREADY_EXISTS');
  }

  let created;
  try {
    created = await Bookmarks.create({
      user: userId,
      itemType: 'question',
      itemId: question._id,
    });
  } catch (err) {
    if (err.code === 11000) {
      throw ApiError.conflict('Question is already bookmarked', 'BOOKMARK_ALREADY_EXISTS');
    }
    throw err;
  }

  await Activities.create({
    user: userId,
    type: 'bookmarked',
    referenceId: question._id,
    metadata: {
      title: question.title,
      slug: question.slug,
    },
  });

  const progress = await UserProgress.findOne({ user: userId, question: question._id })
    .select('status')
    .lean();

  return {
    id: created._id.toString(),
    itemType: created.itemType,
    itemId: created.itemId.toString(),
    createdAt: created.createdAt,
    question: formatQuestionForBookmark(question, progress?.status || null),
  };
}

export async function removeBookmarkById(userId, userRole, bookmarkId) {
  assertValidObjectId(bookmarkId, 'bookmark');

  const existing = await Bookmarks.findById(bookmarkId).lean();
  if (!existing) throw ApiError.notFound('Bookmark not found', 'BOOKMARK_NOT_FOUND');

  if (existing.user.toString() !== userId.toString() && userRole !== 'admin') {
    throw ApiError.forbidden('You do not have permission to remove this bookmark');
  }

  await Bookmarks.deleteOne({ _id: existing._id });
  return { id: existing._id.toString(), itemId: existing.itemId.toString() };
}

export async function removeQuestionBookmark(userId, questionId) {
  assertValidObjectId(questionId, 'question');

  const deleted = await Bookmarks.findOneAndDelete({
    user: userId,
    itemType: 'question',
    itemId: questionId,
  }).lean();

  if (!deleted) throw ApiError.notFound('Bookmark not found', 'BOOKMARK_NOT_FOUND');
  return { id: deleted._id.toString(), itemId: deleted.itemId.toString() };
}
