/** A small schema checker, so each route states its rules in one readable place. */
import mongoose from 'mongoose';

export const isId = (value) => typeof value === 'string' && /^[a-f\d]{24}$/i.test(value) && mongoose.isValidObjectId(value);

export const text = ({ min = 1, max = 200, optional = false } = {}) => (value) => {
  if (value === undefined && optional) return {};
  if (typeof value !== 'string') return { error: 'is required' };
  const trimmed = value.trim();
  if (trimmed.length < min) return { error: min === 1 ? 'is required' : `must be at least ${min} characters` };
  if (trimmed.length > max) return { error: `must be at most ${max} characters` };
  return { value: trimmed };
};

export const oneOf = (allowed, { optional = false } = {}) => (value) => {
  if (value === undefined && optional) return {};
  return allowed.includes(value) ? { value } : { error: `must be one of: ${allowed.join(', ')}` };
};

export const id = ({ optional = false, nullable = false } = {}) => (value) => {
  if (value === undefined && optional) return {};
  if ((value === null || value === '') && nullable) return { value: null };
  return isId(value) ? { value } : { error: 'must be a valid id' };
};

export const idList = () => (value) => {
  if (value === undefined) return {};
  if (!Array.isArray(value) || !value.every(isId)) return { error: 'must be a list of valid ids' };
  return { value: [...new Set(value)] };
};

export const date = ({ optional = false } = {}) => (value) => {
  if (value === undefined && optional) return {};
  const parsed = typeof value === 'string' ? new Date(value) : null;
  return parsed && !Number.isNaN(parsed.getTime()) ? { value: parsed } : { error: 'must be a valid date' };
};

export const email = () => (value) => {
  const ok = typeof value === 'string' && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
  return ok ? { value: value.trim().toLowerCase() } : { error: 'must be a valid email address' };
};

export const password = () => (value) => {
  if (typeof value !== 'string' || value.length < 8) return { error: 'must be at least 8 characters' };
  // bcrypt only reads the first 72 bytes.
  if (Buffer.byteLength(value) > 72) return { error: 'is too long (72 bytes maximum)' };
  return { value };
};

/** Turn every rule of a create schema into an optional one, for PATCH requests. */
export const partial = (schema) =>
  Object.fromEntries(
    Object.entries(schema).map(([key, rule]) => [key, (v) => (v === undefined ? {} : rule(v))])
  );
