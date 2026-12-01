import { MongoClient } from 'mongodb';

const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/visitlens';
const RETENTION_DAYS = +process.env.RETENTION_DAYS || 400;

async function connect() {
  const client = new MongoClient(uri, { maxPoolSize: 10 });
  await client.connect();
  const db = client.db();
  await Promise.all([
    db.collection('events').createIndex({ siteId: 1, ts: -1 }),
    db.collection('events').createIndex({ siteId: 1, type: 1, ts: -1 }),
    db.collection('events').createIndex({ ts: 1 }, { expireAfterSeconds: RETENTION_DAYS * 24 * 3600 }),
    db.collection('users').createIndex({ email: 1 }, { unique: true }),
    db.collection('sessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection('sites').createIndex({ ownerId: 1, createdAt: 1 }),
    db.collection('password_resets').createIndex({ userId: 1 }),
    db.collection('password_resets').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ]).catch(() => {});
  return db;
}

const g = globalThis;
export function getDb() {
  if (!g.__visitlensDb) {
    g.__visitlensDb = connect().catch((e) => {
      g.__visitlensDb = null;
      throw e;
    });
  }
  return g.__visitlensDb;
}

export async function col(name) {
  return (await getDb()).collection(name);
}
