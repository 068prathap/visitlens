import crypto from 'node:crypto';
import { db } from './db';
import { isPrivateIp } from './visitor';

const CACHE_MS = 30 * 24 * 3600 * 1000;

function hashIp(ip) {
  return crypto.createHmac('sha256', process.env.AUTH_SECRET || 'dev-secret').update('ip:' + ip).digest('hex').slice(0, 32);
}

const NOT_A_COMPANY = /telecom|telecommunication|communications?\b|broadband|cable|wireless|mobile|cellular|internet service|\bisp\b|fiber|fibre|net(work)?s? (ltd|llc|inc)|airtel|jio|reliance|bsnl|vodafone|vi india|act fibernet|hathway|comcast|verizon|at&t|t-mobile|charter|spectrum|cox |frontier|centurylink|lumen|orange|telefonica|deutsche telekom|bt |sky |virgin|rogers|bell canada|telstra|optus|singtel|starhub|amazon|aws|google|microsoft|azure|digitalocean|linode|akamai|ovh|hetzner|cloudflare|fastly|oracle cloud|alibaba|tencent|vultr|leaseweb|choopa|m247|datacamp|nordvpn|expressvpn|private internet access|proton|mullvad|zscaler|hosting|data ?cent(er|re)|colocation|servers?\b/i;

function cleanOrgName(org) {
  return String(org || '').replace(/^AS\d+\s+/, '').trim();
}

function upsertCompany(name, domain, kind) {
  const row = db.prepare('SELECT id FROM companies WHERE name = ? AND domain IS ?').get(name, domain || null);
  if (row) return row.id;
  return db.prepare('INSERT INTO companies (name, domain, kind) VALUES (?, ?, ?)').run(name, domain || null, kind).lastInsertRowid;
}

async function lookupIpinfo(ip) {
  const token = process.env.IPINFO_TOKEN;
  const url = `https://ipinfo.io/${encodeURIComponent(ip)}/json${token ? `?token=${token}` : ''}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
  if (!res.ok) throw new Error('ipinfo ' + res.status);
  const j = await res.json();
  let name = null;
  let domain = null;
  let kind = 'company';
  if (j.company?.name) {
    name = j.company.name;
    domain = j.company.domain || null;
    kind = j.company.type || 'business';
    if (kind === 'isp' || kind === 'hosting') name = null;
  } else if (j.org) {
    name = cleanOrgName(j.org);
    kind = 'network';
    if (NOT_A_COMPANY.test(name)) name = null;
  }
  if (j.privacy && (j.privacy.vpn || j.privacy.proxy || j.privacy.hosting || j.privacy.tor)) name = null;
  return { name, domain, kind, country: j.country || null, city: j.city || null };
}

export async function identify(ip, { lookup = true } = {}) {
  if (isPrivateIp(ip)) return { companyId: null, country: null, city: null };
  const key = hashIp(ip);
  const cached = db.prepare('SELECT company_id, country, city, fetched_at FROM ip_cache WHERE ip_hash = ?').get(key);
  if (cached && Date.now() - cached.fetched_at < CACHE_MS) {
    return { companyId: cached.company_id, country: cached.country, city: cached.city };
  }
  const provider = (process.env.COMPANY_PROVIDER || 'ipinfo').toLowerCase();
  if (!lookup || provider === 'none') return { companyId: null, country: null, city: null };

  try {
    const r = await lookupIpinfo(ip);
    const companyId = r.name ? upsertCompany(r.name, r.domain, r.kind) : null;
    db.prepare(
      `INSERT INTO ip_cache (ip_hash, company_id, country, city, fetched_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(ip_hash) DO UPDATE SET company_id = excluded.company_id, country = excluded.country,
       city = excluded.city, fetched_at = excluded.fetched_at`
    ).run(key, companyId, r.country, r.city, Date.now());
    return { companyId, country: r.country, city: r.city };
  } catch {
    return { companyId: null, country: null, city: null };
  }
}
