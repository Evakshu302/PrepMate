import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

process.env.JWT_SECRET ||= crypto.randomBytes(48).toString('hex');
process.env.NODE_ENV = 'test';
process.env.CORS_ORIGIN = 'http://localhost:5173';

const { default: request } = await import('supertest');
const { MongoMemoryServer } = await import('mongodb-memory-server');
const mongoose = (await import('mongoose')).default;
const { createApp } = await import('../src/app.js');
const { Activities, Questions, Submissions, Topics, UserProgress } = await import('../src/models/index.js');
const { executeWithJudge0 } = await import('../src/utils/judge0.js');

let mongoServer;
let app;
let studentToken;
let studentId;
let otherToken;
let questionDoc;

const SECRET_INPUT = 'HIDDEN_CASE_INPUT_999';
const SECRET_OUTPUT = 'HIDDEN_CASE_OUTPUT_999';

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = createApp();

  const resA = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Coder One', email: 'coder1@example.com', password: 'StrongPass1' })
    .expect(201);
  studentToken = resA.body.data.accessToken;
  studentId = resA.body.data.user.id;

  const resB = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Coder Two', email: 'coder2@example.com', password: 'StrongPass1' })
    .expect(201);
  otherToken = resB.body.data.accessToken;

  const topic = await Topics.create({ name: 'Arrays', slug: 'arrays', order: 1 });
  questionDoc = await Questions.create({
    title: 'Sum Two Numbers',
    slug: 'sum-two-numbers',
    description: 'Read two integers and print their sum.',
    topic: topic._id,
    difficulty: 'easy',
    examples: [{ input: '2 3', output: '5' }],
    testCases: [
      { input: '2 3', expectedOutput: '5', isHidden: false },
      { input: SECRET_INPUT, expectedOutput: SECRET_OUTPUT, isHidden: true },
    ],
  });
});

after(async () => {
  await mongoose.disconnect();
  await mongoServer?.stop();
});

beforeEach(() => {
  app.set('judge0Executor', null);
});

test('GET /api/v1/execute/languages returns cpp, java, and python', async () => {
  const res = await request(app).get('/api/v1/execute/languages').expect(200);
  const keys = res.body.data.languages.map((l) => l.key);
  assert.deepEqual(keys, ['cpp', 'java', 'python']);
});

test('Execution and submission routes enforce auth and input validation', async () => {
  await request(app).post('/api/v1/execute/run').send({}).expect(401);
  await request(app).post('/api/v1/execute/submit').send({}).expect(401);
  await request(app).get('/api/v1/submissions').expect(401);

  await request(app)
    .post('/api/v1/execute/run')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ questionSlug: 'sum-two-numbers', language: 'ruby', code: 'puts 1' })
    .expect(400);

  await request(app)
    .post('/api/v1/execute/submit')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ questionSlug: 'sum-two-numbers', language: 'python', code: '   ' })
    .expect(400);

  await request(app)
    .post('/api/v1/execute/run')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ questionSlug: 'non-existent', language: 'python', code: 'print(1)' })
    .expect(404);
});

test('executeWithJudge0 encodes/decodes base64, polls queued results, and maps upstream errors', async () => {
  let callCount = 0;
  const pollingFetch = async (_url, opts) => {
    callCount += 1;
    if (opts.method === 'POST') {
      const sent = JSON.parse(opts.body);
      assert.equal(Buffer.from(sent.source_code, 'base64').toString('utf8'), 'print(5)');
      return new Response(JSON.stringify({ token: 'tok-1', status: { id: 1, description: 'In Queue' } }), {
        status: 201,
      });
    }
    return new Response(
      JSON.stringify({
        token: 'tok-1',
        status: { id: 3, description: 'Accepted' },
        stdout: Buffer.from('5\n', 'utf8').toString('base64'),
        time: '0.015',
        memory: 2048,
      }),
      { status: 200 },
    );
  };

  const ok = await executeWithJudge0({ language: 'python', sourceCode: 'print(5)' }, { fetchFn: pollingFetch });
  assert.equal(callCount, 2);
  assert.equal(ok.status, 'accepted');
  assert.equal(ok.stdout, '5\n');
  assert.equal(ok.executionTime, 15);
  assert.equal(ok.memoryUsed, 2048);

  await assert.rejects(
    executeWithJudge0(
      { language: 'cpp', sourceCode: 'int main(){}' },
      { fetchFn: async () => new Response('Rate limited', { status: 429 }) },
    ),
    (err) => err.statusCode === 429 && err.code === 'JUDGE0_RATE_LIMITED',
  );

  await assert.rejects(
    executeWithJudge0(
      { language: 'java', sourceCode: 'class Main{}' },
      { fetchFn: async () => { throw new Error('ECONNREFUSED'); } },
    ),
    (err) => err.statusCode === 503 && err.code === 'JUDGE0_UNAVAILABLE',
  );
});

test('POST /api/v1/execute/run runs only public cases or customInput and does not persist submissions', async () => {
  const seenInputs = [];
  app.set('judge0Executor', async ({ stdin }) => {
    seenInputs.push(stdin);
    return {
      token: 'run-tok',
      statusId: 3,
      statusDescription: 'Accepted',
      status: 'accepted',
      stdout: stdin === '2 3' ? '5\n' : 'CUSTOM_OUT\n',
      stderr: '',
      compileOutput: '',
      message: '',
      executionTime: 12,
      memoryUsed: 1500,
    };
  });

  const runRes = await request(app)
    .post('/api/v1/execute/run')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ questionSlug: 'sum-two-numbers', language: 'python', code: 'print(sum(map(int, input().split())))' })
    .expect(200);

  assert.deepEqual(seenInputs, ['2 3']);
  assert.equal(runRes.body.data.status, 'accepted');
  assert.equal(runRes.body.data.testCasesPassed, 1);
  assert.equal(runRes.body.data.totalTestCases, 1);
  assert.equal(JSON.stringify(runRes.body).includes(SECRET_INPUT), false);

  const customRes = await request(app)
    .post('/api/v1/execute/run')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ questionSlug: 'sum-two-numbers', language: 'python', code: 'print("CUSTOM_OUT")', customInput: '10 20' })
    .expect(200);
  assert.equal(customRes.body.data.isCustomInput, true);
  assert.equal(customRes.body.data.stdout, 'CUSTOM_OUT\n');

  const count = await Submissions.countDocuments({ user: studentId });
  assert.equal(count, 0);
});

test('POST /api/v1/execute/submit evaluates hidden cases securely, updates progress, and handles errors', async () => {
  // 1. Compile error stops early and records compileOutput
  let calls = 0;
  app.set('judge0Executor', async () => {
    calls += 1;
    return {
      token: 'ce-tok',
      statusId: 6,
      statusDescription: 'Compilation Error',
      status: 'compile-error',
      stdout: '',
      stderr: '',
      compileOutput: 'main.cpp:1:1: error: expected ;',
      message: '',
      executionTime: null,
      memoryUsed: null,
    };
  });

  const ceRes = await request(app)
    .post('/api/v1/execute/submit')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ questionSlug: 'sum-two-numbers', language: 'cpp', code: 'broken code' })
    .expect(201);

  assert.equal(calls, 1);
  assert.equal(ceRes.body.data.status, 'compile-error');
  assert.match(ceRes.body.data.compileOutput, /expected ;/);
  assert.equal(ceRes.body.data.testCasesPassed, 0);

  let progress = await UserProgress.findOne({ user: studentId, question: questionDoc._id });
  assert.equal(progress.status, 'attempted');
  assert.equal(progress.attempts, 1);

  // 2. Accepted submission runs public + hidden cases without exposing hidden input/output
  app.set('judge0Executor', async ({ stdin }) => ({
    token: 'acc-tok',
    statusId: 3,
    statusDescription: 'Accepted',
    status: 'accepted',
    stdout: stdin === SECRET_INPUT ? SECRET_OUTPUT : '5',
    stderr: '',
    compileOutput: '',
    message: '',
    executionTime: 18,
    memoryUsed: 3200,
  }));

  const accRes = await request(app)
    .post('/api/v1/submissions')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ questionId: questionDoc._id.toString(), language: 'java', code: 'class Main { }' })
    .expect(201);

  assert.equal(accRes.body.data.status, 'accepted');
  assert.equal(accRes.body.data.testCasesPassed, 2);
  assert.equal(accRes.body.data.totalTestCases, 2);
  assert.equal(accRes.body.data.results[0].isHidden, false);
  assert.equal(accRes.body.data.results[1].isHidden, true);
  assert.equal(accRes.body.data.results[1].input, undefined);
  assert.equal(accRes.body.data.results[1].expectedOutput, undefined);
  assert.equal(accRes.body.data.results[1].stdout, undefined);
  assert.equal(JSON.stringify(accRes.body).includes(SECRET_INPUT), false);
  assert.equal(JSON.stringify(accRes.body).includes(SECRET_OUTPUT), false);

  progress = await UserProgress.findOne({ user: studentId, question: questionDoc._id });
  assert.equal(progress.status, 'solved');
  assert.equal(progress.attempts, 2);
  assert.ok(progress.bestSubmission);

  const activity = await Activities.findOne({ user: studentId, type: 'solved', referenceId: questionDoc._id });
  assert.ok(activity);

  const updatedQ = await Questions.findById(questionDoc._id).lean();
  assert.equal(updatedQ.acceptedRate, 50);

  // 3. Submission history & ownership isolation
  const historyRes = await request(app)
    .get('/api/v1/submissions?questionSlug=sum-two-numbers')
    .set('Authorization', `Bearer ${studentToken}`)
    .expect(200);
  assert.equal(historyRes.body.data.items.length, 2);
  assert.equal(JSON.stringify(historyRes.body).includes(SECRET_OUTPUT), false);

  const subId = historyRes.body.data.items[0].id;
  await request(app)
    .get(`/api/v1/submissions/${subId}`)
    .set('Authorization', `Bearer ${studentToken}`)
    .expect(200);

  await request(app)
    .get(`/api/v1/submissions/${subId}`)
    .set('Authorization', `Bearer ${otherToken}`)
    .expect(403);

  const otherList = await request(app)
    .get('/api/v1/submissions')
    .set('Authorization', `Bearer ${otherToken}`)
    .expect(200);
  assert.equal(otherList.body.data.items.length, 0);
});
