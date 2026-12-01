import { col } from '@/lib/db';
import { clientIp, dailyVisitorId, isBot, parseUA, refHost } from '@/lib/visitor';

export const runtime = 'nodejs';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};
const TYPES = new Set(['pageview', 'leave', 'click', 'form', 'custom']);
const ok = () => new Response(null, { status: 204, headers: CORS });
const str = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);
const int = (v, max) => (Number.isFinite(+v) ? Math.max(0, Math.min(max, Math.round(+v))) : null);

function originAllowed(req, domain) {
  const src = req.headers.get('origin') || req.headers.get('referer');
  if (!src) return true;
  try {
    const host = new URL(src).hostname.replace(/^www\./, '');
    return host === domain || host.endsWith('.' + domain) || host === 'localhost' || host === '127.0.0.1';
  } catch {
    return false;
  }
}

function geo(headers) {
  const dec = (v) => {
    try {
      return v ? decodeURIComponent(v) : null;
    } catch {
      return v;
    }
  };
  return {
    country: headers.get('x-vercel-ip-country') || headers.get('cf-ipcountry') || null,
    city: dec(headers.get('x-vercel-ip-city')),
  };
}

export function OPTIONS() {
  return ok();
}

export async function POST(req) {
  let b;
  try {
    const text = await req.text();
    if (text.length > 4000) return ok();
    b = JSON.parse(text);
  } catch {
    return ok();
  }
  const ua = req.headers.get('user-agent') || '';
  if (!b || !TYPES.has(b.t) || isBot(ua)) return ok();

  const sites = await col('sites');
  const site = await sites.findOne({ _id: String(b.s || '') }, { projection: { domain: 1 } });
  if (!site || !originAllowed(req, site.domain)) return ok();

  const ip = clientIp(req.headers);
  const { browser, os, device } = parseUA(ua, +b.w || 0);
  const visitorId = str(b.v, 40) || dailyVisitorId(site._id, ip, ua);
  const { country, city } = geo(req.headers);

  const event = {
    siteId: site._id,
    ts: new Date(),
    type: b.t,
    visitorId,
    sessionId: str(b.ss, 40) || visitorId,
    path: str(b.p, 300) || '/',
    title: str(b.ti, 200),
    country,
    city,
    device,
    browser,
    os,
  };
  if (b.t === 'pageview') {
    event.referrer = refHost(b.r, site.domain);
    event.utmSource = str(b.utm_source, 100);
    event.utmMedium = str(b.utm_medium, 100);
    event.utmCampaign = str(b.utm_campaign, 100);
  }
  if (b.t === 'leave') {
    event.pageId = str(b.pid, 40);
    event.seconds = int(b.sec, 3600);
    event.scroll = int(b.sc, 100);
  }
  if (b.t === 'click' || b.t === 'form' || b.t === 'custom') {
    event.label = str(b.l, 80);
    event.href = str(b.h, 300);
  }

  await (await col('events')).insertOne(event);
  sites.updateOne({ _id: site._id }, { $set: { lastEventAt: event.ts } }).catch(() => {});
  return ok();
}
