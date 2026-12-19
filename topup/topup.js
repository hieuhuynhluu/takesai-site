/* Web top-up (spec 075, App shell): sign in with the app's email code (Supabase Auth, create_user false), then
   create-checkout {"topup": true} with the access token. The token lives only in this page's memory. */
const SUPABASE = "https://beoxhscgtofgsizqzixz.supabase.co";
const KEY = "sb_publishable_ecH0mxiXf2n-3zsCQ5qPPw_fsHEq9EY"; // the publishable key the app ships (start/config.js)

// The success page's session_id never stays in the URL (as on /checkout/done/).
if (new URLSearchParams(location.search).has("session_id")) history.replaceState(null, "", location.pathname);

const $ = (id) => document.getElementById(id);
const form = $("topup");
if (form) {
  form.hidden = false;
  let step = "email", email = "", token = "";
  const show = (s) => {
    step = s;
    for (const n of ["email", "code", "buy"]) $(`step-${n}`).hidden = n !== s;
    $(s === "email" ? "email" : s === "code" ? "otp" : "buy").focus();
  };
  const say = (text, link) => {
    const p = document.createElement("p"); p.textContent = text;
    $("msg").replaceChildren(p);
    if (link) { const a = document.createElement("a"); a.className = "btn btn-cut"; a.href = link.href; a.textContent = link.text; $("msg").append(a); }
  };
  const post = (path, body, auth) => fetch(SUPABASE + path, {
    method: "POST", body: JSON.stringify(body),
    headers: { "Content-Type": "application/json", apikey: KEY, ...(auth ? { Authorization: `Bearer ${auth}` } : {}) },
  });

  async function sendCode() {
    email = $("email").value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return say("Enter the email you use in TakesAI.");
    const r = await post("/auth/v1/otp", { email, create_user: false });
    if (r.status === 429) return say("Too many codes asked for. Wait a minute and try again.");
    // create_user false refuses an email with no account (Supabase answers 4xx).
    if (!r.ok) return say("No TakesAI account uses that email. Sign up in the app first.", { href: "../start/", text: "Get TakesAI" });
    show("code");
  }
  async function verify() {
    const r = await post("/auth/v1/verify", { type: "email", email, token: $("otp").value.trim() });
    const d = r.ok ? await r.json() : null;
    if (!d?.access_token) return say("That code didn't work. Check it, or send a new one.");
    token = d.access_token;
    $("who").textContent = email;
    show("buy");
  }
  async function buy() {
    const r = await post("/functions/v1/create-checkout", { topup: true }, token);
    const d = await r.json().catch(() => ({}));
    if (r.ok && typeof d.url === "string" && d.url.startsWith("https://")) return location.assign(d.url);
    if (d.error === "sign_in_required") { token = ""; show("email"); return say("Please sign in again."); }
    if (d.error === "no_plan") return say("Top-ups work while you have a plan or trial.", { href: "../start/", text: "Start your free trial" });
    if (d.error === "unlimited") return say("Your plan already has unlimited advanced edits.");
    if (d.error === "rate_limited") return say("Too many tries. Wait a minute and try again.");
    say("Checkout isn't available right now. Try again in a few minutes.");
  }

  $("again").addEventListener("click", () => { $("msg").replaceChildren(); sendCode().catch(() => say("We couldn't reach TakesAI. Check your connection and try again.")); });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    $("msg").replaceChildren();
    const btn = $(step === "email" ? "send" : step === "code" ? "verify" : "buy");
    btn.disabled = true;
    (step === "email" ? sendCode() : step === "code" ? verify() : buy())
      .catch(() => say("We couldn't reach TakesAI. Check your connection and try again."))
      .finally(() => { btn.disabled = false; });
  });
}
