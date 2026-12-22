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
const { Activities, MCQs, Questions, Subjects, Topics } = await import('../src/models/index.js');

let mongoServer;
let app;
let tokenA;
let userIdA;
let tokenB;
let dsaQuestion;
let coreMcq;

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = createApp();

  const resA = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Alice Mock', email: 'alice.mock@example.com', password: 'StrongPass1' })
    .expect(201);
  tokenA = resA.body.data.accessToken;
  userIdA = resA.body.data.user.id;

  const resB = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Bob Mock', email: 'bob.mock@example.com', password: 'StrongPass1' })
    .expect(201);
  tokenB = resB.body.data.accessToken;

  const topic = await Topics.create({ name: 'Arrays', slug: 'arrays-mock' });
  const subject = await Subjects.create({ name: 'OS', slug: 'os-mock' });

  dsaQuestion = await Questions.create({
    title: 'Two Sum Interview',
    slug: 'two-sum-interview',
    description: 'Find indices of two numbers adding up to target.',
    topic: topic._id,
    difficulty: 'easy',
    testCases: [{ input: 'secret-input', expectedOutput: 'secret-output', isHidden: true }],
    isActive: true,
  });

  coreMcq = await MCQs.create({
    subject: subject._id,
    topic: topic._id,
    question: 'Which scheduling algorithm avoids starvation?',
    options: ['FIFO', 'Aging Priority', 'LIFO', 'Random'],
    correctOptionIndex: 1,
    explanation: 'Secret MCQ explanation',
    difficulty: 'medium',
  });
});

after(async () => {
  await mongoose.disconnect();
  await mongoServer?.stop();
});

test('Mock interview endpoints require authentication', async () => {
  await request(app).get('/api/v1/mock-interviews').expect(401);
  await request(app).get('/api/v1/mock-interviews/summary').expect(401);
  await request(app).post('/api/v1/mock-interviews').send({ title: 'Test' }).expect(401);
  await request(app).get(`/api/v1/mock-interviews/${new mongoose.Types.ObjectId()}`).expect(401);
  await request(app).post(`/api/v1/mock-interviews/${new mongoose.Types.ObjectId()}/answers`).send({}).expect(401);
});

test('Empty mock interview list returns zeroed summary without fake interviews', async () => {
  const res = await request(app)
    .get('/api/v1/mock-interviews')
    .set('Authorization', `Bearer ${tokenA}`)
    .expect(200);

  assert.equal(res.body.success, true);
  assert.deepEqual(res.body.data.items, []);
  assert.deepEqual(res.body.data.summary, {
    totalInterviews: 0,
    scheduledCount: 0,
    completedCount: 0,
    cancelledCount: 0,
    averageRating: null,
    ratedCount: 0,
    totalQuestions: 0,
    answeredQuestions: 0,
    averageSelfScore: null,
  });
});

test('Mock interview lifecycle: create with bank + custom questions, isolate users, submit answers, and complete', async () => {
  const createRes = await request(app)
    .post('/api/v1/mock-interviews')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({
      title: 'SDE Placement Round 1',
      role: 'SDE Intern',
      interviewType: 'mixed',
      difficulty: 'medium',
      duration: 60,
      questionIds: [dsaQuestion._id.toString()],
      mcqIds: [coreMcq._id.toString()],
      prompts: [{ prompt: 'Tell me about a challenging bug you fixed.', category: 'Behavioral', difficulty: 'easy' }],
    })
    .expect(201);

  const interview = createRes.body.data.interview;
  assert.equal(interview.title, 'SDE Placement Round 1');
  assert.equal(interview.role, 'SDE Intern');
  assert.equal(interview.status, 'scheduled');
  assert.equal(interview.questions.length, 3);

  // Never leak hidden testCases or MCQ answer keys/explanations in interview payload
  const serializedStr = JSON.stringify(interview);
  assert.equal(serializedStr.includes('secret-input'), false);
  assert.equal(serializedStr.includes('secret-output'), false);
  assert.equal(serializedStr.includes('Secret MCQ explanation'), false);

  // User B isolation checks
  const listB = await request(app)
    .get('/api/v1/mock-interviews')
    .set('Authorization', `Bearer ${tokenB}`)
    .expect(200);
  assert.equal(listB.body.data.items.length, 0);

  await request(app)
    .get(`/api/v1/mock-interviews/${interview.id}`)
    .set('Authorization', `Bearer ${tokenB}`)
    .expect(403);

  await request(app)
    .patch(`/api/v1/mock-interviews/${interview.id}`)
    .set('Authorization', `Bearer ${tokenB}`)
    .send({ title: 'Hijacked' })
    .expect(403);

  await request(app)
    .post(`/api/v1/mock-interviews/${interview.id}/answers`)
    .set('Authorization', `Bearer ${tokenB}`)
    .send({ answers: [{ questionId: interview.questions[0].id, userAnswer: 'Unauthorized' }] })
    .expect(403);

  await request(app)
    .delete(`/api/v1/mock-interviews/${interview.id}`)
    .set('Authorization', `Bearer ${tokenB}`)
    .expect(403);

  // Add another question cleanly
  const addQRes = await request(app)
    .post(`/api/v1/mock-interviews/${interview.id}/questions`)
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ prompts: ['Explain ACID properties.'] })
    .expect(201);
  assert.equal(addQRes.body.data.interview.questions.length, 4);

  // Submit answers for two questions
  const q1 = addQRes.body.data.interview.questions[0];
  const q2 = addQRes.body.data.interview.questions[1];

  const ansRes = await request(app)
    .post(`/api/v1/mock-interviews/${interview.id}/answers`)
    .set('Authorization', `Bearer ${tokenA}`)
    .send({
      answers: [
        { questionId: q1.id, userAnswer: 'Use a hash map in O(n) time.', selfScore: 5, notes: 'Clean approach' },
        { questionId: q2.id, userAnswer: 'B - Aging Priority increases priority over time.', selfScore: 4 },
      ],
    })
    .expect(200);

  assert.equal(ansRes.body.data.interview.stats.answeredCount, 2);
  assert.equal(ansRes.body.data.interview.stats.averageSelfScore, 4.5);

  // Complete interview with feedback & rating
  const completeRes = await request(app)
    .post(`/api/v1/mock-interviews/${interview.id}/complete`)
    .set('Authorization', `Bearer ${tokenA}`)
    .send({
      rating: 4,
      feedback: 'Good problem-solving pace; revise OS scheduling edge cases.',
      duration: 55,
    })
    .expect(200);

  assert.equal(completeRes.body.data.interview.status, 'completed');
  assert.equal(completeRes.body.data.interview.rating, 4);
  assert.equal(completeRes.body.data.interview.duration, 55);
  assert.equal(completeRes.body.data.summary.completedCount, 1);
  assert.equal(completeRes.body.data.summary.averageRating, 4);
  assert.equal(completeRes.body.data.summary.answeredQuestions, 2);

  // Re-updating completed interview does not duplicate mock-completed activity
  await request(app)
    .patch(`/api/v1/mock-interviews/${interview.id}`)
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ rating: 5 })
    .expect(200);

  const mockActivities = await Activities.find({
    user: userIdA,
    type: 'mock-completed',
    referenceId: interview.id,
  }).lean();
  assert.equal(mockActivities.length, 1);

  // Cancelled interview rejects answers & completion
  const cancelTarget = await request(app)
    .post('/api/v1/mock-interviews')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({
      title: 'Auto-Pick DSA Round',
      interviewType: 'dsa',
      difficulty: 'easy',
      autoPickCount: 2,
    })
    .expect(201);

  const secondId = cancelTarget.body.data.interview.id;
  assert.equal(cancelTarget.body.data.interview.questions.length, 1);

  await request(app)
    .patch(`/api/v1/mock-interviews/${secondId}`)
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ status: 'cancelled' })
    .expect(200);

  await request(app)
    .post(`/api/v1/mock-interviews/${secondId}/complete`)
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ rating: 3 })
    .expect(400);

  // Delete owned cancelled interview
  await request(app)
    .delete(`/api/v1/mock-interviews/${secondId}`)
    .set('Authorization', `Bearer ${tokenA}`)
    .expect(200);

  await request(app)
    .get(`/api/v1/mock-interviews/${secondId}`)
    .set('Authorization', `Bearer ${tokenA}`)
    .expect(404);
});
