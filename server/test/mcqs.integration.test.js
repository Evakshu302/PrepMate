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
const { Subjects, Topics, User } = await import('../src/models/index.js');

let mongoServer;
let app;
let studentToken;
let otherToken;
let adminToken;
let osSubject;
let dbmsSubject;
let osTopic;
let mcqIds = [];

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = createApp();

  const resA = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Quiz Student', email: 'quiz.student@example.com', password: 'StrongPass1' })
    .expect(201);
  studentToken = resA.body.data.accessToken;

  const resB = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Other Student', email: 'quiz.other@example.com', password: 'StrongPass1' })
    .expect(201);
  otherToken = resB.body.data.accessToken;

  await request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Quiz Admin', email: 'quiz.admin@example.com', password: 'StrongPass1' })
    .expect(201);
  await User.updateOne({ email: 'quiz.admin@example.com' }, { $set: { role: 'admin' } });
  const adminLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'quiz.admin@example.com', password: 'StrongPass1' })
    .expect(200);
  adminToken = adminLogin.body.data.accessToken;

  [osSubject, dbmsSubject] = await Subjects.create([
    { name: 'Operating Systems', slug: 'operating-systems', order: 1 },
    { name: 'DBMS', slug: 'dbms', order: 2 },
  ]);
  osTopic = await Topics.create({ name: 'Scheduling', slug: 'scheduling', order: 1 });
});

after(async () => {
  await mongoose.disconnect();
  await mongoServer?.stop();
});

test('MCQ mutations require admin role and validate fields', async () => {
  await request(app).post('/api/v1/mcqs').send({}).expect(401);
  await request(app)
    .post('/api/v1/mcqs')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ subject: osSubject._id.toString() })
    .expect(403);

  await request(app)
    .post('/api/v1/mcqs')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      subject: osSubject._id.toString(),
      question: 'Invalid options count',
      options: ['A', 'B'],
      correctOptionIndex: 0,
    })
    .expect(400);
});

test('MCQs listing, filtering, pagination, and answer hiding work securely', async () => {
  const m1 = await request(app)
    .post('/api/v1/mcqs')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      subject: osSubject._id.toString(),
      topic: osTopic._id.toString(),
      question: 'Which CPU scheduling algorithm minimizes average waiting time?',
      options: ['FCFS', 'SJF', 'Round Robin', 'Multilevel Queue'],
      correctOptionIndex: 1,
      explanation: 'Shortest Job First (SJF) is provably optimal for average waiting time.',
      difficulty: 'medium',
    })
    .expect(201);

  const m2 = await request(app)
    .post('/api/v1/mcqs')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      subject: osSubject._id.toString(),
      question: 'What is thrashing in virtual memory?',
      options: ['High CPU idle time', 'Excessive paging', 'Deadlock', 'Stack overflow'],
      correctOptionIndex: 1,
      explanation: 'Thrashing occurs when the system spends more time paging than executing.',
      difficulty: 'easy',
    })
    .expect(201);

  const m3 = await request(app)
    .post('/api/v1/mcqs')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      subject: dbmsSubject._id.toString(),
      question: 'Which normal form eliminates transitive dependencies?',
      options: ['1NF', '2NF', '3NF', '4NF'],
      correctOptionIndex: 2,
      explanation: '3NF eliminates non-prime transitive dependencies.',
      difficulty: 'easy',
    })
    .expect(201);

  mcqIds = [m1.body.data.mcq.id, m2.body.data.mcq.id, m3.body.data.mcq.id];

  // Student listing never leaks correctOptionIndex or explanation even with includeAnswers=true
  const studentList = await request(app)
    .get('/api/v1/mcqs?subject=operating-systems&includeAnswers=true')
    .set('Authorization', `Bearer ${studentToken}`)
    .expect(200);

  assert.equal(studentList.body.data.items.length, 2);
  for (const item of studentList.body.data.items) {
    assert.equal(item.correctOptionIndex, undefined);
    assert.equal(item.explanation, undefined);
  }

  // Filter by difficulty and search
  const filtered = await request(app)
    .get('/api/v1/mcqs?subject=operating-systems&difficulty=easy&search=thrashing')
    .expect(200);
  assert.equal(filtered.body.data.items.length, 1);
  assert.equal(filtered.body.data.items[0].id, mcqIds[1]);

  // Pagination
  const paged = await request(app).get('/api/v1/mcqs?page=1&limit=2').expect(200);
  assert.equal(paged.body.data.items.length, 2);
  assert.equal(paged.body.data.pagination.total, 3);
  assert.equal(paged.body.data.pagination.hasNextPage, true);

  // Admin can retrieve answers when explicitly requested
  const adminDetail = await request(app)
    .get(`/api/v1/mcqs/${mcqIds[0]}?includeAnswers=true`)
    .set('Authorization', `Bearer ${adminToken}`)
    .expect(200);
  assert.equal(adminDetail.body.data.mcq.correctOptionIndex, 1);
  assert.ok(adminDetail.body.data.mcq.explanation);
});

test('POST /api/v1/mcqs/:id/check validates answer and returns explanation', async () => {
  await request(app)
    .post(`/api/v1/mcqs/${mcqIds[0]}/check`)
    .send({ selectedOptionIndex: 1 })
    .expect(401);

  await request(app)
    .post(`/api/v1/mcqs/${mcqIds[0]}/check`)
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ selectedOptionIndex: 9 })
    .expect(400);

  const wrongRes = await request(app)
    .post(`/api/v1/mcqs/${mcqIds[0]}/check`)
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ selectedOptionIndex: 0 })
    .expect(200);
  assert.equal(wrongRes.body.data.isCorrect, false);
  assert.equal(wrongRes.body.data.correctOptionIndex, 1);
  assert.match(wrongRes.body.data.explanation, /Shortest Job First/);

  const rightRes = await request(app)
    .post(`/api/v1/mcqs/${mcqIds[0]}/check`)
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ selectedOptionIndex: 1 })
    .expect(200);
  assert.equal(rightRes.body.data.isCorrect, true);
});

test('Quiz submission scores automatically, stores history, and isolates attempts per user', async () => {
  await request(app).post('/api/v1/quizzes/attempts').send({ answers: [] }).expect(401);

  // Duplicate mcqIds rejected
  await request(app)
    .post('/api/v1/quizzes/attempts')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({
      subject: 'operating-systems',
      answers: [
        { mcqId: mcqIds[0], selectedOptionIndex: 1 },
        { mcqId: mcqIds[0], selectedOptionIndex: 0 },
      ],
    })
    .expect(400);

  // Subject mismatch rejected (mcqIds[2] belongs to DBMS, not OS)
  await request(app)
    .post('/api/v1/quizzes/attempts')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({
      subject: 'operating-systems',
      answers: [{ mcqId: mcqIds[2], selectedOptionIndex: 2 }],
    })
    .expect(400);

  // Submit OS quiz with 1/2 correct
  const submitRes = await request(app)
    .post('/api/v1/quizzes/attempts')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({
      subject: 'operating-systems',
      timeSpentSeconds: 42,
      answers: [
        { mcqId: mcqIds[0], selectedOptionIndex: 1 },
        { mcqId: mcqIds[1], selectedOptionIndex: 0 },
      ],
    })
    .expect(201);

  const attempt = submitRes.body.data.attempt;
  assert.equal(attempt.score, 1);
  assert.equal(attempt.totalQuestions, 2);
  assert.equal(attempt.percentage, 50);
  assert.equal(attempt.timeSpentSeconds, 42);
  assert.equal(attempt.subject.slug, 'operating-systems');
  assert.equal(attempt.questions[0].isCorrect, true);
  assert.equal(attempt.questions[1].isCorrect, false);
  assert.equal(attempt.questions[1].correctOptionIndex, 1);
  assert.match(attempt.questions[1].explanation, /Thrashing/);

  // History list & summary
  const historyRes = await request(app)
    .get('/api/v1/quizzes/attempts?subject=operating-systems')
    .set('Authorization', `Bearer ${studentToken}`)
    .expect(200);
  assert.equal(historyRes.body.data.items.length, 1);
  assert.deepEqual(historyRes.body.data.summary, {
    totalAttempts: 1,
    averagePercentage: 50,
    bestPercentage: 50,
  });

  // Attempt detail + ownership isolation
  const detailRes = await request(app)
    .get(`/api/v1/quizzes/attempts/${attempt.id}`)
    .set('Authorization', `Bearer ${studentToken}`)
    .expect(200);
  assert.equal(detailRes.body.data.attempt.questions.length, 2);

  await request(app)
    .get(`/api/v1/quizzes/attempts/${attempt.id}`)
    .set('Authorization', `Bearer ${otherToken}`)
    .expect(403);

  const otherHistory = await request(app)
    .get('/api/v1/quizzes/attempts')
    .set('Authorization', `Bearer ${otherToken}`)
    .expect(200);
  assert.equal(otherHistory.body.data.items.length, 0);
});

test('Admin can update and delete an unused MCQ', async () => {
  const updRes = await request(app)
    .put(`/api/v1/mcqs/${mcqIds[2]}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ difficulty: 'medium' })
    .expect(200);
  assert.equal(updRes.body.data.mcq.difficulty, 'medium');

  await request(app)
    .delete(`/api/v1/mcqs/${mcqIds[2]}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .expect(200);
});
