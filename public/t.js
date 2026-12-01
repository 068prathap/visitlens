(function () {
  var s = document.currentScript;
  if (!s || window.visitlens) return;
  var site = s.getAttribute('data-site');
  if (!site) return;
  var api = (s.getAttribute('data-api') || new URL(s.src).origin) + '/api/collect';
  var useStorage = s.getAttribute('data-storage') !== 'none';
  if (navigator.webdriver && !/[?&]fp_test=1/.test(location.search)) return;

  function rid() {
    return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  }
  function store(key, ttlMs) {
    if (!useStorage) return '';
    try {
      var raw = localStorage.getItem(key);
      var now = Date.now();
      if (raw) {
        var p = raw.split('|');
        if (!ttlMs || now - +p[1] < ttlMs) {
          localStorage.setItem(key, p[0] + '|' + now);
          return p[0];
        }
      }
      var id = rid();
      localStorage.setItem(key, id + '|' + now);
      return id;
    } catch (e) {
      return '';
    }
  }

  var visitor = store('_fp_v', 0);
  var session = store('_fp_s', 30 * 60 * 1000) || rid();
  var utm = {};
  (function () {
    var q = new URLSearchParams(location.search);
    ['utm_source', 'utm_medium', 'utm_campaign'].forEach(function (k) {
      var v = q.get(k);
      if (v) utm[k] = v.slice(0, 100);
    });
  })();

  var firstView = true;
  function externalReferrer() {
    try {
      return document.referrer && new URL(document.referrer).host !== location.host ? document.referrer : '';
    } catch (e) {
      return '';
    }
  }

  function send(type, extra) {
    var body = {
      s: site, t: type, v: visitor, ss: session,
      p: location.pathname, ti: document.title.slice(0, 200), w: window.innerWidth, pid: pageId,
    };
    if (type === 'pageview' && firstView) {
      firstView = false;
      body.r = externalReferrer();
      for (var k in utm) body[k] = utm[k];
    }
    for (var e in extra) body[e] = extra[e];
    var data = JSON.stringify(body);
    if (navigator.sendBeacon && navigator.sendBeacon(api, new Blob([data], { type: 'text/plain' }))) return;
    fetch(api, { method: 'POST', body: data, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(function () {});
  }

  var visibleMs, visibleSince, maxScroll, lastPath, pagePath, pageId, leaveSent;
  function scrollPct() {
    var h = document.documentElement;
    var total = Math.max(h.scrollHeight, document.body ? document.body.scrollHeight : 0) - window.innerHeight;
    if (total <= 0) return 100;
    return Math.min(100, Math.round(((window.scrollY || h.scrollTop) / total) * 100));
  }
  function onScroll() {
    var p = scrollPct();
    if (p > maxScroll) maxScroll = p;
  }
  function startPage() {
    pagePath = location.pathname;
    pageId = rid();
    visibleMs = 0;
    visibleSince = document.visibilityState === 'visible' ? Date.now() : 0;
    maxScroll = 0;
    leaveSent = false;
    send('pageview');
    setTimeout(onScroll, 500);
  }
  function leave() {
    if (leaveSent) return;
    if (visibleSince) visibleMs += Date.now() - visibleSince;
    visibleSince = 0;
    leaveSent = true;
    send('leave', { p: pagePath, sec: Math.round(visibleMs / 1000), sc: maxScroll });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      leave();
    } else if (leaveSent) {
      leaveSent = false;
      visibleSince = Date.now();
    } else {
      visibleSince = Date.now();
    }
  });
  window.addEventListener('pagehide', leave);

  function onRoute() {
    var now = location.pathname + location.search;
    if (now === lastPath) return;
    lastPath = now;
    leave();
    setTimeout(startPage, 0);
  }
  ['pushState', 'replaceState'].forEach(function (fn) {
    var orig = history[fn];
    history[fn] = function () {
      var r = orig.apply(this, arguments);
      onRoute();
      return r;
    };
  });
  window.addEventListener('popstate', onRoute);

  document.addEventListener('click', function (ev) {
    var el = ev.target && ev.target.closest && ev.target.closest('[data-track],a,button,[role="button"],input[type="submit"]');
    if (!el) return;
    var label = el.getAttribute('data-track') || el.getAttribute('aria-label') || el.innerText || el.value || el.title || '';
    label = label.replace(/\s+/g, ' ').trim().slice(0, 80);
    var href = el.tagName === 'A' ? el.href : '';
    if (!label && !href) return;
    send('click', { l: label, h: href.slice(0, 300) });
  }, true);

  document.addEventListener('submit', function (ev) {
    var f = ev.target;
    var label = f.getAttribute('data-track') || f.getAttribute('name') || f.id || f.getAttribute('action') || 'form';
    send('form', { l: String(label).slice(0, 80) });
  }, true);

  window.visitlens = {
    track: function (name, props) {
      send('custom', { l: String(name).slice(0, 80), h: props && props.label ? String(props.label).slice(0, 300) : '' });
    },
  };

  lastPath = location.pathname + location.search;
  startPage();
})();
