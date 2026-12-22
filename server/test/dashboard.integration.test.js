import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

process.env.JWT_SECRET ||= crypto.randomBytes(48).toString('hex');
process.env.NODE_ENV = 'test';
process.env.CORS_ORIGIN = 'http://localhost:5173';

const { default: request } = await import('supertest');
const { MongoMemoryServer } = await import('mongodb-memory-server');
const mongoose = (await import('mongoose')).default;
const { createApp } = await import('../src/app.js');
const { Activities, Bookmarks, MockInterviews, Questions, Roadmaps, RoadmapTasks, Submissions, Topics, UserProgress } =
  await import('../src/models/index.js');
const { computeStreaks } = await import('../src/services/dashboardService.js');

let mongoServer;
let app;
let tokenA;
let userIdA;
let tokenB;
let userIdB;

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = createApp();

  const resA = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Alice Prep', email: 'alice.dash@example.com', password: 'StrongPass1' })
    .expect(201);
  tokenA = resA.body.data.accessToken;
  userIdA = resA.body.data.user.id;

  const resB = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Bob Prep', email: 'bob.dash@example.com', password: 'StrongPass1' })
    .expect(201);
  tokenB = resB.body.data.accessToken;
  userIdB = resB.body.data.user.id;
});

after(async () => {
  await mongoose.disconnect();
  await mongoServer?.stop();
});

test('Dashboard and activities endpoints reject unauthenticated requests with 401', async () => {
  await request(app).get('/api/v1/dashboard').expect(401);
  await request(app).get('/api/v1/activities').expect(401);
});

test('Empty database returns zeroed stats and empty lists with no fake data', async () => {
  const res = await request(app)
    .get('/api/v1/dashboard')
    .set('Authorization', `Bearer ${tokenA}`)
    .expect(200);

  assert.equal(res.body.success, true);
  assert.deepEqual(res.body.data.stats, {
    solvedCount: 0,
    attemptedCount: 0,
    totalQuestions: 0,
    completionRate: 0,
    bookmarksCount: 0,
    submissionsCount: 0,
    currentStreak: 0,
    longestStreak: 0,
    difficultyBreakdown: {
      easy: { solved: 0, total: 0 },
      medium: { solved: 0, total: 0 },
      hard: { solved: 0, total: 0 },
    },
  });
  assert.deepEqual(res.body.data.progress.topics, []);
  assert.deepEqual(res.body.data.recentActivities, []);
  assert.deepEqual(res.body.data.recommendations.questions, []);
  assert.deepEqual(res.body.data.recommendations.topics, []);
  assert.deepEqual(res.body.data.roadmaps, {
    totalRoadmaps: 0,
    completedRoadmaps: 0,
    inProgressRoadmaps: 0,
    totalTasks: 0,
    completedTasks: 0,
    overallPercentage: 0,
    items: [],
  });
  assert.deepEqual(res.body.data.mockInterviews, {
    totalInterviews: 0,
    scheduledCount: 0,
    completedCount: 0,
    cancelledCount: 0,
    averageRating: null,
    ratedCount: 0,
    totalQuestions: 0,
    answeredQuestions: 0,
    averageSelfScore: null,
    recent: [],
  });
});

test('computeStreaks calculates consecutive UTC days and preserves longest streak across gaps', () => {
  const now = new Date('2026-12-20T10:00:00Z');
  const streaksYesterday = computeStreaks(
    [
      new Date('2026-12-19T18:00:00Z'),
      new Date('2026-12-18T09:00:00Z'),
      new Date('2026-12-10T09:00:00Z'),
      new Date('2026-12-11T09:00:00Z'),
      new Date('2026-12-12T09:00:00Z'),
    ],
    now,
  );
  assert.deepEqual(streaksYesterday, { currentStreak: 2, longestStreak: 3 });

  const brokenStreak = computeStreaks([new Date('2026-12-15T10:00:00Z')], now);
  assert.deepEqual(brokenStreak, { currentStreak: 0, longestStreak: 1 });
});

test('Dashboard aggregates user-isolated progress, stats, recent activity, and recommendations without leaking testCases', async () => {
  const [arraysTopic, treesTopic, dpTopic] = await Topics.create([
    { name: 'Arrays', slug: 'arrays', order: 1 },
    { name: 'Trees', slug: 'trees', order: 2 },
    { name: 'Dynamic Programming', slug: 'dynamic-programming', order: 3 },
  ]);

  const [qTwoSum, qMaxSub, qInvertTree, qClimbStairs, qHiddenInactive] = await Questions.create([
    {
      title: 'Two Sum',
      slug: 'two-sum',
      description: 'Find two numbers summing to target.',
      topic: arraysTopic._id,
      difficulty: 'easy',
      tags: ['hashing'],
      testCases: [{ input: 'secret', expectedOutput: 'secret', isHidden: true }],
      isActive: true,
    },
    {
      title: 'Maximum Subarray',
      slug: 'maximum-subarray',
      description: 'Find largest contiguous sum.',
      topic: arraysTopic._id,
      difficulty: 'medium',
      tags: ['kadane'],
      testCases: [{ input: 'secret2', expectedOutput: 'secret2', isHidden: true }],
      isActive: true,
    },
    {
      title: 'Invert Binary Tree',
      slug: 'invert-binary-tree',
      description: 'Invert a binary tree.',
      topic: treesTopic._id,
      difficulty: 'easy',
      testCases: [{ input: 'secret3', expectedOutput: 'secret3', isHidden: true }],
      isActive: true,
    },
    {
      title: 'Climbing Stairs',
      slug: 'climbing-stairs',
      description: 'Count distinct ways to climb.',
      topic: dpTopic._id,
      difficulty: 'hard',
      isActive: true,
    },
    {
      title: 'Draft Question',
      slug: 'draft-question',
      description: 'Should not appear when inactive.',
      topic: dpTopic._id,
      difficulty: 'easy',
      isActive: false,
    },
  ]);

  const now = new Date();
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  // User A: 2 solved (Two Sum, Invert Binary Tree), 1 attempted (Maximum Subarray), 1 bookmark, 1 submission, 2 activities
  await UserProgress.create([
    { user: userIdA, question: qTwoSum._id, status: 'solved', solvedAt: yesterday, attempts: 1 },
    { user: userIdA, question: qInvertTree._id, status: 'solved', solvedAt: now, attempts: 2 },
    { user: userIdA, question: qMaxSub._id, status: 'attempted', attempts: 1 },
  ]);
  await Bookmarks.create({ user: userIdA, itemType: 'question', itemId: qClimbStairs._id });
  await Submissions.create({
    user: userIdA,
    question: qTwoSum._id,
    language: 'javascript',
    code: 'return [0,1];',
    status: 'accepted',
  });
  await Activities.create([
    { user: userIdA, type: 'solved', referenceId: qTwoSum._id, createdAt: yesterday },
    { user: userIdA, type: 'bookmarked', referenceId: qClimbStairs._id, createdAt: now },
  ]);

  // User B: 1 solved (Maximum Subarray), 1 bookmark, 1 activity (must not bleed into User A)
  await UserProgress.create({ user: userIdB, question: qMaxSub._id, status: 'solved', solvedAt: now, attempts: 1 });
  await Bookmarks.create({ user: userIdB, itemType: 'topic', itemId: dpTopic._id });
  await Activities.create({ user: userIdB, type: 'solved', referenceId: qMaxSub._id, createdAt: now });

  const dashA = await request(app)
    .get('/api/v1/dashboard')
    .set('Authorization', `Bearer ${tokenA}`)
    .expect(200);

  const dataA = dashA.body.data;
  assert.equal(dataA.stats.totalQuestions, 4);
  assert.equal(dataA.stats.solvedCount, 2);
  assert.equal(dataA.stats.attemptedCount, 1);
  assert.equal(dataA.stats.completionRate, 50);
  assert.equal(dataA.stats.bookmarksCount, 1);
  assert.equal(dataA.stats.submissionsCount, 1);
  assert.equal(dataA.stats.currentStreak, 2);
  assert.equal(dataA.stats.longestStreak, 2);
  assert.deepEqual(dataA.stats.difficultyBreakdown, {
    easy: { solved: 2, total: 2 },
    medium: { solved: 0, total: 1 },
    hard: { solved: 0, total: 1 },
  });

  // Topic progress check
  const arraysProg = dataA.progress.topics.find((t) => t.slug === 'arrays');
  assert.equal(arraysProg.totalQuestions, 2);
  assert.equal(arraysProg.solvedCount, 1);
  assert.equal(arraysProg.attemptedCount, 1);
  assert.equal(arraysProg.percentage, 50);

  // Recent activities: isolated to User A, newest first, enriched with title/slug
  assert.equal(dataA.recentActivities.length, 2);
  assert.equal(dataA.recentActivities[0].type, 'bookmarked');
  assert.equal(dataA.recentActivities[0].slug, 'climbing-stairs');
  assert.equal(dataA.recentActivities[1].type, 'solved');
  assert.equal(dataA.recentActivities[1].slug, 'two-sum');

  // Recommendations: excludes solved (Two Sum, Invert Binary Tree) and inactive (Draft Question),
  // prioritizes attempted (Maximum Subarray) first, and never exposes testCases.
  const recSlugs = dataA.recommendations.questions.map((q) => q.slug);
  assert.deepEqual(recSlugs, ['maximum-subarray', 'climbing-stairs']);
  assert.equal(dataA.recommendations.questions[0].isAttempted, true);
  assert.equal(dataA.recommendations.questions[0].testCases, undefined);
  assert.equal(recSlugs.includes(qHiddenInactive.slug), false);

  // Recommended topics exclude Trees (already 1/1 solved) and put Arrays (started) first
  assert.deepEqual(
    dataA.recommendations.topics.map((t) => t.slug),
    ['arrays', 'dynamic-programming'],
  );

  // Verify User B isolation
  const dashB = await request(app)
    .get('/api/v1/dashboard')
    .set('Authorization', `Bearer ${tokenB}`)
    .expect(200);
  const dataB = dashB.body.data;
  assert.equal(dataB.stats.solvedCount, 1);
  assert.equal(dataB.stats.attemptedCount, 0);
  assert.equal(dataB.stats.bookmarksCount, 1);
  assert.equal(dataB.stats.submissionsCount, 0);
  assert.equal(dataB.recentActivities.length, 1);
  assert.equal(dataB.recentActivities[0].slug, 'maximum-subarray');
});

test('GET /api/v1/activities supports pagination, type filter, and user isolation', async () => {
  const res = await request(app)
    .get('/api/v1/activities?page=1&limit=1&type=solved')
    .set('Authorization', `Bearer ${tokenA}`)
    .expect(200);

  assert.equal(res.body.success, true);
  assert.equal(res.body.data.items.length, 1);
  assert.equal(res.body.data.items[0].type, 'solved');
  assert.deepEqual(res.body.data.pagination, {
    page: 1,
    limit: 1,
    total: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  });
});

test('Dashboard integrates roadmap progress and mock interview metrics with strict user isolation', async () => {
  const topic = await Topics.findOne({ slug: 'arrays' }).lean();
  const roadmap = await Roadmaps.create({
    title: 'DSA Sprint Track',
    slug: 'dsa-sprint-track',
    description: 'Sprint through core array patterns.',
    isPublic: true,
    order: 0,
  });
  const task = await RoadmapTasks.create({
    roadmap: roadmap._id,
    title: 'Complete Arrays Module',
    type: 'topic',
    itemId: topic._id,
    order: 0,
    isRequired: true,
  });

  await request(app)
    .post(`/api/v1/roadmaps/${roadmap.slug}/tasks/${task._id}/toggle`)
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ completed: true })
    .expect(200);

  const mockCreate = await request(app)
    .post('/api/v1/mock-interviews')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({
      title: 'Backend Mock Round',
      role: 'SDE-1',
      interviewType: 'dsa',
      difficulty: 'medium',
      prompts: ['Explain binary search invariants.'],
    })
    .expect(201);

  const mockId = mockCreate.body.data.interview.id;
  await request(app)
    .post(`/api/v1/mock-interviews/${mockId}/complete`)
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ rating: 5, feedback: 'Strong algorithmic reasoning.' })
    .expect(200);

  const dashA = await request(app)
    .get('/api/v1/dashboard')
    .set('Authorization', `Bearer ${tokenA}`)
    .expect(200);

  assert.equal(dashA.body.data.roadmaps.totalRoadmaps, 1);
  assert.equal(dashA.body.data.roadmaps.completedRoadmaps, 1);
  assert.equal(dashA.body.data.roadmaps.totalTasks, 1);
  assert.equal(dashA.body.data.roadmaps.completedTasks, 1);
  assert.equal(dashA.body.data.roadmaps.overallPercentage, 100);

  assert.equal(dashA.body.data.mockInterviews.totalInterviews, 1);
  assert.equal(dashA.body.data.mockInterviews.completedCount, 1);
  assert.equal(dashA.body.data.mockInterviews.averageRating, 5);
  assert.equal(dashA.body.data.mockInterviews.recent[0].title, 'Backend Mock Round');

  const activityTypes = dashA.body.data.recentActivities.map((a) => a.type);
  assert.equal(activityTypes.includes('roadmap-completed'), true);
  assert.equal(activityTypes.includes('mock-completed'), true);

  const roadmapActivity = dashA.body.data.recentActivities.find((a) => a.type === 'roadmap-completed');
  assert.equal(roadmapActivity.slug, 'dsa-sprint-track');
  assert.equal(roadmapActivity.title, 'DSA Sprint Track');

  // Ensure User B stays isolated from User A's completions and mock interviews
  const dashB = await request(app)
    .get('/api/v1/dashboard')
    .set('Authorization', `Bearer ${tokenB}`)
    .expect(200);

  assert.equal(dashB.body.data.roadmaps.totalRoadmaps, 1);
  assert.equal(dashB.body.data.roadmaps.completedRoadmaps, 0);
  assert.equal(dashB.body.data.roadmaps.completedTasks, 0);
  assert.equal(dashB.body.data.mockInterviews.totalInterviews, 0);
  assert.equal(dashB.body.data.mockInterviews.completedCount, 0);

  // Clean up Phase 12 docs created at test end if needed
  await MockInterviews.deleteMany({ _id: mockId });
});
