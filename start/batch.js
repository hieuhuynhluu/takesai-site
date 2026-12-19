// Batch on paywall 1 (founder, 2026-12-17): 12 of the founder's raw takes feed onto a pile, deal out into a curved ribbon,
// each cut to its finished video on the way (a red line wipes the edit in); then the ribbon steps along and the phone in the
// middle grows and plays its edit (drag it too). Ported from the home page's Batch (assets/home.js); the app's paywall runs
// the same code (superwall/paywalls/takesai-plans/components/Batch.tsx). At rest it is the still ribbon (start.css).
const N = 12;
const MID = Math.floor(N / 2); // the middle place; with an even count, one right of centre
const SPRING = 'cubic-bezier(.3,1.3,.5,1)';

// One list of transform functions everywhere, so each animates on its own (a mixed list blends whole matrices, which
// flattens the deal's arc into a straight line).
const tf = (x, y, z, ry, rz, s) =>
  `translateX(${x.toFixed(1)}px) translateY(${y.toFixed(1)}px) translateZ(${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) scale(${s.toFixed(4)})`;
const pile = (i) => tf(0, -i * 2.2, 0, 0, (((i * 7) % 5) - 2) * 0.9, 1);
const ramp = (u, a, b) => Math.max(0, Math.min(1, (u - a) / (b - a)));

/** Runs the sequence on a deck (clip(i): take i's finished video); returns what stops it and puts the deck back at rest. */
export function run(deck, clip) {
  const bc = [...deck.querySelectorAll(".bc")];
  const count = deck.querySelector(".bd-k b");
  const cards = deck.querySelector(".bd-cards");
  let timers = [];
  let live = true;
  let raf = 0;
  let off = MID;
  let to = MID;
  let last = 0;
  let step = 0;
  let focus = -1;
  let drag = null;
  // a phone's width, read once: reading it per phone per frame forces a layout each time (the box never resizes mid-run)
  const cw = bc[0].offsetWidth;
  const P = bc.map(() => MID);
  const V = bc.map(() => 0);
  const L = bc.map(() => 0);
  const wait = (ms) => new Promise((k) => timers.push(setTimeout(k, ms))).then(() => {
    if (!live) throw 0;
  });
  // the gap between places, as start.css sums it (--cw + 10px)
  const gap = cw + 10;
  // where card i sits when the ribbon's middle is at offset o, leaning rz (the same sums as the CSS at rest, with o = MID)
  function place(i, o, rz = 0) {
    let d = i - o;
    d = (((d % N) + N * 1.5) % N) - N / 2;
    const a = Math.abs(d);
    const f = Math.max(0, 1 - d * d);
    const q = {
      d,
      x: d * gap + Math.max(-1, Math.min(1, d)) * cw * 0.18,
      y: -10 * f,
      zt: -d * d * 7,
      ry: Math.max(-3, Math.min(3, d)) * -11,
      s: 1 + 0.32 * f,
      z: Math.round(20 - Math.min(a, 4.4) * 4.4),
      o: a > N / 2 - 1.2 ? 0 : 1,
    };
    return { ...q, t: tf(q.x, q.y, q.zt, q.ry, rz, q.s) };
  }
  // The deal's flight, sampled as a curve: across on one eased travel that runs a touch past its place and back, up and over
  // on a sine arc, a small dip on landing; leaning into the travel, then back.
  function arc(i, q, sd, lift) {
    const y0 = -i * 2.2;
    const r0 = (((i * 7) % 5) - 2) * 0.9;
    const ks = [];
    for (let n = 0; n <= 20; n++) {
      const u = n / 20;
      const v = Math.pow(u, 1.3);
      const B = 1 + 2.1 * Math.pow(v - 1, 3) + 1.1 * Math.pow(v - 1, 2); // ease out with a 4% overshoot
      const up = Math.sin(Math.PI * ramp(u, 0, 0.8));
      const dip = Math.sin(Math.PI * ramp(u, 0.7, 1));
      const b = Math.min(1, B);
      ks.push({
        offset: u,
        transform: tf(q.x * B, y0 + (q.y - y0) * b - lift * up + 4 * dip, q.zt * B, q.ry * b,
          r0 * (1 - b) + sd * (9 * Math.sin(Math.PI * ramp(u, 0, 0.72)) - 2.5 * dip), 1 + (q.s - 1) * b + (sd ? 0.05 : 0.07) * up), // the middle has no room above: it swells toward you
      });
    }
    ks[20].opacity = q.o;
    return ks;
  }
  const anims = () => deck.getAnimations({ subtree: true });
  function focusOn(k) {
    if (k === focus) return;
    focus = k;
    bc.forEach((c, i) => {
      let v = c.querySelector("video");
      c.classList.toggle("focus", i === k);
      if (i !== k) {
        v?.pause();
        v?.classList.remove("on");
        return;
      }
      if (!v) {
        const nv = document.createElement("video");
        nv.muted = true;
        nv.playsInline = true;
        nv.loop = true;
        nv.preload = "none";
        nv.setAttribute("aria-hidden", "true");
        nv.src = clip(i);
        nv.addEventListener("playing", () => {
          if (focus === i) nv.classList.add("on");
        });
        c.querySelector(".bc-s").insertBefore(nv, c.querySelector(".cut"));
        v = nv;
      }
      v.currentTime = 0;
      v.play().catch(() => {});
    });
  }
  function frame(now) {
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (!drag) {
      if (now > step) {
        to = Math.round(to) + 1;
        step = now + 2600;
      }
      off += (to - off) * (1 - Math.exp(-dt * 7)); // eased glide to the next take
    }
    // Each phone follows the ribbon on its own spring: the middle snappiest, the outer ones dragging behind, a touch
    // under-damped so they settle past and back, leaning into the move as they go.
    bc.forEach((c, i) => {
      const a = Math.min(4, Math.abs(place(i, P[i]).d));
      const kk = (120 - a * 16) * (drag ? 2.5 : 1);
      const cc = 2 * (0.72 - a * 0.05) * Math.sqrt(kk);
      V[i] += (kk * (off - P[i]) - cc * V[i]) * dt;
      P[i] += V[i] * dt;
      L[i] += (Math.max(-6, Math.min(6, -V[i] * 1.6)) - L[i]) * (1 - Math.exp(-dt * 14));
      const q = place(i, P[i], L[i]);
      c.style.transform = q.t;
      c.style.zIndex = String(q.z);
      c.style.opacity = String(q.o);
    });
    focusOn(((Math.round(off) % N) + N) % N);
    raf = requestAnimationFrame(frame);
  }
  async function cycle() {
    const w = deck.clientWidth;
    let lastAnim;
    deck.classList.add("raw");
    count.textContent = "0";
    bc.forEach((c, i) => {
      c.style.zIndex = String(i);
      lastAnim = c.animate([{ transform: tf(w * 0.6, -18, 0, 0, 14, 1), opacity: 0 }, { transform: pile(i), opacity: 1 }], {
        duration: 620,
        delay: 200 + i * 120,
        easing: SPRING,
        fill: "both",
      });
      c.querySelector(".e").animate([{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 100% 0)" }], { duration: 1, fill: "forwards" });
      timers.push(setTimeout(() => (count.textContent = String(i + 1)), 200 + i * 120 + 260));
    });
    await lastAnim.finished;
    await wait(560);
    deck.classList.remove("raw");
    count.textContent = "0";
    // Only the phones whose place is on stage fly there; the rest go straight to their place, edited. Those deal outermost
    // first, both sides, the middle last, so each flies over empty places, never behind a phone already dealt.
    const half = deck.clientWidth / 2 + cw * 0.5;
    const order = [];
    bc.forEach((c, i) => {
      const q = place(i, MID);
      if (Math.abs(q.x) < half) return order.push(i);
      c.style.zIndex = String(q.z);
      c.animate([{ transform: q.t, opacity: q.o }, { transform: q.t, opacity: q.o }], { duration: 1, fill: "both" });
      c.querySelector(".e").animate([{ clipPath: "inset(0)" }, { clipPath: "inset(0)" }], { duration: 1, fill: "both" });
    });
    // Anticipation: the pile gathers itself (dips and tightens), and the first phone leaves as it springs back.
    cards.animate([{ transform: "none" }, { transform: "translateY(6px) scale(0.965)", offset: 0.45 }, { transform: "none" }], {
      duration: 560,
      easing: "cubic-bezier(.3,0,.3,1)",
    });
    const DEAL = 1000;
    const ease = "cubic-bezier(.45,0,.2,1)";
    let k = 0;
    order
      .sort((a, b) => Math.abs(b - MID) - Math.abs(a - MID) || b - a)
      .forEach((i, r) => {
        const c = bc[i];
        const d = 240 + r * 120;
        const q = place(i, MID);
        const sd = Math.sign(q.d);
        const at = d + DEAL * 0.8; // the cut runs once it has landed
        timers.push(setTimeout(() => (c.style.zIndex = String(q.z)), d)); // keep the pile's order until this phone leaves it
        lastAnim = c.animate(arc(i, q, sd, sd ? cw * 0.42 : 0), { duration: DEAL, delay: d, fill: "both" });
        c.querySelector(".e").animate([{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)" }], { duration: 520, delay: at, easing: ease, fill: "both" });
        c.querySelector(".cut").animate(
          [{ top: "0%", opacity: 0 }, { top: "6%", opacity: 1, offset: 0.08 }, { top: "94%", opacity: 1, offset: 0.92 }, { top: "100%", opacity: 0 }],
          { duration: 520, delay: at, easing: ease, fill: "both" },
        );
        // the edit develops: a breath of light on the screen as the line finishes, and the count hops
        c.querySelector(".bc-s").animate([{ filter: "none" }, { filter: "brightness(1.3) saturate(1.15)", offset: 0.25 }, { filter: "none" }], {
          duration: 640,
          delay: at + 380,
          easing: "ease-out",
        });
        timers.push(
          setTimeout(() => {
            count.textContent = String(Math.round((++k * N) / order.length)); // counts to all of them
            count.animate([{ transform: "translateY(-4px)" }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(.3,1.5,.5,1)" });
          }, at + 460),
        );
      });
    await lastAnim.finished;
    if (!live) return;
    bc.forEach((c, i) => {
      const q = place(i, MID);
      c.style.transform = q.t;
      c.style.opacity = String(q.o);
    });
    for (const a of anims()) if (a.effect?.target?.classList.contains("bc")) a.cancel(); // inline styles hold the same place
    await wait(700); // let the last cut and its light finish before the ribbon moves
    last = 0;
    step = performance.now() + 2200;
    raf = requestAnimationFrame(frame);
  }
  // drag or flick the ribbon once it is dealt; it settles on the nearest take and steps on from there
  const down = (e) => {
    if (!raf) return;
    drag = { x: e.clientX, o: off, t: performance.now(), v: 0 };
    deck.setPointerCapture(e.pointerId);
  };
  const move = (e) => {
    if (!drag) return;
    const now = performance.now();
    const o = drag.o - (e.clientX - drag.x) / gap;
    drag.v = (o - off) / Math.max(0.008, (now - drag.t) / 1000);
    drag.t = now;
    off = to = o;
  };
  const up = () => {
    if (!drag) return;
    to = Math.round(off + Math.max(-3, Math.min(3, drag.v * 0.22)));
    drag = null;
    step = performance.now() + 3800;
  };
  deck.addEventListener("pointerdown", down);
  deck.addEventListener("pointermove", move);
  deck.addEventListener("pointerup", up);
  deck.addEventListener("pointercancel", up);
  cycle().catch(() => {});
  return () => {
    live = false;
    timers.forEach(clearTimeout);
    timers = [];
    cancelAnimationFrame(raf);
    focusOn(-1);
    for (const a of anims()) a.cancel();
    for (const c of bc) c.style.transform = c.style.opacity = c.style.zIndex = "";
    deck.classList.remove("raw");
    count.textContent = String(N);
    deck.removeEventListener("pointerdown", down);
    deck.removeEventListener("pointermove", move);
    deck.removeEventListener("pointerup", up);
    deck.removeEventListener("pointercancel", up);
  };
}
