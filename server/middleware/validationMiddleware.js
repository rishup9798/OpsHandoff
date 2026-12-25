import { AppError } from '../utils/AppError.js';
import { isId } from '../validators/validate.js';

/** Check req.body against a schema and keep only the listed fields. */
export const validateBody = (schema) => (req, _res, next) => {
  const body = req.body ?? {};
  const clean = {};
  const errors = {};
  for (const [field, rule] of Object.entries(schema)) {
    const { value, error } = rule(body[field]);
    if (error) errors[field] = `${field} ${error}`;
    else if (value !== undefined) clean[field] = value;
  }
  if (Object.keys(errors).length) {
    return next(new AppError(400, Object.values(errors).join('. '), errors));
  }
  if (req.method === 'PATCH' && !Object.keys(clean).length) {
    return next(new AppError(400, 'Nothing to update'));
  }
  req.body = clean;
  next();
};

export const validateId = (req, _res, next, value) =>
  next(isId(value) ? undefined : new AppError(400, 'Invalid id'));
