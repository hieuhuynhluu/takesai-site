// The web onboarding, the web half of spec 066 (OB-9): the app's questions and read-backs in its order, then its three-step
// paywall, whose last step raises the web checkout's own form (checkout/checkout.js) as a sheet.
// Questions and sums: specs/066-onboarding-paywall-revamp/questions.md; figures from maths.js.
import * as m from './maths.js';
import { track, setStep } from './track.js';
import { run as runBatch } from './batch.js';

const STEPS = ['campaigns', 'videos', 'formats', 'slow-steps', 'edit-time', 'year', 'film-time', 'age', 'source', 'inbox', 'try', 'remind', 'plans'];
const QUESTIONS = 10; // the progress bar counts the onboarding; the paywall's three steps have none
const KEY = 'takesai.start';
const $ = (id) => document.getElementById(id);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FORMATS = ['illustrated-yapping', 'hook-demo', 'green-screen', 'reaction', 'talking-head', 'other'];
const SLOW = ['finding', 'placing', 'cutting', 'titles', 'captions', 'moving'];
const AGES = ['under-18', '18-24', '25-34', '35-44', '45-plus'];
const SOURCES = ['tiktok', 'instagram', 'network', 'group-chat', 'friend', 'app-store', 'other'];

// ---- The answers, read back with nothing taken on trust (v2: spec 066's keys) ----
function load() {
  let raw = null;
  try { raw = JSON.parse(sessionStorage.getItem(KEY)); } catch { /* blocked or damaged: start fresh */ }
  if (!raw || raw.v !== 2) raw = {};
  const stop = (stops, v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? stops[m.stopIndex(stops, v)].value : undefined);
  const list = (all, v) => (Array.isArray(v) ? all.filter((x) => v.includes(x)) : []);
  return {
    v: 2,
    campaigns: stop(m.CAMPAIGN_STOPS, raw.campaigns),
    videos_per_day: stop(m.VIDEO_STOPS, raw.videos_per_day),
    formats: list(FORMATS, raw.formats),
    slow_steps: list(SLOW, raw.slow_steps),
    edit_minutes: stop(m.EDIT_STOPS, raw.edit_minutes),
    film_minutes: stop(m.EDIT_STOPS, raw.film_minutes),
    age: AGES.includes(raw.age) ? raw.age : undefined,
    source: SOURCES.includes(raw.source) ? raw.source : undefined,
    reached: STEPS.includes(raw.reached) ? raw.reached : STEPS[0],
  };
}
const state = load();
function save(patch) {
  Object.assign(state, patch);
  try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage blocked: the answers last for this page */ }
}
const campaigns = () => state.campaigns ?? m.DEFAULT_CAMPAIGNS;
const perDay = () => state.videos_per_day ?? m.SLIDER_START_VIDEOS_PER_DAY; // the app's sliderAnswers()
const edit = () => state.edit_minutes ?? m.SLIDER_START_EDIT_MINUTES;
const film = () => state.film_minutes ?? m.DEFAULT_FILM_MINUTES;
const counted = () => m.countedEdit(perDay(), edit()); // a day's editing never passes a waking day (maths.js)
const more = () => m.moreCampaigns(campaigns(), counted(), film());
const HERE = new URLSearchParams(location.search);

// ---- Steps, the hash and the history ----
let current = null, depth = history.state?.start ?? 0, moving = 0, shownAt = 0;
const sectionOf = (step) => document.querySelector(`.s-step[data-step="${step}"]`);
/** A step can be opened once every step before it has been shown; anything else opens the furthest one reached. */
function resolve(name) {
  const i = STEPS.indexOf(name), max = STEPS.indexOf(state.reached);
  return STEPS[i < 0 ? max : Math.min(i, max)];
}
function go(step) {
  if (STEPS.indexOf(step) > STEPS.indexOf(state.reached)) save({ reached: step });
  history.pushState({ start: ++depth }, '', '#' + step);
  show(step);
}
function show(step, initial = false) {
  if (moving) { clearTimeout(moving); moving = 0; } // Back pressed right after a tap: the tap's move is dropped
  if (step === current) return;
  const i = STEPS.indexOf(step), from = STEPS.indexOf(current), el = sectionOf(step), was = current && sectionOf(current);
  current = step;
  shownAt = performance.now();
  for (const s of document.querySelectorAll('.s-step')) { s.hidden = s !== el; s.classList.remove('leave'); }
  if (was && !initial && !reduce) { // still hidden to the page and to screen readers, but drawn while it fades out on top (start.css .leave)
    was.classList.add('leave'); was.inert = true;
    setTimeout(() => { was.classList.remove('leave'); was.inert = false; }, 240);
  }
  const q = Math.min(i, QUESTIONS - 1);
  [...$('rail').children].forEach((seg, k) => { seg.className = k === q ? 'now' : k < q ? 'on' : ''; });
  $('rail').hidden = i >= QUESTIONS;
  $('rail').setAttribute('aria-valuenow', q + 1);
  $('rail').setAttribute('aria-valuetext', `Question ${q + 1} of ${QUESTIONS}`);
  $('back').hidden = i === 0;
  RENDER[step]?.();
  el.classList.remove('enter', 'back');
  if (!initial) { void el.offsetWidth; el.classList.add('enter'); el.classList.toggle('back', i < from); }
  scrollTo(0, 0);
  if (!initial) el.querySelector('h1').focus({ preventScroll: true });
  setStep(step);
  track('start_step_viewed', { n: i + 1, step });
}
addEventListener('popstate', () => { depth = history.state?.start ?? 0; show(resolve(location.hash.slice(1))); });
$('back').addEventListener('click', () => {
  const i = STEPS.indexOf(current);
  if (i <= 0) return;
  if (depth > 0) history.back();
  else { history.replaceState({ start: 0 }, '', '#' + STEPS[i - 1]); show(STEPS[i - 1]); } // opened straight on this step
});

// ---- Option rows: a single choice answers and moves on; a multi-select has Continue, off until one is picked ----
for (const group of document.querySelectorAll('.o-opts')) {
  const key = group.dataset.question, multi = group.hasAttribute('data-multi');
  group.addEventListener('click', (e) => {
    const b = e.target.closest('.o-opt');
    if (!b || moving) return;
    const v = b.dataset.value;
    if (multi) {
      const now = state[key].includes(v) ? state[key].filter((x) => x !== v) : [...state[key], v];
      save({ [key]: now });
      mark(group);
      return;
    }
    save({ [key]: v });
    mark(group);
    track('start_answered', { question: key, answer: v });
    // The choice shows as chosen for a beat, then the next question comes.
    moving = setTimeout(() => { moving = 0; go(STEPS[STEPS.indexOf(current) + 1]); }, reduce ? 0 : 260);
  });
}
function mark(group) {
  const key = group.dataset.question, v = state[key];
  for (const b of group.querySelectorAll('.o-opt')) b.setAttribute('aria-pressed', Array.isArray(v) ? v.includes(b.dataset.value) : b.dataset.value === v);
  const next = group.closest('.s-step').querySelector('[data-next]');
  if (next && Array.isArray(v)) next.disabled = v.length === 0;
}

// ---- The wake slider: a native range over ticks that light up to the answer (066, after Bencho's) ----
const TICKS = 3; // minor ticks between two stops
function slider(prefix, stops, field, value) {
  const r = $(prefix + '-r'), wake = $(prefix + '-w');
  if (!wake.querySelector('b')) {
    const marks = [];
    for (let k = 0; k <= (stops.length - 1) * (TICKS + 1); k++) {
      const b = document.createElement('b');
      if (k % (TICKS + 1) === 0) b.className = 'major';
      marks.push(b);
    }
    wake.prepend(...marks);
  }
  const ticks = [...wake.querySelectorAll('b')];
  let was = +r.value, first = true;
  const paint = () => {
    const s = stops[+r.value], at = +r.value * (TICKS + 1), up = +r.value >= was; was = +r.value;
    // Rolls as the app's numbers do, the way the slider moved ("1 hour" to "45 min" is down though 45 > 1). The first
    // paint sets the answer plainly: the step opens on its default or saved answer, never rolling to it from the
    // page's placeholder (founder, 19 Dec: "it spawns with slider one 1 campaign and then goes to 3").
    if (first) { first = false; for (const [id, t] of [[prefix + '-n', s.number], [prefix + '-u', s.unit]]) { const el = $(id); clearTimeout(el._roll); clearTimeout(el._wait); el._next = null; el.textContent = el._to = String(t); } }
    else { roll$(prefix + '-n', s.number, up); roll$(prefix + '-u', s.unit, up); }
    r.setAttribute('aria-valuetext', `${s.spoken ?? s.number} ${s.spokenUnit ?? s.unit}`);
    ticks.forEach((t, k) => { t.classList.toggle('on', k < at); t.classList.toggle('at', k === at); });
  };
  r.max = stops.length - 1;
  r.value = m.stopIndex(stops, value());
  r.oninput = () => { paint(); save({ [field]: stops[+r.value].value }); };
  // Tap or drag anywhere on the track (iOS moves a native range only from its thumb, hidden here). Keyboard and
  // screen readers still use the range; a vertical swipe still scrolls the page (touch-action: pan-y).
  const seek = (e) => {
    const box = wake.getBoundingClientRect();
    const v = Math.round(Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)) * r.max);
    if (v !== +r.value) { r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); }
  };
  // A touch moves the slider only once it is a tap or a sideways drag; a page scroll that starts here cancels it.
  let x0 = null;
  wake.onpointerdown = (e) => {
    if (e.button > 0) return;
    e.preventDefault(); r.focus({ preventScroll: true, focusVisible: false }); wake.setPointerCapture(e.pointerId); // keys work after a click; no ring
    if (e.pointerType === 'mouse') { x0 = null; seek(e); } else x0 = e.clientX;
    wake.onpointermove = (e) => { if (x0 === null || Math.abs(e.clientX - x0) > 6) { x0 = null; seek(e); } };
  };
  wake.onpointerup = (e) => { if (x0 !== null) seek(e); x0 = null; wake.onpointermove = null; };
  wake.onpointercancel = () => { x0 = null; wake.onpointermove = null; };
  paint();
  return () => stops[+r.value].value;
}
const sliders = {};

// Paywall 1's Batch runs while its step is on screen (a hidden step never intersects); Reduce Motion keeps the still ribbon.
let stopBatch;
new IntersectionObserver(([e]) => {
  if (e.isIntersecting && !reduce) stopBatch ??= runBatch($('bdeck'), (i) => `../assets/canvas/b-${String(i + 1).padStart(2, '0')}-e.mp4`);
  else if (!e.isIntersecting && stopBatch) { stopBatch(); stopBatch = undefined; }
}, { threshold: 0.35 }).observe($('bdeck'));

const RENDER = {
  campaigns: () => { sliders.campaigns = slider('campaigns', m.CAMPAIGN_STOPS, 'campaigns', campaigns); },
  videos: () => { sliders.videos_per_day = slider('videos', m.VIDEO_STOPS, 'videos_per_day', perDay); },
  formats: () => mark(sectionOf('formats').querySelector('.o-opts')),
  'slow-steps': () => mark(sectionOf('slow-steps').querySelector('.o-opts')),
  'edit-time': () => {
    sliders.edit_minutes = slider('edit', m.EDIT_STOPS, 'edit_minutes', edit);
    const r = $('edit-r'), note = $('edit-cap');
    const cap = () => { note.textContent = m.capNote(perDay(), m.EDIT_STOPS[+r.value].value); note.hidden = !note.textContent; };
    if (!r.dataset.cap) { r.dataset.cap = 1; r.addEventListener('input', cap); }
    cap();
  },
  'film-time': () => { sliders.film_minutes = slider('film', m.EDIT_STOPS, 'film_minutes', film); },
  age: () => mark(sectionOf('age').querySelector('.o-opts')),
  source: () => mark(sectionOf('source').querySelector('.o-opts')),

  // Screen 7: the live site's year receipt (OB-36), under "Editing takes about H hours of your year".
  year() {
    const c = m.clockScreen(perDay(), counted()), y = c.marks, svg = $('clock-marks'), f = m.savings(perDay(), counted());
    const span = (text) => Object.assign(document.createElement('span'), { textContent: text });
    const hours = m.yearHours(perDay(), counted());
    const b = f.fullDaysBack;
    $('clock-keep').replaceChildren(...(f.fullDaysSpent >= 1 && b >= 1
      ? ['TakesAI gives you ', Object.assign(document.createElement('strong'), { textContent: `${b} ${b === 1 ? 'day' : 'days'}` }), ' of it back.']
      : [c.keep[0], Object.assign(document.createElement('strong'), { textContent: c.keep[1] }), c.keep[2]]));
    $('clock-head').replaceChildren(...c.head.map(span));
    $('clock-foot').replaceChildren(...c.foot.map(span));
    svg.setAttribute('viewBox', `-3 -1 ${y.width + 6} ${y.height + 2}`);
    for (const k of ['days', 'kept', 'back']) svg.querySelector('.' + k).setAttribute('d', y[k]);
    $('clock-year').setAttribute('aria-label', c.label);
    const path = (cls, d) => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('class', cls); p.setAttribute('d', d); return p; };
    svg.querySelectorAll('.row').forEach((p) => p.remove());
    const rows = y.rows.map((r) => {
      const solid = path('row solid', r.back), pen = path('row strike', r.strike);
      pen.style.strokeDasharray = r.length;
      svg.append(solid, pen);
      return [solid, pen, r.length];
    });
    const parts = [$('clock-head'), $('clock-foot'), $('clock-keep'), svg];
    parts.flatMap((el) => el.getAnimations?.({ subtree: true }) ?? []).forEach((a) => a.cancel());
    const n = $('year-h-n');
    if (reduce || !svg.animate) { n.textContent = hours.toLocaleString('en-US'); return; }
    const t = m.yearMotion(rows.length), out = 'cubic-bezier(0.16, 1, 0.3, 1)';
    const at = (el, frames, delay, duration, easing = out) => el.animate(frames, { delay, duration, easing, fill: 'backwards' });
    const drop = [{ opacity: 0, transform: 'translateY(-5px)' }, { opacity: 1, transform: 'none' }];
    at($('clock-head'), drop, 0, 300);
    at(svg, [{ transform: 'translateY(-100%)' }, { transform: 'none' }], t.feed, t.feedFor);
    at($('clock-foot'), drop, t.foot, 300);
    rows.forEach(([solid, pen, length], i) => {
      at(solid, [{ opacity: 1 }, { opacity: 0 }], t.cut + i * t.row, t.row, 'linear');
      at(pen, [{ strokeDashoffset: length }, { strokeDashoffset: 0 }], t.cut + i * t.row, t.row, 'linear');
    });
    at($('clock-keep'), [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], t.payoff, 450);
    countUp(n, hours, t.feed, t.feedFor); // the hours count up as the year feeds
  },

  // Screen 11 (066, App shell mock hifi-inbox-heavy/depth.html, app Inbox.tsx): their campaigns ring the inbox; the ones
  // they have room for spiral out to the front, one every 140 ms, while the badge counts down and "Room for" counts up.
  inbox() {
    const on = campaigns(), raw = more(), N = Math.min(raw, 20), plus = raw > 20 ? '+' : ''; // OB-48: shown as 20+ past 20
    const ring = Math.min(on, 7), shown = Math.min(N, 10), n = shown + (N > 10 ? 1 : 0);
    const TILT = [-9, 8, 3, -6, 7, -4, 5, -7, 6, -3, 9, -5, 4, -8, 2, -6, 7, -2];
    const tile = (x, y, k, cls, worth) => {
      const t = document.createElement('span'), r = TILT[k % 18];
      t.className = 'o-t3 ' + cls; Object.assign(t.dataset, { x, y, r, worth });
      // --rim: the gradient angle from the tile toward the inbox, less its own tilt, where the red rim light falls.
      t.style.cssText = `--x:${x}px;--y:${y}px;--r:${r}deg;--rim:${Math.round(Math.atan2(-x, y) * 180 / Math.PI - r)}deg`;
      const bob = document.createElement('span'); bob.className = 'bob';
      if (cls.includes('count')) bob.textContent = '+' + worth;
      else { bob.append(ICONS[k % 18].cloneNode()); if (cls.includes('fly')) bob.append(Object.assign(document.createElement('span'), { className: 'plus', textContent: '+' })); }
      bob.append(Object.assign(document.createElement('i'), { className: 'gloss' }), Object.assign(document.createElement('i'), { className: 'rim' }));
      t.append(bob); return t;
    };
    const back = [];
    for (let k = 0; k < ring; k++) { const a = (-90 + (k - (ring - 1) / 2) * (360 / ring)) * Math.PI / 180; back.push(tile(Math.round(92 * Math.cos(a)), Math.round(100 * Math.sin(a)), k, 'on')); }
    const step = n >= 10 ? 360 / n : 36, centre = n >= 10 ? -90 + step / 2 : 90, front = []; // a few fan out across the bottom; ten close the ring
    for (let i = 0; i < n; i++) {
      const a = (centre + (i - (n - 1) / 2) * step) * Math.PI / 180, count = i === shown;
      front.push(tile(Math.round(150 * Math.cos(a)), Math.round(158 * Math.sin(a)), ring + i, 'fly' + (count ? ' count' : ''), count ? N - shown : 1));
    }
    $('inbox-back').replaceChildren(...back); $('inbox-front').replaceChildren(...front);
    $('inbox-on').textContent = on >= 7 ? '7+' : on;
    $('inbox-room').hidden = !N;
    $('inbox-h').textContent = N ? `Time for ${N}${plus} more campaign${N === 1 ? '' : 's'}` : 'Editing done for every campaign';
    $('inbox-lead').textContent = N ? 'Editing done for every campaign' : '';
    track('start_readback', { campaigns: on, more: raw });
    runInbox(front, N, plus);
  },

  // Paywall 2: the welcome email's real line (supabase/functions/_shared/email.ts), with the plan these answers point to.
  remind() {
    const days = trialDays(), end = new Date(Date.now() + days * 864e5), form = $('checkout'), tier = HERE.get('plan') ? form.elements.plan.value : plan();
    const yearly = form.elements.period.value === 'yearly'; // as checkout.js render(): the price and period the sheet will charge
    const price = form.querySelector(`[name="plan"][value="${tier}"]`).closest('label').querySelector(yearly ? '.y b' : '.m b').textContent;
    // The lock screen's day: the reminder lands the day before the end; until it is sent, the welcome email lands today.
    const reminding = getComputedStyle(document.querySelector('.o-toast.if-remind')).display !== 'none';
    $('remind-day').textContent = new Date(Date.now() + (reminding ? days - 1 : 0) * 864e5).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    $('remind-line').textContent = `Your free trial ends on ${end.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}. After that it’s ${price} ${yearly ? 'a year' : 'a month'} unless you cancel before then.`;
  },

  // Paywall 3 is the plans page (PM-27): the checkout form with the plan these answers point to picked (unless a link
  // or the home page chose one), marked Best for you; no line under the headline (founder, 19 Dec).
  plans() {
    const form = $('checkout'), best = plan();
    if (!HERE.get('plan')) form.elements.plan.value = best;
    form.querySelectorAll('.plan .best').forEach((b) => b.remove());
    form.querySelector(`[name="plan"][value="${best}"]`).closest('label').querySelector('.name').insertAdjacentHTML('beforeend', ' <span class="best">Best for you</span>'); // inside the name: the card is a grid
    measureFeats();
    form.dispatchEvent(new Event('change')); // checkout.js re-renders the total and the button for the plan
    track('start_checkout_opened', { plan: form.elements.plan.value });
  },
};

/** The trial before any code is typed, as checkout.js's TRIAL: an affiliate's link gives 7 days, otherwise 3. */
// The checkout's own receipt decides the trial (checkout.js TRIAL, a link's or a code's days); 3 only if it can't be read.
const trialDays = () => parseInt($('trial-days').textContent, 10) || 3;
/** The plan the answers point to (OB-16): the smallest whose edits cover twice their videos a month (maths.js). */
const plan = () => m.savings(perDay(), counted()).tier;

// A number that changes rolls (site.js rollText, the app's RollingNumber); set plainly if site.js didn't load.
const roll$ = (id, t, up) => (window.rollText ? window.rollText($(id), t, up) : ($(id).textContent = t));

// Screen 11's icons: the app's campaign icons, in its order (build_depth.py APPS); the founder allowed them on the site
// (M-155). Fetched and decoded when the quiz loads, so the screen doesn't stutter decoding 18 images as it opens.
const ICONS = 'turbolearn airlearn cantina suno liftoff ecogpt tolan sideshift collect mise wayk replit elevenlabs partiful picsart studyfetch locket kalshi'
  .split(' ').map((a) => { const i = Object.assign(new Image(48, 48), { src: `../assets/campaign-apps/${a}.webp`, alt: '' }); i.decode().catch(() => {}); return i; });
// Screen 11's motion. One run at a time; the tilt stops when the step is left.
let inboxRun = { stop: true, timers: [] };
// The counts roll as the app's Inbox does (its RollingNumber, SwiftUI's numericText): site.js rollText. It used to be an
// odometer rebuilt from the last target on every tile, 140 ms apart, so each count jumped back mid-spring.
function roll(el, text) { el.setAttribute('aria-label', text); roll$(el.id, text); }
function runInbox(tiles, N, plus) {
  inboxRun.stop = true; inboxRun.timers.forEach(clearTimeout);
  const run = inboxRun = { stop: false, timers: [] }, later = (ms, f) => run.timers.push(setTimeout(f, ms));
  const sec = sectionOf('inbox'), sky = $('inbox-sky'), enamel = $('inbox-enamel'), left = $('inbox-left'), room = $('inbox-more');
  sky.getAnimations({ subtree: true }).forEach((a) => a.cancel());
  enamel.classList.toggle('clear', !N || reduce);
  tiles.forEach((t) => t.classList.toggle('done', reduce));
  if (reduce) { roll(room, N + plus); return; } // Reduce Motion: everything in place, still

  // Tilt parallax round the inbox: the pointer, or a slow sway without one. Depth k: + with the tilt, - against it.
  const planes = [['.o-glow', -14], ['.p-back', -7], ['.p-focal', 0], ['.p-front', 18]].map(([q, k]) => [sky.querySelector(q), k]);
  let px = null, py = null, cx = 0, cy = 0, lx, ly;
  sec.onpointermove = (e) => { if (e.pointerType !== 'mouse') return; const b = sky.getBoundingClientRect(); px = (e.clientX - b.left) / b.width - 0.5; py = (e.clientY - b.top) / b.height - 0.5; };
  sec.onpointerleave = () => { px = py = null; };
  // The sway and the float start on the frame the icons first show (founder, 16 Dec: no lag before they move). The
  // icons are decoded before the quiz reaches this screen (ICONS), so nothing competes for those frames; the sway starts
  // at rest and eases in, so it never jumps.
  const t0 = performance.now();
  requestAnimationFrame(function frame(t) {
    if (run.stop || sec.hidden) return;
    const s = (t - t0) / 1000, tx = px ?? Math.sin(s * 0.55) * 0.35, ty = py ?? Math.sin(s * 0.4 + 1) * 0.25;
    cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
    planes.forEach(([el, k]) => { el.style.transform = `translate3d(${cx * k}px,${cy * k}px,0)`; });
    enamel.style.transform = `perspective(500px) rotateX(${-cy * 14}deg) rotateY(${cx * 14}deg)`;
    // The light stays put, so shadows fall away. Set in half-pixel steps: each change repaints every tile's layered shadow.
    const sx = (Math.round(cx * 16) / 2).toFixed(1), sy = (Math.round(cy * 12) / 2).toFixed(1);
    if (sx !== lx) sky.style.setProperty('--sx', lx = sx);
    if (sy !== ly) sky.style.setProperty('--sy', ly = sy);
    requestAnimationFrame(frame);
  });
  sky.querySelectorAll('.bob').forEach((b, k) => {
    const d = 2800 + (k * 377) % 1400;
    b.animate([{ transform: 'translateY(0)' }, { transform: `translateY(-3px) rotate(${k % 2 ? 1.5 : -1.5}deg)` }, { transform: 'translateY(0)' }],
      { duration: d, delay: -(k * 613) % d, iterations: Infinity, easing: 'cubic-bezier(.37,0,.63,1)' });
  });
  if (!N) return; // no room freed: the inbox is already clear, and nothing flies out

  // The spiral out: each tile turns 2.2 rad as it grows from the inbox to its place.
  const spiral = (x, y, r) => Array.from({ length: 15 }, (_, k) => {
    const p = k / 14, e = 1 - (1 - p) ** 3, a = Math.atan2(y, x) - (1 - e) * 2.2, R = Math.hypot(x, y) * e;
    return { transform: `translate(${R * Math.cos(a)}px,${R * Math.sin(a)}px) rotate(${r * e}deg) scale(${0.3 + 0.7 * e})`, opacity: Math.min(1, p * 5) };
  });
  let rest = N, gone = 0;
  roll(left, rest + plus); roll(room, '0');
  const START = 900, GAP = 140, DUR = 1150;
  tiles.forEach((t, k) => {
    later(START + k * GAP, () => t.animate(spiral(+t.dataset.x, +t.dataset.y, +t.dataset.r), { duration: DUR, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'forwards' }));
    later(START + k * GAP + DUR * 0.1, () => {
      rest -= +t.dataset.worth; gone += +t.dataset.worth; roll(left, String(rest)); roll(room, gone + (rest ? '' : plus));
      sky.querySelector('.p-focal').animate([{ scale: 1 }, { scale: 0.95 }, { scale: 1 }], { duration: 260, easing: 'cubic-bezier(.16,1,.3,1)' });
    });
  });
  later(START + (tiles.length - 1) * GAP + DUR * 0.1 + 420, () => { // the inbox is clear: the badge pops, the tick springs in
    enamel.querySelector('.o-badge').animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(1.2)', opacity: 1, offset: 0.35 }, { transform: 'scale(0)', opacity: 0 }], { duration: 380, easing: 'ease-in', fill: 'forwards' });
    enamel.querySelector('.g-inbox').animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.6) translateY(6px)' }], { duration: 260, easing: 'ease-in', fill: 'forwards' });
    enamel.querySelector('.g-check').animate([{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'none' }], { duration: 560, delay: 160, easing: 'cubic-bezier(.34,1.45,.5,1)', fill: 'forwards' });
  });
}

function countUp(el, to, delay, ms) {
  const t0 = performance.now() + delay;
  (function step(t) {
    const p = Math.min(1, Math.max(0, (t - t0) / ms)), e = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(to * e).toLocaleString('en-US');
    if (p < 1 && el.isConnected) requestAnimationFrame(step);
  })(performance.now());
}

// ---- Paywall 3, the plans page (PM-27): "What's an advanced edit?" opens the app's sheet over the plans; the clips play
// while it is open and its last row follows the picked plan. A native dialog: Escape and the backdrop close it.
const adv = $('adv-sheet'), clips = adv.querySelectorAll('video');
$('checkout').querySelector('[data-adv-open]').addEventListener('click', () => {
  const tier = $('checkout').elements.plan.value;
  $('adv-basic-n').textContent = tier === 'starter' ? '150' : 'Unlimited';
  $('adv-adv-n').textContent = String(m.TIERS[tier].monthly_edits);
  adv.showModal();
  clips.forEach((v) => { v.currentTime = 0; if (!reduce) v.play().catch(() => {}); });
});
adv.querySelectorAll('[data-adv-close]').forEach((b) => b.addEventListener('click', () => adv.close()));
adv.addEventListener('click', (e) => { if (e.target === adv) adv.close(); }); // the backdrop
adv.addEventListener('close', () => clips.forEach((v) => v.pause()));

/** A second tap of a double tap lands on the next screen's button, which sits in the same place. */
const tooSoon = () => performance.now() - shownAt < 350;
document.addEventListener('click', (e) => {
  const next = e.target.closest('[data-next]');
  if (!next || tooSoon()) return;
  // Saved here too, so an untouched slider still stores its default (as in the app).
  const field = { campaigns: 'campaigns', videos: 'videos_per_day', 'edit-time': 'edit_minutes', 'film-time': 'film_minutes' }[current];
  if (field) { save({ [field]: sliders[field]() }); track('start_answered', { question: field, answer: Math.round(sliders[field]() * 100) / 100 }); }
  const list = { formats: 'formats', 'slow-steps': 'slow_steps' }[current];
  if (list) track('start_answered', { question: list, answer: state[list].join(','), count: state[list].length });
  go(STEPS[STEPS.indexOf(current) + 1]);
});

// Monthly and yearly: each plan's price rolls from the other period's (site.js rollText, the app's numericText), on an
// overlay over the shown price so the stacked prices keep the column's width. "$" and ".99" stay; only what changed rolls.
$('checkout').addEventListener('change', (e) => { if (e.target.name === 'period') rollPrices($('checkout'), e.target.value === 'yearly'); });
function rollPrices(form, yearly) {
  if (!window.rollText || matchMedia("(prefers-reduced-motion: reduce)").matches || form.matches(".sale-on, .free-on")) return;
  form.querySelectorAll(".plan .price").forEach((p) => {
    const now = p.querySelector(yearly ? ".y" : ".m"), price = now.querySelector("b");
    p.querySelector(".roll")?.remove();
    const roll = Object.assign(document.createElement("span"), { className: "roll", textContent: p.querySelector(yearly ? ".m b" : ".y b").textContent });
    roll.setAttribute("aria-hidden", "true");
    p.append(roll); price.style.opacity = "0";
    const at = price.getBoundingClientRect(), box = p.getBoundingClientRect(); // over the price exactly: it is inline in a taller line
    // Its line is the price's own glyph box, so the digits sit exactly where the price's do (at line-height 1 they
    // rode 3.5 px high, then dropped back when the price returned).
    roll.style.top = `${at.top - box.top}px`; roll.style.right = `${box.right - at.right}px`; roll.style.lineHeight = `${at.height}px`;
    window.rollText(roll, price.textContent, yearly);
    now.querySelector("small")?.animate([{ opacity: 0, filter: "blur(2px)" }, { opacity: 1, filter: "none" }], { duration: 320, easing: "cubic-bezier(.22,1,.36,1)" });
    clearTimeout(p._roll); p._roll = setTimeout(() => { roll.remove(); price.style.opacity = ""; }, 360);
  });
}

// Each plan's lines open to their real height, so the card opening grows as the one closing shrinks and nothing under
// them moves (founder, 16 Dec). The cards ease only once measured with the page's fonts in.
let measureFeats = () => {};
(function () {
  var feats = document.querySelectorAll('.plan .feat');
  if (!feats.length) return;
  measureFeats = measure; // again as the plans step opens: hidden, every list measures 0
  function measure() { feats.forEach(function (f) { f.style.setProperty('--feat-h', f.scrollHeight - parseFloat(getComputedStyle(f).paddingTop) + 11 + 'px'); }); } // + its 10px padding and 1px rule
  measure(); addEventListener('resize', measure);
  // The cards ease only from here: measured with the page's fonts in, and that height drawn once without easing.
  var set = function () { measure(); requestAnimationFrame(function () { requestAnimationFrame(function () { document.documentElement.classList.add('feat-set'); }); }); };
  if (document.fonts) document.fonts.ready.then(set); else set();
})();

// Pages the app opens never start the flow: site.js has marked them from-app and the notice shows instead.
if (!document.documentElement.classList.contains('from-app')) {
  const first = resolve(location.hash.slice(1) || state.reached);
  history.replaceState({ start: depth }, '', '#' + first);
  show(first, true);
  document.documentElement.classList.remove('s-wait');
}
