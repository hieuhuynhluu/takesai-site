/* Page experiments (docs/marketing/web-experiments.md): the home page, the quiz and the checkout show one variant per
   visitor, chosen here before the first paint and kept in this browser, so it never flashes or changes. Loaded in the
   head, after the stylesheets, without defer. No experiment on, an opt-out, Global Privacy Control, a page the app
   opened, or storage that can't be read: the control shows, nothing is kept and nothing is sent. */
(function () {
  'use strict';
  // key: the PostHog feature flag of the experiment (project 732226). variants: share of visitors in whole percent,
  // adding up to 100. Turn one on only with its privacy line live and the founder's go (web-experiments.md, "Launch").
  // Never turn one off and on again mid-run: with none on, the stored id is dropped and variants are dealt anew.
  var EXPERIMENTS = {
    'home-headline': { on: false, variants: { control: 50, test: 50 } },
  };
  var POSTHOG_KEY = 'phc_sDnkd4gb3YDnyhYmX5fZiomP6J9dKYkG4gmCBaBH3NJG'; // public, the same key as start/config.js
  var CAPTURE = 'https://us.i.posthog.com/i/v0/e/';
  var KEY = 'takesai.exp';
  var has = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  var on = Object.keys(EXPERIMENTS).filter(function (k) { return EXPERIMENTS[k].on; });
  var state = null; // { id: 'web-<uuid>', v: { key: variant } } while this visitor is in the experiments

  try {
    var fromApp = new URLSearchParams(location.search).get('from') === 'app' || sessionStorage.getItem('takesai.from') === 'app';
    // The same opt-out as assets/site.js, read here because site.js runs after the first paint.
    var out = navigator.globalPrivacyControl === true || localStorage.getItem('takesai.optout') === '1';
    var bot = /bot|crawl|spider|slurp|headless|lighthouse/i.test(navigator.userAgent); // search engines see the control
    if (!on.length || out || fromApp || bot || !window.crypto || !crypto.randomUUID) localStorage.removeItem(KEY);
    else {
      try { state = JSON.parse(localStorage.getItem(KEY)); } catch (e) { state = null; } // a damaged value is dealt anew
      if (!state || typeof state.id !== 'string' || !/^web-[0-9a-f-]{36}$/.test(state.id) || typeof state.v !== 'object' || !state.v) {
        state = { id: 'web-' + crypto.randomUUID(), v: {} };
      }
      on.forEach(function (k) {
        var vs = EXPERIMENTS[k].variants, r = Math.random() * 100, n = 0;
        if (has(vs, state.v[k])) return; // sticky: the variant dealt on the first visit
        for (var name in vs) { n += vs[name]; if (r < n) { state.v[k] = name; return; } }
        state.v[k] = 'control';
      });
      localStorage.setItem(KEY, JSON.stringify(state));
    }
  } catch (e) { state = null; } // storage blocked or unreadable: the control, nothing sent

  var enrolled = function (k) { return !!state && on.indexOf(k) >= 0; };
  var props = {}; // $feature/<key> on every event this visitor sends, as PostHog's SDKs add them
  on.forEach(function (k) { if (enrolled(k)) props['$feature/' + k] = state.v[k]; });

  // Every element of an experiment is marked data-exp="<key>" data-variant="<name>"; all but the dealt one are hidden.
  // Without this script, style.css shows only the control (html:not(.exp)).
  var css = '';
  Object.keys(EXPERIMENTS).forEach(function (k) {
    css += '[data-exp="' + k + '"]:not([data-variant="' + (enrolled(k) ? state.v[k] : 'control') + '"]){display:none!important}';
  });
  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
  document.documentElement.classList.add('exp');

  // An event under this visitor's id, anonymous as start/track.js's: no person profile, no location, no URL.
  function capture(event, p) {
    if (!state) return;
    var body = JSON.stringify({ api_key: POSTHOG_KEY, event: event, distinct_id: state.id, timestamp: new Date().toISOString(),
      properties: Object.assign({}, p, props, { $process_person_profile: false, $geoip_disable: true }) });
    try {
      fetch(CAPTURE, { method: 'POST', body: body, keepalive: true, credentials: 'omit', headers: { 'Content-Type': 'application/json' } }).catch(function () {});
    } catch (e) {} // no keepalive: the event is lost, the visitor loses nothing
  }

  // The variant to act on; the first read on a page reports the exposure, as posthog.getFeatureFlag does.
  var seen = {};
  function variant(k) {
    if (!enrolled(k)) return 'control';
    if (!seen[k]) { seen[k] = true; capture('$feature_flag_called', { $feature_flag: k, $feature_flag_response: state.v[k] }); }
    return state.v[k];
  }

  window.takesaiExp = { id: state ? state.id : null, props: props, variant: variant, capture: capture };

  // A page that shows an experiment's elements is its exposure.
  document.addEventListener('DOMContentLoaded', function () {
    on.forEach(function (k) { if (document.querySelector('[data-exp="' + k + '"]')) variant(k); });
  });
})();
