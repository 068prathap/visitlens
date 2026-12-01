import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { col } from './db';
import { COOKIE } from './cookie';

const scrypt = promisify(crypto.scrypt);
const SESSION_DAYS = 30;
const RESET_MS = 60 * 60 * 1000;
const DUMMY_HASH = `scrypt$${'0'.repeat(32)}$${'0'.repeat(128)}`;

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export async function verifyPassword(password, stored = DUMMY_HASH) {
  const [, salt, hash] = String(stored).split('$');
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = await scrypt(String(password), Buffer.from(salt, 'hex'), expected.length);
  return crypto.timingSafeEqual(actual, expected);
}

const tokenHash = (token) => crypto.createHash('sha256').update(token).digest('hex');

export async function startSession(userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);
  await (await col('sessions')).insertOne({ _id: tokenHash(token), userId, createdAt: new Date(), expiresAt });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', expires: expiresAt, path: '/',
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await (await col('sessions')).deleteOne({ _id: tokenHash(token) });
  jar.delete(COOKIE);
}

export const getUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const session = await (await col('sessions')).findOne({ _id: tokenHash(token), expiresAt: { $gt: new Date() } });
  if (!session) return null;
  return (await col('users')).findOne({ _id: session.userId }, { projection: { passwordHash: 0 } });
});

export async function createResetToken(userId) {
  const resets = await col('password_resets');
  await resets.deleteMany({ userId });
  const token = crypto.randomBytes(32).toString('base64url');
  await resets.insertOne({ _id: tokenHash(token), userId, expiresAt: new Date(Date.now() + RESET_MS) });
  return token;
}

export async function findReset(token) {
  if (!token || typeof token !== 'string') return null;
  return (await col('password_resets')).findOne({ _id: tokenHash(token), expiresAt: { $gt: new Date() } });
}

export async function resetPassword(token, password) {
  const reset = await findReset(token);
  if (!reset) return false;
  await (await col('users')).updateOne({ _id: reset.userId }, { $set: { passwordHash: await hashPassword(password) } });
  await (await col('password_resets')).deleteMany({ userId: reset.userId });
  await (await col('sessions')).deleteMany({ userId: reset.userId });
  await startSession(reset.userId);
  return true;
}

export async function requireUser() {
  const user = await getUser();
  if (!user) redirect('/login');
  return user;
}
