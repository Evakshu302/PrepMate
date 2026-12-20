import { Questions, Topics } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta, escapeRegex, parsePagination } from '../utils/pagination.js';
import { assertValidObjectId, isValidSlug, toSlug } from '../utils/identifiers.js';

function formatTopic(topic, questionCount = 0) {
  return {
    id: topic._id.toString(),
    name: topic.name,
    slug: topic.slug,
    description: topic.description || '',
    parentTopic: topic.parentTopic
      ? typeof topic.parentTopic === 'object' && topic.parentTopic.name
        ? {
            id: topic.parentTopic._id.toString(),
            name: topic.parentTopic.name,
            slug: topic.parentTopic.slug,
          }
        : topic.parentTopic.toString()
      : null,
    order: topic.order ?? 0,
    questionCount,
    createdAt: topic.createdAt,
    updatedAt: topic.updatedAt,
  };
}

export async function listTopics(query = {}) {
  const { page, limit, skip, sort, search } = parsePagination(query, {
    defaultLimit: 50,
    maxLimit: 100,
    allowedSortFields: ['order', 'name', 'createdAt'],
    defaultSort: 'order name',
  });

  const filter = {};
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: pattern }, { description: pattern }];
  }
  if (query.parentTopic === 'null') {
    filter.parentTopic = null;
  } else if (typeof query.parentTopic === 'string' && query.parentTopic.trim()) {
    assertValidObjectId(query.parentTopic.trim(), 'parent topic');
    filter.parentTopic = query.parentTopic.trim();
  }

  const [topics, total, countRows] = await Promise.all([
    Topics.find(filter).populate('parentTopic', 'name slug').sort(sort).skip(skip).limit(limit).lean(),
    Topics.countDocuments(filter),
    Questions.aggregate([{ $match: { isActive: true } }, { $group: { _id: '$topic', count: { $sum: 1 } } }]),
  ]);

  const countsByTopic = new Map(
    countRows.filter((r) => r._id).map((r) => [r._id.toString(), r.count]),
  );

  return {
    items: topics.map((t) => formatTopic(t, countsByTopic.get(t._id.toString()) || 0)),
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

export async function getTopicBySlug(rawSlug) {
  const slug = typeof rawSlug === 'string' ? rawSlug.trim().toLowerCase() : '';
  const topic = await Topics.findOne({ slug }).populate('parentTopic', 'name slug').lean();
  if (!topic) throw ApiError.notFound('Topic not found', 'TOPIC_NOT_FOUND');

  const [questionCount, subtopics] = await Promise.all([
    Questions.countDocuments({ topic: topic._id, isActive: true }),
    Topics.find({ parentTopic: topic._id }).sort({ order: 1, name: 1 }).select('_id name slug order').lean(),
  ]);

  return {
    ...formatTopic(topic, questionCount),
    subtopics: subtopics.map((sub) => ({
      id: sub._id.toString(),
      name: sub.name,
      slug: sub.slug,
      order: sub.order ?? 0,
    })),
  };
}

export async function createTopic(payload) {
  const slug = payload.slug ? payload.slug.trim().toLowerCase() : toSlug(payload.name);
  if (!isValidSlug(slug)) {
    throw ApiError.badRequest('Slug may only contain lowercase letters, numbers, and hyphens', 'VALIDATION_ERROR');
  }

  const existing = await Topics.findOne({ slug }).lean();
  if (existing) throw ApiError.conflict('A topic with this slug already exists', 'SLUG_TAKEN');

  let parentTopicId = null;
  if (payload.parentTopic) {
    assertValidObjectId(payload.parentTopic, 'parent topic');
    const parentExists = await Topics.exists({ _id: payload.parentTopic });
    if (!parentExists) throw ApiError.badRequest('Parent topic does not exist', 'INVALID_PARENT_TOPIC');
    parentTopicId = payload.parentTopic;
  }

  const created = await Topics.create({
    name: payload.name,
    slug,
    description: payload.description,
    parentTopic: parentTopicId,
    order: payload.order ?? 0,
  });

  const populated = await Topics.findById(created._id).populate('parentTopic', 'name slug').lean();
  return formatTopic(populated, 0);
}

export async function updateTopic(id, updates) {
  assertValidObjectId(id, 'topic');

  const topic = await Topics.findById(id);
  if (!topic) throw ApiError.notFound('Topic not found', 'TOPIC_NOT_FOUND');

  if (updates.slug !== undefined) {
    const nextSlug = updates.slug.trim().toLowerCase();
    if (!isValidSlug(nextSlug)) {
      throw ApiError.badRequest('Slug may only contain lowercase letters, numbers, and hyphens', 'VALIDATION_ERROR');
    }
    const conflict = await Topics.findOne({ slug: nextSlug, _id: { $ne: id } }).lean();
    if (conflict) throw ApiError.conflict('A topic with this slug already exists', 'SLUG_TAKEN');
    topic.slug = nextSlug;
  }

  if (updates.parentTopic !== undefined) {
    if (updates.parentTopic === null) {
      topic.parentTopic = null;
    } else {
      assertValidObjectId(updates.parentTopic, 'parent topic');
      if (updates.parentTopic === id) {
        throw ApiError.badRequest('A topic cannot be its own parent', 'INVALID_PARENT_TOPIC');
      }
      const parentExists = await Topics.exists({ _id: updates.parentTopic });
      if (!parentExists) throw ApiError.badRequest('Parent topic does not exist', 'INVALID_PARENT_TOPIC');
      topic.parentTopic = updates.parentTopic;
    }
  }

  if (updates.name !== undefined) topic.name = updates.name;
  if (updates.description !== undefined) topic.description = updates.description;
  if (updates.order !== undefined) topic.order = updates.order;

  await topic.save();
  const [populated, questionCount] = await Promise.all([
    Topics.findById(topic._id).populate('parentTopic', 'name slug').lean(),
    Questions.countDocuments({ topic: topic._id, isActive: true }),
  ]);
  return formatTopic(populated, questionCount);
}

export async function deleteTopic(id) {
  assertValidObjectId(id, 'topic');

  const topic = await Topics.findById(id).lean();
  if (!topic) throw ApiError.notFound('Topic not found', 'TOPIC_NOT_FOUND');

  const [linkedQuestions, childTopics] = await Promise.all([
    Questions.exists({ topic: id }),
    Topics.exists({ parentTopic: id }),
  ]);

  if (linkedQuestions) {
    throw ApiError.conflict('Cannot delete topic while questions reference it', 'TOPIC_IN_USE');
  }
  if (childTopics) {
    throw ApiError.conflict('Cannot delete topic while child topics reference it', 'TOPIC_HAS_CHILDREN');
  }

  await Topics.deleteOne({ _id: id });
  return { id };
}
