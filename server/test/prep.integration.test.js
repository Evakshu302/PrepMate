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
const { MCQs, Questions, User, UserProgress } = await import('../src/models/index.js');

let mongoServer;
let app;
let studentToken;
let studentId;
let adminToken;

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = createApp();

  const studentRes = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Student Prep', email: 'student.prep@example.com', password: 'StrongPass1' })
    .expect(201);
  studentToken = studentRes.body.data.accessToken;
  studentId = studentRes.body.data.user.id;

  await request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Admin Prep', email: 'admin.prep@example.com', password: 'StrongPass1' })
    .expect(201);
  await User.updateOne({ email: 'admin.prep@example.com' }, { $set: { role: 'admin' } });
  const adminLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'admin.prep@example.com', password: 'StrongPass1' })
    .expect(200);
  adminToken = adminLogin.body.data.accessToken;
});

after(async () => {
  await mongoose.disconnect();
  await mongoServer?.stop();
});

test('Topics, Questions, and Subjects mutations require admin role', async () => {
  await request(app).post('/api/v1/topics').send({ name: 'Arrays' }).expect(401);
  await request(app).post('/api/v1/questions').send({ title: 'X' }).expect(401);
  await request(app).post('/api/v1/subjects').send({ name: 'OS' }).expect(401);

  await request(app)
    .post('/api/v1/topics')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ name: 'Arrays' })
    .expect(403);
  await request(app)
    .post('/api/v1/questions')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ title: 'Two Sum' })
    .expect(403);
  await request(app)
    .post('/api/v1/subjects')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ name: 'Operating Systems' })
    .expect(403);
});

test('Topics CRUD supports hierarchy, question counts, search, and safe deletion', async () => {
  const parentRes = await request(app)
    .post('/api/v1/topics')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'Data Structures', description: 'Core data structures', order: 1 })
    .expect(201);
  const parentTopic = parentRes.body.data.topic;
  assert.equal(parentTopic.slug, 'data-structures');

  // Duplicate slug rejected
  await request(app)
    .post('/api/v1/topics')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'Data Structures' })
    .expect(409);

  const childRes = await request(app)
    .post('/api/v1/topics')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'Arrays & Hashing', slug: 'arrays-hashing', parentTopic: parentTopic.id, order: 2 })
    .expect(201);
  const childTopic = childRes.body.data.topic;
  assert.equal(childTopic.parentTopic.slug, 'data-structures');

  // Cannot delete parent while child exists
  await request(app)
    .delete(`/api/v1/topics/${parentTopic.id}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .expect(409);

  const listRes = await request(app).get('/api/v1/topics?search=arrays').expect(200);
  assert.equal(listRes.body.data.items.length, 1);
  assert.equal(listRes.body.data.items[0].slug, 'arrays-hashing');

  const detailRes = await request(app).get('/api/v1/topics/data-structures').expect(200);
  assert.equal(detailRes.body.data.topic.subtopics.length, 1);

  const updatedRes = await request(app)
    .put(`/api/v1/topics/${childTopic.id}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ description: 'Arrays and hash maps' })
    .expect(200);
  assert.equal(updatedRes.body.data.topic.description, 'Arrays and hash maps');

  // Create and delete a temporary leaf topic cleanly
  const tempRes = await request(app)
    .post('/api/v1/topics')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'Temp Topic', order: 99 })
    .expect(201);
  await request(app)
    .delete(`/api/v1/topics/${tempRes.body.data.topic.id}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .expect(200);
});

test('Questions APIs support filtering, search, pagination, userStatus, and never expose hidden testCases', async () => {
  const topicRes = await request(app).get('/api/v1/topics/arrays-hashing').expect(200);
  const arraysId = topicRes.body.data.topic.id;

  const secretPayload = 'SECRET_HIDDEN_INPUT_XYZ';
  const createRes = await request(app)
    .post('/api/v1/questions')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      title: 'Two Sum',
      description: 'Return indices of two numbers that add up to target.',
      topic: arraysId,
      difficulty: 'easy',
      companies: ['Amazon', 'Google'],
      tags: ['arrays', 'hash-map'],
      constraints: '2 <= nums.length <= 10^4',
      examples: [{ input: 'nums = [2,7,11,15], target = 9', output: '[0,1]' }],
      hints: ['Use a hash map for O(n) lookup.'],
      testCases: [{ input: secretPayload, expectedOutput: 'SECRET_OUT', isHidden: true }],
    })
    .expect(201);

  assert.equal(createRes.body.data.question.testCases, undefined);
  assert.equal(JSON.stringify(createRes.body).includes(secretPayload), false);

  await request(app)
    .post('/api/v1/questions')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      title: 'Subarray Sum Equals K',
      description: 'Count subarrays summing to k.',
      topic: arraysId,
      difficulty: 'medium',
      companies: ['Meta'],
      tags: ['prefix-sum'],
      testCases: [{ input: 'HIDDEN_2', expectedOutput: '2', isHidden: true }],
    })
    .expect(201);

  const inactiveRes = await request(app)
    .post('/api/v1/questions')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      title: 'Internal Draft Problem',
      description: 'Not published yet.',
      topic: arraysId,
      difficulty: 'hard',
      isActive: false,
    })
    .expect(201);
  const inactiveId = inactiveRes.body.data.question.id;

  // Verify testCases ARE persisted in DB when explicitly selected
  const dbQuestion = await Questions.findOne({ slug: 'two-sum' }).select('+testCases');
  assert.equal(dbQuestion.testCases.length, 1);
  assert.equal(dbQuestion.testCases[0].input, secretPayload);

  // Public list hides inactive questions and never leaks testCases
  const listAll = await request(app).get('/api/v1/questions').expect(200);
  assert.equal(listAll.body.data.items.length, 2);
  assert.equal(JSON.stringify(listAll.body).includes(secretPayload), false);

  // Filtering by difficulty, topic slug, company, and search
  const easyOnly = await request(app).get('/api/v1/questions?difficulty=easy&topic=arrays-hashing').expect(200);
  assert.equal(easyOnly.body.data.items.length, 1);
  assert.equal(easyOnly.body.data.items[0].slug, 'two-sum');

  const byCompany = await request(app).get('/api/v1/questions?company=meta&search=subarray').expect(200);
  assert.equal(byCompany.body.data.items.length, 1);
  assert.equal(byCompany.body.data.items[0].slug, 'subarray-sum-equals-k');

  // Pagination check
  const paged = await request(app).get('/api/v1/questions?page=1&limit=1&sort=title').expect(200);
  assert.equal(paged.body.data.items.length, 1);
  assert.equal(paged.body.data.pagination.total, 2);
  assert.equal(paged.body.data.pagination.totalPages, 2);
  assert.equal(paged.body.data.pagination.hasNextPage, true);

  // Student progress attaches userStatus when authenticated
  await UserProgress.create({
    user: studentId,
    question: dbQuestion._id,
    status: 'solved',
    solvedAt: new Date(),
    attempts: 1,
  });

  const authDetail = await request(app)
    .get('/api/v1/questions/two-sum')
    .set('Authorization', `Bearer ${studentToken}`)
    .expect(200);
  assert.equal(authDetail.body.data.question.userStatus, 'solved');
  assert.equal(authDetail.body.data.question.testCases, undefined);
  assert.equal(JSON.stringify(authDetail.body).includes(secretPayload), false);

  // Public cannot view inactive question; admin can list with includeInactive=true
  await request(app).get('/api/v1/questions/internal-draft-problem').expect(404);
  const adminList = await request(app)
    .get('/api/v1/questions?includeInactive=true')
    .set('Authorization', `Bearer ${adminToken}`)
    .expect(200);
  assert.equal(adminList.body.data.items.length, 3);

  // Admin update & delete
  const updateRes = await request(app)
    .put(`/api/v1/questions/${dbQuestion._id}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ difficulty: 'medium' })
    .expect(200);
  assert.equal(updateRes.body.data.question.difficulty, 'medium');
  assert.equal(updateRes.body.data.question.testCases, undefined);

  await request(app)
    .delete(`/api/v1/questions/${inactiveId}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .expect(200);

  // Topic cannot be deleted while active questions reference it
  await request(app)
    .delete(`/api/v1/topics/${arraysId}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .expect(409);
});

test('Subjects APIs support listing, search, MCQ counts, and admin CRUD', async () => {
  const osRes = await request(app)
    .post('/api/v1/subjects')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'Operating Systems', description: 'Processes, threads, scheduling, memory', order: 1 })
    .expect(201);
  const osSubject = osRes.body.data.subject;
  assert.equal(osSubject.slug, 'operating-systems');

  await MCQs.create({
    subject: osSubject.id,
    question: 'What is a semaphore?',
    options: ['Lock', 'Synchronization primitive', 'Scheduler', 'Cache line'],
    correctOptionIndex: 1,
    difficulty: 'easy',
  });

  await request(app)
    .post('/api/v1/subjects')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'Database Management Systems', slug: 'dbms', description: 'SQL, normalization, ACID', order: 2 })
    .expect(201);

  const listRes = await request(app).get('/api/v1/subjects?search=operating').expect(200);
  assert.equal(listRes.body.data.items.length, 1);
  assert.equal(listRes.body.data.items[0].mcqCount, 1);

  const detailRes = await request(app).get('/api/v1/subjects/operating-systems').expect(200);
  assert.equal(detailRes.body.data.subject.mcqCount, 1);

  await request(app).get('/api/v1/subjects/non-existent-subject').expect(404);

  // Cannot delete subject with linked MCQs
  await request(app)
    .delete(`/api/v1/subjects/${osSubject.id}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .expect(409);

  // Update & delete unused subject
  const dbmsDetail = await request(app).get('/api/v1/subjects/dbms').expect(200);
  const dbmsId = dbmsDetail.body.data.subject.id;

  const updRes = await request(app)
    .put(`/api/v1/subjects/${dbmsId}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ description: 'SQL, indexing, transactions, concurrency' })
    .expect(200);
  assert.equal(updRes.body.data.subject.description, 'SQL, indexing, transactions, concurrency');

  await request(app)
    .delete(`/api/v1/subjects/${dbmsId}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .expect(200);
});
