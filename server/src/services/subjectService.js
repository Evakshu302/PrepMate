import { MCQs, Subjects } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta, escapeRegex, parsePagination } from '../utils/pagination.js';
import { assertValidObjectId, isValidSlug, toSlug } from '../utils/identifiers.js';

function formatSubject(subject, mcqCount = 0) {
  return {
    id: subject._id.toString(),
    name: subject.name,
    slug: subject.slug,
    description: subject.description || '',
    order: subject.order ?? 0,
    mcqCount,
    createdAt: subject.createdAt,
    updatedAt: subject.updatedAt,
  };
}

export async function listSubjects(query = {}) {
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

  const [subjects, total, mcqRows] = await Promise.all([
    Subjects.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Subjects.countDocuments(filter),
    MCQs.aggregate([{ $group: { _id: '$subject', count: { $sum: 1 } } }]),
  ]);

  const countsBySubject = new Map(mcqRows.filter((r) => r._id).map((r) => [r._id.toString(), r.count]));

  return {
    items: subjects.map((s) => formatSubject(s, countsBySubject.get(s._id.toString()) || 0)),
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

export async function getSubjectBySlug(rawSlug) {
  const slug = typeof rawSlug === 'string' ? rawSlug.trim().toLowerCase() : '';
  const subject = await Subjects.findOne({ slug }).lean();
  if (!subject) throw ApiError.notFound('Subject not found', 'SUBJECT_NOT_FOUND');

  const mcqCount = await MCQs.countDocuments({ subject: subject._id });
  return formatSubject(subject, mcqCount);
}

export async function createSubject(payload) {
  const slug = payload.slug ? payload.slug.trim().toLowerCase() : toSlug(payload.name);
  if (!isValidSlug(slug)) {
    throw ApiError.badRequest('Slug may only contain lowercase letters, numbers, and hyphens', 'VALIDATION_ERROR');
  }

  const existing = await Subjects.findOne({ slug }).lean();
  if (existing) throw ApiError.conflict('A subject with this slug already exists', 'SLUG_TAKEN');

  const created = await Subjects.create({
    name: payload.name,
    slug,
    description: payload.description,
    order: payload.order ?? 0,
  });

  return formatSubject(created, 0);
}

export async function updateSubject(id, updates) {
  assertValidObjectId(id, 'subject');
  const subject = await Subjects.findById(id);
  if (!subject) throw ApiError.notFound('Subject not found', 'SUBJECT_NOT_FOUND');

  if (updates.slug !== undefined) {
    const nextSlug = updates.slug.trim().toLowerCase();
    if (!isValidSlug(nextSlug)) {
      throw ApiError.badRequest('Slug may only contain lowercase letters, numbers, and hyphens', 'VALIDATION_ERROR');
    }
    const conflict = await Subjects.findOne({ slug: nextSlug, _id: { $ne: id } }).lean();
    if (conflict) throw ApiError.conflict('A subject with this slug already exists', 'SLUG_TAKEN');
    subject.slug = nextSlug;
  }

  if (updates.name !== undefined) subject.name = updates.name;
  if (updates.description !== undefined) subject.description = updates.description;
  if (updates.order !== undefined) subject.order = updates.order;

  await subject.save();
  const mcqCount = await MCQs.countDocuments({ subject: subject._id });
  return formatSubject(subject, mcqCount);
}

export async function deleteSubject(id) {
  assertValidObjectId(id, 'subject');
  const subject = await Subjects.findById(id).lean();
  if (!subject) throw ApiError.notFound('Subject not found', 'SUBJECT_NOT_FOUND');

  const hasMcqs = await MCQs.exists({ subject: id });
  if (hasMcqs) {
    throw ApiError.conflict('Cannot delete subject while MCQs reference it', 'SUBJECT_IN_USE');
  }

  await Subjects.deleteOne({ _id: id });
  return { id };
}
