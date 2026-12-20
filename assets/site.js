/* TakesAI site script (spec 007 FR-012..014), deferred on every page but /go/ and 404. Ad pixels run only
   when their ID is set, with no opt-out and no Global Privacy Control. Empty ID = off. No test IDs here. */
(function () {
  'use strict';

  // Numbers change as the app's do (app/src/ui/rolling-number.tsx, SwiftUI's numericText: a 0.32 s spring with no
  // bounce): what changed leaves half a line, blurred and fading, as the new text arrives; up when the value grows.
  // The start and end the two texts share stay put; a same-length change rolls character by character.
  var growQ = [];
  window.rollText = function (el, to, up) {
    to = String(to);
    var from = el._to != null ? el._to : el.textContent;
    if (from === to && !el._next) return;
    var reduce = !el.animate || matchMedia('(prefers-reduced-motion: reduce)').matches;
    var ms = 320, now = Date.now();
    // A fast drag sends a value every frame: a roll starts at most every 110 ms and the last value always lands,
    // so the number never sits mid-blur under the finger.
    if (!reduce && el._at && now - el._at < 110) {
      el._next = [to, up]; clearTimeout(el._wait);
      el._wait = setTimeout(function () { var n = el._next; el._next = null; el._at = 0; window.rollText(el, n[0], n[1]); }, 110 - (now - el._at));
      return;
    }
    el._next = null; clearTimeout(el._wait); clearTimeout(el._roll);
    el._to = to; el._at = now;
    if (from === to) return;
    if (reduce) { el.textContent = to; return; }
    var p = 0, s = 0;
    while (p < from.length && p < to.length && from[p] === to[p]) p++;
    while (s < from.length - p && s < to.length - p && from[from.length - 1 - s] === to[to.length - 1 - s]) s++;
    var a = from.slice(p, from.length - s), b = to.slice(p, to.length - s);
    var num = function (t) { return parseFloat(t.replace(/[^\d.]/g, '')); };
    if (up === undefined) up = !(num(to) < num(from));
    var d = up ? 0.5 : -0.5, ease = 'cubic-bezier(.22,1,.36,1)', still = { transform: 'none', filter: 'none', opacity: 1 };
    var move = function (y) { return { transform: 'translateY(' + y + 'em)', filter: 'blur(2px)', opacity: 0 }; };
    var pairs = a.length === b.length ? b.split('').map(function (c, i) { return [a[i], c]; }) : [[a, b]];
    el.textContent = to.slice(0, p);
    // Top-aligned, so a cell never makes its line taller (at line-height 1 a baseline inline-block does, and the text
    // lifts while it rolls). The cells inherit everything inline, so a page rule for spans (.o-val span is the unit's size) never reaches them.
    pairs.forEach(function (pr) {
      if (pr[0] === pr[1]) { el.append(pr[1]); return; }
      var cell = document.createElement('span'), inn = document.createElement('span');
      // The rolling texts are as wide as their own letters, not the cell (whose width eases over), with 0.15em of room each
      // side for the blur: WebKit clips a filtered box's paint to the box, and the new digits were cut on the right while the
      // cell grew (founder, 19 Dec: "they are clipped on the right and after a second, the clipping disappears").
      cell.style.cssText = 'font:inherit;letter-spacing:inherit;color:inherit;margin:0;padding:0;position:relative;display:inline-block;vertical-align:top;white-space:pre'; inn.style.cssText = 'font:inherit;letter-spacing:inherit;color:inherit;margin:0 -0.15em;padding:0 0.15em;display:block;width:max-content;white-space:pre'; inn.textContent = pr[1];
      cell.append(inn); inn.animate([move(d), still], { duration: ms, easing: ease });
      if (pr[0]) {
        var out = document.createElement('span'); out.style.cssText = 'font:inherit;letter-spacing:inherit;color:inherit;margin:0 -0.15em;padding:0 0.15em;position:absolute;left:0;top:0;white-space:pre'; out.textContent = pr[0];
        cell.append(out); out.animate([still, move(-d)], { duration: ms, easing: ease, fill: 'forwards' });
      }
      growQ.push([cell, inn, out]);
      el.append(cell);
    });
    el.append(to.slice(to.length - s));
    // A change of length eases the width over, so the text round it slides instead of jumping. Narrower: the old width
    // holds until the old text has all but gone (40% in, at this ease), so it never shows past a pill round it ("20+" to "19").
    // Wider: it opens in half the roll, ahead of the new text, so the new text never lies over the words beside it.
    // Measured once for every roll started in this task (three prices on one tap), after all their writes: one layout.
    if (!growQ.on && (growQ.on = true)) queueMicrotask(function () { growQ.on = false; var q = growQ.splice(0); q.map(function (g) {
      var pad = 2 * parseFloat(getComputedStyle(g[1]).paddingLeft) || 0; // the blur's room is not the text's width
      return [g, g[2] ? g[2].getBoundingClientRect().width - pad : 0, g[1].getBoundingClientRect().width - pad];
    }).forEach(function (m) { var g = m[0], w0 = m[1], w1 = m[2];
      if (Math.abs(w0 - w1) > 0.5) g[0].animate(w1 < w0 ? [{ width: w0 + 'px' }, { width: w0 + 'px', offset: 0.4, easing: ease }, { width: w1 + 'px' }] : [{ width: w0 + 'px' }, { width: w1 + 'px' }], { duration: w1 < w0 ? ms * 1.4 : ms * 0.55, easing: w1 < w0 ? 'linear' : ease }); });
    });
    el._roll = setTimeout(function () { el.textContent = to; }, ms + 30);
  };
  // "What's an advanced edit?" (the quiz's plans page and the home page's pricing): a popup, a native modal dialog, so
  // focus stays inside it; Got it, Escape or a tap outside closes it and focus goes back to the link. Its last row says
  // the picked plan's month (Starter 150 basic cuts; Pro 100 and Ultimate 240 advanced edits).
  var ADV = { starter: ['150', '30'], pro: ['Unlimited', '100'], ultimate: ['Unlimited', '240'] };
  document.addEventListener('DOMContentLoaded', function () {
    var adv = document.getElementById('adv-sheet');
    if (!adv || !adv.showModal) return;
    var clips = adv.querySelectorAll('video'), opener = null;
    document.querySelectorAll('[data-adv-open]').forEach(function (link) {
      link.addEventListener('click', function () {
        var pick = link.form && link.form.elements.plan, n = ADV[(pick && pick.value) || 'pro'] || ADV.pro;
        document.getElementById('adv-basic-n').textContent = n[0]; document.getElementById('adv-adv-n').textContent = n[1];
        opener = link; adv.showModal();
        var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
        clips.forEach(function (v) { v.currentTime = 0; if (!still) v.play().catch(function () {}); });
      });
    });
    adv.querySelectorAll('[data-adv-close]').forEach(function (b) { b.addEventListener('click', function () { adv.close(); }); });
    adv.addEventListener('click', function (e) { if (e.target === adv) adv.close(); }); // the backdrop
    // Tab and Shift-Tab go round inside the popup, never out to the browser's own controls.
    adv.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var f = [].filter.call(adv.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'), function (el) { return !el.disabled && el.offsetParent; });
      if (!f.length) return;
      // Moved here on every Tab: Safari skips buttons on Tab by default, which let focus out of the popup.
      var i = f.indexOf(document.activeElement); e.preventDefault();
      f[i < 0 ? (e.shiftKey ? f.length - 1 : 0) : (i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
    });
    adv.addEventListener('close', function () { clips.forEach(function (v) { v.pause(); }); if (opener) opener.focus({ focusVisible: false }); });
  });
  // Plan cards (the quiz's plans page and the home page's pricing, style.css .pcards). Monthly and yearly: each price
  // rolls from the other period's (rollText, the app's numericText) on a copy over the shown price, so the stacked prices
  // keep the column's width; every price is measured before anything is written, so a tap costs one layout (the lag the
  // founder felt, 19 Dec). The picked card opens its lines to their real height, so the card opening grows as the one
  // closing shrinks and nothing under them moves (founder, 16 Dec); they ease only once measured with the fonts in.
  function rollPrices(form, yearly) {
    if (!window.rollText || matchMedia('(prefers-reduced-motion: reduce)').matches || form.matches('.sale-on, .free-on')) return;
    [].map.call(form.querySelectorAll('.pcards .plan .price'), function (p) {
      var old = p.querySelector('.roll'); if (old) old.remove();
      var price = p.querySelector(yearly ? '.y b' : '.m b');
      return [p, price, price.getBoundingClientRect(), p.getBoundingClientRect()];
    }).forEach(function (c) {
      var p = c[0], price = c[1], at = c[2], box = c[3], small = price.parentElement.querySelector('small');
      var roll = document.createElement('span'); roll.className = 'roll'; roll.setAttribute('aria-hidden', 'true');
      roll.textContent = p.querySelector(yearly ? '.m b' : '.y b').textContent;
      p.append(roll); price.style.opacity = '0';
      // Its line is the price's own glyph box, so the digits sit exactly where the price's do.
      roll.style.top = (at.top - box.top) + 'px'; roll.style.right = (box.right - at.right) + 'px'; roll.style.lineHeight = at.height + 'px';
      window.rollText(roll, price.textContent, yearly);
      if (small) small.animate([{ opacity: 0, filter: 'blur(2px)' }, { opacity: 1, filter: 'none' }], { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)' });
      clearTimeout(p._roll); p._roll = setTimeout(function () { roll.remove(); price.style.opacity = ''; }, 360);
    });
  }
  window.measureFeats = function () {}; // the quiz calls it again as its plans step opens: hidden, every list measures 0
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.pcards').forEach(function (cards) {
      var form = cards.closest('form');
      if (form) form.addEventListener('change', function (e) { if (e.target.name === 'period') rollPrices(form, e.target.value === 'yearly'); });
      // The card a visitor picks opens; under a sticky button bar (quiz paywall 3) it is scrolled up clear of the bar once
      // open, so its last line never sits in the bar's fade (founder, 19 Dec: the chosen Ultimate card was cut off).
      var bar = cards.closest('section') && cards.closest('section').querySelector('.pw-foot');
      if (form && bar) form.addEventListener('change', function (e) {
        if (e.target.name !== 'plan') return;
        var card = e.target.closest('.plan');
        setTimeout(function () {
          var over = card.getBoundingClientRect().bottom + 12 - bar.getBoundingClientRect().top;
          if (over > 0) scrollBy({ top: over, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        }, 440); // after the card's 0.42s opening
      });
    });
    var feats = document.querySelectorAll('.pcards .feat');
    if (!feats.length) return;
    var measure = function () { feats.forEach(function (f) { f.style.setProperty('--feat-h', f.scrollHeight - parseFloat(getComputedStyle(f).paddingTop) + 11 + 'px'); }); }; // + its 10px padding and 1px rule
    window.measureFeats = measure; measure(); addEventListener('resize', measure);
    var set = function () { measure(); requestAnimationFrame(function () { requestAnimationFrame(function () { document.documentElement.classList.add('feat-set'); }); }); };
    if (document.fonts) document.fonts.ready.then(set); else set();
  });
  var META_PIXEL_ID = '4650942875177564'; // Meta dataset "takesai.app" in the Takesai business portfolio
  var TIKTOK_PIXEL_ID = 'DBSNPP3C77UCDH70LT8G'; // TikTok pixel "takesai.app" (TakesAI Business Center; AAM and enhanced postback off)
  var TOLT_PUBLIC_KEY = 'pk_CUrZedEBgvsoNZcikqPqnYPs';
  var POSTHOG_KEY = 'phc_sDnkd4gb3YDnyhYmX5fZiomP6J9dKYkG4gmCBaBH3NJG'; // public, project 732226, as assets/exp.js

  // Pages the app opens (?from=app) hide the ways to buy outside the app for the rest of the visit: links to /earn/
  // and /checkout/ carry class "not-app" (guideline 3.1.1(a); build decision "The app links a web plan to the cancel page").
  var fromApp = new URLSearchParams(location.search).get('from') === 'app';
  try {
    if (fromApp) sessionStorage.setItem('takesai.from', 'app');
    else fromApp = sessionStorage.getItem('takesai.from') === 'app';
  } catch (e) {} // storage blocked: only the page opened with ?from=app is covered
  if (fromApp) document.documentElement.classList.add('from-app');

  var KEY = 'takesai.optout';
  // data-track name -> Meta custom event (research R5)
  var EVENTS = { download: 'Download', affiliate_signup: 'AffiliateSignup', checkout_start: 'CheckoutStart', quiz_start: 'QuizStart' };
  var stopped = false; // opted out on this page, even if the browser refused to save it
  var loaded = false;

  // The tags' own scripts load once the page is idle after its load event, or at the first tap or key, whichever comes
  // first (founder, 2026-12-16, "defer them"): they no longer compete with the page on a slow phone. Every stub and queue
  // below is set up at once, so calls made meanwhile are kept and sent when the script arrives. A visit shorter than
  // that is not counted.
  var waiting = [], ready = false;
  function later(fn) { if (ready) fn(); else waiting.push(fn); }
  function release() { if (ready) return; ready = true; waiting.splice(0).forEach(function (fn) { fn(); }); }
  ['pointerdown', 'keydown'].forEach(function (t) { addEventListener(t, release, { once: true, capture: true, passive: true }); });
  function idle() { (window.requestIdleCallback || function (fn) { setTimeout(fn, 1); })(release, { timeout: 3000 }); }
  if (document.readyState === 'complete') idle(); else addEventListener('load', idle, { once: true });

  function optedOut() {
    if (stopped || navigator.globalPrivacyControl === true) return true;
    try { return localStorage.getItem(KEY) === '1'; } catch (e) { return true; } // unreadable: fail safe to out
  }

  function addScript(src, attrs) {
    var s = document.createElement('script');
    s.async = true;
    s.src = src;
    for (var k in attrs) s.setAttribute(k, attrs[k]);
    document.head.appendChild(s);
  }

  function loadPixels() {
    if (loaded || optedOut() || !(META_PIXEL_ID || TIKTOK_PIXEL_ID)) return;
    loaded = true;
    if (META_PIXEL_ID) {
      // Meta's documented base code.
      !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};
      if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
      t.src=v;s=b.getElementsByTagName(e)[0];later(function(){s.parentNode.insertBefore(t,s)})}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
      fbq('set', 'autoConfig', false, META_PIXEL_ID); // no automatic button-click or page-metadata events: only what we send
      fbq('init', META_PIXEL_ID);
      fbq('track', 'PageView');
    }
    if (TIKTOK_PIXEL_ID) {
      // TikTok's documented base code.
      !function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};n=d.createElement("script");n.type="text/javascript",n.async=!0,n.src=r+"?sdkid="+e+"&lib="+t;e=d.getElementsByTagName("script")[0];later(function(){e.parentNode.insertBefore(n,e)})};
      ttq.load(TIKTOK_PIXEL_ID);ttq.page()}(window,document,'ttq');
    }
  }

  // Returns the event_id (null if nothing sent); a server-side report reuses it so platforms count once.
  // shortcut: a tap that leaves the page may drop its event; acceptable, as we never delay navigation.
  function track(name, props) {
    if (!Object.prototype.hasOwnProperty.call(EVENTS, name) || !loaded || optedOut()) return null;
    var id = window.crypto && crypto.randomUUID ? crypto.randomUUID()
      : Date.now().toString(36) + Math.random().toString(36).slice(2);
    if (META_PIXEL_ID) fbq('trackCustom', EVENTS[name], props || {}, { eventID: id });
    if (TIKTOK_PIXEL_ID) ttq.track('ClickButton', Object.assign({ content_name: name }, props), { event_id: id });
    api.lastEventId = id;
    return id;
  }

  // Returns false if the browser refused to save the choice (it then lasts only while this page is open).
  function setOptOut(out) {
    stopped = !!out;
    var saved = true;
    // An opt-out also drops the page experiments' test id (assets/exp.js), at once.
    try { if (out) { localStorage.setItem(KEY, '1'); localStorage.removeItem('takesai.exp'); } else localStorage.removeItem(KEY); } catch (e) { saved = false; }
    if (out) {
      // Loaded vendor scripts can't be unloaded until reload (privacy-choices reloads); revoking stops their
      // own sends meanwhile. shortcut: opting back in on this same page then stays off until reload.
      if (window.fbq) fbq('consent', 'revoke');
      if (window.ttq) ttq.revokeConsent();
    } else {
      loadPixels(); // no reload needed; no-op while GPC is on
    }
    return saved;
  }

  var api = window.takesai = { track: track, lastEventId: null, optedOut: optedOut, setOptOut: setOptOut };

  loadPixels();

  // Tolt credits affiliate referrals (?ref=) for commission: attribution, not advertising, so deliberately NOT
  // gated on the ad opt-out or GPC (legal review). Sets tolt_referral/tolt_data cookies. Per docs.tolt.com 2026-11-13.
  // A referred visit (?ref=) loads it at once, so the referral is kept even if they leave or move on quickly.
  if (TOLT_PUBLIC_KEY) (new URLSearchParams(location.search).has('ref') ? function (fn) { fn(); } : later)(function () {
    addScript('https://files.tlt-cdn.com/v2/tlt.js', { 'data-tolt': TOLT_PUBLIC_KEY });
  });

  // Web analytics (M-148): PostHog project 732226 in cookieless mode, so nothing is stored in the browser and visitors
  // are counted by a daily hash on PostHog's servers (the project's "cookieless tracking" setting must stay on, or
  // PostHog drops these events). Traffic counts, not ad measurement: sent whether or not the visitor opted out, like
  // start/track.js. Page views and leaves only, plus the checkout's named events; no clicks, replay or profiles.
  if (POSTHOG_KEY) {
    // PostHog's documented snippet: queues calls until its script loads.
    !function(t,e){var o,n,p,r;e.__SV||(window.posthog&&window.posthog.__loaded)||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",r=t.getElementsByTagName("script")[0];later(function(){r.parentNode.insertBefore(p,r)});var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once unregister opt_in_capturing opt_out_capturing get_distinct_id get_session_id set_config debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
    posthog.init(POSTHOG_KEY, {
      api_host: 'https://us.i.posthog.com',
      cookieless_mode: 'always', // no cookie, no local or session storage
      person_profiles: 'never',
      capture_pageview: true,
      capture_pageleave: true,
      autocapture: false,
      capture_heatmaps: false,
      capture_dead_clicks: false,
      capture_exceptions: false,
      capture_performance: false,
      disable_session_recording: true,
      disable_surveys: true,
      advanced_disable_flags: true,
      mask_all_text: true,
      mask_all_element_attributes: true,
      session_recording: { maskAllInputs: true },
      before_send: cleanEvent,
    });
  }

  // URLs keep only the parameters that attribute a visit; everything else (Stripe's session_id, a code, an email,
  // a redeem token, a #fragment) is dropped. A referrer keeps no query at all.
  var KEEP_PARAMS = /^(utm_[a-z]+|src|ref|from|plan|period)$/;
  function cleanUrl(value, keepParams) {
    try {
      var u = new URL(value), q = new URLSearchParams();
      if (keepParams) u.searchParams.forEach(function (v, k) { if (KEEP_PARAMS.test(k)) q.append(k, v); });
      u.search = q.toString();
      u.hash = '';
      return u.href;
    } catch (e) { return value === '$direct' ? value : null; } // not a URL: PostHog's "$direct", or dropped
  }
  function cleanEvent(event) {
    [event.properties, event.$set, event.$set_once].forEach(function (props) {
      if (!props) return;
      for (var k in props) {
        if (typeof props[k] !== 'string') continue;
        if (/referrer$/i.test(k)) props[k] = cleanUrl(props[k], false);
        else if (/url$/i.test(k)) props[k] = cleanUrl(props[k], true);
      }
    });
    return event;
  }
  api.cleanUrl = cleanUrl; // for site/tools/test-tracking.mjs

  // Capture phase, no preventDefault: never blocks or delays the click.
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-track]');
    if (el) track(el.getAttribute('data-track'));
  }, true);

  // Say the signal was honoured on every "Your privacy choices" link (spec US4 scenario 3).
  if (navigator.globalPrivacyControl === true) {
    document.querySelectorAll('a[href$="privacy-choices/"]').forEach(function (a) { a.textContent += ' (GPC honoured)'; });
  }
})();

// The page's ends (founder, 16 Dec: "It should be one that Apple uses when reaching the bottom or top"): Safari and
// Chrome on a Mac, and every phone, already pull and spring back with the system's own rubber band, so they keep it.
// Only a browser without one (the Claude app's own preview) gets the same rubber band here: Apple's formula, the pull
// (1 - 1 / (x * 0.55 / h + 1)) * h for a drag of x on a screen h tall, and a critically damped spring home, no overshoot.
(function () {
  if (!/\bClaude\//.test(navigator.userAgent) || !matchMedia('(pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.documentElement.style.overscrollBehaviorY = 'none';
  var parts = [].filter.call(document.body.children, function (el) { return !/^(SCRIPT|STYLE|DIALOG)$/.test(el.tagName) && getComputedStyle(el).position !== 'fixed'; });
  var x = 0, shown = 0, idle = 0, raf = 0, from = 0, v0 = 0, t0 = 0, prev = 0, prevT = 0, falling = 0, coast = false;
  function paint(d) { shown = d; parts.forEach(function (el) { el.style.transform = d ? 'translate3d(0,' + d.toFixed(2) + 'px,0)' : ''; }); }
  // The 0.55 curve is for a finger on glass, which moves the page one to one; a trackpad's scroll is accelerated, so its
  // travel counts half, over half the screen (founder, 17 Dec: "you're able to scroll too far").
  var band = function (v) { var h = innerHeight / 2; return Math.sign(v) * (1 - 1 / (Math.abs(v) / 2 * 0.55 / h + 1)) * h; };
  var unband = function (d) { var h = innerHeight / 2; return Math.sign(d) * (h / (1 - Math.abs(d) / h) - h) / 0.55 * 2; };
  // Home on a critically damped spring from where it is and how fast it moves, as UIScrollView's bounce:
  // x(t) = (x0 + (v0 + L x0) t) e^(-L t), L = 2 pi / response (fluid-scroll's spring_back.rs, a UIScrollView replica).
  var L = 2 * Math.PI / 0.2; // back in about a third of a second, with no wait (founder: "it takes too long to scroll back")
  function home(t) {
    var s = Math.max(0, t - t0) / 1000, d = (from + (v0 + L * from) * s) * Math.exp(-L * s);
    if (s > 0.05 && Math.abs(d) < 0.3) { paint(0); x = 0; raf = 0; return; }
    paint(d); x = unband(d); raf = requestAnimationFrame(home);
  }
  function release(v) { clearTimeout(idle); from = shown; v0 = v; t0 = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(home); }
  addEventListener('wheel', function (e) {
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.target.closest('dialog, .sheet, .o-sheet, [data-scroll]')) return;
    var dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1), mag = Math.abs(dy), gap = e.timeStamp - prevT;
    // A trackpad keeps sending ever smaller events for a second after the fingers lift (momentum). Those must not pull:
    // on iOS a scroll that reaches the edge while coasting bounces off it from its speed and comes straight back.
    falling = gap < 60 && mag < prev * 0.98 ? falling + 1 : 0;
    if (coast && (gap > 120 || mag > prev * 1.3)) coast = false; // a new swipe
    prev = mag; prevT = e.timeStamp;
    var top = scrollY <= 0, end = scrollY >= document.documentElement.scrollHeight - innerHeight - 1;
    var past = (top && dy < 0) || (end && dy > 0);
    if (!shown && !past && !raf) return;
    if (coast) { if (past || shown) e.preventDefault(); return; } // the rest of a coast that already bounced
    if (!past && !shown) return;
    e.preventDefault();
    if (falling >= 3) { coast = true; release(Math.max(-4000, Math.min(4000, -dy / Math.max(gap, 8) * 1000))); return; }
    cancelAnimationFrame(raf); raf = 0;
    x -= dy; if ((top && x < 0) || (end && !top && x > 0)) x = 0; // pushed back the other way: the band gives back first
    paint(band(x));
    clearTimeout(idle); idle = setTimeout(function () { release(0); }, 45); // 45 ms with no event: the fingers lifted
  }, { passive: false });
})();
