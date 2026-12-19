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
const models = await import('../src/models/index.js');
const { mongoSanitize, sanitizeValue } = await import('../src/middleware/sanitize.js');
const { parsePagination, buildPaginationMeta, escapeRegex } = await import('../src/utils/pagination.js');

const {
  User,
  Topics,
  Questions,
  Submissions,
  UserProgress,
  Bookmarks,
  Subjects,
  MCQs,
  Companies,
  InterviewExperiences,
  Roadmaps,
  RoadmapTasks,
  MockInterviews,
  Activities,
  Notifications,
} = models;

let mongoServer;
let app;
let testUser;
let adminUser;

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await Promise.all(Object.values(models).filter((m) => typeof m?.syncIndexes === 'function').map((m) => m.syncIndexes()));
  app = createApp();

  testUser = await User.create({
    name: 'Student Tester',
    email: 'student.models@example.com',
    passwordHash: 'StrongPass1',
    skills: ['JavaScript', 'DSA'],
  });
  adminUser = await User.create({
    name: 'Admin Tester',
    email: 'admin.models@example.com',
    passwordHash: 'StrongPass1',
    role: 'admin',
  });
});

after(async () => {
  await mongoose.disconnect();
  await mongoServer?.stop();
});

test('Questions hides testCases by default and strips them in toJSON', async () => {
  const topic = await Topics.create({ name: 'Arrays', slug: 'arrays', order: 1 });
  const question = await Questions.create({
    title: 'Two Sum',
    slug: 'two-sum',
    description: 'Find two numbers that add up to target.',
    topic: topic._id,
    difficulty: 'easy',
    examples: [{ input: '[2,7,11,15], 9', output: '[0,1]' }],
    testCases: [{ input: '[3,2,4], 6', expectedOutput: '[1,2]', isHidden: true }],
    createdBy: adminUser._id,
  });

  const publicDoc = await Questions.findById(question._id).populate('createdBy', 'name role');
  assert.equal(publicDoc.testCases, undefined);
  assert.equal(publicDoc.createdBy.name, 'Admin Tester');

  const withHidden = await Questions.findById(question._id).select('+testCases');
  assert.equal(withHidden.testCases.length, 1);
  assert.equal(withHidden.testCases[0].expectedOutput, '[1,2]');
  assert.equal(withHidden.toJSON().testCases, undefined);
});

test('All User references populate cleanly and polymorphic virtuals resolve targets', async () => {
  const topic = await Topics.findOne({ slug: 'arrays' });
  const question = await Questions.findOne({ slug: 'two-sum' });

  const submission = await Submissions.create({
    user: testUser._id,
    question: question._id,
    language: 'JavaScript',
    code: 'function solve() { return [0, 1]; }',
    status: 'accepted',
    executionTime: 12,
    memoryUsed: 1024,
    testCasesPassed: 1,
    totalTestCases: 1,
  });

  const progress = await UserProgress.create({
    user: testUser._id,
    question: question._id,
    status: 'solved',
    attempts: 1,
    bestSubmission: submission._id,
  });

  const bookmark = await Bookmarks.create({
    user: testUser._id,
    itemType: 'question',
    itemId: question._id,
  });

  const subject = await Subjects.create({ name: 'Operating Systems', slug: 'operating-systems', order: 1 });
  const mcq = await MCQs.create({
    subject: subject._id,
    question: 'Which scheduling algorithm can cause starvation?',
    options: ['FCFS', 'Round Robin', 'SJF', 'FIFO'],
    correctOptionIndex: 2,
    difficulty: 'medium',
  });

  const company = await Companies.create({
    name: 'Acme Tech',
    slug: 'acme-tech',
    website: 'https://acme.example.com',
  });
  const experience = await InterviewExperiences.create({
    company: company._id,
    title: 'SDE Intern Interview',
    role: 'SDE Intern',
    experience: 'Two rounds of DSA and CS fundamentals.',
    author: testUser._id,
    status: 'approved',
  });

  const roadmap = await Roadmaps.create({
    title: 'Placement DSA',
    slug: 'placement-dsa',
    createdBy: adminUser._id,
  });
  const task = await RoadmapTasks.create({
    roadmap: roadmap._id,
    title: 'Master Arrays',
    type: 'topic',
    itemId: topic._id,
    order: 1,
  });

  const mock = await MockInterviews.create({
    user: testUser._id,
    interviewer: adminUser._id,
    status: 'scheduled',
    duration: 45,
    rating: 5,
  });

  const activity = await Activities.create({
    user: testUser._id,
    type: 'solved',
    referenceId: question._id,
  });

  const notification = await Notifications.create({
    user: testUser._id,
    title: 'Welcome',
    message: 'Your account is ready.',
  });

  const populatedSubmission = await Submissions.findById(submission._id).populate('user', 'email');
  const populatedProgress = await UserProgress.findById(progress._id).populate('user', 'email');
  const populatedBookmark = await Bookmarks.findById(bookmark._id).populate('user', 'email').populate('item');
  const populatedExp = await InterviewExperiences.findById(experience._id).populate('author', 'email');
  const populatedRoadmap = await Roadmaps.findById(roadmap._id).populate('createdBy', 'email');
  const populatedTask = await RoadmapTasks.findById(task._id).populate('item');
  const populatedMock = await MockInterviews.findById(mock._id)
    .populate('user', 'email')
    .populate('interviewer', 'email');
  const populatedActivity = await Activities.findById(activity._id).populate('user', 'email');
  const populatedNotification = await Notifications.findById(notification._id).populate('user', 'email');

  assert.equal(populatedSubmission.user.email, testUser.email);
  assert.equal(populatedProgress.user.email, testUser.email);
  assert.equal(populatedBookmark.user.email, testUser.email);
  assert.equal(populatedBookmark.item.slug, 'two-sum');
  assert.equal(populatedExp.author.email, testUser.email);
  assert.equal(populatedRoadmap.createdBy.email, adminUser.email);
  assert.equal(populatedTask.item.slug, 'arrays');
  assert.equal(populatedMock.user.email, testUser.email);
  assert.equal(populatedMock.interviewer.email, adminUser.email);
  assert.equal(populatedActivity.user.email, testUser.email);
  assert.equal(populatedNotification.user.email, testUser.email);
  assert.ok(mcq._id);
});

test('Models enforce schema validation and compound unique indexes', async () => {
  const subject = await Subjects.findOne({ slug: 'operating-systems' });
  const question = await Questions.findOne({ slug: 'two-sum' });

  await assert.rejects(
    MCQs.create({
      subject: subject._id,
      question: 'Invalid MCQ',
      options: ['Only one'],
      correctOptionIndex: 0,
    }),
    /ValidationError/,
  );

  await assert.rejects(
    Companies.create({ name: 'Bad URL Co', slug: 'bad-url-co', website: 'not-a-url' }),
    /ValidationError/,
  );

  await assert.rejects(
    MockInterviews.create({ user: testUser._id, duration: 2, rating: 6 }),
    /ValidationError/,
  );

  await assert.rejects(
    UserProgress.create({ user: testUser._id, question: question._id, status: 'attempted' }),
    (err) => err.code === 11000,
  );

  await assert.rejects(
    Bookmarks.create({ user: testUser._id, itemType: 'question', itemId: question._id }),
    (err) => err.code === 11000,
  );
});

test('Sanitization middleware strips NoSQL operators and dot-notation keys', () => {
  const cleaned = sanitizeValue({
    email: 'user@example.com',
    $where: '1 === 1',
    nested: { $gt: '', 'profile.role': 'admin', safe: 'ok' },
    list: [{ $ne: null, keep: 1 }],
  });

  assert.deepEqual(cleaned, {
    email: 'user@example.com',
    nested: { safe: 'ok' },
    list: [{ keep: 1 }],
  });

  const req = {
    body: { $or: [{ a: 1 }], name: 'Test' },
    query: { 'a.b': '1', page: '2' },
    params: { $id: 'bad', slug: 'two-sum' },
  };
  let called = false;
  mongoSanitize()(req, {}, () => {
    called = true;
  });

  assert.equal(called, true);
  assert.deepEqual(req.body, { name: 'Test' });
  assert.deepEqual(req.query, { page: '2' });
  assert.deepEqual(req.params, { slug: 'two-sum' });
});

test('Pagination helpers clamp limits, whitelist sort fields, and build metadata', () => {
  const parsed = parsePagination(
    { page: '2', limit: '500', sort: '-difficulty,invalidField', search: '  binary search  ' },
    { defaultLimit: 20, maxLimit: 100, allowedSortFields: ['difficulty', 'createdAt'], defaultSort: '-createdAt' },
  );

  assert.deepEqual(parsed, {
    page: 2,
    limit: 100,
    skip: 100,
    sort: '-difficulty',
    search: 'binary search',
  });

  assert.equal(escapeRegex('c++ (dp)?'), 'c\\+\\+ \\(dp\\)\\?');
  assert.deepEqual(buildPaginationMeta({ page: 2, limit: 20, total: 45 }), {
    page: 2,
    limit: 20,
    total: 45,
    totalPages: 3,
    hasNextPage: true,
    hasPrevPage: true,
  });
});

test('GET /api/v1/health responds with ok and rate-limit headers', async () => {
  const res = await request(app).get('/api/v1/health').expect(200);
  assert.equal(res.body.success, true);
  assert.ok(res.headers['ratelimit-limit']);
});
