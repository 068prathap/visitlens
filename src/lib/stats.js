import { col } from './db';

const DAY = 24 * 3600 * 1000;
export const RANGES = [
  { value: '1', label: 'Today' },
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
];

const MAX_DAYS = 400;
const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !Number.isNaN(Date.parse(s));
const addDays = (s, n) => new Date(Date.parse(s) + n * DAY).toISOString().slice(0, 10);

function offsetMinutes(timeZone, date) {
  const name = new Intl.DateTimeFormat('en', { timeZone, timeZoneName: 'longOffset' })
    .formatToParts(date)
    .find((p) => p.type === 'timeZoneName').value;
  const m = name.match(/([+-])(\d{2}):(\d{2})/);
  return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) : 0;
}

function midnight(day, timeZone) {
  const utc = Date.parse(day);
  const first = utc - offsetMinutes(timeZone, new Date(utc)) * 60000;
  return new Date(utc - offsetMinutes(timeZone, new Date(first)) * 60000);
}

export function dayIn(timeZone, date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

export function rangeFromParam(r, start, end, timeZone = 'UTC') {
  if (isDay(start) && isDay(end)) {
    const today = dayIn(timeZone);
    if (start > end) [start, end] = [end, start];
    if (end > today) end = today;
    if (start > end) start = end;
    if (Date.parse(end) - Date.parse(start) >= MAX_DAYS * DAY) start = addDays(end, 1 - MAX_DAYS);
    const days = Math.round((Date.parse(end) - Date.parse(start)) / DAY) + 1;
    const from = midnight(start, timeZone);
    const to = midnight(addDays(end, 1), timeZone);
    return { custom: true, start, end, days, from, to, prevFrom: new Date(from - (to - from)) };
  }
  const days = [1, 7, 30, 90].includes(+r) ? +r : 7;
  const to = new Date();
  return { days, from: new Date(to - days * DAY), to, prevFrom: new Date(to - 2 * days * DAY) };
}

export function parseGoals(text = '') {
  return String(text)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const i = line.indexOf(':');
      if (i < 1) return null;
      const kind = line.slice(0, i).trim().toLowerCase();
      const value = line.slice(i + 1).trim();
      if (!['click', 'page', 'form', 'custom'].includes(kind) || !value) return null;
      return { kind, value, line };
    })
    .filter(Boolean);
}

const esc = (s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&');

function goalMatch(g) {
  if (g.kind === 'page') {
    if (g.value.includes('*')) return { type: 'pageview', path: { $regex: '^' + esc(g.value).replace(/\\\*|\*/g, '.*') + '$' } };
    return { type: 'pageview', path: g.value };
  }
  if (g.value === '*') return { type: g.kind };
  return { type: g.kind, label: { $regex: esc(g.value), $options: 'i' } };
}

const perPageView = [
  { $group: { _id: { $ifNull: ['$pageId', '$_id'] }, path: { $first: '$path' }, seconds: { $max: '$seconds' }, scroll: { $max: '$scroll' } } },
];

const sizeOf = (arr) => (arr && arr[0] ? arr[0].n : 0);

async function kpis(events, siteId, from, to) {
  const [r] = await events
    .aggregate([
      { $match: { siteId, ts: { $gte: from, $lt: to }, type: { $in: ['pageview', 'leave'] } } },
      {
        $facet: {
          pageviews: [{ $match: { type: 'pageview' } }, { $count: 'n' }],
          visitors: [{ $match: { type: 'pageview' } }, { $group: { _id: '$visitorId' } }, { $count: 'n' }],
          sessions: [{ $match: { type: 'pageview' } }, { $group: { _id: '$sessionId' } }, { $count: 'n' }],
          visitTime: [
            { $match: { type: 'leave', seconds: { $gt: 0 } } },
            { $group: { _id: { $ifNull: ['$pageId', '$_id'] }, sessionId: { $first: '$sessionId' }, seconds: { $max: '$seconds' } } },
            { $group: { _id: '$sessionId', seconds: { $sum: '$seconds' } } },
            { $group: { _id: null, seconds: { $avg: '$seconds' } } },
          ],
        },
      },
    ])
    .toArray();
  const t = r.visitTime[0];
  return {
    visitors: sizeOf(r.visitors),
    sessions: sizeOf(r.sessions),
    pageviews: sizeOf(r.pageviews),
    visitSeconds: t ? Math.round(t.seconds) : null,
  };
}

function bucketKeys(days, to, timeZone) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
  });
  const key = (d) => {
    const p = Object.fromEntries(fmt.formatToParts(d).map((x) => [x.type, x.value]));
    return days === 1 ? `${p.year}-${p.month}-${p.day} ${p.hour}:00` : `${p.year}-${p.month}-${p.day}`;
  };
  const steps = days === 1 ? 24 : days;
  const unit = days === 1 ? 3600 * 1000 : DAY;
  return Array.from({ length: steps }, (_, i) => key(new Date(to - (steps - 1 - i) * unit)));
}

export async function overview(site, range) {
  const events = await col('events');
  const { from, to, prevFrom, days } = range;
  const siteId = site._id;
  const timeZone = site.timezone || process.env.DEFAULT_TIMEZONE || 'UTC';
  const pv = { siteId, type: 'pageview', ts: { $gte: from, $lt: to } };
  const agg = (pipeline) => events.aggregate(pipeline, { allowDiskUse: true }).toArray();
  const top = (field, limit = 10) =>
    agg([
      { $match: pv },
      { $group: { _id: { $ifNull: [`$${field}`, 'Unknown'] }, v: { $addToSet: '$visitorId' } } },
      { $project: { name: '$_id', n: { $size: '$v' } } },
      { $sort: { n: -1 } },
      { $limit: limit },
    ]);

  const goals = parseGoals(site.goals);

  const [now, prev, live, seriesRows, pageRows, leaveRows, entries, sources, campaigns, clicks, forms, countries, devices, browsers, os, goalCounts] =
    await Promise.all([
      kpis(events, siteId, from, to),
      kpis(events, siteId, prevFrom, from),
      agg([
        { $match: { siteId, ts: { $gte: new Date(Date.now() - 5 * 60 * 1000) } } },
        { $group: { _id: '$visitorId' } },
        { $count: 'n' },
      ]).then(sizeOf),
      agg([
        { $match: pv },
        {
          $group: {
            _id: { $dateToString: { date: '$ts', timezone: timeZone, format: days === 1 ? '%Y-%m-%d %H:00' : '%Y-%m-%d' } },
            v: { $addToSet: '$visitorId' },
            pageviews: { $sum: 1 },
          },
        },
        { $project: { visitors: { $size: '$v' }, pageviews: 1 } },
      ]),
      agg([
        { $match: pv },
        { $group: { _id: '$path', views: { $sum: 1 }, v: { $addToSet: '$visitorId' } } },
        { $project: { views: 1, visitors: { $size: '$v' } } },
        { $sort: { views: -1 } },
        { $limit: 50 },
      ]),
      agg([
        { $match: { siteId, type: 'leave', seconds: { $gt: 0 }, ts: { $gte: from, $lt: to } } },
        ...perPageView,
        { $group: { _id: '$path', seconds: { $avg: '$seconds' }, scroll: { $avg: '$scroll' } } },
      ]),
      agg([
        { $match: pv },
        { $sort: { ts: 1 } },
        { $group: { _id: '$sessionId', path: { $first: '$path' } } },
        { $group: { _id: '$path', n: { $sum: 1 } } },
        { $sort: { n: -1 } },
        { $limit: 10 },
        { $project: { name: '$_id', n: 1 } },
      ]),
      agg([
        { $match: pv },
        { $sort: { ts: 1 } },
        { $group: { _id: '$sessionId', src: { $first: { $ifNull: ['$utmSource', { $ifNull: ['$referrer', 'Direct'] }] } } } },
        { $group: { _id: '$src', n: { $sum: 1 } } },
        { $sort: { n: -1 } },
        { $limit: 15 },
        { $project: { name: '$_id', n: 1 } },
      ]),
      agg([
        { $match: { ...pv, utmCampaign: { $ne: null } } },
        {
          $group: {
            _id: { source: '$utmSource', medium: '$utmMedium', campaign: '$utmCampaign' },
            s: { $addToSet: '$sessionId' },
          },
        },
        { $project: { _id: 0, source: '$_id.source', medium: '$_id.medium', campaign: '$_id.campaign', n: { $size: '$s' } } },
        { $sort: { n: -1 } },
        { $limit: 15 },
      ]),
      agg([
        { $match: { siteId, type: { $in: ['click', 'custom'] }, ts: { $gte: from, $lt: to } } },
        { $group: { _id: { label: '$label', href: '$href', type: '$type' }, n: { $sum: 1 }, v: { $addToSet: '$visitorId' } } },
        { $project: { _id: 0, label: '$_id.label', href: '$_id.href', type: '$_id.type', n: 1, visitors: { $size: '$v' } } },
        { $sort: { n: -1 } },
        { $limit: 20 },
      ]),
      agg([
        { $match: { siteId, type: 'form', ts: { $gte: from, $lt: to } } },
        { $group: { _id: { label: '$label', path: '$path' }, n: { $sum: 1 } } },
        { $project: { _id: 0, label: '$_id.label', path: '$_id.path', n: 1 } },
        { $sort: { n: -1 } },
        { $limit: 10 },
      ]),
      top('country'),
      top('device'),
      top('browser'),
      top('os'),
      Promise.all(
        goals.map((g) =>
          agg([
            { $match: { siteId, ts: { $gte: from, $lt: to }, ...goalMatch(g) } },
            { $group: { _id: '$visitorId' } },
            { $count: 'n' },
          ]).then(sizeOf)
        )
      ),
    ]);

  const byKey = Object.fromEntries(seriesRows.map((r) => [r._id, r]));
  const series = bucketKeys(days, new Date(to - 1), timeZone).map((key) => ({
    key,
    visitors: byKey[key]?.visitors || 0,
    pageviews: byKey[key]?.pageviews || 0,
  }));

  const leaveByPath = Object.fromEntries(leaveRows.map((r) => [r._id, r]));
  const pages = pageRows.map((p) => ({
    path: p._id,
    views: p.views,
    visitors: p.visitors,
    seconds: leaveByPath[p._id] ? Math.round(leaveByPath[p._id].seconds) : null,
    scroll: leaveByPath[p._id] ? Math.round(leaveByPath[p._id].scroll) : null,
  }));

  return {
    now, prev, live, series, pages, entries, sources, campaigns, clicks, forms,
    countries, devices, browsers, os,
    goals: goals.map((g, i) => ({ ...g, visitors: goalCounts[i], rate: now.visitors ? (goalCounts[i] / now.visitors) * 100 : 0 })),
    timeZone,
  };
}

export async function siteCards(sites) {
  const events = await col('events');
  const since = new Date(Date.now() - 7 * DAY);
  const rows = await events
    .aggregate([
      { $match: { siteId: { $in: sites.map((s) => s._id) }, type: 'pageview', ts: { $gte: since } } },
      { $group: { _id: '$siteId', v: { $addToSet: '$visitorId' }, pageviews: { $sum: 1 } } },
      { $project: { visitors: { $size: '$v' }, pageviews: 1 } },
    ])
    .toArray();
  const by = Object.fromEntries(rows.map((r) => [r._id, r]));
  return sites.map((s) => ({ ...s, visitors7: by[s._id]?.visitors || 0, pageviews7: by[s._id]?.pageviews || 0 }));
}
