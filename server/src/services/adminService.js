import {
  Bookmarks,
  Companies,
  InterviewExperiences,
  MCQs,
  MockInterviews,
  Notifications,
  Questions,
  QuizAttempts,
  Roadmaps,
  Subjects,
  Submissions,
  Topics,
  User,
  UserProgress,
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { assertValidObjectId } from '../utils/identifiers.js';
import { buildPaginationMeta, escapeRegex, parsePagination } from '../utils/pagination.js';
import { formatExperience, listExperiences } from './experienceService.js';

const USER_ROLES = new Set(['student', 'admin']);
const EXPERIENCE_STATUSES = new Set(['pending', 'approved', 'rejected']);

function formatAdminUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive !== false,
    isEmailVerified: Boolean(user.isEmailVerified),
    skills: user.skills || [],
    targetCompanies: user.targetCompanies || [],
    lastLoginAt: user.lastLoginAt || null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function getPlatformStats() {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [
    usersTotal,
    usersActive,
    usersInactive,
    usersAdmin,
    recentSignups7d,
    topicsCount,
    subjectsCount,
    questionsTotal,
    questionsActive,
    mcqsTotal,
    mcqsActive,
    companiesTotal,
    companiesActive,
    roadmapsTotal,
    roadmapsPublic,
    submissionsTotal,
    quizAttemptsTotal,
    mockInterviewsTotal,
    mockInterviewsCompleted,
    bookmarksTotal,
    experiencesPending,
    experiencesApproved,
    experiencesRejected,
    latestUsers,
    pendingExperiences,
  ] = await Promise.all([
    User.countDocuments({}),
    User.countDocuments({ isActive: { $ne: false } }),
    User.countDocuments({ isActive: false }),
    User.countDocuments({ role: 'admin' }),
    User.countDocuments({ createdAt: { $gte: sevenDaysAgo } }),
    Topics.countDocuments({}),
    Subjects.countDocuments({}),
    Questions.countDocuments({}),
    Questions.countDocuments({ isActive: true }),
    MCQs.countDocuments({}),
    MCQs.countDocuments({ isActive: { $ne: false } }),
    Companies.countDocuments({}),
    Companies.countDocuments({ isActive: true }),
    Roadmaps.countDocuments({}),
    Roadmaps.countDocuments({ isPublic: true }),
    Submissions.countDocuments({}),
    QuizAttempts.countDocuments({}),
    MockInterviews.countDocuments({}),
    MockInterviews.countDocuments({ status: 'completed' }),
    Bookmarks.countDocuments({}),
    InterviewExperiences.countDocuments({ status: 'pending' }),
    InterviewExperiences.countDocuments({ status: 'approved' }),
    InterviewExperiences.countDocuments({ status: 'rejected' }),
    User.find({})
      .sort({ createdAt: -1 })
      .limit(5)
      .select('name email role isActive isEmailVerified skills targetCompanies lastLoginAt createdAt updatedAt')
      .lean(),
    InterviewExperiences.find({ status: 'pending' })
      .populate('company', 'name slug')
      .populate('author', 'name email')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
  ]);

  const questionsInactive = Math.max(0, questionsTotal - questionsActive);
  const mcqsInactive = Math.max(0, mcqsTotal - mcqsActive);
  const companiesInactive = Math.max(0, companiesTotal - companiesActive);
  const experiencesTotal = experiencesPending + experiencesApproved + experiencesRejected;

  return {
    users: {
      total: usersTotal,
      active: usersActive,
      inactive: usersInactive,
      admins: usersAdmin,
      students: Math.max(0, usersTotal - usersAdmin),
      recentSignups7d,
    },
    content: {
      topics: topicsCount,
      subjects: subjectsCount,
      questionsTotal,
      questionsActive,
      questionsInactive,
      mcqsTotal,
      mcqsActive,
      mcqsInactive,
      companiesTotal,
      companiesActive,
      companiesInactive,
      roadmapsTotal,
      roadmapsPublic,
    },
    engagement: {
      submissionsTotal,
      quizAttemptsTotal,
      mockInterviewsTotal,
      mockInterviewsCompleted,
      bookmarksTotal,
    },
    moderation: {
      experiencesPending,
      experiencesApproved,
      experiencesRejected,
      experiencesTotal,
      inactiveQuestions: questionsInactive,
      inactiveMcqs: mcqsInactive,
      inactiveCompanies: companiesInactive,
    },
    recent: {
      users: latestUsers.map(formatAdminUser),
      pendingExperiences: pendingExperiences.map(formatExperience),
    },
  };
}

export async function listUsers(query = {}) {
  const { page, limit, skip, sort, search } = parsePagination(query, {
    defaultLimit: 20,
    maxLimit: 100,
    allowedSortFields: ['createdAt', 'name', 'email', 'role', 'lastLoginAt'],
    defaultSort: '-createdAt',
  });

  const filter = {};
  if (typeof query.role === 'string' && USER_ROLES.has(query.role.trim().toLowerCase())) {
    filter.role = query.role.trim().toLowerCase();
  }
  if (typeof query.status === 'string') {
    const status = query.status.trim().toLowerCase();
    if (status === 'active') filter.isActive = { $ne: false };
    else if (status === 'inactive') filter.isActive = false;
  }
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: pattern }, { email: pattern }];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .select('name email role isActive isEmailVerified skills targetCompanies lastLoginAt createdAt updatedAt')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  return {
    items: users.map(formatAdminUser),
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

export async function getUserDetail(userId) {
  assertValidObjectId(userId, 'user');
  const user = await User.findById(userId)
    .select('name email role isActive isEmailVerified skills targetCompanies lastLoginAt createdAt updatedAt')
    .lean();
  if (!user) throw ApiError.notFound('User not found', 'USER_NOT_FOUND');

  const [submissionsCount, quizAttemptsCount, bookmarksCount, mockInterviewsCount, solvedCount, experiencesCount] =
    await Promise.all([
      Submissions.countDocuments({ user: user._id }),
      QuizAttempts.countDocuments({ user: user._id }),
      Bookmarks.countDocuments({ user: user._id }),
      MockInterviews.countDocuments({ user: user._id }),
      UserProgress.countDocuments({ user: user._id, status: 'solved' }),
      InterviewExperiences.countDocuments({ author: user._id }),
    ]);

  return {
    user: formatAdminUser(user),
    metrics: {
      submissionsCount,
      quizAttemptsCount,
      bookmarksCount,
      mockInterviewsCount,
      solvedCount,
      experiencesCount,
    },
  };
}

export async function updateUserByAdmin(adminId, targetUserId, updates) {
  assertValidObjectId(targetUserId, 'user');
  const user = await User.findById(targetUserId).select('+sessions');
  if (!user) throw ApiError.notFound('User not found', 'USER_NOT_FOUND');

  const isSelf = user._id.toString() === adminId.toString();

  if (updates.isActive === false && isSelf) {
    throw ApiError.badRequest('You cannot deactivate your own admin account', 'CANNOT_DEACTIVATE_SELF');
  }
  if (updates.role === 'student' && isSelf) {
    throw ApiError.badRequest('You cannot remove your own admin role', 'CANNOT_DEMOTE_SELF');
  }

  const removingAdminPrivileges =
    user.role === 'admin' &&
    user.isActive !== false &&
    (updates.isActive === false || updates.role === 'student');

  if (removingAdminPrivileges) {
    const otherActiveAdmins = await User.countDocuments({
      _id: { $ne: user._id },
      role: 'admin',
      isActive: { $ne: false },
    });
    if (otherActiveAdmins === 0) {
      throw ApiError.badRequest('Cannot remove or deactivate the last active admin', 'LAST_ADMIN_REQUIRED');
    }
  }

  if (updates.name !== undefined) user.name = updates.name;
  if (updates.role !== undefined && USER_ROLES.has(updates.role)) user.role = updates.role;
  if (updates.skills !== undefined) user.skills = updates.skills;
  if (updates.targetCompanies !== undefined) user.targetCompanies = updates.targetCompanies;

  if (updates.isActive !== undefined) {
    user.isActive = updates.isActive;
    if (updates.isActive === false) {
      user.sessions = [];
      user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    }
  }

  await user.save();
  return formatAdminUser(user);
}

export async function listExperiencesForAdmin(query = {}) {
  return listExperiences(
    {
      ...query,
      status: query.status || 'pending',
    },
    { role: 'admin' },
  );
}

export async function moderateExperience(adminUser, experienceId, { status, moderationNote }) {
  assertValidObjectId(experienceId, 'experience');
  if (!EXPERIENCE_STATUSES.has(status)) {
    throw ApiError.badRequest('Status must be pending, approved, or rejected', 'VALIDATION_ERROR');
  }

  const exp = await InterviewExperiences.findById(experienceId);
  if (!exp) throw ApiError.notFound('Interview experience not found', 'EXPERIENCE_NOT_FOUND');

  exp.status = status;
  if (moderationNote !== undefined) exp.moderationNote = moderationNote;
  exp.moderatedBy = adminUser._id;
  exp.moderatedAt = new Date();
  await exp.save();

  if (exp.author && (status === 'approved' || status === 'rejected')) {
    await Notifications.create({
      user: exp.author,
      title: status === 'approved' ? 'Interview experience approved' : 'Interview experience rejected',
      message:
        status === 'approved'
          ? `Your interview experience "${exp.title}" is now published.`
          : `Your interview experience "${exp.title}" was rejected.${moderationNote ? ` Note: ${moderationNote}` : ''}`,
      type: status === 'approved' ? 'success' : 'warning',
      link: '/companies',
    });
  }

  const populated = await InterviewExperiences.findById(exp._id)
    .populate('company', 'name slug')
    .populate('author', 'name email')
    .lean();

  return formatExperience(populated);
}

export async function getModerationQueue(query = {}) {
  const limit = Math.min(Math.max(Number.parseInt(query.limit, 10) || 20, 1), 50);

  const [pendingExperiences, rejectedExperiences, inactiveQuestions, inactiveMcqs, inactiveCompanies, privateRoadmaps] =
    await Promise.all([
      InterviewExperiences.find({ status: 'pending' })
        .populate('company', 'name slug')
        .populate('author', 'name email')
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean(),
      InterviewExperiences.find({ status: 'rejected' })
        .populate('company', 'name slug')
        .populate('author', 'name email')
        .sort({ updatedAt: -1 })
        .limit(limit)
        .lean(),
      Questions.find({ isActive: false })
        .populate('topic', 'name slug')
        .select('_id title slug difficulty topic isActive updatedAt')
        .sort({ updatedAt: -1 })
        .limit(limit)
        .lean(),
      MCQs.find({ isActive: false })
        .populate('subject', 'name slug')
        .select('_id question difficulty subject isActive updatedAt')
        .sort({ updatedAt: -1 })
        .limit(limit)
        .lean(),
      Companies.find({ isActive: false })
        .select('_id name slug isActive updatedAt')
        .sort({ updatedAt: -1 })
        .limit(limit)
        .lean(),
      Roadmaps.find({ isPublic: false })
        .populate('createdBy', 'name email')
        .select('_id title slug isPublic createdBy updatedAt')
        .sort({ updatedAt: -1 })
        .limit(limit)
        .lean(),
    ]);

  return {
    experiences: {
      pending: pendingExperiences.map(formatExperience),
      rejected: rejectedExperiences.map(formatExperience),
    },
    flaggedContent: {
      questions: inactiveQuestions.map((q) => ({
        id: q._id.toString(),
        title: q.title,
        slug: q.slug,
        difficulty: q.difficulty,
        topic: q.topic ? q.topic.name : null,
        isActive: false,
        updatedAt: q.updatedAt,
      })),
      mcqs: inactiveMcqs.map((m) => ({
        id: m._id.toString(),
        question: m.question,
        difficulty: m.difficulty || null,
        subject: m.subject ? m.subject.name : null,
        isActive: false,
        updatedAt: m.updatedAt,
      })),
      companies: inactiveCompanies.map((c) => ({
        id: c._id.toString(),
        name: c.name,
        slug: c.slug,
        isActive: false,
        updatedAt: c.updatedAt,
      })),
      roadmaps: privateRoadmaps.map((r) => ({
        id: r._id.toString(),
        title: r.title,
        slug: r.slug,
        isPublic: false,
        createdBy: r.createdBy ? { id: r.createdBy._id.toString(), name: r.createdBy.name } : null,
        updatedAt: r.updatedAt,
      })),
    },
  };
}

export async function moderateContentEntity(adminUser, entityType, id, payload) {
  const type = String(entityType || '').trim().toLowerCase();
  if (type === 'experience') {
    const status = payload.status || (payload.isActive ? 'approved' : 'rejected');
    return {
      entityType: 'experience',
      item: await moderateExperience(adminUser, id, {
        status,
        moderationNote: payload.moderationNote,
      }),
    };
  }

  assertValidObjectId(id, type || 'content');
  const nextActive = Boolean(payload.isActive);

  if (type === 'question') {
    const updated = await Questions.findByIdAndUpdate(id, { $set: { isActive: nextActive } }, { new: true })
      .select('_id title slug isActive')
      .lean();
    if (!updated) throw ApiError.notFound('Question not found', 'QUESTION_NOT_FOUND');
    return {
      entityType: 'question',
      item: { id: updated._id.toString(), title: updated.title, slug: updated.slug, isActive: updated.isActive },
    };
  }

  if (type === 'mcq') {
    const updated = await MCQs.findByIdAndUpdate(id, { $set: { isActive: nextActive } }, { new: true })
      .select('_id question isActive')
      .lean();
    if (!updated) throw ApiError.notFound('MCQ not found', 'MCQ_NOT_FOUND');
    return {
      entityType: 'mcq',
      item: { id: updated._id.toString(), question: updated.question, isActive: updated.isActive },
    };
  }

  if (type === 'company') {
    const updated = await Companies.findByIdAndUpdate(id, { $set: { isActive: nextActive } }, { new: true })
      .select('_id name slug isActive')
      .lean();
    if (!updated) throw ApiError.notFound('Company not found', 'COMPANY_NOT_FOUND');
    return {
      entityType: 'company',
      item: { id: updated._id.toString(), name: updated.name, slug: updated.slug, isActive: updated.isActive },
    };
  }

  if (type === 'roadmap') {
    const updated = await Roadmaps.findByIdAndUpdate(id, { $set: { isPublic: nextActive } }, { new: true })
      .select('_id title slug isPublic')
      .lean();
    if (!updated) throw ApiError.notFound('Roadmap not found', 'ROADMAP_NOT_FOUND');
    return {
      entityType: 'roadmap',
      item: { id: updated._id.toString(), title: updated.title, slug: updated.slug, isPublic: updated.isPublic },
    };
  }

  throw ApiError.badRequest('Unsupported moderation entity type', 'INVALID_ENTITY_TYPE');
}
