import { config } from '../config/env.js';
import * as authService from '../services/authService.js';
import { verifyAccessToken } from '../utils/token.js';

function setRefreshCookie(res, refreshToken) {
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: config.cookieSameSite,
    path: '/api/v1/auth',
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

function clearRefreshCookie(res) {
  res.clearCookie('refreshToken', {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: config.cookieSameSite,
    path: '/api/v1/auth',
  });
}

function authResponse(res, statusCode, { user, accessToken, refreshToken }, message) {
  setRefreshCookie(res, refreshToken);
  return res.status(statusCode).json({
    success: true,
    data: {
      message,
      user: user.toPublicJSON(),
      accessToken,
    },
  });
}

function sessionMeta(req) {
  return { userAgent: req.get('user-agent') };
}

export async function register(req, res, next) {
  try {
    const result = await authService.registerUser(req.validatedBody, sessionMeta(req));
    return authResponse(res, 201, result, 'Account created successfully');
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const result = await authService.loginUser(req.validatedBody, sessionMeta(req));
    return authResponse(res, 200, result, 'Logged in successfully');
  } catch (err) {
    return next(err);
  }
}

export async function logout(req, res, next) {
  try {
    let userId = null;
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme === 'Bearer' && token) {
      try {
        const payload = verifyAccessToken(token);
        userId = payload.sub;
      } catch {
        // Expired or invalid access token: still revoke via refresh cookie below.
      }
    }

    await authService.logoutUser({
      userId,
      refreshToken: req.cookies?.refreshToken || null,
    });
    clearRefreshCookie(res);
    return res.json({ success: true, data: { message: 'Logged out successfully' } });
  } catch (err) {
    return next(err);
  }
}

export async function refresh(req, res, next) {
  try {
    const result = await authService.refreshTokens(req.cookies?.refreshToken, sessionMeta(req));
    return authResponse(res, 200, result, 'Token refreshed');
  } catch (err) {
    return next(err);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    const { email } = req.validatedBody;
    const result = await authService.requestPasswordReset(email);
    const isDev = config.env !== 'production';
    return res.json({
      success: true,
      data: {
        message: 'If an account exists for that email, a password reset link has been sent.',
        ...(isDev && result.resetToken ? { devResetToken: result.resetToken } : {}),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const { token, newPassword } = req.validatedBody;
    const result = await authService.resetPassword(token, newPassword, sessionMeta(req));
    return authResponse(res, 200, result, 'Password reset successfully');
  } catch (err) {
    return next(err);
  }
}

export async function me(req, res) {
  return res.json({ success: true, data: { user: req.user.toPublicJSON() } });
}

export async function updateMe(req, res, next) {
  try {
    const user = await authService.updateProfile(req.user._id, req.validatedBody);
    return res.json({ success: true, data: { message: 'Profile updated successfully', user: user.toPublicJSON() } });
  } catch (err) {
    return next(err);
  }
}

export async function changePassword(req, res, next) {
  try {
    const result = await authService.changePassword(req.user._id, req.validatedBody, sessionMeta(req));
    return authResponse(res, 200, result, 'Password changed successfully');
  } catch (err) {
    return next(err);
  }
}
