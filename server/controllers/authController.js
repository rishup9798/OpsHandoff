import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import Membership from '../models/Membership.js';
import User from '../models/User.js';
import { createCompany, membershipsOf } from '../services/companyService.js';
import { AppError } from '../utils/AppError.js';

const signToken = (user) => jwt.sign({ sub: user.id, v: user.tokenVersion }, env.jwtSecret, { expiresIn: '8h', algorithm: 'HS256' });
const profile = async (user) => ({ ...user.toJSON(), memberships: await membershipsOf(user._id) });
const session = async (user) => ({ success: true, data: { token: signToken(user), user: await profile(user) } });

const createUser = async ({ name, email, password }) =>
  // Role is never read from the request, so nobody can sign up as Admin.
  User.create({ name, email, password: await bcrypt.hash(password, 10) });

/** An account with no company yet: it sees nothing until invited or approved. */
export async function register(req, res) {
  res.status(201).json(await session(await createUser(req.body)));
}

/** A new company and its first administrator, in one step. */
export async function registerCompany(req, res) {
  if (req.body.password !== req.body.confirmPassword) throw new AppError(400, 'The passwords do not match');
  const user = await createUser(req.body);
  try {
    await createCompany(user, req.body);
  } catch (error) {
    await user.deleteOne(); // no half-registered account is left behind
    throw error;
  }
  res.status(201).json(await session(user));
}

export async function login(req, res) {
  const user = await User.findOne({ email: req.body.email }).select('+password');
  const valid = user && (await bcrypt.compare(req.body.password, user.password));
  if (!valid) throw new AppError(401, 'Incorrect email or password');
  if (user.status !== 'active') throw new AppError(403, 'This account is suspended');
  res.json(await session(user));
}

export const me = async (req, res) => res.json({ success: true, data: await profile(req.user) });

export async function updateProfile(req, res) {
  const { name, occupation } = req.body;
  if (name) req.user.name = name;
  await req.user.save();
  // A job title belongs to the current company. It changes no permission.
  if (occupation !== undefined) {
    const companyId = req.headers['x-company-id'];
    const own = await Membership.find({ userId: req.user._id, status: 'active' });
    const target = own.find((m) => String(m.companyId) === companyId) ?? (own.length === 1 ? own[0] : null);
    if (!target) throw new AppError(403, 'You do not have access to this company workspace');
    target.occupation = occupation;
    await target.save();
  }
  res.json({ success: true, data: await profile(req.user) });
}

export async function changePassword(req, res) {
  const user = await User.findById(req.user.id).select('+password');
  if (!(await bcrypt.compare(req.body.currentPassword, user.password))) {
    throw new AppError(400, 'Current password is incorrect');
  }
  user.password = await bcrypt.hash(req.body.newPassword, 10);
  user.tokenVersion += 1; // signs out every other session
  await user.save();
  res.json(await session(user)); // fresh token for this session
}
