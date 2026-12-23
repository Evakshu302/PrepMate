import mongoose from 'mongoose';
import { Companies, InterviewExperiences } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { assertValidObjectId } from '../utils/identifiers.js';
import { buildPaginationMeta, escapeRegex, parsePagination } from '../utils/pagination.js';

const EXPERIENCE_STATUSES = new Set(['pending', 'approved', 'rejected']);

export function formatExperience(exp) {
  return {
    id: exp._id.toString(),
    company: exp.company
      ? typeof exp.company === 'object' && exp.company.name
        ? { id: exp.company._id.toString(), name: exp.company.name, slug: exp.company.slug }
        : exp.company.toString()
      : null,
    title: exp.title,
    role: exp.role || null,
    experience: exp.experience,
    author: exp.author
      ? typeof exp.author === 'object' && exp.author.name
        ? { id: exp.author._id.toString(), name: exp.author.name, email: exp.author.email || undefined }
        : exp.author.toString()
      : null,
    status: exp.status,
    moderationNote: exp.moderationNote || '',
    moderatedBy: exp.moderatedBy ? exp.moderatedBy.toString() : null,
    moderatedAt: exp.moderatedAt || null,
    helpfulCount: exp.helpfulCount ?? 0,
    createdAt: exp.createdAt,
    updatedAt: exp.updatedAt,
  };
}

export async function listExperiences(query = {}, user = null) {
  const { page, limit, skip, sort, search } = parsePagination(query, {
    defaultLimit: 20,
    maxLimit: 100,
    allowedSortFields: ['createdAt', 'helpfulCount', 'status'],
    defaultSort: '-createdAt',
  });

  const filter = {};
  const isAdmin = user?.role === 'admin';
  const mineOnly = query.mine === 'true' && Boolean(user?._id);

  if (mineOnly) {
    filter.author = user._id;
    if (typeof query.status === 'string' && EXPERIENCE_STATUSES.has(query.status.trim().toLowerCase())) {
      filter.status = query.status.trim().toLowerCase();
    }
  } else if (isAdmin && query.status === 'all') {
    // Show all statuses for admin
  } else if (isAdmin && typeof query.status === 'string' && EXPERIENCE_STATUSES.has(query.status.trim().toLowerCase())) {
    filter.status = query.status.trim().toLowerCase();
  } else {
    filter.status = 'approved';
  }

  if (typeof query.company === 'string' && query.company.trim()) {
    const compParam = query.company.trim();
    if (mongoose.isValidObjectId(compParam)) {
      filter.company = compParam;
    } else {
      const compDoc = await Companies.findOne({ slug: compParam.toLowerCase() }).select('_id').lean();
      if (!compDoc) {
        return { items: [], pagination: buildPaginationMeta({ page, limit, total: 0 }) };
      }
      filter.company = compDoc._id;
    }
  }

  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: pattern }, { role: pattern }, { experience: pattern }];
  }

  const [docs, total] = await Promise.all([
    InterviewExperiences.find(filter)
      .populate('company', 'name slug')
      .populate('author', isAdmin ? 'name email' : 'name')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    InterviewExperiences.countDocuments(filter),
  ]);

  return {
    items: docs.map(formatExperience),
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

export async function createExperience(userId, payload) {
  assertValidObjectId(payload.company, 'company');
  const companyExists = await Companies.findOne({ _id: payload.company, isActive: true }).select('_id').lean();
  if (!companyExists) {
    throw ApiError.notFound('Active company not found', 'COMPANY_NOT_FOUND');
  }

  const created = await InterviewExperiences.create({
    company: payload.company,
    title: payload.title,
    role: payload.role,
    experience: payload.experience,
    author: userId,
    status: 'pending',
  });

  const populated = await InterviewExperiences.findById(created._id)
    .populate('company', 'name slug')
    .populate('author', 'name')
    .lean();

  return formatExperience(populated);
}

export async function deleteExperience(user, id) {
  assertValidObjectId(id, 'experience');
  const exp = await InterviewExperiences.findById(id);
  if (!exp) throw ApiError.notFound('Interview experience not found', 'EXPERIENCE_NOT_FOUND');

  const isOwner = Boolean(exp.author && exp.author.toString() === user._id.toString());
  if (user.role !== 'admin' && !isOwner) {
    throw ApiError.forbidden('You do not have permission to delete this experience', 'FORBIDDEN');
  }

  await InterviewExperiences.deleteOne({ _id: exp._id });
  return { id: exp._id.toString() };
}
