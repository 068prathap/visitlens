import * as cheerio from 'cheerio';
import { db } from './db';

const UA = 'Mozilla/5.0 (compatible; SiteTrackerHealth/1.0)';
const MAX_PAGES = +process.env.HEALTH_MAX_PAGES || 500;
const MAX_LINKS = 1500;
const CONCURRENCY = 6;

const running = (globalThis.__healthRunning ||= new Set());

async function get(url, { method = 'GET', timeout = 20000 } = {}) {
  const t0 = Date.now();
  const res = await fetch(url, {
    method,
    redirect: 'manual',
    headers: { 'User-Agent': UA, Accept: 'text/html,application/xml;q=0.9,*/*;q=0.8' },
    signal: AbortSignal.timeout(timeout),
  });
  return { res, ms: Date.now() - t0 };
}

async function getFollow(url, opts) {
  let current = url;
  let hops = 0;
  let total = 0;
  while (true) {
    const { res, ms } = await get(current, opts);
    total += ms;
    if (res.status >= 300 && res.status < 400 && res.headers.get('location') && hops < 5) {
      current = new URL(res.headers.get('location'), current).href;
      hops++;
      continue;
    }
    return { res, ms: total, finalUrl: current, redirected: hops > 0 };
  }
}

async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const idx = i++;
        await fn(items[idx], idx);
      }
    })
  );
}

const norm = (u) => {
  try {
    const x = new URL(u);
    x.hash = '';
    return x.href;
  } catch {
    return u;
  }
};

function globToRe(pattern) {
  const p = pattern.trim();
  if (!p) return null;
  return new RegExp('^' + p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
}

async function readSitemap(url, seen = new Set()) {
  if (seen.has(url) || seen.size > 50) return [];
  seen.add(url);
  const { res } = await getFollow(url);
  if (!res.ok) throw new Error(`Sitemap ${url} returned ${res.status}`);
  const xml = await res.text();
  const locs = [...xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]]+?)\s*(?:\]\]>)?\s*<\/loc>/g)].map((m) =>
    m[1].replace(/&amp;/g, '&')
  );
  if (/<sitemapindex/i.test(xml)) {
    const out = [];
    for (const sub of locs) out.push(...(await readSitemap(sub, seen)));
    return out;
  }
  return locs;
}

function issue(level, code, message) {
  return { level, code, message };
}

function checkPage($, { url, status, ms, redirected, finalUrl, xRobots }) {
  const issues = [];
  if (status >= 400) {
    issues.push(issue('error', 'status', `Page returns ${status}`));
    return { issues };
  }
  if (redirected) issues.push(issue('warning', 'redirect', `Sitemap URL redirects to ${finalUrl}`));
  if (ms > 3000) issues.push(issue('warning', 'slow', `Server took ${(ms / 1000).toFixed(1)}s to respond`));

  const robots = ($('meta[name="robots" i]').attr('content') || '') + ',' + (xRobots || '');
  const noindex = /noindex/i.test(robots);

  const title = $('head title').first().text().trim();
  if (!title) issues.push(issue('error', 'title-missing', 'No <title>'));
  else if (title.length > 65) issues.push(issue('notice', 'title-long', `Title is ${title.length} characters (Google shows about 60)`));
  else if (title.length < 25) issues.push(issue('notice', 'title-short', `Title is only ${title.length} characters`));

  const description = ($('meta[name="description" i]').attr('content') || '').trim();
  if (!description) issues.push(issue('warning', 'desc-missing', 'No meta description'));
  else if (description.length > 165) issues.push(issue('notice', 'desc-long', `Meta description is ${description.length} characters (Google shows about 155)`));
  else if (description.length < 70) issues.push(issue('notice', 'desc-short', `Meta description is only ${description.length} characters`));

  const canonical = ($('link[rel="canonical" i]').attr('href') || '').trim();
  if (!noindex) {
    if (!canonical) issues.push(issue('warning', 'canonical-missing', 'No canonical link'));
    else if (norm(new URL(canonical, finalUrl).href) !== norm(finalUrl))
      issues.push(issue('warning', 'canonical-other', `Canonical points to another URL: ${canonical}`));
  }

  const h1 = $('h1').length;
  if (h1 === 0) issues.push(issue('warning', 'h1-missing', 'No <h1> heading'));
  else if (h1 > 1) issues.push(issue('notice', 'h1-many', `${h1} <h1> headings`));

  if (!$('html').attr('lang')) issues.push(issue('notice', 'lang', 'No lang attribute on <html>'));
  if (!$('meta[name="viewport" i]').length) issues.push(issue('warning', 'viewport', 'No viewport meta (bad on phones)'));
  if (!$('meta[property="og:title"]').length || !$('meta[property="og:image"]').length)
    issues.push(issue('notice', 'og', 'Missing og:title or og:image (link previews on social)'));

  const noAlt = $('img:not([alt])').length;
  if (noAlt) issues.push(issue('notice', 'img-alt', `${noAlt} image(s) without an alt attribute`));

  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      JSON.parse($(el).text());
    } catch {
      issues.push(issue('error', 'jsonld', 'A JSON-LD schema block is not valid JSON'));
    }
  });

  const words = $('body').clone().find('script,style,noscript,svg').remove().end().text().split(/\s+/).filter(Boolean).length;
  if (words < 200 && !noindex) issues.push(issue('notice', 'thin', `Only ${words} words of text`));

  return { issues, title, description, canonical, noindex, h1, words };
}

async function pageSpeed(url) {
  const key = process.env.PAGESPEED_API_KEY;
  const api = `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(url)}&strategy=mobile&category=performance${key ? `&key=${key}` : ''}`;
  const res = await fetch(api, { signal: AbortSignal.timeout(90000) });
  if (!res.ok) return null;
  const j = await res.json();
  const lh = j.lighthouseResult;
  if (!lh) return null;
  return {
    score: Math.round((lh.categories?.performance?.score || 0) * 100),
    lcp: lh.audits?.['largest-contentful-paint']?.numericValue / 1000,
    cls: lh.audits?.['cumulative-layout-shift']?.numericValue,
    tbt: Math.round(lh.audits?.['total-blocking-time']?.numericValue || 0),
  };
}

export function isRunning(siteId) {
  return running.has(siteId);
}

export function startHealthRun(siteId) {
  if (running.has(siteId)) return null;
  const runId = db
    .prepare(`INSERT INTO health_runs (site_id, started_at, status, progress) VALUES (?, ?, 'running', 'Reading sitemap')`)
    .run(siteId, Date.now()).lastInsertRowid;
  running.add(siteId);
  runHealth(siteId, runId)
    .catch((e) => {
      db.prepare(`UPDATE health_runs SET status = 'failed', error = ?, finished_at = ? WHERE id = ?`).run(String(e.message || e), Date.now(), runId);
    })
    .finally(() => running.delete(siteId));
  return runId;
}

async function runHealth(siteId, runId) {
  const site = db.prepare('SELECT * FROM sites WHERE id = ?').get(siteId);
  const origin = `https://${site.domain}`;
  const progress = (p) => db.prepare('UPDATE health_runs SET progress = ? WHERE id = ?').run(p, runId);
  const siteIssues = [];

  let sitemapUrls = site.sitemap_url ? [site.sitemap_url] : [];
  try {
    const { res } = await getFollow(`${origin}/robots.txt`);
    if (!res.ok) siteIssues.push(issue('warning', 'robots', `robots.txt returns ${res.status}`));
    else {
      const txt = await res.text();
      if (/^\s*disallow:\s*\/\s*$/im.test(txt.split(/user-agent:\s*\*/i)[1]?.split(/user-agent:/i)[0] || ''))
        siteIssues.push(issue('error', 'robots-block', 'robots.txt blocks the whole site for all crawlers'));
      if (!sitemapUrls.length) sitemapUrls = [...txt.matchAll(/^\s*sitemap:\s*(\S+)/gim)].map((m) => m[1]);
      if (!/^\s*sitemap:/im.test(txt)) siteIssues.push(issue('notice', 'robots-sitemap', 'robots.txt does not list the sitemap'));
    }
  } catch (e) {
    siteIssues.push(issue('warning', 'robots', `Could not read robots.txt (${e.message})`));
  }
  if (!sitemapUrls.length) sitemapUrls = [`${origin}/sitemap.xml`];

  let urls = [];
  for (const sm of sitemapUrls) urls.push(...(await readSitemap(sm)));
  urls = [...new Set(urls.map(norm))];
  if (!urls.length) throw new Error('Sitemap has no URLs');
  if (urls.length > MAX_PAGES) {
    siteIssues.push(issue('notice', 'cap', `Sitemap has ${urls.length} URLs; checked the first ${MAX_PAGES}`));
    urls = urls.slice(0, MAX_PAGES);
  }

  const ignore = site.health_ignore.split('\n').map(globToRe).filter(Boolean);
  const isIgnored = (u) => {
    const p = new URL(u).pathname;
    return ignore.some((re) => re.test(p) || re.test(u));
  };

  const insertPage = db.prepare(`
    INSERT INTO health_pages (run_id, url, status, final_url, ms, title, description, canonical, noindex, ignored, h1_count, words, issues)
    VALUES (@run_id, @url, @status, @final_url, @ms, @title, @description, @canonical, @noindex, @ignored, @h1_count, @words, @issues)`);

  const pages = [];
  const links = new Map();
  const host = new URL(origin).hostname.replace(/^www\./, '');
  let done = 0;

  await pool(urls, CONCURRENCY, async (url) => {
    let row;
    try {
      const { res, ms, finalUrl, redirected } = await getFollow(url);
      const html = res.headers.get('content-type')?.includes('html') ? await res.text() : '';
      const $ = cheerio.load(html);
      const r = checkPage($, { url, status: res.status, ms, redirected, finalUrl, xRobots: res.headers.get('x-robots-tag') });
      const ignored = isIgnored(url);
      if (r.noindex && !ignored) r.issues.unshift(issue('error', 'noindex', 'Page is set to noindex but is in the sitemap'));
      if (links.size < MAX_LINKS) {
        $('a[href]').each((_, a) => {
          try {
            const u = new URL($(a).attr('href'), finalUrl);
            if (!/^https?:$/.test(u.protocol) || u.hostname.replace(/^www\./, '') !== host) return;
            const key = norm(u.href);
            if (!links.has(key)) links.set(key, new Set());
            links.get(key).add(url);
          } catch {}
        });
      }
      row = {
        run_id: runId, url, status: res.status, final_url: finalUrl, ms, title: r.title || null,
        description: r.description || null, canonical: r.canonical || null, noindex: r.noindex ? 1 : 0,
        ignored: ignored ? 1 : 0, h1_count: r.h1 ?? null, words: r.words ?? null, issues: r.issues,
      };
    } catch (e) {
      row = {
        run_id: runId, url, status: null, final_url: null, ms: null, title: null, description: null, canonical: null,
        noindex: 0, ignored: 0, h1_count: null, words: null,
        issues: [issue('error', 'fetch', `Could not load page (${e.name === 'TimeoutError' ? 'timed out' : e.message})`)],
      };
    }
    pages.push(row);
    done++;
    if (done % 5 === 0) progress(`Checked ${done} of ${urls.length} pages`);
  });

  const indexable = pages.filter((p) => p.status === 200 && !p.noindex);
  for (const field of ['title', 'description']) {
    const groups = new Map();
    for (const p of indexable) if (p[field]) groups.set(p[field], [...(groups.get(p[field]) || []), p]);
    for (const [, group] of groups)
      if (group.length > 1)
        for (const p of group)
          p.issues.push(issue('warning', `dup-${field}`, `Same ${field} as ${group.length - 1} other page(s): ${group.filter((x) => x !== p).slice(0, 3).map((x) => new URL(x.url).pathname).join(', ')}`));
  }

  const checked = new Map(pages.map((p) => [norm(p.url), p.status]));
  const toCheck = [...links.keys()].filter((u) => !checked.has(u) && !/\.(pdf|png|jpe?g|webp|gif|svg|zip|mp4)$/i.test(u));
  progress(`Checking ${toCheck.length} internal links`);
  await pool(toCheck, CONCURRENCY, async (u) => {
    try {
      let { res } = await getFollow(u, { method: 'HEAD', timeout: 15000 });
      if (res.status === 405 || res.status === 403) ({ res } = await getFollow(u, { timeout: 15000 }));
      checked.set(u, res.status);
    } catch {
      checked.set(u, 0);
    }
  });
  const byUrl = new Map(pages.map((p) => [p.url, p]));
  for (const [link, from] of links) {
    const st = checked.get(link);
    if (st == null || (st > 0 && st < 400)) continue;
    for (const f of from) byUrl.get(f)?.issues.push(issue('error', 'broken-link', `Broken link (${st || 'no response'}): ${link}`));
  }

  const tx = db.transaction(() => {
    for (const p of pages) insertPage.run({ ...p, issues: JSON.stringify(p.issues) });
  });
  tx();

  const top = db
    .prepare(
      `SELECT path FROM events WHERE site_id = ? AND type = 'pageview' AND ts > ? GROUP BY path ORDER BY COUNT(*) DESC LIMIT 4`
    )
    .all(siteId, Date.now() - 30 * 24 * 3600 * 1000)
    .map((r) => norm(origin + r.path));
  const psiTargets = [...new Set([norm(origin + '/'), ...top])].filter((u) => byUrl.has(u) || u === norm(origin + '/')).slice(0, 5);
  const setPsi = db.prepare(`UPDATE health_pages SET psi_score = ?, psi_lcp = ?, psi_cls = ?, psi_tbt = ?, issues = ? WHERE run_id = ? AND url = ?`);
  for (const [i, u] of psiTargets.entries()) {
    progress(`PageSpeed test ${i + 1} of ${psiTargets.length}`);
    try {
      const r = await pageSpeed(u);
      const p = byUrl.get(u);
      if (r && p) {
        if (r.score < 50) p.issues.push(issue('warning', 'psi', `PageSpeed (mobile) score is ${r.score}/100`));
        if (r.lcp > 4) p.issues.push(issue('warning', 'lcp', `Largest Contentful Paint is ${r.lcp.toFixed(1)}s (good is under 2.5s)`));
        if (r.cls > 0.25) p.issues.push(issue('warning', 'cls', `Layout shift (CLS) is ${r.cls.toFixed(2)} (good is under 0.1)`));
        setPsi.run(r.score, r.lcp, r.cls, r.tbt, JSON.stringify(p.issues), runId, u);
      }
    } catch {}
  }

  const count = (lvl) => pages.reduce((n, p) => n + p.issues.filter((x) => x.level === lvl && !p.ignored).length, 0) + siteIssues.filter((x) => x.level === lvl).length;
  db.prepare(
    `UPDATE health_runs SET status = 'done', finished_at = ?, progress = NULL, pages_checked = ?, errors = ?, warnings = ?, notices = ?, site_issues = ? WHERE id = ?`
  ).run(Date.now(), pages.length, count('error'), count('warning'), count('notice'), JSON.stringify(siteIssues), runId);
}

export function latestRun(siteId) {
  return db.prepare('SELECT * FROM health_runs WHERE site_id = ? ORDER BY id DESC LIMIT 1').get(siteId);
}

export function runHistory(siteId) {
  return db.prepare(`SELECT * FROM health_runs WHERE site_id = ? AND status = 'done' ORDER BY id DESC LIMIT 14`).all(siteId);
}

export function runPages(runId) {
  return db
    .prepare('SELECT * FROM health_pages WHERE run_id = ?')
    .all(runId)
    .map((p) => ({ ...p, issues: JSON.parse(p.issues) }));
}

export function runAllSites() {
  for (const s of db.prepare('SELECT id FROM sites').all()) startHealthRun(s.id);
}
