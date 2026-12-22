import mongoose from 'mongoose';
import {
  Activities,
  MCQs,
  Questions,
  ROADMAP_TASK_MODEL_MAP,
  RoadmapProgress,
  Roadmaps,
  RoadmapTasks,
  Subjects,
  Topics,
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { assertValidObjectId, isValidSlug, toSlug } from '../utils/identifiers.js';
import { buildPaginationMeta, escapeRegex, parsePagination } from '../utils/pagination.js';

const TARGET_MODEL_BY_TYPE = {
  topic: Topics,
  question: Questions,
  subject: Subjects,
  mcq: MCQs,
};

function canAccessRoadmap(roadmap, user) {
  if (roadmap.isPublic) return true;
  if (!user) return false;
  if (user.role === 'admin') return true;
  return Boolean(roadmap.createdBy && roadmap.createdBy.toString() === user._id.toString());
}

function assertCanManageRoadmap(roadmap, user) {
  if (user.role === 'admin') return;
  if (roadmap.isPublic) {
    throw ApiError.forbidden('Only admins can manage public roadmaps', 'FORBIDDEN');
  }
  if (!roadmap.createdBy || roadmap.createdBy.toString() !== user._id.toString()) {
    throw ApiError.forbidden('You do not have permission to manage this roadmap', 'FORBIDDEN');
  }
}

async function resolveUniqueRoadmapSlug(baseInput, excludeId = null) {
  const baseSlug = toSlug(baseInput) || `roadmap-${Date.now()}`;
  let candidate = baseSlug;
  let counter = 1;
  while (true) {
    const existing = await Roadmaps.findOne({
      slug: candidate,
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    })
      .select('_id')
      .lean();
    if (!existing) return candidate;
    counter += 1;
    candidate = `${baseSlug}-${counter}`;
  }
}

async function validateTaskTarget(type, itemId) {
  assertValidObjectId(itemId, `${type} item`);
  const Model = TARGET_MODEL_BY_TYPE[type];
  if (!Model) {
    throw ApiError.badRequest(`Invalid task type ${type}`, 'INVALID_TASK_TYPE');
  }

  const filter = { _id: itemId };
  if (type === 'question') {
    filter.isActive = true;
  }

  const target = await Model.findOne(filter).select('_id').lean();
  if (!target) {
    throw ApiError.notFound(`Target ${type} item not found`, 'TASK_TARGET_NOT_FOUND');
  }
}

async function hydrateTaskItems(tasks) {
  const idsByType = {
    topic: [],
    subject: [],
    question: [],
    mcq: [],
  };

  for (const task of tasks) {
    if (idsByType[task.type] && task.itemId) {
      idsByType[task.type].push(task.itemId);
    }
  }

  const [topics, subjects, questions, mcqs] = await Promise.all([
    idsByType.topic.length
      ? Topics.find({ _id: { $in: idsByType.topic } })
          .select('_id name slug description')
          .lean()
      : [],
    idsByType.subject.length
      ? Subjects.find({ _id: { $in: idsByType.subject } })
          .select('_id name slug description')
          .lean()
      : [],
    idsByType.question.length
      ? Questions.find({ _id: { $in: idsByType.question }, isActive: true })
          .select('_id title slug difficulty topic')
          .populate('topic', 'name slug')
          .lean()
      : [],
    idsByType.mcq.length
      ? MCQs.find({ _id: { $in: idsByType.mcq } })
          .select('_id question difficulty subject topic')
          .populate('subject', 'name slug')
          .populate('topic', 'name slug')
          .lean()
      : [],
  ]);

  const itemMap = new Map();

  for (const doc of topics) {
    itemMap.set(`topic:${doc._id.toString()}`, {
      id: doc._id.toString(),
      title: doc.name,
      slug: doc.slug,
      description: doc.description || '',
      link: `/dsa?topic=${encodeURIComponent(doc.slug)}`,
    });
  }

  for (const doc of subjects) {
    itemMap.set(`subject:${doc._id.toString()}`, {
      id: doc._id.toString(),
      title: doc.name,
      slug: doc.slug,
      description: doc.description || '',
      link: `/mcqs?subject=${encodeURIComponent(doc.slug)}`,
    });
  }

  for (const doc of questions) {
    itemMap.set(`question:${doc._id.toString()}`, {
      id: doc._id.toString(),
      title: doc.title,
      slug: doc.slug,
      difficulty: doc.difficulty,
      topic: doc.topic ? { name: doc.topic.name, slug: doc.topic.slug } : null,
      link: `/dsa/${doc.slug}`,
    });
  }

  for (const doc of mcqs) {
    itemMap.set(`mcq:${doc._id.toString()}`, {
      id: doc._id.toString(),
      title: doc.question,
      difficulty: doc.difficulty || null,
      subject: doc.subject ? { name: doc.subject.name, slug: doc.subject.slug } : null,
      topic: doc.topic ? { name: doc.topic.name, slug: doc.topic.slug } : null,
      link: doc.subject?.slug ? `/mcqs?subject=${encodeURIComponent(doc.subject.slug)}` : '/mcqs',
    });
  }

  return itemMap;
}

function buildProgressMetrics(tasks, completedAtByTaskId) {
  const totalTasks = tasks.length;
  const requiredTasks = tasks.filter((t) => t.isRequired !== false);
  let completedTasks = 0;
  let completedRequiredTasks = 0;

  for (const task of tasks) {
    const taskId = task._id.toString();
    if (completedAtByTaskId.has(taskId)) {
      completedTasks += 1;
      if (task.isRequired !== false) {
        completedRequiredTasks += 1;
      }
    }
  }

  const percentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const isCompleted =
    totalTasks > 0 &&
    (requiredTasks.length > 0 ? completedRequiredTasks === requiredTasks.length : completedTasks === totalTasks);

  return {
    totalTasks,
    completedTasks,
    requiredTasks: requiredTasks.length,
    completedRequiredTasks,
    percentage,
    isCompleted,
  };
}

function serializeRoadmapSummary(doc, progressMetrics) {
  return {
    id: doc._id.toString(),
    title: doc.title,
    slug: doc.slug,
    description: doc.description || '',
    isPublic: Boolean(doc.isPublic),
    createdBy: doc.createdBy ? doc.createdBy.toString() : null,
    order: doc.order ?? 0,
    progress: progressMetrics,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

async function findRoadmapBySlugOrId(slugOrId) {
  if (mongoose.isValidObjectId(slugOrId)) {
    const byId = await Roadmaps.findById(slugOrId).lean();
    if (byId) return byId;
  }
  const normalizedSlug = String(slugOrId || '').trim().toLowerCase();
  if (normalizedSlug && isValidSlug(normalizedSlug)) {
    const bySlug = await Roadmaps.findOne({ slug: normalizedSlug }).lean();
    if (bySlug) return bySlug;
  }
  throw ApiError.notFound('Roadmap not found', 'ROADMAP_NOT_FOUND');
}

export async function getUserRoadmapOverview(user) {
  const userId = new mongoose.Types.ObjectId(user._id);
  const accessFilter =
    user.role === 'admin'
      ? {}
      : {
          $or: [{ isPublic: true }, { createdBy: userId }],
        };

  const roadmaps = await Roadmaps.find(accessFilter).sort({ order: 1, createdAt: 1 }).lean();
  if (roadmaps.length === 0) {
    return {
      totalRoadmaps: 0,
      completedRoadmaps: 0,
      inProgressRoadmaps: 0,
      totalTasks: 0,
      completedTasks: 0,
      overallPercentage: 0,
      roadmaps: [],
    };
  }

  const roadmapIds = roadmaps.map((r) => r._id);
  const [tasks, progressDocs] = await Promise.all([
    RoadmapTasks.find({ roadmap: { $in: roadmapIds } }).select('_id roadmap isRequired').lean(),
    RoadmapProgress.find({ user: userId, roadmap: { $in: roadmapIds } }).select('task roadmap completedAt').lean(),
  ]);

  const tasksByRoadmap = new Map();
  for (const task of tasks) {
    const key = task.roadmap.toString();
    if (!tasksByRoadmap.has(key)) tasksByRoadmap.set(key, []);
    tasksByRoadmap.get(key).push(task);
  }

  const completedAtByTaskId = new Map(progressDocs.map((p) => [p.task.toString(), p.completedAt]));

  let completedRoadmaps = 0;
  let inProgressRoadmaps = 0;
  let totalTasks = 0;
  let completedTasks = 0;

  const summaries = roadmaps.map((rm) => {
    const rmTasks = tasksByRoadmap.get(rm._id.toString()) || [];
    const metrics = buildProgressMetrics(rmTasks, completedAtByTaskId);
    totalTasks += metrics.totalTasks;
    completedTasks += metrics.completedTasks;
    if (metrics.isCompleted) completedRoadmaps += 1;
    else if (metrics.completedTasks > 0) inProgressRoadmaps += 1;
    return serializeRoadmapSummary(rm, metrics);
  });

  const overallPercentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return {
    totalRoadmaps: roadmaps.length,
    completedRoadmaps,
    inProgressRoadmaps,
    totalTasks,
    completedTasks,
    overallPercentage,
    roadmaps: summaries,
  };
}

export async function listRoadmaps(user, query = {}) {
  const { page, limit, skip, sort, search } = parsePagination(query, {
    defaultLimit: 20,
    maxLimit: 100,
    allowedSortFields: ['order', 'title', 'createdAt'],
    defaultSort: 'order',
  });

  const userId = new mongoose.Types.ObjectId(user._id);
  const scope = typeof query.scope === 'string' ? query.scope.trim().toLowerCase() : 'all';

  let accessFilter;
  if (scope === 'mine') {
    accessFilter = { createdBy: userId };
  } else if (scope === 'public') {
    accessFilter = { isPublic: true };
  } else if (user.role === 'admin') {
    accessFilter = {};
  } else {
    accessFilter = { $or: [{ isPublic: true }, { createdBy: userId }] };
  }

  const filter = { ...accessFilter };
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$and = [{ $or: [{ title: pattern }, { description: pattern }] }];
  }

  const [docs, total, overview] = await Promise.all([
    Roadmaps.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Roadmaps.countDocuments(filter),
    getUserRoadmapOverview(user),
  ]);

  const progressById = new Map(overview.roadmaps.map((item) => [item.id, item.progress]));
  const items = docs.map((doc) =>
    serializeRoadmapSummary(
      doc,
      progressById.get(doc._id.toString()) || {
        totalTasks: 0,
        completedTasks: 0,
        requiredTasks: 0,
        completedRequiredTasks: 0,
        percentage: 0,
        isCompleted: false,
      },
    ),
  );

  return {
    items,
    pagination: buildPaginationMeta({ page, limit, total }),
    summary: {
      totalRoadmaps: overview.totalRoadmaps,
      completedRoadmaps: overview.completedRoadmaps,
      inProgressRoadmaps: overview.inProgressRoadmaps,
      totalTasks: overview.totalTasks,
      completedTasks: overview.completedTasks,
      overallPercentage: overview.overallPercentage,
    },
  };
}

export async function getRoadmapDetail(user, slugOrId) {
  const roadmap = await findRoadmapBySlugOrId(slugOrId);
  if (!canAccessRoadmap(roadmap, user)) {
    throw ApiError.forbidden('You do not have access to this roadmap', 'FORBIDDEN');
  }

  const userId = new mongoose.Types.ObjectId(user._id);
  const [tasks, progressDocs] = await Promise.all([
    RoadmapTasks.find({ roadmap: roadmap._id }).sort({ order: 1, createdAt: 1 }).lean(),
    RoadmapProgress.find({ user: userId, roadmap: roadmap._id }).select('task completedAt').lean(),
  ]);

  const itemMap = await hydrateTaskItems(tasks);
  const completedAtByTaskId = new Map(progressDocs.map((p) => [p.task.toString(), p.completedAt]));
  const progress = buildProgressMetrics(tasks, completedAtByTaskId);

  const serializedTasks = tasks.map((task) => {
    const id = task._id.toString();
    const completedAt = completedAtByTaskId.get(id) || null;
    const itemKey = `${task.type}:${task.itemId.toString()}`;
    return {
      id,
      roadmap: task.roadmap.toString(),
      title: task.title,
      type: task.type,
      itemId: task.itemId.toString(),
      order: task.order,
      isRequired: task.isRequired !== false,
      isCompleted: Boolean(completedAt),
      completedAt,
      item: itemMap.get(itemKey) || null,
    };
  });

  return {
    roadmap: serializeRoadmapSummary(roadmap, progress),
    tasks: serializedTasks,
  };
}

export async function createRoadmap(user, payload) {
  if (payload.isPublic === true && user.role !== 'admin') {
    throw ApiError.forbidden('Only admins can create public roadmaps', 'FORBIDDEN');
  }

  const isPublic = user.role === 'admin' ? payload.isPublic !== false : false;
  const slug = payload.slug
    ? await resolveUniqueRoadmapSlug(payload.slug)
    : await resolveUniqueRoadmapSlug(payload.title);

  const roadmap = await Roadmaps.create({
    title: payload.title,
    slug,
    description: payload.description,
    isPublic,
    createdBy: user._id,
    order: payload.order ?? 0,
  });

  return serializeRoadmapSummary(roadmap, {
    totalTasks: 0,
    completedTasks: 0,
    requiredTasks: 0,
    completedRequiredTasks: 0,
    percentage: 0,
    isCompleted: false,
  });
}

export async function updateRoadmap(user, roadmapId, updates) {
  assertValidObjectId(roadmapId, 'roadmap');
  const roadmap = await Roadmaps.findById(roadmapId);
  if (!roadmap) {
    throw ApiError.notFound('Roadmap not found', 'ROADMAP_NOT_FOUND');
  }
  assertCanManageRoadmap(roadmap, user);

  if (updates.isPublic !== undefined && updates.isPublic !== roadmap.isPublic && user.role !== 'admin') {
    throw ApiError.forbidden('Only admins can change roadmap visibility', 'FORBIDDEN');
  }

  if (updates.title !== undefined) roadmap.title = updates.title;
  if (updates.description !== undefined) roadmap.description = updates.description;
  if (updates.order !== undefined) roadmap.order = updates.order;
  if (updates.isPublic !== undefined && user.role === 'admin') roadmap.isPublic = updates.isPublic;
  if (updates.slug !== undefined) {
    roadmap.slug = await resolveUniqueRoadmapSlug(updates.slug, roadmap._id);
  }

  await roadmap.save();
  const detail = await getRoadmapDetail(user, roadmap._id.toString());
  return detail.roadmap;
}

export async function deleteRoadmap(user, roadmapId) {
  assertValidObjectId(roadmapId, 'roadmap');
  const roadmap = await Roadmaps.findById(roadmapId);
  if (!roadmap) {
    throw ApiError.notFound('Roadmap not found', 'ROADMAP_NOT_FOUND');
  }
  assertCanManageRoadmap(roadmap, user);

  await Promise.all([
    RoadmapTasks.deleteMany({ roadmap: roadmap._id }),
    RoadmapProgress.deleteMany({ roadmap: roadmap._id }),
    Roadmaps.deleteOne({ _id: roadmap._id }),
  ]);

  return { deletedId: roadmap._id.toString() };
}

export async function addRoadmapTask(user, roadmapId, payload) {
  assertValidObjectId(roadmapId, 'roadmap');
  const roadmap = await Roadmaps.findById(roadmapId);
  if (!roadmap) {
    throw ApiError.notFound('Roadmap not found', 'ROADMAP_NOT_FOUND');
  }
  assertCanManageRoadmap(roadmap, user);

  if (!ROADMAP_TASK_MODEL_MAP[payload.type]) {
    throw ApiError.badRequest('Task type must be topic, question, subject, or mcq', 'INVALID_TASK_TYPE');
  }
  await validateTaskTarget(payload.type, payload.itemId);

  let order = payload.order;
  if (order === undefined) {
    const lastTask = await RoadmapTasks.findOne({ roadmap: roadmap._id }).sort({ order: -1 }).select('order').lean();
    order = lastTask ? lastTask.order + 1 : 0;
  } else {
    const collision = await RoadmapTasks.findOne({ roadmap: roadmap._id, order }).select('_id').lean();
    if (collision) {
      throw ApiError.conflict(`A task with order ${order} already exists in this roadmap`, 'DUPLICATE_TASK_ORDER');
    }
  }

  const task = await RoadmapTasks.create({
    roadmap: roadmap._id,
    title: payload.title,
    type: payload.type,
    itemId: payload.itemId,
    order,
    isRequired: payload.isRequired !== false,
  });

  const itemMap = await hydrateTaskItems([task]);
  return {
    id: task._id.toString(),
    roadmap: task.roadmap.toString(),
    title: task.title,
    type: task.type,
    itemId: task.itemId.toString(),
    order: task.order,
    isRequired: task.isRequired !== false,
    isCompleted: false,
    completedAt: null,
    item: itemMap.get(`${task.type}:${task.itemId.toString()}`) || null,
  };
}

export async function updateRoadmapTask(user, roadmapId, taskId, updates) {
  assertValidObjectId(roadmapId, 'roadmap');
  assertValidObjectId(taskId, 'roadmap task');

  const roadmap = await Roadmaps.findById(roadmapId);
  if (!roadmap) {
    throw ApiError.notFound('Roadmap not found', 'ROADMAP_NOT_FOUND');
  }
  assertCanManageRoadmap(roadmap, user);

  const task = await RoadmapTasks.findOne({ _id: taskId, roadmap: roadmap._id });
  if (!task) {
    throw ApiError.notFound('Roadmap task not found', 'ROADMAP_TASK_NOT_FOUND');
  }

  const nextType = updates.type !== undefined ? updates.type : task.type;
  const nextItemId = updates.itemId !== undefined ? updates.itemId : task.itemId.toString();
  if (updates.type !== undefined || updates.itemId !== undefined) {
    await validateTaskTarget(nextType, nextItemId);
    task.type = nextType;
    task.itemId = nextItemId;
  }

  if (updates.order !== undefined && updates.order !== task.order) {
    const collision = await RoadmapTasks.findOne({
      roadmap: roadmap._id,
      order: updates.order,
      _id: { $ne: task._id },
    })
      .select('_id')
      .lean();
    if (collision) {
      throw ApiError.conflict(`A task with order ${updates.order} already exists in this roadmap`, 'DUPLICATE_TASK_ORDER');
    }
    task.order = updates.order;
  }

  if (updates.title !== undefined) task.title = updates.title;
  if (updates.isRequired !== undefined) task.isRequired = updates.isRequired;

  await task.save();

  const [itemMap, userProgress] = await Promise.all([
    hydrateTaskItems([task]),
    RoadmapProgress.findOne({ user: user._id, task: task._id }).select('completedAt').lean(),
  ]);

  return {
    id: task._id.toString(),
    roadmap: task.roadmap.toString(),
    title: task.title,
    type: task.type,
    itemId: task.itemId.toString(),
    order: task.order,
    isRequired: task.isRequired !== false,
    isCompleted: Boolean(userProgress),
    completedAt: userProgress?.completedAt || null,
    item: itemMap.get(`${task.type}:${task.itemId.toString()}`) || null,
  };
}

export async function deleteRoadmapTask(user, roadmapId, taskId) {
  assertValidObjectId(roadmapId, 'roadmap');
  assertValidObjectId(taskId, 'roadmap task');

  const roadmap = await Roadmaps.findById(roadmapId);
  if (!roadmap) {
    throw ApiError.notFound('Roadmap not found', 'ROADMAP_NOT_FOUND');
  }
  assertCanManageRoadmap(roadmap, user);

  const task = await RoadmapTasks.findOne({ _id: taskId, roadmap: roadmap._id });
  if (!task) {
    throw ApiError.notFound('Roadmap task not found', 'ROADMAP_TASK_NOT_FOUND');
  }

  await Promise.all([
    RoadmapProgress.deleteMany({ task: task._id }),
    RoadmapTasks.deleteOne({ _id: task._id }),
  ]);

  return { deletedId: task._id.toString() };
}

export async function toggleRoadmapTaskProgress(user, slugOrId, taskId, completedOverride) {
  assertValidObjectId(taskId, 'roadmap task');
  const roadmap = await findRoadmapBySlugOrId(slugOrId);
  if (!canAccessRoadmap(roadmap, user)) {
    throw ApiError.forbidden('You do not have access to this roadmap', 'FORBIDDEN');
  }

  const task = await RoadmapTasks.findOne({ _id: taskId, roadmap: roadmap._id }).lean();
  if (!task) {
    throw ApiError.notFound('Roadmap task not found', 'ROADMAP_TASK_NOT_FOUND');
  }

  const existing = await RoadmapProgress.findOne({ user: user._id, task: task._id }).lean();
  const shouldComplete = completedOverride !== undefined ? Boolean(completedOverride) : !existing;

  let completedAt = null;
  if (shouldComplete) {
    const progressDoc = await RoadmapProgress.findOneAndUpdate(
      { user: user._id, task: task._id },
      {
        $setOnInsert: {
          user: user._id,
          roadmap: roadmap._id,
          task: task._id,
          completedAt: new Date(),
        },
      },
      { upsert: true, new: true },
    ).lean();
    completedAt = progressDoc.completedAt;
  } else if (existing) {
    await RoadmapProgress.deleteOne({ _id: existing._id });
  }

  const [allTasks, progressDocs] = await Promise.all([
    RoadmapTasks.find({ roadmap: roadmap._id }).select('_id isRequired').lean(),
    RoadmapProgress.find({ user: user._id, roadmap: roadmap._id }).select('task completedAt').lean(),
  ]);

  const completedAtByTaskId = new Map(progressDocs.map((p) => [p.task.toString(), p.completedAt]));
  const progress = buildProgressMetrics(allTasks, completedAtByTaskId);

  if (progress.isCompleted) {
    const existingActivity = await Activities.findOne({
      user: user._id,
      type: 'roadmap-completed',
      referenceId: roadmap._id,
    }).lean();
    if (!existingActivity) {
      await Activities.create({
        user: user._id,
        type: 'roadmap-completed',
        referenceId: roadmap._id,
        metadata: {
          title: roadmap.title,
          slug: roadmap.slug,
        },
      });
    }
  }

  return {
    taskId: task._id.toString(),
    isCompleted: shouldComplete,
    completedAt,
    progress,
  };
}
