import crypto from 'node:crypto';
import { col } from './db';

export function cleanDomain(input) {
  let d = String(input || '').trim().toLowerCase();
  d = d.replace(/^[a-z]+:\/\//, '').replace(/^www\./, '').split(/[/?#]/)[0].replace(/:\d+$/, '');
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d) || d === 'localhost' ? d : null;
}

export async function listSites(ownerId) {
  return (await col('sites')).find({ ownerId }).sort({ createdAt: 1 }).toArray();
}

export async function getSite(id, ownerId) {
  return (await col('sites')).findOne({ _id: String(id), ownerId });
}

export async function createSite({ name, domain, timezone, ownerId }) {
  const site = {
    _id: crypto.randomBytes(6).toString('base64url'),
    ownerId,
    name: String(name).trim().slice(0, 60) || domain,
    domain,
    timezone: (timezone || process.env.DEFAULT_TIMEZONE || 'UTC').replace('Asia/Calcutta', 'Asia/Kolkata'),
    goals: '',
    createdAt: new Date(),
    lastEventAt: null,
  };
  await (await col('sites')).insertOne(site);
  return site;
}

export async function updateSite(id, ownerId, fields) {
  await (await col('sites')).updateOne({ _id: id, ownerId }, { $set: fields });
}

export async function deleteSite(id, ownerId) {
  const { deletedCount } = await (await col('sites')).deleteOne({ _id: id, ownerId });
  if (deletedCount) await (await col('events')).deleteMany({ siteId: id });
}

export function snippet(origin, siteId) {
  return `<script defer src="${origin}/t.js" data-site="${siteId}"></script>`;
}
