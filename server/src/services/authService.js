import { config } from '../config/env.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { createOpaqueToken, hashToken, signAccessToken, timingSafeEqualHex } from '../utils/token.js';
import { normalizeEmail, validatePassword } from '../utils/validators.js';

const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;
const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_ACTIVE_SESSIONS = 10;

function sanitizeUserAgent(userAgent) {
  return typeof userAgent === 'string' && userAgent.trim() ? userAgent.trim().slice(0, 256) : undefined;
}

function pruneActiveSessions(sessions = [], nowMs = Date.now()) {
  const active = sessions.filter((session) => session.expiresAt && session.expiresAt.getTime() > nowMs);
  if (active.length < MAX_ACTIVE_SESSIONS) return active;
  return active
    .sort((a, b) => (a.lastUsedAt?.getTime() || 0) - (b.lastUsedAt?.getTime() || 0))
    .slice(active.length - (MAX_ACTIVE_SESSIONS - 1));
}

export function issueTokens(user, meta = {}) {
  const now = new Date();
  const accessToken = signAccessToken(user);
  const refreshToken = createOpaqueToken();
  const nextSessions = pruneActiveSessions(user.sessions || [], now.getTime());
  nextSessions.push({
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(now.getTime() + REFRESH_TOKEN_TTL_MS),
    createdAt: now,
    lastUsedAt: now,
    userAgent: sanitizeUserAgent(meta.userAgent),
  });
  user.sessions = nextSessions;
  return { accessToken, refreshToken };
}

export async function registerUser({ name, email, password }, meta = {}) {
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanEmail = normalizeEmail(email);
  if (!cleanName) throw ApiError.badRequest('Name is required', 'VALIDATION_ERROR');
  if (cleanName.length > 80) throw ApiError.badRequest('Name must be at most 80 characters', 'VALIDATION_ERROR');
  const passwordError = validatePassword(password);
  if (passwordError) throw ApiError.badRequest(passwordError, 'VALIDATION_ERROR');

  const existing = await User.findOne({ email: cleanEmail });
  if (existing) throw ApiError.conflict('An account with this email already exists', 'EMAIL_TAKEN');

  const user = new User({ name: cleanName, email: cleanEmail, lastLoginAt: new Date() });
  await user.setPassword(password);
  const tokens = issueTokens(user, meta);
  await user.save();
  return { user, ...tokens };
}

export async function loginUser({ email, password }, meta = {}) {
  const cleanEmail = normalizeEmail(email);
  const user = await User.findOne({ email: cleanEmail }).select('+passwordHash +sessions');
  if (!user) throw ApiError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  if (user.isActive === false) {
    throw ApiError.forbidden('Your account has been deactivated. Contact an administrator.', 'ACCOUNT_DEACTIVATED');
  }

  const matches = await user.comparePassword(typeof password === 'string' ? password : '');
  if (!matches) throw ApiError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');

  user.lastLoginAt = new Date();
  const tokens = issueTokens(user, meta);
  await user.save();
  return { user, ...tokens };
}

export async function logoutUser(input) {
  const { userId, refreshToken } =
    input && typeof input === 'object' && ('userId' in input || 'refreshToken' in input)
      ? input
      : { userId: input, refreshToken: null };

  // When a refresh cookie is present, revoke only that device's session so
  // other signed-in devices stay active.
  if (refreshToken) {
    const hashed = hashToken(refreshToken);
    await User.updateOne(
      { $or: [{ 'sessions.tokenHash': hashed }, { 'sessions.previousTokenHash': hashed }] },
      {
        $pull: { sessions: { $or: [{ tokenHash: hashed }, { previousTokenHash: hashed }] } },
        $inc: { tokenVersion: 1 },
      },
    );
    return;
  }

  if (userId) {
    await User.updateOne({ _id: userId }, { $set: { sessions: [] }, $inc: { tokenVersion: 1 } });
  }
}

export async function refreshTokens(refreshToken, meta = {}) {
  if (!refreshToken) throw ApiError.unauthorized('Refresh token is required', 'MISSING_REFRESH_TOKEN');
  const hashed = hashToken(refreshToken);
  const user = await User.findOne({ 'sessions.tokenHash': hashed }).select('+sessions');

  if (!user) {
    // Detect replay of an already-rotated refresh token and revoke all sessions.
    const compromisedUser = await User.findOne({ 'sessions.previousTokenHash': hashed }).select('+sessions');
    if (compromisedUser) {
      compromisedUser.sessions = [];
      compromisedUser.tokenVersion = (compromisedUser.tokenVersion ?? 0) + 1;
      await compromisedUser.save();
      throw ApiError.unauthorized('Refresh token reuse detected. Please log in again.', 'REFRESH_TOKEN_REUSED');
    }
    throw ApiError.unauthorized('Invalid refresh token', 'INVALID_REFRESH_TOKEN');
  }

  const sessionIndex = (user.sessions || []).findIndex((s) => timingSafeEqualHex(s.tokenHash || '', hashed));
  if (sessionIndex === -1) {
    throw ApiError.unauthorized('Invalid refresh token', 'INVALID_REFRESH_TOKEN');
  }
  if (user.isActive === false) {
    user.sessions = [];
    await user.save();
    throw ApiError.forbidden('Your account has been deactivated. Contact an administrator.', 'ACCOUNT_DEACTIVATED');
  }

  const now = new Date();
  const session = user.sessions[sessionIndex];
  if (session.expiresAt && session.expiresAt.getTime() < now.getTime()) {
    user.sessions.splice(sessionIndex, 1);
    await user.save();
    throw ApiError.unauthorized('Refresh token expired', 'REFRESH_TOKEN_EXPIRED');
  }

  const newRefreshToken = createOpaqueToken();
  session.previousTokenHash = session.tokenHash;
  session.tokenHash = hashToken(newRefreshToken);
  session.expiresAt = new Date(now.getTime() + REFRESH_TOKEN_TTL_MS);
  session.lastUsedAt = now;
  const cleanUa = sanitizeUserAgent(meta.userAgent);
  if (cleanUa) session.userAgent = cleanUa;

  user.sessions = user.sessions.filter((s) => s.expiresAt && s.expiresAt.getTime() > now.getTime());
  const accessToken = signAccessToken(user);
  await user.save();
  return { user, accessToken, refreshToken: newRefreshToken };
}

export async function requestPasswordReset(email) {
  const cleanEmail = normalizeEmail(email);
  const user = await User.findOne({ email: cleanEmail });
  // Always return a generic response shape; caller must not leak existence.
  if (!user) return { resetToken: null };
  const rawToken = createOpaqueToken();
  user.passwordResetTokenHash = hashToken(rawToken);
  user.passwordResetExpiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
  await user.save();
  // In production this token is sent via email (SMTP/provider TBD in later phase).
  // For local dev, return it only when NODE_ENV !== production so flows can be tested.
  const exposeInDev = config.env !== 'production';
  if (!exposeInDev) {
    console.warn('Password reset requested in production, but email delivery is not configured yet.');
  }
  return { resetToken: exposeInDev ? rawToken : null, expiresAt: user.passwordResetExpiresAt };
}

export async function resetPassword(rawToken, newPassword, meta = {}) {
  if (!rawToken) throw ApiError.badRequest('Reset token is required', 'VALIDATION_ERROR');
  const passwordError = validatePassword(newPassword);
  if (passwordError) throw ApiError.badRequest(passwordError, 'VALIDATION_ERROR');

  const hashed = hashToken(rawToken);
  const user = await User.findOne({
    passwordResetTokenHash: hashed,
    passwordResetExpiresAt: { $gt: new Date() },
  }).select('+passwordHash +passwordResetTokenHash +sessions');
  if (!user) throw ApiError.badRequest('This password reset link is invalid or has expired', 'INVALID_RESET_TOKEN');
  if (user.isActive === false) {
    throw ApiError.forbidden('Your account has been deactivated. Contact an administrator.', 'ACCOUNT_DEACTIVATED');
  }

  await user.setPassword(newPassword);
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  user.sessions = [];
  user.passwordChangedAt = new Date();
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;

  const tokens = issueTokens(user, meta);
  await user.save();
  return { user, ...tokens };
}

export async function updateProfile(userId, { name }) {
  const cleanName = typeof name === 'string' ? name.trim() : '';
  if (!cleanName) throw ApiError.badRequest('Name is required', 'VALIDATION_ERROR');
  if (cleanName.length > 80) throw ApiError.badRequest('Name must be at most 80 characters', 'VALIDATION_ERROR');

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: { name: cleanName } },
    { new: true, runValidators: true },
  );
  if (!user) throw ApiError.notFound('User not found', 'USER_NOT_FOUND');
  return user;
}

export async function changePassword(userId, { currentPassword, newPassword }, meta = {}) {
  const user = await User.findById(userId).select('+passwordHash +sessions');
  if (!user) throw ApiError.notFound('User not found', 'USER_NOT_FOUND');

  const matches = await user.comparePassword(typeof currentPassword === 'string' ? currentPassword : '');
  if (!matches) throw ApiError.unauthorized('Current password is incorrect', 'INVALID_CREDENTIALS');

  const passwordError = validatePassword(newPassword);
  if (passwordError) throw ApiError.badRequest(passwordError, 'VALIDATION_ERROR');

  await user.setPassword(newPassword);
  user.sessions = [];
  user.passwordChangedAt = new Date();
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;

  const tokens = issueTokens(user, meta);
  await user.save();
  return { user, ...tokens };
}
