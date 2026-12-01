import crypto from 'node:crypto';

const BOT_RE = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|monitor|uptime|curl|wget|python|axios|node-fetch|go-http|java\//i;

export function isBot(ua) {
  return !ua || BOT_RE.test(ua);
}

export function parseUA(ua = '', width = 0) {
  let browser = 'Other';
  if (/Edg\//.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/.test(ua)) browser = 'Opera';
  else if (/SamsungBrowser/.test(ua)) browser = 'Samsung';
  else if (/Firefox\//.test(ua)) browser = 'Firefox';
  else if (/Chrome\/|CriOS/.test(ua)) browser = 'Chrome';
  else if (/Safari\//.test(ua)) browser = 'Safari';

  let os = 'Other';
  if (/Windows/.test(ua)) os = 'Windows';
  else if (/iPhone|iPad|iPod/.test(ua)) os = 'iOS';
  else if (/Mac OS X/.test(ua)) os = 'macOS';
  else if (/Android/.test(ua)) os = 'Android';
  else if (/Linux/.test(ua)) os = 'Linux';

  let device = 'Desktop';
  if (/iPad|Tablet/.test(ua) || (width >= 600 && width < 1024 && /Android|Mobile/.test(ua))) device = 'Tablet';
  else if (/Mobi|iPhone|Android/.test(ua) || (width && width < 600)) device = 'Mobile';

  return { browser, os, device };
}

export function clientIp(headers) {
  const h = (k) => headers.get(k) || '';
  const ip =
    h('cf-connecting-ip') ||
    h('x-forwarded-for').split(',')[0].trim() ||
    h('x-real-ip') ||
    '';
  return ip.replace(/^::ffff:/, '');
}

export function isPrivateIp(ip) {
  return (
    !ip ||
    ip === '::1' ||
    /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(ip) ||
    /^(fc|fd|fe80)/i.test(ip)
  );
}

const secret = () => process.env.AUTH_SECRET || 'dev-secret';

export function hashIp(ip) {
  return crypto.createHmac('sha256', secret()).update('ip:' + ip).digest('hex').slice(0, 32);
}

export function dailyVisitorId(siteId, ip, ua) {
  const day = new Date().toISOString().slice(0, 10);
  return 'd_' + crypto.createHmac('sha256', secret()).update([siteId, ip, ua, day].join('|')).digest('hex').slice(0, 20);
}

export function refHost(referrer, siteDomain) {
  if (!referrer) return null;
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, '');
    if (siteDomain && (host === siteDomain || host.endsWith('.' + siteDomain))) return null;
    return host;
  } catch {
    return null;
  }
}

export const EU = new Set(
  'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH'.split(' ')
);
