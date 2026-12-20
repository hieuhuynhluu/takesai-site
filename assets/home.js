/* Built from docs/marketing/mockups/premium/index.html. */
// Home page behaviour (M-86): load choreography, nav, menu, reveals, the real videos (before and after, How it works,
// the cut receipt in Features), the captions, pricing.
(function () {
  var root = document.documentElement, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (id) { return document.getElementById(id); };

  // The hero's entrance starts from the inline script in index.html's head, so it doesn't wait for this file.

  // Nav: glass once the page moves.
  var nav = $('nav'), onScroll = function () { nav.classList.toggle('scrolled', scrollY > 8); };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // Phone menu.
  var mb = $('menu-btn');
  mb.addEventListener('click', function () { var open = root.classList.toggle('menu-open'); mb.setAttribute('aria-expanded', open); });
  // Esc closes the menu and hands focus back to the bars (founder, 19 Dec: on phones "Get TakesAI" lives in this menu).
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.classList.contains('menu-open')) { root.classList.remove('menu-open'); mb.setAttribute('aria-expanded', false); mb.focus(); } });
  // The header's Get TakesAI turns red only while none of the page's red buttons is on screen (founder, 19 Dec).
  (function () {
    var cta = document.querySelector('.nav .nav-cta'), reds = document.querySelectorAll('main .btn-red');
    if (!cta || !reds.length || !window.IntersectionObserver) return;
    var seen = new Set(), io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); });
      cta.classList.toggle('quiet', seen.size > 0);
    });
    reds.forEach(function (r) { io.observe(r); });
  })();
  $('sheet').addEventListener('click', function (e) { if (e.target.closest('a')) { root.classList.remove('menu-open'); mb.setAttribute('aria-expanded', false); } });

  // Scroll reveal.
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -5% 0px' });
  // The videos under the fold keep their posters (index.html data-poster) until they come within a screen and a half:
  // fetched with the page, a dozen posters held its first paint back on a phone's line (Lighthouse, mobile).
  var pio = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.poster = e.target.dataset.poster; pio.unobserve(e.target); } }); }, { rootMargin: '150% 0px' });
  document.querySelectorAll('video[data-poster]').forEach(function (v) { pio.observe(v); });
  document.querySelectorAll('[data-r]').forEach(function (el) { io.observe(el); });

  // The looping demos rest while off screen (home.css pauses a .viz that isn't .live).
  var live = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('live', e.isIntersecting); }); });
  document.querySelectorAll('.viz').forEach(function (el) { live.observe(el); });

  // Pointer spotlight.
  document.querySelectorAll('.spot').forEach(function (el) {
    el.addEventListener('pointermove', function (e) { var r = el.getBoundingClientRect(); el.style.setProperty('--mx', (e.clientX - r.left) + 'px'); el.style.setProperty('--my', (e.clientY - r.top) + 'px'); });
  });

  // Batch grid.

  /* ---------- Real videos: play while on screen; a list's lines light while their part is on screen ---------- */
  // data-t on a line: "in-out in-out" in seconds on that video's clock (from the key's canvas-plan.json).
  var spans = function (el) { return el.dataset.t.split(' ').map(function (r) { return r.split('-').map(Number); }); };
  function lightWith(video, lines) {
    var parts = [].map.call(lines, function (li) { return [li, spans(li)]; });
    video.addEventListener('timeupdate', function () {
      var t = video.currentTime;
      parts.forEach(function (p) { p[0].classList.toggle('on', p[1].some(function (r) { return t >= r[0] && t < r[1]; })); });
    });
  }
  // preload none or metadata: a clip loads as it nears the screen (play() fetches it), not with the page.
  function whileSeen(el, on, off) {
    new IntersectionObserver(function (es) { if (es[0].isIntersecting && !reduce) on(); else off(); }, { rootMargin: '120px 0px' }).observe(el);
  }
  var go = function (v) { v.play().catch(function () {}); };
  // A poster below the hero loads as it nears the screen (data-poster), not with the first paint.
  var pio = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.poster = e.target.dataset.poster; pio.unobserve(e.target); } }); }, { rootMargin: '800px 0px' });
  document.querySelectorAll('video[data-poster]').forEach(function (v) { pio.observe(v); });
  var shown = function (v) { return !v.closest('.ft-pane[hidden]'); };
  document.querySelectorAll('video.lazy-loop').forEach(function (v) { whileSeen(v, function () { if (shown(v)) go(v); }, function () { v.pause(); }); });
  // Hook + demo: its texts light in time; the playhead runs on the raw demo's clock (kept spans: src_in, src_out, at).
  var hv = $('hd-vid'), hh = $('hd-head'), SEG = $('hd-bar').dataset.seg.split(';').map(function (x) { return x.split(',').map(Number); });
  lightWith(hv, document.querySelectorAll('#hd-steps li'));
  hv.addEventListener('timeupdate', function () {
    var t = hv.currentTime, g = SEG.filter(function (q) { return t >= q[2]; }).pop();
    hh.style.left = (Math.min(g[1], g[0] + t - g[2]) / 58.1 * 100) + '%';
  });
  /* ---------- Features: the cut receipt. A line is a tab; its pane shows on the stage. The four layout lines share one
     video: picking one jumps it to where that part first shows (the clip may not have loaded yet: play() fetches it). ---------- */
  var tabs = [].slice.call(document.querySelectorAll('#features .ft-lines [role="tab"]')), lay = $('lay-vid'), lines = document.querySelector('#features .ft-lines'),
    stage = document.querySelector('#features .ft-stage'), count = document.querySelector('#features .ft-n b'), sel;
  var ink = function () { lines.style.setProperty('--y', sel.parentNode.offsetTop + 'px'); lines.style.setProperty('--h', sel.offsetHeight + 'px'); };
  new ResizeObserver(function () { if (sel) ink(); }).observe(lines); // a late font or a new width moves the lines
  function pick(b, focus) {
    var pane = $('ft-p-' + b.dataset.pane), key = b.id.slice(5), moved = !sel || sel.dataset.pane !== b.dataset.pane; // ft-l-<key>
    tabs.forEach(function (t) { t.setAttribute('aria-selected', t === b); t.tabIndex = t === b ? 0 : -1; });
    sel = b; ink(); count.textContent = ('0' + (tabs.indexOf(b) + 1)).slice(-2);
    if (moved) document.querySelectorAll('#features .ft-pane').forEach(function (p) {
      p.hidden = p !== pane;
      p.querySelectorAll('video').forEach(function (v) { if (p !== pane) v.pause(); else if (!reduce && v !== lay && v !== cv) go(v); });
    });
    pane.setAttribute('aria-labelledby', b.id);
    pane.querySelectorAll('.ft-say [data-for]').forEach(function (x) { x.hidden = x.dataset.for !== key; });
    if (pane.contains(cv) && !reduce) cv.play().catch(function () {});
    if (b.dataset.t) { var at = spans(b)[0][0] + 0.05, seek = function () { lay.currentTime = at; };
      if (lay.readyState) seek(); else lay.addEventListener('loadedmetadata', seek, { once: true }); if (!reduce) go(lay); }
    if (!moved && pane.contains(deck)) bReplay(); else bSync(); // Batch again: start its sequence over
    if (focus) b.focus();
    // On a phone the stage sits above the slip: if a tap left it mostly off screen, bring it just into view.
    var r = stage.getBoundingClientRect();
    if (r.top < 64 && r.bottom < innerHeight * 0.45) stage.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }
  tabs.forEach(function (b, k) {
    b.tabIndex = b.getAttribute('aria-selected') === 'true' ? 0 : -1;
    if (b.getAttribute('aria-selected') === 'true') { sel = b; requestAnimationFrame(ink); }
    b.addEventListener('click', function () { pick(b); });
    b.addEventListener('keydown', function (e) {
      var d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d && e.key !== 'Home' && e.key !== 'End') return;
      e.preventDefault(); pick(tabs[e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (k + d + tabs.length) % tabs.length], true);
    });
  });

  /* ---------- Batch: the raw takes feed onto a pile one by one, then deal out into a curved ribbon, each cut to its finished
     video on the way (a red line wipes the edit in). Then the ribbon steps along: the phone in the middle grows and plays its
     edit; drag or flick it. Runs only while its pane is shown and on screen; at rest, the still ribbon (home.css). ---------- */
  var deck = $('bdeck'), bc = [].slice.call(deck.querySelectorAll('.bc')), bn = $('bd-n'), BN = bc.length, MID = Math.floor(BN / 2); // the middle place; with an even count, one right of centre
  var bTimers = [], bRun = 0, bSeen = false, bRaf = 0, bOff = MID, bTo = MID, bLast = 0, bStep = 0, bFocus = -1, bDrag = null, bHover = false, bP = [], bV = [], bL = [];
  var SPRING = 'cubic-bezier(.3,1.3,.5,1)';
  var bWait = function (ms, id) { return new Promise(function (k) { bTimers.push(setTimeout(k, ms)); }).then(function () { if (id !== bRun) throw 0; }); };
  var bPx = function (p) { return parseFloat(getComputedStyle(deck).getPropertyValue(p)); };
  // One list of transform functions everywhere, so each animates on its own (a mixed list blends whole matrices,
  // which flattens the deal's arc into a straight line).
  var tf = function (x, y, z, ry, rz, s) { return 'translateX(' + x.toFixed(1) + 'px) translateY(' + y.toFixed(1) + 'px) translateZ(' + z.toFixed(1) +
    'px) rotateY(' + ry.toFixed(2) + 'deg) rotateZ(' + rz.toFixed(2) + 'deg) scale(' + s.toFixed(4) + ')'; };
  var pile = function (i) { return tf(0, -i * 2.2, 0, 0, ((i * 7 % 5) - 2) * 0.9, 1); };
  // where card i sits when the ribbon's middle is at offset o, leaning rz (the same sums as the CSS at rest, with o = MID)
  function place(i, o, rz) {
    var cw = bc[0].offsetWidth, gap = bPx('--gap') || cw + 16, d = i - o, a;
    d = ((d % BN) + BN * 1.5) % BN - BN / 2; a = Math.abs(d);
    var f = Math.max(0, 1 - d * d), q = { d: d, x: d * gap + Math.max(-1, Math.min(1, d)) * cw * 0.18, y: -10 * f, zt: -d * d * 7,
      ry: Math.max(-3, Math.min(3, d)) * -11, s: 1 + 0.32 * f, z: Math.round(20 - Math.min(a, 4.4) * 4.4), o: a > BN / 2 - 1.2 ? 0 : 1 };
    q.t = tf(q.x, q.y, q.zt, q.ry, rz || 0, q.s); return q;
  }
  // The deal's flight, sampled as a curve: across on one eased travel that runs a touch past its place and back (B), up and
  // over on a sine arc, a small dip on landing; leaning into the travel, then back. Sampled, so the speed across never
  // stalls at the top the way per-keyframe easings make it.
  var ramp = function (u, a, b) { return Math.max(0, Math.min(1, (u - a) / (b - a))); };
  function arc(i, q, sd, lift) {
    var y0 = -i * 2.2, r0 = ((i * 7 % 5) - 2) * 0.9, ks = [];
    for (var n = 0; n <= 20; n++) {
      var u = n / 20, v = Math.pow(u, 1.3), B = 1 + 2.1 * Math.pow(v - 1, 3) + 1.1 * Math.pow(v - 1, 2); // ease out with a 4% overshoot
      var up = Math.sin(Math.PI * ramp(u, 0, 0.8)), dip = Math.sin(Math.PI * ramp(u, 0.7, 1));
      ks.push({ offset: u, transform: tf(q.x * B, y0 + (q.y - y0) * Math.min(1, B) - lift * up + 4 * dip, q.zt * B, q.ry * Math.min(1, B),
        r0 * (1 - Math.min(1, B)) + sd * (9 * Math.sin(Math.PI * ramp(u, 0, 0.72)) - 2.5 * dip), 1 + (q.s - 1) * Math.min(1, B) + (sd ? 0.05 : 0.07) * up) }); // the middle has no room above: it swells toward you
    }
    ks[20].opacity = q.o; return ks;
  }
  var bAnims = function () { return deck.getAnimations({ subtree: true }); };
  function bFocusOn(k) {
    if (k === bFocus) return; bFocus = k;
    bc.forEach(function (c, i) { var v = c.querySelector('video'); c.classList.toggle('focus', i === k);
      if (i !== k) { if (v) { v.pause(); v.classList.remove('on'); } return; }
      if (!v) { v = document.createElement('video'); v.muted = true; v.playsInline = true; v.loop = true; v.preload = 'none';
        v.src = 'assets/canvas/b-' + ('0' + (i + 1)).slice(-2) + '-e.mp4'; v.addEventListener('playing', function () { if (bFocus === i) v.classList.add('on'); });
        c.querySelector('.bc-s').insertBefore(v, c.querySelector('.cut')); }
      v.currentTime = 0; go(v); });
  }
  function bFrame(now) {
    var dt = Math.min(0.05, (now - (bLast || now)) / 1000); bLast = now;
    if (!bDrag) {
      if (bHover) bStep = now + 1400; else if (now > bStep) { bTo = Math.round(bTo) + 1; bStep = now + 2600; }
      var k = 1 - Math.exp(-dt * 7); bOff += (bTo - bOff) * k; // eased glide to the next take
    }
    // Each phone follows the ribbon on its own spring: the middle snappiest, the outer ones dragging behind (overlap),
    // a touch under-damped so they settle past and back (follow-through), leaning into the move as they go.
    bc.forEach(function (c, i) {
      var a = Math.min(4, Math.abs(place(i, bP[i]).d)), kk = (120 - a * 16) * (bDrag ? 2.5 : 1), cc = 2 * (0.72 - a * 0.05) * Math.sqrt(kk);
      bV[i] += (kk * (bOff - bP[i]) - cc * bV[i]) * dt; bP[i] += bV[i] * dt;
      bL[i] += (Math.max(-6, Math.min(6, -bV[i] * 1.6)) - bL[i]) * (1 - Math.exp(-dt * 14));
      var q = place(i, bP[i], bL[i]); c.style.transform = q.t; c.style.zIndex = q.z; c.style.opacity = q.o; });
    bFocusOn(((Math.round(bOff) % BN) + BN) % BN);
    bRaf = requestAnimationFrame(bFrame);
  }
  async function bCycle(id) {
    var w = deck.clientWidth, old = bAnims(), last;
    bOff = bTo = MID; bFocusOn(-1);
    deck.classList.add('raw'); bn.textContent = '0';
    bc.forEach(function (c, i) {
      c.style.transform = ''; c.style.opacity = ''; c.style.zIndex = i;
      last = c.animate([{ transform: tf(w * 0.6, -18, 0, 0, 14, 1), opacity: 0 }, { transform: pile(i), opacity: 1 }],
        { duration: 620, delay: 200 + i * 120, easing: SPRING, fill: 'both' });
      c.querySelector('.e').animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 100% 0)' }], { duration: 1, fill: 'forwards' });
      bTimers.push(setTimeout(function () { bn.textContent = i + 1; }, 200 + i * 120 + 260));
    });
    old.forEach(function (a) { a.cancel(); });
    await last.finished; await bWait(560, id);
    deck.classList.remove('raw'); bn.textContent = '0';
    // Only the phones whose place is on stage fly there: one bound for a place past the edge would shoot across the ribbon
    // and out, a flicker. Those go straight to their place, edited. The rest deal outermost first, both sides, the middle
    // last, so each flies over empty places, never behind a phone already dealt.
    var k = 0, half = deck.clientWidth / 2 + bc[0].offsetWidth * 0.5, order = [];
    bc.forEach(function (c, i) { var q = place(i, MID);
      if (Math.abs(q.x) < half) return order.push(i);
      c.style.zIndex = q.z;
      c.animate([{ transform: q.t, opacity: q.o }, { transform: q.t, opacity: q.o }], { duration: 1, fill: 'both' });
      c.querySelector('.e').animate([{ clipPath: 'inset(0)' }, { clipPath: 'inset(0)' }], { duration: 1, fill: 'both' });
    });
    // Anticipation: the pile gathers itself (dips and tightens), and the first phone leaves as it springs back.
    deck.querySelector('.bd-cards').animate([{ transform: 'none' }, { transform: 'translateY(6px) scale(0.965)', offset: 0.45 }, { transform: 'none' }],
      { duration: 560, easing: 'cubic-bezier(.3,0,.3,1)' });
    var cw = bc[0].offsetWidth, DEAL = 1000;
    order.sort(function (a, b) { return Math.abs(b - MID) - Math.abs(a - MID) || b - a; }).forEach(function (i, r) {
      var c = bc[i], d = 240 + r * 120, q = place(i, MID), e = c.querySelector('.e'), cut = c.querySelector('.cut'), scr = c.querySelector('.bc-s');
      var sd = Math.sign(q.d), lift = sd ? cw * 0.42 : 0, at = d + DEAL * 0.8; // the cut runs once it has landed
      bTimers.push(setTimeout(function () { c.style.zIndex = q.z; }, d)); // keep the pile's order until this phone leaves it
      last = c.animate(arc(i, q, sd, lift), { duration: DEAL, delay: d, fill: 'both' });
      e.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)' }], { duration: 520, delay: at, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'both' });
      cut.animate([{ top: '0%', opacity: 0 }, { top: '6%', opacity: 1, offset: 0.08 }, { top: '94%', opacity: 1, offset: 0.92 }, { top: '100%', opacity: 0 }],
        { duration: 520, delay: at, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'both' });
      // the edit develops: a breath of light on the screen as the line finishes, and the count hops
      scr.animate([{ filter: 'none' }, { filter: 'brightness(1.3) saturate(1.15)', offset: 0.25 }, { filter: 'none' }], { duration: 640, delay: at + 380, easing: 'ease-out' });
      bTimers.push(setTimeout(function () { bn.textContent = Math.round(++k * BN / order.length); // counts to all of them
        bn.animate([{ transform: 'translateY(-4px)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.3,1.5,.5,1)' }); }, at + 460));
    });
    await last.finished; if (id !== bRun) return;
    bc.forEach(function (c, i) { var q = place(i, MID); c.style.transform = q.t; c.style.opacity = q.o; bP[i] = MID; bV[i] = bL[i] = 0; });
    bAnims().forEach(function (a) { if (a.effect.target.classList.contains('bc')) a.cancel(); }); // inline styles hold the same place
    await bWait(700, id); // let the last cut and its light finish before the ribbon moves
    bLast = 0; bStep = performance.now() + 2200; bRaf = requestAnimationFrame(bFrame);
  }
  function bStop() {
    bRun++; bTimers.forEach(clearTimeout); bTimers = []; cancelAnimationFrame(bRaf); bRaf = 0; bFocusOn(-1);
    bAnims().forEach(function (a) { a.cancel(); });
    bc.forEach(function (c) { c.style.transform = c.style.opacity = c.style.zIndex = ''; });
    deck.classList.remove('raw'); bn.textContent = BN;
  }
  function bReplay() { if (deck.dataset.on) { delete deck.dataset.on; bStop(); } bSync(); }
  function bSync() {
    var on = bSeen && !reduce && !deck.closest('.ft-pane').hidden;
    if (on === !!deck.dataset.on) return;
    if (on) { bStop(); deck.dataset.on = 1; bCycle(bRun).catch(function () {}); } else { delete deck.dataset.on; bStop(); }
  }
  new IntersectionObserver(function (es) { bSeen = es[0].isIntersecting; bSync(); }, { threshold: 0.35 }).observe(deck);
  // drag or flick the ribbon once it is dealt; it settles on the nearest take and steps on from there
  deck.addEventListener('pointerdown', function (e) {
    if (!bRaf) return; bDrag = { x: e.clientX, o: bOff, t: performance.now(), v: 0 }; deck.classList.add('drag'); deck.setPointerCapture(e.pointerId);
  });
  deck.addEventListener('pointermove', function (e) {
    if (!bDrag) return; var gap = bPx('--gap') || 134, now = performance.now(), o = bDrag.o - (e.clientX - bDrag.x) / gap;
    bDrag.v = (o - bOff) / Math.max(0.008, (now - bDrag.t) / 1000); bDrag.t = now; bOff = bTo = o;
  });
  var bUp = function () {
    if (!bDrag) return; bTo = Math.round(bOff + Math.max(-3, Math.min(3, bDrag.v * 0.22))); bDrag = null; deck.classList.remove('drag');
    bStep = performance.now() + 3800;
  };
  deck.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') bHover = true; }); // a resting mouse holds the take
  deck.addEventListener('pointerleave', function () { bHover = false; });
  deck.addEventListener('pointerup', bUp); deck.addEventListener('pointercancel', bUp);

  /* ---------- The ring (hero C): the front phone plays; a turn every 7 s until the visitor takes over ---------- */
  var ring = $('ring'), cards = [].slice.call(ring.querySelectorAll('.rc')), n = cards.length, cur = 0, auto = 0, seen = false, held = false;
  var pager = $('pager'), rName = $('ring-name'), swiped = false;
  var dots = cards.map(function (c, i) {
    var b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', c.dataset.name); b.innerHTML = '<i></i>';
    b.addEventListener('click', function () { turn(i); hold(); }); pager.appendChild(b); return b;
  });
  // Every phone plays while the ring is in view (founder, 16 Dec), not only the front one.
  // Once the ring shows (flat below), after the page's first paint (index.html has no autoplay on them): clips fetched with
  // the page held its words back on a phone's line (Lighthouse, mobile), and fetched before the 3D phones they held those
  // back (founder, 19 Dec: "Is there ANY way to make it load faster"). Until a clip plays, its screen shows its first frame.
  var loaded = false, painted = function (f) { requestAnimationFrame(function () { setTimeout(f, 0); }); };
  // The front phone's two clips first; the side ones once it can play, so the line goes to the clip in view (once warm,
  // every clip plays, as before).
  var warm = false;
  function playFront() {
    var fv = [].slice.call(cards[cur].querySelectorAll('video'));
    if (!warm && fv.every(function (v) { return v.readyState >= 3; })) warm = true;
    if (!warm && loaded) fv.forEach(function (v) { v.addEventListener('canplay', playFront, { once: true }); });
    cards.forEach(function (c, i) { c.querySelectorAll('video').forEach(function (v) { if (seen && !reduce && loaded && !document.hidden && (warm || i === cur)) go(v); else v.pause(); }); });
  }
  // The app's ring (WelcomeRing.tsx, ring.ts; founder, 16 Dec: "like the app where it rotates behind each other"):
  // three phones on one circle. `pos` is the ring's place in phones; each phone's place comes from its angle on the
  // circle, the one going round the back fades and is drawn behind, and every turn eases 12% of the way per frame.
  // A drag puts the ring under the finger; let go, it settles on the nearest phone, or the next one after a flick.
  var pos = 0, target = 0, raf = 0, last = 0, sw = null;
  var mod = function (x, m) { return ((x % m) + m) % m; };
  var offsetOf = function (k, at) { return mod(k - at + n / 2, n) - n / 2; };
  var unit = function () { return cards[0].offsetWidth / 206; }; // the app's sizes are in points for a 206 pt phone
  var glow = ring.querySelector('.ring-glow');
  // The phones in 3D (site/tools/ring3d): a real iPhone model with each video on its screen, drawn under these DOM
  // phones from their poses (c._pose). Until it loads, or without WebGL, the phones keep Apple's flat frame.
  var ring3d = document.currentScript && new URL('ring3d.js', document.currentScript.src).href;
  // The flat phones never show first (founder, 16 Dec: "the realistic ones should be the only ones to render in"): the
  // ring waits empty (html.w3, set in the page's head) until the 3D phones have their first frames, or 8 s on a slow
  // line, then the flat frame.
  // The ring's posters (index.html data-flat-poster) only for the flat phones: the 3D ones draw the clips' own frames, and
  // six posters fetched with the page held its words back on a phone's line (Lighthouse, mobile).
  // The entrance (founder, 19 Dec: "They blink in and then float up a bit"): each phone fades in as it rises, the front
  // one first and the sides 70 ms after, the flat phones and the 3D ones alike (ring3d.js reads the rise from _pose).
  // Its clock moves by frames, at most 34 ms a frame: the first frames after the 3D phones show can be slow (the clips'
  // first uploads), and a wall clock jumped those, so the phones popped in.
  var inT0 = 0, inT = 0, IN_MS = 560, IN_FADE = 520, IN_STEP = 70, IN_RISE = 20;
  var entering = function () { return inT0 && inT < IN_MS + 2 * IN_STEP; };
  var flat = function () {
    if (!ring.classList.contains('d3')) ring.querySelectorAll('video[data-flat-poster]').forEach(function (v) { v.poster = v.dataset.flatPoster; });
    if (!inT0) { inT0 = performance.now(); ring.classList.add('in'); render(); run(); } // the entrance, before the ring is unhidden: its first frame is at 0
    document.documentElement.classList.remove('w3');
    if (!loaded) painted(function () { loaded = true; playFront(); tick(); if (seen) sweep(cards[cur]); }); // the turns and the seam's sweep start as it shows, not while it waits unseen
  };
  if (!ring3d || !window.WebGLRenderingContext) flat(); else {
    setTimeout(flat, 8000);
    // After the page's first paint, when the main thread is free: three.js and the model held the hero's
    // words back by seconds on a phone (Lighthouse, mobile).
    var go3d = function () { import(ring3d).then(function (m) { return m.start(ring, cards, new URL('phone.glb', ring3d).href); }).then(flat, flat); };
    var idle = function () { (window.requestIdleCallback || setTimeout)(go3d, { timeout: 600 }); };
    painted(idle); // its code and model are already on the way (index.html's head)
  }
  function render() {
    var u = unit(), G = 85 * u, P0 = 900 * u, cv = ring.querySelector('canvas');
    // The 3D phones' canvas fades on the same clock while the entrance runs; after it, home.css's rule holds it at 1.
    if (cv) { var on3 = entering() && ring.classList.contains('d3'); cv.style.transition = on3 ? 'none' : ''; cv.style.opacity = on3 ? (0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, inT / IN_FADE))).toFixed(3) : ''; }
    // The app's glow (WelcomeRing styles.glow), in front of the side and back phones and behind the front one: z-index
    // 2 between their ranks, and for WebKit's depth sort half a radius back, between the front (0) and the sides.
    glow.style.transform = 'perspective(' + P0.toFixed(0) + 'px) translateZ(' + (-G).toFixed(2) + 'px) scale(' + ((P0 + G) / P0).toFixed(4) + ')';
    cards.forEach(function (c, k) {
      var o = offsetOf(k, pos), th = o * 2 * Math.PI / n, co = Math.cos(th), light = Math.max(0, (co + 0.5) / 1.5);
      var op = Math.min(1, Math.max(0, (1.5 - Math.abs(o)) * 2.5)), behind = 0, mine = Math.abs(o);
      for (var j = 0; j < n; j++) if (Math.abs(offsetOf(j, pos)) > mine) behind++;
      // A real depth on the ring (front 0, the sides 1.5 radii back), with x and size scaled up by as much as the
      // perspective takes off, so it looks the same as the app. WebKit sorts 3D layers by depth and can ignore z-index:
      // with no depth a side phone's turned plane crossed the front one and showed through its screen (founder, 16 Dec).
      var P = 900 * u, z = (co - 1) * 170 * u, k = (P - z) / P;
      var ip = inT0 ? Math.min(1, Math.max(0, (inT - Math.min(2, Math.round(mine)) * IN_STEP) / IN_MS)) : 1, fp = inT0 ? Math.min(1, Math.max(0, (inT - Math.min(2, Math.round(mine)) * IN_STEP) / IN_FADE)) : 1;
      var Y = reduce ? 0 : IN_RISE * Math.pow(1 - ip, 3), A = 0.5 - 0.5 * Math.cos(Math.PI * fp); // the rise eases out; the fade eases in and out, so no frame jumps
      // The turn: 32 deg a place, as the app, then back to face on at the back of the ring (o = 1.5), so a phone crossing
      // it never flips from one side's angle to the other's (founder, 16 Dec: "a continuous path"); smooth at o = 1.
      var t = Math.max(0, Math.abs(o) - 1) / 0.5, rot = t ? -Math.sign(o) * (32 + 16 * t - 48 * t * t) : -o * 32;
      c.style.transform = 'perspective(' + P.toFixed(0) + 'px) translate3d(' + (Math.sin(th) * 170 * u * k).toFixed(2) + 'px,' + (Y * k).toFixed(2) + 'px,' + z.toFixed(2) + 'px) scale(' + ((0.68 + 0.32 * (co + 0.5) / 1.5) * k).toFixed(4) + ') rotateY(' + rot.toFixed(2) + 'deg)';
      c.style.filter = 'brightness(' + (1 - 0.45 * (1 - light)).toFixed(3) + ') saturate(' + (1 - 0.35 * (1 - light)).toFixed(3) + ')';
      c._pose = { X: Math.sin(th) * 170 * u, z: z, k: k, S: 0.68 + 0.32 * (co + 0.5) / 1.5, rot: rot, light: 1 - 0.45 * (1 - light), Y: Y };
      c.style.opacity = (op * A).toFixed(3); c.style.setProperty('--f', Math.max(0, 1 - Math.abs(o) * 2.5).toFixed(3)); c.style.zIndex = behind === n - 1 ? 3 : 1; // the front phone over the glow (2), every other phone under it c.style.pointerEvents = op < 0.05 ? 'none' : '';
    });
  }
  function face(force) { // the phone at the ring's place comes to the front
    var k = mod(Math.round(pos), n); if (k === cur && !force) return; cur = k;
    cards.forEach(function (c, i) { c.dataset.s = i === cur ? 0 : 1; c.toggleAttribute('inert', i !== cur); c.setAttribute('aria-hidden', i !== cur); });
    dots.forEach(function (d, i) { d.setAttribute('aria-current', i === cur); });
    rName.textContent = cards[cur].dataset.name;
    playFront(); if (seen) sweep(cards[cur]);
    tick(); // the next turn is 7 s after this phone came to the front, as its pill shows
  }
  function frame(t) {
    var dt = last ? Math.min(64, t - last) : 16; last = t;
    if (entering()) inT += Math.min(34, dt);
    if (!sw || !sw.on) { pos += (target - pos) * (1 - Math.pow(0.88, dt / (1000 / 60))); if (Math.abs(target - pos) < 0.001) pos = target; }
    render(); face();
    raf = (sw && sw.on) || pos !== target || entering() ? requestAnimationFrame(frame) : 0; if (!raf) last = 0;
  }
  function run() { if (reduce && !(sw && sw.on) && !entering()) { pos = target; render(); face(); return; } if (!raf) raf = requestAnimationFrame(frame); }
  function turn(i) { var at = Math.round(pos); target = at + offsetOf(mod(i, n), at); run(); }
  // The pager (founder, 16 Dec: "both pills fill up at once"): only the current pill fills, over the 7 s to the next
  // turn; the one before is a dot at once. Paused (a pointer on the ring, focus) or taken over, the pill shows full.
  function tick() {
    clearInterval(auto); auto = 0; if (seen && loaded && !held && !reduce && !document.hidden) auto = setInterval(function () { turn(cur + 1); }, 7000);
    dots.forEach(function (d, i) { var f = d.firstChild; f.classList.remove('run'); if (i === cur && auto) { void f.offsetWidth; f.classList.add('run'); } });
  }
  function hold() { held = true; tick(); } // once the visitor picks, the ring stays where they put it
  // A tap on another phone turns the ring to it (founder, 17 Dec). The side phones sit behind the ring's own plane in 3D, so
  // the tap lands on the ring: the phone is found from where each one is drawn, the front one first.
  ring.addEventListener('click', function (e) {
    if (swiped) { swiped = false; return; }
    var hit = -1;
    cards.forEach(function (c, k) {
      if (+getComputedStyle(c).opacity < 0.05) return;
      var r = c.querySelector('.dev').getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom && (hit < 0 || k === cur)) hit = k;
    });
    if (hit >= 0 && hit !== cur) { turn(hit); hold(); }
  });
  window.addEventListener('resize', render);
  ring.addEventListener('pointerdown', function (e) {
    if (e.target.closest('.seam i') || (e.pointerType === 'mouse' && e.button)) return;
    sw = { x: e.clientX, y: e.clientY, id: e.pointerId, on: false, from: pos, t: performance.now(), v: 0, lx: e.clientX }; swiped = false;
  });
  ring.addEventListener('pointermove', function (e) {
    if (!sw || e.pointerId !== sw.id) return; var dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (!sw.on) {
      if (Math.abs(dy) > 24 && Math.abs(dy) > Math.abs(dx)) { sw = null; return; } // a scroll, not a turn
      if (Math.abs(dx) < 6) return;
      sw.on = true; sw.from = pos; sw.x = e.clientX; dx = 0; try { ring.setPointerCapture(e.pointerId); } catch (x) {}
      ring.classList.add('drag'); clearInterval(auto); auto = 0;
    }
    var now = performance.now(); sw.v = (e.clientX - sw.lx) / Math.max(1, now - sw.t); sw.t = now; sw.lx = e.clientX;
    pos = sw.from - dx / (150 * unit()); run();
  });
  var drop = function (e) {
    if (!sw || e.pointerId !== sw.id) return; var d = sw; sw = null; if (!d.on) return;
    if (performance.now() - d.t > 80) d.v = 0; // held still before letting go: no flick
    target = Math.round(pos + (Math.abs(d.v) > 0.4 ? -Math.sign(d.v) * 0.5 : 0)); // ring.ts settleTarget: 400 pt/s
    swiped = true; setTimeout(function () { swiped = false; }, 0);
    ring.classList.remove('drag'); hold(); run();
  };
  ring.addEventListener('pointerup', drop); ring.addEventListener('pointercancel', drop);
  var pause = function () { clearInterval(auto); auto = 0; dots[cur].firstChild.classList.remove('run'); };
  ring.addEventListener('pointerenter', pause);
  ring.addEventListener('pointerleave', tick);
  ring.addEventListener('focusin', pause);
  ring.parentNode.addEventListener('keydown', function (e) {
    if (e.target.classList.contains('seam-in') || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
    var k = mod(cur + (e.key === 'ArrowRight' ? 1 : -1), n); turn(k); hold(); dots[k].focus();
  });
  document.addEventListener('visibilitychange', function () { tick(); playFront(); });
  new IntersectionObserver(function (es) { seen = es[0].isIntersecting; tick(); playFront(); }, { rootMargin: '120px 0px' }).observe(ring);

  // The wipes, one on every phone (founder, 16 Dec: "make all 3 phones have a before and after"): one clock (the after
  // video's), the take follows it. Drag the handle, or flick it and it glides to the edge.
  function wiper(wipe) {
    var seam = wipe.querySelector('.seam-in'), knob = wipe.querySelector('.seam i'), va = wipe.querySelector('.after'), vb = wipe.querySelector('video:not(.after)'), snd = wipe.querySelector('.snd');
    var w = 100, raf = 0, drag = null;
    function setW(v) {
      w = Math.max(0, Math.min(100, v)); wipe.style.setProperty('--w', w); seam.value = Math.round(w);
      wipe.dataset.near = w < 50 ? 'l' : w > 88 ? 'r' : '';
      seam.setAttribute('aria-valuetext', w < 5 ? 'All the cut' : w > 95 ? 'All the raw take' : Math.round(w) + '% raw take, ' + Math.round(100 - w) + '% cut');
    }
    function glide(to, ms) {
      cancelAnimationFrame(raf);
      if (reduce) return setW(to);
      var from = w, t0 = performance.now();
      (function f(t) { var p = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - p, 4); setW(from + (to - from) * e); if (p < 1) raf = requestAnimationFrame(f); })(t0);
    }
    knob.addEventListener('pointerdown', function (e) { cancelAnimationFrame(raf); hold(); knob.setPointerCapture(e.pointerId); wipe.classList.add('dragging'); drag = { t: performance.now(), v: 0 }; e.stopPropagation(); });
    knob.addEventListener('pointermove', function (e) {
      if (!drag) return; var r = wipe.getBoundingClientRect(), now = performance.now(), W = wipe.offsetWidth, nw = Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width * W + 18) / (W + 36) * 100)); // the line runs 18px past each edge (home.css --p)
      drag.v = (nw - w) / Math.max(1, now - drag.t); drag.t = now; setW(nw);
    });
    function drop() {
      if (!drag) return; var v = drag.v; drag = null; wipe.classList.remove('dragging');
      if (Math.abs(v) > 0.08) glide(v > 0 ? 100 : 0, 520); // a flick: at least 0.08 % a millisecond (the board's)
    }
    knob.addEventListener('pointerup', drop); knob.addEventListener('pointercancel', drop);
    seam.addEventListener('input', function () { setW(+seam.value); });
    seam.addEventListener('keydown', function () { hold(); });
    va.addEventListener('timeupdate', function () { if (Math.abs(vb.currentTime - va.currentTime) > 0.2) vb.currentTime = va.currentTime; });
    snd.addEventListener('click', function () { va.muted = !va.muted; snd.setAttribute('aria-pressed', !va.muted); if (!va.muted && va.paused) go(va); });
    setW(reduce ? 0 : 100);
    // The authored moment: the first time a phone is in front and in view, its seam sweeps from the take to the cut.
    wipe.sweep = function () { if (wipe.swept || reduce) return; wipe.swept = true; setTimeout(function () { if (!drag) glide(0, 1600); }, 700); };
  }
  function sweep(card) { var wp = card.querySelector('.wipe'); if (loaded && wp && wp.sweep && !document.hidden) wp.sweep(); }
  cards.forEach(function (c) { var wp = c.querySelector('.wipe'); if (wp) wiper(wp); });
  render(); face(true);
  new IntersectionObserver(function (es, o) { if (!es[0].isIntersecting) return; o.disconnect(); sweep(cards[cur]); }, { threshold: 0.5 }).observe(ring);

  /* ---------- Captions tile: real word times (fresh-ip-takesai as TakesAI cut it, 0 to 10.4 s; cut.words.json) ---------- */
  var cv = $('capvid'), cw = $('capwords'), cf = $('capframe'), csnd = $('capsnd'), capRaf = 0;
  var LINES = [[0, 1.12, [["That", 0.04], ["little", 0.2], ["hashtag", 0.48]]], [1.12, 1.56, [["ad", 1.12], ["at", 1.32], ["the", 1.44]]], [1.56, 2.1, [["bottom", 1.56], ["of", 1.84], ["your", 1.96]]], [2.1, 2.96, [["caption", 2.1], ["might", 2.6], ["not", 2.78]]], [2.96, 3.6, [["be", 2.96], ["covering", 3.1], ["you", 3.44]]], [3.6, 4.29, [["at", 3.6], ["all.", 3.76]]], [4.29, 5.53, [["In", 4.29], ["November", 4.37], ["2023,", 4.81]]], [5.53, 6.53, [["the", 5.53], ["FTC", 5.71], ["sent", 6.29]]], [6.53, 7.23, [["warning", 6.53], ["letters", 6.79], ["to", 7.09]]], [7.23, 8.81, [["12", 7.23], ["health", 7.57], ["influencers", 7.83]]], [8.81, 9.67, [["over", 8.81], ["posts", 9.05], ["on", 9.51]]], [9.67, 10.4, [["Instagram", 9.67], ["and", 10.09], ["TikTok.", 10.23]]]];
  var capKey = '';
  function capDraw(t, force) {
    var L = LINES.filter(function (l) { return t >= l[0] && t < l[1]; })[0] || LINES[1], k = 0;
    L[2].forEach(function (w, i) { if (t >= w[1]) k = i; });
    if (!force && capKey === L[0] + ':' + k) return; // same line, same word: leave the DOM alone
    capKey = L[0] + ':' + k;
    cw.innerHTML = '<span class="line">' + L[2].map(function (w, i) { return '<span' + (i === k ? ' class="on"' : '') + '>' + w[0] + '</span>'; }).join(' ') + '</span>';
  }
  function capTick() { capDraw(cv.currentTime); capRaf = requestAnimationFrame(capTick); }
  cv.addEventListener('play', function () { cancelAnimationFrame(capRaf); capTick(); });
  cv.addEventListener('pause', function () { cancelAnimationFrame(capRaf); });
  capDraw(0.6);
  // preload none: the clip loads as it nears the screen (play() fetches it), not with the page.
  new IntersectionObserver(function (es) { if (es[0].isIntersecting && !reduce && shown(cv)) cv.play().catch(function () {}); else cv.pause(); }, { rootMargin: '200px 0px' }).observe(cf);
  cf.addEventListener('click', function (e) { if (e.target.closest('button')) return; cv.paused ? cv.play().catch(function () {}) : cv.pause(); });
  csnd.addEventListener('click', function () { cv.muted = !cv.muted; csnd.setAttribute('aria-pressed', !cv.muted); if (!cv.muted && cv.paused) cv.play().catch(function () {}); });
  document.querySelector('.styles').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    cf.dataset.style = b.dataset.style;
    document.querySelectorAll('.styles button').forEach(function (x) { x.setAttribute('aria-checked', x === b); });
    capDraw(cv.currentTime || 0.6, true);
  });

  /* ---------- Pricing ---------- */
  var form = $('picker'), incl = $('incl');
  // Each plan lists its advanced edits and the two lines that differ between plans (PM-29), so a switch shows what changes.
  var FEATS = { starter: [['150 basic cuts a month', 1], ['No batching', 0]], pro: [['Unlimited basic cuts', 1], ['Batching', 1]], ultimate: [['Unlimited basic cuts', 1], ['Batching', 1]] };
  var EDITS = { starter: '30 advanced edits a month', pro: '100 advanced edits a month', ultimate: '240 advanced edits a month' };
  var NAMES = { starter: 'Starter', pro: 'Pro', ultimate: 'Ultimate' };
  var check = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.5 3 3 6-7"/></svg>', cross = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m5 5 6 6M11 5l-6 6"/></svg>';
  // The cards are paywall 3's (style.css .pcards): site.js rolls their prices and opens the picked one's lines. The answer
  // pills pick the plan and mark it Best for you; a tap on another card moves only the pick.
  var lastPlan = 'pro', rec = 'pro';
  function sync(first) {
    var plan = form.elements.plan.value, yearly = form.elements.period.value === 'yearly';
    document.querySelectorAll('.chips button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.plan === rec); });
    form.querySelectorAll('.plan .best').forEach(function (b) { b.remove(); });
    form.querySelector('[name="plan"][value="' + rec + '"]').closest('.plan').querySelector('.name').insertAdjacentHTML('beforeend', ' <span class="best">Best for you</span>');
    if (plan !== lastPlan || first) {
      $('incl-name').textContent = NAMES[plan];
      var rows = [[EDITS[plan], 1]].concat(FEATS[plan]);
      incl.innerHTML = rows.map(function (r, i) { return '<li class="' + (first ? '' : 'in') + (r[1] ? '' : ' no') + '" style="--i:' + i + '">' + (r[1] ? check : cross) + r[0] + (r[1] ? '' : '<span class="sr"> (not included)</span>') + '</li>'; }).join('');
    }
    var price = form.querySelector('[name="plan"]:checked').closest('.plan').querySelector(yearly ? '.y b' : '.m b').textContent;
    var end = new Date(Date.now() + 3 * 864e5).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    $('due-note').textContent = '$0 today, then ' + price + (yearly ? ' a year' : ' a month') + ' from ' + end + ', plus any tax. Cancel before then and pay nothing.';
    lastPlan = plan;
  }
  document.querySelector('.chips').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { rec = form.elements.plan.value = b.dataset.plan; sync(); } });
  form.addEventListener('change', function () { sync(); });
  sync(true);
  /* ---------- How it works (#how): the three pieces play from their start once seen. Their markup is the end state,
     so with reduced motion or no script each step already shows what it does. ---------- */
  (function () {
    var how = $('how');
    if (!how) return;
    var later = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    // Scramble text (dqnamo's Scramble Text), kept quiet: letters settle left to right with only a short edge of dim
    // letters ahead of them (WIN), changing every other frame; used once, on the app's name when it's found.
    var GLYPHS = 'abcdefghijklmnopqrstuvwxyz', WIN = 3;
    function scramble(el, text, ms) {
      ms = ms || 520;
      return new Promise(function (done) {
        var t0 = performance.now(), f = 0, out = '';
        el.setAttribute('aria-label', text);
        (function tick(now) {
          var p = Math.min(1, (now - t0) / ms), fixed = Math.floor(p * text.length);
          if (f++ % 2 === 0) {
            out = text.slice(0, fixed);
            for (var i = fixed; i < Math.min(text.length, fixed + WIN); i++) out += text[i] === ' ' ? ' ' : '<span class="scr-c">' + GLYPHS[(Math.random() * GLYPHS.length) | 0] + '</span>';
          }
          el.innerHTML = out;
          if (p < 1) requestAnimationFrame(tick); else { el.textContent = text; el.removeAttribute('aria-label'); done(); }
        })(t0);
      });
    }
    // play(fig, run): run(alive) once the piece is half in view and again on Replay; alive() turns false when a newer run starts.
    // step(li, ms): the step's number draws its ring for ms, then fills in (done).
    function step(li, ms) { li.classList.remove('run', 'done'); li.offsetWidth; li.style.setProperty('--dur', ms + 'ms'); li.classList.add('run'); }
    function done(li) { li.classList.remove('run'); li.classList.add('done'); }
    // swap(el, text): the line fades out, changes, and fades back in.
    function swap(el, text) { el.classList.add('out'); return later(180).then(function () { el.textContent = text; el.classList.remove('out'); }); }
    function play(fig, run, ms) {
      var n = 0, li = fig.closest('li');
      var go = function () { var id = ++n; fig.classList.remove('end'); step(li, ms); run(function () { return id === n; }).then(function () { if (id === n) { fig.classList.add('end'); done(li); } }); };
      var seen = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { seen.disconnect(); go(); } }, { threshold: 0.6 });
      seen.observe(fig);
      var re = fig.querySelector('.hw-re'); if (re) re.addEventListener('click', function () { if (!fig.classList.contains('mine')) go(); });
    }

    // 1: LinkSheet's search (spec 113), in its words. The visitor's browser asks Apple's App Store search itself (it
    // answers any site: access-control-allow-origin *); nothing goes to our server and nothing is kept. Picking an
    // app flies its own icon, screenshots and app card into its folder at once. The demo plays it once with EcoGPT,
    // from the page's own pictures, so it never waits on the network.
    var link = how.querySelector('.hw-link'), q = link.querySelector('.hw-q'), list = link.querySelector('.hw-list'), say = link.querySelector('.vh'),
      folder = link.querySelector('.hw-folder'), ct = folder.querySelector('.ct'), shots = [].slice.call(folder.querySelectorAll('.hw-shots i')),
      icons = [].slice.call(folder.querySelectorAll('.hw-row2 img')), names = [].slice.call(folder.querySelectorAll('.hw-fh b, .ac b')),
      gn = folder.querySelector('.gn'), rt = folder.querySelector('.rt'), web = folder.querySelector('.hw-web small');
    var HINT = list.innerHTML, ECO = { name: 'EcoGPT', dev: 'EcoGPT Inc', genre: 'Productivity', rating: 4.78, count: 15091, icon: icons[0].getAttribute('src'),
      shots: shots.map(function (i) { return i.firstChild.getAttribute('src'); }) };
    var COUNTRY = ((/-([a-z]{2})$/i.exec(navigator.language || '') || [])[1] || 'us').toLowerCase(), SEARCH_MS = 200, MIN = 2, LIMIT = 5;
    var cache = {}, asked = 0, timer = 0, rows = [], demo = 0;
    var count = function (n) { return n >= 1e6 ? +(n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'K' : n >= 1e3 ? +(n / 1e3).toFixed(1) + 'K' : '' + n; };
    var host = function (t) { return t.replace(/^https?:\/\//i, '').split(/[/?#]/)[0]; };
    // what the app calls an address: a pasted store link, or text that is a website (no spaces, a dot and an ending)
    var address = function (t) { return /apps\.apple\.com|play\.google\.com/i.test(t) ? 'store' : /^(https?:\/\/)?[^\s/.]+(\.[^\s/.]+)*\.[a-z]{2,}(\/\S*)?$/i.test(t) ? 'web' : ''; };
    var GLOBE = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 2.6 15.4 0 18M12 3c-2.6 2.6-2.6 15.4 0 18"/></svg>';
    function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    function row(a, onPick) {
      var b = el('button', 'hw-row'); b.type = 'button';
      if (a.icon) { var im = el('img'); im.src = a.icon; im.alt = ''; b.appendChild(im); } else { var g = el('span', 'ph'); g.innerHTML = GLOBE; b.appendChild(g); }
      var t = el('span'); t.appendChild(el('b', '', a.name)); t.appendChild(el('small', '', a.dev));
      if (a.count) t.appendChild(el('small', '', '★ ' + a.rating.toFixed(1) + ' · ' + count(a.count)));
      b.appendChild(t);
      b.setAttribute('aria-label', [a.name, a.dev, a.count ? a.rating.toFixed(1) + ' stars, ' + a.count + ' ratings' : ''].filter(Boolean).join(', '));
      b.addEventListener('click', function () { b.classList.add('on'); onPick(); });
      return b;
    }
    function put(kids) { list.textContent = ''; kids.forEach(function (k) { list.appendChild(k); }); }
    function msg(b, s) { var m = el('span', 'hw-msg'); m.appendChild(el('b', '', b)); m.appendChild(el('small', '', s)); return m; }
    function shim() { var r = el('span', 'hw-row sh'); r.innerHTML = '<span class="ph"></span><span><i style="width:62%"></i><i style="width:38%"></i></span>'; return r; }
    function fromApple(x) {
      var sh = (x.screenshotUrls && x.screenshotUrls.length ? x.screenshotUrls : x.ipadScreenshotUrls || []).slice(0, 3);
      return { name: x.trackName, dev: x.artistName, genre: x.primaryGenreName || 'App Store', rating: x.averageUserRating || 0, count: x.userRatingCount || 0, icon: x.artworkUrl512 || x.artworkUrl100, rowIcon: x.artworkUrl100, shots: sh };
    }
    // Apple's answer for t (search, or lookup for a store link's id); null when it didn't answer (offline, or its limit of about 20 a minute)
    function ask(url) { return fetch(url).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (j) { return (j.results || []).filter(function (x) { return x.kind === 'software' || x.trackName; }).map(fromApple); }).catch(function () { return null; }); }
    // the folder takes the picked app's own pictures, and flies them in from the sheet
    function fly(a, note) {
      demo++; clearTimeout(timer); link.classList.remove('busy');
      names.forEach(function (n) { n.textContent = a.name; });
      folder.classList.toggle('web', !!note); web.textContent = note || '';
      var n = 0;
      if (!note) {
        shots.forEach(function (i, k) { var src = a.shots[k] || ''; i.hidden = !src; if (src) { i.firstChild.src = src; n++; } });
        icons.forEach(function (im) { im.src = a.icon; }); n += 2;
        gn.textContent = a.genre; rt.hidden = !a.count;
        if (a.count) { rt.firstChild.style.setProperty('--v', (a.rating / 5).toFixed(3)); rt.lastChild.textContent = a.rating.toFixed(1) + ' (' + count(a.count) + ')'; }
      }
      link.dataset.s = 'saved';
      ct.textContent = note ? 'In the app' : '0 assets';
      say.textContent = note ? a.name + '. ' + note : a.name + ' added: its icon, screenshots and app card.';
      var my = demo;
      (function roll(k) { if (note || my !== demo || k > n) return; ct.textContent = k + (k === 1 ? ' asset' : ' assets'); setTimeout(function () { roll(k + 1); }, 70); })(1);
    }
    var re = link.querySelector('.hw-re');
    function adopt(a, note) { link.classList.add('mine'); re.textContent = 'Try another'; re.removeAttribute('aria-label'); fly(a, note); }
    function render(t) {
      clearTimeout(timer); asked++; link.classList.remove('busy');
      var kind = address(t), top = null;
      if (kind) {
        var play = /play\.google/i.test(t), name = host(t);
        top = row({ name: kind === 'web' ? 'Use this website' : 'Use this link', dev: kind === 'web' ? name : play ? 'Google Play' : 'App Store' }, function () {
          var id = /id(\d+)/.exec(t);
          if (kind === 'web') adopt({ name: name }, 'In the app, TakesAI adds the site’s icon, a picture and page screenshots.');
          else if (play || !id) adopt({ name: name }, 'In the app, TakesAI reads its store page and adds its icon, screenshots and app card.');
          else { link.classList.add('busy'); ask('https://itunes.apple.com/lookup?id=' + id[1] + '&country=' + COUNTRY).then(function (r) {
            link.classList.remove('busy');
            if (r && r[0]) adopt(r[0]); else put([top, msg('Couldn’t reach the App Store', 'Check your connection. Or type a website, or paste a store link.')]); }); }
        });
        return put([top]);
      }
      if (t.length < MIN) { list.innerHTML = HINT; rows = []; return; }
      var done = function (r) {
        if (r === null) { rows = []; say.textContent = 'Couldn’t reach the App Store'; return put([msg('Couldn’t reach the App Store', 'Check your connection. Or type a website, or paste a store link.')]); }
        rows = r;
        say.textContent = r.length ? r.length + (r.length === 1 ? ' app' : ' apps') : 'No App Store apps';
        if (!r.length) return put([msg('No App Store apps match “' + t + '”', 'For a web app, type its website. For a Google Play app, paste its link.')]);
        put(r.map(function (a) { return row({ name: a.name, dev: a.dev, rating: a.rating, count: a.count, icon: a.rowIcon }, function () { adopt(a); }); }));
      };
      if (cache[t]) return done(cache[t]);
      if (!list.querySelector('.hw-row:not(.sh)')) put([shim(), shim(), shim()]); // first search; after that, the rows stay while it looks
      link.classList.add('busy');
      var id = ++asked;
      timer = setTimeout(function () {
        ask('https://itunes.apple.com/search?term=' + encodeURIComponent(t) + '&entity=software&country=' + COUNTRY + '&limit=' + LIMIT).then(function (r) {
          if (id !== asked) return; // a newer search replaced it
          link.classList.remove('busy'); if (r) cache[t] = r; done(r);
        });
      }, SEARCH_MS);
    }
    function open(focus) { demo++; link.dataset.s = 'idle'; q.value = ''; list.innerHTML = HINT; rows = []; if (focus) q.focus({ preventScroll: true }); }
    q.addEventListener('input', function () { demo++; link.classList.remove('end'); render(q.value.trim()); });
    q.addEventListener('focus', function () { if (link.dataset.s === 'play') { open(false); } });
    q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); var first = list.querySelector('.hw-row:not(.sh)'); if (first) first.click(); } });
    link.querySelector('.hw-try.t').addEventListener('click', function () { open(true); });
    re.addEventListener('click', function () { if (link.classList.contains('mine')) open(true); });
    if (!reduce) play(link, async function (alive) {
      var my = ++demo, on = function () { return alive() && my === demo; };
      link.classList.remove('mine'); re.textContent = 'Replay'; re.setAttribute('aria-label', 'Play step 1 again'); link.dataset.s = 'play'; q.value = ''; list.innerHTML = HINT;
      await later(250);
      for (var i = 1; i <= 6; i++) { if (!on()) return; q.value = 'ecogpt'.slice(0, i); await later(55); }
      if (!on()) return; put([shim(), shim(), shim()]); link.classList.add('busy');
      await later(420); if (!on()) return;
      link.classList.remove('busy');
      put([row({ name: ECO.name, dev: ECO.dev, rating: ECO.rating, count: ECO.count, icon: ECO.icon }, function () {})]);
      await later(650); if (!on()) return;
      list.firstChild.classList.add('on');
      await later(140); if (!on()) return;
      fly(ECO);
      await later(900);
    }, 2600);
    else link.classList.add('end'); // no demo: Try your app shows under the finished folder
    if (reduce) return; // steps 2 and 3 only play; their markup already shows the end

    // 2: the formats take turns on the take until a visitor picks one; "Copy a video" reads a reference once and adds Your format.
    var fmt = how.querySelector('.hw-fmt'), opts = [].slice.call(fmt.querySelectorAll('.hw-opts button')), mine = fmt.querySelector('[data-k="mine"]'),
      cs = fmt.querySelector('.cs'), CS = cs.textContent, cycle = 0, touched = false, busy = false, copies = 0;
    // Each format plays its real edit in the take's frame (assets/canvas/how-f-*: 8 s of a locked key, muted);
    // 'ref' is the reference that Copy a video reads. Basic cut is cards2's basic cut with TikTok Classic captions (rendered by the app's Mac renderer), the take Illustrated yapping dresses up.
    var th = fmt.querySelector('.hw-th'), still = th.querySelector('img'), vid = th.querySelector('video'), seen = false;
    function show(k) {
      var src = 'assets/canvas/' + (k === 'ref' ? 'how-ref-elle' : 'how-f-' + k);
      th.classList.remove('on');
      // the video stays hidden until it plays, so the clip's first frame stands in as a picture while it loads
      still.src = src + '.webp'; vid.preload = 'auto'; vid.src = src + '.mp4'; vid.load();
      vid.addEventListener('loadeddata', function on() { vid.removeEventListener('loadeddata', on); th.classList.add('on'); if (seen) vid.play().catch(function () {}); });
    }
    whileSeen(fmt, function () { seen = true; if (th.classList.contains('on')) vid.play().catch(function () {}); }, function () { seen = false; vid.pause(); });
    var pick = function (k) { fmt.dataset.f = k; show(k); opts.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.k === k); }); };
    async function copy() {
      if (busy) return; busy = true; var run = ++copies;
      if (fmt.classList.contains('copied')) { fmt.classList.remove('copied'); mine.tabIndex = -1; await later(350); }
      fmt.dataset.f = 'ref'; opts.forEach(function (b) { b.setAttribute('aria-pressed', false); }); show('ref'); fmt.classList.add('reading'); swap(cs, 'Reading the video once…');
      await later(2600);
      fmt.classList.remove('reading'); fmt.classList.add('copied'); mine.tabIndex = 0;
      pick('mine'); swap(cs, 'Saved as a format');
      done(fmt.closest('li'));
      busy = false; // the formats answer again at once; the hint goes back on its own
      await later(2600); if (run === copies && !busy) swap(cs, CS);
    }
    fmt.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      touched = true; clearInterval(cycle);
      if (b.classList.contains('hw-copy')) copy(); else if (!busy) pick(b.dataset.k);
    });
    new IntersectionObserver(function (es, o) {
      if (!es[0].isIntersecting) return; o.disconnect();
      var order = ['basic', 'yap', 'hook', 'green', 'copy'], at = 0;
      pick('basic'); step(fmt.closest('li'), 10300);
      cycle = setInterval(function () {
        if (touched || busy) return;
        at++;
        if (order[at] === 'copy') { clearInterval(cycle); copy(); } else pick(order[at]);
      }, 1900);
    }, { threshold: 0.6 }).observe(fmt);

    // 3: twelve "Your cut is ready" pushes land newest on top, faster as they come; past the third row they fade under the
    // stack, then all fold under "Your batch is done" (push.py's words). Cards 4 to 12 are copies of the third.
    var push = how.querySelector('.hw-push'), stack = push.querySelector('.hw-stack'), N = 12, ns = [].slice.call(push.querySelectorAll('.hw-n'));
    for (var c = ns.length; c < N; c++) { var x = ns[2].cloneNode(true); x.style.setProperty('--i', c); stack.appendChild(x); ns.push(x); }
    play(push, async function (alive) {
      ns.forEach(function (x) { x.classList.add('off'); x.classList.remove('gone'); x.style.setProperty('--at', 0); });
      push.dataset.s = 'start'; push.offsetWidth; push.dataset.s = 'land';
      var order = ns.slice().reverse(); // the last to land ends in front
      for (var i = 0; i < N; i++) {
        await later(i ? Math.max(150, 560 - i * 60) : 250); if (!alive()) return;
        order[i].classList.remove('off');
        for (var k = 0; k <= i; k++) { var a = i - k; order[k].style.setProperty('--at', Math.min(a, 2)); order[k].classList.toggle('gone', a > 2); }
      }
      await later(1300); if (!alive()) return;
      push.dataset.s = 'done';
      await later(700);
    }, 5100);
  })();

  // Card rows swiped past an end stretch like iOS: Apple's rubber band, offset = (1 - 1 / (x * 0.55 / d + 1)) * d,
  // so each extra pixel pulled moves the row less; let go and it springs back.
  [].forEach.call(document.querySelectorAll('.cards3'), function (row) {
    var x, y, pull = 0, axis;
    function band(v) { var d = row.clientWidth; return Math.sign(v) * (1 - 1 / (Math.abs(v) * 0.55 / d + 1)) * d; }
    row.addEventListener('touchstart', function (e) { x = e.touches[0].clientX; y = e.touches[0].clientY; axis = null; pull = 0; row.style.transition = 'none'; }, { passive: true });
    row.addEventListener('touchmove', function (e) {
      var t = e.touches[0], dx = t.clientX - x, dy = t.clientY - y;
      x = t.clientX; y = t.clientY;
      if (!axis) axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      if (axis !== 'x' || row.scrollWidth <= row.clientWidth) return;
      var max = row.scrollWidth - row.clientWidth;
      if (pull || (row.scrollLeft <= 0 && dx > 0) || (row.scrollLeft >= max - 1 && dx < 0)) {
        var next = pull + dx;
        pull = pull > 0 ? Math.max(0, next) : pull < 0 ? Math.min(0, next) : next; // pulling back stops at the edge, then the row scrolls again
        if (e.cancelable) e.preventDefault();
        row.style.translate = pull ? band(pull) + 'px 0' : '';
      }
    }, { passive: false });
    function release() { if (!pull) return; pull = 0; row.style.transition = 'translate 0.32s cubic-bezier(0.22, 1, 0.36, 1)'; row.style.translate = ''; } // back at once, as the page's ends
    row.addEventListener('touchend', release); row.addEventListener('touchcancel', release);
  });
})();
