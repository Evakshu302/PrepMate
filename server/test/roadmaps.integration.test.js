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
const { Activities, MCQs, Questions, RoadmapProgress, RoadmapTasks, Subjects, Topics, User } = await import(
  '../src/models/index.js'
);

let mongoServer;
let app;
let tokenAdmin;
let tokenA;
let userIdA;
let tokenB;
let topicDoc;
let subjectDoc;
let questionDoc;
let mcqDoc;

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = createApp();

  const resAdmin = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Admin Roadmap', email: 'admin.roadmap@example.com', password: 'StrongPass1' })
    .expect(201);
  await User.updateOne({ _id: resAdmin.body.data.user.id }, { $set: { role: 'admin' } });
  const loginAdmin = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'admin.roadmap@example.com', password: 'StrongPass1' })
    .expect(200);
  tokenAdmin = loginAdmin.body.data.accessToken;

  const resA = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Alice Roadmap', email: 'alice.roadmap@example.com', password: 'StrongPass1' })
    .expect(201);
  tokenA = resA.body.data.accessToken;
  userIdA = resA.body.data.user.id;

  const resB = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Bob Roadmap', email: 'bob.roadmap@example.com', password: 'StrongPass1' })
    .expect(201);
  tokenB = resB.body.data.accessToken;

  topicDoc = await Topics.create({ name: 'Dynamic Programming', slug: 'dp-roadmap' });
  subjectDoc = await Subjects.create({ name: 'DBMS', slug: 'dbms-roadmap' });
  questionDoc = await Questions.create({
    title: 'Climbing Stairs',
    slug: 'climbing-stairs-roadmap',
    description: 'Count distinct ways to climb n stairs.',
    topic: topicDoc._id,
    difficulty: 'easy',
    testCases: [{ input: 'hidden-dp-input', expectedOutput: 'hidden-dp-out', isHidden: true }],
    isActive: true,
  });
  mcqDoc = await MCQs.create({
    subject: subjectDoc._id,
    question: 'Which normal form removes transitive dependencies?',
    options: ['1NF', '2NF', '3NF', 'BCNF'],
    correctOptionIndex: 2,
    explanation: 'Hidden MCQ explanation',
    difficulty: 'easy',
  });
});

after(async () => {
  await mongoose.disconnect();
  await mongoServer?.stop();
});

test('Roadmaps endpoints require authentication', async () => {
  await request(app).get('/api/v1/roadmaps').expect(401);
  await request(app).get('/api/v1/roadmaps/sde-sheet').expect(401);
  await request(app).post('/api/v1/roadmaps').send({ title: 'Unauthorized' }).expect(401);
  await request(app)
    .post(`/api/v1/roadmaps/sde-sheet/tasks/${new mongoose.Types.ObjectId()}/toggle`)
    .expect(401);
});

test('Public placement roadmap creation (admin), safe polymorphic hydration, and per-user isolated task tracking', async () => {
  // Non-admin cannot create a public roadmap
  await request(app)
    .post('/api/v1/roadmaps')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ title: 'Forbidden Public', isPublic: true })
    .expect(403);

  // Admin creates public roadmap
  const createRes = await request(app)
    .post('/api/v1/roadmaps')
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .send({
      title: 'Placement Prep 60-Day Track',
      description: 'Structured DSA + Core CS preparation track.',
      isPublic: true,
      order: 1,
    })
    .expect(201);

  const publicRoadmap = createRes.body.data.roadmap;
  assert.equal(publicRoadmap.slug, 'placement-prep-60-day-track');
  assert.equal(publicRoadmap.isPublic, true);

  // Admin adds tasks across topic, question, subject, mcq
  const t1Res = await request(app)
    .post(`/api/v1/roadmaps/${publicRoadmap.id}/tasks`)
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .send({ title: 'Learn DP fundamentals', type: 'topic', itemId: topicDoc._id.toString(), isRequired: true })
    .expect(201);

  const t2Res = await request(app)
    .post(`/api/v1/roadmaps/${publicRoadmap.id}/tasks`)
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .send({ title: 'Solve Climbing Stairs', type: 'question', itemId: questionDoc._id.toString(), isRequired: true })
    .expect(201);

  await request(app)
    .post(`/api/v1/roadmaps/${publicRoadmap.id}/tasks`)
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .send({ title: 'Review DBMS Normal Forms MCQ', type: 'mcq', itemId: mcqDoc._id.toString(), isRequired: false })
    .expect(201);

  // Duplicate order fails with 409
  await request(app)
    .post(`/api/v1/roadmaps/${publicRoadmap.id}/tasks`)
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .send({
      title: 'Duplicate Order Task',
      type: 'subject',
      itemId: subjectDoc._id.toString(),
      order: 0,
    })
    .expect(409);

  // Non-admin cannot modify public roadmap tasks
  await request(app)
    .post(`/api/v1/roadmaps/${publicRoadmap.id}/tasks`)
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ title: 'Hack Task', type: 'subject', itemId: subjectDoc._id.toString() })
    .expect(403);

  // Fetch roadmap detail and assert zero secret leakage
  const detailA = await request(app)
    .get(`/api/v1/roadmaps/${publicRoadmap.slug}`)
    .set('Authorization', `Bearer ${tokenA}`)
    .expect(200);

  const payloadStr = JSON.stringify(detailA.body.data);
  assert.equal(payloadStr.includes('hidden-dp-input'), false);
  assert.equal(payloadStr.includes('hidden-dp-out'), false);
  assert.equal(payloadStr.includes('Hidden MCQ explanation'), false);
  assert.equal(payloadStr.includes('correctOptionIndex'), false);
  assert.equal(detailA.body.data.tasks.length, 3);
  assert.equal(detailA.body.data.roadmap.progress.percentage, 0);

  // User A completes both required tasks
  const toggle1 = await request(app)
    .post(`/api/v1/roadmaps/${publicRoadmap.slug}/tasks/${t1Res.body.data.task.id}/toggle`)
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ completed: true })
    .expect(200);
  assert.equal(toggle1.body.data.isCompleted, true);
  assert.equal(toggle1.body.data.progress.completedTasks, 1);
  assert.equal(toggle1.body.data.progress.isCompleted, false);

  const toggle2 = await request(app)
    .post(`/api/v1/roadmaps/${publicRoadmap.slug}/tasks/${t2Res.body.data.task.id}/toggle`)
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ completed: true })
    .expect(200);
  assert.equal(toggle2.body.data.progress.completedRequiredTasks, 2);
  assert.equal(toggle2.body.data.progress.isCompleted, true);

  // Roadmap completion logged once in Activities
  const completedActivities = await Activities.find({
    user: userIdA,
    type: 'roadmap-completed',
    referenceId: publicRoadmap.id,
  }).lean();
  assert.equal(completedActivities.length, 1);

  // User B still sees 0% completed on the exact same public roadmap
  const detailB = await request(app)
    .get(`/api/v1/roadmaps/${publicRoadmap.slug}`)
    .set('Authorization', `Bearer ${tokenB}`)
    .expect(200);
  assert.equal(detailB.body.data.roadmap.progress.completedTasks, 0);
  assert.equal(detailB.body.data.roadmap.progress.isCompleted, false);
});

test('Personal private roadmap isolation and cascading deletion', async () => {
  const createPrivate = await request(app)
    .post('/api/v1/roadmaps')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ title: 'Alice Custom Target', description: 'Personal weekend plan' })
    .expect(201);

  const privateRoadmap = createPrivate.body.data.roadmap;
  assert.equal(privateRoadmap.isPublic, false);

  const addedTask = await request(app)
    .post(`/api/v1/roadmaps/${privateRoadmap.id}/tasks`)
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ title: 'DBMS Review', type: 'subject', itemId: subjectDoc._id.toString() })
    .expect(201);

  await request(app)
    .post(`/api/v1/roadmaps/${privateRoadmap.slug}/tasks/${addedTask.body.data.task.id}/toggle`)
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ completed: true })
    .expect(200);

  // User B cannot view, toggle, edit, or delete User A's private roadmap
  const listB = await request(app)
    .get('/api/v1/roadmaps')
    .set('Authorization', `Bearer ${tokenB}`)
    .expect(200);
  assert.equal(listB.body.data.items.some((r) => r.id === privateRoadmap.id), false);

  await request(app)
    .get(`/api/v1/roadmaps/${privateRoadmap.slug}`)
    .set('Authorization', `Bearer ${tokenB}`)
    .expect(403);

  await request(app)
    .post(`/api/v1/roadmaps/${privateRoadmap.slug}/tasks/${addedTask.body.data.task.id}/toggle`)
    .set('Authorization', `Bearer ${tokenB}`)
    .send({ completed: true })
    .expect(403);

  await request(app)
    .delete(`/api/v1/roadmaps/${privateRoadmap.id}`)
    .set('Authorization', `Bearer ${tokenB}`)
    .expect(403);

  // Owner deletes private roadmap -> cascades tasks & progress
  await request(app)
    .delete(`/api/v1/roadmaps/${privateRoadmap.id}`)
    .set('Authorization', `Bearer ${tokenA}`)
    .expect(200);

  const orphanTasks = await RoadmapTasks.countDocuments({ roadmap: privateRoadmap.id });
  const orphanProgress = await RoadmapProgress.countDocuments({ roadmap: privateRoadmap.id });
  assert.equal(orphanTasks, 0);
  assert.equal(orphanProgress, 0);
});
