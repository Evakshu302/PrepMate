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
const { Notifications, Roadmaps, User } = await import('../src/models/index.js');

let mongoServer;
let app;
let tokenAdmin;
let adminId;
let tokenStudent;
let studentId;
let secondAdminToken;
let secondAdminId;

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = createApp();

  const resAdmin = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Root Admin', email: 'admin.panel@example.com', password: 'StrongPass1' })
    .expect(201);
  adminId = resAdmin.body.data.user.id;
  await User.updateOne({ _id: adminId }, { $set: { role: 'admin' } });
  const adminLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'admin.panel@example.com', password: 'StrongPass1' })
    .expect(200);
  tokenAdmin = adminLogin.body.data.accessToken;

  const resAdmin2 = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Co Admin', email: 'coadmin.panel@example.com', password: 'StrongPass1' })
    .expect(201);
  secondAdminId = resAdmin2.body.data.user.id;
  await User.updateOne({ _id: secondAdminId }, { $set: { role: 'admin' } });
  const admin2Login = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'coadmin.panel@example.com', password: 'StrongPass1' })
    .expect(200);
  secondAdminToken = admin2Login.body.data.accessToken;

  const resStudent = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Student User', email: 'student.panel@example.com', password: 'StrongPass1' })
    .expect(201);
  tokenStudent = resStudent.body.data.accessToken;
  studentId = resStudent.body.data.user.id;
});

after(async () => {
  await mongoose.disconnect();
  await mongoServer?.stop();
});

test('Role-based authorization blocks unauthenticated and non-admin callers on all admin & company mutations', async () => {
  const fakeId = new mongoose.Types.ObjectId().toString();

  await request(app).get('/api/v1/admin/stats').expect(401);
  await request(app).get('/api/v1/admin/users').expect(401);
  await request(app).get('/api/v1/admin/moderation').expect(401);
  await request(app).post('/api/v1/companies').send({ name: 'Acme' }).expect(401);
  await request(app).post('/api/v1/experiences').send({ company: fakeId, title: 'T', experience: 'E' }).expect(401);

  await request(app).get('/api/v1/admin/stats').set('Authorization', `Bearer ${tokenStudent}`).expect(403);
  await request(app).get('/api/v1/admin/users').set('Authorization', `Bearer ${tokenStudent}`).expect(403);
  await request(app)
    .patch(`/api/v1/admin/users/${studentId}`)
    .set('Authorization', `Bearer ${tokenStudent}`)
    .send({ role: 'admin' })
    .expect(403);
  await request(app)
    .post(`/api/v1/admin/users/${studentId}/deactivate`)
    .set('Authorization', `Bearer ${tokenStudent}`)
    .expect(403);
  await request(app).get('/api/v1/admin/experiences').set('Authorization', `Bearer ${tokenStudent}`).expect(403);
  await request(app)
    .patch(`/api/v1/admin/experiences/${fakeId}/moderate`)
    .set('Authorization', `Bearer ${tokenStudent}`)
    .send({ status: 'approved' })
    .expect(403);
  await request(app).get('/api/v1/admin/moderation').set('Authorization', `Bearer ${tokenStudent}`).expect(403);
  await request(app)
    .post('/api/v1/companies')
    .set('Authorization', `Bearer ${tokenStudent}`)
    .send({ name: 'Acme' })
    .expect(403);
});

test('Admin user management supports listing, detail, role update, deactivation session revocation, and self-guards', async () => {
  const listRes = await request(app)
    .get('/api/v1/admin/users?search=student.panel')
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .expect(200);
  assert.equal(listRes.body.data.items.length, 1);
  assert.equal(listRes.body.data.items[0].email, 'student.panel@example.com');
  assert.equal(listRes.body.data.items[0].passwordHash, undefined);

  const detailRes = await request(app)
    .get(`/api/v1/admin/users/${studentId}`)
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .expect(200);
  assert.equal(detailRes.body.data.user.isActive, true);
  assert.equal(detailRes.body.data.metrics.solvedCount, 0);

  // Admin cannot deactivate or demote themselves
  await request(app)
    .post(`/api/v1/admin/users/${adminId}/deactivate`)
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .expect(400);

  await request(app)
    .patch(`/api/v1/admin/users/${adminId}`)
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .send({ role: 'student' })
    .expect(400);

  // Admin updates student skills and promotes/demotes co-admin safely
  await request(app)
    .patch(`/api/v1/admin/users/${secondAdminId}`)
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .send({ role: 'student' })
    .expect(200);

  // Now Root Admin is the sole active admin; co-admin demoted cannot call admin stats
  await request(app).get('/api/v1/admin/stats').set('Authorization', `Bearer ${secondAdminToken}`).expect(403);

  // Deactivate student -> immediate session revocation + login block
  const deactivateRes = await request(app)
    .post(`/api/v1/admin/users/${studentId}/deactivate`)
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .expect(200);
  assert.equal(deactivateRes.body.data.user.isActive, false);

  await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${tokenStudent}`).expect(403);
  await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'student.panel@example.com', password: 'StrongPass1' })
    .expect(403);

  // Reactivate student -> login works again
  const activateRes = await request(app)
    .post(`/api/v1/admin/users/${studentId}/activate`)
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .expect(200);
  assert.equal(activateRes.body.data.user.isActive, true);

  const reLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'student.panel@example.com', password: 'StrongPass1' })
    .expect(200);
  tokenStudent = reLogin.body.data.accessToken;
});

test('Admin manages topics, subjects, questions, MCQs, companies, and moderates experiences & content', async () => {
  // 1. Admin creates topic, subject, question (with hidden testCase), and MCQ
  const topicRes = await request(app)
    .post('/api/v1/topics')
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .send({ name: 'Graphs', description: 'BFS, DFS, shortest paths' })
    .expect(201);
  const topicId = topicRes.body.data.topic.id;

  const subjectRes = await request(app)
    .post('/api/v1/subjects')
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .send({ name: 'Computer Networks', description: 'TCP/IP and HTTP' })
    .expect(201);
  const subjectId = subjectRes.body.data.subject.id;

  const qRes = await request(app)
    .post('/api/v1/questions')
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .send({
      title: 'Number of Islands',
      description: 'Count connected grid components.',
      topic: topicId,
      difficulty: 'medium',
      companies: ['Google', 'Amazon'],
      testCases: [{ input: 'secret-grid', expectedOutput: '3', isHidden: true }],
    })
    .expect(201);
  const questionId = qRes.body.data.question.id;

  // Student CANNOT view testCases even with includeTestCases=true, while admin CAN
  const publicQ = await request(app)
    .get('/api/v1/questions/number-of-islands?includeTestCases=true')
    .set('Authorization', `Bearer ${tokenStudent}`)
    .expect(200);
  assert.equal(publicQ.body.data.question.testCases, undefined);

  const adminQ = await request(app)
    .get('/api/v1/questions/number-of-islands?includeTestCases=true')
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .expect(200);
  assert.equal(adminQ.body.data.question.testCases.length, 1);
  assert.equal(adminQ.body.data.question.testCases[0].input, 'secret-grid');

  const mcqRes = await request(app)
    .post('/api/v1/mcqs')
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .send({
      subject: subjectId,
      topic: topicId,
      question: 'Which transport protocol is connectionless?',
      options: ['TCP', 'UDP', 'SCTP', 'HTTP'],
      correctOptionIndex: 1,
      explanation: 'UDP sends datagrams without handshake.',
      difficulty: 'easy',
    })
    .expect(201);
  const mcqId = mcqRes.body.data.mcq.id;

  // 2. Admin manages Company information
  const companyRes = await request(app)
    .post('/api/v1/companies')
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .send({
      name: 'Google',
      description: 'Alphabet engineering roles',
      website: 'https://careers.google.com',
    })
    .expect(201);
  const companyId = companyRes.body.data.company.id;

  const updatedCompany = await request(app)
    .patch(`/api/v1/companies/${companyId}`)
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .send({ description: 'Updated Google prep profile' })
    .expect(200);
  assert.equal(updatedCompany.body.data.company.description, 'Updated Google prep profile');

  // 3. Student submits Interview Experience -> enters moderation queue as pending
  const expRes = await request(app)
    .post('/api/v1/experiences')
    .set('Authorization', `Bearer ${tokenStudent}`)
    .send({
      company: companyId,
      title: 'Google STEP Intern Interview',
      role: 'STEP Intern',
      experience: 'Two 45-minute DSA interviews covering graphs and trees.',
    })
    .expect(201);
  const expId = expRes.body.data.experience.id;
  assert.equal(expRes.body.data.experience.status, 'pending');

  // Before approval, public experience list does NOT include pending experience
  const publicExpsBefore = await request(app).get('/api/v1/experiences').expect(200);
  assert.equal(publicExpsBefore.body.data.items.some((e) => e.id === expId), false);

  // Company deletion fails while referenced by an interview experience
  await request(app)
    .delete(`/api/v1/companies/${companyId}`)
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .expect(409);

  // Admin checks platform stats & moderation queue
  const statsBefore = await request(app)
    .get('/api/v1/admin/stats')
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .expect(200);
  assert.equal(statsBefore.body.data.users.total, 3);
  assert.equal(statsBefore.body.data.content.topics, 1);
  assert.equal(statsBefore.body.data.content.subjects, 1);
  assert.equal(statsBefore.body.data.content.questionsTotal, 1);
  assert.equal(statsBefore.body.data.content.mcqsTotal, 1);
  assert.equal(statsBefore.body.data.content.companiesTotal, 1);
  assert.equal(statsBefore.body.data.moderation.experiencesPending, 1);

  // Admin approves the interview experience
  const approveRes = await request(app)
    .patch(`/api/v1/admin/experiences/${expId}/moderate`)
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .send({ status: 'approved', moderationNote: 'Clear and helpful breakdown.' })
    .expect(200);
  assert.equal(approveRes.body.data.experience.status, 'approved');

  const authorNotification = await Notifications.findOne({ user: studentId }).lean();
  assert.equal(authorNotification.type, 'success');

  // Public company page now includes both matching active Question and approved Experience
  const compDetail = await request(app).get('/api/v1/companies/google').expect(200);
  assert.equal(compDetail.body.data.questions.length, 1);
  assert.equal(compDetail.body.data.experiences.length, 1);

  // Admin rejects a second experience
  const expRejectTarget = await request(app)
    .post('/api/v1/experiences')
    .set('Authorization', `Bearer ${tokenStudent}`)
    .send({
      company: companyId,
      title: 'Spam entry',
      experience: 'Low quality spam link.',
    })
    .expect(201);
  const exp2Id = expRejectTarget.body.data.experience.id;

  await request(app)
    .patch(`/api/v1/admin/experiences/${exp2Id}/moderate`)
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .send({ status: 'rejected', moderationNote: 'Off-topic content.' })
    .expect(200);

  // 4. Unified Content Moderation toggles across Question, MCQ, Company, and Roadmap
  const roadmap = await Roadmaps.create({
    title: 'Student Draft Track',
    slug: 'student-draft-track',
    isPublic: false,
    createdBy: studentId,
  });

  await request(app)
    .patch(`/api/v1/admin/moderation/question/${questionId}`)
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .send({ isActive: false })
    .expect(200);

  await request(app)
    .patch(`/api/v1/admin/moderation/mcq/${mcqId}`)
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .send({ isActive: false })
    .expect(200);

  await request(app)
    .patch(`/api/v1/admin/moderation/company/${companyId}`)
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .send({ isActive: false })
    .expect(200);

  await request(app)
    .patch(`/api/v1/admin/moderation/roadmap/${roadmap._id}`)
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .send({ isActive: true })
    .expect(200);

  // Student no longer sees deactivated question, MCQ, or company
  const studentQs = await request(app).get('/api/v1/questions').set('Authorization', `Bearer ${tokenStudent}`).expect(200);
  assert.equal(studentQs.body.data.items.length, 0);

  const studentMcqs = await request(app).get('/api/v1/mcqs').set('Authorization', `Bearer ${tokenStudent}`).expect(200);
  assert.equal(studentMcqs.body.data.items.length, 0);

  const studentCompanies = await request(app).get('/api/v1/companies').expect(200);
  assert.equal(studentCompanies.body.data.items.length, 0);

  // Moderation queue reports inactive items & rejected experience
  const queueRes = await request(app)
    .get('/api/v1/admin/moderation')
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .expect(200);
  assert.equal(queueRes.body.data.experiences.rejected.length, 1);
  assert.equal(queueRes.body.data.flaggedContent.questions.length, 1);
  assert.equal(queueRes.body.data.flaggedContent.mcqs.length, 1);
  assert.equal(queueRes.body.data.flaggedContent.companies.length, 1);
});
