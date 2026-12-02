(function () {
  var s = document.currentScript;
  if (!s || window.visitlens) return;
  var site = s.getAttribute('data-site');
  if (!site) return;
  var api = (s.getAttribute('data-api') || new URL(s.src).origin) + '/api/collect';
  var useStorage = s.getAttribute('data-storage') !== 'none';
  if (navigator.webdriver && !/[?&]vl_test=1/.test(location.search)) return;

  var AWAY = 30 * 60 * 1000;

  function rid() {
    return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  }
  function visitorId() {
    if (!useStorage) return '';
    try {
      var id = localStorage.getItem('_vl_v');
      if (!id) {
        id = rid();
        localStorage.setItem('_vl_v', id);
      }
      return id;
    } catch (e) {
      return '';
    }
  }

  var visitor = visitorId();
  var session = '', lastActive = 0, lastSaved = 0, pageSession = '';

  function readSession() {
    if (!useStorage) return;
    try {
      var p = (localStorage.getItem('_vl_s') || '').split('|');
      if (p[0] && +p[1] >= lastActive) {
        session = p[0];
        lastActive = +p[1];
      }
    } catch (e) {}
  }
  function saveSession(now, force) {
    lastActive = now;
    if (!useStorage || (!force && now - lastSaved < 15000)) return;
    lastSaved = now;
    try {
      localStorage.setItem('_vl_s', session + '|' + now);
    } catch (e) {}
  }
  function keepSession() {
    var now = Date.now();
    readSession();
    if (!session || now - lastActive >= AWAY) {
      session = rid();
      saveSession(now, true);
    } else {
      saveSession(now);
    }
  }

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
      s: site, t: type, v: visitor, ss: useStorage ? session : '',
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
    keepSession();
    pageSession = session;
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
    send('leave', { p: pagePath, sec: Math.round(visibleMs / 1000), sc: maxScroll, ss: useStorage ? pageSession : '' });
  }
  function stillHere() {
    keepSession();
    if (session !== pageSession) {
      leave();
      startPage();
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      leave();
      return;
    }
    leaveSent = false;
    visibleSince = Date.now();
    stillHere();
  });
  window.addEventListener('pagehide', leave);

  var lastBeat = Date.now();
  setInterval(function () {
    var now = Date.now();
    if (now - lastBeat > 3 * 60 * 1000 && visibleSince) {
      visibleMs += Math.max(0, lastBeat - visibleSince);
      visibleSince = now;
    }
    lastBeat = now;
    if (document.visibilityState === 'visible') stillHere();
  }, 60 * 1000);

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
    stillHere();
    send('click', { l: label, h: href.slice(0, 300) });
  }, true);

  document.addEventListener('submit', function (ev) {
    var f = ev.target;
    var label = f.getAttribute('data-track') || f.getAttribute('name') || f.id || f.getAttribute('action') || 'form';
    stillHere();
    send('form', { l: String(label).slice(0, 80) });
  }, true);

  window.visitlens = {
    track: function (name, props) {
      stillHere();
      send('custom', { l: String(name).slice(0, 80), h: props && props.label ? String(props.label).slice(0, 300) : '' });
    },
  };

  lastPath = location.pathname + location.search;
  startPage();
})();
