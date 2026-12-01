import { col } from './db';
import { hashPassword } from './auth';

export async function findUserByEmail(email) {
  return (await col('users')).findOne({ email });
}

export async function createUser({ name, email, password }) {
  const users = await col('users');
  if (await users.findOne({ email }, { projection: { _id: 1 } })) return null;
  const user = {
    name: name || email.split('@')[0],
    email,
    passwordHash: await hashPassword(password),
    createdAt: new Date(),
  };
  try {
    const { insertedId } = await users.insertOne(user);
    user._id = insertedId;
  } catch (e) {
    if (e.code === 11000) return null;
    throw e;
  }
  return user;
}
