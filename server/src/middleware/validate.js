import { ApiError } from '../utils/ApiError.js';

export function validateBody(schemaFn) {
  return (req, res, next) => {
    const result = schemaFn(req.body || {});
    if (result.error) return next(ApiError.badRequest(result.error, 'VALIDATION_ERROR'));
    req.validatedBody = result.value;
    return next();
  };
}
