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
const { Activities, Questions, Topics, UserProgress } = await import('../src/models/index.js');

let mongoServer;
let app;
let tokenA;
let userIdA;
let tokenB;
let qEasy;
let qMedium;
let qInactive;

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = createApp();

  const resA = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Bookmark User A', email: 'bm.userA@example.com', password: 'StrongPass1' })
    .expect(201);
  tokenA = resA.body.data.accessToken;
  userIdA = resA.body.data.user.id;

  const resB = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Bookmark User B', email: 'bm.userB@example.com', password: 'StrongPass1' })
    .expect(201);
  tokenB = resB.body.data.accessToken;

  const topic = await Topics.create({ name: 'Graphs', slug: 'graphs', order: 1 });
  [qEasy, qMedium, qInactive] = await Questions.create([
    {
      title: 'BFS Shortest Path',
      slug: 'bfs-shortest-path',
      description: 'Find shortest unweighted path.',
      topic: topic._id,
      difficulty: 'easy',
      tags: ['bfs'],
      testCases: [{ input: 'SECRET_BM_IN', expectedOutput: 'SECRET_BM_OUT', isHidden: true }],
      isActive: true,
    },
    {
      title: 'Dijkstra Network Delay',
      slug: 'dijkstra-network-delay',
      description: 'Weighted shortest paths.',
      topic: topic._id,
      difficulty: 'medium',
      tags: ['dijkstra'],
      isActive: true,
    },
    {
      title: 'Hidden Draft Problem',
      slug: 'hidden-draft-problem',
      description: 'Inactive problem.',
      topic: topic._id,
      difficulty: 'hard',
      isActive: false,
    },
  ]);

  await UserProgress.create({
    user: userIdA,
    question: qEasy._id,
    status: 'solved',
    solvedAt: new Date(),
    attempts: 1,
  });
});

after(async () => {
  await mongoose.disconnect();
  await mongoServer?.stop();
});

test('Bookmark endpoints require authentication and validate inputs', async () => {
  await request(app).get('/api/v1/bookmarks').expect(401);
  await request(app).post('/api/v1/bookmarks').send({ itemId: qEasy._id.toString() }).expect(401);
  await request(app).delete(`/api/v1/bookmarks/${new mongoose.Types.ObjectId()}`).expect(401);
  await request(app).delete(`/api/v1/bookmarks/question/${qEasy._id.toString()}`).expect(401);

  await request(app)
    .post('/api/v1/bookmarks')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ itemType: 'company', itemId: qEasy._id.toString() })
    .expect(400);

  await request(app)
    .post('/api/v1/bookmarks')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ itemId: 'not-an-object-id' })
    .expect(400);

  await request(app)
    .post('/api/v1/bookmarks')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ itemId: qInactive._id.toString() })
    .expect(404);
});

test('Users can bookmark questions, duplicate bookmarks are prevented, and testCases stay hidden', async () => {
  const createRes = await request(app)
    .post('/api/v1/bookmarks')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ itemId: qEasy._id.toString() })
    .expect(201);

  const bm1 = createRes.body.data.bookmark;
  assert.equal(bm1.itemType, 'question');
  assert.equal(bm1.question.slug, 'bfs-shortest-path');
  assert.equal(bm1.question.userStatus, 'solved');
  assert.equal(bm1.question.isBookmarked, true);
  assert.equal(JSON.stringify(createRes.body).includes('SECRET_BM_IN'), false);

  // Duplicate bookmark rejected with 409 Conflict
  const dupRes = await request(app)
    .post('/api/v1/bookmarks')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ questionId: qEasy._id.toString() })
    .expect(409);
  assert.equal(dupRes.body.error.code, 'BOOKMARK_ALREADY_EXISTS');

  // Activity recorded
  const activity = await Activities.findOne({ user: userIdA, type: 'bookmarked', referenceId: qEasy._id });
  assert.ok(activity);

  // Question APIs reflect per-user isBookmarked accurately
  const qListA = await request(app)
    .get('/api/v1/questions')
    .set('Authorization', `Bearer ${tokenA}`)
    .expect(200);
  const easyForA = qListA.body.data.items.find((q) => q.slug === 'bfs-shortest-path');
  const medForA = qListA.body.data.items.find((q) => q.slug === 'dijkstra-network-delay');
  assert.equal(easyForA.isBookmarked, true);
  assert.equal(medForA.isBookmarked, false);

  const qDetailA = await request(app)
    .get('/api/v1/questions/bfs-shortest-path')
    .set('Authorization', `Bearer ${tokenA}`)
    .expect(200);
  assert.equal(qDetailA.body.data.question.isBookmarked, true);

  const qDetailAnon = await request(app).get('/api/v1/questions/bfs-shortest-path').expect(200);
  assert.equal(qDetailAnon.body.data.question.isBookmarked, false);
});

test('Bookmarks are strictly isolated between users and support filtering, pagination, and removal', async () => {
  // User A also bookmarks qMedium
  const bmMedRes = await request(app)
    .post('/api/v1/bookmarks')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ itemId: qMedium._id.toString() })
    .expect(201);
  const bmMedId = bmMedRes.body.data.bookmark.id;

  // User B can independently bookmark qEasy (same question, different user)
  const bmBRes = await request(app)
    .post('/api/v1/bookmarks')
    .set('Authorization', `Bearer ${tokenB}`)
    .send({ itemId: qEasy._id.toString() })
    .expect(201);
  const bmBId = bmBRes.body.data.bookmark.id;

  // User A lists all 2, filtered, and paginated
  const listA = await request(app)
    .get('/api/v1/bookmarks')
    .set('Authorization', `Bearer ${tokenA}`)
    .expect(200);
  assert.equal(listA.body.data.items.length, 2);

  const filteredA = await request(app)
    .get('/api/v1/bookmarks?difficulty=easy&search=shortest')
    .set('Authorization', `Bearer ${tokenA}`)
    .expect(200);
  assert.equal(filteredA.body.data.items.length, 1);
  assert.equal(filteredA.body.data.items[0].question.slug, 'bfs-shortest-path');

  const pagedA = await request(app)
    .get('/api/v1/bookmarks?page=1&limit=1')
    .set('Authorization', `Bearer ${tokenA}`)
    .expect(200);
  assert.equal(pagedA.body.data.items.length, 1);
  assert.equal(pagedA.body.data.pagination.total, 2);
  assert.equal(pagedA.body.data.pagination.hasNextPage, true);

  // User B sees only their 1 bookmark
  const listB = await request(app)
    .get('/api/v1/bookmarks')
    .set('Authorization', `Bearer ${tokenB}`)
    .expect(200);
  assert.equal(listB.body.data.items.length, 1);

  // User A cannot delete User B's bookmark (403)
  await request(app)
    .delete(`/api/v1/bookmarks/${bmBId}`)
    .set('Authorization', `Bearer ${tokenA}`)
    .expect(403);

  // Remove by bookmark ID (User A removes qMedium)
  await request(app)
    .delete(`/api/v1/bookmarks/${bmMedId}`)
    .set('Authorization', `Bearer ${tokenA}`)
    .expect(200);

  // Repeat deletion returns 404
  await request(app)
    .delete(`/api/v1/bookmarks/${bmMedId}`)
    .set('Authorization', `Bearer ${tokenA}`)
    .expect(404);

  // Remove by question ID (User A removes qEasy)
  await request(app)
    .delete(`/api/v1/bookmarks/question/${qEasy._id.toString()}`)
    .set('Authorization', `Bearer ${tokenA}`)
    .expect(200);

  // User A now has 0 bookmarks while User B still has 1
  const emptyA = await request(app)
    .get('/api/v1/bookmarks')
    .set('Authorization', `Bearer ${tokenA}`)
    .expect(200);
  assert.equal(emptyA.body.data.items.length, 0);

  const stillB = await request(app)
    .get('/api/v1/bookmarks')
    .set('Authorization', `Bearer ${tokenB}`)
    .expect(200);
  assert.equal(stillB.body.data.items.length, 1);

  const qDetailAfter = await request(app)
    .get('/api/v1/questions/bfs-shortest-path')
    .set('Authorization', `Bearer ${tokenA}`)
    .expect(200);
  assert.equal(qDetailAfter.body.data.question.isBookmarked, false);
});
