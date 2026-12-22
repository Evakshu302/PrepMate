import mongoose from 'mongoose';
import {
  Activities,
  Bookmarks,
  MockInterviews,
  Questions,
  Roadmaps,
  Submissions,
  Topics,
  UserProgress,
} from '../models/index.js';
import { getUserInterviewPerformance } from './mockInterviewService.js';
import { getUserRoadmapOverview } from './roadmapService.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

const ACTIVITY_TYPES = new Set(['solved', 'bookmarked', 'roadmap-completed', 'mock-completed', 'badge-earned']);
const DIFFICULTY_RANK = { easy: 3, medium: 2, hard: 1 };

function toUtcDayNumber(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 86400000);
}

export function computeStreaks(dates = [], now = new Date()) {
  const daySet = new Set();
  for (const value of dates) {
    if (!value) continue;
    const day = toUtcDayNumber(value);
    if (day !== null) daySet.add(day);
  }

  if (daySet.size === 0) return { currentStreak: 0, longestStreak: 0 };

  const sortedDays = Array.from(daySet).sort((a, b) => a - b);
  let longestStreak = 1;
  let run = 1;
  for (let i = 1; i < sortedDays.length; i += 1) {
    if (sortedDays[i] === sortedDays[i - 1] + 1) {
      run += 1;
      if (run > longestStreak) longestStreak = run;
    } else {
      run = 1;
    }
  }

  const today = toUtcDayNumber(now);
  let cursor = daySet.has(today) ? today : daySet.has(today - 1) ? today - 1 : null;
  let currentStreak = 0;
  while (cursor !== null && daySet.has(cursor)) {
    currentStreak += 1;
    cursor -= 1;
  }

  return { currentStreak, longestStreak };
}

async function enrichActivities(activities) {
  const refIds = activities
    .filter((item) => item.referenceId && (item.type === 'solved' || item.type === 'bookmarked'))
    .map((item) => item.referenceId);

  const roadmapRefIds = activities
    .filter(
      (item) =>
        item.referenceId &&
        item.type === 'roadmap-completed' &&
        (!item.metadata?.title || !item.metadata?.slug),
    )
    .map((item) => item.referenceId);

  const mockRefIds = activities
    .filter((item) => item.referenceId && item.type === 'mock-completed' && !item.metadata?.title)
    .map((item) => item.referenceId);

  const [questions, roadmaps, mockInterviews] = await Promise.all([
    refIds.length > 0 ? Questions.find({ _id: { $in: refIds } }).select('_id title slug difficulty').lean() : [],
    roadmapRefIds.length > 0 ? Roadmaps.find({ _id: { $in: roadmapRefIds } }).select('_id title slug').lean() : [],
    mockRefIds.length > 0 ? MockInterviews.find({ _id: { $in: mockRefIds } }).select('_id title').lean() : [],
  ]);

  const questionsById = new Map(questions.map((q) => [q._id.toString(), q]));
  const roadmapsById = new Map(roadmaps.map((r) => [r._id.toString(), r]));
  const mocksById = new Map(mockInterviews.map((m) => [m._id.toString(), m]));

  return activities.map((item) => {
    const refKey = item.referenceId ? item.referenceId.toString() : null;
    const linkedQuestion = refKey ? questionsById.get(refKey) : null;
    const linkedRoadmap = refKey ? roadmapsById.get(refKey) : null;
    const linkedMock = refKey ? mocksById.get(refKey) : null;
    return {
      id: item._id.toString(),
      type: item.type,
      referenceId: refKey,
      title: item.metadata?.title || linkedQuestion?.title || linkedRoadmap?.title || linkedMock?.title || null,
      slug: item.metadata?.slug || linkedQuestion?.slug || linkedRoadmap?.slug || null,
      difficulty: linkedQuestion?.difficulty || item.metadata?.difficulty || null,
      metadata: item.metadata || null,
      createdAt: item.createdAt,
    };
  });
}

export async function getUserDashboard(user) {
  const userId = new mongoose.Types.ObjectId(user._id);

  const [
    difficultyTotalsAgg,
    topicTotalsAgg,
    allTopics,
    userProgressDocs,
    bookmarksCount,
    submissionsCount,
    recentActivitiesRaw,
    userActivityDates,
    roadmapOverview,
    interviewPerformance,
    recentInterviews,
  ] = await Promise.all([
    Questions.aggregate([{ $match: { isActive: true } }, { $group: { _id: '$difficulty', count: { $sum: 1 } } }]),
    Questions.aggregate([{ $match: { isActive: true } }, { $group: { _id: '$topic', count: { $sum: 1 } } }]),
    Topics.find().sort({ order: 1, name: 1 }).select('_id name slug description order').lean(),
    UserProgress.find({ user: userId }).select('question status solvedAt').lean(),
    Bookmarks.countDocuments({ user: userId }),
    Submissions.countDocuments({ user: userId }),
    Activities.find({ user: userId }).sort({ createdAt: -1 }).limit(8).lean(),
    Activities.find({ user: userId }).select('createdAt').lean(),
    getUserRoadmapOverview(user),
    getUserInterviewPerformance(userId),
    MockInterviews.find({ user: userId })
      .sort({ scheduledAt: -1, createdAt: -1 })
      .limit(3)
      .select('_id title role status interviewType difficulty scheduledAt completedAt rating questions')
      .lean(),
  ]);

  const solvedQuestionIds = [];
  const attemptedQuestionIds = [];
  const solvedDates = [];

  for (const record of userProgressDocs) {
    if (record.status === 'solved') {
      solvedQuestionIds.push(record.question);
      if (record.solvedAt) solvedDates.push(record.solvedAt);
    } else if (record.status === 'attempted') {
      attemptedQuestionIds.push(record.question);
    }
  }

  const solvedSet = new Set(solvedQuestionIds.map((id) => id.toString()));
  const attemptedSet = new Set(attemptedQuestionIds.map((id) => id.toString()));

  const touchedIds = [...solvedQuestionIds, ...attemptedQuestionIds];
  const touchedQuestions = touchedIds.length
    ? await Questions.find({ _id: { $in: touchedIds }, isActive: true }).select('_id difficulty topic').lean()
    : [];

  const solvedByDifficulty = { easy: 0, medium: 0, hard: 0 };
  const solvedByTopic = new Map();
  const attemptedByTopic = new Map();

  for (const q of touchedQuestions) {
    const qId = q._id.toString();
    const topicId = q.topic ? q.topic.toString() : null;
    if (solvedSet.has(qId)) {
      if (q.difficulty && Object.hasOwn(solvedByDifficulty, q.difficulty)) {
        solvedByDifficulty[q.difficulty] += 1;
      }
      if (topicId) solvedByTopic.set(topicId, (solvedByTopic.get(topicId) || 0) + 1);
    } else if (attemptedSet.has(qId) && topicId) {
      attemptedByTopic.set(topicId, (attemptedByTopic.get(topicId) || 0) + 1);
    }
  }

  const totalByDifficulty = { easy: 0, medium: 0, hard: 0 };
  for (const row of difficultyTotalsAgg) {
    if (row._id && Object.hasOwn(totalByDifficulty, row._id)) {
      totalByDifficulty[row._id] = row.count;
    }
  }

  const totalQuestions = totalByDifficulty.easy + totalByDifficulty.medium + totalByDifficulty.hard;
  const solvedCount = solvedByDifficulty.easy + solvedByDifficulty.medium + solvedByDifficulty.hard;
  const attemptedCount = touchedQuestions.filter((q) => attemptedSet.has(q._id.toString())).length;
  const completionRate = totalQuestions > 0 ? Math.round((solvedCount / totalQuestions) * 100) : 0;

  const totalByTopic = new Map();
  for (const row of topicTotalsAgg) {
    if (row._id) totalByTopic.set(row._id.toString(), row.count);
  }

  const topicProgress = allTopics.map((topic) => {
    const id = topic._id.toString();
    const total = totalByTopic.get(id) || 0;
    const solved = solvedByTopic.get(id) || 0;
    const attempted = attemptedByTopic.get(id) || 0;
    return {
      id,
      name: topic.name,
      slug: topic.slug,
      description: topic.description || '',
      order: topic.order ?? 0,
      totalQuestions: total,
      solvedCount: solved,
      attemptedCount: attempted,
      percentage: total > 0 ? Math.round((solved / total) * 100) : 0,
    };
  });

  const streakDates = [...solvedDates, ...userActivityDates.map((a) => a.createdAt)];
  const { currentStreak, longestStreak } = computeStreaks(streakDates);

  // Recommend unsolved active questions, prioritizing attempted items and user preferences.
  const candidateQuestions = await Questions.find({
    isActive: true,
    _id: { $nin: solvedQuestionIds },
  })
    .populate('topic', 'name slug')
    .select('_id title slug difficulty topic companies tags createdAt')
    .sort({ createdAt: 1 })
    .limit(40)
    .lean();

  const userSkills = new Set((user.skills || []).map((s) => s.toLowerCase()));
  const userCompanies = new Set((user.targetCompanies || []).map((c) => c.toLowerCase()));

  const recommendedQuestions = candidateQuestions
    .map((q) => {
      const id = q._id.toString();
      const isAttempted = attemptedSet.has(id);
      let score = DIFFICULTY_RANK[q.difficulty] || 0;
      if (isAttempted) score += 100;
      if ((q.companies || []).some((c) => userCompanies.has(c.toLowerCase()))) score += 20;
      if ((q.tags || []).some((t) => userSkills.has(t.toLowerCase()))) score += 10;
      if (q.topic?.name && userSkills.has(q.topic.name.toLowerCase())) score += 10;
      return {
        id,
        title: q.title,
        slug: q.slug,
        difficulty: q.difficulty,
        topic: q.topic ? { id: q.topic._id.toString(), name: q.topic.name, slug: q.topic.slug } : null,
        tags: q.tags || [],
        isAttempted,
        _score: score,
      };
    })
    .sort((a, b) => b._score - a._score)
    .slice(0, 6)
    .map(({ _score, ...item }) => item);

  const recommendedTopics = [...topicProgress]
    .filter((topic) => topic.totalQuestions > topic.solvedCount || totalQuestions === 0)
    .sort((a, b) => {
      const aStarted = a.attemptedCount > 0 || (a.solvedCount > 0 && a.solvedCount < a.totalQuestions) ? 1 : 0;
      const bStarted = b.attemptedCount > 0 || (b.solvedCount > 0 && b.solvedCount < b.totalQuestions) ? 1 : 0;
      if (aStarted !== bStarted) return bStarted - aStarted;
      const aHasQuestions = a.totalQuestions > 0 ? 1 : 0;
      const bHasQuestions = b.totalQuestions > 0 ? 1 : 0;
      if (aHasQuestions !== bHasQuestions) return bHasQuestions - aHasQuestions;
      return a.order - b.order;
    })
    .slice(0, 6);

  const recentActivities = await enrichActivities(recentActivitiesRaw);

  return {
    stats: {
      solvedCount,
      attemptedCount,
      totalQuestions,
      completionRate,
      bookmarksCount,
      submissionsCount,
      currentStreak,
      longestStreak,
      difficultyBreakdown: {
        easy: { solved: solvedByDifficulty.easy, total: totalByDifficulty.easy },
        medium: { solved: solvedByDifficulty.medium, total: totalByDifficulty.medium },
        hard: { solved: solvedByDifficulty.hard, total: totalByDifficulty.hard },
      },
    },
    progress: {
      overall: {
        solved: solvedCount,
        attempted: attemptedCount,
        total: totalQuestions,
        percentage: completionRate,
      },
      topics: topicProgress,
    },
    recentActivities,
    recommendations: {
      questions: recommendedQuestions,
      topics: recommendedTopics,
    },
    roadmaps: {
      totalRoadmaps: roadmapOverview.totalRoadmaps,
      completedRoadmaps: roadmapOverview.completedRoadmaps,
      inProgressRoadmaps: roadmapOverview.inProgressRoadmaps,
      totalTasks: roadmapOverview.totalTasks,
      completedTasks: roadmapOverview.completedTasks,
      overallPercentage: roadmapOverview.overallPercentage,
      items: roadmapOverview.roadmaps.slice(0, 4),
    },
    mockInterviews: {
      ...interviewPerformance,
      recent: recentInterviews.map((doc) => ({
        id: doc._id.toString(),
        title: doc.title || 'Mock Interview Session',
        role: doc.role || null,
        interviewType: doc.interviewType || 'mixed',
        difficulty: doc.difficulty || 'mixed',
        status: doc.status,
        scheduledAt: doc.scheduledAt || null,
        completedAt: doc.completedAt || null,
        rating: doc.rating ?? null,
        questionCount: Array.isArray(doc.questions) ? doc.questions.length : 0,
      })),
    },
  };
}

export async function getUserActivities(userId, query = {}) {
  const { page, limit, skip, sort } = parsePagination(query, {
    defaultLimit: 20,
    maxLimit: 100,
    allowedSortFields: ['createdAt', 'type'],
    defaultSort: '-createdAt',
  });

  const filter = { user: userId };
  if (typeof query.type === 'string' && ACTIVITY_TYPES.has(query.type)) {
    filter.type = query.type;
  }

  const [rawItems, total] = await Promise.all([
    Activities.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Activities.countDocuments(filter),
  ]);

  const items = await enrichActivities(rawItems);
  return {
    items,
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}
