import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

// Ephemeral test-only secret, generated in-process and never written to disk
// or printed. Set JWT_SECRET externally to override.
process.env.JWT_SECRET ||= crypto.randomBytes(48).toString('hex');
process.env.NODE_ENV = 'test';
process.env.CORS_ORIGIN = 'http://localhost:5173';

const { default: request } = await import('supertest');
const { MongoMemoryServer } = await import('mongodb-memory-server');
const mongoose = (await import('mongoose')).default;
const { createApp } = await import('../src/app.js');

let app;
let mongoServer;
let accessToken;
let refreshCookie;
let resetToken;

const user = { name: 'Test User', email: 'test@example.com', password: 'StrongPass1' };

function cookieHeader(response) {
  const cookies = response.headers['set-cookie'] || [];
  return cookies.map((c) => c.split(';')[0]).join('; ');
}

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = createApp();
});

after(async () => {
  await mongoose.disconnect();
  await mongoServer?.stop();
});

test('GET /health returns ok', async () => {
  const res = await request(app).get('/health').expect(200);
  assert.equal(res.body.success, true);
});

test('POST /auth/register creates account, hashes password, returns token + cookie', async () => {
  const res = await request(app).post('/api/v1/auth/register').send(user).expect(201);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.user.email, user.email);
  assert.equal(res.body.data.user.role, 'student');
  assert.ok(res.body.data.accessToken);
  assert.equal(res.body.data.user.passwordHash, undefined);
  refreshCookie = cookieHeader(res);
  assert.match(refreshCookie, /refreshToken=/);
  accessToken = res.body.data.accessToken;
});

test('POST /auth/register rejects duplicate email with 409', async () => {
  const res = await request(app).post('/api/v1/auth/register').send(user).expect(409);
  assert.equal(res.body.error.code, 'EMAIL_TAKEN');
});

test('POST /auth/register rejects weak password with 400', async () => {
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Weak', email: 'weak@example.com', password: 'weak' })
    .expect(400);
  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
});

test('POST /auth/login rejects wrong password with 401', async () => {
  await request(app)
    .post('/api/v1/auth/login')
    .send({ email: user.email, password: 'WrongPass1' })
    .expect(401);
});

test('POST /auth/login succeeds with correct password', async () => {
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: user.email, password: user.password })
    .expect(200);
  assert.ok(res.body.data.accessToken);
  accessToken = res.body.data.accessToken;
  refreshCookie = cookieHeader(res);
});

test('GET /auth/me requires and accepts a Bearer token', async () => {
  await request(app).get('/api/v1/auth/me').expect(401);
  const res = await request(app)
    .get('/api/v1/auth/me')
    .set('Authorization', `Bearer ${accessToken}`)
    .expect(200);
  assert.equal(res.body.data.user.email, user.email);
});

test('POST /auth/refresh rotates tokens using the refresh cookie', async () => {
  const res = await request(app)
    .post('/api/v1/auth/refresh')
    .set('Cookie', refreshCookie)
    .expect(200);
  assert.ok(res.body.data.accessToken);
  assert.notEqual(res.body.data.accessToken, accessToken);
  accessToken = res.body.data.accessToken;
  refreshCookie = cookieHeader(res);
});

test('POST /auth/forgot-password does not leak whether account exists', async () => {
  const existing = await request(app)
    .post('/api/v1/auth/forgot-password')
    .send({ email: user.email })
    .expect(200);
  assert.ok(existing.body.data.devResetToken, 'dev reset token expected outside production');
  resetToken = existing.body.data.devResetToken;

  const missing = await request(app)
    .post('/api/v1/auth/forgot-password')
    .send({ email: 'nobody@example.com' })
    .expect(200);
  assert.equal(missing.body.data.devResetToken, undefined);
});

test('POST /auth/reset-password changes password, revokes prior tokens, and invalidates old password', async () => {
  const previousAccessToken = accessToken;
  const res = await request(app)
    .post('/api/v1/auth/reset-password')
    .send({ token: resetToken, newPassword: 'NewStrongPass2' })
    .expect(200);
  assert.ok(res.body.data.accessToken);

  await request(app)
    .get('/api/v1/auth/me')
    .set('Authorization', `Bearer ${previousAccessToken}`)
    .expect(401);

  await request(app)
    .get('/api/v1/auth/me')
    .set('Authorization', `Bearer ${res.body.data.accessToken}`)
    .expect(200);

  await request(app)
    .post('/api/v1/auth/login')
    .send({ email: user.email, password: user.password })
    .expect(401);

  const relogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: user.email, password: 'NewStrongPass2' })
    .expect(200);
  accessToken = relogin.body.data.accessToken;
  refreshCookie = cookieHeader(relogin);
});

test('POST /auth/logout revokes both refresh and access tokens', async () => {
  await request(app)
    .post('/api/v1/auth/logout')
    .set('Authorization', `Bearer ${accessToken}`)
    .expect(200);

  await request(app).post('/api/v1/auth/refresh').set('Cookie', refreshCookie).expect(401);
  await request(app)
    .get('/api/v1/auth/me')
    .set('Authorization', `Bearer ${accessToken}`)
    .expect(401);
});

test('POST /auth/logout revokes refresh token via cookie even with an expired or invalid Bearer token', async () => {
  const relogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: user.email, password: 'NewStrongPass2' })
    .expect(200);
  const freshAccess = relogin.body.data.accessToken;
  const freshCookie = cookieHeader(relogin);

  const logoutRes = await request(app)
    .post('/api/v1/auth/logout')
    .set('Authorization', 'Bearer expired.or.invalid.token')
    .set('Cookie', freshCookie)
    .expect(200);

  const setCookies = logoutRes.headers['set-cookie'] || [];
  assert.ok(setCookies.some((c) => c.startsWith('refreshToken=;') || c.includes('Max-Age=0') || c.includes('Expires=Thu, 01 Jan 1970')));

  await request(app).post('/api/v1/auth/refresh').set('Cookie', freshCookie).expect(401);
  await request(app)
    .get('/api/v1/auth/me')
    .set('Authorization', `Bearer ${freshAccess}`)
    .expect(401);
});

test('Multi-device sessions stay isolated on logout and detect refresh token reuse', async () => {
  const deviceA = await request(app)
    .post('/api/v1/auth/login')
    .set('User-Agent', 'Device-A')
    .send({ email: user.email, password: 'NewStrongPass2' })
    .expect(200);
  const cookieA = cookieHeader(deviceA);

  const deviceB = await request(app)
    .post('/api/v1/auth/login')
    .set('User-Agent', 'Device-B')
    .send({ email: user.email, password: 'NewStrongPass2' })
    .expect(200);
  const cookieB = cookieHeader(deviceB);

  // Device A logs out using its refresh cookie; Device B should still be able to refresh.
  await request(app).post('/api/v1/auth/logout').set('Cookie', cookieA).expect(200);
  await request(app).post('/api/v1/auth/refresh').set('Cookie', cookieA).expect(401);

  const rotatedB = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookieB).expect(200);
  const cookieB2 = cookieHeader(rotatedB);
  assert.ok(rotatedB.body.data.accessToken);

  // Replaying Device B's already-rotated refresh token triggers reuse detection and revokes all sessions.
  const reuseRes = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookieB).expect(401);
  assert.equal(reuseRes.body.error.code, 'REFRESH_TOKEN_REUSED');

  await request(app).post('/api/v1/auth/refresh').set('Cookie', cookieB2).expect(401);
});

test('PATCH /auth/me updates profile name and PATCH /auth/password rotates credentials', async () => {
  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: user.email, password: 'NewStrongPass2' })
    .expect(200);
  const token = loginRes.body.data.accessToken;

  await request(app)
    .patch('/api/v1/auth/me')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: '   ' })
    .expect(400);

  const updateRes = await request(app)
    .patch('/api/v1/auth/me')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'Updated User' })
    .expect(200);
  assert.equal(updateRes.body.data.user.name, 'Updated User');

  await request(app)
    .patch('/api/v1/auth/password')
    .set('Authorization', `Bearer ${token}`)
    .send({ currentPassword: 'WrongPassword1', newPassword: 'FinalPass3' })
    .expect(401);

  const pwRes = await request(app)
    .patch('/api/v1/auth/password')
    .set('Authorization', `Bearer ${token}`)
    .send({ currentPassword: 'NewStrongPass2', newPassword: 'FinalPass3' })
    .expect(200);
  assert.ok(pwRes.body.data.accessToken);

  // Old access token is revoked after password change.
  await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`).expect(401);
  await request(app)
    .get('/api/v1/auth/me')
    .set('Authorization', `Bearer ${pwRes.body.data.accessToken}`)
    .expect(200);
});

test('Malformed JSON returns 400 INVALID_JSON and blocked CORS origin returns 403', async () => {
  const jsonRes = await request(app)
    .post('/api/v1/auth/login')
    .set('Content-Type', 'application/json')
    .send('{"email":')
    .expect(400);
  assert.equal(jsonRes.body.error.code, 'INVALID_JSON');

  const corsRes = await request(app)
    .get('/health')
    .set('Origin', 'https://evil.example.com')
    .expect(403);
  assert.equal(corsRes.body.error.code, 'CORS_BLOCKED');
});
