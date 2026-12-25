import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';

export async function protect(req, _res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new AppError(401, 'Please log in to continue');

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    throw new AppError(401, 'Your session has expired. Please log in again');
  }

  const user = await User.findById(payload.sub);
  if (!user) throw new AppError(401, 'This account no longer exists');
  if (user.status !== 'active') throw new AppError(403, 'This account is suspended');
  if ((payload.v ?? 0) !== user.tokenVersion) {
    throw new AppError(401, 'Your session has expired. Please log in again');
  }
  req.user = user;
  next();
}
