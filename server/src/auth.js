import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from './db.js';
import { HttpError, asyncHandler } from './http.js';
import { mapUser } from './mappers.js';

export function tokenSecret() {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Set JWT_SECRET to a long random value before starting in production.');
  }
  return 'dev-only-marlow-secret';
}

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, tokenSecret(), { expiresIn: '7d' });
}

export async function attachUser(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) throw new HttpError(401, 'Sign in to continue.');
  let payload;
  try {
    payload = jwt.verify(token, tokenSecret());
  } catch {
    throw new HttpError(401, 'Your session has ended. Sign in again.');
  }
  const rows = await query(
    'SELECT id, full_name, email, phone, role, created_at FROM users WHERE id = $1',
    [payload.sub],
  );
  if (!rows[0]) throw new HttpError(401, 'Sign in to continue.');
  req.user = mapUser(rows[0]);
}

export const requireAuth = asyncHandler(async (req, res, next) => {
  await attachUser(req);
  next();
});

export const requireAdmin = asyncHandler(async (req, res, next) => {
  await attachUser(req);
  if (req.user.role !== 'admin') throw new HttpError(403, 'Administrator access only.');
  next();
});

export async function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

export async function checkPassword(password, hash) {
  return bcrypt.compare(password, hash);
}
