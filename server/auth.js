import crypto from 'node:crypto';
import { get, run } from './db.js';

const SCRYPT_KEYLEN = 64;
const SESSION_COOKIE = 'nox_session';
const SESSION_TTL_DAYS = 30;

/** Hache un mot de passe avec scrypt + sel aléatoire. Format : scrypt$sel$hash */
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

/** Comparaison à temps constant pour éviter les attaques temporelles. */
export function verifyPassword(password, stored) {
  if (typeof stored !== 'string') return false;
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hash] = parts;
  const expected = Buffer.from(hash, 'hex');
  const actual = crypto.scryptSync(password, salt, expected.length);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function createSession(userId, userAgent = '') {
  const token = crypto.randomBytes(32).toString('base64url');
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  run(
    'INSERT INTO sessions (token_hash, user_id, created_at, expires_at, user_agent) VALUES (?, ?, ?, ?, ?)',
    [sha256(token), userId, now.toISOString(), expires.toISOString(), String(userAgent).slice(0, 200)],
  );
  return { token, expires };
}

export function destroySession(token) {
  if (!token) return;
  run('DELETE FROM sessions WHERE token_hash = ?', [sha256(token)]);
}

export function destroyAllSessions(userId) {
  run('DELETE FROM sessions WHERE user_id = ?', [userId]);
}

export function userFromToken(token) {
  if (!token) return null;
  const row = get(
    `SELECT u.id, u.name, u.email, u.bio, u.goal, u.level, u.avatar_color, u.created_at, s.expires_at
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?`,
    [sha256(token)],
  );
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    run('DELETE FROM sessions WHERE token_hash = ?', [sha256(token)]);
    return null;
  }
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    bio: row.bio,
    goal: row.goal,
    level: row.level,
    avatarColor: row.avatar_color,
    createdAt: row.created_at,
  };
}

export function setSessionCookie(res, token, expires) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: res.req?.secure === true,
    expires,
    path: '/',
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE, { path: '/' });
}

export function readSessionToken(req) {
  const cookie = req.headers.cookie;
  if (!cookie) return null;
  for (const part of cookie.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === SESSION_COOKIE) return decodeURIComponent(rest.join('='));
  }
  return null;
}

/** Limiteur de tentatives en mémoire (protection brute force sur l'authentification). */
const attempts = new Map();

export function tooManyAttempts(key, limit = 12, windowMs = 10 * 60 * 1000) {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || now - entry.start > windowMs) {
    attempts.set(key, { count: 1, start: now });
    return false;
  }
  entry.count += 1;
  return entry.count > limit;
}

export function clearAttempts(key) {
  attempts.delete(key);
}

export function purgeExpiredSessions() {
  run('DELETE FROM sessions WHERE expires_at < ?', [new Date().toISOString()]);
}

export const SESSION_COOKIE_NAME = SESSION_COOKIE;
