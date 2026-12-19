// The quiz's figures and words: a port of the app's maths.ts and target.ts (app/src/features/onboarding/), plus the
// first cut's three lines from first-cut.ts. Same names, same order, so the two can be read side by side.
// site/tools/start/test-maths.mjs runs both on every slider stop and fails on any difference: change the app's file
// and this one together.

export const TIERS = {
  starter: { monthly_edits: 30, monthly_price: 29.99 },
  pro: { monthly_edits: 100, monthly_price: 89.99 },
  ultimate: { monthly_edits: 240, monthly_price: 199.99 },
};

// Editing a video with TakesAI: sending the takes, checking the cut, exporting (founder, 2026-12-17: "use 5 min").
export const APP_MINUTES_PER_VIDEO = 5;
const DAYS_PER_MONTH = (7 * 52) / 12;

const weekly = [1, 2, 3, 4, 5, 6].map((n) => ({ value: n / 7, number: String(n), unit: 'a week' }));
const daily = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ value: n, number: String(n), unit: 'a day' }));
/** Videos a day. */
export const VIDEO_STOPS = [...weekly, ...daily, { value: 10, number: '10+', spoken: '10 or more', unit: 'a day' }];
export const DEFAULT_VIDEOS_PER_DAY = 1;

// "min", as the 066 hi-fi prints it; spoken in full, as some voices read "min" as written.
const minutes = [5, 10, 15, 20, 30, 45].map((value) => ({ value, number: String(value), unit: 'min a video', spokenUnit: 'minutes a video' }));
const hours = [60, 90, 120, 180].map((value) => ({ value, number: String(value / 60), unit: value === 60 ? 'hour a video' : 'hours a video' }));
/** Minutes of editing a video. */
export const EDIT_STOPS = [...minutes, ...hours, { value: 240, number: '4+', spoken: '4 or more', unit: 'hours a video' }];
export const DEFAULT_EDIT_MINUTES = 60;
/** Where the videos and edit-time sliders start (the 066 hi-fi: 3 a day, 30 min). The defaults above stay the fallback
 *  for the plan maths and the weekly goal. */
export const SLIDER_START_VIDEOS_PER_DAY = 3;
export const SLIDER_START_EDIT_MINUTES = 30;
/** Minutes of filming a video (spec 066, OB-25): the edit-time stops. */
export const DEFAULT_FILM_MINUTES = 10;

/** Campaigns they are on now (spec 066, OB-25): 1 to 7, and 7 means 7 or more. */
export const CAMPAIGN_STOPS = [1, 2, 3, 4, 5, 6, 7].map((value) => ({
  value,
  number: value === 7 ? '7+' : String(value),
  unit: value === 1 ? 'campaign' : 'campaigns',
  ...(value === 7 ? { spoken: '7 or more' } : {}),
}));
export const DEFAULT_CAMPAIGNS = 3;
/** A waking day, the most editing a day can hold: 10 or more a day at 4 hours a video would be 40 hours. */
export const WAKING_MINUTES = 16 * 60;

/** The minutes a video the quiz's figures count: the answer, or less where a day's editing would pass a waking day. */
export const countedEdit = (videosPerDay, editMinutes) => Math.min(editMinutes, WAKING_MINUTES / videosPerDay);

// ---- The 066 read-backs (specs/066-onboarding-paywall-revamp/questions.md section 3) ----

/** H: the hours of a year editing takes, from whole videos a week and the counted edit time, rounded down; to the
 *  nearest 10 above 100, since it is said as "about". */
export function yearHours(videosPerDay, editMinutes) {
  const hours = Math.floor((Math.round(videosPerDay * 7) * countedEdit(videosPerDay, editMinutes) * 52) / 60);
  return hours > 100 ? Math.round(hours / 10) * 10 : hours;
}

/** T: the creator's own minutes a video in TakesAI (sending the takes, checking the cut, exporting). Provisional:
 *  replace with PostHog's measured median (Send to export, less the cutting wait) before release, here and in the app. */
export const TRIAL_T_MINUTES = APP_MINUTES_PER_VIDEO;

/** N: the campaigns the editing time given back has room for, rounded up (founder, 2026-12-16), never below 0, so any
 *  edit time over T gives at least 1. `editMinutes` is the counted edit time. The screen shows above 20 as "20+" (OB-48). */
export function moreCampaigns(campaigns, editMinutes, filmMinutes, T = TRIAL_T_MINUTES) {
  return Math.max(0, Math.ceil((campaigns * (editMinutes - T)) / (filmMinutes + T)));
}

/** The stop nearest a saved value, so any stored number lands on the track. */
export function stopIndex(stops, value) {
  let best = 0;
  stops.forEach((s, i) => {
    if (Math.abs(s.value - value) < Math.abs(stops[best].value - value)) best = i;
  });
  return best;
}

/** The smallest tier whose monthly advanced edits are more than the videos, one a video (PM-30), so 1 a day gets Pro; Pro when there is no answer. */
export function recommendedTier(videosPerMonth) {
  if (videosPerMonth == null) return 'pro';
  return ['starter', 'pro'].find((t) => TIERS[t].monthly_edits > videosPerMonth) ?? 'ultimate';
}

/** The videos a month the plans page says (PM-30): exact up to 50, the nearest 10 above. As the paywall's plans.ts. */
export const aboutVideos = (n) => (n > 50 ? Math.round(n / 10) * 10 : Math.round(n));

const TIER_NAMES = { starter: 'Starter', pro: 'Pro', ultimate: 'Ultimate' };
/** The line under the plans page's headline (PM-30), as the paywall's subLine() and messages/en.ts: the videos a month
 *  and the plan the page opens on; from Ultimate's 240 up, Ultimate gives the most; with no answer, the plan alone. */
export function plansLine(videosPerMonth, tier) {
  const edits = TIERS[tier].monthly_edits;
  if (videosPerMonth == null || videosPerMonth <= 0) return `${TIER_NAMES[tier]} covers your month: ${edits} advanced edits.`;
  const about = aboutVideos(videosPerMonth);
  if (about >= TIERS.ultimate.monthly_edits) return `At about ${about} videos a month, Ultimate gives you the most: 240 advanced edits, and top-ups for the rest.`;
  return `At about ${about} videos a month, ${TIER_NAMES[tier]} gives you room: ${edits} advanced edits.`;
}

export function savings(videosPerDay, editMinutes) {
  const videosPerMonth = Math.round(videosPerDay * DAYS_PER_MONTH);
  const tier = recommendedTier(videosPerMonth);
  const savedPerVideo = editMinutes - APP_MINUTES_PER_VIDEO;
  const backDay = videosPerDay * savedPerVideo;
  const backMonth = videosPerMonth * savedPerVideo;
  const spentYear = videosPerMonth * editMinutes * 12, appYear = videosPerMonth * APP_MINUTES_PER_VIDEO * 12;
  const daysSpent = Math.min(365, Math.floor(spentYear / 60 / 24));
  return {
    videosPerMonth,
    tier,
    spentMinutesDay: videosPerDay * editMinutes,
    timeBack: [backDay, backDay * 7, backMonth, backMonth * 12],
    spentMinutesYear: spentYear,
    appMinutesYear: appYear,
    fullDaysSpent: daysSpent,
    fullDaysBack: Math.max(0, daysSpent - Math.round(appYear / 60 / 24)),
    perDay: TIERS[tier].monthly_price / DAYS_PER_MONTH,
  };
}

export function receiptMonth(videosPerMonth, editMinutes) {
  const handMin = videosPerMonth * editMinutes;
  const appMin = videosPerMonth * APP_MINUTES_PER_VIDEO;
  const whole = handMin >= 100 * 60;
  // Never below none: an answer under TakesAI's minutes saves nothing, it costs no time.
  const backMin = Math.max(0, whole ? (Math.round(handMin / 60) - Math.round(appMin / 60)) * 60 : handMin - appMin);
  return { handMin, appMin, whole, backMin };
}

export const keepUnits = (s) => s.replace(/ × /g, ' × ').replace(/(\d) /g, '$1 ');

const grouped = (n) => Math.round(n).toLocaleString('en-US');

/** '45 min', '2 h 57 min' (under 10 hours), '1,074 h'. `exact` keeps the minutes at any size. */
export function formatTime(minutes, { exact = false } = {}) {
  const m = Math.round(minutes);
  if (m < 60) return `${m} min`;
  if (m < 600 || exact) return m % 60 ? `${grouped(Math.floor(m / 60))} h ${m % 60} min` : `${grouped(m / 60)} h`;
  return `${grouped(minutes / 60)} h`;
}

/** The clock step's year: 365 day marks in rows of YEAR_COLS, 7 units square on a 10-unit pitch, as SVG paths. The
 *  first `spent` are the days editing takes by hand; the first `back` of them are the days TakesAI gives back; `kept` are
 *  the rest of the spent days, `days` the year's other days. `rows` are the rows given back, in order, each with its
 *  days, its strike (from 2 units before the row to 2 after its last day) and the strike's length: the cut runs row by row. */
export const YEAR_COLS = 20;
export function yearMarks(spent, back) {
  const mark = (i) => `M${(i % YEAR_COLS) * 10} ${Math.floor(i / YEAR_COLS) * 10}h7v7h-7z`;
  const run = (from, to) => Array.from({ length: Math.max(0, to - from) }, (_, k) => mark(from + k)).join('');
  const rows = [];
  for (let first = 0; first < back; first += YEAR_COLS) {
    const last = Math.min(back, first + YEAR_COLS) - 1, end = (last % YEAR_COLS) * 10 + 9;
    rows.push({ back: run(first, last + 1), strike: `M-2 ${Math.floor(first / YEAR_COLS) * 10 + 3.5}H${end}`, length: end + 2 });
  }
  return { width: YEAR_COLS * 10 - 3, height: Math.ceil(365 / YEAR_COLS) * 10 - 3, back: run(0, back), kept: run(back, spent), days: run(spent, 365), rows };
}

/** The year receipt's motion in ms, the same on the site and in the app: its head prints, the year feeds down out of the
 *  rule like paper, its foot prints, then a pen strikes the rows given back one after another (a second at most however
 *  many rows), each row's red emptying as the pen crosses it, and then what comes back rises in. */
export function yearMotion(rows) {
  const row = Math.min(260, 1100 / Math.max(1, rows));
  return { feed: 150, feedFor: 700, foot: 800, cut: 1000, row, payoff: 1100 + rows * row };
}

/** Step 4's line once the answers pass a waking day: the figures after it count a waking day, and say so. */
export const capNote = (videosPerDay, editMinutes) =>
  videosPerDay * editMinutes > WAKING_MINUTES ? `That’s more than a waking day, so we’ll count ${WAKING_MINUTES / 60} hours a day.` : '';

/** What the clock step says, from the counted answers: the year in whole days and what TakesAI gives back of it, the
 *  year's receipt (its marks, its head and foot lines), and the plan for these answers at its price a day. Under a whole
 *  day of editing a year, the year is told in hours and drawn as one day. */
export function clockScreen(videosPerDay, editMinutes) {
  const f = savings(videosPerDay, editMinutes), whole = f.fullDaysSpent >= 1, n = f.fullDaysSpent, b = f.fullDaysBack;
  const days = (d) => `${d} ${d === 1 ? 'day' : 'days'}`, kept = n - b;
  const stop = VIDEO_STOPS[stopIndex(VIDEO_STOPS, videosPerDay)], plan = f.tier[0].toUpperCase() + f.tier.slice(1);
  return {
    // A time never breaks from its unit ("4 / h" at 402 px).
    title: whole ? `Editing takes ${n} full ${n === 1 ? 'day' : 'days'} of your year.` : `Editing takes ${keepUnits(formatTime(f.spentMinutesYear))} of your year.`,
    // [before, the figure, after]: the figure is set bold.
    keep: !whole ? ['TakesAI gives you ', keepUnits(formatTime(f.timeBack[3])), ' of it back.'] : n === 1 ? ['TakesAI gives you ', 'that day', ' back.'] : ['TakesAI gives you ', `${b} of them`, ' back.'],
    price: `${plan} covers ${stop.number} ${stop.unit}: $${TIERS[f.tier].monthly_price} a month, about $${f.perDay.toFixed(2)} a day.`,
    head: ['Your year', '365 days'],
    foot: [`In TakesAI, ${APP_MINUTES_PER_VIDEO} min a video`, whole && kept >= 1 ? days(kept) : keepUnits(formatTime(f.appMinutesYear))],
    marks: yearMarks(whole ? n : 1, whole ? b : 1),
    label: whole
      ? `Your year, 365 days: ${days(n)} editing by hand, ${b} of them given back by TakesAI.`
      : `Your year, 365 days: ${formatTime(f.spentMinutesYear)} editing by hand, ${formatTime(f.timeBack[3])} of it given back by TakesAI.`,
  };
}

// ---- The target ----

export function targetStops(videosPerDay) {
  return VIDEO_STOPS.slice(stopIndex(VIDEO_STOPS, videosPerDay));
}

export function target(nowPerDay, targetPerDay, editMinutes) {
  const nowWeek = Math.round(nowPerDay * 7);
  const targetWeek = Math.max(nowWeek, Math.round(targetPerDay * 7));
  return {
    nowWeek,
    moreWeek: targetWeek - nowWeek,
    targetWeek,
    handMinWeek: nowWeek * editMinutes,
    appMinWeek: targetWeek * APP_MINUTES_PER_VIDEO,
  };
}

export function planFor(nowPerDay, targetPerDay) {
  const order = ['starter', 'pro', 'ultimate'];
  const today = savings(nowPerDay, DEFAULT_EDIT_MINUTES).tier;
  const { videosPerMonth } = savings(Math.max(nowPerDay, targetPerDay ?? 0), DEFAULT_EDIT_MINUTES);
  const covers = recommendedTier(videosPerMonth);
  return { videosPerMonth, tier: order[Math.max(order.indexOf(today), order.indexOf(covers))] };
}

// ---- The target screen's words (target.ts). Content rule: no line promises income, reach or any result. ----

export const PERSONAS = ['tiktok_shop', 'ugc', 'influencer', 'just_me'];
export const GOALS = ['post_more', 'save_time', 'freedom', 'fire_editor'];
const TOP = VIDEO_STOPS[VIDEO_STOPS.length - 1].value;

const READY = {
  tiktok_shop: 'Ready to post more on TikTok Shop?',
  ugc: 'Ready to deliver more videos?',
  influencer: 'Ready to post more often?',
  just_me: 'Ready to post more?',
};
const WHY = {
  tiktok_shop: 'Every video is another chance at a commission.',
  ugc: 'Every video is one more delivered.',
  influencer: 'Every post is another chance to be found.',
  just_me: 'The time to make more comes out of editing.',
};

const exact = (minutes) => keepUnits(formatTime(minutes, { exact: true }));
/** "35 a week"; the top stop is "10 or more a day", so its week reads "70+ a week". */
export const aWeek = (videos, orMore = false) => `${videos}${orMore ? '+' : ''} a week`;

export function targetScreen(i) {
  const persona = PERSONAS.find((p) => p === i.persona) ?? 'just_me';
  const goal = GOALS.find((g) => g === i.goal) ?? 'post_more';
  const t = target(i.nowPerDay, i.targetPerDay, i.editMinutes);
  const atTop = i.nowPerDay >= TOP;
  const goalWeek = aWeek(t.targetWeek, Math.max(i.nowPerDay, i.targetPerDay) >= TOP);
  const own = goal === 'fire_editor';

  const title = own ? 'Ready to edit your own videos?' : atTop ? `Ready to keep up ${goalWeek}?` : goal === 'post_more' ? READY[persona] : 'How many will you post a week?';
  const lead = own
    ? 'In TakesAI, editing one takes you about 5 minutes.'
    : atTop
      ? 'That’s the top of the scale. Keep your pace and take the time back.'
      : goal === 'post_more'
        ? WHY[persona]
        : 'Keep your pace and take the time back, or post more and still keep most of it.';

  const back = t.handMinWeek - t.appMinWeek;
  const receipt = {
    rows: [
      { label: 'A video', was: exact(i.editMinutes), now: exact(APP_MINUTES_PER_VIDEO) },
      { label: 'A week', was: exact(t.handMinWeek), now: exact(t.appMinWeek) },
    ],
    total: back >= 0 ? { label: 'Time back a week', value: exact(back) } : { label: 'More editing a week', value: exact(-back) },
  };

  const button = own ? `I’ll edit my own ${goalWeek}` : `I’ll post ${goalWeek}`;
  return { title, lead, receipt, button, moreWeek: t.moreWeek, goalWeek, backWeek: back };
}

export const openingStop = (goal, stops) => (goal === 'post_more' && stops > 1 ? 1 : 0);

export function weekStops(stops) {
  return stops.map((s) => ({
    value: s.value,
    number: `${Math.round(s.value * 7)}${s.value >= TOP ? '+' : ''}`,
    unit: 'a week',
    caption: s.unit === 'a week' ? undefined : `${s.spoken ?? s.number} ${s.unit}`,
  }));
}

// ---- The first cut's lines (first-cut.ts) ----

export const rewardLead = (target) => (target ? `You said ${target}. Make the first one now, from a take of your own.` : 'Make it now, from a take of your own.');
export const rewardTerms = (account) => (account ? 'No card needed.' : 'No account, no card.');
export const finishedTitle = (target) => (target ? `That’s the first of your ${target}.` : 'That’s your first cut.');
