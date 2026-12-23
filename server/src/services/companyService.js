import { Companies, InterviewExperiences, Questions } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { assertValidObjectId, isValidSlug, toSlug } from '../utils/identifiers.js';
import { buildPaginationMeta, escapeRegex, parsePagination } from '../utils/pagination.js';

function formatCompany(company, { questionCount = 0, experienceCount = 0 } = {}) {
  return {
    id: company._id.toString(),
    name: company.name,
    slug: company.slug,
    description: company.description || '',
    logo: company.logo || '',
    website: company.website || '',
    isActive: company.isActive !== false,
    questionCount,
    experienceCount,
    createdAt: company.createdAt,
    updatedAt: company.updatedAt,
  };
}

export async function listCompanies(query = {}, user = null) {
  const { page, limit, skip, sort, search } = parsePagination(query, {
    defaultLimit: 50,
    maxLimit: 100,
    allowedSortFields: ['name', 'createdAt'],
    defaultSort: 'name',
  });

  const filter = {};
  const includeInactive = query.includeInactive === 'true' && user?.role === 'admin';
  if (!includeInactive) {
    filter.isActive = true;
  }

  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: pattern }, { description: pattern }];
  }

  const [companies, total, expCounts, questionTags] = await Promise.all([
    Companies.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Companies.countDocuments(filter),
    InterviewExperiences.aggregate([
      { $match: { status: 'approved' } },
      { $group: { _id: '$company', count: { $sum: 1 } } },
    ]),
    Questions.aggregate([
      { $match: { isActive: true } },
      { $unwind: '$companies' },
      { $group: { _id: { $toLower: '$companies' }, count: { $sum: 1 } } },
    ]),
  ]);

  const expCountByCompany = new Map(
    expCounts.filter((row) => row._id).map((row) => [row._id.toString(), row.count]),
  );
  const questionCountByName = new Map(
    questionTags.filter((row) => row._id).map((row) => [row._id, row.count]),
  );

  return {
    items: companies.map((company) => {
      const id = company._id.toString();
      const byName = questionCountByName.get((company.name || '').toLowerCase()) || 0;
      return formatCompany(company, {
        questionCount: byName,
        experienceCount: expCountByCompany.get(id) || 0,
      });
    }),
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

export async function getCompanyBySlug(rawSlug, user = null) {
  const slug = typeof rawSlug === 'string' ? rawSlug.trim().toLowerCase() : '';
  const filter = { slug };
  if (user?.role !== 'admin') {
    filter.isActive = true;
  }

  const company = await Companies.findOne(filter).lean();
  if (!company) throw ApiError.notFound('Company not found', 'COMPANY_NOT_FOUND');

  const nameRegex = new RegExp(`^${escapeRegex(company.name)}$`, 'i');
  const [questions, experiences] = await Promise.all([
    Questions.find({ isActive: true, companies: nameRegex })
      .populate('topic', 'name slug')
      .select('_id title slug difficulty topic tags')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean(),
    InterviewExperiences.find({ company: company._id, status: 'approved' })
      .populate('author', 'name')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean(),
  ]);

  return {
    company: formatCompany(company, {
      questionCount: questions.length,
      experienceCount: experiences.length,
    }),
    questions: questions.map((q) => ({
      id: q._id.toString(),
      title: q.title,
      slug: q.slug,
      difficulty: q.difficulty,
      topic: q.topic ? { id: q.topic._id.toString(), name: q.topic.name, slug: q.topic.slug } : null,
      tags: q.tags || [],
    })),
    experiences: experiences.map((exp) => ({
      id: exp._id.toString(),
      title: exp.title,
      role: exp.role || null,
      experience: exp.experience,
      authorName: exp.author?.name || 'Anonymous',
      helpfulCount: exp.helpfulCount ?? 0,
      createdAt: exp.createdAt,
    })),
  };
}

export async function createCompany(payload) {
  const slug = payload.slug ? payload.slug.trim().toLowerCase() : toSlug(payload.name);
  if (!isValidSlug(slug)) {
    throw ApiError.badRequest('Slug may only contain lowercase letters, numbers, and hyphens', 'VALIDATION_ERROR');
  }

  const existing = await Companies.findOne({ $or: [{ slug }, { name: payload.name }] }).lean();
  if (existing) {
    throw ApiError.conflict('A company with this name or slug already exists', 'COMPANY_EXISTS');
  }

  const created = await Companies.create({
    name: payload.name,
    slug,
    description: payload.description || undefined,
    logo: payload.logo || undefined,
    website: payload.website || undefined,
    isActive: payload.isActive !== false,
  });

  return formatCompany(created);
}

export async function updateCompany(id, updates) {
  assertValidObjectId(id, 'company');
  const company = await Companies.findById(id);
  if (!company) throw ApiError.notFound('Company not found', 'COMPANY_NOT_FOUND');

  if (updates.slug !== undefined) {
    const nextSlug = updates.slug.trim().toLowerCase();
    if (!isValidSlug(nextSlug)) {
      throw ApiError.badRequest('Slug may only contain lowercase letters, numbers, and hyphens', 'VALIDATION_ERROR');
    }
    const conflict = await Companies.findOne({ slug: nextSlug, _id: { $ne: id } }).lean();
    if (conflict) throw ApiError.conflict('A company with this slug already exists', 'SLUG_TAKEN');
    company.slug = nextSlug;
  }

  if (updates.name !== undefined && updates.name !== company.name) {
    const nameConflict = await Companies.findOne({ name: updates.name, _id: { $ne: id } }).lean();
    if (nameConflict) throw ApiError.conflict('A company with this name already exists', 'NAME_TAKEN');
    company.name = updates.name;
  }

  if (updates.description !== undefined) company.description = updates.description;
  if (updates.logo !== undefined) company.logo = updates.logo || undefined;
  if (updates.website !== undefined) company.website = updates.website || undefined;
  if (updates.isActive !== undefined) company.isActive = updates.isActive;

  await company.save();

  const [questionCount, experienceCount] = await Promise.all([
    Questions.countDocuments({
      isActive: true,
      companies: new RegExp(`^${escapeRegex(company.name)}$`, 'i'),
    }),
    InterviewExperiences.countDocuments({ company: company._id, status: 'approved' }),
  ]);

  return formatCompany(company, { questionCount, experienceCount });
}

export async function deleteCompany(id) {
  assertValidObjectId(id, 'company');
  const company = await Companies.findById(id).lean();
  if (!company) throw ApiError.notFound('Company not found', 'COMPANY_NOT_FOUND');

  const hasExperiences = await InterviewExperiences.exists({ company: id });
  if (hasExperiences) {
    throw ApiError.conflict(
      'Cannot delete company while interview experiences reference it. Deactivate it instead.',
      'COMPANY_IN_USE',
    );
  }

  await Companies.deleteOne({ _id: id });
  return { id };
}
