import { User } from '../models/User.js';
import { verifyAccessToken } from '../utils/token.js';
import { ApiError } from '../utils/ApiError.js';

export async function protect(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      throw ApiError.unauthorized('Authentication token is required', 'MISSING_TOKEN');
    }
    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub);
    if (!user) throw ApiError.unauthorized('User for this token no longer exists', 'USER_NOT_FOUND');
    if (user.isActive === false) {
      throw ApiError.forbidden('Your account has been deactivated', 'ACCOUNT_DEACTIVATED');
    }
    if ((payload.tv ?? 0) !== (user.tokenVersion ?? 0)) {
      throw ApiError.unauthorized('Authentication token has been revoked', 'TOKEN_REVOKED');
    }
    req.user = user;
    req.tokenPayload = payload;
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalProtect(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) return next();
    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub);
    if (user && user.isActive !== false && (payload.tv ?? 0) === (user.tokenVersion ?? 0)) {
      req.user = user;
      req.tokenPayload = payload;
    }
  } catch {
    // Public routes proceed anonymously when no valid Bearer token is present.
  }
  return next();
}

export function restrictTo(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(ApiError.forbidden('You do not have permission to perform this action'));
    }
    return next();
  };
}
