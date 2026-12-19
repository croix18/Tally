(async function(){   // async (19 Dec 2026): a locked Tally waits for its passphrase at the boot below; with none set nothing awaits, so it runs straight through as before
'use strict';
const LS_KEY = 'tally.v1';
const DEFAULT_THR = { on: 60, acc: 67 };
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const coarse = () => window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches;   // the tablet and the panel: no auto-focus (it raises the keyboard), bigger targets
// Focus-check overrides: the teacher decided Focus's number for a student/unit is right on purpose (late penalty, a
// retake outside IXL, …). Kept with the date and reason; honoured as long as Focus still holds that number.
function cleanOverrides(o) { const out = {}; if (o && typeof o === 'object') for (const u of Object.keys(o)) { if (!SAFE_KEY(u) || !o[u] || typeof o[u] !== 'object') continue; const m = {}; for (const d of Object.keys(o[u])) { const v = o[u][d]; if (!SAFE_KEY(d) || !v || typeof v !== 'object') continue; m[d] = { focus: v.focus == null ? null : +v.focus, tally: v.tally == null ? null : +v.tally, at: typeof v.at === 'string' ? v.at.slice(0, 30) : '', why: typeof v.why === 'string' ? v.why.slice(0, 200) : '' }; } if (Object.keys(m).length) out[u] = m; } return out; }
const overrideFor = (sec, unitName, display) => (sec.overrides && sec.overrides[unitName] && sec.overrides[unitName][display]) || null;
const SAFE_KEY = k => typeof k === 'string' && !['__proto__', 'constructor', 'prototype'].includes(k);   // object keys that come from files
// Icons: one small stroked family, inline, so no device substitutes its own check mark, warning sign or padlock for a
// character the embedded font doesn't have. ico(name[, label]) is self-contained (works in the popup print pages too).
const ICO = {
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  warn: '<path d="M12 4L2.8 20h18.4L12 4z"/><path d="M12 10v4.5M12 17.5v.1"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.1"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  unlock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.6-1.8"/>',
  trash: '<path d="M4 7h16M10 7V4.5h4V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>',
  more: '<circle cx="5" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.7" fill="currentColor" stroke="none"/>',
  undo: '<path d="M9 6L4 11l5 5"/><path d="M4 11h10a5 5 0 0 1 0 10h-3"/>',
  rotl: '<path d="M4 5v5h5"/><path d="M5.2 10A8 8 0 1 1 7 17.6"/>',
  rotr: '<path d="M20 5v5h-5"/><path d="M18.8 10A8 8 0 1 0 17 17.6"/>',
  dup: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  left: '<path d="M15.5 5l-8 7 8 7z" fill="currentColor"/>', right: '<path d="M8.5 5l8 7-8 7z" fill="currentColor"/>',
  up: '<path d="M5 15.5l7-8 7 8z" fill="currentColor"/>', down: '<path d="M5 8.5l7 8 7-8z" fill="currentColor"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
};
const ico = (name, label) => `<svg class="ico" viewBox="0 0 24 24" width="1.05em" height="1.05em" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-.16em;flex:none" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${ICO[name] || ''}</svg>`;
const plural = (n, w) => n + ' ' + (n === 1 ? w : w + (/s$/.test(w) ? 'es' : 's'));

let state = null;
/*__GRADES__*/   // grades.js is spliced in here by build.py (same closure, so it shares state and helpers)
/*__CHARTS__*/   // charts.js too
/*__HOME__*/     // home.js too
/*__SEATING__*/  // seating.js too
/*__QUARTERS__*/ // quarters.js too
/*__STUDENTS__*/ // students.js too
/*__CONFERENCE__*/ // conference.js too
/*__EXAMS__*/      // exams.js too: Tests (unit tests taken on the website, opened here)
/*__TICKETS__*/    // tickets.js too: Tests › Tickets and Live (a printed ticket a student and assessment; 12 Dec 2026)
// IXL skill ID → Florida B.E.S.T. benchmark codes, and a label per code, from Windmill's spine (vendor/benchmarks.json,
// spliced in by build.py): the report names the standards of the unit being worked in. Refresh the file from
// croix18/Windmill spine/spine.json when the course map changes.
const BENCHMARKS = /*__BENCHMARKS__*/{ skills: {}, labels: {} };
let view = { mode: 'home', unit: null };   // opens on the Overview
let noticesOpen = false, noticeCount = { warn: 0, info: 0 }; let attCache = new Map(); let homeAttOpen = false;
let search = '';

// Gradebook data is saved with everything else. One earlier build kept it in sessionStorage only; anything still
// there is folded in once and removed.
const GB_KEY = LS_KEY + '.gradebooks';
function load(raw) { if (raw === undefined) { try { raw = localStorage.getItem(LS_KEY); } catch (e) { return null; } } /* storage refused: start empty, not "could not be read" */ return hydrate(JSON.parse(raw)); }   // raw: the text a locked Tally opened (19 Dec 2026)
// A saved state, made whole: pool classes pointed back at their pool, old gradebook shapes dropped. From this browser's
// storage or from a Full save (which must load even where this browser can't store anything).
// Objects keyed by names from files keep only safe keys (an own "__proto__" key in a save would otherwise be carried
// along for good).
function safeObj(o) { if (!o || typeof o !== 'object' || Array.isArray(o)) return {}; const out = {}; for (const k of Object.keys(o)) if (SAFE_KEY(k)) out[k] = o[k]; return out; }
// The printed-report log per student: { [norm(name)]: [{ date, grade, missing, ixl }] }, the last dozen.
function cleanReportLog(o) { const out = {}; const num = v => v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v); const day = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v)) && !isNaN(new Date(v + 'T12:00:00')); if (o && typeof o === 'object') for (const k of Object.keys(o)) { if (!SAFE_KEY(k) || !Array.isArray(o[k])) continue; const l = o[k].filter(e => e && day(e.date)).map(e => ({ date: String(e.date), ...(day(e.back) ? { back: String(e.back) } : {}), ...(e.cleared ? { cleared: true } : {}), ...(Array.isArray(e.printed) && e.printed.some(day) ? (x => x.length > 1 ? { printed: x } : {})([...new Set([String(e.date), ...e.printed.filter(day).map(String)])].sort()) : {}), q: [1, 2, 3, 4].includes(Number(e.q)) ? Number(e.q) : null, gb: day(e.gb) ? String(e.gb) : '', ...(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(String(e.gbAt)) ? { gbAt: String(e.gbAt) } : {}), ix: day(e.ix) ? String(e.ix) : '', grade: num(e.grade), missing: Math.max(0, Math.round(num(e.missing) || 0)), ixl: num(e.ixl) })).sort((a, b) => a.date.localeCompare(b.date)).slice(-12); if (l.length) out[k] = l; } return out; }
function hydrate(s) {
  try {
    if (!s || !s.sections) return null;
    s.sections = safeObj(s.sections); s.pools = safeObj(s.pools); s.grading = safeObj(s.grading); s.pendingCfg = safeObj(s.pendingCfg);
    for (const k in s.sections) { const x = s.sections[k]; if (x && typeof x === 'object') { x.receipts = safeObj(x.receipts); x.gbUnitMap = safeObj(x.gbUnitMap); } }
    for (const k in s.sections) { const x = s.sections[k]; if (!x) continue; const pool = s.pools && s.pools[x.prep] && Array.isArray(s.pools[x.prep].skills) ? s.pools[x.prep] : null;
      if (x.poolSkills) { x.skills = pool ? pool.skills : []; delete x.poolSkills; }
      // a save from before this change holds its own identical copy: point it at the pool so the next save drops it
      else if (x.pool && pool && Array.isArray(x.skills) && x.skills !== pool.skills && x.skills.length === pool.skills.length && x.skills.every((sk, i) => sk && pool.skills[i] && sk.id === pool.skills[i].id && sk.name === pool.skills[i].name && sk.unit === pool.skills[i].unit)) x.skills = pool.skills; }
    try { const g = JSON.parse(sessionStorage.getItem(GB_KEY) || '{}'); for (const k in g) if (s.sections[k] && !s.sections[k].grades && g[k] && Array.isArray(g[k].assignments)) s.sections[k].grades = g[k]; sessionStorage.removeItem(GB_KEY); } catch (e) {}
    for (const k in s.sections) if (s.sections[k] && s.sections[k].grades && !s.sections[k].grades.assignments) delete s.sections[k].grades;
    return s;
  } catch (e) {}
  return null;
}
// Takes a candidate state in: migrated on its own first, so a state that can't be migrated never replaces the one in use
// half-done (audit, 24 Oct). Returns the state now in use.
function adopt(s) { const keep = state; state = s; try { migrate(); } catch (e) { state = keep; throw e; } return state; }
let loadLost = [];   // what migrate() had to leave out of a saved state because it couldn't be read (said at boot, with the data as it was kept)
function migrate() {
  loadLost = [];
  const st = state.settings || {};
  state.settings = { copyNames: !!st.copyNames, hideNames: !!st.hideNames, showAllUnits: !!st.showAllUnits, leaderboard: !!st.leaderboard, lbFocus: st.lbFocus === 'acc' || st.lbFocus === 'on' ? st.lbFocus : 'both', lbTab: st.lbTab === 'lab' ? 'lab' : 'race', labUnit: typeof st.labUnit === 'string' ? (st.labUnit && !/^(unit|skill|gb|custom|grade):/.test(st.labUnit) ? 'unit:' + st.labUnit : st.labUnit) : '', labStats: st.labStats === 2 ? 2 : st.labStats ? 1 : 0, labTukey: !!st.labTukey, labDots: st.labDots && typeof st.labDots === 'object' ? st.labDots : {}, useBest: st.useBest !== false, duplex: st.duplex !== false, copyMode: st.copyMode, labPrep: st.labPrep === 'on' ? 'on' : st.labPrep === 'both' ? 'both' : 'acc', labPick: { acc: st.labPick && typeof st.labPick.acc === 'string' ? st.labPick.acc.slice(0, 200) : '', on: st.labPick && typeof st.labPick.on === 'string' ? st.labPick.on.slice(0, 200) : '' }, labRows: st.labRows === 'class' ? 'class' : typeof st.labRows === 'string' && /^vs:[^\u0000-\u001f]{1,300}$/.test(st.labRows) ? st.labRows : 'course', labCmp: Object.fromEntries(['acc', 'on'].map(c => [c, st.labCmp && typeof st.labCmp[c] === 'string' && /^(class|pool|vs:[^\u0000-\u001f]{1,300})$/.test(st.labCmp[c]) ? st.labCmp[c] : 'class'])),   /* a class key can be a renamed file's stem (spaces, dots): labCmpFor checks it names a class */ labCorr: Object.fromEntries(['acc', 'on'].map(c => { const o = st.labCorr && st.labCorr[c]; const str = v => typeof v === 'string' && v.length < 300 ? v : undefined; return [c, o && typeof o === 'object' ? { x: str(o.x), y: str(o.y) } : {}]; })), labPairs: st.labPairs && typeof st.labPairs === 'object' ? Object.fromEntries(Object.entries(st.labPairs).filter(([k, v]) => SAFE_KEY(k) && typeof v === 'string').slice(0, 200)) : {}, labValues: !!st.labValues, remindDays: st.remindDays == null ? 7 : ([0, 7, 14, 30].includes(st.remindDays) ? st.remindDays : 7),
    skipFirst: { acc: st.skipFirst && Number.isInteger(st.skipFirst.acc) ? st.skipFirst.acc : 0, on: st.skipFirst && Number.isInteger(st.skipFirst.on) ? st.skipFirst.on : 1 }, details: !!st.details, labPct: !!st.labPct, labKind: ['box', 'dots', 'hist', 'stem', 'bar', 'circle', 'line', 'avg', 'corr'].includes(st.labKind) ? st.labKind : 'box', labAvg: !!st.labAvg, labBin: [1, 2, 5, 10].includes(st.labBin) ? st.labBin : 0, skipFirstV2: !!st.skipFirstV2, onlyCurrent: { acc: !!(st.onlyCurrent && st.onlyCurrent.acc), on: !!(st.onlyCurrent && st.onlyCurrent.on) },
    currentUnit: { acc: st.currentUnit && Number.isInteger(st.currentUnit.acc) ? st.currentUnit.acc : null, on: st.currentUnit && Number.isInteger(st.currentUnit.on) ? st.currentUnit.on : null },
    curUnitTouched: { acc: !!(st.curUnitTouched && st.curUnitTouched.acc), on: !!(st.curUnitTouched && st.curUnitTouched.on) },
    privacy: [0, 1, 2, 5, 10, 15].includes(st.privacy) ? st.privacy : 5,   // minutes without a touch before the privacy screen blurs Tally (0 = off)
    autosave: [0, 5, 10, 15, 30].includes(st.autosave) ? st.autosave : 10,   // minutes, where the page keeps nothing (Google Sites)
    classLists: st.classLists === 'full' ? 'full' : 'first',   // Class lists (1 Dec 2026): first names only, or first and last
    teacherName: typeof st.teacherName === 'string' ? st.teacherName.slice(0, 80) : '', gradeLevel: typeof st.gradeLevel === 'string' ? st.gradeLevel.slice(0, 4) : '', courseNames: { acc: st.courseNames && typeof st.courseNames.acc === 'string' ? st.courseNames.acc.slice(0, 80) : '', on: st.courseNames && typeof st.courseNames.on === 'string' ? st.courseNames.on.slice(0, 80) : '' } };   // the conference form's header   // the unit each course is working in: everything up to it is assigned, later units are gathered under Ahead   // on-level starts with two review units that aren't assigned; accelerated assigns Unit 1 (a subset of its skills: use the Focus check's skip offer)
  state.settings.saveLock = cleanSaveLock(st.saveLock);   // Full saves only (19 Dec 2026): the passphrase's salt, count and check envelope (no secret); the key is in the key database
  state.pendingCfg = state.pendingCfg || {};
  state.exam = cleanExam(state.exam);   // Tests: Tally's keys, the site's keys, the form's responses (exams.js)
  state.sit = cleanSit(state.sit);   // Tickets: every ticket, each student's time setting, the row actions, kept tests (tickets.js; Full save only)
  state.tests = cleanTests(state.tests);   // FAST results, by student ID and by name
  state.testInfo = cleanTestInfo(state.testInfo);   // every other column of the FAST report
  /* 10 Dec 2026: his answers about FAST rows that matched nobody (conference.js, "FAST results without a student"); names inside, so never on the Board */
  state.fastWho = cleanFastWho(state.fastWho); state.fastNot = cleanFastNot(state.fastNot); state.fastAsk = cleanFastAsk(state.fastAsk); state.fastSeeded = !!state.fastSeeded;
  state.testDates = cleanTestDates(state.testDates);
  state.dismissed = cleanDismissed(state.dismissed);   // reminders dismissed by hand (home.js)   // each course's unit test dates (quarters.js): the next one prints on the weekly report
  state.assigned = state.assigned && typeof state.assigned === 'object' ? state.assigned : {}; state.assigned.acc = state.assigned.acc || {}; state.assigned.on = state.assigned.on || {};
  state.custom = Array.isArray(state.custom) ? state.custom.filter(c => c && typeof c.id === 'string' && typeof c.label === 'string').map(c => { const values = {}; if (c.values && typeof c.values === 'object') for (const k of Object.keys(c.values)) if (SAFE_KEY(k) && Array.isArray(c.values[k])) values[k] = c.values[k].map(Number).filter(Number.isFinite); return { ...c, label: c.label.slice(0, 80), unit: typeof c.unit === 'string' ? c.unit.slice(0, 40) : '', prep: c.prep === 'acc' ? 'acc' : 'on', values }; }) : [];
  state.grading = state.grading && typeof state.grading === 'object' ? state.grading : {};
  state.pools = state.pools && typeof state.pools === 'object' ? state.pools : {};
  state.lastBackup = typeof state.lastBackup === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(state.lastBackup) ? state.lastBackup.slice(0, 30) : null;   // when the last Full save was made
  state.savedPrint = typeof state.savedPrint === 'string' ? state.savedPrint.slice(0, 20) : null;   // what was in it (workPrint)
  state.lastSaveName = typeof state.lastSaveName === 'string' ? state.lastSaveName.slice(0, 80) : null;   // the file it went to
  const li = state.lastImport; state.lastImport = li && typeof li === 'object' && typeof li.at === 'string' ? { at: li.at.slice(0, 30), lines: (Array.isArray(li.lines) ? li.lines : []).filter(l => l && typeof l === 'object').map(l => ({ label: String(l.label || '').slice(0, 80), text: String(l.text || '').slice(0, 300), pool: l.pool === 'acc' || l.pool === 'on' ? l.pool : null, wi: typeof l.wi === 'string' && /^(acc|on):\d+$/.test(l.wi) ? l.wi : null })).slice(0, 20), fails: (Array.isArray(li.fails) ? li.fails : []).map(x => String(x).slice(0, 300)).slice(0, 20), skipped: Number(li.skipped) || 0 } : null;
  roomOK(); state.seatWeights = state.seatWeights && typeof state.seatWeights === 'object' ? state.seatWeights : {};
  state.seatBasis = typeof state.seatBasis === 'string' ? state.seatBasis : 'blend'; state.seatPairs = typeof state.seatPairs === 'string' ? state.seatPairs : 'mix';
  if (!state.settings.skipFirstV2) { state.settings.skipFirst = { acc: 0, on: 1 }; state.settings.skipFirstV2 = true; }   // one-time: the earlier default hid on-level Unit 2 too
  // Skill skips are course-wide: state.skips[prep] is the one object every class of that course reads as sec.excluded.
  state.skips = state.skips && typeof state.skips === 'object' ? state.skips : {}; state.skips.acc = state.skips.acc || {}; state.skips.on = state.skips.on || {};
  state.settings.copyMode = ['points', 'names', 'ids'].includes(state.settings.copyMode) ? state.settings.copyMode : (state.settings.copyNames ? 'names' : 'points');
  for (const k of Object.keys(state.sections)) { if (!SAFE_KEY(k)) { delete state.sections[k]; continue; }
    const s = state.sections[k];
    if (!s || typeof s !== 'object' || !Array.isArray(s.students) || !Array.isArray(s.skills) || !Array.isArray(s.scores)) { loadLost.push({ label: s && typeof s.label === 'string' ? s.label : k, what: 'class' }); delete state.sections[k]; continue; }
    if (typeof s.label !== 'string') s.label = s.autoLabel || k;
    // A gradebook is only usable whole: assignments with values/status arrays of the students' length.
    if (s.grades) { const gb = s.grades; const n = Array.isArray(gb.students) ? gb.students.length : -1; if (n < 0 || !Array.isArray(gb.assignments) || !gb.assignments.every(a => a && typeof a.name === 'string' && Array.isArray(a.values) && a.values.length === n && (!a.status || (Array.isArray(a.status) && a.status.length === n)))) { loadLost.push({ label: s.label, what: 'gradebook' }); delete s.grades; } else { cleanBehind(gb); if (gb.students.every(x => typeof x === 'string')) uniqueNames(gb.students, Array.isArray(gb.ids) ? gb.ids : []); gb.assignments.forEach(a => { a.missing = a.status ? a.status.filter(t => t === 'missing').length : Number(a.missing) || 0; a.excused = Number(a.excused) || 0; if (a.max != null && isNaN(Number(a.max))) a.max = null; }); } }
    examMigrateClass(s);   // Tests: a class's records from before 16 Nov's review move to state.exam.recs (exams.js)
    s.stuNotes = cleanNotes(s.stuNotes); s.family = cleanFamily(s.family); s.practice = cleanPractice(s.practice); s.confForms = cleanConfForms(s.confForms); s.reportLog = cleanReportLog(s.reportLog);
    s.best = s.best && typeof s.best === 'object' ? s.best : null; s.receipts = s.receipts || {}; s.overrides = cleanOverrides(s.overrides); s._keys = null; s.studentSkips = s.studentSkips && typeof s.studentSkips === 'object' ? s.studentSkips : {};
    // one-time: a unit a class had manually hidden/shown becomes the course's assignment mark
    if (s.hiddenUnits && Object.keys(s.hiddenUnits).length) { for (const u in s.hiddenUnits) if (state.assigned[s.prep || 'on'][u] == null) state.assigned[s.prep || 'on'][u] = !s.hiddenUnits[u]; s.hiddenUnits = {}; }
    { const al = {}; if (s.aliases && typeof s.aliases === 'object') for (const k of Object.keys(s.aliases)) if (SAFE_KEY(k) && typeof s.aliases[k] === 'string') al[k] = s.aliases[k]; s.aliases = al; } s.hiddenUnits = s.hiddenUnits && typeof s.hiddenUnits === 'object' ? s.hiddenUnits : {};
    if (typeof s.roster !== 'string') s.roster = ''; s.threshold = s.threshold == null ? s.threshold : +s.threshold;
    s.seatInfo = s.seatInfo && typeof s.seatInfo === 'object' ? s.seatInfo : {}; for (const k in s.seatInfo) s.seatInfo[k] = cleanSeatInfo(s.seatInfo[k]); if (s.seating && (typeof s.seating !== 'object' || !s.seating.seats || typeof s.seating.seats !== 'object')) delete s.seating;
    s.gradeHistory = Array.isArray(s.gradeHistory) ? s.gradeHistory.filter(h => h && typeof h.date === 'string' && Array.isArray(h.grade) && Array.isArray(h.students) && Array.isArray(h.missing) && Array.isArray(h.assignments)) : [];
    // snapshots once carried per-student mastered/touched arrays that nothing reads; keep only the aggregate fields
    { const okDay = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(new Date(d + 'T12:00:00')); if (s.date != null && !okDay(s.date)) s.date = null; if (Array.isArray(s.history)) s.history = s.history.filter(h => h && okDay(h.date)); if (Array.isArray(s.gradeHistory)) s.gradeHistory = s.gradeHistory.filter(h => h && okDay(h.date)); }   // one bad date used to blank Tally for good (audit)
    s.history = (Array.isArray(s.history) ? s.history : []).filter(h => h && typeof h.date === 'string' && h.per).map(h => ({ date: h.date, at: h.at, thr: h.thr, students: h.students, per: h.per, pu: h.pu, ua: h.ua, ...(h.own ? { own: h.own } : {}), ...(h.best != null ? { best: h.best } : {}) })); if (s.team) { s.label = s.team; s.team = ''; } s.prep = s.prep === 'acc' || s.prep === 'on' ? s.prep : (s.accelerated ? 'acc' : 'on');
    { const course = state.skips[s.prep === 'acc' ? 'acc' : 'on']; if (s.excluded && s.excluded !== course) Object.keys(s.excluded).forEach(key => { if (s.excluded[key]) course[key] = true; }); s.excluded = course; }   // older saves kept skips per class
    if (s.threshold == null) s.threshold = s.prep === 'acc' ? (st.thrAcc || DEFAULT_THR.acc) : (st.thrOn || DEFAULT_THR.on);
    s.threshold = clampThr(s.threshold);
    // ignored used to be keyed by normalized name; now by "Name#occurrence"
    const ig = {}; for (const key in (s.ignored || {})) { if (key.includes('#')) ig[key] = true; else ixlList(s).forEach(x => { if (x.n === key) ig[x.key] = true; }); }
    s.ignored = ig;
  }
  quarters(); for (const k of Object.keys(state.sections)) state.sections[k].qArchive = cleanArchive(state.sections[k].qArchive);
  state.order = [...new Set((Array.isArray(state.order) ? state.order : []).filter(k => SAFE_KEY(k) && Object.prototype.hasOwnProperty.call(state.sections, k)))];
  for (const k of Object.keys(state.sections)) if (!state.order.includes(k)) state.order.push(k);
  foldPeriodTwins();
}
/* A second class for a period, made by a class IXL export before Tally knew to put it on the class already there
   (22 Oct 2026). It holds nothing of its own: no gradebook, roster, notes, seating, kept quarter: so it folds into
   the real class: its IXL data moves over if it is newer, then it goes. */
var foldedTwins = [];
function foldPeriodTwins() {
  const secs = () => state.order.map(k => state.sections[k]).filter(Boolean);
  const empty = x => /^\d{5,8}-/.test(x.key) && !x.grades && !String(x.roster || '').trim() && !Object.keys(x.stuNotes || {}).length && !Object.keys(x.family || {}).length && !x.seating && !Object.keys(x.confForms || {}).length && !Object.keys(x.qArchive || {}).length && !Object.keys(x.exams || {}).length;
  for (const x of secs()) {
    if (!x.period || !empty(x)) continue;
    const y = secs().find(o => o !== x && Number(o.period) === Number(x.period) && (o.prep === x.prep || !o.prep) && !empty(o)); if (!y) continue;
    if (x.date && (!y.date || x.date > y.date) && Array.isArray(x.students) && x.students.length) {
      Object.assign(y, { students: x.students, skills: x.skills, scores: x.scores, date: x.date, file: x.file, importedAt: x.importedAt, placeholder: false, allBlank: x.allBlank, awaitingPool: false, fromSection: !!y.pool, _keys: null });
      const have = new Set((y.history || []).map(h => h.date)); y.history = [...(y.history || []), ...(x.history || []).filter(h => !have.has(h.date))].sort((a, b) => a.date.localeCompare(b.date));
    }
    // what the duplicate held of its own comes along (audit): Focus copy receipts, per-student skips, kept best scores
    y.receipts = { ...(x.receipts || {}), ...(y.receipts || {}) }; Object.keys(x.receipts || {}).forEach(u => { if (y.receipts[u] && x.receipts[u].at > (y.receipts[u].at || '')) y.receipts[u] = x.receipts[u]; });
    y.studentSkips = { ...(x.studentSkips || {}), ...(y.studentSkips || {}) };
    if (x.best && !y.best) y.best = x.best;
    delete state.sections[x.key]; state.order = state.order.filter(k => k !== x.key); if (state.active === x.key) state.active = y.key; foldedTwins.push(y.label);
  }
}
function clampThr(v, fallback) { const n = parseInt(v, 10); return isNaN(n) ? (fallback != null ? fallback : DEFAULT_THR.on) : Math.max(1, Math.min(100, n)); }
// A pool class reads its skills from the course pool (the same array in memory); writing a copy per class was a quarter
// of everything stored. The saved class carries poolSkills instead, and load() points it back at the pool.
let saveCount = 0;
const noCache = s => { if (!s || typeof s !== 'object') return s; const o = {}; for (const k of Object.keys(s)) if (k[0] !== '_') o[k] = s[k]; return o; };   // _keys and the like are caches, rebuilt on the next paint: saving them made the same work look changed
function stateForSave() { const secs = {}; for (const k of Object.keys(state.sections)) { const s = noCache(state.sections[k]); const pool = s && s.pool && state.pools && state.pools[s.prep]; secs[k] = pool && s.skills === pool.skills ? { ...s, skills: [], poolSkills: true } /* [] not null: an earlier Tally.html drops a class whose skills aren't a list */ : s; } return { ...state, sections: secs }; }
function save() { if (wiping) return false; saveCount++; if (extPending && !(($('#modal') || {}).classList && !$('#modal').classList.contains('hidden')) && !settingsHolding()) settleExt();   /* round 2 (DAT-01): nor while Settings holds unsaved edits; leaving Settings or its own Save settles */   // another tab saved while something was being typed here: its changes and this tab's go out together (a dialog still open holds the old objects, so that case waits for it to close: extIdle)
  try { return storeState(); } catch (e) { return saveFailed(e); } }
// a save this browser refused (full, or storage blocked): said as it always was; a locked write that fails says the same (19 Dec 2026)
function saveFailed(e) { if (storageFragile && !/quota/i.test(String(e && e.name + e.message))) return false; /* the strip under the header already says so */ lastSaveFail = Date.now(); toast(e && /quota/i.test(String(e.name + e.message)) ? `Could not save: this browser's storage is full. Make a Full save now (Ctrl+S): it keeps everything. What fills the room is each class's IXL history, best scores and grade history; removing a class you no longer teach frees some. ${whatFills()} Your changes stay until you close the tab.` : 'Could not save to this browser (storage blocked). Your data stays until you close the tab.', true, 8000); return false; }

/* ---------- names ---------- */
// Two students with the same name in one gradebook: every screen finds a student by name, so both showed the first
// one's grade and missing work (review, 14 Nov 2026). Each gets a mark that tells them apart and stays the same from
// import to import: the last four digits of the Focus Student ID, or the row's order when the export has no IDs.
function uniqueNames(students, ids) {
  const n = {}; students.forEach(s => { n[s] = (n[s] || 0) + 1; }); const seen = {};
  students.forEach((s, i) => { if (n[s] < 2 || /\((ID …\w+|\d+)\)$/.test(s)) return; seen[s] = (seen[s] || 0) + 1; const id = ids && ids[i] ? String(ids[i]).replace(/\s+/g, '') : '';
    const same = id && students.some((t, j) => j !== i && t === s && ids[j] && String(ids[j]).replace(/\s+/g, '').slice(-4) === id.slice(-4));
    students[i] = `${s} (${id && !same ? 'ID …' + id.slice(-4) : seen[s]})`; });
  return students;
}
function norm(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
}
const SUFFIX = /^(jr|sr|ii|iii|iv|v)$/;
const PARTICLE = /^(de|la|del|las|los|van|von|der|den|di|da|dos|das|du|le|el|al|bin|ibn|san|santa|st|mc|mac|ter|ten|op|het)$/i;
function stripSuffix(tokens) { const t = tokens.slice(); while (t.length > 1 && SUFFIX.test(t[t.length - 1])) t.pop(); return t; }
function ixlDisplay(name) {
  const t = String(name).trim().split(/\s+/); if (t.length < 2) return name;
  if (name.includes(',')) return name;                                   // already "Last, First"
  const s = stripSuffix(t.map(x => x.toLowerCase().replace(/[.,]/g, ''))).length;
  let start = s - 1; while (start > 1 && PARTICLE.test(t[start - 1])) start--;
  return t.slice(start, s).join(' ') + ', ' + t.slice(0, start).join(' ') + (s < t.length ? ' ' + t.slice(s).join(' ') : '');
}
// IXL students with stable keys: "Name#k" where k is the occurrence among identical names
function ixlList(sec) {
  const seen = {};
  return sec.students.map((name, i) => {
    let n = norm(name);
    if (name.includes(',')) { const [l, f] = name.split(',', 2); n = norm(f + ' ' + l); }
    const k = seen[n] = (seen[n] || 0) + 1;
    const tokens = stripSuffix(n.split(' ').filter(Boolean));
    const pk = sec.pool && !sec.fromSection && Array.isArray(sec.poolKeys) && sec.poolKeys.length === sec.students.length ? sec.poolKeys[i] : null;   /* 15 Nov 2026 audit (IMP-01): a carved class keys its students by the course export's keys, so two students of one name keep their own rows */
    return { i, name, n, key: pk || name + '#' + (k - 1), first: tokens[0] || '', last: tokens[tokens.length - 1] || '', tokens, dup: false };
  }).map((x, _, arr) => { x.dup = arr.some(y => y !== x && y.n === x.n); return x; });
}
// Roster text -> [{display,last,first,alias}]. Alias syntax on a line:  Last, First = IXL Name
const HEADER_WORDS = /^(student|students|student name|name|names|last name|first name|last|first|#|no\.?|id|grade|period|section)$/i;
function parseRosterText(text) {
  const out = [];
  for (let raw of String(text || '').split(/\r\n?|\n/)) {   // a bare CR is a line break too (15 Nov 2026 audit)
    let line = raw.trim(); if (!line) continue;
    let alias = '';
    const eq = line.match(/^(.*?[A-Za-z].*?)\s*=\s*([A-Za-z][^\t]*)$/);
    if (eq && !/\t/.test(eq[2])) { alias = eq[2].trim(); line = eq[1].trim(); }
    const cells = line.split(/\t|\s{2,}|\|/).map(c => c.replace(/^"|"$/g, '').trim()).filter(Boolean);
    // prefer the cell that looks most like a name: "Last, First" first, then two+ alphabetic words
    let cell = cells.find(c => /^[^\d]*[A-Za-zÀ-ɏ][^\d]*,\s*[A-Za-zÀ-ɏ]/.test(c))
            || cells.find(c => /^[A-Za-zÀ-ɏ'’.-]+(\s+[A-Za-zÀ-ɏ'’.-]+)+$/.test(c))
            || cells.find(c => /[A-Za-zÀ-ɏ]{2,}/.test(c) && !/^\d+$/.test(c));
    if (!cell) continue;
    if (HEADER_WORDS.test(cell)) continue;
    let last = '', first = '';
    if (cell.includes(',')) { const [l, f] = cell.split(',', 2); last = l.trim(); first = (f || '').trim(); }
    else { const t = cell.split(/\s+/); if (t.length === 1) { last = t[0]; } else { first = t.slice(0, -1).join(' '); last = t[t.length - 1]; } }
    if (!last && !first) continue;
    const id = (cells.find(c => /^\d{4,}$/.test(c)) || '');
    out.push({ raw: cell, last, first, alias, id, display: first ? last + ', ' + first : last });
  }
  return out;
}
function rosterState(sec) { const n = parseRosterText(sec.roster).length; return { hasText: !!String(sec.roster || '').trim(), count: n }; }
function mask(display) { const m = String(display).match(/^([^,]+),\s*(.+)$/); if (m) return (m[2].trim()[0] || '') + '. ' + (m[1].trim()[0] || '') + '.'; return String(display).split(/\s+/).map(x => (x[0] || '') + '.').join(' '); }
const shown = d => state.settings.hideNames ? mask(d) : d;

/* ---------- Where this browser keeps nothing ----------
   Croix, 21 Oct 2026, on Tally inside a Google Site: "Tally won't even save itself between sessions … If I accidentally
   navigate away from the site I lose it all." A page embedded in Google Sites runs in a sandboxed frame on a
   googleusercontent.com address, and what it writes to the browser does not come back. Nothing inside the frame can
   change that, so Tally says so in a strip under the header, keeps Full save one tap away, and asks before the page is
   left with work that is in no Full save. Opened as its own page (GitHub Pages, or the file on the laptop) none of
   this shows. */
var storageFragile = (() => {   // var: save() can run before this line without a TDZ error
  let ok = false; try { const k = LS_KEY + '.probe'; localStorage.setItem(k, '1'); ok = localStorage.getItem(k) === '1'; localStorage.removeItem(k); } catch (e) {}
  let framed = false; try { framed = window.self !== window.top; } catch (e) { framed = true; }
  const anc = (() => { try { return [...(location.ancestorOrigins || [])].join(' '); } catch (e) { return ''; } })();
  return !ok || location.origin === 'null' || /(^|\.)googleusercontent\.com$/.test(location.hostname || '') || (framed && /sites\.google\.com/.test(document.referrer + ' ' + anc));
})();
// "today 2:32 PM", "yesterday 3:05 PM", "Oct 18, 2:32 PM"
function whenText(iso) { if (!iso) return '?'; const d = new Date(iso); if (isNaN(d)) return '?'; const t = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); const a = ageDays(localDay(iso)); return a === 0 ? 'today ' + t : a === 1 ? 'yesterday ' + t : fmtDate(localDay(iso)) + ', ' + t; }
let dirtySince = null, lastAutoSave = 0, wiping = false;
// How long work has been only on this page. Read on every paint and every half minute.
function unsavedFor() { if (!unsavedWork()) { dirtySince = null; return null; } if (dirtySince == null) dirtySince = Date.now(); return Date.now() - dirtySince; }
function renderKeep() {
  const k = $('#keep'); if (!k) return; const on = storageFragile && !state.board; k.classList.toggle('hidden', !on); document.body.classList.toggle('fragile', on); if (!on) return;
  const lb = state.lastBackup; const ms = unsavedFor(); const due = ms != null; const mins = due ? Math.floor(ms / 60000) : 0; const auto = state.settings.autosave;
  const level = !state.order.length ? 'empty' : !due ? 'ok' : mins >= 10 ? 'late' : 'due'; k.className = 'keep ' + level;
  const age = mins < 1 ? 'less than a minute' : plural(mins, 'minute');
  const msg = level === 'empty' ? 'Each visit starts from your newest Full save.'
    : level === 'ok' ? `Everything is in ${state.lastSaveName ? esc(state.lastSaveName) : 'your Full save'} (${esc(whenText(lb))}).`
    : `${lb ? `Changes from the last ${esc(age)} are only on this page.` : `Nothing here is saved yet (${esc(age)}).`}${auto ? ` Autosave every ${auto} min is on.` : ''}`;
  k.innerHTML = `<span><b>This page can't keep your work after you leave it.</b> ${msg}</span>${state.order.length ? `<small class="keepKey">Ctrl+S</small><button class="pill small ${due ? '' : 'pale'}" id="keepSave">Full save</button>` : `<button class="pill small" id="keepOpen">Open a save</button>`}`;
  const ks = $('#keepSave'); if (ks) ks.onclick = () => saveFull(); const ko = $('#keepOpen'); if (ko) ko.onclick = () => $('#file').click();
}
/* Tally open in two tabs (or windows) of one browser: each save in one is taken up by the other at once, so a tab
   left open can never write its older copy over newer work (audit, 22 Oct 2026: a stale tab's next save erased a
   note added in the other). An open dialog in this tab is closed first. */
/* 14 Nov 2026 (review): that closed a dialog the teacher was typing in and the text was gone. Now, while something is
   being typed here, the other tab's save waits: this tab takes it in when the dialog closes or at this tab's next
   save, by a three-way merge (what changed here since the other tab saved, what the other tab changed, the state
   both started from). Where both changed the very same thing, what was typed here stays. */
let extPending = null;   // { base: this tab's saved form when the other tab's save arrived, theirs: the other tab's newest save }
function merge3(base, mine, theirs) {
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v); const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
  if (same(mine, base)) return theirs; if (same(theirs, base) || same(mine, theirs)) return mine;
  if (isObj(mine) && isObj(theirs)) { const b0 = isObj(base) ? base : {}; const out = {}; for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) { const v = merge3(b0[k], mine[k], theirs[k]); if (v !== undefined) out[k] = v; } return out; }
  return mine;
}
const typingNow = () => { const dirty = el => !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|file|range|color|submit)$/i.test(el.type || ''))) && el.value !== el.defaultValue;
  const m = $('#modal'); return (m && !m.classList.contains('hidden') && [...m.querySelectorAll('textarea, input')].some(dirty)) || dirty(document.activeElement)
    || settingsHolding(); };   /* 15 Nov 2026 audit (DAT-01): an edit left unsaved on the Settings page counts too, focused or not */
// the Settings page is open with edits not yet saved: its handlers hold the class objects, so another tab's save must not swap them out (it waits, as for an open dialog)
function settingsHolding() { if (view.mode !== 'settings' || !settingsUnsaved) return false; try { return !!settingsUnsaved(); } catch (e) { return false; } }
// Take the waiting save in. Returns true when this tab's state was replaced by the merge.
function settleExt() {
  if (!extPending) return false; const { base, theirs } = extPending; extPending = null;
  try { const merged = merge3(JSON.parse(base), JSON.parse(JSON.stringify(stateForSave())), JSON.parse(theirs)); const s2 = hydrate(merged); if (!s2) return false; adopt(s2); printCache = { n: -1, v: '' }; return true; } catch (err) { console.error(err); return false; }
}
function takeExt(raw) { const s2 = hydrate(JSON.parse(raw)); if (!s2) return; const m = $('#modal'); if (m && !m.classList.contains('hidden')) { m.classList.add('hidden'); m.classList.remove('private'); m.innerHTML = ''; }
  adopt(s2); printCache = { n: -1, v: '' }; saveCount++; render(); toast('Updated with the changes made in another Tally tab.', false, 3500); }
window.addEventListener('storage', e => {
  if (vaultStorage(e)) return;   // the passphrase (19 Dec 2026): its keys, and tally.v1 while Tally is locked
  if (e.key === LS_KEY && e.newValue == null && !wiping && !bootError) { wiping = true; extPending = null; location.reload(); return; }   /* 15 Nov 2026 audit (DAT-09): "Clear all Tally data" in another tab: this tab stops saving and starts over empty, so it can't write the cleared data back */
  if (e.key !== LS_KEY || e.newValue == null || wiping || bootError) return;
  try {
    if (extPending || typingNow()) { if (!extPending) extPending = { base: JSON.stringify(stateForSave()) }; extPending.theirs = e.newValue;
      toast('Another Tally tab just saved. Finish what you are typing: it is kept, and this tab takes the other tab\'s changes in when you are done.', false, 7000); return; }
    takeExt(e.newValue);
  } catch (err) { console.error(err); }
});
// the dialog closed, or the field was left, with nothing saved here: the waiting save comes in now
const extIdle = () => { if (!extPending || typingNow()) return; const m = $('#modal'); if (m && !m.classList.contains('hidden')) return; if (settleExt()) { try { storeState(); } catch (e) {} saveCount++; render(); toast('Updated with the changes made in another Tally tab.', false, 3500); } };
document.addEventListener('DOMContentLoaded', () => { const m = $('#modal'); if (m) new MutationObserver(() => setTimeout(extIdle, 0)).observe(m, { attributes: true, attributeFilter: ['class'] }); });
document.addEventListener('focusout', () => setTimeout(extIdle, 50));
/* ---------- The passphrase (19 Dec 2026) ----------
   Croix, 19 Dec 2026: "How secure is the whole setup? And what would need to be done to fortify it?" The review found that in
   Chrome and Edge every HTML file opened from the disk shares one localStorage, so any page he opens can read tally.v1: every
   name, grade, time setting and the private key Tests opens records with; a Full save is the same, in plain JSON. Offered "A
   passphrase that truly encrypts Tally's storage and Full saves. You'd type it each time, and a forgotten one can't be
   recovered", he said "Yes". vault.js is the lock (PBKDF2-SHA-256, 600,000 rounds → AES-256-GCM, deflate first). Here:
   · with no passphrase nothing changes: tally.v1 is plain JSON, every save is written at once, nothing below waits;
   · with one, the state is only in tally.v1.vault, locked. tally.v1 holds VAULT_NOTE, words an older Tally.html can't read as
     JSON: it says it couldn't read the data (and downloads the note) instead of opening an empty Tally without a word, and it
     can't touch the locked copy, which is under a key it has never heard of. What it saves in tally.v1 meanwhile is set aside,
     locked, as a file, and never taken in (vaultQuarantine: nothing unlocked in storage is trusted);
   · the key is made from the passphrase at the lock card and kept in this tab's memory only (not extractable);
   · save() takes its snapshot at once, then locks and writes it, one write at a time, the newest snapshot last (vaultPump);
     leaving the page while a write is on its way asks first;
   · a tab without the key never writes: one that sees the passphrase set or changed in another tab covers itself and asks
     for it (vaultFollow), then takes the other tab's state in by the 14 Nov merge;
   · a tab WITH the key trusts storage only where its key vouches for it (F1 below, vaultDecide).
   NOTES.md "The passphrase" has the whole of it, with every place Tally writes in the browser. */
const VAULT_KEY = LS_KEY + '.vault';
const VAULT_NOTE = 'Tally is locked with a passphrase in this browser. This Tally.html is older than the lock and cannot open it; nothing was lost. Download the newest Tally (mrshaffer.org, Teacher, Tally), open it and type your passphrase.';
const VX = () => window.TallyVault;
let vaultOn = false;   // this tab keeps Tally locked
let vaultK = null;   // { key, salt, iter }: made from the passphrase, in this tab's memory only
let vaultReady = false;   // this tab's state is the locked copy's (or this tab locked it): only then does it write
let vaultBase = null;   // the state last written or taken in here, as text: the base of a merge with another tab's save
let vaultDirty = false;   // a change made while this tab could not write (covered, or before a broken boot was mended)
const vaultQ = { next: null, busy: false, note: null, first: false, waits: [] };   // next: the newest snapshot not yet locked; note: tally.v1 becomes VAULT_NOTE once a write lands; first: the locked copy is this tab's to make
let vaultSeq = 0;
let vaultFollowing = false;   // the lock card is up because another tab set or changed the passphrase
let vaultCardAbort = null;
const vaultText = () => { try { return localStorage.getItem(VAULT_KEY); } catch (e) { return null; } };
const modalShown = () => { const m = $('#modal'); return !!(m && !m.classList.contains('hidden')); };
// The one way the state goes into this browser's storage: plain as before, or locked. Plain throws as setItem does.
function storeState() {
  if (vaultOn) return vaultWrite();
  if (vaultText() != null) { vaultFollow('set'); return false; }   // another tab locked Tally a moment ago: never plain over it
  localStorage.setItem(LS_KEY, JSON.stringify(stateForSave())); return true;
}
function vaultWrite() {
  if (!vaultK || !vaultReady) { vaultDirty = true; return false; }
  vaultQ.next = JSON.stringify(stateForSave()); vaultDirty = false; if (!vaultQ.busy) vaultPump(); return true;
}
async function vaultPump() {
  vaultQ.busy = true;
  try {
    while (vaultQ.next != null) {
      const text = vaultQ.next; vaultQ.next = null; const k = vaultK; if (!k || !vaultOn) break;
      let env; try { env = JSON.stringify(await VX().lock(k, 'store', text)); } catch (e) { console.error('Tally: could not lock', e); saveFailed(e); continue; }
      if (vaultK !== k || !vaultOn) continue;   // the passphrase changed or went while this was locking: a newer snapshot follows, or none
      const cur = vaultText();
      if (!vaultQ.first && (cur == null || !VX().fits(k, cur))) { if (vaultQ.next == null) vaultQ.next = text; vaultDirty = true; vaultCheck(); break; }   // gone, or not under this key: vaultDecide says whether another Tally tab did it (its say-note) or not; storage alone never makes this tab let go (first: this tab is making the copy, or putting it back)
      try { localStorage.setItem(VAULT_KEY, env); vaultBase = text; vaultQ.first = false; } catch (e) { vaultDirty = true; saveFailed(e); continue; }
      try { const was = localStorage.getItem(LS_KEY); if (was == null || (vaultQ.note && (vaultQ.note.was === true || vaultQ.note.was === was))) localStorage.setItem(LS_KEY, VAULT_NOTE); } catch (e) {}
      vaultQ.note = null;
    }
  } finally { vaultQ.busy = false; const w = vaultQ.waits.splice(0); w.forEach(f => f()); }
}
// resolves when every snapshot taken so far is written (or could not be)
const vaultFlush = () => vaultQ.busy || vaultQ.next != null ? new Promise(r => { vaultQ.waits.push(r); if (!vaultQ.busy) vaultPump(); }) : Promise.resolve();
// Another tab's state has come in (plain text): taken in now, or when the typing here is done (the 14 Nov 2026 merge).
// Nothing is written back unless this tab had changes of its own, so two tabs never echo each other's saves.
function vaultTakeIn(base, theirs, msg) {
  extPending = extPending ? { base: extPending.base, theirs } : { base, theirs };
  if (typingNow() || modalShown()) { toast('Another Tally tab just saved. Finish what you are typing: it is kept, and this tab takes the other tab\'s changes in when you are done.', false, 7000); return; }
  const mine = JSON.stringify(stateForSave()) !== extPending.base || vaultDirty;
  if (!settleExt()) return; saveCount++;
  if (mine) { try { storeState(); } catch (e) { saveFailed(e); } } else if (vaultOn) vaultBase = JSON.stringify(stateForSave());
  render(); if (msg) toast(msg, false, 4000);
}
// tally.v1.vault changed in another tab
function vaultArrive() {
  const t = vaultText(); if (t == null) { if (vaultHolding()) vaultCheck(); else vaultSync(); return; }
  if (!vaultOn) { vaultFollow('set'); return; }
  if (vaultFollowing) return;   // the card is up: it reads the newest copy when the passphrase is typed
  if (!vaultK || !VX().fits(vaultK, t)) { if (vaultHolding()) vaultCheck(); else vaultFollow('changed'); return; }
  const seq = ++vaultSeq, base = vaultBase != null ? vaultBase : JSON.stringify(stateForSave());
  VX().unlock(vaultK, t, 'store').then(theirs => { if (seq !== vaultSeq || !vaultOn || vaultFollowing) return; vaultReady = true; /* another tab's good copy mends a boot that couldn't read the old one */ vaultTakeIn(base, theirs, 'Updated with the changes made in another Tally tab.'); }, () => { if (vaultHolding()) vaultCheck(); else vaultFollow('changed'); });   // under this key and won't open: changed by something that isn't Tally
}
// the locked copy is gone: erased in another tab (start over), or the passphrase was removed there (this tab follows, unlocked)
function vaultSync() {
  if (vaultText() != null || wiping) return;
  let plain = null; try { plain = localStorage.getItem(LS_KEY); } catch (e) {}
  if (plain == null || !state) { if (!bootError) { wiping = true; extPending = null; location.reload(); } return; }
  if (plain === VAULT_NOTE || !vaultOn) return;   // half-way through another tab's change: its next write brings the rest
  wiping = true; extPending = null; location.reload();   // G1: a locked tab that can't check a say-note (covered, or its copy unread) never goes plain: it starts over and gives up what is in memory; only vaultDecide, on a 'remove' note, reaches vaultDrop
}
// the passphrase was removed in another tab: this tab follows, unlocked, and takes the plain copy in. For a tab that holds the
// key only when that tab's say-note says so (vaultDecide)
function vaultDrop(plain, mode) {   // mode 'saves': the other tab kept the key for Full saves only (the passphrase stays on, in that mode)
  const base = vaultBase != null ? vaultBase : JSON.stringify(stateForSave());
  if (vaultCardAbort) vaultCardAbort();
  vaultOn = false; vaultK = null; vaultReady = false; vaultFollowing = false; vaultQ.next = null; vaultBase = null;
  vaultTakeIn(base, plain, null); toast(mode === 'saves' ? 'In another Tally tab the passphrase was set to lock Full saves only: Tally opens without it in this browser now.' : 'The passphrase was removed in another Tally tab: Tally is unlocked in this browser again.', false, 7000);
  savesLoad().then(() => savesReconcile());
}
// Another tab set or changed the passphrase: this tab can't write any more. It covers itself and asks; the typing in an open
// dialog stays where it is under the card, and the other tab's state comes in by the merge once the passphrase is typed.
function vaultFollow(why) {
  if (vaultFollowing || wiping || !state) return;
  const base = vaultOn && vaultBase != null ? vaultBase : JSON.stringify(stateForSave());   // a plain tab writes as it goes: its state is what it last stored
  vaultOn = true; vaultK = null; vaultReady = false; vaultFollowing = true; vaultQ.next = null;
  if (veiled()) unveil();
  vaultCard(why === 'set' ? 'follow-set' : 'follow-changed', vaultText).then(r => {
    if (!r) return; vaultFollowing = false; vaultK = r.k; vaultReady = true;
    vaultTakeIn(base, r.text, 'Unlocked. This tab has the other tab\'s changes.'); vaultCheck();   // anything left unlocked in tally.v1 meanwhile is set aside
  });
}
/* F1 (review of 19 Dec 2026): the passphrase is against another HTML file opened from the disk, and that file shares Tally's
   storage: it can read it, and it can also write and delete keys while a Tally tab is open. So a tab that holds the key trusts
   only what opens with that key. Its state in memory is the truth; it never drops its key, turns plain, discards its state or
   reloads because storage changed, unless another Tally tab holding the same key said beforehand, in a note locked with that
   key (tally.v1.vault.say: {op: 'change' | 'remove' | 'erase', at, salt}), that it was changing, removing or erasing the
   passphrase. Anything else is tampering: the tab puts its own locked copy back from memory and the note back in tally.v1,
   and says so once. Tabs without the key (a plain tab, a tab at the lock card) behave as before. */
const SAY_KEY = VAULT_KEY + '.say';
const vaultHolding = () => vaultOn && !!vaultK && vaultReady && !vaultFollowing && !wiping && !!state;
// the note another tab leaves before it changes, removes or erases the passphrase, locked with the key in use
async function vaultSay(op, salt, extra) { const env = await VX().lock(vaultK, 'say', JSON.stringify({ op, at: Date.now(), ...(salt ? { salt } : {}), ...(extra || {}) })); localStorage.setItem(SAY_KEY, JSON.stringify(env)); }
// → the note, when it opens with this tab's key and is recent (ten minutes), else null
async function vaultSaid() { let t = null; try { t = localStorage.getItem(SAY_KEY); } catch (e) {} if (!t || !vaultK) return null;
  try { const n = JSON.parse(await VX().unlock(vaultK, t, 'say')); return n && ['change', 'remove', 'erase'].includes(n.op) && typeof n.at === 'number' && Math.abs(Date.now() - n.at) < 600000 ? n : null; } catch (e) { return null; } }
let vaultChecking = null, vaultTamperSaid = 0;
function vaultCheck() { if (!vaultHolding()) { if (!vaultFollowing) vaultSync(); return; } if (vaultChecking) { vaultChecking.again = true; return; }
  vaultChecking = { again: false }; (async () => { try { do { vaultChecking.again = false; await vaultDecide(); } while (vaultChecking.again && vaultHolding()); } catch (e) { console.error(e); } finally { vaultChecking = null; } })(); }
async function vaultDecide() {
  if (!vaultHolding()) return; const say = await vaultSaid(); if (!vaultHolding()) return;
  if (say && say.op === 'erase') { wiping = true; extPending = null; location.reload(); return; }   // Clear all Tally data in another tab
  const cur = vaultText(); let plain = null; try { plain = localStorage.getItem(LS_KEY); } catch (e) {}
  let saltOf = null; try { saltOf = cur == null ? null : VX().read(cur).kdf.salt; } catch (e) {}
  if (cur != null && saltOf === vaultK.salt) {
    let fine = false; try { await VX().unlock(vaultK, cur, 'store'); fine = true; } catch (e) {} if (!vaultHolding()) return;
    if (!fine) { vaultTamper(); return; }   // under this key and doesn't open: changed by something that isn't Tally
    if (say && say.op === 'remove') return;   // another tab is removing it: its plain copy follows
    if (plain !== VAULT_NOTE) { const found = plain != null ? vaultQuarantine(plain, 0, true) : ''; try { localStorage.setItem(LS_KEY, VAULT_NOTE); } catch (e) {}   // F2: never taken in
      if (found) toast(`${Date.now() - vaultTamperSaid < 30000 ? 'Something other than Tally changed Tally\'s locked data in this browser. This tab put its copy back. ' : ''}${found}`, true, 20000); }   // one message, with the tampering said a moment ago
    if (vaultQ.next != null && !vaultQ.busy) vaultPump(); return;
  }
  if (cur != null && say && say.op === 'change' && say.salt === saltOf) { vaultFollow('changed'); return; }   // changed in another Tally tab
  if (cur == null && say && say.op === 'remove') { if (plain == null || plain === VAULT_NOTE) return; let st = null; try { st = JSON.parse(plain); } catch (e) {}   // the plain copy is on its way
    if (st && st.sections && typeof st.sections === 'object') { vaultDrop(plain, say.mode); return; } }
  vaultTamper();
}
// the locked copy gone, replaced or damaged by something that isn't Tally: this tab's copy goes back, from memory
function vaultTamper() {
  if (!vaultHolding()) return; let plain = null; try { plain = localStorage.getItem(LS_KEY); } catch (e) {}
  const found = plain != null && plain !== VAULT_NOTE ? vaultQuarantine(plain, 0, true) : '';
  vaultQ.first = true; vaultQ.note = { was: true }; vaultWrite();
  const said = Date.now() - vaultTamperSaid > 30000 || !!found; if (Date.now() - vaultTamperSaid > 30000) vaultTamperSaid = Date.now();   // said once; said again only with what it set aside (the message replaces the last)
  if (said || found) toast(`${said ? 'Something other than Tally changed Tally\'s locked data in this browser. This tab put its copy back.' : ''}${said && found ? ' ' : ''}${found}`, true, found ? 20000 : 12000);
}
/* F2: what is found unlocked in tally.v1 while this tab holds the key (an older Tally.html's save, or something planted by
   another file) is set aside, never taken in: no class, key pair, site key, record or setting comes in from storage that
   nothing vouches for. A Tally state with a class or a key pair is downloaded once a page load, locked, as tally-found-….json
   (an older build's work is not lost: opening that file gives it back, as a Full save does), and said in one message. The
   caller puts the note back. Until 19 Dec 2026 (afternoon) this merged classes and keys in; the review showed that let any
   local file plant classes, site keys and forged records. */
let vaultQuarantined = false;
function vaultQuarantine(text, delay, quiet) {   // quiet: the message is returned, for the caller's own
  let st = null; try { st = JSON.parse(text); } catch (e) {}
  const n = st && st.sections && typeof st.sections === 'object' ? Object.keys(safeObj(st.sections)).length : 0, keys = st && st.exam && Array.isArray(st.exam.pairs) ? st.exam.pairs.length : 0;
  if ((!n && !keys) || vaultQuarantined || !vaultK) return ''; vaultQuarantined = true;
  const name = 'tally-found-' + stamp(new Date().toISOString()) + '.json';
  vaultDownload({ tally: 4, full: { saved: new Date().toISOString(), classes: n, how: 'found' }, state: st }, name);
  const msg = `Unlocked Tally data was found in this browser (${n ? plural(n, 'class') : plural(keys, 'Tests key')}), saved by an older Tally.html or by another file. It was not added. It is kept, locked, as ${esc(name)}. If an older Tally had newer exports, import them here again.`;
  if (quiet) return msg; setTimeout(() => toast(msg, true, 20000), delay || 0); return msg;
}
// a file locked with this tab's passphrase (a Full save, the found copy, a copy before a repair), downloaded
function vaultDownload(cfg, name) {
  if (!vaultK) return Promise.resolve(false); const k = vaultK;
  return VX().lock(k, 'full', JSON.stringify(cfg)).then(env => { downloadJson({ tally: 4, full: { saved: cfg.full && cfg.full.saved || new Date().toISOString(), classes: cfg.full ? cfg.full.classes : 0, how: cfg.full ? cfg.full.how : 'manual', locked: true, mode: 'all' }, locked: env }, name); return true; }, e => { console.error(e); toast('Could not lock the save: ' + esc(e && e.message || e), true, 8000); return false; });
}
/* A locked Full save, opened: the passphrase in use here opens one made with it without a question; any other is asked for.
   The file carries its salt and count, so any Tally opens it with the passphrase. → { cfg: the plain Full save, k } or null */
async function vaultOpenFile(cfg, file) {
  let env; try { env = VX().read(cfg.locked); } catch (e) { throw new Error('not tally'); }
  let r = null;
  if (vaultK && VX().fits(vaultK, env)) { try { r = { k: vaultK, text: await VX().unlock(vaultK, env, 'full') }; } catch (e) { r = null; } }
  if (!r && !vaultOn) { await savesLoad(); const k = savesKeyFor(env); if (k) { try { r = { k, text: await VX().unlock(k, env, 'full') }; } catch (e) { r = null; } } }   // a key kept on this browser (Full saves only)
  if (!r) r = await vaultCard('file', () => env, file && file.name);
  if (!r) return null;
  const c = JSON.parse(r.text); if (!c || !c.tally || !(c.full || c.board) || !c.state) throw new Error('not tally');
  return { cfg: c, k: r.k, mode: cfg.full && cfg.full.mode === 'saves' ? 'saves' : 'all' };   // a save with no mode is from the strict mode (the first build)
}
// A Tally with no passphrase opened a locked Full save: what it loads is locked with the same passphrase, or it would land here in plain text
function vaultAdoptKey(k) { try { localStorage.removeItem(SAY_KEY); } catch (e) {} /* G3: a note left under this key (after Clear all or Remove) must not open with it again */ vaultOn = true; vaultK = k; vaultReady = true; vaultQ.note = { was: true }; vaultQ.first = vaultText() == null; vaultLockBroken(k); }
// a copy kept aside unlocked (tally.v1.broken, from a boot that couldn't read everything) is locked too when the passphrase is set
async function vaultLockBroken(k) { let b = null; try { b = localStorage.getItem(LS_KEY + '.broken'); } catch (e) {} if (b == null) return;
  if (b !== VAULT_NOTE) { try { localStorage.setItem(VAULT_KEY + '.broken', JSON.stringify(await VX().lock(k, 'broken', b))); } catch (e) { return; } }
  try { localStorage.removeItem(LS_KEY + '.broken'); } catch (e) {} }
async function vaultSet(pass, mode, k0) {   // mode: 'saves' (Full saves only, the default since 19 Dec 2026, afternoon) or 'all' (Full saves and this browser); k0: a key already proven (Full saves only → both)
  if (vaultOn) throw Object.assign(new Error('on'), { why: 'on' });
  if (mode !== 'all') return savesSet(pass);
  const k = k0 || await VX().makeKey(pass); const text = JSON.stringify(stateForSave()); const env = JSON.stringify(await VX().lock(k, 'store', text));
  if (vaultOn || vaultText() != null) throw Object.assign(new Error('another tab'), { why: 'tab' });
  let was = null; try { was = localStorage.getItem(LS_KEY); } catch (e) {}
  try { localStorage.setItem(VAULT_KEY, env); }
  catch (e) { try { localStorage.setItem(LS_KEY, VAULT_NOTE); localStorage.setItem(VAULT_KEY, env); } catch (e2) { try { localStorage.removeItem(VAULT_KEY); if (was != null) localStorage.setItem(LS_KEY, was); } catch (e3) {} throw e2; } }   // full: the plain copy makes room for the locked one, or comes back
  try { localStorage.setItem(LS_KEY, VAULT_NOTE); } catch (e) {}
  try { localStorage.removeItem(SAY_KEY); } catch (e) {}   // a note left by an earlier passphrase
  vaultOn = true; vaultK = k; vaultReady = true; vaultBase = text; await vaultLockBroken(k); state.settings.saveLock = null; save();   // save: anything changed while the key was being made
  await kdbDrop(); savesMem = null; savesMeta = null; savesRing = []; savesK = null;   // the strict mode keeps no key on the browser
}
// the passphrase typed now opens the locked copy in storage (Change and Remove ask for it) → its key
async function vaultProve(pass) { const t = vaultText(); if (!vaultOn || !vaultK || t == null) throw Object.assign(new Error('off'), { why: 'off' }); return (await VX().openWith(pass, t, 'store')).k; }
async function vaultChange(cur, next) {
  const old = await vaultProve(cur); const k = await VX().makeKey(next);
  let bk = null; try { bk = localStorage.getItem(VAULT_KEY + '.broken'); } catch (e) {} let bk2 = null;
  if (bk) { try { const e0 = VX().read(bk); bk2 = JSON.stringify(await VX().lock(k, e0.ctx, await VX().unlock(old, e0))); } catch (e) {} }
  await vaultFlush(); const text = JSON.stringify(stateForSave()); const env = JSON.stringify(await VX().lock(k, 'store', text));
  await vaultSay('change', k.salt);   // F1: the other tabs follow a change only when this note, under the key they hold, names its salt
  const unsay = e => { try { localStorage.removeItem(SAY_KEY); } catch (x) {} throw e; };   // G2: a note never outlives a change that did not happen
  const t = vaultText(); if (t == null || !VX().fits(vaultK, t)) unsay(Object.assign(new Error('another tab'), { why: 'tab' }));
  try { localStorage.setItem(VAULT_KEY, env); } catch (e) { unsay(e); } vaultK = k; vaultBase = text; if (bk2) { try { localStorage.setItem(VAULT_KEY + '.broken', bk2); } catch (e) {} } save();
}
async function vaultRemove(cur, toSaves) {   // toSaves: strict → Full saves only (the key is kept for Full saves; 19 Dec 2026)
  const old = await vaultProve(cur); await vaultFlush();
  if (toSaves) { await savesSet(null, old); await vaultFlush(); }   // the key into the key database and the mark into the state, before the plain copy is taken
  let bkPlain = null; try { const bk = localStorage.getItem(VAULT_KEY + '.broken'); if (bk) bkPlain = await VX().unlock(old, VX().read(bk)); } catch (e) {}
  const env = vaultText(); const text = JSON.stringify(stateForSave()); await vaultSay('remove', null, toSaves ? { mode: 'saves' } : null);   // F1: the note the other tabs need before they let go
  localStorage.removeItem(VAULT_KEY);   // first, so another tab that sees the plain copy knows the passphrase went (and doesn't take it for an older Tally's)
  try { localStorage.setItem(LS_KEY, text); } catch (e) { try { localStorage.removeItem(SAY_KEY); localStorage.setItem(VAULT_KEY, env); } catch (e2) {} if (toSaves) { await kdbDrop(); savesMem = null; savesMeta = null; savesRing = []; savesK = null; state.settings.saveLock = null; } throw e; }   // no room: the locked copy goes back, and the note with it (G2)
  try { localStorage.removeItem(VAULT_KEY + '.broken'); if (bkPlain != null) localStorage.setItem(LS_KEY + '.broken', bkPlain); } catch (e) {}
  vaultOn = false; vaultK = null; vaultReady = false; vaultBase = null; vaultQ.next = null; if (!toSaves) await savesOff();
}
// everything Tally keeps in this browser, the locked copy included (Erase on the lock card; Settings' Clear all Tally data)
async function vaultEraseAll() {
  wiping = true; vaultOn = false; vaultK = null; vaultQ.next = null;
  try { [LS_KEY, LS_KEY + '.broken', VAULT_KEY, VAULT_KEY + '.broken', SAY_KEY, 'tally.exam.local'].forEach(k => localStorage.removeItem(k)); } catch (e) {}
  try { await xdbClear(); } catch (e) {} await kdbDrop(); pinClear(); try { sessionStorage.removeItem(GB_KEY); } catch (e) {}
}
/* The lock card: at boot before anything is read ('boot'), when another tab set or changed the passphrase ('follow-set',
   'follow-changed'), and for a locked Full save ('file'). Resolves { k, text } once the passphrase opens env() (read afresh at
   each try: another tab may have changed it), or null (Cancel; or the card was taken down). A wrong passphrase is refused with
   no hint and costs the time the key takes to make, nothing else: no count, no wait, nothing written. */
function vaultCard(mode, env, name) {
  return new Promise(res => {
    const v = $('#vaultLock'); if (!v) { res(null); return; } const prev = document.activeElement; const file = mode === 'file' || mode === 'saves';   // saves: the key lost, the passphrase makes it again (Full saves only)
    const line = mode === 'follow-set' ? 'The passphrase was set in another Tally tab.' : mode === 'follow-changed' ? 'The passphrase was changed in another Tally tab.' : mode === 'saves' ? 'This browser has lost the key. Type the passphrase to lock this save.' : '';
    v.innerHTML = `<form class="veilCard vaultCard" id="vaultForm" role="dialog" aria-modal="true" aria-labelledby="vaultT" autocomplete="off"><b id="vaultT">${mode === 'saves' ? 'Full saves are locked' : file ? `${esc(name || 'This save')} is locked` : 'Tally is locked'}</b>${line ? `<span>${line}</span>` : ''}
      <input id="vaultPass" class="passIn" type="password" autocomplete="off" spellcheck="false" aria-label="Passphrase" placeholder="Passphrase"><button class="pill" type="submit" id="vaultGo">${mode === 'saves' ? 'Lock the save' : file ? 'Open the save' : 'Open Tally'}</button><small id="vaultMsg" aria-live="polite"></small>
      ${file ? '<button class="pill pale small" type="button" id="vaultCancel">Cancel</button>' : mode === 'boot' ? `<button class="linkbtn" type="button" id="vaultErase">Erase Tally in this browser</button><div id="vaultEraseAsk" class="vaultAsk hidden"><p>Erase everything Tally keeps in this browser: the locked classes, grades, notes, time settings, Tests' key and the tests it has opened? Without the passphrase nobody can open them again. A Full save you kept still opens with its passphrase.</p><div><button class="pill danger small" type="button" id="vaultEraseYes">Erase everything</button> <button class="pill pale small" type="button" id="vaultEraseNo">Keep it</button></div></div>` : ''}</form>`;
    const wasCovered = document.body.classList.contains('vaulted'); v.classList.remove('hidden'); document.body.classList.add('vaulted'); [...document.body.children].forEach(el => { if (el !== v && el.tagName !== 'SCRIPT') el.inert = true; });
    const inp = $('#vaultPass'), say = t => { const m = $('#vaultMsg'); if (m) m.textContent = t; };
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (file) close(null); } else if ((e.ctrlKey || e.metaKey) && /^[sokpf]$/i.test(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); } };
    window.addEventListener('keydown', key, true);
    const close = r => { window.removeEventListener('keydown', key, true); vaultCardAbort = null; v.classList.add('hidden'); v.innerHTML = '';
      if (!wasCovered) { document.body.classList.remove('vaulted'); [...document.body.children].forEach(el => { if (el !== v) el.inert = veiled() && el.id !== 'veil'; }); }
      try { if (prev && prev.focus && document.contains(prev)) prev.focus(); } catch (e) {} res(r); };
    vaultCardAbort = () => close(null);
    $('#vaultForm').onsubmit = async e => { e.preventDefault(); const p = inp.value; if (!p) { inp.focus(); return; } const go = $('#vaultGo'); go.disabled = inp.disabled = true; say('Opening…');
      try { const t = env(); if (t == null) { if (mode === 'boot') location.reload(); else close(null); return; } close(await VX().openWith(p, t, mode === 'saves' ? 'check' : file ? 'full' : 'store')); }
      catch (x) { go.disabled = inp.disabled = false; inp.value = ''; inp.focus(); say(x && x.why === 'key' ? 'That is not the passphrase.' : x && x.why === 'platform' ? 'This browser cannot open a locked Tally.' : file ? 'This file cannot be read.' : 'The locked copy cannot be read.'); } };
    const c = $('#vaultCancel'); if (c) c.onclick = () => close(null);
    const er = $('#vaultErase'); if (er) er.onclick = () => { er.classList.add('hidden'); $('#vaultEraseAsk').classList.remove('hidden'); $('#vaultEraseNo').focus(); };
    const no = $('#vaultEraseNo'); if (no) no.onclick = () => { $('#vaultEraseAsk').classList.add('hidden'); er.classList.remove('hidden'); inp.focus(); };
    const yes = $('#vaultEraseYes'); if (yes) yes.onclick = async () => { yes.disabled = true; await vaultEraseAll(); location.reload(); };
    try { inp.focus(); } catch (e) {}
  });
}
// a locked Tally that could not read all of its data: the data as it was goes out locked, as a Full save (never in plain text)
function vaultKeepRaw(name) { const st = JSON.parse(bootRaw); vaultDownload({ tally: 4, full: { saved: new Date().toISOString(), classes: Array.isArray(st.order) ? st.order.length : 0, how: 'repair' }, state: st }, name); }
// the passphrase's own keys, and tally.v1 while Tally is locked: true when handled here, false for the plain-mode code below
function vaultStorage(e) {
  if (!state) { if ((e.key === VAULT_KEY && e.newValue == null) || e.key === null) location.reload(); return true; }   // at the lock card: removed or erased elsewhere, start again
  if (e.key === SAY_KEY || e.key === VAULT_KEY + '.broken') return true;
  if (vaultHolding()) {   // F1: storage moves this tab only where its key, or another tab's say-note under it, vouches for the move
    if (e.key === VAULT_KEY && e.newValue != null) vaultArrive(); else if (e.key === VAULT_KEY || e.key === null || (e.key === LS_KEY && e.newValue !== VAULT_NOTE)) vaultCheck();
    return e.key === VAULT_KEY || e.key === LS_KEY || e.key === null;
  }
  if (e.key === VAULT_KEY) { if (e.newValue == null) vaultSync(); else vaultArrive(); return true; }
  if (e.key !== LS_KEY || e.newValue == null) return false;   // tally.v1 removed: "Clear all Tally data" in another tab, as before
  if (vaultText() == null) { if (vaultOn) { vaultSync(); return true; } return false; }   // plain, as before (or the passphrase has just gone)
  if (!vaultOn) { vaultFollow('set'); return true; }
  return true;
}
// leaving while a locked write is still on its way (or with changes made while this tab couldn't write) asks first
window.addEventListener('beforeunload', e => { if (!wiping && (vaultQ.busy || vaultQ.next != null || (vaultOn && vaultDirty && state))) { e.preventDefault(); e.returnValue = ''; } });
/* ---------- Full saves only: the passphrase's everyday mode (19 Dec 2026, afternoon) ----------
   Croix, shown the passphrase: "I have one I guess concern, do I have to remember and type that code every time I use tally? Or can
   I print it out, store it somewhere safe if I need to use it. Or can I auth with my phone ? Remembering passwords is not one of
   my strong suits". A passkey can't work for a file opened from the disk (Chrome: "Public-key credentials are only available to
   HTTPS origins"). Offered "Saves only": Tally opens with no typing, every Full save is locked, the passphrase is needed only to
   open a save elsewhere, a printed sheet to file, and a lost sheet not the end; he said "Yes please do so."
   · storage and boot are plain, exactly as with no passphrase;
   · the KEY made from the passphrase is kept on this browser, so no typing: a non-extractable AES-GCM CryptoKey in its own
     IndexedDB database (tally-keys / k / 'ring'), with its salt and count, and up to four older keys after a new passphrase
     (a ring of five), so older saves still open here. Never the passphrase, never key bytes (a CryptoKey can't be read out);
   · the mode is marked twice: in the key database and in the state (settings.saveLock: the salt, the count and a 'check'
     envelope that only the passphrase opens). Either says on → on. The key database is the truth: a state that lost the mark
     (an older build rewrote it) gets it back, said once. With the mark but no key (the database deleted), a Full save asks for
     the passphrase and an autosave waits: never a plain Full save by accident;
   · the strict mode ("Full saves and this browser", the lock card) keeps no key on the browser: going into it deletes the database. */
const KEYDB = 'tally-keys';
let savesK = null;   // the newest key kept here: { key, salt, iter }
let savesRing = [];   // every key kept here, newest first (five at most)
let savesMeta = null;   // the key database's record: { on, cur, iter, check, keys }
let savesLoaded = false;   // the database has been read once since the page opened
let savesMarkSaid = false;
const kdbExists = async () => { try { if (storageFragile || !window.indexedDB) return false;   /* where storage is refused (a sandboxed frame) nothing is kept, and asking Chrome for the list there leaves an unhandled rejection */ if (!indexedDB.databases) return true; return (await indexedDB.databases()).some(d => d.name === KEYDB); } catch (e) { return false; } };
function kdbOpen() { return new Promise(res => { try { const q = indexedDB.open(KEYDB, 1); q.onupgradeneeded = () => { try { q.result.createObjectStore('k'); } catch (e) {} }; q.onsuccess = () => res(q.result); q.onerror = () => res(null); q.onblocked = () => res(null); } catch (e) { res(null); } }); }
async function kdbGet() { if (!(await kdbExists())) return null; const db = await kdbOpen(); if (!db) return null;
  return new Promise(res => { try { const r = db.transaction('k', 'readonly').objectStore('k').get('ring'); r.onsuccess = () => { db.close(); res(r.result || null); }; r.onerror = () => { db.close(); res(null); }; } catch (e) { db.close(); res(null); } }); }
async function kdbPut(v) { const db = await kdbOpen(); if (!db) return false;
  return new Promise(res => { try { const tx = db.transaction('k', 'readwrite'); tx.objectStore('k').put(v, 'ring'); tx.oncomplete = () => { db.close(); res(true); }; tx.onerror = tx.onabort = () => { db.close(); res(false); }; } catch (e) { db.close(); res(false); } }); }
function kdbDrop() { return new Promise(res => { try { const q = indexedDB.deleteDatabase(KEYDB); q.onsuccess = q.onerror = q.onblocked = () => res(); } catch (e) { res(); } }); }
let savesMem = null;   // where this browser can't keep the database (a sandboxed frame), the record for this page only
function savesLoad() { return (async () => { const r = (await kdbGet()) || savesMem; savesMeta = r && r.on && typeof r.cur === 'string' ? r : null;
  savesRing = savesMeta && Array.isArray(r.keys) ? r.keys.filter(x => x && x.key && typeof x.salt === 'string' && Number.isInteger(x.iter)) : []; savesK = savesMeta ? savesRing.find(x => x.salt === r.cur) || null : null; savesLoaded = true; return savesMeta; })(); }
const savesOn = () => !vaultOn && !!state && (!!state.settings.saveLock || !!savesMeta);
const savesKeyFor = env => { try { const e = VX().read(env); return savesRing.find(x => x.salt === e.kdf.salt && x.iter === e.kdf.iter) || null; } catch (x) { return null; } };
function cleanSaveLock(x) { try { return x && typeof x === 'object' && typeof x.salt === 'string' && Number.isInteger(x.iter) && VX().read(x.check).ctx === 'check' ? { salt: x.salt, iter: x.iter, check: x.check } : null; } catch (e) { return null; } }
// the key database is the truth; the state's mark follows it (an older Tally.html drops a setting it doesn't know)
function savesReconcile() {
  if (vaultOn || !state || !savesMeta) return; const m = state.settings.saveLock; if (m && m.salt === savesMeta.cur) return;
  state.settings.saveLock = { salt: savesMeta.cur, iter: savesMeta.iter, check: savesMeta.check }; save();
  if (!m && !savesMarkSaid) { savesMarkSaid = true; toast('Full saves are locked on this browser, but Tally\'s data had lost that mark (an older Tally.html, or another file, rewrote it). The mark is back.', true, 12000); }
}
// a key into the ring as the newest (the record and the state's mark follow)
async function savesKeep(k, check) {
  const r = await kdbGet(); const keys = [{ key: k.key, salt: k.salt, iter: k.iter, at: Date.now() }, ...((r && Array.isArray(r.keys)) ? r.keys : []).filter(x => x && x.salt !== k.salt)].slice(0, 5);
  const rec = { on: true, cur: k.salt, iter: k.iter, check, keys }; savesMem = (await kdbPut(rec)) ? null : rec;   // not kept: Full saves are still locked for as long as this page is open
  await savesLoad(); if (state) { state.settings.saveLock = { salt: k.salt, iter: k.iter, check }; save(); }
}
async function savesSet(pass, k0) { const k = k0 || await VX().makeKey(pass); await savesKeep(k, await VX().lock(k, 'check', 'tally')); }
// the key lost (the database deleted) but the mark there: the passphrase makes it again; → the key, or null (Cancel)
async function savesAskKey() {
  const m = state.settings.saveLock || savesMeta; if (!m || !m.check) return null;
  const r = await vaultCard('saves', () => m.check, null); if (!r) return null;
  try { await savesKeep(r.k, m.check); } catch (e) { toast(esc(e.message), true, 8000); } return r.k;
}
// Full saves only: a Full save goes out locked, or not at all (the caller has taken its snapshot already)
async function savesFull(cfg, name, how, done) {
  await savesLoad(); savesReconcile();
  if (!savesOn()) { downloadJson(cfg, name); done('plain'); return; }
  let k = savesK;
  if (!k) { if (how === 'auto') { done('held'); toast('Autosave is waiting: Full saves are locked and this browser has lost the key. Type the passphrase in Settings › Files.', true, 10000); return; }
    k = await savesAskKey(); if (!k) { done('held'); toast('Nothing was saved: Full saves are locked, and the passphrase was not typed.', true, 8000); return; } }
  try { const env = await VX().lock(k, 'full', JSON.stringify(cfg)); downloadJson({ tally: 4, full: { saved: cfg.full.saved, classes: cfg.full.classes, how: cfg.full.how, locked: true, mode: 'saves' }, locked: env }, name); done('locked'); }
  catch (e) { done('held'); toast('Could not lock the save: ' + esc(e && e.message || e), true, 8000); }
}
// a Tally with no passphrase opened a save locked in this mode: it keeps the save's key, and opens with no lock card
async function savesAdopt(k) { try { await savesSet(null, k); } catch (e) { toast(esc(e.message), true, 8000); } }
async function savesOff() { await kdbDrop(); savesMem = null; savesMeta = null; savesRing = []; savesK = null; if (state) { state.settings.saveLock = null; save(); } }
// a copy kept at a boot that couldn't read everything: locked when the key is at hand, else plain as before
function savesKeepRaw(name) { savesLoad().then(() => { let st = null; try { st = JSON.parse(bootRaw); } catch (e) {}
  if (savesK && st) { VX().lock(savesK, 'full', JSON.stringify({ tally: 4, full: { saved: new Date().toISOString(), classes: Array.isArray(st.order) ? st.order.length : 0, how: 'repair' }, state: st })).then(env => downloadJson({ tally: 4, full: { saved: new Date().toISOString(), how: 'repair', locked: true, mode: 'saves' }, locked: env }, name)); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bootRaw], { type: 'application/json' })); a.download = name; a.click(); }); }
/* The sheet (S4): printed at the moment a passphrase is set or changed, while the form still holds it (Tally never keeps the
   passphrase, so it can't be printed later). One page in a frame of this page, printed from there: no pop-up, no file. The
   passphrase large, its words spaced, in a typeface that keeps l, I, 1, O and 0 apart, with a line spelling any of them out. */
function passSheet(pass, mode) {
  const p = VX().normPass(pass); const when = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const amb = { l: 'l = lowercase L', I: 'I = capital i', '1': '1 = the digit one', O: 'O = capital o', o: 'o = lowercase o', '0': '0 = the digit zero', '|': '| = a vertical bar' };
  const marks = [...new Set([...p].filter(c => amb[c]))].map(c => amb[c]);
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Tally passphrase</title><style>@page{size:letter;margin:0.8in}body{font-family:Georgia,'Times New Roman',serif;color:#000;margin:0}
h1{font:700 20pt Arial,sans-serif;margin:0 0 18pt}.pass{font-family:'Courier New',Courier,'DejaVu Sans Mono',monospace;font-size:26pt;font-weight:700;letter-spacing:.08em;word-spacing:.6em;border:2pt solid #000;padding:18pt;margin:0 0 10pt;overflow-wrap:anywhere;line-height:1.5}
p{font-size:12pt;line-height:1.5;margin:0 0 10pt}.small{font-size:10.5pt}</style></head><body><h1>Tally passphrase</h1><div class="pass" id="sheetPass">${esc(p)}</div>
${marks.length ? `<p class="small">Read as: ${esc(marks.join(' · '))}. Spaces are single spaces.</p>` : '<p class="small">Lowercase words with single spaces between them.</p>'}
<p>Set on ${esc(when)}.</p><p>${mode === 'all' ? 'It opens Tally on this computer (Tally asks for it each time it opens) and every Full save made from that day.' : 'It opens every Tally Full save made from that day, on any computer. On this computer Tally opens without it.'}</p>
<p>Nobody can recover it: not you, not Tally, not anyone. Keep this page somewhere safe, away from the laptop, and not in Drive.</p></body></html>`;
  sheetGone(); const f = document.createElement('iframe'); f.id = 'passSheet'; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; f.style.cssText = 'position:fixed;left:-10000px;top:0;width:8.5in;height:11in;border:0';
  document.body.appendChild(f); const d = f.contentDocument; d.open(); d.write(html); d.close();
  try { f.contentWindow.addEventListener('afterprint', () => setTimeout(() => { if (f.isConnected) f.remove(); }, 1000)); } catch (e) {} setTimeout(() => { if (f.isConnected) f.remove(); }, 120000);   // gone after printing, or in two minutes
  setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) {} }, 150);
}
function sheetGone() { const f = document.getElementById('passSheet'); if (f) f.remove(); }
/* ---------- the privacy screen (Croix, 14 Nov 2026: "if I haven't used it in x amount of time it blurs the screen") ----------
   After `settings.privacy` minutes with no touch, key or mouse movement, everything is blurred and can't be used or
   read; a click or a key press brings it back (moving the mouse alone doesn't: a bumped desk mustn't uncover it).
   It is a guard against eyes on an unattended screen, not a lock. It stays off where the screen is meant to be
   seen (the Board, a student's Show page, a Board save) and when no class is loaded. It also runs when the tab comes
   back into view after the time has passed, and on demand ("Hide the screen now" in the finder). */
/* The PIN (Croix, 14 Nov 2026: "Oh yeah a pin would be great!"). With one set, the hidden screen asks for it: a click
   or a stray key no longer shows Tally, a reload stays hidden, and a Tally opened after the time has passed starts
   hidden. Five wrong tries wait 30 seconds. The PIN belongs to this computer (its own storage key, salted and hashed):
   it is not in a Full save and is not part of the data. Forgotten, one of his own Full save files gets him back in:
   the file is only proof that this is his Tally (it must hold these classes' students), nothing is loaded from it,
   and the PIN is removed. It keeps eyes and hands off an unattended screen; it is not encryption: the data itself is
   still in this browser's storage, as before. */
const PIN_KEY = 'tally.pin', VEIL_KEY = 'tally.veil', USE_KEY = 'tally.use';
let pinMem = null;
const pinHash = (pin, salt) => { let h1 = 0x811c9dc5, h2 = 0x1b873593; const t = salt + ':' + pin; for (let r = 0; r < 2000; r++) for (let i = 0; i < t.length; i++) { h1 = Math.imul(h1 ^ t.charCodeAt(i), 0x01000193); h2 = Math.imul((h2 + t.charCodeAt(i) + r) | 0, 0x85ebca6b) ^ (h2 >>> 13); } return (h1 >>> 0).toString(36) + '.' + (h2 >>> 0).toString(36); };
const pinGet = () => { try { const x = JSON.parse(localStorage.getItem(PIN_KEY) || 'null'); if (x && typeof x.salt === 'string' && typeof x.hash === 'string') return x; return localStorage.getItem(PIN_KEY) == null ? pinMem : null; } catch (e) { return pinMem; } };
const pinOn = () => !!pinGet();
const pinValid = pin => /^\d{4,8}$/.test(String(pin));
function pinSet(pin) { const salt = Math.random().toString(36).slice(2) + Date.now().toString(36); pinMem = { salt, hash: pinHash(String(pin), salt) }; try { localStorage.setItem(PIN_KEY, JSON.stringify(pinMem)); } catch (e) {} }
function pinClear() { pinMem = null; try { localStorage.removeItem(PIN_KEY); localStorage.removeItem(VEIL_KEY); localStorage.removeItem(USE_KEY); } catch (e) {} }
const pinOK = pin => { const x = pinGet(); return !!x && pinHash(String(pin), x.salt) === x.hash; };
// A Full save of THIS Tally: at least half of the classes here are in it with (four in five of) the same students.
function ownSave(cfg) {
  try { if (!cfg || !cfg.tally || !cfg.full || !cfg.state || !cfg.state.sections) return false; let hit = 0;
    state.order.forEach(k => { const mine = state.sections[k], theirs = cfg.state.sections[k]; if (!mine || !theirs) return;
      const match = (a, b) => { if (!Array.isArray(a) || !Array.isArray(b) || a.length < 2) return false; const set = new Set(b.map(norm)); return a.filter(n => set.has(norm(n))).length / a.length >= 0.8; };
      if (match(mine.students, theirs.students) || match(mine.grades && mine.grades.students, theirs.grades && theirs.grades.students)) hit++; });
    return state.order.length > 0 && hit >= Math.ceil(state.order.length / 2); } catch (e) { return false; }
}
let lastUse = Date.now(), lastStamp = 0, veilPrev = null, veilTries = 0, veilLockUntil = 0, veilTimer = null;
const veiled = () => document.body.classList.contains('veiled');
const veilAllowed = () => !!state && !document.body.classList.contains('vaulted') && state.order.length > 0 && !state.board && !document.body.classList.contains('lbMode') && !document.body.classList.contains('showMode');
function veil(why) {
  const v = $('#veil'); if (!v || veiled()) return; veilPrev = document.activeElement; const n = state.settings.privacy; const pin = pinOn();
  const said = why === 'now' ? 'You hid the screen.' : why === 'boot' ? 'Hidden since you were last here.' : `Nothing touched for ${plural(n, 'minute')}.`;
  v.innerHTML = pin ? `<form class="veilCard" id="veilForm" role="dialog" aria-modal="true" aria-labelledby="veilT" autocomplete="off"><b id="veilT">Tally is hidden</b><span>${said}</span>
      <input id="veilPin" class="pinIn" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off" aria-label="PIN" placeholder="PIN"><button class="pill" type="submit" id="veilShow">Show Tally</button><small id="veilMsg" aria-live="polite">Enter your PIN</small>
      <button class="linkbtn" type="button" id="veilForgot">Forgot the PIN?</button><div id="veilHelp" class="hidden"><p>Choose one of your Full save files (tally-full-….json). It shows this is your Tally: the PIN is removed and nothing else changes.</p><label class="pill pale small" for="veilFile">Choose a Full save</label><small id="veilHelpMsg" aria-live="polite"></small><input type="file" id="veilFile" accept=".json,application/json" class="vh"></div></form>`
    : `<div class="veilCard" role="dialog" aria-modal="true" aria-labelledby="veilT"><b id="veilT">Tally is hidden</b><span>${said}</span><button class="pill" id="veilShow">Show Tally</button><small>Click anywhere or press a key</small></div>`;
  v.classList.remove('hidden'); document.body.classList.add('veiled'); [...document.body.children].forEach(el => { if (el !== v && el.tagName !== 'SCRIPT') el.inert = true; });
  if (pin) { try { localStorage.setItem(VEIL_KEY, '1'); } catch (e) {}
    const inp = $('#veilPin'), msg = t => { const m = $('#veilMsg'); if (m) m.textContent = t; };
    const wait = () => { const left = Math.ceil((veilLockUntil - Date.now()) / 1000); const i = $('#veilPin'), bt = $('#veilShow'); if (!i) { clearInterval(veilTimer); return; } if (left > 0) { i.disabled = bt.disabled = true; msg(`Too many tries. Wait ${plural(left, 'second')}.`); } else { clearInterval(veilTimer); i.disabled = bt.disabled = false; msg('Enter your PIN'); i.focus(); } };
    $('#veilForm').onsubmit = e => { e.preventDefault(); if (Date.now() < veilLockUntil) return; if (pinOK(inp.value)) { veilTries = 0; unveil(); return; }
      inp.value = ''; if (++veilTries >= 5) { veilTries = 0; veilLockUntil = Date.now() + 30000; clearInterval(veilTimer); veilTimer = setInterval(wait, 500); wait(); } else msg('That is not the PIN.'); };
    $('#veilForgot').onclick = () => $('#veilHelp').classList.toggle('hidden');
    $('#veilFile').onchange = async e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return; let cfg = null; try { cfg = JSON.parse(await f.text()); } catch (x) {}
      if (cfg && cfg.locked) { try { const env = VX().read(cfg.locked); const kk = vaultK && VX().fits(vaultK, env) ? vaultK : savesKeyFor(env); cfg = kk ? JSON.parse(await VX().unlock(kk, env, 'full')) : null; } catch (x) { cfg = null; } }   // a locked Full save made with this passphrase proves it too (19 Dec 2026)
      if (!ownSave(cfg)) { const hm = $('#veilHelpMsg'); if (hm) hm.textContent = cfg && cfg.tally && cfg.board ? 'That is a Board save. A Full save is needed.' : 'That is not a Full save of the classes in this Tally.'; return; }   // its own line: the PIN line may be counting down a wait
      pinClear(); veilTries = 0; veilLockUntil = 0; unveil(); toast('The PIN is removed. Nothing else changed. Set a new one under Settings → Files.', false, 9000); };
    if (Date.now() < veilLockUntil) { clearInterval(veilTimer); veilTimer = setInterval(wait, 500); wait(); } else try { inp.focus(); } catch (e) {} }
  else try { $('#veilShow').focus(); } catch (e) {}
}
function unveil() {
  if (!veiled()) return; const v = $('#veil'); clearInterval(veilTimer); document.body.classList.remove('veiled'); [...document.body.children].forEach(el => { if (el !== v) el.inert = false; }); v.classList.add('hidden'); v.innerHTML = ''; lastUse = Date.now();
  try { localStorage.removeItem(VEIL_KEY); } catch (e) {}
  try { if (veilPrev && veilPrev.focus && document.contains(veilPrev)) veilPrev.focus(); } catch (e) {} veilPrev = null;
}
const veilTick = () => { try { const n = state.settings.privacy; if (n && veilAllowed() && Date.now() - lastUse >= n * 60000) veil(); } catch (e) {} };
['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(t => window.addEventListener(t, () => { if (veiled()) return; lastUse = Date.now();
  if (lastUse - lastStamp > 30000) { lastStamp = lastUse; try { if (pinOn()) localStorage.setItem(USE_KEY, String(lastUse)); } catch (e) {} } }, { capture: true, passive: true }));
// while hidden no key reaches the page underneath. Without a PIN a key shows Tally; with one, keys go to the PIN box only.
window.addEventListener('keydown', e => { if (!veiled()) return; e.stopImmediatePropagation();
  if (pinOn()) { const v = $('#veil'); if (!v.contains(document.activeElement)) { const i = $('#veilPin'); if (i && !i.disabled) i.focus(); } return; }
  if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key)) return; e.preventDefault(); unveil(); }, true);
document.addEventListener('visibilitychange', () => { if (!document.hidden) veilTick(); });
setInterval(veilTick, 5000);
{ const v = $('#veil'); if (v) v.onclick = e => { if (!pinOn()) unveil(); else if (!e.target.closest('.veilCard')) { const i = $('#veilPin'); if (i && !i.disabled) i.focus(); } }; }
// with a PIN, a reload doesn't lift the screen, and a Tally opened after the time has passed starts hidden
setTimeout(() => { try { if (!pinOn() || !veilAllowed()) return; const n = state.settings.privacy, at = Number(localStorage.getItem(USE_KEY)); if (localStorage.getItem(VEIL_KEY) === '1' || (n && at && Date.now() - at >= n * 60000)) veil('boot'); } catch (e) {} }, 0);
window.addEventListener('beforeunload', e => { if (storageFragile && !wiping && state && !state.board && unsavedWork()) { e.preventDefault(); e.returnValue = ''; } });
// Autosave, where the page keeps nothing: a Full save downloads once work has been only on this page for the chosen
// minutes, and again when the page is hidden (another tab, the laptop closing, the Site navigating away), at most
// every two minutes. It is a download like any other; the strip says when the last one went.
function autoTick() { try { const n = state.settings.autosave; if (n && autoSaveDue(n * 60000) && unsavedFor() >= n * 60000) saveFull('auto'); else renderKeep(); } catch (e) {} }
function autoSaveDue(minGap) { const n = state.settings.autosave; if (!storageFragile || !n || state.board || !state.order.length) return false; const ms = unsavedFor(); return ms != null && Date.now() - lastAutoSave >= minGap; }
if (storageFragile) {
  setInterval(autoTick, 30000);
  const away = () => { try { if (autoSaveDue(120000)) saveFull('auto'); } catch (e) {} };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') away(); });
  window.addEventListener('pagehide', away);
}
// Ctrl+S makes a Full save and Ctrl+O opens one, everywhere (not on the student-facing Board).
document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return; const k = e.key.toLowerCase(); if (k !== 's' && k !== 'o') return;
  if (!state || document.body.classList.contains('vaulted')) return;   // the lock card is up (19 Dec 2026)
  if (document.body.classList.contains('lbMode') || document.body.classList.contains('showMode') || state.board) return;
  e.preventDefault(); if (k === 's') { if (state.order.length) saveFull(); else toast('Nothing to save yet.', false); } else $('#file').click();
});
try { if (!storageFragile && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {}   // ask the browser not to clear Tally's storage to make room

// state boots here, after every helper it needs is defined (a TDZ on a regex const once blanked the app on reload)
let bootError = null; var bootRaw = '', bootLost = [];   // what could not be read: downloaded before anything can be saved over it
/* R4 (19 Dec 2026): a locked Tally asks for its passphrase before anything is read; nothing of the data is in the page or in window
   until it opens. With no passphrase this is skipped and the boot runs straight on, as it always has. */
let vaultBootText = null; try { vaultBootText = localStorage.getItem(VAULT_KEY); } catch (e) {}
if (vaultBootText != null) { const r = await vaultCard('boot', vaultText); vaultK = r.k; vaultOn = true; bootRaw = r.text; vaultBootText = vaultText(); try { localStorage.removeItem(VEIL_KEY); } catch (e) {} }   // the passphrase was typed: the PIN's screen doesn't ask again on top of it
try { if (!vaultOn) { try { bootRaw = localStorage.getItem(LS_KEY) || ''; } catch (x) {} } state = (vaultOn ? load(bootRaw) || (() => { throw new Error('the locked state could not be read'); })() : load()) || { settings: {}, sections: {}, order: [], active: null, pendingCfg: {}, pools: {} }; const pre = state.savedPrint ? workPrint() : null; migrate(); bootLost = loadLost.slice(); if (bootLost.length) { try { if (vaultOn) localStorage.setItem(VAULT_KEY + '.broken', vaultBootText); else localStorage.setItem(LS_KEY + '.broken', bootRaw); } catch (x) {} } if (pre && pre === state.savedPrint) { printCache = { n: -1, v: '' }; state.savedPrint = workPrint(); } }
catch (e) { console.error('Tally: could not load saved data', e); bootError = e; if (vaultOn) { try { localStorage.setItem(VAULT_KEY + '.broken', vaultBootText); } catch (x) {} } else { try { bootRaw = localStorage.getItem(LS_KEY) || ''; } catch (x) {} try { localStorage.setItem(LS_KEY + '.broken', bootRaw); } catch (x) {} } state = { settings: {}, sections: {}, order: [], active: null, pendingCfg: {}, pools: {} }; migrate(); }
if (vaultOn) { vaultReady = !bootError; vaultBase = JSON.stringify(stateForSave()); }
if (vaultOn) kdbDrop(); else savesLoad().then(() => { if (state && !bootError) savesReconcile(); });   // Full saves only: the kept key, read after the boot (nothing waits for it); the strict mode keeps none   // a locked copy that couldn't be read is never written over: it waits for a Full save to be opened (and is kept aside under tally.v1.vault.broken)

// rows: [{ display, sub, ixl, key, status:'ok'|'rosterOnly'|'ambiguous'|'ixlOnly'|'noAccount', tier:'exact'|'loose'|'alias'|'' }]
// Matching runs in PASSES over the whole roster (exact for everyone, then loose), so a nickname never steals an exact match.
function buildRows(sec) {
  const roster = parseRosterText(sec.roster);
  const ignored = sec.ignored || {}, aliases = sec.aliases || {};
  const ixl = ixlList(sec).filter(x => !ignored[x.key]);
  if (!roster.length) {
    return ixl.slice().sort((a, b) => ixlDisplay(a.name).localeCompare(ixlDisplay(b.name)))
      .map(s => ({ display: ixlDisplay(s.name), ixlName: s.name, key: s.key, sub: '', ixl: s.i, status: 'ok', tier: '' }));
  }
  const used = new Set(), match = roster.map(() => null), tier = roster.map(() => ''), sawMulti = roster.map(() => false);
  const R = roster.map(r => {
    const rf = norm(r.first).split(' ').filter(Boolean), rl = stripSuffix(norm(r.last).split(' ').filter(Boolean));
    return { rf, rl, target: (rf.join(' ') + ' ' + rl.join(' ')).trim() };
  });
  const passes = [
    ['alias', (r, ri, s) => { const a = aliases[r.display] || r.alias; if (!a) return false; return a.includes('#') ? s.key === a : s.n === norm(a); }],
    ['exact', (r, ri, s) => { const { rf, rl } = R[ri]; const st = s.tokens.join(' '); if (s.n === R[ri].target || st === R[ri].target || (rf.length > 1 && rl.length && st === rf[0] + ' ' + rl.join(' '))) return true;
      // IXL runs multi-part surnames together ("LOWELL CALDER" / "JARVIS-DUNMORE" → "LOWELLCALDER" / "JARVISDUNMORE")
      return rl.length > 1 && rf[0] && s.tokens[0] === rf[0] && s.tokens.length === 2 && s.tokens[1] === rl.join(''); }],
    ['loose', (r, ri, s) => { const { rf, rl } = R[ri]; return rf[0] && s.tokens[0] === rf[0] && rl.length && s.tokens.slice(-rl.length).join(' ') === rl.join(' '); }],
    ['loose', (r, ri, s) => { const { rf, rl } = R[ri]; return rl.length && s.last === rl[rl.length - 1] && rf[0] && (s.first.startsWith(rf[0]) || rf[0].startsWith(s.first)); }],
  ];
  for (const [name, pred] of passes) {
    roster.forEach((r, ri) => {
      if (match[ri]) return;
      if (name !== 'alias' && (aliases[r.display] || r.alias)) return;   // an alias that didn't resolve stays unmatched
      const cands = ixl.filter(s => !used.has(s.i) && pred(r, ri, s));
      if (cands.length === 1) { used.add(cands[0].i); match[ri] = cands[0]; tier[ri] = name; }
      else if (cands.length > 1) sawMulti[ri] = true;
    });
  }
  const rows = roster.map((r, ri) => {
    const m = match[ri];
    if (m) return { display: r.display, id: r.id, ixlName: m.name, key: m.key, sub: tier[ri] === 'loose' ? 'IXL: ' + m.name : '', ixl: m.i, status: 'ok', tier: tier[ri] };
    // "No IXL account" (the fixer's answer, stored as the alias '#none') is a state, not a problem: no flag, no dot, a blank row in copies.
    if ((aliases[r.display] || r.alias) === '#none') return { display: r.display, id: r.id, ixlName: null, key: null, sub: 'no IXL account', ixl: null, status: 'noAccount', tier: '' };
    return { display: r.display, id: r.id, ixlName: null, key: null, sub: sawMulti[ri] ? 'two IXL matches' : 'not found in IXL', ixl: null, status: sawMulti[ri] ? 'ambiguous' : 'rosterOnly', tier: '' };
  });
  for (const s of ixl) if (!used.has(s.i)) rows.push({ display: ixlDisplay(s.name), ixlName: s.name, key: s.key, sub: 'in IXL, not on roster', ixl: s.i, status: 'ixlOnly', tier: '' });
  return rows;
}

/* ---------- computations ---------- */
const skillKey = sk => sk.id || (sk.unit + '|' + sk.name);
// The share of a class that has any score in these skills. One student working ahead is not "started".
function startedShare(sec, idx) { const n = sec.students.length; if (!n) return 0; const seen = new Array(n).fill(false); idx.forEach(k => sec.scores[k].forEach((v, si) => { if (v != null) seen[si] = true; })); return seen.filter(Boolean).length / n; }
function unitsOf(sec) {
  const map = new Map();
  sec.skills.forEach((sk, i) => { if (!map.has(sk.unit)) map.set(sk.unit, []); map.get(sk.unit).push(i); });
  const t = sec.threshold; const marks = (state.assigned && state.assigned[sec.prep]) || {};
  return [...map.entries()].map(([name, idx]) => {
    const m = name.match(/^Unit\s+(\d+)\s*(.*)$/i);
    const active = idx.filter(k => !sec.excluded[skillKey(sec.skills[k])]);
    const num = m ? Number(m[1]) : 0; const skipFirst = (state.settings.skipFirst || {})[sec.prep] || 0; const cur = (state.settings.currentUnit || {})[sec.prep];
    // Assigned: the course's mark wins; else the first N review units aren't; else everything up to the unit the course is
    // working in is. "Working in" is always set once a course has data (defaultWorkingIn), so nothing is guessed from who
    // has touched what. A plan whose sections aren't "Unit N" can't be put in order: there a section counts once a quarter
    // of the class has started it (startedShare), as it always did.
    const review = num > 0 && num <= skipFirst;
    const assigned = marks[name] != null ? !!marks[name] : review ? false : num > 0 ? (!!cur && num <= cur) : startedShare(sec, idx) >= 0.25;
    const hidden = marks[name] != null ? !marks[name] : review;   // review units (or ones you hid) leave the grid; later units are gathered under "Ahead"
    return { name, short: m ? 'Unit ' + m[1] : name, title: m ? m[2] : '', num, idx, active, total: active.length, hidden, assigned, upcoming: !assigned && !hidden, current: !!cur && num === cur, marked: marks[name] != null };
  });
}
/* The IXL units of the grading period a class is in: assigned, with counted skills, and not from a quarter the class has
   moved past (unitClosed). A Board save carries the list ready-made (sec.openUnits), worked out where the gradebooks
   and the kept quarters are: the save itself holds neither a kept quarter nor a column matched by hand. */
function openUnits(sec) { const us = unitsOf(sec).filter(u => u.assigned && u.total); return Array.isArray(sec.openUnits) ? us.filter(u => sec.openUnits.includes(u.name)) : us.filter(u => !unitClosed(sec, u)); }
// A student's own list for a unit: the class's counted skills minus any skipped just for them (modified assignment lists)
function activeFor(sec, unit, si) {
  const sk = sec.studentSkips[ixlKeyAt(sec, si)]; if (!sk) return unit.active;
  return unit.active.filter(k => !sk[skillKey(sec.skills[k])]);
}
function totalFor(sec, unit, si) { return activeFor(sec, unit, si).length; }
// The score a student is graded on: their best SmartScore on that skill across every import (SmartScores fall when a student keeps practicing and misses)
function eff(sec, k, si) {
  const cur = sec.scores[k][si];
  if (!state.settings.useBest || !sec.best) return cur;
  const b = sec.best[skillKey(sec.skills[k])]; const bv = b ? b[ixlKeyAt(sec, si)] : undefined;
  return bv == null ? cur : cur == null ? bv : Math.max(cur, bv);
}
function ixlKeyAt(sec, si) { if (!sec._keys || sec._keysOf !== sec.students) { sec._keys = ixlList(sec).map(x => x.key); sec._keysOf = sec.students; } return sec._keys[si]; }   // the cache belongs to the students list it was built from (15 Nov 2026 audit, IXL-02: a same-size list once read the old keys)
function mergeBest(sec) {
  sec.best = sec.best || {};
  sec.skills.forEach((sk, k) => { const key = skillKey(sk); const row = sec.best[key] = sec.best[key] || {}; sec.scores[k].forEach((v, si) => { if (v == null) return; const kk = ixlKeyAt(sec, si); if (row[kk] == null || v > row[kk]) row[kk] = v; }); });
}
function points(sec, unit, si) {
  const t = sec.threshold; let p = 0;
  for (const k of activeFor(sec, unit, si)) { const v = eff(sec, k, si); if (v != null && v >= t) p++; }
  return p;
}

/* ---------- import ---------- */
/* 10 Dec 2026: a drop that leaves FAST rows matched to nobody opens "FAST results without a student" once, after every file and its own dialogs (conference.js) */
async function importFiles(files) { fastImporting++; try { return await importFilesNow(files); } finally { fastImporting--; fastAfterImport(); sitSheetFresh(); } }   // an open ticket sheet judges its students again by the new numbers (tickets.js, 19 Dec 2026)
async function importFilesNow(files) {
  let ok = [], fails = [], skipped = 0, gbImported = [], deferred = [], poolImported = [], sameData = [], courseFixed = []; const pdfOut = { lines: [], fails };   // a PDF's result joins the Overview's import lines
  for (const f of files) {
    try {
      if (/\.json$/i.test(f.name)) {   // the standalone Seating Chart's backup (photos, FAST, flags, room, charts): a Tally backup goes through Settings
        let obj = null; try { obj = JSON.parse(await f.text()); } catch (e) {}
        if (obj && obj.tally) { let done = false; try { done = await loadTallyFile(f, obj); } catch (e) { fails.push(f.name + ': not a Tally file'); } if (done && (obj.board || obj.full)) return; continue; }   // a full save or Board file replaces everything: nothing else in the drop applies
        if (obj && Array.isArray(obj.results) && obj.site && typeof obj.site === 'object') { await examOpenFile(obj, f.name); continue; }   // the cockpit's results file (Tests, exams.js)
        if (!looksLikeSeatingBackup(obj)) { fails.push(f.name + (obj ? ': a .json file, but not a Tally save or a Seating Chart backup' : ': not readable as a Tally save (the file is cut off or damaged)')); continue; }
        const r = await importSeatingBackup(obj); save();
        toast(`Seating Chart backup: ${plural(r.matched, 'student')} matched in ${plural(r.classes, 'class')}${r.room ? ' · room layout' : ''}${r.charts ? ` · ${plural(r.charts, 'saved chart')}` : ''}${r.unmatched.length ? ` · <b>${r.unmatched.length} not matched</b> (${esc(r.unmatched.slice(0, 3).map(n => shown(n)).join('; '))}${r.unmatched.length > 3 ? '…' : ''})` : ''}`, false, 9000);
        render(); continue;
      }
      if (/\.pdf$/i.test(f.name) || await isPdf(f)) {   // the FLDOE score report: percentiles and reporting categories, matched by name
        let pages; try { pages = await pdfTextPages(await f.arrayBuffer()); } catch (e) { fails.push(f.name + ': Tally could not read this PDF' + (e && e.message ? ` (${e.message})` : '')); continue; }
        const qv = parseIxlQuickviewPdf(pages); if (qv) { importQuickview(qv, f.name, pdfOut); continue; }   // IXL's Students Quickview: effort and recency by skill
        const fx = parseFastItemsPdf(pages); if (!fx) { fails.push(f.name + ': not a PDF Tally reads (the FAST score report "Score, Achievement and Points Earned…" or IXL\'s Students Quickview), or its text could not be read'); continue; }
        importFastItems(fx, f.name, pdfOut); continue;
      }
      const rows = await fileToRows(f);
      const fast = parseFastReport(rows); if (fast) { importFast(fast, f.name); continue; }   // a FAST report: scores only, matched to students by ID
      let g;
      try { g = parseIxlGrid(rows); }
      catch (e) {
        // not an IXL grid — maybe a gradebook export (Focus): students down, assignments across
        const gb = parseGradebook(rows);
        if (!gb) {   // say what the file looked like and what Tally takes, not only what it isn't
          if (!/does not look like an IXL Score Grid/.test(String(e && e.message))) throw e;   // an IXL grid with its own problem keeps its own message
          const real = (rows || []).filter(r => r && r.some(v => v != null)); const cols = real.reduce((m, r) => Math.max(m, r.length), 0); const hdr = real.find(r => r.filter(v => v != null).length > 1) || [];
          if (!real.length || cols < 2) throw new Error('This is not a table Tally can read (a picture or a document?). Tally takes an IXL Score Grid export, a Focus gradebook export, a FAST report or a Tally save.');
          if (hdr.some(v => typeof v === 'string' && /^(student|student name|name|last,? ?first)$/i.test(v.trim()))) throw new Error(`This looks like a gradebook, but Tally found ${real.length < 3 ? 'no student rows' : 'fewer than two students or no assignment columns'} in it. Export the gradebook from Focus with the students and their scores showing.`);
          throw new Error(`Tally doesn't know this table (${real.length} rows, ${cols} columns; no "Skill name" column for an IXL Score Grid and no student column for a gradebook). It takes an IXL Score Grid export, a Focus gradebook export, a FAST report or a Tally save.`);
        }
        deferred.push({ f, gb });   // attached after every IXL grid in this drop has been imported, so a mixed drop works in any order
        continue;
      }
      if (!g.skills.length) throw new Error('This IXL Score Grid has no skill rows, so there is nothing to import. Export the Score Grid from IXL again and import that file.');   // 15 Nov 2026 audit: it made an empty class and said "Imported 1 file"
      const meta = parseIxlFilename(f.name);
      if (!SAFE_KEY(meta.key)) throw new Error('unusable file name');
      if (meta.lastYear && g.students.length) { const whose = !meta.section ? `the ${meta.accelerated ? 'accelerated' : 'on-level'} course` : (state.sections[meta.key] || periodTwin(meta) || { label: meta.label }).label;   /* 15 Nov 2026 audit (IMP-03): nothing read this part of the name */
        if (!await ask(`${f.name}\n\nThis is last school year's IXL Score Grid ("Last-School-Year" in its name). Importing it puts last year's scores in place of this year's for ${whose}: the class shows last year's file as its current one, and the history gets a week that is not this year's. Kept best scores stay. To use this year's scores, export the Score Grid again with "This school year" and import that file. Import last year's file anyway?`, 'Import last year\'s file')) { skipped++; continue; } }
      if (!meta.section && g.students.length) {   // a course-wide export (no section code): the pool every class of that course is carved from
        // Which course: the file name says, but a renamed file can't (audit, 22 Oct 2026: "Accel IXL 10-20.csv" was read as
        // on-level and put the on-level classes on the accelerated plan). The skills themselves settle it when a course
        // export is already in: the one whose skill list this file shares more of.
        let prep = meta.accelerated ? 'acc' : 'on';
        { const ids = new Set(g.skills.map(skillKey)); const share = p => { const pl = state.pools[p]; if (!pl || !pl.skills.length || !ids.size) return null; return pl.skills.filter(sk => ids.has(skillKey(sk))).length / Math.max(pl.skills.length, ids.size); };
          const here = share(prep), there = share(prep === 'acc' ? 'on' : 'acc'); if (there != null && there > 0.8 && (here == null || there > here + 0.15)) { prep = prep === 'acc' ? 'on' : 'acc'; meta.accelerated = prep === 'acc'; courseFixed.push(`${f.name}: read as the ${prep === 'acc' ? 'accelerated' : 'on-level'} course from its skills (the file name didn't say)`); } }
        const prevPool = state.pools[prep];
        if (prevPool && prevPool.date && meta.date && meta.date < prevPool.date && !await ask(`${f.name}\n\nThis export is dated ${meta.date}, but the ${prep === 'acc' ? 'accelerated' : 'on-level'} course already has data from ${prevPool.date}. Replace the newer data with this older file?`)) { skipped++; continue; }
        if (prevPool && prevPool.students.length) { const have = new Set(prevPool.students.map(n => norm(n))); const same = g.students.filter(n => have.has(norm(n))).length; const share = same / Math.max(prevPool.students.length, g.students.length);
          if ((share < 0.5 || !meta.date) && !await ask(`${f.name}\n\n${!meta.date ? 'This file has no export date in its name' : `Only ${same} of its ${g.students.length} students are in the ${prep === 'acc' ? 'accelerated' : 'on-level'} course already`}. Replace the course's IXL data (${prevPool.students.length} students, ${prevPool.date || 'undated'}) with it?`)) { skipped++; continue; } }
        state.pools[prep] = { students: g.students, skills: g.skills, scores: g.scores, date: meta.date, file: f.name, importedAt: new Date().toISOString() };
        // a class first made from its own class export takes the course export too once it is newer (audit: it never did,
        // and the import card asked for gradebooks that were already in)
        state.order.map(k => state.sections[k]).filter(x => x && !x.pool && !x.placeholder && x.prep === prep && x.period && /^\d{5,8}-/.test(x.key) && rosterState(x).count && (!x.date || !meta.date || meta.date > x.date)).forEach(x => { x.pool = true; x.fromSection = false; });
        const fed = state.order.map(k => state.sections[k]).filter(x => x.pool && x.prep === prep);
        fed.forEach(x => { if (x.fromSection && x.date && meta.date && x.date > meta.date) return; materialize(x); ok.push(x); });   // a class's own newer IXL export stays
        poolImported.push({ prep, students: g.students.length, skills: g.skills.length });
        continue;
      }
      let students = g.students, placeholder = false;
      if (!students.length) {
        const hdr = rows.find(r => r.some(v => typeof v === 'string' && /skill name/i.test(v)));
        const cSkill = hdr.findIndex(v => typeof v === 'string' && /skill name/i.test(v));
        const cId = hdr.findIndex(v => typeof v === 'string' && /skill id/i.test(v));
        const first = Math.max(cSkill, cId) + 1;
        const width = Math.max(...rows.slice(0, 60).map(r => r.length));
        students = []; for (let c = first; c < width; c++) students.push('Student ' + (c - first + 1));
        const hi = rows.indexOf(hdr);
        { const h2 = hdr.slice(); students.forEach((n, j) => { h2[first + j] = n; }); const g2 = parseIxlGrid(rows.map((r, i) => i === hi ? h2 : r)); g.skills = g2.skills; g.scores = g2.scores; }   // 15 Nov 2026 audit (IMP-02): the same reader with the names filled in, so a skill listed twice folds into one row as it does everywhere else
        placeholder = true;
        if (!students.length) throw new Error(`This IXL Score Grid has no student columns Tally can read${hdr.some(v => typeof v === 'string' && v.includes(';')) ? ': its columns are separated by semicolons (;), not commas' : ''}. Export the Score Grid from IXL again and import that file without saving it in another program first.`);   // 15 Nov 2026 audit: a semicolon file made an empty class and said "Imported 1 file"
      }
      const allBlank = !g.scores.some(row => row.some(v => v != null));
      /* A class's own IXL export for a period Tally already has (made from the course export and a gradebook, so keyed
         "period-5"): it is that class, not a new one. Croix, 22 Oct 2026: "It keeps adding an extra 5th period class
         when I try to upload IXL data." If the class already reads a course export at least as new, nothing changes. */
      if (!state.sections[meta.key] && meta.period) { const tw = periodTwin(meta);
        if (tw) { const pool = tw.pool ? state.pools[tw.prep] : null;
          if (pool && pool.date && meta.date && pool.date >= meta.date && !tw.fromSection) { skipped++; sameData.push(tw.label); continue; }
          meta.key = tw.key; } }
      const prev = state.sections[meta.key];
      if (prev && prev.date && meta.date && meta.date < prev.date) {
        if (!await ask(`${f.name}\n\nThis export is dated ${meta.date}, but ${prev.label} already has data from ${prev.date}. Replace the newer data with this older file?`)) { skipped++; continue; }
      }
      const pend = state.pendingCfg[meta.key] || {};
      const keep = prev || pend;
      state.sections[meta.key] = {
        ...(prev || {}),   // whatever else the class holds (notes, conference text, Focus column links…) stays
        key: meta.key, label: prev ? prev.label : (pend.label || meta.label), autoLabel: meta.label,
        accelerated: meta.accelerated,
        threshold: clampThr(keep.threshold != null ? keep.threshold : (meta.accelerated ? DEFAULT_THR.acc : DEFAULT_THR.on)),
        date: meta.date, file: f.name, importedAt: new Date().toISOString(),
        students, skills: g.skills, scores: g.scores, _keys: null,   // 15 Nov 2026 audit (IXL-02): never the previous export's key cache
        roster: keep.roster || '', rosterAt: keep.rosterAt || null, skipRoster: !!keep.skipRoster,
        excluded: state.skips[keep.prep || (meta.accelerated ? 'acc' : 'on')], ignored: keep.ignored || {}, aliases: keep.aliases || {}, hiddenUnits: {}, studentSkips: keep.studentSkips || {},
        history: keep.history || [], team: keep.team || '', prep: keep.prep || (meta.accelerated ? 'acc' : 'on'),
        grades: keep.grades, gradeHistory: keep.gradeHistory || [], qArchive: keep.qArchive || {}, seating: keep.seating, seatInfo: keep.seatInfo || {}, overrides: keep.overrides || {}, period: keep.period != null ? keep.period : (meta.period || undefined),   // the weekly re-import must not drop what the gradebook, the seating chart and the backup put here
        placeholder, allBlank, awaitingPool: false, fromSection: !!(prev && prev.pool)
      };
      // a class held from a backup (its export not imported yet) brings its teacher-written records along (audit, 25 Oct 2026)
      if (!prev) ['stuNotes', 'family', 'practice', 'confForms', 'reportLog', 'hiddenUnits'].forEach(k => { if (pend[k] != null) state.sections[meta.key][k] = pend[k]; });   // the same list a gradebook-made class takes (below)
      // an older file accepted on purpose keeps the newer weeks' history (audit: they used to be deleted for good)
      snapshot(state.sections[meta.key]);
      state.sections[meta.key].best = prev ? prev.best : null; state.sections[meta.key].receipts = prev ? prev.receipts : {}; state.sections[meta.key]._keys = null; mergeBest(state.sections[meta.key]);
      delete state.pendingCfg[meta.key];
      if (!state.order.includes(meta.key)) state.order.push(meta.key);
      state.active = meta.key; ok.push(state.sections[meta.key]);
    } catch (e) { fails.push(f.name + ': ' + e.message); console.error(e); }
  }
  const placed = new Set(); let earlyAnswer = null;
  for (const { f, gb } of deferred) { try {
    // A gradebook whose students are plainly one class goes there without a question; the dialog is for the rest.
    const mt = matchSection(gb, placed);
    // When its students are in no class there is nothing to choose between: straight to "New class".
    let target = mt.auto || (mt.nowhere ? '__new__' : await pickSection(f.name, gb, mt));
    if (target === '__new__') target = await askNewClass(f.name, gb, mt.nowhere && state.order.length ? (mt.best && mt.best.n ? `only ${mt.best.n} of them in ${mt.best.label}` : 'none of them in a class yet') : '');
    if (target === '__pick__') { target = await pickSection(f.name, gb, mt); if (target === '__new__') target = await askNewClass(f.name, gb); }
    const how = mt.auto && target === mt.auto ? ` · placed by its students (${mt.best.n} of ${gb.students.length})` : '';
    if (target) placed.add(target);
    if (!target) { skipped++; continue; }
    const sec = state.sections[target];
    applyCodes(gb, sec.prep);   // text grades the course has already been told about count the way the teacher said
    /* An earlier quarter's file, or an older copy of this quarter's, must never replace the gradebook in use (audit,
       22 Oct 2026: an old Q1 file dropped after Q2 was in rewrote the closed Q1 finals and threw the Q2 columns away). */
    const newAt0 = f.lastModified ? new Date(f.lastModified).toISOString() : null;
    const curGb = sec.grades && sec.grades.assignments && sec.grades.assignments.length ? sec.grades : null;
    const newQ = gbQuarter(gb), curQ = curGb ? gbQuarter(curGb) : null;
    /* A file from a quarter that was closed before it ended (Croix, 23 Oct): asked once per drop, since importing it
       into a closed quarter would hide every missing assignment in it. */
    if (newQ && qClosed(newQ) && newQ === closedEarly()) {
      if (earlyAnswer == null) earlyAnswer = await ask(`${f.name}\n\nThis is a ${Q_NAMES[newQ - 1]} gradebook. ${Q_NAMES[newQ - 1]} was closed early, but it runs until ${fmtDate(quarters().ends[newQ - 1])}. Reopen ${Q_NAMES[newQ - 1]} and import it? (Cancel only updates the closed record.)`, `Reopen and import`);
      if (earlyAnswer && qClosed(newQ)) reopenQuarter(newQ);
      else if (!earlyAnswer) { mergeArchive(sec, newQ, stampGb(gb, f, newAt0)); gbImported.push({ key: sec.key, label: sec.label, text: `${Q_NAMES[newQ - 1]} gradebook: updated the kept ${Q_NAMES[newQ - 1]} record (${Q_NAMES[newQ - 1]} stays closed)` }); continue; }
    }
    if (curGb && newQ && curQ && newQ < curQ) {
      if (qClosed(newQ)) {
        const before = ((sec.qArchive || {})[newQ] || {}).final || [];
        if (!await ask(`${f.name}\n\nThis is a ${Q_NAMES[newQ - 1]} gradebook, and ${sec.label} is already on ${Q_NAMES[curQ - 1]}. ${Q_NAMES[newQ - 1]} is closed. Use this file to update the kept ${Q_NAMES[newQ - 1]} record? Final grades may change. The ${Q_NAMES[curQ - 1]} gradebook stays as it is.`, 'Update the record')) { skipped++; continue; }
        mergeArchive(sec, newQ, stampGb(gb, f, newAt0)); const a = sec.qArchive[newQ]; const changed = a.gb.students.filter((n, i) => before[i] != null && a.final[i] != null && before[i] !== a.final[i]);
        gbImported.push({ key: sec.key, label: sec.label, text: `${Q_NAMES[newQ - 1]} gradebook: updated the kept ${Q_NAMES[newQ - 1]} record${changed.length ? ` (final grade changed for ${changed.length}: ${changed.slice(0, 3).map(n => shown(n)).join('; ')}${changed.length > 3 ? '…' : ''})` : ''}; ${Q_NAMES[curQ - 1]} unchanged` });
      } else { mergeArchive(sec, newQ, stampGb(gb, f, newAt0)); gbImported.push({ key: sec.key, label: sec.label, text: `${Q_NAMES[newQ - 1]} gradebook: kept as the ${Q_NAMES[newQ - 1]} record; the ${Q_NAMES[curQ - 1]} gradebook is unchanged` }); }
      continue;
    }
    const lastDue = g => { let m = ''; g.assignments.forEach(a => { if ((a.values || []).some(v => v != null)) { const d = mdToISO(a.due) || ''; if (d > m) m = d; } }); return m; };
    const newAt = f.lastModified ? new Date(f.lastModified).toISOString() : null;
    if (curGb && newQ === curQ && ((lastDue(gb) && lastDue(curGb) && lastDue(gb) < lastDue(curGb)) || (newAt && curGb.exportedAt && newAt < curGb.exportedAt && gb.assignments.length < curGb.assignments.length))
      && !await ask(`${f.name}\n\nThis gradebook looks older than the one ${sec.label} already has (its newest graded work is ${fmtDate(lastDue(gb)) || 'earlier'}, the one in Tally has ${fmtDate(lastDue(curGb)) || 'later work'}). Replace the newer gradebook with it?`, 'Replace it')) { skipped++; continue; }
    const prevGb = curGb && newQ === curQ ? { students: curGb.students, ids: curGb.ids, assignments: curGb.assignments, behind: curGb.behind } : null;   // 10 Dec 2026: the gradebook this file replaces, as it was: what "Focus's Grade column is behind" is proved against (grades.js)
    sec.grades = sec.grades || { assignments: [], students: [] };
    const keptNote = keepOutgoing(sec, gb);   // a file that starts a new quarter mustn't take the old quarter's scores with it
    sec.grades.students = gb.students; sec.grades.ids = gb.ids || []; sec.grades.overall = gb.overall || null; sec.grades.importedAt = new Date().toISOString(); sec.grades.exportedAt = newAt; sec.grades.file = f.name; sec.grades.raw = gb.raw || {};
    sec.grades.assignments = gb.assignments;   // whole-gradebook exports replace, so stale columns and index drift can't happen
    delete sec.grades.behind; const behindC = behindCandidates(sec, prevGb, newAt || sec.grades.importedAt);
    let cats = applyCategories(sec); let behindN = 0;
    if (behindC) { const r = settleBehind(sec, behindC); behindN = r.n; if (r.back) { const asked = cats.ask; cats = applyCategories(sec); const g = gradingFor(sec.prep); cats.ask = asked.filter(n => g.how[n] === 'guess'); } }   // those who went back into the column can prove a category the rest couldn't
    if (cats.ask.length) await askCategories(sec, cats.ask, cats.fit);
    const qNote = quarterAfterImport(sec);
    gradeSnapshot(sec);
    // The gradebook's student column IS the Focus roster, in Focus order — use it when no roster has been pasted.
    let rosterNote = '';
    if (rosterState(sec).count) { const diff = rosterVsGradebook(sec);
      if (diff) { sec.roster = rosterFromGradebook(sec, gb); sec.rosterAt = new Date().toISOString(); sec.skipRoster = false; rosterNote = ` · roster updated from Focus${diff.added.length ? `: ${plural(diff.added.length, 'student')} joined` : ''}${diff.gone.length ? `${diff.added.length ? ',' : ':'} ${diff.gone.length} left` : ''}`; } }
    else if (!rosterState(sec).count) {
      const text = gradebookRosterText(gb); let okN = 0; try { okN = buildRows({ ...sec, roster: text }).filter(r => r.status === 'ok').length; } catch (e) {}
      if (sec.pool || okN >= Math.max(3, gb.students.length / 2)) { sec.roster = text; sec.rosterAt = new Date().toISOString(); sec.skipRoster = false; rosterNote = ' · roster filled in from the gradebook'; }   // only when its names really are this class
    }
    if (sec.pool) { materialize(sec); if (!ok.includes(sec)) ok.push(sec); }
    gbImported.push({ key: sec.key, label: sec.label, text: `${plural(gb.assignments.length, 'assignment')}, ${plural(gb.students.length, 'student')}${rosterNote}${cats.proved ? ` · ${cats.proved === gb.assignments.length ? 'every category' : plural(cats.proved, 'category')} confirmed by the Focus grade column` : gb.overall ? '' : ' · no Grade column, so categories are guesses'}${behindN ? ` · Focus's Grade column was behind the scores for ${plural(behindN, 'student')}: Tally goes by the scores` : ''}${keptNote}${qNote}${how}` });
  } catch (e) { fails.push(f.name + ': ' + e.message); console.error(e); } }
  { const preps = new Set(gbImported.map(g => state.sections[g.key]).filter(x => x && x.pool).map(x => x.prep)); if (preps.size) state.order.map(k => state.sections[k]).filter(x => x && x.pool && preps.has(x.prep)).forEach(x => materialize(x)); }   /* 15 Nov 2026 audit (IMP-06): a class's carve reads the other classes' rosters, so carve every class of a course again once this drop's rosters are all in (not added to `ok`: no "IXL export" line for a class that kept its own) */
  state.order.sort((a, b) => state.sections[a].label.localeCompare(state.sections[b].label, undefined, { numeric: true }));
  const workingIn = defaultWorkingIn();
  // The result stays on the Overview until the next import (one line per file, failures in red); the toast is one line.
  const poolLine = p => { const fed = state.order.map(k => state.sections[k]).filter(x => x.pool && x.prep === p.prep && !x.awaitingPool).length; return { label: p.prep === 'acc' ? 'Accelerated IXL' : 'On-level IXL', pool: p.prep, text: `${plural(p.students, 'student')}, ${plural(p.skills, 'skill')}${fed ? ` → ${plural(fed, 'class')} updated` : ': no class uses it yet: import a Focus gradebook for each period'}` }; };
  const pools = poolImported.map(poolLine);
  const classes = ok.filter(s => !s.pool || s.fromSection).map(s => ({ label: s.label, text: `IXL export: goal ${s.threshold}, ${plural(s.students.length, 'student')}` }));
  const same = sameData.map(l => ({ label: l, text: 'IXL export: no change: this class already has the course export from the same day or later' }));
  courseFixed.forEach(t => same.push({ label: 'IXL course export', text: t }));
  const lines = [...pools, ...classes, ...same, ...gbImported.map(g => ({ label: g.label, text: 'Focus gradebook: ' + g.text })), ...pdfOut.lines, ...workingIn.map(x => ({ label: x.prep === 'acc' ? 'Accelerated' : 'On-level', wi: x.prep + ':' + x.unit, text: wiText(x) }))];
  if (lines.length || fails.length || skipped) {   // files dropped within a quarter of an hour read as one import; a newer line for the same class replaces the older
    const prev = state.lastImport && Date.now() - new Date(state.lastImport.at) < 15 * 60000 ? state.lastImport : { lines: [], fails: [], skipped: 0 };
    const fresh = lines.map(l => ({ label: String(l.label).slice(0, 80), text: String(l.text).replace(/<[^>]+>/g, '').slice(0, 300), pool: l.pool || null, wi: l.wi || null }));
    const kept = prev.lines.filter(l => !fresh.some(f => f.label === l.label)).map(l => { const pl = l.pool && state.pools[l.pool]; return pl ? { ...poolLine({ prep: l.pool, students: pl.students.length, skills: pl.skills.length }) } : l; });   // a course line's "N classes updated" follows the gradebooks dropped after it
    state.lastImport = { at: new Date().toISOString(), lines: [...kept, ...fresh].slice(-20), fails: [...prev.fails, ...fails.map(x => String(x).slice(0, 300))].slice(-20), skipped: (prev.skipped || 0) + skipped }; }
  // A drop that touched several classes lands on the Overview, where the result is; a single file for one class lands on
  // that class (the roster panel or the Focus badges are the next step), and a class still needing its roster always does.
  const needRoster = ok.find(s => !s.pool && !rosterState(s).count); if (needRoster) state.active = needRoster.key;
  const touched = new Set([...ok.map(s => s.key), ...gbImported.map(g => g.key)]).size;
  // A drop of PDFs only (or other files that report for themselves) leaves the screen where it was (audit, 25 Oct 2026:
  // dropping a Quickview on a student's page used to jump to the class's units).
  const moved = ok.length || gbImported.length || poolImported.length || sameData.length || courseFixed.length || deferred.length;
  if (moved) { search = ''; $('#search').value = ''; view = (touched > 1 || pools.length) && !needRoster ? { mode: 'home', unit: null } : { mode: 'units', unit: null }; }
  save(); render();
  const n = lines.length - workingIn.length;   // files, not notes
  if (fails.length) toast(`${n ? `${plural(n, 'file')} imported, ` : ''}${plural(fails.length, 'file')} couldn't be read: ${esc(fails[0])}${fails.length > 1 ? ' …' : ''}`, true);
  else if (n > pdfOut.lines.length) toast(`Imported ${plural(n, 'file')}${skipped ? ` · ${skipped} skipped` : ''}${view.mode === 'home' ? '.' : ': details on the Overview.'}`, false, 3500);   // a PDF alone keeps its own, fuller message
  else if (skipped) toast('Nothing imported.', false);
}

// "Working in" for a course, when the teacher hasn't picked it.
//  - No unit yet: the later of (a) the latest unit this course's Focus gradebooks have an IXL column for and (b) the
//    last unit of the unbroken run, from the first counted unit, that a quarter of the course's students have started;
//    failing both, the first counted unit. So a course with data always has one and nothing is assigned by guess.
//  - A unit set here (not picked on the class bar) moves forward when Focus gets an IXL column for a later unit.
//  - A unit the teacher picked (`curUnitTouched`) is never changed.
// A unit that was already copied to Focus but lies past the result keeps counting: it is marked Assigned, so an older
// save that ran on "whatever a quarter of the class has started" never silently drops a copied unit.
function defaultWorkingIn() {
  const set = []; state.settings.currentUnit = state.settings.currentUnit || { acc: null, on: null }; const touched = state.settings.curUnitTouched || {};
  const numOf = name => { const m = String(name).match(/^Unit\s+(\d+)/i); return m ? Number(m[1]) : 0; };
  ['acc', 'on'].forEach(p => { const skip = (state.settings.skipFirst || {})[p] || 0; let cur = state.settings.currentUnit[p];
    if (cur && cur <= skip) cur = state.settings.currentUnit[p] = null;   // the review-unit count was raised past it: it no longer names a unit that counts
    if (cur && touched[p]) return;
    const secs = state.order.map(k => state.sections[k]).filter(s => s.prep === p && s.skills && s.skills.length); if (!secs.length) return;
    let focus = 0; secs.filter(s => s.grades && !s.placeholder).forEach(s => { const o = openSec(s); ((o.grades && o.grades.assignments) || []).forEach(x => { const u = gbUnitFor(s, x); if (u && u.num > focus) focus = u.num; }); });
    if (focus <= skip) focus = 0;
    let hi = focus, why = 'focus';
    if (!cur) { const nums = [...new Set(secs.flatMap(s => s.skills.map(sk => numOf(sk.unit))))].filter(n => n > skip).sort((a, b) => a - b); if (!nums.length) return;
      let run = 0; for (const n of nums) { let seen = 0, all = 0; secs.forEach(s => { const idx = []; s.skills.forEach((sk, i) => { if (numOf(sk.unit) === n) idx.push(i); }); all += s.students.length; seen += startedShare(s, idx) * s.students.length; }); if (all && seen / all >= 0.25) run = n; else break; }
      if (run > hi) { hi = run; why = 'started'; }
      if (!hi) { hi = nums[0]; why = 'first'; } }
    else if (hi <= cur) return;   // set earlier by Tally and Focus has nothing later: leave it
    state.settings.currentUnit[p] = hi; const kept = [];
    secs.forEach(s => Object.keys(s.receipts || {}).forEach(name => { const n = numOf(name); if (n > hi && state.assigned[p][name] == null) { state.assigned[p][name] = true; kept.push(n); } }));
    resnapshotPrep(p); set.push({ prep: p, unit: hi, why, from: cur || null, kept: [...new Set(kept)].sort((a, b) => a - b) }); });
  return set;
}
const WI_WHY = { focus: 'the latest unit Focus has an IXL column for', started: 'a quarter of the course has started every unit up to it', first: 'the first unit that counts' };
// One sentence per course for the import card, the start-up note and the backup toast.
const wiText = x => `Working in ${x.from ? `moved from Unit ${x.from} to` : 'set to'} Unit ${x.unit}: ${WI_WHY[x.why]}${x.kept && x.kept.length ? `; Unit${x.kept.length > 1 ? 's' : ''} ${x.kept.join(', ')} ${x.kept.length > 1 ? 'were' : 'was'} already copied to Focus and still count${x.kept.length > 1 ? '' : 's'}` : ''}. Change it on the class bar.`;
// A note that stays: the same card on the Overview that reports an import (a toast is gone in seconds and never shows on the Board).
function noteWorkingIn(wi) { if (!wi.length) return; const prev = state.lastImport || { lines: [], fails: [], skipped: 0 }; const fresh = wi.map(x => ({ label: x.prep === 'acc' ? 'Accelerated' : 'On-level', wi: x.prep + ':' + x.unit, text: wiText(x), pool: null })); state.lastImport = { at: new Date().toISOString(), lines: [...prev.lines.filter(l => !fresh.some(f => f.label === l.label && l.wi)), ...fresh].slice(-20), fails: prev.fails || [], skipped: prev.skipped || 0 }; }

/* ---------- history snapshots (aggregates only: per-skill counts + per-student totals) ---------- */
// The students a class is measured on: roster-matched students when a roster exists, otherwise everyone in IXL minus ignored.
function population(sec) {
  const list = ixlList(sec); const ign = sec.ignored || {};
  if (rosterState(sec).count) { const ok = new Set(buildRows(sec).filter(r => r.status === 'ok' && r.ixl != null).map(r => r.ixl)); return list.filter(x => ok.has(x.i)); }
  return list.filter(x => !ign[x.key]);
}
// Counted skills of the units that are assigned right now (the basis every "at goal" total is measured on).
function assignedIdx(sec) { const out = []; unitsOf(sec).forEach(u => { if (u.assigned) out.push(...u.active); }); return out; }
// A snapshot keeps, per student: `per` = skills at goal in the assigned units (their own list, after per-student skips),
// and `pu` = the same per unit for EVERY unit, so movement can be read on whatever units are assigned later; `ua` = how
// many skills each unit counted, so a skip made between two snapshots is detected instead of read as a drop.
// Snapshots are re-taken whenever the basis changes (skips, goal), so the newest one always reflects the grid.
function snapshot(sec) {
  if (sec.placeholder) return;
  const t = sec.threshold, per = {}, pu = {}, ua = {}, own = {}; const list = ixlList(sec); const units = unitsOf(sec);   /* 15 Nov 2026 audit (IXL-13): `own` = a student's own counted total for a unit, kept only where it differs from `ua` */
  list.forEach(x => per[x.key] = 0);
  units.forEach(u => { const m = {}; ua[u.name] = u.active.length; list.forEach((x, si) => { let n = 0; const act = activeFor(sec, u, si); if (act.length !== u.active.length) (own[u.name] = own[u.name] || {})[x.key] = act.length; act.forEach(k => { const v = eff(sec, k, si); if (v != null && v >= t) n++; }); m[x.key] = n; if (u.assigned) per[x.key] += n; }); pu[u.name] = m; });
  const snap = { date: sec.date || localDayOf(sec.importedAt), at: sec.importedAt, thr: t, students: sec.students.length, per, pu, ua, own, best: !!state.settings.useBest };   /* 15 Nov 2026 audit (IXL-07): the best-score basis the snapshot was counted on */
  sec.history = (sec.history || []).filter(h => h.date !== snap.date).map(h => ({ date: h.date, at: h.at, thr: h.thr, students: h.students, per: h.per, pu: h.pu, ua: h.ua, ...(h.own ? { own: h.own } : {}), ...(h.best != null ? { best: h.best } : {}) }));
  sec.history.push(snap); sec.history.sort((a, b) => a.date.localeCompare(b.date));
  if (sec.history.length > 60) sec.history = sec.history.slice(-60);
}
// Every class of a course shares skips, so a skip re-snapshots all of them.
/* 15 Nov 2026 audit (IXL-07): best score on or off changes every count, so every class's newest snapshot is re-taken */
function setUseBest(v) { v = !!v; const was = !!state.settings.useBest; state.settings.useBest = v; if (v !== was) state.order.map(k => state.sections[k]).forEach(x => { if (x && !x.placeholder) snapshot(x); }); }
function resnapshotPrep(prep) { state.order.map(k => state.sections[k]).forEach(s => { if (s.prep === prep && !s.placeholder) snapshot(s); }); }
// Movement between two snapshots on the units assigned NOW. Returns per-student deltas for students in both, or a reason
// they can't be compared: 'thr' (goal changed), 'basis' (a unit's counted skills changed, or an older snapshot without
// per-unit counts). Reading both snapshots on today's assigned units means advancing "Working in" never resets the race.
// A snapshot's per-student totals on the units assigned now (older snapshots without per-unit counts fall back to their own total).
function snapTotals(sec, h) { if (!h.pu) return Object.values(h.per); const units = unitsOf(sec).filter(u => u.assigned); return Object.keys(h.per).map(key => units.reduce((a, u) => a + ((h.pu[u.name] || {})[key] || 0), 0)); }
function movement(sec, cur, prev, openOnly) {
  if (!cur || !prev) return null;
  if (prev.thr !== cur.thr) return { reason: 'thr' };
  if (prev.best != null && cur.best != null && prev.best !== cur.best) return { reason: 'basis' };   /* 15 Nov 2026 audit (IXL-07): best score switched between the two snapshots; snapshots saved without the field are read as before */
  const units = unitsOf(sec).filter(u => u.assigned && !(openOnly && unitClosed(sec, u)));
  if (!prev.pu || !cur.pu || units.some(u => !prev.pu[u.name] || !cur.pu[u.name] || (prev.ua || {})[u.name] !== (cur.ua || {})[u.name])) return { reason: 'basis' };
  const deltas = {};
  /* 15 Nov 2026 audit (IXL-13): a student whose own list changed between the two snapshots (a skill skipped just for them) isn't measured; snapshots saved before `own` existed are read as before */
  const ownOf = (h, u, key) => { const v = ((h.own || {})[u.name] || {})[key]; return v == null ? (h.ua || {})[u.name] : v; };
  const listChanged = key => !!(prev.own && cur.own) && units.some(u => ownOf(prev, u, key) !== ownOf(cur, u, key));
  Object.keys(cur.per).forEach(key => { if (prev.per[key] == null || listChanged(key)) return; let now = 0, before = 0; units.forEach(u => { now += cur.pu[u.name][key] || 0; before += prev.pu[u.name][key] || 0; }); deltas[key] = { d: now - before, now }; });
  return { reason: null, deltas };
}
// "Assigned" is defined once per prep: the union of units no class in that prep has hidden.
function assignedUnitsForPrep(prep) {
  const names = new Set();
  state.order.map(k => state.sections[k]).filter(s => s.prep === prep && !s.placeholder).forEach(s => unitsOf(s).forEach(u => { if (u.assigned) names.add(u.name); }));
  return names;
}
function leaderboardData() {
  const out = []; const assignedByPrep = { acc: assignedUnitsForPrep('acc'), on: assignedUnitsForPrep('on') };
  // One baseline date per prep: each class with two or more imports has a previous import (its latest snapshot before
  // its newest), and the baseline is the earliest of those, so it reaches back to the class whose previous import is
  // oldest. Each class then compares its newest snapshot with its latest snapshot on or before that date. A class whose
  // earlier imports all came after the baseline has nothing on or before it to start from: it is not measured this
  // week, ranks with the classes that have no baseline, and reads "joined the race after <baseline>" (CHT-09, 15 Nov 2026).
  const baseline = {};
  ['acc', 'on'].forEach(prep => {
    const dates = state.order.map(k => state.sections[k]).filter(s => s.prep === prep && !s.placeholder && s.history && s.history.length > 1)
      .map(s => { const cur = s.history[s.history.length - 1]; const prev = s.history.filter(h => h.date < cur.date).pop(); return prev ? prev.date : null; }).filter(Boolean);
    baseline[prep] = dates.length ? dates.sort()[0] : null;
  });
  for (const k of state.order) {
    const s = state.sections[k]; if (s.placeholder || !s.students.length) continue;
    const units = unitsOf(s); const t = s.threshold;
    const list = population(s); const n = list.length; if (!n) continue;
    const aUnits = units.filter(u => assignedByPrep[s.prep].has(u.name));
    let done = 0, possible = 0;
    aUnits.forEach(u => list.forEach(x => { const own = activeFor(s, u, x.i); possible += own.length; own.forEach(kk => { const v = eff(s, kk, x.i); if (v != null && v >= t) done++; }); }));
    const masteredAll = done;   // skills at goal on the assigned units (the same basis as "% complete")
    const cur = s.history[s.history.length - 1];
    const prev = cur && baseline[s.prep] ? s.history.filter(h => h.date <= baseline[s.prep] && h.date < cur.date).pop() : null;
    const joinedAfter = !prev && cur && baseline[s.prep] && s.history.some(h => h.date < cur.date) ? baseline[s.prep] : null;   // imported before, but only after the baseline
    let gain = null, active = null, movers = 0, measured = 0, thrChanged = false, basisChanged = false;
    const mv = movement(s, cur, prev);
    if (mv && mv.reason === 'thr') thrChanged = true;
    else if (mv && mv.reason === 'basis') basisChanged = true;
    else if (mv) { let g = 0, a = 0, m = 0; list.forEach(x => { const e = mv.deltas[x.key]; if (!e) return; m++; g += e.d; if (e.d > 0) a++; }); if (m) { gain = g / m; active = a / m; movers = a; measured = m; } }
    out.push({ key: k, prep: s.prep, name: s.label, label: s.label, students: n, assignedUnits: aUnits.map(u => u.short), assignedSkills: aUnits.reduce((a, u) => a + u.active.length, 0), done, possible, doneEach: done / n,
      completion: possible ? done / possible : 0, masteredAll, gain, active, movers, measured, thrChanged, basisChanged, prevDate: prev ? prev.date : null, joinedAfter, date: s.date });
  }
  // The race is MOVEMENT: the share of the class that reached at least one more skill since the league's baseline,
  // with average skills gained as the tiebreak and completion after that. Reaching the goal and stopping earns nothing
  // next week, a class that starts behind can win, and one student can't swing it. Competition ranking (1, 1, 3) on ties.
  // Classes with no baseline yet (first week, joined after the baseline, or the goal changed) rank by completion below the classes with movement.
  // The furthest-along class in each league is tagged so steady progress is still seen.
  ['acc', 'on'].forEach(p => {
    const rows = out.filter(r => r.prep === p); if (!rows.length) return;
    const rd = x => Math.round(x * 100), r10 = x => Math.round((x || 0) * 10);
    const key = r => r.active == null ? [-1, 0, rd(r.completion)] : [rd(r.active), r10(r.gain), rd(r.completion)];
    const cmp = (a, b) => { const ka = key(a), kb = key(b); for (let i = 0; i < 3; i++) if (ka[i] !== kb[i]) return kb[i] - ka[i]; return 0; };
    rows.sort(cmp);
    rows.forEach(r => { r.rank = 1 + rows.filter(x => cmp(x, r) < 0).length; r.tied = rows.some(x => x !== r && cmp(x, r) === 0); r.lead = false; });
    if (rows.length > 1) { const top = Math.max(...rows.map(r => rd(r.completion))); if (top > 0) rows.forEach(r => { if (rd(r.completion) === top) r.lead = true; }); }
  });
  out.sort((a, b) => (a.prep > b.prep ? 1 : a.prep < b.prep ? -1 : 0) || a.rank - b.rank);
  return out;
}
const FMT_MD = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }); const fmtDateCache = new Map();
const fmtDate = d => { if (!d) return ''; let v = fmtDateCache.get(d); if (v == null) { const [y, m, dd] = d.split('-').map(Number); v = FMT_MD.format(new Date(y, m - 1, dd)); fmtDateCache.set(d, v); } return v; };
const fmtTime = iso => { if (!iso) return ''; const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); };
// Age of a yyyy-mm-dd date (or ISO stamp) in whole days, as of today — local calendar days, so "yesterday" is right at 8 am.
// The local calendar day of an ISO timestamp (a backup saved at 9 pm is "today", not tomorrow's UTC date).
const localDay = iso => { const d = new Date(iso); return isNaN(d) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const ageDays = d => { if (!d) return null; const [y, m, dd] = String(d).slice(0, 10).split('-').map(Number); const then = new Date(y, m - 1, dd); const now = new Date(); const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()); return Math.max(0, Math.round((today - then) / 86400000)); };
const ageText = d => { const n = ageDays(d); if (n == null) return ''; if (n === 0) return 'today'; if (n === 1) return 'yesterday'; if (n < 14) return n + ' days ago'; if (n < 60) return Math.round(n / 7) + ' weeks ago'; return Math.round(n / 30) + ' months ago'; };
// The date a class's IXL data is from: the export date in the file name, else the day it was imported.
const dataDate = s => s.date || (s.importedAt ? localDayOf(s.importedAt) : null);
const REMIND = [0, 7, 14, 30];
function overdue(s) { const r = state.settings.remindDays; if (!r) return null; const n = ageDays(dataDate(s)); return n != null && n > r ? n : null; }
function lbMarkup(data, focus) {
  if (focus === 'acc' || focus === 'on') data = data.filter(r => r.prep === focus);
  if (!data.length) return `<div class="lbEmpty">Import at least one class to start the race.</div>`;
  const pct = x => Math.round(x * 100);
  const asOf = data.map(r => r.date);   // every class's export date: the line gives both ends when they differ (CHT-13)
  const signed = x0 => { const x = tenth(x0); return (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(1); };
  // "% of class moved up" is the headline, but a 1- or 2-student remainder would point at those students, so the
  // number is shown only when everyone moved or at least three didn't; otherwise it reads "nearly all".
  const headline = r => {
    if (r.active == null) return `${pct(r.completion)}<small>% complete</small>`;
    const rest = r.measured - r.movers;
    if (r.active === 1) return `100<small>% moved up</small>`;
    if (rest < 3 && r.movers > 0) return `<span class="lbWord">nearly all</span><small>moved up</small>`;
    return `${pct(r.active)}<small>% moved up</small>`;
  };
  const leagues = [['acc', 'Accelerated'], ['on', 'On-level']].map(([p, name]) => ({ p, name, rows: data.filter(r => r.prep === p) })).filter(l => l.rows.length);
  const multi = leagues.length > 1;
  // Under a league heading the course in the class's name is said twice; the board has room for one.
  const shortName = r => multi ? String(r.name).replace(/\s*·\s*(Accelerated|On-level)$/i, '') : r.name;
  // One card is read from the back of the room: place, name, a bar with what it measures, one line, one number.
  const card = (r, showTrophy) => `<div class="lbCard r${Math.min(r.rank, 3)}" style="--cc:${classColor(state.sections[r.key])}">
      <div class="lbRank">${showTrophy ? '<svg class="trophy" viewBox="0 0 24 24" aria-label="first place"><path d="M7 3h10v3a5 5 0 0 1-10 0V3z"/><path d="M17 5h3v2a4 4 0 0 1-4 4M7 5H4v2a4 4 0 0 0 4 4"/><path d="M12 11v4M8 21h8M9 21v-3h6v3"/></svg>' : r.rank}</div>
      <div class="lbMain">
        <div class="lbName">${esc(shortName(r))}${r.tied ? ' <span class="lbTie">tied</span>' : ''}${r.lead ? ' <span class="lbTie lead">furthest along</span>' : ''}</div>
        <div class="lbBarRow" title="${r.done.toLocaleString()} of ${r.possible.toLocaleString()} skill-points · ${plural(r.students, 'student')}"><div class="lbBarWrap"><div class="lbBar" style="--w:${pct(r.completion)}%"></div></div>${r.active == null ? '' : `<span class="lbDone">${pct(r.completion)}% complete</span>`}</div>
        <div class="lbLine ${r.gain != null && !r.thrChanged && !r.basisChanged ? 'gain' : ''}">${r.thrChanged ? 'goal changed, so a fresh start this week' : r.basisChanged ? 'skills counted changed, so a fresh start this week' : r.gain != null ? `${signed(r.gain)} skills per student since ${fmtDate(r.prevDate)}` : r.joinedAfter ? `joined the race after ${fmtDate(r.joinedAfter)}` : 'first week in the race'}</div>
      </div>
      <div class="lbPct">${headline(r)}</div>
    </div>`;
  const rowsMax = Math.max(1, ...leagues.map(l => l.rows.length));
  const league = l => {
    const clear = l.rows.length > 1 && !l.rows[0].tied;
    const au = l.rows[0].assignedUnits;
    return `<section class="lbLeague">${multi ? `<div class="lbLeagueHead"><span class="lbLeagueName">${l.name}</span><span class="lbBasis">${au.length ? 'counting ' + esc(unitSpan(au)) : 'nothing assigned yet'}</span></div>` : ''}
      <div class="lbList">${l.rows.map(r => card(r, clear && r.rank === 1)).join('')}</div>
    </section>`;
  };
  const one = !multi && leagues[0] ? leagues[0].rows[0].assignedUnits : null;
  return `${boardHead('Race', [one ? (one.length ? 'counting ' + unitSpan(one) : 'nothing assigned yet') : '', asOfLine(asOf)])}
    <div class="lbLeagues ${multi ? 'two' : ''}" style="--rows:${rowsMax}">${leagues.map(league).join('')}</div>`;
}
const LB_CSS = `
.lbCard{border-left:8px solid var(--cc,transparent)}.labRow{border-left:8px solid var(--cc,transparent)}
/* The board (Race and Data Lab) is read from the back of a room: one unit, --bu, sized so that a 1920×1080 panel gets
   19 px and everything is a multiple of it: what a class reads (names, numbers, the lines under them) is 1.3 bu or more
   (25 px there, 18 px on a laptop); tags and stat labels are about 1 bu. */
.lbWrap{--bu0:clamp(11px,min(1vw,1.7778vh),40px);--bu:var(--bu0)}
.lbLeagues:not(.two){--bu:calc(var(--bu0)*1.3)}   /* one league has the whole width: its cards are a third larger */
.lbWrap{--padB:calc(var(--barH,80px) + 16px);min-height:100%;display:flex;flex-direction:column;gap:calc(var(--bu)*.85);padding:calc(var(--bu)*1.1) calc(var(--bu)*1.6) var(--padB);max-width:min(96vw,2600px);margin:0 auto;width:100%}
.lbHead{display:flex;flex-direction:column;gap:calc(var(--bu)*.2)}
.lbTitle{margin:0;font-weight:var(--w-heavy);font-size:calc(var(--bu)*2.5);color:var(--navy);line-height:1.15}
.lbSub{margin:0;font-weight:var(--w-med);color:var(--ink-soft);font-size:calc(var(--bu)*1.3);line-height:1.3}
.lbLeagues{flex:1;display:flex;flex-direction:column;gap:calc(var(--bu)*1)}
.lbLeagues.two{display:grid;grid-template-columns:1fr 1fr;gap:calc(var(--bu)*1.2);align-items:stretch}
.lbLeague{display:flex;flex-direction:column;gap:calc(var(--bu)*.65);min-height:0;flex:1}
.lbLeagueHead{display:flex;align-items:center;gap:calc(var(--bu)*.7);flex-wrap:wrap}
.lbLeagueName{font-weight:var(--w-black);letter-spacing:.1em;text-transform:uppercase;color:var(--white);background:var(--teal);border-radius:var(--r-pill);padding:.3em .9em;font-size:calc(var(--bu)*1.3)}
.lbBasis{font-weight:var(--w-bold);color:var(--teal);font-size:calc(var(--bu)*1.3)}
/* every league uses the same rows, so cards line up across leagues and fill the height (up to a sensible card) */
.lbList{flex:1;display:grid;grid-template-rows:repeat(var(--rows,1),minmax(min-content,1fr));gap:calc(var(--bu)*.75);max-height:calc(var(--rows,1)*var(--bu)*13.5)}
.lbCard{display:grid;grid-template-columns:calc(var(--bu)*3.4) 1fr auto;gap:calc(var(--bu)*1);align-items:center;background:var(--white);border-radius:calc(var(--bu)*1.1);box-shadow:var(--shadow-2);padding:calc(var(--bu)*.8) calc(var(--bu)*1.4) calc(var(--bu)*.8) calc(var(--bu)*.8);min-width:0}
.lbCard.r1{box-shadow:0 0 0 3px var(--turq),var(--shadow-2)}   /* place is the numeral and the ring, not a tint on second */
.lbRank{font-weight:var(--w-black);font-size:calc(var(--bu)*2.8);text-align:center;color:var(--navy)}
.lbMain{min-width:0}
.lbName{font-weight:var(--w-black);font-size:calc(var(--bu)*2.3);line-height:1.1;color:var(--navy);margin-bottom:.3em;overflow-wrap:anywhere}
.lbBarRow{display:flex;align-items:center;gap:calc(var(--bu)*.8)}
.lbBarWrap{flex:1;height:calc(var(--bu)*.85);border-radius:var(--r-pill);background:rgba(22,33,58,.12);overflow:hidden}
.lbBar{height:100%;width:0;border-radius:var(--r-pill);background:var(--navy);animation:lbGrow 1.2s cubic-bezier(.2,.8,.2,1) forwards}
.lbDone{font-weight:var(--w-heavy);font-size:calc(var(--bu)*1.35);color:var(--navy);white-space:nowrap}
.lbLine{font-weight:var(--w-bold);font-size:calc(var(--bu)*1.35);color:var(--ink-soft);margin-top:.3em}.lbLine.gain{color:var(--teal)}
.lbPct{font-weight:var(--w-black);font-size:calc(var(--bu)*5);line-height:1;color:var(--navy);text-align:right;padding-left:calc(var(--bu)*1.4);border-left:1px solid var(--grid);align-self:stretch;display:flex;flex-direction:column;justify-content:center}
.lbPct small{display:block;font-size:calc(var(--bu)*1.3);font-weight:var(--w-black);letter-spacing:.04em;text-transform:uppercase;color:var(--ink-soft);text-align:right;margin-top:.15em}
.lbPct .lbWord{font-size:.5em;letter-spacing:.01em}
.lbTie{display:inline-block;vertical-align:middle;font-size:calc(var(--bu)*1.1);font-weight:var(--w-black);letter-spacing:.08em;text-transform:uppercase;background:var(--paleturq);color:var(--teal);border-radius:var(--r-pill);padding:.2em .7em;margin-left:.5em}
.lbTie.lead{background:var(--navy);color:var(--turq)}
.trophy{width:1em;height:1em;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;display:block;margin:0 auto}
.lbLeagues.two .lbName{font-size:calc(var(--bu)*2.1)}
.lbLeagues.two .lbPct{font-size:calc(var(--bu)*4.4)}
@keyframes lbGrow{to{width:var(--w)}}
.lbEmpty{padding:60px;text-align:center;font-weight:var(--w-bold);color:var(--teal);font-size:calc(var(--bu)*1.4)}
@media (max-width:1000px){.lbWrap{--bu0:clamp(12px,1.9vw,24px)}.lbLeagues:not(.two){--bu:var(--bu0)}.lbLeagues.two{grid-template-columns:1fr}.lbLeagues{flex:none}.lbList{flex:none;grid-template-rows:none;grid-auto-rows:min-content;max-height:none}}
@media (prefers-reduced-motion:reduce){.lbBar{animation:none;width:var(--w)}}
@media (max-width:700px){.lbCard{grid-template-columns:48px 1fr;padding:14px}.lbPct{grid-column:2;justify-self:end}}
`;

/* ---------- Data Lab: anonymous class distributions (box plots, dot plots, five-number summaries) ---------- */
function stats(vals) {
  const v = vals.filter(x => x != null).map(Number).filter(Number.isFinite).sort((a, b) => a - b); const n = v.length;
  if (!n) return null;
  const med = a => { const m = a.length; return m % 2 ? a[(m - 1) / 2] : (a[m / 2 - 1] + a[m / 2]) / 2; };
  const half = Math.floor(n / 2);
  const lower = v.slice(0, half), upper = v.slice(n % 2 ? half + 1 : half);   // middle value excluded when n is odd (the middle-school method)
  const q1 = n > 1 ? med(lower) : v[0], q3 = n > 1 ? med(upper) : v[0], median = med(v);
  const iqr = q3 - q1, lo = q1 - 1.5 * iqr, hi = q3 + 1.5 * iqr;
  const mean = v.reduce((a, b) => a + b, 0) / n;
  const mad = v.reduce((a, b) => a + Math.abs(b - mean), 0) / n;
  // With an IQR of 0 or 1 (scores bunched on a few values) the 1.5 × IQR fences sit on top of the box and would flag
  // a third of the class, so the rule is switched off: no outliers, whiskers run min to max, and the row says why.
  const bunched = iqr <= 1;
  const outliers = bunched ? [] : v.filter(x => x < lo || x > hi); const inside = bunched ? v : v.filter(x => x >= lo && x <= hi);
  const wLo = inside.length ? inside[0] : v[0], wHi = inside.length ? inside[inside.length - 1] : v[n - 1];
  // shape: the mean-vs-median rule first, then pile-ups and gaps read from the picture
  const counts = {}; v.forEach(x => counts[x] = (counts[x] || 0) + 1);
  const modeCount = Math.max(...Object.values(counts)); const modes = Object.keys(counts).filter(k => counts[k] === modeCount).map(Number);
  const range = v[n - 1] - v[0]; const lTail = q1 - v[0], rTail = v[n - 1] - q3;
  const parts = [];
  if (range === 0) parts.push('every value is the same');
  else {
    // Shape follows the rule 7th graders learn — mean above the median → skewed right, below → skewed left, about the
    // same → roughly symmetric — with the tails as the picture clue, and an honest note when the two disagree.
    const tail = rTail > 1.5 * lTail + 0.5 ? 'right' : lTail > 1.5 * rTail + 0.5 ? 'left' : 'even';
    const diff = mean - median; const tol = Math.max(0.25, range * 0.04);
    const rule = Math.abs(diff) <= tol ? 'even' : diff > 0 ? 'right' : 'left';
    let gap = 0, gapAt = null; for (let i = 1; i < n; i++) { const g = v[i] - v[i - 1]; if (g > gap) { gap = g; gapAt = [v[i - 1], v[i]]; } }
    const clusters = gap >= Math.max(range * 0.25, 2) && v.filter(x => x <= gapAt[0]).length >= 2 && v.filter(x => x >= gapAt[1]).length >= 2;
    // two clusters make "skewed" the wrong word — say what the picture shows and where the mean sits instead
    if (clusters) parts.push(`two clusters with a gap between ${gapAt[0]} and ${gapAt[1]} · mean ${rule === 'even' ? '≈' : rule === 'right' ? 'above' : 'below'} median`);
    else if (rule === 'even') parts.push(tail === 'even' ? 'roughly symmetric (mean ≈ median, tails about even)' : `roughly symmetric by the rule (mean ≈ median), though the ${tail} tail is longer`);
    else parts.push(`skewed ${rule} (mean ${rule === 'right' ? 'above' : 'below'} median${tail === rule ? `, longer tail to the ${rule}` : tail === 'even' ? '; tails look about even' : `; the picture's longer tail is to the ${tail}`})`);
    if (modeCount / n >= 0.4 && modes.length === 1) parts.push(modes[0] === v[n - 1] ? 'a pile-up at the top' : modes[0] === v[0] ? 'a pile-up at the bottom' : 'a big cluster at ' + modes[0]);
  }
  const shape = parts.join(' · ');
  return { n, min: v[0], max: v[n - 1], q1, median, q3, iqr, bunched, mean, mad, range, outliers, wLo, wHi, shape, mode: modes.length === n ? null : modes, modeCount, values: v };
}
function labDatasets(prep) {
  const secs = state.order.map(k => state.sections[k]).filter(s => s.prep === prep && !s.placeholder && s.students.length);
  const groups = [];
  const add = (group, id, label) => { let g = groups.find(x => x.group === group); if (!g) { g = { group, items: [] }; groups.push(g); } if (!g.items.some(x => x.id === id)) g.items.push({ id, label }); };
  // IXL units in two groups (Croix, 4 Nov 2026: "students should be finished with their unit 5 ixls by Thurs … but I
  // don't have it in the grade book yet. Id still like to display the classes progress"): the units Focus has a column
  // for, then the ones it doesn't yet. Every one of them is Tally's own count, so both work in every graph.
  const inFocus = new Set(); secs.forEach(s => (s.grades ? s.grades.assignments : []).forEach(a => { const u = gbUnitFor(s, a); if (u) inFocus.add(u.name); }));
  const anyGb = secs.some(s => s.grades && s.grades.assignments.length);
  const IXL_IN = 'IXL units in Focus (points)', IXL_NOT = anyGb ? 'IXL units not in Focus yet (points)' : 'IXL units (points)';   // no gradebook in Tally: no unit is waiting for Focus
  const units = []; secs.forEach(s => unitsOf(s).forEach(u => { if (!u.hidden && u.total && !units.some(x => x.name === u.name)) units.push(u); }));
  units.filter(u => inFocus.has(u.name)).forEach(u => add(IXL_IN, 'unit:' + u.name, u.short + (u.title ? ' · ' + u.title : '')));
  /* The whole grading period on one data set (Croix, 15 Nov 2026: "an option on the board to show all ixls for the
     current grading period on one pie for each class"): every unit assigned in the quarter the classes are in
     (openUnits), each student's skills at goal on them. As a circle graph it is one pie a class of every skill for
     every student: at goal, below goal, not started. The id stays the same from quarter to quarter, so the choice
     carries over when the quarter changes. */
  if (units.length) add(inFocus.size ? IXL_IN : IXL_NOT, 'ixl:quarter', Q_NAMES[liveQ() - 1] + ' IXL · skills at goal');
  add(inFocus.size ? IXL_IN : IXL_NOT, 'unit:__all__', 'All assigned units · skills at goal');
  units.filter(u => !inFocus.has(u.name)).forEach(u => add(IXL_NOT, 'unit:' + u.name, u.short + (u.title ? ' · ' + u.title : '')));
  if (secs.some(hasOpenGrades)) add('Focus course grade', 'grade:course', 'Course grade · ' + Q_NAMES[liveQ() - 1]);
  secs.forEach(s => { const cats = {}; (s.grades ? s.grades.assignments : []).forEach(a => { cats[catOf(s.prep, a.name, a)] = 1; }); Object.keys(cats).sort().forEach(c => (s.grades.assignments.filter(a => catOf(s.prep, a.name, a) === c)).forEach(a => add(c, 'gb:' + a.name, a.name))); });
  state.custom.filter(c => c.prep === prep).forEach(c => add('Our own data', 'custom:' + c.id, c.label));
  secs.forEach(s => unitsOf(s).forEach(u => { if (!u.hidden) u.idx.forEach(k => { const sk = s.skills[k]; add('IXL skills (SmartScore), ' + u.short, 'skill:' + skillKey(sk), u.short + ' · ' + sk.name); }); }));
  const list = groups.flatMap(g => g.items);
  return { secs, list, groups };
}
function labSeries(prep, id, forcePct) {
  const { secs } = labDatasets(prep);
  return secs.map(s => {
    const list = population(s); const aUnits = unitsOf(s).filter(u => u.assigned);
    let vals, max, missing = 0, excused = 0, unit = 'points', grade = false, cells, qUnits, each;
    if (id === 'ixl:quarter') {   // the quarter's units: skills at goal per student, and every (student, skill) by where it stands
      const qU = openUnits(s); if (!qU.length) return null; const t = s.threshold; cells = { at: 0, below: 0, none: 0 }; const own = [];
      vals = list.map(x => { let pts = 0, n = 0; qU.forEach(u => activeFor(s, u, x.i).forEach(k => { n++; const v = eff(s, k, x.i); if (v == null) cells.none++; else if (v >= t) { cells.at++; pts++; } else cells.below++; })); own.push(n); return pts; });
      max = qU.reduce((m, u) => m + u.total, 0); unit = 'skills at goal'; qUnits = qU.map(u => u.short); each = own.length && own.every(n => n === own[0]) ? own[0] : null; }
    else if (id === 'unit:__all__') { vals = list.map(x => aUnits.reduce((m, u) => m + points(s, u, x.i), 0)); max = aUnits.reduce((m, u) => m + u.total, 0); unit = 'skills at goal'; }
    else if (id.startsWith('unit:')) { const u = unitsOf(s).find(u => u.name === id.slice(5)); if (!u) return null; vals = list.map(x => points(s, u, x.i)); max = u.total; }
    else if (id.startsWith('skill:')) { const k = s.skills.findIndex(sk => skillKey(sk) === id.slice(6)); if (k < 0) return null; vals = list.map(x => eff(s, k, x.i)); missing = vals.filter(v => v == null).length; max = 100; unit = 'SmartScore'; }
    else if (id.startsWith('custom:')) { const c = state.custom.find(c => c.id === id.slice(7)); const vv = c && c.values[s.key]; if (!vv || !vv.length) return null; vals = vv.slice(); max = Math.max(...vv, 1); unit = c.unit || 'value'; }
    else if (id.startsWith('gb:')) { const a = s.grades && s.grades.assignments.find(a => a.name === id.slice(3)); if (!a) return null; vals = a.values; missing = a.missing; excused = a.excused || 0; max = a.max || Math.max(...vals.filter(v => v != null), 1); unit = a.percent ? 'percent' : a.max ? 'points out of ' + a.max : 'score'; }
    // The open quarter's course grade, as Focus rounds it — so a class's average here is the "Focus average" on its Overview card.
    else if (id === 'grade:course') { if (Array.isArray(s.boardGrades)) { vals = s.boardGrades.slice(); } else { const o = openSec(s); if (!o || !o.grades || !o.grades.assignments.length) return null; vals = gradeAll(o).map(r => r && r.rounded != null ? r.rounded : null); } missing = vals.filter(v => v == null).length; max = 100; unit = 'course grade'; grade = true; }   // a Board file carries the grades as one shuffled list
    else return null;
    let pct = grade;   // a course grade is a percent already
    if (!grade && (forcePct || state.settings.labPct) && max > 0 && unit !== 'SmartScore') { vals = vals.map(v => v == null ? null : roundPct(v / max * 100));   /* round 2: half up with the grade engine's slack, so 23 of 40 is 58 */ unit = '% of ' + unit; max = 100; pct = true; }   // percent of the maximum, whole numbers
    const st = stats(vals) || { n: 0 };
    return { name: s.team || s.label, st, max, missing, excused, unit, total: vals.length, kind: grade ? 'gb' : id.split(':')[0], values: vals, thr: s.threshold, sec: s, pct, grade, cells, qUnits, each };
  }).filter(Boolean);
}
/* 15 Nov 2026 audit (CHT-14): a value with at most two decimals (a median or quartile of data in tenths, 2.25) is shown exactly; anything finer to the nearest tenth, half up (HLT-03). Whole-number data (the % view) shows as before. */
const fmtN = x => Number.isInteger(x) ? String(x) : Math.abs(x * 100 - Math.round(x * 100)) < 1e-6 ? String(+x.toFixed(2)) : fmt1(x);
function boxSVG(st, scale, w, o) {
  const U = o.pct ? '%' : '';
  // horizontal box plot above an optional dot plot, on a shared scale
  const L = 14, R = 30, X = v => L + (w - L - R) * (scale ? v / scale : 0);
  const counts = {}; st.values.forEach(v => counts[v] = (counts[v] || 0) + 1);
  const maxStack = Math.max(1, o.stack || 0, ...Object.values(counts));
  const spacing = (w - L - R) / Math.max(scale, 1);
  let r = Math.min(5, Math.max(2.5, spacing / 2.2)); let rowH = r * 2 + 1;
  if (o.dots && maxStack * rowH > 150) { rowH = 150 / maxStack; r = Math.max(1.5, rowH / 2 - 0.5); }
  const boxY = 26, bh = 34, dotsTop = boxY + bh + 24, dotsH = o.dots ? maxStack * rowH + 4 : 0, axisY = dotsTop + dotsH + 16, H = axisY + 6;
  const dotBase = dotsTop + dotsH - r - 2;
  let h = `<svg class="labSvg" viewBox="0 0 ${w} ${H}" role="img" aria-label="Box plot${o.dots ? ' and dot plot' : ''}">`;
  const step = scale > 40 ? 10 : scale > 16 ? 5 : scale > 8 ? 2 : 1;
  const ticks = []; for (let t = 0; t < scale; t += step) ticks.push(t); ticks.push(scale);
  if (ticks.length > 1 && (scale - ticks[ticks.length - 2]) * spacing < 22) ticks.splice(ticks.length - 2, 1);
  ticks.forEach(t => { h += `<line x1="${X(t)}" y1="8" x2="${X(t)}" y2="${axisY - 12}" class="labTick"/><text x="${X(t)}" y="${axisY}" class="labTickTxt">${t}</text>`; });
  const mid = boxY + bh / 2;
  const wLo = o.tukey ? st.wLo : st.min, wHi = o.tukey ? st.wHi : st.max;
  h += `<line x1="${X(wLo)}" y1="${mid}" x2="${X(st.q1)}" y2="${mid}" class="labWhisk"/><line x1="${X(st.q3)}" y1="${mid}" x2="${X(wHi)}" y2="${mid}" class="labWhisk"/>`;
  h += `<line x1="${X(wLo)}" y1="${boxY + 6}" x2="${X(wLo)}" y2="${boxY + bh - 6}" class="labWhisk"/><line x1="${X(wHi)}" y1="${boxY + 6}" x2="${X(wHi)}" y2="${boxY + bh - 6}" class="labWhisk"/>`;
  h += `<rect x="${X(st.q1)}" y="${boxY}" width="${Math.max(X(st.q3) - X(st.q1), 2)}" height="${bh}" rx="4" class="labBox"><title>Q1 ${fmtN(st.q1)}${U} · median ${fmtN(st.median)}${U} · Q3 ${fmtN(st.q3)}${U} · IQR ${fmtN(st.iqr)}${U}</title></rect>`;
  h += `<line x1="${X(st.median)}" y1="${boxY}" x2="${X(st.median)}" y2="${boxY + bh}" class="labMed"><title>Median ${fmtN(st.median)}${U}</title></line>`;
  if (o.mean) h += `<line x1="${X(st.mean)}" y1="${mid}" x2="${X(st.mean)}" y2="${axisY - 12}" class="labMeanLine"/><g transform="translate(${X(st.mean)},${mid}) rotate(45)"><rect x="-6" y="-6" width="12" height="12" class="labMean"><title>Mean ${fmt1(st.mean)}${U}</title></rect></g>`;
  if (o.tukey) st.outliers.forEach(o2 => { h += `<circle cx="${X(o2)}" cy="${mid}" r="6" class="labOut"><title>Outlier ${fmtN(o2)}${U}</title></circle>`; });
  if (o.dots) Object.entries(counts).forEach(([v, c]) => { for (let i = 0; i < c; i++) h += `<circle cx="${X(+v)}" cy="${dotBase - i * rowH}" r="${r}" class="labDot"><title>${fmtN(+v)} · ${c} student${c > 1 ? 's' : ''}</title></circle>`; });
  if (o.stats) h += `<text x="${X(st.median)}" y="${boxY - 7}" class="labLbl mid">median = ${fmtN(st.median)}${U}</text><text x="${X(st.q1) - 4}" y="${boxY + bh + 15}" class="labLbl end">Q1 = ${fmtN(st.q1)}${U}</text><text x="${X(st.q3) + 4}" y="${boxY + bh + 15}" class="labLbl">Q3 = ${fmtN(st.q3)}${U}</text>`;
  return h + `</svg>`;
}
const MIN_N = 5;
// The sorted values, split the way students find quartiles by hand: lower half · (middle value) · upper half,
// with the median of each half highlighted. Outliers get a ring when the outlier rule is on.
function valuesMarkup(st, tukey, pct) {
  const v = st.values, n = v.length, half = Math.floor(n / 2);
  const lower = v.slice(0, half), mid = n % 2 ? [v[half]] : [], upper = v.slice(n % 2 ? half + 1 : half);
  const medIdx = a => { const m = a.length; return m % 2 ? [(m - 1) / 2] : [m / 2 - 1, m / 2]; };
  const chip = (x, cls) => `<span class="${cls}${tukey && st.outliers.includes(x) ? ' out' : ''}">${fmtN(x)}${pct ? '%' : ''}</span>`;
  const group = (arr, cls, label) => arr.length ? `<div class="labHalf"><div class="labChips">${arr.map((x, i) => chip(x, medIdx(arr).includes(i) ? 'q' : '')).join('')}</div><small>${label}</small></div>` : '';
  return `<div class="labValues">
    ${group(lower, 'q', `lower half · median = Q1 = ${fmtN(st.q1)}${pct ? '%' : ''}`)}
    ${mid.length ? `<div class="labHalf mid"><div class="labChips">${chip(mid[0], 'm')}</div><small>middle value = median</small></div>` : `<div class="labHalf mid"><div class="labChips"><span class="m gap">${fmtN(st.median)}${pct ? '%' : ''}</span></div><small>median = mean of the two middle values</small></div>`}
    ${group(upper, 'q', `upper half · median = Q3 = ${fmtN(st.q3)}${pct ? '%' : ''}`)}
  </div>`;
}
// One class's plot in the chosen form. Box plots keep their own drawing (whiskers, outliers, dots); the rest use charts.js.
function labPlot(kind, x, scale, id, o) {
  const vals = x.values.filter(v => v != null); const max = Math.max(scale, 1);
  if (x.kind === 'gb' && !o.full && !FOCUS_KINDS.includes(kind)) return `<div class="labNotYet">Focus scores are shown as a box plot, histogram, circle graph, line graph or class averages only.</div>`;
  const mk = { stack: o.stack, top: o.top, share: o.share, ints: o.ints, ...(o.avg ? { mean: x.st.mean, meanLabel: 'Average ' + fmtAvg(x) } : {}) };
  if (kind === 'dots') return chartDots(vals, max, mk);
  if (kind === 'hist') return chartHist(vals, max, o.bin || 0, mk);
  if (kind === 'stem') return chartStem(vals, max);
  if (kind === 'bar') return chartFreq(vals, max, mk);
  if (kind === 'circle') return chartCircle(pieParts(x));
  return boxSVG(x.st, scale, CW(800), o);
}
// A row's circle-graph slices: at goal / below / not started for a skill, letter grades for Focus scores, else four
// quarters of the maximum, red to green. `chip` is the short name under a pie in the grid, beside its count.
function pieParts(x, total) {   // total: one maximum for every pie drawn together (our own data, round 2), so each is quarters of the same thing
  const vals = x.values.filter(v => v != null);
  if (x.cells) { const goals = [...new Set(x.thrs || [x.thr])];   // the quarter's IXL: slices count skills (each student's own list), not students
    return [{ label: goals.length === 1 ? 'At goal (' + goals[0] + '+)' : 'At goal (each class\'s goal)', chip: 'At goal', value: x.cells.at, color: QUARTER_COLORS[3] }, { label: 'Below goal', chip: 'Below', value: x.cells.below, color: QUARTER_COLORS[1] }, { label: 'Not started', chip: 'Not started', value: x.cells.none, color: NEUTRAL_FILL }]; }
  if (x.kind === 'skill') { let at = 0, below = 0; x.values.forEach((v, i) => { if (v == null) return; if (v >= (x.thrs ? x.thrs[i] : x.thr)) at++; else below++; }); const goals = [...new Set(x.thrs || [x.thr])];
    return [{ label: goals.length === 1 ? 'At goal (' + goals[0] + '+)' : 'At goal (each class\'s goal)', chip: 'At goal', value: at, color: QUARTER_COLORS[3] }, { label: 'Below goal', chip: 'Below', value: below, color: QUARTER_COLORS[1] }, { label: 'Not started', chip: 'Not started', value: x.missing, color: NEUTRAL_FILL }]; }
  if (x.kind === 'gb' && x.max) { const b = { A: 0, B: 0, C: 0, D: 0, F: 0 }; vals.forEach(v => b[letterOf(Math.round(v / x.max * 100))]++); return ['A', 'B', 'C', 'D', 'F'].map(k => ({ label: k, short: k, chip: k, value: b[k], color: LETTER_COLORS[k] })); }
  const m = total || x.max || 1; const q = [0, 0, 0, 0]; vals.forEach(v => q[Math.max(0, Math.min(3, Math.floor(v / m * 4)))]++); const low = Math.min(0, Math.floor(Math.min(0, ...vals)));   /* 15 Nov 2026 audit (CHT-06): a value below 0 is in the first slice, not dropped, and that slice's range says so */
  if (x.pct) return [0, 1, 2, 3].map(i => ({ label: ['Under 25%', '25–49%', '50–74%', '75–100%'][i], chip: ['0–24%', '25–49%', '50–74%', '75–100%'][i], value: q[i], color: QUARTER_COLORS[i] }));
  // Quarter i holds whole-number scores from ceil(m·i/4) up to the next quarter's start, so no score sits in two ranges.
  /* data with decimals (CHT-06, round 2): each slice is labelled by its real edges, "1.175 to under 2.35", so it names every value in it */
  if (vals.some(v => !Number.isInteger(v)) || !Number.isInteger(m)) { const f = e => String(+e.toFixed(4)); const e = i => i ? m * i / 4 : Math.min(0, ...vals); const rd = i => i === 3 ? `${f(e(3))} to ${f(m)}` : `${f(e(i))} to under ${f(m * (i + 1) / 4)}`;
    return [0, 1, 2, 3].map(i => ({ label: `${['Under a quarter', 'A quarter to half', 'Half to three quarters', 'Three quarters or more'][i]} (${rd(i)} of ${f(m)})`, chip: rd(i), value: q[i], color: QUARTER_COLORS[i] })); }
  const edge = i => Math.ceil(m * i / 4); const rng = i => { const lo = i ? edge(i) : low, hi = i === 3 ? m : edge(i + 1) - 1; return hi < lo ? 'no whole score' : lo === hi ? `${lo}` : `${lo}–${hi}`; };
  return [0, 1, 2, 3].map(i => ({ label: `${['Under a quarter', 'A quarter to half', 'Half to three quarters', 'Three quarters or more'][i]} (${rng(i)} of ${m})`, chip: rng(i), value: q[i], color: QUARTER_COLORS[i] }));
}
// The Board's heading. The title is the thing being shown; the line under it is an ordinary phrase — who, what is
// measured, as of when — not a chain of fragments.
const boardHead = (title, facts) => { const line = facts.filter(Boolean).join(', '); return `<div class="lbHead"><h1 class="lbTitle">${esc(title)}</h1>${line ? `<p class="lbSub">${esc(line.charAt(0).toUpperCase() + line.slice(1))}</p>` : ''}</div>`; };
const dsTitle = label => String(label).replace(/\s+·\s+/g, ': ');   // "Unit 3 · Exponents" reads "Unit 3: Exponents" as a title
const unitSpan = names => names.length > 1 && names.every((n, i) => /^Unit \d+$/.test(n) && (i === 0 || +n.slice(5) === +names[i - 1].slice(5) + 1)) ? `Units ${names[0].slice(5)}–${names[names.length - 1].slice(5)}` : names.join(', ');
// What each graph type shows, as a sentence a seventh grader can read from the back of the room.
const LAB_KINDS = [['box', 'Box plot'], ['dots', 'Dot plot'], ['hist', 'Histogram'], ['stem', 'Stem-and-leaf'], ['bar', 'Bar graph'], ['circle', 'Circle graph'], ['line', 'Line graph'], ['avg', 'Class averages'], ['corr', 'IXL and a test']];
// Focus data (an assignment's scores, the course grade) stays aggregate on the Board: these forms only, never one mark per student.
const FOCUS_KINDS = ['box', 'hist', 'circle', 'line', 'avg', 'corr']; /* IXL and a test draws groups of 3 or more, never a student */ const focusSet = id => /^(gb|grade):/.test(id || '');
const labAsOf = (secs, focus) => secs.map(s => focus ? (s.grades && s.grades.importedAt ? localDayOf(s.grades.importedAt) : null) : s.date).filter(Boolean);   // a Focus data set is as of its gradebook, not the IXL export
/* 15 Nov 2026 audit (CHT-13): the dates the drawn classes' data are from, both ends when they differ ("as of Oct 30 to Nov 13"), so a class an export behind is not passed off as current */
const asOfLine = ds => { const d = ds.filter(Boolean).sort(); return !d.length ? '' : 'as of ' + fmtDate(d[0]) + (d[0] === d[d.length - 1] ? '' : ' to ' + fmtDate(d[d.length - 1])); };
const fmtAvg = x => fmt1(x.st.mean) + (x.pct ? '%' : '');   // a class average, one decimal, everywhere it is shown
const labShort = n => String(n).replace(/\s*·\s*(Accelerated|On-level)$/i, '');
/* ---------- Comparing the two courses (Croix, 23 Oct 2026: "show the on-level kids directly their comparison to
   accelerated in terms of specific (let me choose) assignment comparison and still get the full suite of graphs") ----------
   A data set in one course is matched to the same thing in the other: the course grade, all assigned units, a Focus
   assignment with the same name (case, spacing, punctuation and course words like "(Acc)" ignored), a single skill by
   its IXL id, the class's own data by its label: or a pair he chose. Rows are one per course (every student in the
   course together) or one per class, grouped by course. When the two maximums differ, both show percent of points. */
const COURSE_NAMES = { acc: 'Accelerated', on: 'On-level' };
const COURSE_COLORS = { acc: '#1F3A5F', on: '#0F766E' };
const labNorm = t => norm(String(t || '').replace(/\((acc|accelerated|adv|advanced|on|on-level|on level|reg|regular)\)/ig, ' ').replace(/\b(acc|accelerated|advanced|on-level|on level)\b/ig, ' '));
function labMatch(from, id) {
  const to = from === 'acc' ? 'on' : 'acc'; const { list } = labDatasets(to); if (!id || !list.length) return null;
  const pair = (state.settings.labPairs || {})[from + '|' + id]; if (pair && list.some(d => d.id === pair)) return pair;
  if (['grade:course', 'unit:__all__', 'ixl:quarter'].includes(id) || id.startsWith('skill:')) return list.some(d => d.id === id) ? id : null;
  if (id.startsWith('gb:')) { const n = labNorm(id.slice(3)); const m = list.find(d => d.id.startsWith('gb:') && labNorm(d.id.slice(3)) === n); return m ? m.id : null; }
  if (id.startsWith('custom:')) { const c = state.custom.find(x => x.id === id.slice(7)); const m = c && state.custom.find(x => x.prep === to && labNorm(x.label) === labNorm(c.label)); return m ? 'custom:' + m.id : null; }
  return null;
}
// The data set showing for one course: what is selected there, else the match of the other course's, else the first.
function labPickFor(c) {
  const st = state.settings; const { list } = labDatasets(c); if (!list.length) return null; const ok = id => id && list.some(d => d.id === id);
  if (st.labPrep === c && ok(st.labUnit)) return st.labUnit;
  const pk = (st.labPick || {})[c]; if (ok(pk)) return pk;
  return list[0].id;
}
// Pool a course's classes into one row: every student in the course on one plot. `name` overrides the course's name
// ("All accelerated" when the row stands beside one of its own classes).
function labPool(c, series, name) {
  if (!series.length) return null; const values = series.flatMap(x => x.values); const st = stats(values) || { n: 0 };
  return { ...series[0], name: name || COURSE_NAMES[c], course: c, pool: true, values, st, total: values.length, missing: series.reduce((a, x) => a + (x.missing || 0), 0), excused: series.reduce((a, x) => a + (x.excused || 0), 0), max: Math.max(...series.map(x => x.max)), sec: null, secs: series.map(x => x.sec), color: COURSE_COLORS[c], classes: series.map(x => labShort(x.name)),
    thrs: series.flatMap(x => x.values.map(() => x.thr)),
    cells: series.every(x => x.cells) ? series.reduce((a, x) => ({ at: a.at + x.cells.at, below: a.below + x.cells.below, none: a.none + x.cells.none }), { at: 0, below: 0, none: 0 }) : undefined,
    qUnits: series.every(x => x.qUnits && x.qUnits.join() === series[0].qUnits.join()) ? series[0].qUnits : undefined, each: series.every(x => x.each && x.each === series[0].each) ? series[0].each : null };   // each student's own class goal: a skill's pie counts at goal by it (audit: the first class's goal was used for all)
}
/* What the rows are (Croix, 4 Nov 2026: "a way to display all of a prep so like all of a7 or all of m7 compared to a
   specific class"). One course: each class (the default), the whole course together, or one class beside the whole
   course. Both courses: each course together, each class, or one class beside the whole of the other course. */
const allCourse = c => 'All ' + COURSE_NAMES[c].toLowerCase();   // "All accelerated", "All on-level"
function labCmpFor(prep) {
  const st = state.settings; const v = prep === 'both' ? st.labRows : (st.labCmp || {})[prep];
  const live = s => !!(s && !s.placeholder && Array.isArray(s.students) && s.students.length);
  // one class in the course: nothing to set it beside, and the menu is gone, so a choice saved earlier can't stick (audit)
  if (prep !== 'both' && state.order.filter(k => live(state.sections[k]) && state.sections[k].prep === prep).length < 2) return 'class';
  if (typeof v === 'string' && v.startsWith('vs:')) { const k = v.slice(3); const s = SAFE_KEY(k) && Object.prototype.hasOwnProperty.call(state.sections, k) ? state.sections[k] : null;   // "vs:__proto__" from a file is no class
    if (live(s) && (prep === 'both' || s.prep === prep)) return v; }
  if (prep === 'both') return v === 'class' ? 'class' : 'course';
  return v === 'pool' ? 'pool' : 'class';
}
// The words for the rows in the board's subtitle.
function labCmpWords(prep, cmp) {
  if (/^vs:/.test(cmp)) { const s = state.sections[cmp.slice(3)]; const other = prep === 'both' ? (s.prep === 'acc' ? 'on' : 'acc') : s.prep; return `${labShort(s.team || s.label)} and all ${COURSE_NAMES[other].toLowerCase()} classes`; }
  if (prep === 'both') return cmp === 'class' ? 'each class' : 'each course together';
  return cmp === 'pool' ? `all ${COURSE_NAMES[prep].toLowerCase()} classes together` : `${COURSE_NAMES[prep].toLowerCase()} classes`;
}
function labMarkup(prep, unitName, statsLevel, tukey, dotsOn, valuesOn, kindNow) {
  statsLevel = +statsLevel || 0; let kind = kindNow || state.settings.labKind || 'box';
  const both = prep === 'both'; const cmp = labCmpFor(prep); const vs = /^vs:/.test(cmp) ? cmp.slice(3) : null;
  if (kind === 'corr') { if (!both && !state.board) return labCorrMarkup(prep, cmp); kind = 'box'; }   // a Board save shuffles each Focus column, so no row pairs IXL with a test
  const rowsBy = vs ? 'vs' : both ? cmp : 'class';   // 'course' | 'class' | 'vs' (one class beside a whole course)
  let seriesAll, secs, title, ids, units;
  /* A whole course of Focus scores counts only the classes that show on their own (5 or more scores). Audit, 4 Nov 2026:
     with one make-up score in 5th Period, the course's F count minus the classes' was that student's grade, and "5th
     Period vs all accelerated" put both on one screen. IXL counts pool every class, as they always did. */
  const poolOf = (c, ser, name, focus) => labPool(c, focus ? ser.filter(x => x.st.n >= MIN_N) : ser, name);
  // the class he picked has nothing for this data set: an empty row in its place, so the rows match the line under the title
  const blank = (k, course) => { const s = state.sections[k]; return { name: s.team || s.label, st: { n: 0 }, values: [], max: 0, missing: 0, total: 0, kind: 'none', sec: s, course, empty: true }; };
  if (both) {
    ids = { acc: labPickFor('acc'), on: labPickFor('on') }; const L = c => (labDatasets(c).list.find(d => d.id === ids[c]) || {}).label || '';
    if (!ids.acc || !ids.on) return `<div class="lbEmpty">Comparing needs classes in both courses.</div>`;
    secs = [...labDatasets('acc').secs, ...labDatasets('on').secs];
    const raw = { acc: labSeries('acc', ids.acc), on: labSeries('on', ids.on) };
    const all = [...raw.acc, ...raw.on]; const pctNeeded = all.some(x => !x.pct && x.unit !== 'SmartScore') && (new Set(all.map(x => x.max)).size > 1 || new Set(all.map(x => x.unit)).size > 1);
    const ser = pctNeeded ? { acc: labSeries('acc', ids.acc, true), on: labSeries('on', ids.on, true) } : raw;
    const foc = { acc: focusSet(ids.acc), on: focusSet(ids.on) };
    const pools = () => ['acc', 'on'].map(c => poolOf(c, ser[c], null, foc[c])).filter(Boolean);
    seriesAll = rowsBy === 'course' ? pools() : rowsBy === 'vs' ? (() => { const c1 = state.sections[vs].prep === 'acc' ? 'acc' : 'on', c2 = c1 === 'acc' ? 'on' : 'acc'; const one = ser[c1].find(x => x.sec.key === vs) || blank(vs, c1);
        return [{ ...one, course: c1 }, poolOf(c2, ser[c2], allCourse(c2), foc[c2])].filter(Boolean); })()
      : [...ser.acc.map(x => ({ ...x, course: 'acc' })), ...ser.on.map(x => ({ ...x, course: 'on' }))];
    title = labNorm(L('acc')) === labNorm(L('on')) ? L('acc') : `${L('acc')} vs ${L('on')}`;
    units = { acc: L('acc'), on: L('on') };
  } else {
    const ds0 = labDatasets(prep); secs = ds0.secs;
    if (!secs.length) return `<div class="lbEmpty">No ${prep === 'acc' ? 'accelerated' : 'on-level'} classes imported yet.</div>`;
    if (!ds0.list.some(d => d.id === unitName)) unitName = ds0.list[0].id;
    let raw = labSeries(prep, unitName); title = ds0.list.find(d => d.id === unitName).label; const foc = focusSet(unitName);
    // the same Focus assignment out of different totals in different classes: percent, so every row (and a course of
    // them) is on one scale (audit: points out of 20 and out of 25 were pooled as one)
    if (raw.length > 1 && !raw[0].pct && raw.every(x => x.kind === 'gb') && new Set(raw.map(x => x.max)).size > 1) raw = labSeries(prep, unitName, true);
    seriesAll = cmp === 'pool' ? [poolOf(prep, raw, allCourse(prep), foc)].filter(Boolean) : vs ? [raw.find(x => x.sec.key === vs) || blank(vs), poolOf(prep, raw, allCourse(prep), foc)].filter(Boolean) : raw;
  }
  const anyId = both ? ids.acc : unitName;
  const qSet = both ? (ids.acc === 'ixl:quarter' && ids.on === 'ixl:quarter') : unitName === 'ixl:quarter';   // the quarter's IXL on every row
  if (qSet && !seriesAll.some(x => x && x.cells)) return `${boardHead(dsTitle(title), [labCmpWords(prep, cmp)])}<div class="lbEmpty">No IXL unit is assigned for ${Q_NAMES[liveQ() - 1]} yet. Set the unit the course is working in, and it shows here.</div>`;
  // the units it counts ("Units 3–5"). A class's quarter is read from its own gradebook, so one that is an export behind
  // can count other units than the rest: then the line says so, not one class's units as if they were everyone's
  const qRows = qSet ? seriesAll.filter(x => x.cells) : [];
  const qSpan = !qRows.length ? '' : qRows.every(x => x.qUnits && x.qUnits.join() === qRows[0].qUnits.join()) ? unitSpan(qRows[0].qUnits) : 'each class\'s own units for the quarter';
  const series = seriesAll.filter(x => x.st.n >= MIN_N), thin = seriesAll.filter(x => x.st.n < MIN_N);
  // Focus scores on the projected screen stay aggregate: no per-student values, no outlier marks, bins of at least 5,
  // no excused counts. Comparing whole courses (15 or more students a row) is the exception he asked for: every chart.
  const gbSet = both ? (focusSet(ids.acc) || focusSet(ids.on)) : focusSet(unitName);
  const fullSuite = labFullSuite(prep, ids, rowsBy, series);
  if (gbSet && !fullSuite) { valuesOn = false; tukey = false; dotsOn = false; if (!FOCUS_KINDS.includes(kind)) kind = 'box'; }   // shown as a box plot, his choice kept for the next data set; never a dot per student (audit: the saved page drew them in Both)
  const course = both ? 'accelerated and on-level' : prep === 'acc' ? 'accelerated' : 'on-level'; const avgOn = !!state.settings.labAvg;
  const color = x => x.color || classColor(x.sec);
  if (kind === 'line') {   // every row on one chart: the comparison is the point
    // Each row is one line: a class, or a whole course (its students together, each class as of its latest import on or
    // before the day). A single IXL unit is drawn from Tally's own history, so a unit Focus doesn't have yet (Croix, 4 Nov
    // 2026: Unit 5, due Thursday) shows each class's progress through the week, in percent of the unit.
    const rows = (both && rowsBy === 'class' ? [...labSeries('acc', ids.acc).map(x => ({ ...x, course: 'acc' })), ...labSeries('on', ids.on).map(x => ({ ...x, course: 'on' }))] : seriesAll).filter(x => x.st.n >= MIN_N);
    const idOf = x => both ? ids[x.course || (x.sec.prep === 'acc' ? 'acc' : 'on')] : unitName;
    const lkOf = id => id === 'ixl:quarter' ? 'qtr' : id === 'unit:__all__' ? 'all' : /^unit:/.test(id) ? 'unit' : /^gb:/.test(id) ? 'gb' : id === 'grade:course' ? 'grade' : null;
    const lks = [...new Set(rows.map(x => lkOf(idOf(x))))]; const lk = lks.length === 1 ? lks[0] : null; const ixlLine = lk === 'all' || lk === 'unit' || lk === 'qtr';
    const secsOf = x => x.pool ? x.secs : [x.sec];
    const hist = (s, x) => ixlLine ? (s.history || []) : (s.gradeHistory || []).filter(z => lk === 'grade' || z.assignments.some(a => a.name === idOf(x).slice(3)));
    // the quarter's IXL is drawn from the quarter's own imports: before it began nobody had started its units
    const qFrom = lk === 'qtr' && liveQ() > 1 ? quarters().ends[liveQ() - 2] : null;
    const dates = lk ? [...new Set(rows.flatMap(x => secsOf(x).flatMap(s => hist(s, x).map(h => h.date))))].filter(d => !qFrom || d > qFrom).sort() : [];
    // One class at one import: the sum and how many it counts. Focus scores (an assignment, the course grade) need 5 or
    // more in a class, as every Focus number on the board does, and a course's line counts only the classes that have
    // them (audit: an early import with one score drew that student's score as the class's point). An assignment's
    // count is kept since 4 Nov 2026; older imports count the students not marked missing.
    const focusLine = lk === 'gb' || lk === 'grade';
    const qU = new Map(); const qUnitsOf = s => { if (!qU.has(s.key)) qU.set(s.key, openUnits(s)); return qU.get(s.key); };   // each class's quarter units, worked out once for the whole line
    const partAt = (s, x, h) => { let sum = 0, n = 0;
      if (lk === 'all') snapTotals(s, h).forEach(v => { sum += v; n++; });
      else if (lk === 'qtr') { const us = qUnitsOf(s).filter(u => (h.pu || {})[u.name] && (h.ua || {})[u.name]); const tot = us.reduce((a, u) => a + h.ua[u.name], 0);   // each student's share of the quarter's skills at goal, as the snapshot counted them
        if (tot) Object.keys(h.per).forEach(key => { sum += us.reduce((a, u) => a + (h.pu[u.name][key] || 0), 0) / tot * 100; n++; }); }
      else if (lk === 'unit') { const nm = idOf(x).slice(5); const pu = (h.pu || {})[nm], tot = (h.ua || {})[nm]; if (pu && tot) Object.values(pu).forEach(v => { sum += v / tot * 100; n++; }); }
      else if (lk === 'grade') (h.grade || []).forEach(g => { if (g != null) { sum += g; n++; } });
      else { const a = h.assignments.find(a => a.name === idOf(x).slice(3)); if (a && a.avg != null) { const k = Number.isInteger(a.n) ? a.n : Math.max(0, (h.students || []).length - (a.missing || 0)); sum += a.avg * k; n += k; } }
      return focusLine && n < MIN_N ? [0, 0] : [sum, n]; };
    const valueAt = (x, d) => { let sum = 0, n = 0;
      secsOf(x).forEach(s => { const H = hist(s, x); const h = x.pool ? H.filter(z => z.date <= d).pop() : H.filter(z => z.date === d).pop(); if (!h) return; const [a, b] = partAt(s, x, h); sum += a; n += b; });
      return n ? sum / n : null; };
    const asOfL = labAsOf(secs, gbSet); let body = '';
    if (!lk) body = '<div class="labNotYet">A line graph needs data over time. Pick an IXL unit, the quarter\'s IXL, <b>All assigned units</b>, the course grade or a Focus assignment.</div>';
    else if (dates.length < 2) body = `<div class="labNotYet">${lk === 'qtr' ? `Needs at least two imports on different days in ${Q_NAMES[liveQ() - 1]}.` : ixlLine ? 'Needs at least two imports on different days.' : lk === 'gb' ? 'Needs this assignment in at least two gradebook imports on different days.' : 'Needs at least two gradebook imports on different days.'}</div>`;
    else { const mixed = rows.some(x => x.pool) && rows.some(x => !x.pool);   // a whole course beside a class: the course's line is dashed
      body = chartLines(dates.map(fmtDate), rows.map(x => ({ name: labShort(x.name), color: x.pool ? x.color : classColor(x.sec), ref: mixed && !!x.pool, values: dates.map(d => valueAt(x, d)) })),
        lk === 'all' ? { aria: 'average of skills at goal by import', h: LINE_H(), w: 900, labelW: 200 } : { pct: true, min: lk === 'grade' ? 40 : 0, max: 100, h: LINE_H(), w: 900, labelW: 200, aria: lk === 'qtr' ? 'average share of the quarter\'s IXL at goal by import' : lk === 'unit' ? 'average share of the unit at goal by import' : lk === 'grade' ? 'average course grade by import' : 'average on this assignment by import' }); }
    const what = lk === 'qtr' ? 'average share of the quarter\'s skills at goal at each import' : lk === 'unit' ? 'average share of the unit\'s skills at goal at each import' : rows.every(x => !x.pool) ? 'class average at each import' : 'average at each import';
    // a row with no line says why, as in every other form (a class too small to show, or one with nothing for this yet)
    const offL = (both && rowsBy === 'class' ? [] : seriesAll).filter(x => x.st.n < MIN_N); const few = offL.filter(x => x.st.n), none = offL.filter(x => !x.st.n);
    const why = `${few.length ? `<div class="labNotYet">${esc(few.map(x => labShort(x.name)).join(', '))}: not enough students yet (needs ${MIN_N})</div>` : ''}${none.length ? `<div class="labNotYet">${esc(none.map(x => labShort(x.name)).join(', '))}: no scores for this yet</div>` : ''}`;
    return `${boardHead(dsTitle(title), [labCmpWords(prep, cmp), lk === 'qtr' ? qSpan : '', what, asOfLine(asOfL)])}
      <div class="labRows" style="--lhead:9.5"><div class="labRow one"><div class="labPlot">${body}${why}</div></div></div>`;
  }
  let scale = Math.max(...series.map(x => x.max), 1);
  const ref0 = seriesAll.find(x => !x.empty) || seriesAll[0];   // the first row with data (an empty row for a class with nothing says nothing about units)
  if (ref0 && ref0.pct) { const topP = Math.max(0, ...series.map(x => x.st.max || 0)); scale = topP > 100 ? Math.ceil(topP / 10) * 10 : 100; }   /* 15 Nov 2026 audit (CHT-03): extra credit over 100% widens the axis to meet it; 0-100 otherwise */
  else if (anyId === 'unit:__all__' || series.some(x => x.st.max > x.max)) { const top = Math.max(...series.map(x => Math.max(x.st.max, anyId === 'unit:__all__' ? 0 : x.max)), 1); const step = top > 100 ? 20 : top > 40 ? 10 : 5; scale = Math.ceil((top + 1) / step) * step; }
  const mixedMax = both && new Set(seriesAll.filter(x => !x.empty).map(x => x.unit)).size > 1;   // two assignments out of different totals: say so, not one side's total
  const unitLabel = mixedMax ? 'the maximum' : ref0 && ref0.unit ? ref0.unit : 'points';
  const asOf = labAsOf(secs, gbSet);
  const isGrade = anyId === 'grade:course'; const isPct = !!(ref0 && ref0.pct);
  const facts = [labCmpWords(prep, cmp), qSpan];
  const pooled = seriesAll.some(x => x.pool); const perWord = seriesAll.every(x => x.pool) ? 'course' : pooled ? 'row' : 'class';
  if (both && units && labNorm(units.acc) !== labNorm(units.on)) facts.push(`accelerated: ${units.acc}; on-level: ${units.on}`);
  if (kind === 'avg') {   // one bar per row, in period order (the Race ranks; this compares)
    const what = isGrade ? 'course grade' : isPct ? `percent of ${unitLabel.replace(/^% of /, '')}` : unitLabel;
    const bars = series.length ? chartBars(series.map(x => ({ label: labShort(x.name), value: x.st.mean, color: color(x), hint: 'n = ' + x.st.n })), { max: scale, pct: isPct, fmt: v => fmt1(v) + (isPct ? '%' : ''), w: 760, labelW: 170, rowH: 46, barH: 26, ticks: (() => { const st = scale > 60 ? 25 : scale > 30 ? 10 : scale > 12 ? 5 : scale > 6 ? 2 : 1; const a = []; for (let v = 0; v <= scale + 1e-9; v += st) a.push(v); return a; })(), aria: 'average, one bar per ' + perWord }) : '<div class="labNotYet">No class has enough scores for an average yet.</div>';
    return `${boardHead(dsTitle(title), [...facts, perWord === 'row' ? `average ${what}` : `average ${what} per ${perWord}`, asOfLine(asOf)])}
      <div class="labRows" style="--lhead:9.5"><div class="labRow one"><div class="labPlot labAvgBars">${bars}${thin.filter(x => x.st.n).length ? `<div class="labNotYet">${esc(thin.filter(x => x.st.n).map(x => labShort(x.name)).join(', '))}: not enough students yet (needs ${MIN_N})</div>` : ''}${thin.filter(x => !x.st.n).length ? `<div class="labNotYet">${esc(thin.filter(x => !x.st.n).map(x => labShort(x.name)).join(', '))}: no scores for this yet</div>` : ''}</div></div></div>`;
  }
  const cell = (k, v) => `<div><span>${k}</span><b>${v}</b></div>`;
  const statsOf = x => { const fp = v => fmtN(v) + (x.pct ? '%' : ''); return statsLevel > 0 ? `<div class="labStats">
        ${cell('min', fp(x.st.min))}${cell('Q1', fp(x.st.q1))}${cell('median', fp(x.st.median))}${cell('Q3', fp(x.st.q3))}${cell('max', fp(x.st.max))}${cell('range', fp(x.st.range))}${cell('IQR', fp(x.st.iqr))}${cell('mode', x.st.mode ? x.st.mode.map(fp).join(', ') : 'none')}
        ${statsLevel > 1 ? `${cell('mean', fmt1(x.st.mean) + (x.pct ? '%' : ''))}${cell('MAD', fmt1(x.st.mad) + (x.pct ? '%' : ''))}<div class="wide"><span>shape</span><b>${x.st.shape}</b></div>${tukey ? `<div class="wide"><span>outliers (1.5 × IQR)</span><b>${x.st.bunched ? `IQR is ${fmtN(x.st.iqr)}, too tight for the 1.5 × IQR rule, so none are marked (whiskers run min to max)` : x.st.outliers.length ? [...new Set(x.st.outliers)].map(v => { const c = x.st.outliers.filter(y => y === v).length; return fmtN(v) + (c > 1 ? ' ×' + c : ''); }).join(', ') : 'none'}</b></div>` : ''}` : ''}
      </div>` : ''; };
  const nameSmall = x => `<b>n = ${x.st.n}</b>${x.cells && x.each ? ` · ${x.each} skills each` : ''}${x.classes ? ` · ${x.classes.length > 3 ? x.classes.length + ' classes' : esc(x.classes.join(', '))}` : ''}${x.missing ? ` · ${x.missing} ${unitLabel === 'SmartScore' ? 'not started' : 'no score'}` : ''}${x.excused && !gbSet ? ` · ${x.excused} excused` : ''}`;
  const perStudent = isGrade ? 'course grade per student, in percent' : isPct ? `percent of ${unitLabel.replace(/^% of /, '')} per student, rounded to whole percents` : `${unitLabel} per student`;
  /* Circle graphs as a grid of large pies with one key above them (Croix, 4 Nov 2026: "bigger pies that's my favorite
     of the comparisons but it views as kinda small on the board"): one per row, as many columns as fill the screen,
     each pie as tall as its share of the height allows. Under each pie, its counts in the key's order. */
  if (kind === 'circle') {
    const pieTot = series.length > 1 && series.every(x => x.kind === 'custom' && !x.pct) ? Math.max(...series.map(x => x.max)) : null;   // our own data: every class's pie in quarters of the largest maximum (round 2)
    const pies = series.map(x => ({ x, parts: pieParts(x, pieTot) }));
    // one key for every pie: a skill's goal is named only when every class has the same one
    const key = !pies.length ? [] : (pies[0].x.kind === 'skill' || pies[0].x.cells) && new Set(series.flatMap(x => x.thrs || [x.thr])).size > 1 ? pies[0].parts.map((p, i) => i ? p : { ...p, label: 'At goal (each class\'s goal)' }) : pies[0].parts;
    // Columns: as many as fill the board (1, 2, 3; 4 as 2×2; 5 or 6 as 3×2; more, 4 across). By course, as many as the
    // larger course has classes (5 at most), each course on its own rows under its name. The rows, the course names and
    // the stats under each pie are taken out of the height each pie may use (audit: ten classes by course overflowed).
    const grouped = both && rowsBy === 'class'; const n = seriesAll.length;
    const sizes = grouped ? ['acc', 'on'].map(c => seriesAll.filter(x => x.course === c).length).filter(Boolean) : [n];
    const cols = grouped ? Math.min(5, Math.max(1, ...sizes)) : n <= 1 ? 1 : n === 2 ? 2 : n === 3 ? 3 : n === 4 ? 2 : n <= 6 ? 3 : 4;
    // the grid's rows: each course's name, then its rows of pies, every row of pies an equal share of the height left
    const rowsT = c => (grouped ? sizes : [n]).map(k => (grouped ? 'auto ' : '') + Array(Math.max(1, Math.ceil(k / c))).fill('minmax(min-content,1fr)').join(' ')).join(' ');
    const cols2 = Math.min(cols, 2), narrow = cols >= 5;   // a tablet on its end: two across; five across: the counts under each pie
    const fit = `--pc:${cols};--prows:${rowsT(cols)};--pc2:${cols2};--prows2:${rowsT(cols2)}`;
    const card = q => `<div class="labPie" style="--cc:${color(q.x)}"><div class="labPieHead"><span class="labName">${esc(labShort(q.x.name))}</span><small>${nameSmall(q.x)}</small>${avgOn ? `<span class="labAvg"><b>${fmtAvg(q.x)}</b><span>average</span></span>` : ''}</div>
        <div class="labPieBody"><div class="labPieArt">${chartPie(q.parts, { aria: 'circle graph, ' + labShort(q.x.name) })}</div>
        <div class="labPieKey">${q.parts.map(p => `<span title="${esc(p.label)}: ${p.value}"><i style="background:${p.color}"></i>${esc(p.chip)}: <b>${p.value}</b></span>`).join('')}</div></div>${statsOf(q.x)}${valuesOn ? valuesMarkup(q.x.st, tukey, q.x.pct) : ''}</div>`;
    // every row in its place (a class too small to draw keeps its spot beside the course it is compared with)
    const thinCard = x => `<div class="labPie thin" style="--cc:${color(x)}"><div class="labPieHead"><span class="labName">${esc(labShort(x.name))}</span><small>n = ${x.st.n || 0}</small></div><div class="labNotYet">${x.st.n ? `Not enough students yet (needs ${MIN_N})` : 'No scores for this yet'}</div></div>`;
    let cards = '', at = null; seriesAll.forEach(x => { if (grouped && x.course !== at) { at = x.course; cards += `<div class="labGroupHead" style="--cc:${COURSE_COLORS[at]}">${COURSE_NAMES[at]}</div>`; } cards += x.st.n >= MIN_N ? card(pies.find(q => q.x === x)) : thinCard(x); });
    const pieWhat = pies.length && pies.every(q => q.x.cells) ? 'every skill counted once for each student' : perStudent;   // the quarter's pies count skills, and say so
    return `${boardHead(dsTitle(title), [...facts, pieWhat, asOfLine(asOf)])}
      ${key.length ? `<div class="labLegend labPieLegend">${key.map(p => `<span><i style="background:${p.color}"></i>${esc(p.label)}</span>`).join('')}${pies.some(q => pctOff(q.parts)) ? ROUND_NOTE : ''}</div>` : ''}
      <div class="labPies${narrow ? ' narrow' : ''}" style="${fit}">${cards}${!seriesAll.length ? '<div class="lbEmpty">No class has data for that yet.</div>' : ''}</div>`;
  }
  const marks = avgOn && ['box', 'dots', 'hist', 'bar'].includes(kind);   // the forms that can carry a mark at the average; the others show the number only
  // every row stacks its dots to the same height, so every row is drawn to one scale (audit: a taller stack in one class
  // squeezed that row's axis, and the classes could not be compared by eye)
  const stackOf = x => { const c = {}; let m = 0; x.values.forEach(v => { if (v != null) { c[v] = (c[v] || 0) + 1; if (c[v] > m) m = c[v]; } }); return m; };
  const ownStack = pooled && series.some(x => !x.pool);   // a whole course beside a class: the course stacks on its own (80 students would shrink the class's dots to specks)
  const stackAll = Math.max(1, ...series.filter(x => !ownStack || !x.pool).map(stackOf));
  // histograms and bar graphs share one height across rows; rows of different sizes (two whole courses) are drawn as a
  // percent of the row's students, so the bars compare fairly
  const share = (pooled || both && rowsBy === 'course') && new Set(series.map(x => x.st.n)).size > 1;   // a whole course beside a class: bars as a percent of each row's students
  const binOf = gbSet && !fullSuite ? Math.max(5, state.settings.labBin || 5) : state.settings.labBin;
  const intsAll = series.every(x => x.values.every(v => v == null || Number.isInteger(v)));   // whole numbers in every row: decided once, so every row's bars and labels sit on one axis (CHT-01, round 2)
  const topAll = ['hist', 'bar'].includes(kind) ? Math.max(1, ...series.map(x => histTop(kind, x.values, Math.max(scale, 1), binOf, share, intsAll))) : null;
  const head = x => both && rowsBy === 'class' && x === seriesAll.find(y => y.course === x.course) ? `<div class="labGroupHead" style="--cc:${COURSE_COLORS[x.course]}">${COURSE_NAMES[x.course]}</div>` : '';
  const row = x => `${head(x)}<div class="labRow${x.pool ? ' course' : ''}" style="--cc:${color(x)}">
      <div class="labSide"><div class="labName">${esc(labShort(x.name))}<small>${nameSmall(x)}</small></div>${avgOn ? `<div class="labAvg"><b>${fmtAvg(x)}</b><span>average</span></div>` : ''}</div>
      <div class="labPlot">${labPlot(kind, x, scale, anyId, { stack: ownStack && x.pool ? stackOf(x) : stackAll, top: topAll, share, full: fullSuite, stats: statsLevel > 0, tukey, dots: dotsOn, mean: statsLevel > 1 || avgOn, avg: avgOn, bin: binOf, pct: x.pct, ints: intsAll })}</div>
      ${valuesOn ? valuesMarkup(x.st, tukey, x.pct) : ''}
      ${statsOf(x)}
    </div>`;
  const thinRow = x => `${head(x)}<div class="labRow thin${x.pool ? ' course' : ''}" style="--cc:${color(x)}"><div class="labSide"><div class="labName">${esc(labShort(x.name))}<small>n = ${x.st.n || 0}</small></div></div><div class="labPlot"><div class="labNotYet">${x.st.n ? `Not enough students yet (needs ${MIN_N})` : 'No scores for this yet'}</div></div></div>`;
  // two whole courses side by side: one line on how their centers and spreads compare (MA.7.DP.1.2)
  const versus = (both && rowsBy === 'course' || rowsBy === 'vs') && series.length === 2 && statsLevel > 1 ? (() => { const [a, b] = series; const U = isPct ? ' percentage points' : ' points'; const d = Math.abs(a.st.median - b.st.median); return `<div class="labVersus">Medians ${fmtN(d)}${U} apart · IQR ${fmtN(a.st.iqr)} vs ${fmtN(b.st.iqr)}</div>`; })() : '';
  const meanKey = '<span><i class="lgMean"></i>average (mean)</span>';
  return `${boardHead(dsTitle(title), [...facts, perStudent, share && ['hist', 'bar'].includes(kind) ? `bars show the percent of ${perWord === 'course' ? 'each course\'s students' : 'the students in each row'}` : '', asOfLine(asOf)])}
    ${kind !== 'box' ? (marks ? `<div class="labLegend">${meanKey}</div>` : '') : `<div class="labLegend"><span><i class="lgBox"></i>middle 50% (Q1–Q3)</span><span><i class="lgMed"></i>median</span>${statsLevel > 1 || avgOn ? meanKey : ''}${tukey ? '<span><i class="lgOut"></i>outlier (past 1.5 × IQR)</span><span class="lgNote">Whiskers stop at the last value inside 1.5 × IQR.</span>' : '<span class="lgNote">Whiskers run from the minimum to the maximum.</span>'}${dotsOn ? '<span><i class="lgDot"></i>one student</span>' : ''}</div>`}
    ${versus}<div class="labRows" style="--lrows:${Math.max(1, series.length + thin.length)}${kind !== 'box' && !marks ? ';--lhead:9.5' : ''}">${seriesAll.map(x => x.st.n >= MIN_N ? row(x) : thinRow(x)).join('')}${!seriesAll.length ? '<div class="lbEmpty">No class has data for that yet.</div>' : ''}</div>`;   // every row in its place, a class too small to draw included
}
/* ---------- IXL and a test (Croix, 4 Nov 2026: "A line chart to show correlation between an ixl skill and its test
   grades so like unit 3 ixl and unit 3 assessment on a line chart") ----------
   Students are grouped by how much of the IXL unit they have at goal (four ranges, a quarter of the unit each), and each
   point is a group's average score on the test, so the line climbs when more IXL goes with higher scores. A point
   stands for 5 or more students, as every Focus number on the board does (audit, 4 Nov 2026: 3 let two of the three
   work out the third's score), and the course's point at a range is left off when the students no class line shows
   there number 1 to 4 (the course minus the class lines would be their average). r is worked out over every student
   with both. One line per class with the whole course dashed, the course alone, or one class beside the course. */
const CORR_MIN = MIN_N;
const LINE_H = () => PHONE() ? 300 : 380;   // a line graph on the board fills the room under the heading; on a phone it stays short
const corrXs = prep => labDatasets(prep).groups.filter(g => /^IXL units/.test(g.group)).map(g => ({ group: g.group.replace(/ \(points\)$/, ''), items: g.items.filter(d => /^unit:/.test(d.id)) })).filter(g => g.items.length);
const corrYs = prep => labDatasets(prep).groups.filter(g => !/^IXL /.test(g.group) && g.group !== 'Our own data').map(g => ({ group: g.group, items: g.items.filter(d => d.id === 'grade:course' || (/^gb:/.test(d.id) && !/\bixl\b/i.test(d.id))) })).filter(g => g.items.length);
// The pair showing: what he picked for this course, else the unit being worked in (or the main pick) and its own test.
function corrPick(prep) {
  const st = state.settings; const xs = corrXs(prep).flatMap(g => g.items), ys = corrYs(prep).flatMap(g => g.items); const saved = (st.labCorr || {})[prep] || {};
  const cur = (st.currentUnit || {})[prep]; const curU = cur ? xs.find(d => new RegExp('^unit:Unit ' + cur + '(\\b|$)').test(d.id)) : null;
  const x = xs.some(d => d.id === saved.x) ? saved.x : xs.some(d => d.id === st.labUnit && st.labPrep === prep) ? st.labUnit : curU ? curU.id : (xs[0] || {}).id || null;
  const num = x ? (/^unit:Unit (\d+)/.exec(x) || [])[1] : null;
  // the unit's own test: an assessment, test or exam first, then a quiz, then anything else named for the unit; a pretest
  // or a retake last (audit: "Unit 3 Pretest" was taken for the unit's test, and a retake has only the students who retook)
  const rank = d => /\bpre-?(test|assess)/i.test(d.id) ? -2 : /re-?take|redo|make-?up/i.test(d.id) ? -1 : /assess|test|exam/i.test(d.id) ? 2 : /quiz/i.test(d.id) ? 1 : 0;
  const own = num ? ys.filter(d => /^gb:/.test(d.id) && /\bunits?\b/i.test(d.id) && asgUnitNums(d.id.slice(3)).includes(Number(num))).sort((a, b) => rank(b) - rank(a))[0] : null;   // "Units 3-4 Test" is Unit 3's and Unit 4's (13 Nov 2026: one reading of a name's unit, shared with the Grades scatter)
  // a unit Focus has no test for yet (Unit 5 before its test) is set beside the course grade
  const y = ys.some(d => d.id === saved.y) && saved.x === x ? saved.y : own ? own.id : ys.some(d => d.id === saved.y) ? saved.y : ys.some(d => d.id === 'grade:course') ? 'grade:course' : (ys.find(d => /^gb:/.test(d.id)) || ys[0] || {}).id || null;
  return { x, y };
}
// One class's students with both: the share of the IXL at goal (each student's own list) and the score in percent.
function corrPairs(s, xId, yId) {
  const gb = s.grades; if (!gb || !xId || !yId) return [];
  const units = unitsOf(s); const xu = xId === 'unit:__all__' ? units.filter(u => u.assigned) : units.filter(u => 'unit:' + u.name === xId); if (!xu.length) return [];
  let ys;
  if (yId === 'grade:course') { const o = openSec(s); if (!o || !o.grades || !o.grades.assignments.length) return []; ys = gradeAll(o).map(r => r && r.rounded != null ? r.rounded : null); }
  else { const a = gb.assignments.find(a => 'gb:' + a.name === yId); if (!a || !(a.max > 0)) return []; ys = gb.students.map((_, i) => (a.status ? a.status[i] === 'score' : a.values[i] != null) && a.values[i] != null ? a.values[i] / a.max * 100 : null); }
  const rows = gbRows(s);
  return gb.students.map((_, i) => { const r = rows[i]; if (!r || r.ixl == null || ys[i] == null) return null; let p = 0, t = 0; xu.forEach(u => { p += points(s, u, r.ixl); t += activeFor(s, u, r.ixl).length; }); return t ? { f: p / t, y: ys[i] } : null; }).filter(Boolean);
}
const corrWords = r => Math.abs(r) < 0.3 ? 'no clear relationship' : `${Math.abs(r) < 0.5 ? 'a weak' : Math.abs(r) < 0.7 ? 'a moderate' : 'a strong'} tendency for students with more of the IXL at goal to score ${r > 0 ? 'higher' : 'lower'}`;
function labCorrMarkup(prep, cmp) {
  const { x, y } = corrPick(prep); const secs = labDatasets(prep).secs;
  const xd = corrXs(prep).flatMap(g => g.items).find(d => d.id === x), yd = corrYs(prep).flatMap(g => g.items).find(d => d.id === y);
  const xShort = !xd ? 'IXL' : x === 'unit:__all__' ? 'All assigned units' : xd.label.split(' · ')[0] + ' IXL', yName = yd ? yd.label.replace(/ · /g, ', ') : '';
  // the pair on the board must be one unit's IXL and that unit's test: say so when a hand pick sets a unit beside another unit's test
  const xNum = Number((/^unit:Unit (\d+)/.exec(x || '') || [])[1]) || null; const yNums = /^gb:/.test(y || '') && /\bunits?\b/i.test(y) ? asgUnitNums(y.slice(3)) : [];
  const offUnit = yNums.length && (xNum ? !yNums.includes(xNum) : x === 'unit:__all__') ? `<p class="labAxis labOff"><b>Different units:</b> ${esc(yName)} is a Unit ${yNums.join(' and ')} score, set beside ${xNum ? `Unit ${xNum}'s IXL` : 'the IXL of every assigned unit'}.</p>` : '';
  const title = xd && yd ? `${xShort} and ${yName}` : 'IXL and a test';
  if (!xd || !yd) return `${boardHead(title, [labCmpWords(prep, cmp)])}<div class="lbEmpty">${!xd ? 'No IXL units in this course yet.' : 'Import a Focus gradebook to set IXL beside a test.'}</div>`;
  const per = secs.map(s => ({ s, pairs: corrPairs(s, x, y) })).filter(c => c.pairs.length); const all = per.flatMap(c => c.pairs);
  const vs = /^vs:/.test(cmp) ? cmp.slice(3) : null;
  // the ranges: a quarter of the unit each, in skills when every class counts the same number, else in percent; a unit of
  // one or two skills has a range for each count (audit: quarters of 2 skills read "0, 1, 1, 2")
  const totals = new Set(secs.map(s => (x === 'unit:__all__' ? unitsOf(s).filter(u => u.assigned) : unitsOf(s).filter(u => 'unit:' + u.name === x)).reduce((a, u) => a + u.total, 0)).filter(Boolean)); const m = totals.size === 1 ? [...totals][0] : null;
  const nb = m && m <= 2 ? m + 1 : 4;
  const edge = i => Math.ceil(m * i / 4); const labels = [...Array(nb).keys()].map(i => { if (nb < 4) return String(i); if (!m) return ['0–24%', '25–49%', '50–74%', '75–100%'][i]; const lo = edge(i), hi = i === 3 ? m : edge(i + 1) - 1; return lo >= hi ? `${lo}` : `${lo}–${hi}`; });
  const band = f => nb < 4 ? Math.round(f * m) : Math.min(3, Math.floor(f * 4 + 1e-9));
  const tally = pairs => { const sum = Array(nb).fill(0), n = Array(nb).fill(0); pairs.forEach(p => { const b = band(p.f); sum[b] += p.y; n[b]++; }); return { sum, n }; };
  // A class's points: ranges with 5 or more of its students, and a line only with two of them. The course's point at a
  // range is left off when the students no class's line shows there number 1 to 4, in every view alike, so no view can
  // be taken from another to leave a student or two.
  const classT = per.map(c => { const t = tally(c.pairs); const ok = t.n.map(k => k >= CORR_MIN); return { c, ...t, ok: ok.filter(Boolean).length >= 2 ? ok : ok.map(() => false) }; });
  const allT = tally(all); const hidden = allT.n.map((k, b) => k - classT.reduce((a, t) => a + (t.ok[b] ? t.n[b] : 0), 0));
  const courseOk = allT.n.map((k, b) => k >= CORR_MIN && !(hidden[b] > 0 && hidden[b] < CORR_MIN));
  const lineOf = (name, color, t, ok, pairs, ref) => ({ name, color, ref, pairs, n: t.n, values: t.n.map((k, b) => ok[b] ? t.sum[b] / k : null), r: pairs.length >= 8 ? pearson(pairs.map(p => p.f), pairs.map(p => p.y)) : null });
  const courseLine = ref => lineOf(allCourse(prep), COURSE_COLORS[prep], allT, courseOk, all, ref);
  const classLine = t => lineOf(labShort(t.c.s.team || t.c.s.label), classColor(t.c.s), t, t.ok, t.c.pairs, false);
  const mine = vs ? classT.filter(t => t.c.s.key === vs) : [];
  const lines = cmp === 'pool' ? [courseLine(false)] : vs ? [...mine.map(classLine), courseLine(mine.length > 0)] : [...classT.map(classLine), ...(per.length > 1 ? [courseLine(true)] : [])];
  const noneVs = vs && !mine.length ? labShort(state.sections[vs].team || state.sections[vs].label) : null;   // the class he picked has no student with both yet
  const dropped = labels.filter((_, b) => allT.n[b] >= CORR_MIN && !courseOk[b]);   // left off the course's line by the rule above
  const drawn = lines.filter(l => l.values.filter(v => v != null).length >= 2), short = lines.filter(l => !drawn.includes(l) && l.pairs.length);
  // extra credit can put a range's average over 100%: the axis goes up to meet it rather than drawing above the chart
  const top = Math.max(100, ...drawn.flatMap(l => l.values.filter(v => v != null).map(v => Math.ceil(v / 10) * 10)));
  const body = drawn.length ? chartLines(labels, drawn.map(l => ({ name: l.name, color: l.color, ref: !!l.ref, values: l.values, tips: l.n.map((k, b) => l.values[b] != null ? plural(k, 'student') : '') })), { pct: true, min: 0, max: top, h: LINE_H(), w: 960, labelW: 230, padX: 46, pointLabels: drawn.length <= 2, aria: `average ${yName} score by ${xShort} skills at goal` })
    : `<div class="labNotYet">${all.length ? `Not enough students in each range yet: a point needs ${CORR_MIN} or more.` : `No student has both a score on ${esc(yName)} and ${esc(xShort)} yet.`}</div>`;
  const main = lines.find(l => l.ref || cmp === 'pool') || lines[0]; const mineL = vs ? lines.find(l => !l.ref && l !== main) : null;
  const rLine = main && main.r != null ? `r = ${main.r.toFixed(2)} for the ${main.pairs.length} ${lines.length > 1 || cmp === 'pool' ? COURSE_NAMES[prep].toLowerCase() + ' ' : ''}students with both: ${corrWords(main.r)}.${mineL && mineL.r != null ? ` ${esc(mineL.name)}'s ${mineL.pairs.length}: r = ${mineL.r.toFixed(2)}.` : ''}` : '';
  const ixlAt = asOfLine(labAsOf(secs, false)), gbAt = asOfLine(labAsOf(secs, true));   // the IXL export and the gradebook can be from different days: say both
  const asOfC = ixlAt && gbAt && ixlAt !== gbAt ? `IXL ${ixlAt}, Focus ${gbAt}` : ixlAt || gbAt;
  return `${boardHead(title, [labCmpWords(prep, cmp), `average score on ${yName} by how much of ${xShort} is at goal`, asOfC])}
    <div class="labRows" style="--lhead:9.5"><div class="labRow one"><div class="labPlot labCorr">${body}
      <p class="labAxis"><b>Across:</b> ${esc(xShort)} skills at goal${m ? ` (of ${m})` : ''}. <b>Up:</b> the average on ${esc(yName)} of the students in each range, ${CORR_MIN} or more to a point.${rLine ? ` ${rLine}` : ''}</p>
      ${offUnit}${short.length ? `<p class="labAxis">${esc(short.map(l => l.name).join(', '))}: not enough students in each range yet for a line.</p>` : ''}${noneVs ? `<p class="labAxis">${esc(noneVs)}: no student has both a score on ${esc(yName)} and ${esc(xShort)} yet.</p>` : ''}${dropped.length && drawn.some(l => l.name === allCourse(prep)) ? `<p class="labAxis">Left off the course's line: ${esc(dropped.join(', '))} (too few students there outside the class lines).</p>` : ''}</div></div></div>`;
}
// Every chart for Focus scores only when comparing whole courses, each row 15 students or more.
function labFullSuite(prep, ids, rowsBy, series) { return prep === 'both' && rowsBy === 'course' && series.length > 0 && series.every(x => x.st.n >= 15); }
// The tallest bar a histogram or bar graph would draw for these values (a count, or a percent of the row's students).
function histTop(kind, values, max, bin, share, ints) {
  const v = values.filter(x => x != null); if (!v.length) return 1; const c = {};
  const whole = ints != null ? ints : v.every(x => Number.isInteger(x));
  if (kind === 'bar' && whole && Math.floor(max) <= FREQ_MAX) v.forEach(x => { c[x] = (c[x] || 0) + 1; });
  else { const b = kind === 'bar' ? (Math.floor(max) > FREQ_MAX ? Math.ceil(max / 20) : 1) : (bin || autoBin(max)); const { at } = histBins(max, b); v.forEach(x => { const k = at(x); c[k] = (c[k] || 0) + 1; }); }   /* the same bins chartFreq and chartHist draw (CHT-01, CHT-12) */
  const m = Math.max(...Object.values(c)); return share ? m / v.length * 100 : m;
}
const LAB_ONLY_CSS = `
.labLegend{display:flex;gap:calc(var(--bu)*.9);flex-wrap:wrap;font-weight:var(--w-bold);font-size:calc(var(--bu)*1.15);color:var(--navy)}
.labLegend i{display:inline-block;width:16px;height:12px;vertical-align:-1px;margin-right:6px;border-radius:var(--r-xs)}
.lgNote,.labRoundNote{color:var(--ink-soft);font-weight:var(--w-med)}
.lgBox{background:#E4E7EC;border:2px solid var(--navy)} .lgMed{background:var(--navy);width:4px!important} .lgMean{background:var(--white);border:2px solid var(--navy);transform:rotate(45deg);width:10px!important;height:10px!important} .lgOut{border:2px solid var(--navy);border-radius:50%!important;width:12px!important;height:12px!important} .lgDot{background:#9AA3B2;border:2px solid var(--white);outline:1px solid #9AA3B2;border-radius:50%!important;width:12px!important;height:12px!important}
.labRows{display:flex;flex-direction:column;gap:14px}
.labRow{background:var(--white);border-radius:var(--r-l);box-shadow:var(--shadow-2);padding:10px 22px 6px;display:grid;grid-template-columns:calc(var(--bu)*13) 1fr;gap:8px 18px;align-items:center}
.labRow.thin{opacity:.75}
.labGroupHead{font-weight:var(--w-black);font-size:calc(var(--bu)*1.35);letter-spacing:.06em;text-transform:uppercase;color:var(--cc,var(--navy));margin:6px 0 -4px 4px}
.labRow.course{border-left:calc(var(--bu)*.5) solid var(--cc)}
.labVersus{font-weight:var(--w-black);font-size:calc(var(--bu)*1.35);color:var(--navy);margin:2px 0 4px}
.labVs{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap}.labVs b{font-weight:var(--w-bold);color:var(--ink-soft)}.labSelect.side{max-width:230px}
.labNotYet{font-weight:var(--w-bold);color:var(--teal);padding:14px 0}
.labName{font-weight:var(--w-black);font-size:calc(var(--bu)*1.7);line-height:1.1;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.labSide{min-width:0;display:flex;flex-direction:column;gap:calc(var(--bu)*.35)}
.labAvg{display:flex;align-items:baseline;gap:.4em;color:var(--navy)} .labAvg b{font-weight:var(--w-black);font-size:calc(var(--bu)*2);line-height:1} .labAvg span{font-weight:var(--w-bold);font-size:calc(var(--bu)*1.1);color:var(--ink-soft)}
.labName small{display:block;font-size:calc(var(--bu)*1.1);color:var(--teal);font-weight:var(--w-bold);margin-top:4px} .labName small b{font-size:calc(var(--bu)*1.25);font-weight:var(--w-black)}
.labPlot{min-width:0}
.labSvg{width:100%;height:auto;display:block;overflow:visible}
.labTick{stroke:var(--grid);stroke-width:1} .labTickTxt{font-size:14px;font-weight:var(--w-bold);fill:var(--teal);text-anchor:middle}
.labWhisk{stroke:var(--navy);stroke-width:2;stroke-linecap:round}
.labBox{fill:color-mix(in srgb,var(--cc,var(--turq)) 22%,var(--white));stroke:var(--navy);stroke-width:2}
.labMed{stroke:var(--navy);stroke-width:4;stroke-linecap:round}
.labMean{fill:var(--white);stroke:var(--navy);stroke-width:2}
.labMeanLine{stroke:var(--navy);stroke-width:1.5;stroke-dasharray:3 3;opacity:.6}
.labOut{fill:var(--white);stroke:var(--navy);stroke-width:2}
.labDot{fill:var(--cc,var(--turq));stroke:var(--white);stroke-width:1.5}
.labLbl{font-size:14px;font-weight:var(--w-black);fill:var(--navy)} .labLbl.mid{text-anchor:middle} .labLbl.end{text-anchor:end}
.labStats{grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fit,minmax(calc(var(--bu)*7),1fr));gap:6px 8px;border-top:2px solid var(--grid);padding:8px 0 4px}
.labStats div{display:flex;flex-direction:column;align-items:center;gap:2px;background:var(--cream);border-radius:var(--r-m);padding:6px 4px}
.labStats div.wide{grid-column:span 3;align-items:flex-start;padding-left:10px;text-align:left}
.labStats div.wide b{font-size:calc(var(--bu)*.95);line-height:1.3}
.labStats span{font-size:calc(var(--bu)*.95);font-weight:var(--w-black);letter-spacing:.08em;text-transform:uppercase;color:var(--teal)}
.labStats b{font-weight:var(--w-black);font-size:calc(var(--bu)*1.3)}

.labValues{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px 18px;align-items:flex-start;border-top:2px solid var(--grid);padding:8px 0 4px}
.labHalf{display:flex;flex-direction:column;gap:4px}
.labHalf small{font-size:calc(var(--bu)*1);font-weight:var(--w-bold);color:var(--teal);letter-spacing:.02em}
.labChips{display:flex;flex-wrap:wrap;gap:4px}
.labChips span{min-width:2.2em;padding:.2em .5em;border-radius:var(--r-s);background:var(--cream);border:2px solid var(--grid);font-weight:var(--w-bold);font-size:calc(var(--bu)*1.3);text-align:center}
.labChips span.q{background:var(--paleturq);border-color:var(--turq);font-weight:var(--w-black)}
.labChips span.m{background:var(--navy);color:var(--white);border-color:var(--navy);font-weight:var(--w-black)}
.labChips span.m.gap{background:var(--white);color:var(--navy);border-style:dashed}
.labChips span.out{box-shadow:0 0 0 2px var(--coral)}
.labPlot .chart,.labPlot .labSvg{max-height:min(34vh,calc((100vh - var(--bu)*var(--lhead,11.5) - 120px)/var(--lrows,2) - 34px))} .labRow.one .labPlot .chart{max-height:68vh}
.labStats{gap:4px 6px;padding:6px 0 2px} .labStats div{padding:4px 4px;gap:1px}
.lbTools{background:color-mix(in srgb,var(--cream) 88%,transparent);backdrop-filter:blur(6px);border-radius:var(--r-l);padding:6px 8px;box-shadow:var(--shadow-1)}
@media (max-width:800px){.labRow{grid-template-columns:1fr}.labStats{grid-template-columns:repeat(3,1fr)}.labStats div.wide{grid-column:span 3}}
/* The pie grid fills the board under the heading: its rows share the height left, and in each card the pie takes what
   the name, the counts and any stats leave, so it fits by construction whatever those hold (audit, 4 Nov 2026: sizes
   reckoned from fixed allowances overflowed with stats on, or with ten classes by course). A card never squeezes its
   pie below 7 board units: past that the rows grow and the board scrolls. */
.labPieLegend{font-size:calc(var(--bu)*1.3);gap:calc(var(--bu)*.5) calc(var(--bu)*1.4)}.labPieLegend i{width:calc(var(--bu)*1.05);height:calc(var(--bu)*1.05);vertical-align:-.12em;border:1px solid rgba(22,33,58,.35)}
.labPies{flex:1 1 auto;display:grid;grid-template-columns:repeat(var(--pc,3),minmax(0,1fr));grid-template-rows:var(--prows,none);gap:calc(var(--bu)*.9)}
.labPies>.labGroupHead{grid-column:1/-1;margin:0 0 -6px 4px}.labPies>.lbEmpty{grid-column:1/-1}
.labPie{background:var(--white);border-radius:var(--r-l);box-shadow:var(--shadow-2);border-top:calc(var(--bu)*.45) solid var(--cc,var(--turq));padding:calc(var(--bu)*.6) calc(var(--bu)*1) calc(var(--bu)*.6);display:flex;flex-direction:column;align-items:center;gap:calc(var(--bu)*.25);min-width:0;min-height:0}
.labPie.thin{opacity:.75}
.labPieHead{align-self:stretch;display:flex;align-items:baseline;gap:4px calc(var(--bu)*.8);flex-wrap:wrap}
.labPieHead .labName{font-size:calc(var(--bu)*1.8)}.labPieHead small{font-size:calc(var(--bu)*1.15);font-weight:var(--w-bold);color:var(--teal)}.labPieHead small b{font-weight:var(--w-black)}.labPieHead .labAvg{margin-left:auto}
.labPieBody{align-self:stretch;flex:1 1 auto;min-height:calc(var(--bu)*7);display:flex;align-items:stretch;justify-content:center;gap:calc(var(--bu)*.8);min-width:0}
.labPieArt{flex:1 1 auto;min-width:0;min-height:0;position:relative}
.labPieArt .chart.pie,#lb .labPieArt .chart.pie{position:absolute;inset:0;width:100%;height:100%;max-width:none;max-height:none}   /* #lb: past the board's cap on a circle graph's width (62vw left a phone's pie 242 px wide) */
.labPieKey{flex:none;align-self:center;display:flex;flex-direction:column;gap:calc(var(--bu)*.35);font-weight:var(--w-bold);font-size:calc(var(--bu)*1.3);color:var(--navy);white-space:nowrap}
.labPieKey i{display:inline-block;width:.8em;height:.8em;border-radius:var(--r-xs);margin-right:.35em;vertical-align:-.05em;border:1px solid rgba(22,33,58,.35)}.labPieKey b{font-weight:var(--w-black)}
.labPies.narrow .labPieBody{flex-direction:column}.labPies.narrow .labPieKey{align-self:stretch;flex-direction:row;flex-wrap:wrap;justify-content:center;gap:4px 12px;white-space:normal;font-size:calc(var(--bu)*1.05)}   /* five across: the counts under the pie */
.labPie .labStats,.labPie .labValues{align-self:stretch;flex:none}
.labPie .labStats{grid-template-columns:repeat(4,minmax(0,1fr))}.labPie .labStats div.wide{grid-column:1/-1}.labPie .labStats b{font-size:calc(var(--bu)*1.15)}.labPie .labStats span{font-size:calc(var(--bu)*.8)}   /* stats under a pie: four to a row, so they take two rows, not four */
@media (max-width:1100px) and (orientation:portrait){.labPies{grid-template-columns:repeat(var(--pc2,2),minmax(0,1fr));grid-template-rows:var(--prows2,none)}.labPies.narrow .labPieBody{flex-direction:row}.labPies.narrow .labPieKey{align-self:center;flex-direction:column;white-space:nowrap;font-size:calc(var(--bu)*1.3)}}   /* a tablet on its end: two across */
@media (max-width:640px),(max-height:500px) and (pointer:coarse){.labPies{grid-template-columns:minmax(0,1fr);grid-template-rows:none}.labPies .labPieBody{flex-direction:column;min-height:0}.labPies .labPieArt{position:static}.labPies .labPieArt .chart.pie,#lb .labPies .labPieArt .chart.pie{position:static;height:auto;max-height:62vh}.labPies .labPieKey{align-self:stretch;flex-direction:row;flex-wrap:wrap;justify-content:center;gap:4px 14px;white-space:normal;font-size:calc(var(--bu)*1.3)}}   /* a phone: one pie across at its full width, its counts under it, and the board scrolls (audit: three across left the pies 30 px wide) */
.labAxis{margin:.5em 0 0;font-weight:var(--w-bold);font-size:calc(var(--bu)*1.2);color:var(--ink-soft);line-height:1.4}.labAxis b{color:var(--navy)}
.labCorr .chart{max-height:min(62vh,calc(100vh - var(--bu)*16 - var(--padB)))}
`;
const LAB_CSS = CHART_CSS + LAB_ONLY_CSS;
// One copy of the board's styles: the app injects it here, and the saved Race / Data Lab pages embed the same strings.
document.head.appendChild(Object.assign(document.createElement('style'), { textContent: LB_CSS + LAB_ONLY_CSS }));
function dotsDefault(id) { return !focusSet(id); }
const parseNums = txt => String(txt || '').split(/[\s,;]+/).filter(x => x !== '').map(Number).filter(Number.isFinite);   // an empty box is no numbers, not one zero
/* ---------- Full screen on the board, the screen kept on (Croix, 4 Nov 2026: "can I get a full screen mode that
   request chrome to stay on and not black out") ----------
   Full screen hides the browser's bars; a screen wake lock asks the browser not to dim or sleep while the board shows.
   Chrome lets the lock go whenever the tab is hidden, so it is asked for again when the board is back in view. It goes
   with full screen (Esc, the button, or leaving the board). In full screen the bar fades after a few still seconds and
   comes back with any touch, click or key. */
let lbLock = null, lbLockAsk = null, lbWant = false, lbFsMine = false, lbIdleT = null, lbIdleSince = 0, lbFullWas = false;
const lbFsEl = () => document.fullscreenElement || document.webkitFullscreenElement || null;
const lbFsOK = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
// One request at a time, and a lock that arrives after full screen ended is let go at once (audit, 4 Nov 2026: entering
// full screen signals twice, so two locks were asked for and one was never released; Exit before Chrome answered kept it).
async function lbWake(on) {
  lbWant = on;
  if (!on) { const l = lbLock; lbLock = null; try { if (l) await l.release(); } catch (e) {} return; }
  if (lbLock || lbLockAsk || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  lbLockAsk = (async () => { try { const l = await navigator.wakeLock.request('screen');
      if (!lbWant || lbLock) { try { await l.release(); } catch (e) {} return; }
      lbLock = l; l.addEventListener('release', () => { if (lbLock === l) lbLock = null; }); } catch (e) {} })();   // refused (battery saver, a policy): full screen still works
  try { await lbLockAsk; } finally { lbLockAsk = null; }
}
async function lbFull(on) {
  const d = document.documentElement;
  try { if (on && !lbFsEl()) { lbFsMine = true; await (d.requestFullscreen ? d.requestFullscreen({ navigationUI: 'hide' }) : d.webkitRequestFullscreen()); }
    else if (!on && lbFsEl()) await (document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen()); } catch (e) { if (on) lbFsMine = false; }
  lbFullSync();
}
// The page follows the browser: Esc leaves full screen without asking the page.
function lbFullSync() {
  const on = !!lbFsEl() && !!state.settings.leaderboard; if (!lbFsEl()) lbFsMine = false;
  document.body.classList.toggle('lbFull', on); if (!on) document.body.classList.remove('lbShowTools');
  lbWake(on);
  const b = $('#lbFull'); if (b) { b.setAttribute('aria-pressed', String(on)); b.textContent = on ? 'Exit full screen' : 'Full screen'; }
  if (on && !lbFullWas) lbPoke(); lbFullWas = on;   // the bar shows on the way in, then fades; a redraw of the board leaves it as it is
}
// The room kept at the foot of the board is the bar's own height: on a laptop the bar wraps to two lines, and a fixed
// 96 px left the last row of pies under it (audit). Measured after each draw and when the window changes size.
function lbBarRoom() { const el = $('#lb'); const t = el && el.querySelector('.lbTools'), w = el && el.querySelector('.lbWrap'); if (t && w) w.style.setProperty('--barH', Math.max(0, Math.ceil(innerHeight - t.getBoundingClientRect().top)) + 'px'); }   // from the bar's top edge to the foot of the window
{ let rt = null; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (state.settings.leaderboard) lbBarRoom(); }, 150); }); }
function lbPoke() { if (!document.body.classList.contains('lbFull')) return; document.body.classList.add('lbShowTools'); clearTimeout(lbIdleT); lbIdleSince = Date.now(); lbIdleT = setTimeout(lbIdle, 3500); }
// Still for 3½ seconds: the bar goes. With Options open or a menu in use it looks again, and lets the bar go after 20
// still seconds even so (audit: a menu left holding the focus kept the bar up for good); a control it hides lets go of
// the focus, so a stray key can't change a menu no one can see.
function lbIdle() { const a = document.activeElement; const busy = (lbOptsOpen && $('#lbOpts')) || (a && a.closest && a.closest('.lbTools select'));
  if (busy && Date.now() - lbIdleSince < 20000) { lbIdleT = setTimeout(lbIdle, 3500); return; }
  if (a && a.closest && a.closest('.lbTools') && a.blur) a.blur(); document.body.classList.remove('lbShowTools'); }
document.addEventListener('fullscreenchange', lbFullSync); document.addEventListener('webkitfullscreenchange', lbFullSync);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && document.body.classList.contains('lbFull')) lbWake(true); });
['pointermove', 'pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, lbPoke, { passive: true }));
function renderLeaderboard() {
  const el = $('#lb'); const on = !!state.settings.leaderboard;
  el.classList.toggle('hidden', !on); document.body.classList.toggle('lbMode', on);
  if (!on) { el.innerHTML = ''; if (lbFsEl() && lbFsMine) lbFull(false); else lbFullSync(); return; }   // leaving the board leaves full screen and lets the screen sleep again
  const st = state.settings; const f = st.lbFocus || 'both'; const data = leaderboardData(); const hasBoth = data.some(r => r.prep === 'acc') && data.some(r => r.prep === 'on');
  const lab = st.lbTab === 'lab';
  // One course choice for both tabs (audit, 23 Oct 2026: the Race and the Data Lab each kept their own and disagreed).
  if (!hasBoth && data.length) { st.labPrep = data[0].prep; }
  if (lab && st.labPrep === 'both' && !hasBoth) st.labPrep = (data[0] || {}).prep || 'acc';
  const both = lab && st.labPrep === 'both';
  const cur = both ? null : st.labPrep;
  const { list, groups } = labDatasets(cur || 'acc');
  if (lab && cur && list.length && !list.some(d => d.id === st.labUnit)) st.labUnit = labPickFor(cur);
  if (lab && cur && st.labUnit) st.labPick = { ...(st.labPick || {}), [cur]: st.labUnit };
  const pickA = both ? labPickFor('acc') : null, pickO = both ? labPickFor('on') : null;
  const anyFocus = both ? (focusSet(pickA) || focusSet(pickO)) : focusSet(st.labUnit);
  const fullSuite = both && labCmpFor('both') === 'course' && ['acc', 'on'].every(c => { const id = c === 'acc' ? pickA : pickO; return labSeries(c, id).filter(x => !focusSet(id) || x.st.n >= MIN_N).reduce((a, x) => a + x.st.n, 0) >= 15; });   // counted as the course's row is: Focus scores from the classes shown on their own
  // the chart he picked comes back with the next data set: a Focus set narrows what is offered without saving over it
  const corrOK = !!(!state.board && cur && corrXs(cur).length && corrYs(cur).length);   // IXL and a test: one course, with a gradebook, in Tally itself (a Board save has no rows that pair IXL with a test)
  const kinds = LAB_KINDS.filter(([k]) => (k !== 'corr' || corrOK) && (!anyFocus || fullSuite || FOCUS_KINDS.includes(k))); const kindNow = kinds.some(([k]) => k === st.labKind) ? st.labKind : 'box';
  const one = kindNow === 'line' || kindNow === 'avg' || kindNow === 'corr';   // every row on one chart: the per-row controls don't apply
  const dotKey = both ? 'both|' + pickA + '|' + pickO : st.labUnit;
  const dotsOn = anyFocus && !fullSuite ? false : (st.labDots[dotKey] != null ? !!st.labDots[dotKey] : dotsDefault(both ? pickA : st.labUnit));   // Focus scores are never one dot per student on a projected screen, unless two whole courses are compared
  // The data-set list is units, gradebook assignments and the class's own sets; the 200-odd single skills sit behind one choice.
  const isSkill = !both && (st.labUnit || '').startsWith('skill:'); const mainGroups = groups.filter(g => !/^IXL skills/.test(g.group)), skillGroups = groups.filter(g => /^IXL skills/.test(g.group));
  const tabs = `<div class="seg lbTabs"><button data-tab="race" class="${!lab ? 'on' : ''}">Race</button><button data-tab="lab" class="${lab ? 'on' : ''}">Data Lab</button></div>`;
  const revealLabel = st.labStats === 0 ? 'Show stats' : st.labStats === 1 ? 'Show more' : 'Hide stats';
  const opt = (d, selId) => `<option value="${esc(d.id)}" ${d.id === selId ? 'selected' : ''}>${esc(d.label)}</option>`;
  // Both: one picker per course. The courses move at different speeds, so each side is chosen on its own and remembered
  // on its own (Croix, 24 Oct: "it doesn't make sense to compare the same unit"). Skills sit in their own groups at the end.
  const sidePicker = (c, id, label) => { const G = labDatasets(c).groups; return `<select id="lab${c === 'acc' ? 'A' : 'O'}" class="labSelect side" aria-label="${label} data set">${G.map(g => `<optgroup label="${esc(g.group)}">${g.items.map(d => opt(d, id)).join('')}</optgroup>`).join('')}</select>`; };
  const bothPicker = () => `<span class="labVs">${sidePicker('acc', pickA, 'Accelerated')}<b>vs</b>${sidePicker('on', pickO, 'On-level')}</span>`;
  const courseSeg = hasBoth ? `<div class="seg lbFocus">${[['acc', 'Accelerated'], ['on', 'On-level'], ['both', 'Both']].map(([k, n]) => `<button data-prep="${k}" class="${st.labPrep === k ? 'on' : ''}">${n}</button>`).join('')}</div>` : '';
  // IXL and a test: the unit (across) and the assignment (up), remembered per course
  const corrPickers = () => { const c = corrPick(cur); return `<span class="labVs"><select id="labCx" class="labSelect side" aria-label="IXL unit">${corrXs(cur).map(g => `<optgroup label="${esc(g.group)}">${g.items.map(d => opt(d, c.x)).join('')}</optgroup>`).join('')}</select><b>and</b><select id="labCy" class="labSelect side" aria-label="Test or assignment">${corrYs(cur).map(g => `<optgroup label="${esc(g.group)}">${g.items.map(d => opt(d, c.y)).join('')}</optgroup>`).join('')}</select></span>`; };
  // Compare: each class, the whole course, or one class beside a whole course (the other course's, when both show)
  const cmpNow = labCmpFor(both ? 'both' : cur); const other = c => c === 'acc' ? 'on' : 'acc';
  const cmpClasses = state.order.map(k => state.sections[k]).filter(s => s && !s.placeholder && s.students.length && (both || s.prep === cur));
  const cmpOpts = both ? [['course', 'Each course'], ['class', 'Each class'], ...cmpClasses.map(s => ['vs:' + s.key, `${labShort(s.team || s.label)} vs ${allCourse(other(s.prep)).toLowerCase()}`])]
    : [['class', 'Each class'], ['pool', allCourse(cur) + ' together'], ...cmpClasses.map(s => ['vs:' + s.key, `${labShort(s.team || s.label)} vs ${allCourse(cur).toLowerCase()}`])];
  const cmpSel = lab && (both || cmpClasses.length > 1) ? `<select id="labCmp" class="labSelect" aria-label="Compare">${cmpOpts.map(([v, t]) => `<option value="${esc(v)}" ${v === cmpNow ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>` : '';
  const pickers = kindNow === 'corr' ? corrPickers() : both ? bothPicker() : `
       <select id="labUnit" class="labSelect" aria-label="Data set">${mainGroups.map(g => `<optgroup label="${esc(g.group)}">${g.items.map(d => opt(d, st.labUnit)).join('')}</optgroup>`).join('')}${skillGroups.length ? `<option value="__skill__" ${isSkill ? 'selected' : ''}>A single skill…</option>` : ''}</select>
       ${isSkill ? `<select id="labSkill" class="labSelect" aria-label="Skill">${skillGroups.map(g => `<optgroup label="${esc(g.group.replace(/^IXL skills \(SmartScore\),? ?—? ?/, ''))}">${g.items.map(d => `<option value="${esc(d.id)}" ${d.id === st.labUnit ? 'selected' : ''}>${esc(d.label.replace(/^Unit \d+ · /, ''))}</option>`).join('')}</optgroup>`).join('')}</select>` : ''}`;
  const toggles = kindNow === 'corr' ? '' : `${kindNow === 'hist' ? `<select id="labBin" class="labSelect" aria-label="Bin size"><option value="0">auto bins</option>${(anyFocus && !fullSuite ? [5, 10] : [1, 2, 5, 10]).map(b => `<option value="${b}" ${st.labBin === b ? 'selected' : ''}>bins of ${b}</option>`).join('')}</select>` : ''}
       ${one ? '' : `<button class="pill small" id="labStats" aria-pressed="${st.labStats > 0}">${revealLabel}</button>`}
       ${one ? '' : `<button class="pill small" id="labAvg" aria-pressed="${!!st.labAvg}" title="Each row's average, beside its name and marked on its plot">Average</button>`}
       ${kindNow === 'box' && (!anyFocus || fullSuite) ? `<button class="pill small" id="labDots" aria-pressed="${dotsOn}">Dots</button>` : ''}
       ${(both ? (pickA === 'grade:course' || /^skill:/.test(pickA)) : (st.labUnit === 'grade:course' || /^skill:/.test(st.labUnit || ''))) ? '' : `<div class="seg small" id="labPct" title="Show each student's score as points or as a percent of the maximum"><button data-pct="0" class="${st.labPct ? '' : 'on'}">Points</button><button data-pct="1" class="${st.labPct ? 'on' : ''}">%</button></div>`}
       ${(anyFocus && !fullSuite) || one ? '' : `<button class="pill small" id="labValues" aria-pressed="${!!st.labValues}">Values</button>`}
       ${kindNow === 'box' && (!anyFocus || fullSuite) ? `<button class="pill small" id="labTukey" aria-pressed="${!!st.labTukey}">Outliers</button>` : ''}`;
  const nOpts = (toggles.match(/<(button|select|div class="seg)/g) || []).length;
  if (!lab || !nOpts) lbOptsOpen = false;   // no Options button on screen: nothing is open (audit: left true, the full-screen bar never faded)
  const controls = lab
    ? `${courseSeg}${cmpSel}${pickers}<select id="labKind" class="labSelect" aria-label="Show as">${kinds.map(([k, n]) => `<option value="${k}" ${kindNow === k ? 'selected' : ''}>${n}</option>`).join('')}</select>${nOpts ? `<button class="pill small" id="lbOpts" aria-pressed="${lbOptsOpen}" aria-expanded="${lbOptsOpen}">Options</button><div class="lbOptsBox">${toggles}</div>` : ''}`
    : (hasBoth ? `<div class="seg lbFocus">${[['both', 'Both'], ['acc', 'Accelerated'], ['on', 'On-level']].map(([k, n]) => `<button data-focus="${k}" class="${f === k ? 'on' : ''}">${n}</button>`).join('')}</div>` : '');
  el.innerHTML = `<div class="lbWrap">${lab ? labMarkup(st.labPrep, st.labUnit, st.labStats, st.labTukey, dotsOn, st.labValues, kindNow) : lbMarkup(data, f)}</div>
    <div class="lbTools ${lbOptsOpen ? 'open' : ''}">${tabs}${controls}${lbFsOK() ? `<button class="pill small" id="lbFull" aria-pressed="${!!lbFsEl()}" title="Full screen, and the screen stays on while the board shows">${lbFsEl() ? 'Exit full screen' : 'Full screen'}</button>` : ''}<button class="pill small exitPill" id="lbExit" title="Press and hold for 1½ seconds to exit"><span class="ring"></span>Hold to exit</button></div>`;
  lbBarRoom();
  const lo = el.querySelector('#lbOpts'); if (lo) lo.onclick = () => { lbOptsOpen = !lbOptsOpen; el.querySelector('.lbTools').classList.toggle('open', lbOptsOpen); lo.setAttribute('aria-expanded', lbOptsOpen); lo.setAttribute('aria-pressed', lbOptsOpen); };   /* the toggles fold behind Options; the card stays open while the chart is changed */
  el.querySelectorAll('[data-focus]').forEach(b => b.onclick = () => { st.lbFocus = b.dataset.focus; if (st.lbFocus !== 'both') st.labPrep = st.lbFocus; save(); renderLeaderboard(); });
  el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { st.lbTab = b.dataset.tab; save(); renderLeaderboard(); });
  // a course switch keeps what was showing: the same assignment (or skill, grade, data set) in the other course when it
  // has one, else what that course showed last (Croix: "when I switched between classes, it was resetting")
  el.querySelectorAll('[data-prep]').forEach(b => b.onclick = () => { const from = st.labPrep, to = b.dataset.prep; if (from === to) return;
    if (from !== 'both' && st.labUnit) st.labPick = { ...(st.labPick || {}), [from]: st.labUnit };
    if (to === 'both') { /* each side keeps its own last pick */ }
    else { const m = from !== 'both' ? labMatch(from, st.labUnit) : null; st.labUnit = m || (st.labPick || {})[to] || ''; }
    st.labPrep = to; save(); renderLeaderboard(); });
  const lc = $('#labCmp'); if (lc) lc.onchange = () => { if (both) st.labRows = lc.value; else st.labCmp = { ...(st.labCmp || {}), [cur]: lc.value }; save(); renderLeaderboard(); };
  const cx = $('#labCx'); if (cx) cx.onchange = () => { st.labCorr = { ...(st.labCorr || {}), [cur]: { x: cx.value } }; save(); renderLeaderboard(); };   // a new unit brings its own test
  const cy = $('#labCy'); if (cy) cy.onchange = () => { st.labCorr = { ...(st.labCorr || {}), [cur]: { x: corrPick(cur).x, y: cy.value } }; save(); renderLeaderboard(); };
  const fb = $('#lbFull'); if (fb) fb.onclick = () => lbFull(!lbFsEl());
  lbFullSync();
  const pa = $('#labA'); if (pa) pa.onchange = () => { st.labPick = { ...(st.labPick || {}), acc: pa.value }; save(); renderLeaderboard(); };
  const po = $('#labO'); if (po) po.onchange = () => { st.labPick = { ...(st.labPick || {}), on: po.value }; save(); renderLeaderboard(); };
  const sel = $('#labUnit'); if (sel) sel.onchange = () => { if (sel.value === '__skill__') { const cur = (state.settings.currentUnit || {})[st.labPrep]; const g = skillGroups.find(x => cur && new RegExp('[,—] Unit ' + cur + '$').test(x.group)) || skillGroups[0]; st.labUnit = g.items[0].id; } else st.labUnit = sel.value; save(); renderLeaderboard(); };
  const sks = $('#labSkill'); if (sks) sks.onchange = () => { st.labUnit = sks.value; save(); renderLeaderboard(); };
  const lk = $('#labKind'); if (lk) lk.onchange = () => { st.labKind = lk.value; save(); renderLeaderboard(); };
  el.querySelectorAll('[data-pct]').forEach(b => b.onclick = () => { st.labPct = b.dataset.pct === '1'; save(); renderLeaderboard(); });
  const lb = $('#labBin'); if (lb) lb.onchange = () => { st.labBin = Number(lb.value); save(); renderLeaderboard(); };
  const ls = $('#labStats'); if (ls) ls.onclick = () => { st.labStats = (st.labStats + 1) % 3; save(); renderLeaderboard(); };
  const la = $('#labAvg'); if (la) la.onclick = () => { st.labAvg = !st.labAvg; save(); renderLeaderboard(); };
  const ld = $('#labDots'); if (ld) ld.onclick = () => { st.labDots[dotKey] = !dotsOn; save(); renderLeaderboard(); };
  const lv = $('#labValues'); if (lv) lv.onclick = () => { st.labValues = !st.labValues; save(); renderLeaderboard(); };
  const lt = $('#labTukey'); if (lt) lt.onclick = () => { st.labTukey = !st.labTukey; save(); renderLeaderboard(); };
  let hold; const start = e => { e.preventDefault(); $('#lbExit').classList.add('holding'); hold = setTimeout(() => { state.settings.leaderboard = false; view = { mode: 'home', unit: null }; noticesOpen = false; save(); render(); }, 1500); };   // always land on the Overview: it carries no student names
  const stop = () => { clearTimeout(hold); const b = $('#lbExit'); if (b) b.classList.remove('holding'); };
  const b = $('#lbExit'); b.onpointerdown = start; b.onpointerup = stop; b.onpointerleave = stop; b.onpointercancel = stop;
  b.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) start(e); }; b.onkeyup = stop; b.onblur = stop;
  // A long press on a touch screen otherwise opens the copy/paste or context menu and cancels the pointer — swallow it.
  b.oncontextmenu = e => e.preventDefault(); b.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); b.onselectstart = e => e.preventDefault();
}
function enterProjected() {
  state.settings.hideNames = true;                       // projected mode always starts, and ends, with names hidden
  state.settings.leaderboard = true;
  const t = $('#toast'); t.classList.remove('show'); clearTimeout(toastT);
  save(); render();
}
// The embedded DM Sans, for the pages that leave the room (reports, still owed, the digest, the guide, seating prints):
// they are separate documents, so each carries the face itself — still no network request.
// The theme tokens (colours, radii, heights, weights), for a page saved out of Tally: one source, the app's own.
function tokensCss() { return (document.getElementById('tallyTokens') || {}).textContent || ''; }
function printFontCss() { const m = ((document.getElementById('tallyFont') || {}).textContent || '').match(/@font-face\s*\{[^}]*\}/); return m ? m[0] : ''; }
function downloadLeaderboard(which) {
  const data = leaderboardData(); const st = state.settings; const lab = which === 'lab';
  const both = st.labPrep === 'both', pickA = both ? labPickFor('acc') : null, dotKey = both ? 'both|' + pickA + '|' + labPickFor('on') : st.labUnit;   // the same key the screen reads (15 Nov 2026 audit); labMarkup still keeps Focus scores off the dots unless two whole courses are compared
  const dotsOn = !both && focusSet(st.labUnit) ? false : (st.labDots[dotKey] != null ? !!st.labDots[dotKey] : dotsDefault(both ? pickA : st.labUnit));   // Focus scores are never one dot per student on a projected screen
  const body = lab ? labMarkup(st.labPrep, st.labUnit, st.labStats, st.labTukey, dotsOn, st.labValues, ($('#labKind') || {}).value) : lbMarkup(data, st.lbFocus);
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${lab ? 'Data Lab' : 'IXL Race'}</title>
<style>${printFontCss()}</style>
<style>${tokensCss()}
*{box-sizing:border-box}html,body{margin:0;height:100%}body{font-family:"DM Sans",system-ui,sans-serif;color:var(--navy);background:var(--cream)}
${LB_CSS}${LAB_CSS}</style></head><body><div class="lbWrap">${body}</div></body></html>`;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = (lab ? 'Data-Lab-' : 'IXL-Race-') + (data.map(r => r.date).filter(Boolean).sort().pop() || todayISO()) + '.html';   /* the local day, not the UTC one (15 Nov 2026 audit) */ a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast(lab ? 'Saved the Data Lab page: no names; it does contain each class\'s values.' : 'Saved the Race page: class totals only, no names.', false, 4500, true);
}

/* ---------- file sniffing: xlsx / csv / html-table-as-.xls / tab-text-as-.xls / real binary .xls ---------- */
// pdf.js (vendor/) reads a PDF's text with positions. The library and its worker are inert text at the end of the
// page until the first PDF: then the library runs on the page and the worker starts as a blob worker (the CSP allows
// inline and blob scripts and nothing from the network; on file:// a browser can refuse the blob worker, and pdf.js
// then runs it on the page). One worker serves every PDF after that; fonts are never loaded.
let pdfWorker = null;
async function isPdf(f) { try { const u8 = new Uint8Array(await f.slice(0, 5).arrayBuffer()); return u8[0] === 0x25 && u8[1] === 0x50 && u8[2] === 0x44 && u8[3] === 0x46; } catch (e) { return false; } }
function pdfLib() {
  if (typeof pdfjsLib === 'undefined') { const lib = document.getElementById('tallyPdfLib'); if (!lib || !lib.textContent.trim()) throw new Error('PDF reading is not in this copy of Tally');
    const el = document.createElement('script'); el.textContent = lib.textContent; document.head.appendChild(el);
    if (typeof pdfjsLib === 'undefined') throw new Error('PDF reading could not start in this browser'); }
  if (!pdfjsLib.GlobalWorkerOptions.workerSrc) { const w = document.getElementById('tallyPdfWorker'); pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([w ? w.textContent : ''], { type: 'text/javascript' })); }
  return pdfjsLib;
}
async function pdfTextPages(buf) {
  const lib = pdfLib(); if (!pdfWorker || pdfWorker.destroyed) pdfWorker = new lib.PDFWorker();
  const task = lib.getDocument({ data: buf, worker: pdfWorker, isEvalSupported: false, disableFontFace: true, useSystemFonts: false, stopAtErrors: false });
  let doc; try { doc = await task.promise; } catch (e) { try { await task.destroy(); } catch (x) {} if (!['InvalidPDFException', 'PasswordException', 'MissingPDFException'].includes(e && e.name)) { try { pdfWorker.destroy(); } catch (x) {} pdfWorker = null; } throw e; }   // a bad file leaves the worker fine; anything else starts a fresh one next time
  const pages = [];
  try { for (let n = 1; n <= doc.numPages; n++) { const pg = await doc.getPage(n); const tc = await pg.getTextContent(); pages.push(tc.items.filter(i => typeof i.str === 'string').map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5], w: i.width, h: i.height }))); pg.cleanup(); } }
  finally { await doc.destroy(); }
  return pages;
}
async function fileToRows(f) {
  const buf = await f.arrayBuffer(); const u8 = new Uint8Array(buf);
  if (u8[0] === 0x50 && u8[1] === 0x4B) return xlsxToRows(buf);                        // zip → xlsx
  if (u8[0] === 0xD0 && u8[1] === 0xCF && u8[2] === 0x11 && u8[3] === 0xE0) throw new Error('This is an old binary Excel (.xls) file. Open it in Excel or Google Sheets and save as .xlsx or .csv, then import that.');
  let text;
  if ((u8[0] === 0xFF && u8[1] === 0xFE) || (u8[0] === 0xFE && u8[1] === 0xFF)) text = new TextDecoder(u8[0] === 0xFF ? 'utf-16le' : 'utf-16be').decode(u8);
  else text = new TextDecoder().decode(u8);
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  const head = text.slice(0, 512).trim();
  if (/^</.test(head) && /<table/i.test(text)) {                                         // HTML table pretending to be .xls
    const doc = new DOMParser().parseFromString(text, 'text/html'); const rows = [];
    const outer = [...doc.querySelectorAll('table')].filter(t => !t.parentElement.closest('table'));
    outer.forEach(table => [...table.querySelectorAll('tr')].filter(tr => tr.closest('table') === table).forEach(tr => {
      const row = []; [...tr.children].forEach(td => { if (!/^t[hd]$/i.test(td.tagName)) return; const t = td.textContent.replace(/\s+/g, ' ').trim(); const span = Math.max(1, parseInt(td.getAttribute('colspan') || '1', 10) || 1); for (let i = 0; i < span; i++) row.push(t === '' ? null : t); });
      rows.push(row);
    }));
    return rows;
  }
  return csvToRows(text);   // comma- or tab-separated: csvToRows tells which
}
const isNum = v => v != null && v !== '' && !isNaN(Number(String(v).replace(/%$/, '')));
// Generic gradebook grid: a header row with a name column and assignment columns; students down.
// Returns { students:[names], assignments:[{name, category, max, values:[...], missing}] } or null.
function parseGradebook(rows) {
  const isT = v => typeof v === 'string' && v.trim() !== '';
  const idLike = /\b(id|number|no\.?|#)\b/i;
  const nameHdr = /^(student|students|student name|name|full name|last, first|last name)\b/i;
  const looksName = v => isT(v) && /^[A-Za-zÀ-ɏ][^\d]*,\s*[A-Za-zÀ-ɏ]/.test(v.trim());
  let h = -1, nameCol = -1;
  for (let i = 0; i < Math.min(rows.length, 40); i++) {
    const r = rows[i] || []; const texts = r.filter(isT).length; if (texts < 3) continue;
    const nc = r.findIndex(v => isT(v) && nameHdr.test(v.trim()) && !idLike.test(v.trim()));
    const nx = rows[i + 1] || [];
    if (nc >= 0 && (nx.some(looksName) || nx.filter(isT).length >= 2)) { h = i; nameCol = nc; break; }
  }
  if (h < 0) {   // fallback: a row with ≥3 text cells followed by a row with a "Last, First" cell
    for (let i = 0; i < Math.min(rows.length, 40) - 1; i++) {
      const r = rows[i] || [], nx = rows[i + 1] || [];
      if (r.filter(isT).length >= 3 && nx.some(looksName)) { h = i; nameCol = nx.findIndex(looksName); break; }
    }
  }
  if (h < 0 || nameCol < 0) return null;
  const hdr = rows[h];
  const skipExact = /^(id|student id|student number|student #|local id|grade|overall|overall grade|letter grade|letter|total|average|avg|percent|percentage|period|section|email|username|absences|tardies|comments?|teacher|course)$/i;
  const skipPattern = /^(semester|sem|quarter|q\d|term|t\d|final|current|overall|cumulative)\b.*\b(total|average|avg|percent|grade|points)$|^grade level$|^gradebook grade$|\bgrade$/i;
  const cols = []; hdr.forEach((v, c) => { if (c === nameCol || !isT(v)) return; const t = v.trim(); if (skipExact.test(t) || skipPattern.test(t)) return; cols.push({ c, name: t }); });
  // the course grade column (Focus: "Grade" holding "79% C") lets the grading model prove each assignment's category
  const overallCol = hdr.findIndex((v, c) => c !== nameCol && isT(v) && /^(grade|overall|overall grade|percent|percentage|current grade|gradebook grade)$/i.test(v.trim()));
  const idCol = hdr.findIndex((v, c) => c !== nameCol && isT(v) && /^(student id|id|student number|student #|local id)$/i.test(v.trim()));
  if (cols.length < 1) return null;
  const isPP = v => isT(v) && /^(points? possible|max(imum)?( points)?|out of|total points|possible)/i.test(v.trim());
  let maxRow = null; for (let i = Math.max(0, h - 3); i < rows.length; i++) { const r = rows[i] || []; if (r.some(isPP)) { maxRow = r; break; } }
  const catRow = h > 0 && !(rows[h - 1] || []).some(isPP) ? rows[h - 1] : null;
  /* 14 Nov 2026 (review): "Late", "-" and "*" were read as a zero and "I", "Inc", "E", "X", "N/A" as excused. Those
     were guesses: Focus's custom grades are set by the district, and each one either leaves the grade out or scores it
     zero. Only the words that can mean one thing are read here now; any other text is kept as a code (a.codes) and the
     teacher says once, per course, how Focus counts it (grades.js: applyCodes, the "Decide" dialog). */
  const excusedRe = /^(ng|ex|exc|excused|exempt)$/i, missingRe = /^(m|nhi|missing)$/i;
  const codes = cols.map(() => ({})), pctCells = cols.map(() => []);
  const examples = [];
  const rawCells = cols.map(() => []);
  const students = [], ids = [], overall = [], data = cols.map(() => []), status = cols.map(() => []), unread = cols.map(() => 0), excusedN = cols.map(() => 0), pct = cols.map(() => false), fracMax = cols.map(() => null);
  const st = (j, v) => status[j].push(v);
  for (let i = h + 1; i < rows.length; i++) {
    const r = rows[i] || []; const nm = r[nameCol];
    if (!isT(nm) || r.some(isPP)) continue;
    if (/^(class )?(average|mean|median|total)/i.test(nm.trim())) continue;
    if (/\((inactive|withdrawn|dropped|transferred)\)\s*$/i.test(nm)) continue;   // a marked-inactive row leaves; a student with nothing entered yet stays (no grade until something is scored)
    students.push(nm.trim());
    ids.push(idCol >= 0 && r[idCol] != null ? String(r[idCol]).trim() : '');
    { const ov = overallCol >= 0 ? r[overallCol] : null; const m = ov != null && String(ov).match(/^\s*(-?\d+(?:\.\d+)?)\s*%/); overall.push(m ? Number(m[1]) : (typeof ov === 'number' ? ov : null)); }
    cols.forEach((col, j) => {
      let v = r[col.c]; rawCells[j].push(v == null ? '' : String(v).trim()); if (v == null || String(v).trim() === '') { data[j].push(null); st(j, 'blank'); return; }
      if (typeof v === 'number') { data[j].push(v); st(j, 'score'); return; }
      const t = String(v).trim();
      let m;
      if ((m = t.match(/^(-?\d+(?:\.\d+)?)\s*-\s*-?\d+(?:\.\d+)?\s*%\s*(?:-\s*[A-F][+-]?)?$/i))) { data[j].push(Number(m[1])); st(j, 'score'); return; }   // Focus: "16.5 - 79 % - C"
      if (/^nhi\b/i.test(t)) { data[j].push(null); st(j, 'missing'); return; }                                                                              // Focus: "NHI Not Handed In"
      if ((m = t.match(/^(-?\d+(?:\.\d+)?)\s*%$/))) { pct[j] = true; pctCells[j].push(data[j].length); data[j].push(Number(m[1])); st(j, 'score'); return; }
      if ((m = t.match(/^(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/))) { data[j].push(Number(m[1])); st(j, 'score'); fracMax[j] = fracMax[j] == null ? Number(m[2]) : (fracMax[j] === Number(m[2]) ? fracMax[j] : NaN); return; }
      if (/^-?\d+(\.\d+)?$/.test(t)) { data[j].push(Number(t)); st(j, 'score'); return; }
      if (/^z$/i.test(t)) { data[j].push(0); st(j, 'score'); return; }
      if (excusedRe.test(t)) { data[j].push(null); st(j, 'excused'); excusedN[j]++; return; }
      if (missingRe.test(t)) { data[j].push(null); st(j, 'missing'); return; }
      codes[j][data[j].length] = t.slice(0, 24); data[j].push(null); st(j, 'unread'); unread[j]++; if (examples.length < 3 && !examples.includes(t)) examples.push(t);
    });
  }
  if (students.length < 2) return null;
  uniqueNames(students, ids);
  const seen = {};
  const assignments = cols.map((col, j) => {
    let max = maxRow && isNum(maxRow[col.c]) ? Number(maxRow[col.c]) : null;
    let name = col.name, category = catRow && isT(catRow[col.c]) && !isNum(catRow[col.c]) ? catRow[col.c].trim() : '';
    let assignedOn = '', due = '';
    if (/\n/.test(name)) {   // Focus puts title, points, and dates on separate lines of one header cell
      const lines = name.split(/\n/).map(x => x.trim()).filter(Boolean);
      name = lines[0];
      lines.slice(1).forEach(l => { let mm; if ((mm = l.match(/^(\d+(?:\.\d+)?)\s*points?$/i))) max = max || Number(mm[1]); else if ((mm = l.match(/^assigned\s+(\S+)/i))) assignedOn = mm[1]; else if ((mm = l.match(/^due\s+(\S+)/i))) due = mm[1]; });
    } else {
      const m = name.match(/(\d+(?:\.\d+)?)\s*(?:pts?|points)\b/i) || name.match(/\/\s*(\d+(?:\.\d+)?)\s*$/); if (!max && m) max = Number(m[1]);
      name = name.replace(/\s*\(?\d+(?:\.\d+)?\s*(?:pts?|points)\)?\s*/i, ' ').replace(/\s+\d{1,2}\/\d{1,2}(\/\d{2,4})?\s*$/, '').trim();
    }
    if (!max && fracMax[j] != null && !isNaN(fracMax[j])) max = fracMax[j];
    // A percent cell is a percent OF the column's points. With the points known ("20 Points" in the header) "50%" is
    // 10 points; only a column with no points anywhere is read as out of 100 (review, 14 Nov: one "50%" cell used to
    // turn a 20-point column into a 100-point one, so a 15 out of 20 counted as 15%).
    const pctOnly = pct[j] && !(max > 0);
    if (pct[j]) { if (max > 0) pctCells[j].forEach(i => { if (data[j][i] != null) data[j][i] = Math.round(data[j][i] / 100 * max * 100) / 100; }); else max = 100; }
    // A score below zero or over twice the points is a typing slip, not a score: it is left out and shown to the teacher.
    data[j].forEach((v, i) => { if (status[j][i] === 'score' && v != null && (v < 0 || (max > 0 && v > 2 * max))) { codes[j][i] = String(rawCells[j][i]).slice(0, 24); data[j][i] = null; status[j][i] = 'unread'; unread[j]++; } });
    const categoryFromFile = !!category;
    if (!category) category = /\b(test|exam|assessment|benchmark)\b/i.test(name) ? 'Assessments' : /\bixl\b/i.test(name) ? 'IXL' : /\bquiz\b/i.test(name) ? 'Quizzes' : 'Classwork';
    seen[name] = (seen[name] || 0) + 1; if (seen[name] > 1) name = name + ' (' + seen[name] + ')';
    const vals = data[j]; const missing = status[j].filter(t => t === 'missing').length;   // NHI only: a blank (not graded yet) is out of the grade, so it isn't missing work (audit, 24 Oct)
    return { name, category, categoryFromFile, max, values: vals, status: status[j], missing, excused: excusedN[j], unread: unread[j], percent: pctOnly, assignedOn, due, ...(Object.keys(codes[j]).length ? { codes: codes[j] } : {}), _col: col };
  }).filter(a => a.values.some(v => v != null) || a.status.some(x => x === 'missing') || !!a.codes);   // an all-NHI column still counts as zeros in Focus; only a column nobody has anything in is dropped
  if (!assignments.length) return null;
  const raw = {}; assignments.forEach((a, j) => { raw[a.name] = rawCells[cols.findIndex(c => c === a._col)] || []; delete a._col; });
  return { students, ids, overall: overall.some(v => v != null) ? overall : null, assignments, unread: assignments.reduce((a, x) => a + x.unread, 0), examples, raw };
}
/* ---------- course-wide IXL pools ----------
   When IXL is exported for the whole course (no section code in the file name), every student in the course is in one
   file. The file is kept as state.pools[prep]; each class made from a Focus gradebook (sec.pool = true) is carved from
   it: its roster names are matched against the pool and the class gets exactly those students' columns. */
const PERIOD_ORD = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
// The class already in Tally for an IXL export's period (any key but the export's own), same course first.
function periodTwin(meta) {
  const prep = meta.accelerated ? 'acc' : 'on';
  const c = state.order.map(k => state.sections[k]).filter(x => x && x.key !== meta.key && !x.placeholder && Number(x.period) === meta.period);
  return c.find(x => x.prep === prep) || (c.length === 1 ? c[0] : null);
}
function materialize(sec) {
  const pool = state.pools[sec.prep];
  if (pool && sec.fromSection && sec.date && pool.date && sec.date > pool.date) { sec._keys = null; return; }   // the class's own newer IXL export stays (audit: a gradebook import used to undo it)
  if (pool) sec.fromSection = false;
  if (!pool) { sec.students = sec.students || []; sec.skills = sec.skills || []; sec.scores = sec.scores || []; sec.awaitingPool = true; return; }
  // No roster means no students — never the whole course (an emptied roster once handed a class all 91 pool students).
  const idx = rosterState(sec).count ? poolIdx(sec) : []; const was = Array.isArray(sec.students) ? sec.students.slice() : [], wasKeys = Array.isArray(sec.students) ? ixlList(sec).map(x => x.key) : [];
  const pkeys = ixlList({ students: pool.students }).map(x => x.key); sec.poolKeys = idx.map(i => pkeys[i]);
  sec.students = idx.map(i => pool.students[i]); sec.skills = pool.skills; sec.scores = pool.scores.map(row => idx.map(i => row[i]));
  sec.date = pool.date; sec.file = pool.file; sec.importedAt = pool.importedAt; sec.awaitingPool = false; sec.placeholder = false; sec.allBlank = !sec.scores.some(r => r.some(v => v != null));
  sec._keys = null; rekeyCarved(sec, was, wasKeys); carryBest(sec, was); mergeBest(sec); snapshot(sec);
}
// 15 Nov 2026 audit (IMP-01): a class keyed its students "Name#n" in its own order and now keys them by the course export.
// The same names in the same places are the same roster lines, so what the class keeps by key (best scores, a student's
// skill skips, IXL accounts set aside, history) moves to each student's new key; otherwise nothing moves.
function rekeyClass(sec, map) { if (!Object.keys(map).length) return; const to = new Set(Object.values(map)); const re = o => { if (!o || typeof o !== 'object') return o; const out = {}; for (const k in o) if (!(k in map) && !to.has(k)) out[k] = o[k]; for (const k in o) if (k in map) out[map[k]] = o[k]; return out; };
  if (sec.best) for (const sk in sec.best) sec.best[sk] = re(sec.best[sk]); sec.studentSkips = re(sec.studentSkips || {}); sec.ignored = re(sec.ignored || {}); if (sec.bestIds) sec.bestIds = re(sec.bestIds); (sec.history || []).forEach(h => { h.per = re(h.per); if (h.pu) for (const u in h.pu) h.pu[u] = re(h.pu[u]); if (h.own) for (const u in h.own) h.own[u] = re(h.own[u]); }); }
function rekeyCarved(sec, was, wasKeys) { if (was.length !== sec.students.length || was.some((n, i) => n !== sec.students[i])) return; const now = ixlList(sec).map(x => x.key), map = {}; wasKeys.forEach((k, i) => { if (k !== now[i]) map[k] = now[i]; }); rekeyClass(sec, map); }
// 15 Nov 2026 audit (CTR-01): the best score is kept per class, so a student who moves to another class of the course
// brings his kept best scores with him, matched by his course key. Only on proof that it is the same person: the class he
// left saw the same Focus Student ID on his roster line (`bestIds`, kept like `best`) as the class he joined. And only a
// student new to the class, a name the course export holds once and no class of the course ever kept as a second "#1".
// No ID on either side: nothing moves (round 2: a withdrawn student's bests once went to a later student of his name).
function carryBest(sec, was) { const pool = state.pools[sec.prep]; if (!pool || !sec.students.length) return; const ids = {}; try { buildRows(sec).forEach(r => { if (r.ixl != null && r.key && r.id) ids[r.key] = String(r.id); }); } catch (e) {} sec.bestIds = { ...(sec.bestIds || {}), ...ids }; const pl = ixlList({ students: pool.students }); const once = new Set(pl.filter(x => !x.dup).map(x => x.key)); const had = new Set(was || []);
  const sibs = state.order.map(k => state.sections[k]).filter(x => x && x.pool && x.prep === sec.prep && x.best); const twin = new Set(); sibs.forEach(o => { for (const sk in o.best) for (const k in (o.best[sk] || {})) { const m = k.match(/^(.*)#([1-9]\d*)$/); if (m) twin.add(m[1]); } });
  const mine = ixlList(sec).filter(x => !had.has(x.name) && once.has(x.key) && !twin.has(x.name) && ids[x.key]).map(x => x.key); if (!mine.length) return; sec.best = sec.best || {};
  sibs.filter(x => x !== sec).forEach(o => { for (const sk in o.best) { const from = o.best[sk]; if (!from) continue; mine.forEach(k => { if (!o.bestIds || o.bestIds[k] !== ids[k]) return; const v = from[k]; if (v == null) return; const row = sec.best[sk] = sec.best[sk] || {}; if (row[k] == null || v > row[k]) row[k] = v; }); } }); }
// The pool students a class could still claim: everyone in the course not already matched by another class of the same prep.
// Returns pool ixlList entries (with their pool keys, so two students who share a name stay distinct).
// A student another class of the course matches by exact name (or alias) is that class's: a loose match here may not
// take them (audit, 22 Oct 2026: "PRYOR, GRE" on one roster took GREER PRYOR's IXL row from another class).
function poolRows(sec) { const pool = state.pools[sec.prep]; if (!pool) return [];
  const view = x => ({ ...x, students: pool.students, skills: pool.skills, scores: pool.scores, _keys: null, poolKeys: null, ignored: {} });
  const taken = {}; state.order.map(k => state.sections[k]).filter(x => x && x !== sec && x.pool && x.prep === sec.prep && rosterState(x).count).forEach(o => { try { buildRows(view(o)).forEach(r => { if (r.ixl != null && r.key && (r.tier === 'exact' || r.tier === 'alias')) taken[r.key] = true; }); } catch (e) {} });
  const mine = buildRows(view(sec)); const own = new Set(mine.filter(r => r.key && (r.tier === 'exact' || r.tier === 'alias')).map(r => r.key));
  Object.keys(taken).forEach(k => { if (own.has(k)) delete taken[k]; });   // two classes naming the same student exactly: leave it to the roster fixer, as before
  return (Object.keys(taken).length ? buildRows({ ...view(sec), ignored: taken }) : mine).filter(r => r.status === 'ok' && r.ixl != null); }
function poolIdx(sec) { return poolRows(sec).map(r => r.ixl); }
function poolLeftovers(sec) {
  const pool = state.pools[sec.prep]; if (!pool) return [];
  const taken = new Set(); state.order.map(k => state.sections[k]).filter(x => x !== sec && x.pool && x.prep === sec.prep).forEach(x => poolIdx(x).forEach(i => taken.add(i)));
  return ixlList(pool).filter(x => !taken.has(x.i));
}
// `orExisting` (a few words on why): the dialog opened by itself because the file's students are in no class — offer the way back.
function askNewClass(fileName, gb, orExisting) {
  return new Promise(resolve => {
    const used = new Set(state.order.map(k => state.sections[k].period).filter(Boolean));
    const m = $('#modal'); m.classList.remove('hidden');
    m.innerHTML = `<div class="panel narrow"><header><h2>New class from this gradebook</h2><button id="mClose" aria-label="Close">×</button></header>
      <div class="body one"><p><b>${esc(fileName)}</b> · ${plural(gb.students.length, 'student')}${orExisting ? ', ' + esc(orExisting) : ''}. Which period is this, and which course?</p>
        <div class="field"><label>Period</label><div class="seg" id="ncPeriod">${[1, 2, 3, 4, 5, 6, 7].map(n => `<button data-p="${n}" ${used.has(n) ? 'disabled title="already a class"' : ''}>${n}</button>`).join('')}</div></div>
        <div class="field"><label>Course</label><div class="seg" id="ncPrep"><button data-prep="acc">Accelerated</button><button data-prep="on">On-level</button></div></div>
        ${state.pools.acc || state.pools.on ? '' : '<p class="ghint">Import each course\'s IXL export when you have it.</p>'}<p class="ghint warnline" id="ncWarn" hidden></p>
        <div class="rp-actions"><button class="pill" id="ncMake" disabled>Make the class</button><button class="pill pale" id="mCancel">Skip this file</button>${orExisting ? '<button class="pill pale" id="ncExisting">It belongs to a class I already have</button>' : ''}</div></div></div>`;
    const done = v => { m.classList.add('hidden'); m.innerHTML = ''; resolve(v); };
    if (orExisting) $('#ncExisting').onclick = () => done('__pick__');
    m._cancel = () => done(null); $('#mClose').onclick = m._cancel; $('#mCancel').onclick = m._cancel; m.onclick = e => { if (e.target === m) done(null); };
    let period = null, prep = null; const arm = () => { $('#ncMake').disabled = !(period && prep); };
    m.querySelectorAll('#ncPeriod button').forEach(b => b.onclick = () => { period = Number(b.dataset.p); m.querySelectorAll('#ncPeriod button').forEach(x => x.classList.toggle('on', x === b)); arm(); });
    // A student is in one class per course: say so when this gradebook's names already sit in another class of that course.
    const overlap = pr => { const mine = new Set(gb.students.map(n => norm(n))); return state.order.map(k => state.sections[k]).filter(x => x.prep === pr && !x.placeholder).map(x => ({ x, n: parseRosterText(x.roster).filter(r => mine.has(norm(r.display))).length })).filter(o => o.n); };
    m.querySelectorAll('#ncPrep button').forEach(b => b.onclick = () => { prep = b.dataset.prep; m.querySelectorAll('#ncPrep button').forEach(x => x.classList.toggle('on', x === b)); const ov = overlap(prep); const w = $('#ncWarn'); w.hidden = !ov.length; w.textContent = ov.length ? `${ov.map(o => `${o.n} of these students ${o.n === 1 ? 'is' : 'are'} already in ${o.x.label}`).join('; ')}: they would appear in both classes. Fix the roster of whichever class is wrong afterwards.` : ''; arm(); });
    $('#ncMake').onclick = () => {
      const key = 'period-' + period; const label = `${PERIOD_ORD(period)} Period · ${prep === 'acc' ? 'Accelerated' : 'On-level'}`;
      state.sections[key] = { key, label, autoLabel: label, period, pool: true, accelerated: prep === 'acc', prep, threshold: prep === 'acc' ? DEFAULT_THR.acc : DEFAULT_THR.on,
        date: null, file: '', importedAt: new Date().toISOString(), students: [], skills: [], scores: [], roster: '', rosterAt: null, skipRoster: false,
        excluded: state.skips[prep], ignored: {}, aliases: {}, hiddenUnits: {}, studentSkips: {}, history: [], team: '', placeholder: false, allBlank: false, best: null, receipts: {}, _keys: null };
      const held = state.pendingCfg[key]; if (held) { const s0 = state.sections[key]; ['threshold', 'roster', 'rosterAt', 'skipRoster', 'ignored', 'aliases', 'studentSkips', 'history', 'gradeHistory', 'seating', 'seatInfo', 'qArchive', 'stuNotes', 'family', 'practice', 'confForms', 'reportLog', 'overrides', 'hiddenUnits'].forEach(f => { if (held[f] != null) s0[f] = held[f]; }); if (held.label) s0.label = held.label; delete state.pendingCfg[key]; }   // a backup loaded before the class existed
      if (!state.order.includes(key)) state.order.push(key); state.active = key;
      done(key);
    };
  });
}
const gradebookRosterText = gb => gb.students.map((n, i) => (gb.ids && gb.ids[i] ? gb.ids[i] + '\t' : '') + n).join('\n');
// When a pasted roster and the gradebook disagree on who is in the class, the notice offers the gradebook's list.
function rosterVsGradebook(sec) {
  const gb = sec.grades; if (!gb || !rosterState(sec).count) return null;
  const have = new Set(parseRosterText(sec.roster).map(r => norm(r.display))); const inGb = new Set(gb.students.map(n => norm(n)));
  const added = gb.students.filter(n => !have.has(norm(n))), gone = parseRosterText(sec.roster).map(r => r.display).filter(d => !inGb.has(norm(d)));
  return added.length || gone.length ? { added, gone } : null;
}
// Which class a gradebook file belongs to, read from its students. A class's Focus list (its last gradebook, else its
// roster) is compared by student ID and by name; a class that has neither yet is compared through the IXL name matcher.
// The file is placed without asking only when it is plainly that class: at least 80 % of its students are in the class,
// at least 60 % of the class is in the file, and no other class holds more than 40 % of them. Through the IXL matcher
// (which leaves hyphenated and double surnames for the fixer) the bar is 60 % with no other class above 20 %.
// Anything less asks, and the dialog says why. `taken` holds the classes another file in the same drop already went
// to — a second one asks.
const AUTO_SHARE = 0.8, AUTO_BACK = 0.6, AUTO_RIVAL = 0.4, AUTO_SHARE_IXL = 0.6, AUTO_RIVAL_IXL = 0.2;
function matchSection(gb, taken) {
  const N = gb.students.length, names = gb.students.map(n => norm(n)), ids = (gb.ids || []).map(x => String(x || '').trim());
  const rows = state.order.map(k => {
    const sec = state.sections[k]; let n = 0, size = 0, via = 'focus';
    const g = sec.grades && sec.grades.students && sec.grades.students.length ? sec.grades : null;
    const list = g ? g.students.map((nm, i) => ({ name: norm(nm), id: String((g.ids || [])[i] || '').trim() })) : parseRosterText(sec.roster).map(r => ({ name: norm(r.display), id: String(r.id || '').trim() }));
    if (list.length) { const byId = new Set(list.map(x => x.id).filter(Boolean)), byName = new Set(list.map(x => x.name)); n = names.filter((nm, i) => (ids[i] && byId.has(ids[i])) || byName.has(nm)).length; size = list.length; }
    else if (sec.students && sec.students.length && !sec.placeholder) { try { n = buildRows({ ...sec, roster: gb.students.join('\n') }).filter(r => r.status === 'ok' && r.ixl != null).length; } catch (e) {} size = sec.students.length; via = 'ixl'; }
    return { key: k, label: sec.label, n, size, via, share: N ? n / N : 0, back: size ? n / size : 0 };
  }).sort((a, b) => b.n - a.n);
  const a = rows[0], b = rows[1];
  const suggest = a && a.n >= Math.max(Math.min(3, N), N / 2) && (!b || a.n > b.n) ? a.key : null;
  let why = '';
  if (!a || !a.n) why = state.order.length ? 'None of its students are in a class yet.' : '';
  else if (b && b.share > (a.via === 'ixl' ? AUTO_RIVAL_IXL : AUTO_RIVAL)) why = `Its students are split between ${a.label} (${a.n}) and ${b.label} (${b.n}).`;
  else if (N < 3) why = `It has only ${plural(N, 'student')}: too few to place by itself.`;
  else if (a.share < (a.via === 'ixl' ? AUTO_SHARE_IXL : AUTO_SHARE)) why = `Only ${a.n} of its ${plural(N, 'student')} ${a.n === 1 ? 'is' : 'are'} in ${a.label}.`;
  else if (a.back < AUTO_BACK) why = `It has only ${a.n} of the ${a.size} students in ${a.label}.`;
  else if (taken && taken.has(a.key)) why = `Another file in this drop already went to ${a.label}.`;
  const nowhere = !a || !a.n || a.share < 0.15 || (a.n < 3 && a.share < 0.5);   // a shared name or two is not a class: that file starts a new one (a tiny file that IS mostly one class still asks)
  return { rows, best: a || null, suggest, auto: a && a.n && !why ? a.key : null, why, nowhere };
}
function pickSection(fileName, gb, mt) {
  return new Promise(resolve => {
    const m = $('#modal'); m.classList.remove('hidden');
    const preview = gb.assignments.slice(0, 6).map(a => esc(a.name)).join(', ') + (gb.assignments.length > 6 ? ', …' : '');
    mt = mt || matchSection(gb); const best = mt.suggest; const hit = {}; mt.rows.forEach(r => { hit[r.key] = r.n; });   // each chip carries its own count, so the highlighted one never claims more than the sentence above it
    m.innerHTML = `<div class="panel narrow"><header><h2>Which class is this gradebook?</h2><button id="mClose" aria-label="Close">×</button></header>
      <div class="body one"><p><b>${esc(fileName)}</b><br>${plural(gb.students.length, 'student')} · ${plural(gb.assignments.length, 'assignment')}: ${preview}${gb.unread ? `<br><span class="warnline">${plural(gb.unread, 'cell')} couldn't be read (${esc(gb.examples.map(x => '“' + x + '”').join(', '))}) and will count as no score.</span>` : ''}</p>
      ${mt.why ? `<p class="ghint" id="pickWhy">${esc(mt.why)}</p>` : ''}
      <div class="picks">${state.order.map(k => `<button class="chip${k === best ? ' on' : ''}" data-sec="${esc(k)}">${esc(state.sections[k].label)}${hit[k] ? ` <small>· ${hit[k]} of ${gb.students.length}</small>` : ''}</button>`).join('')}<button class="chip${!best && mt.nowhere ? ' on' : ''}" data-sec="__new__">+ New class${mt.nowhere && state.order.length ? ' <small>· no class has these students</small>' : ''}</button></div>
      <div class="rp-actions"><button class="pill pale" id="mCancel">Skip this file</button></div></div></div>`;
    const done = v => { m.classList.add('hidden'); m.classList.remove('private'); m.innerHTML = ''; resolve(v); };
    m._cancel = () => done(null); $('#mClose').onclick = m._cancel; $('#mCancel').onclick = m._cancel; m.onclick = e => { if (e.target === m) done(null); };
    m.querySelectorAll('[data-sec]').forEach(b => b.onclick = () => done(b.dataset.sec));
  });
}

// A button and its menu (the header's ⋯, the class bar's ⋯, the grid's list of later units). An invisible overlay
// swallows the tap that dismisses the menu (on the panel "outside" is a student's cell); Escape closes and returns focus;
// arrows, Home and End move between items. Choosing an item closes the menu and puts focus back on the button first, so
// a dialog the item opens returns there. Only one menu is open at a time, and a re-render (an import finishing, a file
// dropped) closes it — its key listener and overlay never outlive it. `place` positions a floating menu when it opens;
// such a menu closes if the window is resized or the page scrolls under it.
let closeOpenMenu = null;
function wireMenu(mb, menu, place) {
  menu.setAttribute('role', 'menu'); menu.querySelectorAll('button').forEach(b => { if (!b.getAttribute('role')) b.setAttribute('role', 'menuitem'); });
  let openedAt = 0; const onMove = e => { if (e && e.target && e.target.nodeType === 1 && menu.contains(e.target)) return; if (e && e.type === 'scroll' && Date.now() - openedAt < 400) return; closeMenu(); };   // the scroll that brought the button into view isn't the user leaving
  const closeMenu = () => { menu.classList.add('hidden'); mb.setAttribute('aria-expanded', 'false'); const ov = $('#menuOverlay'); if (ov) ov.remove(); document.removeEventListener('keydown', onKey, true); window.removeEventListener('resize', onMove); document.removeEventListener('scroll', onMove, true); if (closeOpenMenu === closeMenu) closeOpenMenu = null; };
  const onKey = e => { const items = [...menu.querySelectorAll('button')]; const i = items.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); mb.focus(); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus(); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); items[e.key === 'Home' ? 0 : items.length - 1].focus(); }
    else if (e.key === 'Tab') { setTimeout(() => { if (!menu.contains(document.activeElement)) closeMenu(); }, 0); } };
  mb.onclick = e => { e.stopPropagation(); if (!menu.classList.contains('hidden')) { closeMenu(); return; } if (closeOpenMenu) closeOpenMenu();
    openedAt = Date.now(); menu.classList.remove('hidden'); mb.setAttribute('aria-expanded', 'true'); const ov = document.createElement('div'); ov.id = 'menuOverlay'; ov.onclick = ev => { ev.stopPropagation(); closeMenu(); }; document.body.appendChild(ov);
    document.addEventListener('keydown', onKey, true); closeOpenMenu = closeMenu; if (place) { place(); window.addEventListener('resize', onMove); document.addEventListener('scroll', onMove, true); }
    const first = menu.querySelector('button'); if (first) first.focus(); };
  menu.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { const open = !menu.classList.contains('hidden'); closeMenu(); if (open) mb.focus(); }, true));   // capture: before the item's own handler
  return closeMenu;
}
// Keep a menu that hangs from its button inside the window: the header wraps on a narrow screen and its ⋯ lands on the left.
function keepInside(menu) { menu.style.right = ''; menu.style.left = ''; const r = menu.getBoundingClientRect(); if (r.left < 8) menu.style.right = (r.left - 8) + 'px'; else if (r.right > innerWidth - 8) menu.style.right = (r.right - innerWidth + 8) + 'px'; }
const EYE_ON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

/* ---------- render ---------- */
let lastViewKey = '';
let landOnCurrent = false;   // on arriving at a class grid (or moving "Working in"), bring the current unit and Ahead into view: late in the year the early units are the ones to scroll back to
// Nothing in a save may leave Tally blank: if a screen can't be drawn, say so and keep the ways out working.
function render() {
  if (view.mode !== 'settings') sheetGone();   // the passphrase sheet never outlives the Settings page (19 Dec 2026)
  try { renderInner(); }
  catch (e) { console.error('Tally: render failed', e); try { const gw = $('#gridwrap'); $('#empty').classList.add('hidden'); $('#app').classList.remove('hidden');
    if (gw) gw.innerHTML = `<div class="gsec" style="margin:24px;padding:22px"><h3>This screen couldn't be drawn</h3><p>Something in Tally's data didn't make sense here (${esc(String(e && e.message || e)).slice(0, 160)}). Your data is still in this browser.</p><p style="display:flex;gap:8px;flex-wrap:wrap"><button class="pill" id="rfHome">Go to the Overview</button><button class="pill pale" id="rfSave">Full save</button><button class="pill pale" id="rfOpen">Open a save</button></p></div>`;
    const h = $('#rfHome'); if (h) h.onclick = () => { view = { mode: 'home', unit: null }; render(); }; const sv = $('#rfSave'); if (sv) sv.onclick = () => saveFull(); const op = $('#rfOpen'); if (op) op.onclick = () => $('#file').click(); } catch (x) {} }
}
function renderInner() {
  if (closeOpenMenu) closeOpenMenu();   // a menu never outlives the screen it was opened on (its key listener and overlay go with it)
  document.querySelectorAll('#aheadMenu').forEach(m => m.remove());   // the grid's floating list of later units belongs to one render
  rowCache = new Map();   // students.js name-match cache: never outlives one render
  attCache = new Map();   // home.js attention items per class: the tabs, the cards and the list read the same answer once per render
  const has = state.order.length > 0;
  if (state.board) { renderBoardOnly(); return; }
  const focusId = document.activeElement && document.activeElement.id && !document.activeElement.closest('#modal') ? document.activeElement.id : null;
  const viewKey = view.mode + '|' + (view.unit || '') + '|' + (view.sub || '') + '|' + (view.q || '') + '|' + (view.stu ? view.stu.key + '/' + view.stu.name : '') + '|' + (view.hub ? 'hub' : state.active); if (viewKey !== lastViewKey) { lastViewKey = viewKey; const gw = $('#gridwrap'); if (gw) gw.scrollTop = 0; landOnCurrent = true; }
  $('#empty').classList.toggle('hidden', has);
  if (!has) {   // the landing: after a course export with no class yet, say what landed and what comes next instead of "Drop here" again
    const li = state.lastImport, pools = ['acc', 'on'].filter(p => state.pools[p]); const d = $('#drop');
    d.querySelector('h2').innerHTML = pools.length ? `${pools.length === 2 ? 'Both course exports are in' : (pools[0] === 'acc' ? 'Accelerated' : 'On-level') + ' course export is in'}<span>.</span>` : storageFragile ? 'Open your newest Full save<span>.</span>' : 'Drop your IXL and Focus exports here<span>.</span>';
    $('#launch').textContent = storageFragile && !pools.length ? 'Open a save' : 'Choose files';
    { const fine = d.querySelector('.fine'); if (fine) fine.textContent = storageFragile && !pools.length ? 'It is the newest tally-full file in your Downloads or Drive (on the classroom panel, the newest tally-board file). Or drop IXL and Focus exports here to start fresh.' : 'A Full save opens the same way. Student data stays in this browser.'; }
    const lp = d.querySelector('p'); lp.hidden = !pools.length; lp.textContent = pools.length ? `Now drop a Focus gradebook for each period${pools.length === 1 ? ` (and the ${pools[0] === 'acc' ? 'on-level' : 'accelerated'} IXL export when you have it)` : ''}.` : '';
    let r = d.querySelector('.himport'); if (li && (li.lines.length || li.fails.length)) { if (!r) { r = document.createElement('div'); r.className = 'himport'; d.appendChild(r); } r.classList.toggle('warn', !!li.fails.length); r.innerHTML = `<h3>Last import <small>${esc(fmtTime(li.at))}</small></h3><ul>${li.lines.map(l => `<li><b>${esc(l.label)}</b>: ${esc(l.text)}</li>`).join('')}${li.fails.map(f => `<li class="bad"><b>Couldn't read</b>: ${esc(f)}</li>`).join('')}</ul>`; } else if (r) r.remove(); }
  else { const r = $('#drop .himport'); if (r) r.remove(); }
  $('#app').classList.toggle('hidden', !has);
  // Header: three places (Classes, Students, Board), search, the names switch, a More menu, Import. Before the first
  // import there is nowhere to go yet, so only the Guide and Import show.
  $('#search').classList.toggle('hidden', !has);
  $('#rail').classList.toggle('hidden', !has); document.body.classList.toggle('has', has); $('#btnHide').classList.toggle('hidden', !has); $('#btnGuide0').classList.toggle('hidden', has);
  $('#btnTicket').classList.toggle('hidden', !has || !sitInUse());   // a ticket for a student, from anywhere (tickets.js, 18 Dec 2026)
  renderLeaderboard();
  const hb = $('#btnHide'), hidden = !!state.settings.hideNames;
  hb.setAttribute('aria-pressed', String(!hidden));   // pressed = names showing
  hb.title = hidden ? 'Names are hidden (initials only): tap to show them' : 'Names are showing: tap to hide them before projecting';
  hb.setAttribute('aria-label', hidden ? 'Student names: hidden' : 'Student names: showing');
  hb.innerHTML = hidden ? EYE_OFF : EYE_ON;
  renderKeep();
  if (seatSolving && !(view.mode === 'seating')) seatAbort();
  document.body.classList.toggle('details', !!state.settings.details);
  document.body.classList.toggle('home', has && view.mode === 'home'); document.body.classList.toggle('grades', has && ['grades', 'students', 'student', 'reports', 'settings', 'tests'].includes(view.mode)); document.body.classList.toggle('seating', has && view.mode === 'seating');
  if (!has) return;
  if (view.mode !== 'settings') pageGuard = null;   // only the Settings page asks before you leave it
  if (!state.sections[state.active]) state.active = state.order[0];
  if (view.mode === 'students' && stuClass && !state.sections[stuClass]) stuClass = '';
  renderRail(); renderChead();
  if (view.mode === 'home') { $('#notices').innerHTML = ''; renderHome(); }
  else if (view.mode === 'students') { $('#notices').innerHTML = ''; renderStudentsView(); }
  else if (view.mode === 'student') { $('#notices').innerHTML = ''; renderProfile(); }
  else if (view.mode === 'reports') { $('#notices').innerHTML = ''; renderBar(); renderReportsPage(); }
  else if (view.mode === 'settings') { $('#notices').innerHTML = ''; renderBar(); renderSettingsPage(); }
  else if (view.mode === 'tests') { $('#notices').innerHTML = ''; renderBar(); renderTests(state.sections[state.active]); }
  else { renderNotices(); renderBar(); renderGrid(); }
  if (focusId && document.activeElement === document.body) { const el = document.getElementById(focusId); if (el && !el.disabled) { try { el.focus({ preventScroll: true }); } catch (e) {} } }
}
// A Tally that holds a Board file: the Board, and a card to open it from. Nothing else renders — there is nothing else in the file.
function renderBoardOnly() {
  $('#empty').classList.add('hidden'); $('#app').classList.remove('hidden');
  ['#search', '#rail', '#btnHide', '#btnGuide0', '#btnTicket'].forEach(id => $(id).classList.add('hidden'));
  document.body.classList.remove('home', 'grades', 'seating', 'has'); document.body.classList.add('boardOnly');
  state.settings.hideNames = true;
  $('#chead').innerHTML = ''; $('#notices').innerHTML = '';
  const b = state.board; const when = b && b.saved ? fmtDate(localDayOf(b.saved)) : '';
  $('#gridwrap').innerHTML = `<div class="boardCard"><h2>Board save</h2><p>${when ? 'Saved ' + esc(when) + ' · ' : ''}${plural(state.order.length, 'class')} · no names</p><button class="pill" id="openBoard">Open the Board</button></div>`;
  $('#openBoard').onclick = () => enterProjected();
  renderLeaderboard();
}
// A tab's dot means "something here you can do today" — the same warnings the Overview lists, nothing else.
function sectionWarn(s) { return attentionItems(s).some(x => x.level === 'warn'); }
/* ---------- The rail and the class header (Croix, 7 Nov 2026: "It's difficult to tell sometimes how to navigate or find
   something"; Direction A of the navigation canvas) ----------
   One spine: Tally → a class → a tab. The rail lists All classes, then every class by course with its to-fix count, and
   at its foot the Board, Settings, the Guide and when Tally was last saved. Every class has the same tabs: Grid, Grades,
   Students, Seating, Reports; All classes has Overview, Students, Reports. */
const allScope = () => view.mode === 'home' || (view.mode === 'students' && !stuClass) || ((view.mode === 'reports' || view.mode === 'settings') && !!view.all);
/* Leaving a page that holds unsaved edits (Settings) asks first: every way off a page goes through nav(). */
let pageGuard = null; const nav = fn => { if (!pageGuard) { fn(); return; } Promise.resolve(pageGuard()).then(ok => { if (ok) fn(); }); };   // the Overview and every student: nothing on the rail but All classes is lit
function renderRail() {
  const el = $('#rail'); const all = allScope(); const hub = sitHub(); const warnAll = fixCount(state.order.map(k => state.sections[k]));   // the Overview's count
  const ICO_ALL = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/></svg>';
  const groups = [['acc', 'Accelerated'], ['on', 'On-level']].map(([p, name]) => [name, state.order.filter(k => state.sections[k].prep === p)]).filter(g => g[1].length);
  const other = state.order.filter(k => !['acc', 'on'].includes(state.sections[k].prep)); if (other.length) groups.push(['Classes', other]);
  const one = groups.length === 1;   // one course: no heading over it
  const warnOf = x => attentionItems(x).filter(i => i.level === 'warn').length;
  const item = k => { const x = state.sections[k]; const warn = warnOf(x); const on = !all && !hub && k === state.active;
    return `<button class="rc ${on ? 'on' : ''}" data-k="${esc(k)}" style="--cc:${classColor(x)}" ${on ? 'aria-current="page"' : ''} title="${esc(x.label)}"><span class="dot"></span><span class="lbl">${esc(labShort(x.label))}</span>${warn ? `<span class="vh"> (${plural(warn, 'thing')} to fix)</span><span class="n">${warn}</span>` : ''}</button>`; };
  const lb = state.lastBackup, d = lb ? ageDays(localDay(lb)) : null; const age = lb == null ? 'never' : d === 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days`;
  el.innerHTML = `<h1 class="brand">Tally</h1>
    <button id="btnHome" class="${all ? 'on' : ''}" ${all ? 'aria-current="page"' : ''} title="Every class at a glance, every student, reports for everyone">${ICO_ALL}<span class="lbl">All classes</span>${warnAll ? `<span class="n">${warnAll}</span>` : ''}</button>
    ${sitInUse() ? `<button id="btnTests" class="${hub ? 'on' : ''}" ${hub ? 'aria-current="page"' : ''} title="Tests: the room and the tickets, every class"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9V6.5A1.5 1.5 0 0 1 4.5 5h15A1.5 1.5 0 0 1 21 6.5V9a3 3 0 0 0 0 6v2.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5V15a3 3 0 0 0 0-6z"/><path d="M14.5 5.5v2.4M14.5 10.8v2.4M14.5 16.1v2.4"/></svg><span class="lbl">Tests</span></button>` : ''}
    ${groups.map(([name, keys]) => `${one ? '' : `<div class="sec">${esc(name)}</div>`}${keys.map(item).join('')}`).join('')}
    <div class="foot">
      <button id="btnLb" title="Student screen: Race and Data Lab"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="4" width="19" height="12.5" rx="2"/><path d="M8 20.5h8M12 16.5v4"/></svg>Board</button>
      <button id="btnDetails" role="menuitemcheckbox" aria-checked="${!!state.settings.details}" title="Show everything: full notices, counts, legends"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg>Details view<span class="sw"></span></button>
      <button id="btnSettings" class="${view.mode === 'settings' ? 'on' : ''}" ${view.mode === 'settings' ? 'aria-current="page"' : ''} title="Settings: this class, the course, Tally, files"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>Settings</button>
      <button id="btnGuide" title="A printable guide: the weekly flow and what the words mean"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v16l-8-4-8 4z"/></svg>Guide</button>
      <button id="btnFullSave" title="Everything in Tally, in one file for your school Drive"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>Full save<span class="age ${backupBehind() ? 'due' : ''}">${esc(age)}</span></button>
    </div>`;
  $('#btnHome').onclick = () => nav(() => { view = { mode: 'home', unit: null }; noticesOpen = false; render(); });
  { const bt = $('#btnTests'); if (bt) { bt.onclick = () => { if (!sitHub()) sitOpenHub(); }; sitRailBadge(); } }   // the room and the tickets, every class (tickets.js, 18 Dec 2026)
  el.querySelectorAll('.rc[data-k]').forEach(b => b.onclick = () => nav(() => { if (view.mode === 'settings') { openSettings(b.dataset.k); return; }   // the rail is Settings' class picker
    state.active = b.dataset.k; view = { mode: 'units', unit: null }; noticesOpen = false; search = ''; $('#search').value = ''; save(); render(); }));
  $('#btnLb').onclick = enterProjected; $('#btnSettings').onclick = () => { if (view.mode === 'settings') return; openSettings(); }; $('#btnGuide').onclick = openGuide; $('#btnFullSave').onclick = () => saveFull();
  $('#btnDetails').onclick = () => { state.settings.details = !state.settings.details; save(); render(); };
}
// The class header above the bar: the class (or All classes), its facts, and the tabs.
function renderChead() {
  const el = $('#chead'); const all = allScope();
  const own = view.mode === 'unit' || view.mode === 'student' || view.mode === 'settings' || (view.mode === 'tests' && !!view.code);   // a unit's, a student's or the Settings bar carries a crumb and a name: a row of its own under the tabs
  const barEl = own ? '' : '<div id="bar"></div>', barRow = own ? '<div id="bar" class="own"></div>' : '';
  const tab = (id, label, on, count) => `<button id="${id}" role="tab" aria-selected="${on}" ${on ? 'aria-current="page"' : ''}>${label}${count ? `<small>${count}</small>` : ''}</button>`;
  /* One Actions menu per class (phase 2): everything you do to a class that isn't a tab. Copy the unit being worked in,
     What changed this week, Signed reports, Print, the quarters, a Board save, the class's settings. All classes has the
     Tally-wide ones. Print and Signed reports left the menu for the Reports tab (phase 4). */
  const qd = quarterDue(); const item = (id, label, small) => `<button id="${id}">${label}${small ? `<small>${esc(small)}</small>` : ''}</button>`;
  const actions = all
    ? `${item('mQuarters', qd ? `Close ${esc(Q_NAMES[qd - 1])}` : 'Quarters', qd ? 'ended ' + fmtDate(quarters().ends[qd - 1]) : '')}<hr>${item('mBoardSave', 'Board save', 'no names')}${item('mFullSave', 'Full save')}<hr>${item('mClassLists', 'Class lists…', 'names for Deckhand')}${item('mSettings', 'Settings')}`
    : (() => { const s = state.sections[state.active]; const u = unitsOf(s).find(u => u.current);
      return `${u && !s.placeholder ? item('mCopy', `Copy ${esc(u.short)} to Focus`, s.receipts && s.receipts[u.name] ? 'copied ' + fmtDate(localDayOf(s.receipts[u.name].at)) : '') : ''}${item('mDigest', 'What changed this week')}<hr>${item('mQuarters', qd ? `Close ${esc(Q_NAMES[qd - 1])}` : 'Quarters', qd ? 'ended ' + fmtDate(quarters().ends[qd - 1]) : '')}${item('mBoardSave', 'Board save', 'no names')}<hr>${item('mClassLists', 'Class lists…', 'names for Deckhand')}${item('mSettings', 'Class settings', 'roster, goal')}`; })();
  const actBtn = `<div class="more actWrap"><button class="pill toggle" id="actBtn" aria-haspopup="true" aria-expanded="false">Actions ${ico('down')}</button><div class="menu hidden" id="actMenu">${actions}</div></div>`;
  if (sitHub()) {   // the rail's Tests (tickets.js, 18 Dec 2026): the room and the tickets, whatever the class
    el.innerHTML = `<div class="ch"><h2>Tests</h2></div><div class="tabrow"><div id="ctabs" role="tablist">${tab('hubLive', 'Live', view.xv === 'live')}${tab('hubTickets', 'Tickets', view.xv !== 'live')}</div>${barEl}</div>${barRow}`;
    $('#hubLive').onclick = () => nav(() => { view.xv = 'live'; render(); }); $('#hubTickets').onclick = () => nav(() => { view.xv = 'tickets'; sitBoardStop(); render(); });
    return;
  }
  if (all) {
    const n = state.order.length; const studs = state.order.reduce((a, k) => a + classStudents(state.sections[k]).length, 0);
    el.innerHTML = `<div class="ch"><h2>All classes</h2><span class="meta">${plural(n, 'class')} · ${plural(studs, 'student')}</span><span class="spacer"></span>${actBtn}</div>
      <div class="tabrow"><div id="ctabs" role="tablist">${tab('openOverview', 'Overview', view.mode === 'home')}${tab('btnStudents', 'Students', view.mode === 'students')}${tab('openReports', 'Reports', view.mode === 'reports')}</div>${barEl}</div>${barRow}`;
  } else {
    const s = state.sections[state.active]; const warn = attentionItems(s).filter(x => x.level === 'warn').length;
    const grid = view.mode === 'units' || view.mode === 'unit';
    el.innerHTML = `<div class="ch"><h2><span class="dot" style="--cc:${classColor(s)}"></span>${esc(s.label)}</h2><span class="meta">${s.prep === 'acc' ? 'Accelerated' : s.prep === 'on' ? 'On-level' : ''} · ${plural(s.students.length, 'student')}${dataDate(s) ? ` · IXL of ${fmtDate(dataDate(s))}` : ''}${s.grades ? ` · Focus of ${fmtDate(localDayOf(s.grades.importedAt))}` : ''}</span><span class="spacer"></span>${actBtn}</div>
      <div class="tabrow"><div id="ctabs" role="tablist">${tab('openGrid', 'Grid', grid, warn)}${tab('openGrades', 'Grades', view.mode === 'grades')}${tab('openStudents', 'Students', view.mode === 'students' || view.mode === 'student')}${tab('openSeating', 'Seating', view.mode === 'seating')}${tab('openTests', 'Tests', view.mode === 'tests', xtTabCount(s))}${tab('openReports', 'Reports', view.mode === 'reports')}</div>${barEl}</div>${barRow}`;
    $('#openGrid').onclick = () => nav(() => { view = { mode: 'units', unit: null }; render(); });
    $('#openGrades').onclick = () => nav(() => { view = { mode: 'grades', unit: null }; render(); });
    $('#openStudents').onclick = () => nav(() => { stuClass = state.active; view = { mode: 'students', unit: null }; render(); });
    $('#openSeating').onclick = () => nav(() => { view = { mode: 'seating', unit: null, sub: 'chart' }; seatSel = null; seatPending = null; render(); });
    $('#openTests').onclick = () => nav(() => { view = { mode: 'tests', unit: null }; render(); });
  }
  const oo = $('#openOverview'); if (oo) oo.onclick = () => nav(() => { view = { mode: 'home', unit: null }; noticesOpen = false; render(); });
  const bs = $('#btnStudents'); if (bs) bs.onclick = () => nav(() => { stuClass = ''; view = { mode: 'students', unit: null }; render(); });
  $('#openReports').onclick = () => nav(() => openPrintMenu(all ? null : state.sections[state.active], all));   // the Reports tab: this class's, or every class's from All classes
  wireMenu($('#actBtn'), $('#actMenu'), () => keepInside($('#actMenu')));
  const sNow = all ? null : state.sections[state.active]; const on = (id, fn) => { const b = $(id); if (b) b.onclick = fn; };
  on('#mCopy', () => copyUnit(sNow, unitsOf(sNow).find(u => u.current))); on('#mDigest', () => openDigest(sNow));
  on('#mQuarters', openQuarters); on('#mBoardSave', () => saveBoardFile()); on('#mFullSave', () => saveFull()); on('#mClassLists', openClassLists); on('#mSettings', () => { if (view.mode === 'settings') return; openSettings(sNow ? sNow.key : undefined); });
}
/* The class's inbox (7 Nov 2026, phase 2 of the navigation redesign): the one list of things to fix and notes, the same
   items the Overview groups and the rail counts, here with the fuller sentence and the button that fixes each. Above
   the grid, folded to its count until opened (or open in Details view, or when the grid has nothing to show yet). */
function renderNotices() {
  const s = state.sections[state.active]; const el = $('#notices'); el.innerHTML = ''; noticeCount = { warn: 0, info: 0 };
  const here = view.mode === 'units' || view.mode === 'unit'; if (!here) return;   // Grades, Seating and Students have their own business
  const items = attentionItems(s); const warn = items.filter(i => i.level === 'warn').length, info = items.length - warn; noticeCount = { warn, info };
  if (!items.length) return;
  const rows = buildRows(s); const emptyClass = !rows.length || !s.students.length;   // nothing in the grid yet: the list is the screen's explanation, so it shows without a tap
  const open = noticesOpen || state.settings.details || emptyClass;
  const act = i => i.act === 'roster' ? `<button class="hfix" data-open="roster">${rosterState(s).count ? 'Fix roster' : 'Paste roster'}</button>` : i.act === 'import' ? '<button class="hfix" data-import="1">Import</button>' : i.act === 'gbroster' ? '<button class="hfix" data-gbroster="1">Use the gradebook\'s list</button>'
    : i.go === 'grades' && s.grades ? '<button class="hfix" data-tab="grades">Grades</button>' : i.go === 'student' && i.stu ? `<button class="hfix" data-stu="${esc(i.stu)}">Open</button>` : i.go === 'settings' ? '<button class="hfix" data-open="settings">Settings</button>' : '';
  const dis = i => i.dkey ? `<button class="hdis" data-dismiss="${esc(i.dkey)}" title="Dismiss until a newer Quickview" aria-label="Dismiss: ${esc(i.text)}">${ico('x', 'Dismiss')}</button>` : '';
  const row = i => `<li class="${i.level}"><div class="hline"><i></i><span><b>${esc(i.text.charAt(0).toUpperCase() + i.text.slice(1))}</b>${i.detail ? ` <small>${esc(i.detail)}</small>` : ''}</span>${act(i)}${dis(i)}</div></li>`;
  if (!open) return;   // folded: the count in the bar (noticeChip) is the way in, so the grid keeps its rows
  el.innerHTML = `<div class="hneeds inbox ${warn ? 'warn' : ''}" id="nAtt"><ul class="hatt">${[...items.filter(i => i.level === 'warn'), ...items.filter(i => i.level !== 'warn')].map(row).join('')}</ul></div>`;
  el.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openSettings());
  el.querySelectorAll('[data-tab="grades"]').forEach(b => b.onclick = () => { view = { mode: 'grades', unit: null }; render(); });
  el.querySelectorAll('[data-stu]').forEach(b => b.onclick = () => openProfile(s.key, b.dataset.stu));
  el.querySelectorAll('[data-gbroster]').forEach(b => b.onclick = () => { s.roster = gradebookRosterText(s.grades); s.rosterAt = new Date().toISOString(); s.skipRoster = false; if (s.pool) materialize(s); save(); render(); toast(`Roster for ${esc(s.label)} replaced with the gradebook's ${plural(s.grades.students.length, 'student')}.`, false); });
  el.querySelectorAll('[data-import]').forEach(b => b.onclick = () => $('#file').click());
  el.querySelectorAll('[data-dismiss]').forEach(b => b.onclick = e => { e.stopPropagation(); const ks = b.dataset.dismiss.split(' ').filter(Boolean); const day = todayISO(); state.dismissed = state.dismissed || {}; ks.forEach(k => state.dismissed[k] = day); save(); render();
    toast('Dismissed until a newer Quickview. <button class="tundo" id="disUndo">Undo</button>', false, 5000); const u = $('#disUndo'); if (u) u.onclick = () => { ks.forEach(k => delete state.dismissed[k]); save(); render(); toast('Back on the list.', false, 1500); }; });
}
// The bar's count ("2 to fix · 1 note") opens the inbox above the grid and folds it again. Details view shows it without a tap.
function noticeChip() { const { warn, info } = noticeCount; if (state.settings.details || !(warn + info)) return ''; return `<button class="nchip ${warn ? 'warn' : ''}" id="nToggle" aria-expanded="${noticesOpen}" aria-controls="notices" title="${noticesOpen ? 'Hide' : 'Show'} what needs a look in this class">${warn ? `${warn} to fix` : plural(info, 'note')}${warn && info ? ` <small>· ${plural(info, 'note')}</small>` : ''}</button>`; }
function renderBar() {
  const s = state.sections[state.active]; const units = unitsOf(s); const t = s.threshold;
  let html = '';
  if (view.mode === 'units') {
    const hid = units.filter(u => u.hidden).length;
    html = `${noticeChip()}<span class="meta det">${units.length} units · ${s.skills.length} skills · ${plural(s.students.length, 'student')} · one point per skill at goal (<b>${t}</b>) · IXL export of ${fmtDate(dataDate(s)) || '?'}${dataDate(s) ? ` (${ageText(dataDate(s))})` : ''}</span>
      <div class="spacer"></div>
      <label class="curUnit" title="The unit this course is working in: every unit up to it counts; later units are gathered under Ahead">Working in <select id="curUnit">${units.some(u => u.current) ? '' : '<option value="">— pick —</option>'}${units.filter(u => u.num > ((state.settings.skipFirst || {})[s.prep] || 0)).map(u => `<option value="${u.num}" ${u.current ? 'selected' : ''}>${esc(u.short)}</option>`).join('')}</select></label>
      ${hid ? `<button class="pill toggle" id="mToggleAll" title="Units marked Not assigned leave the grid">${state.settings.showAllUnits ? 'Hide' : 'Show'} ${plural(hid, 'unassigned unit')}</button>` : ''}`;
  } else if (view.mode === 'grades' && s.grades) {
    html = renderGradesBar(s);
  } else if (view.mode === 'seating') {
    html = renderSeatingBar(s);
  } else if (view.mode === 'reports') {
    html = `<span class="meta">${allScope() ? 'Weekly and FAST reports for every class, the IXL still owed, and whose signed reports are back' : 'Weekly and FAST reports, the IXL still owed, and whose signed reports are back'}</span>`;
  } else if (view.mode === 'settings') {
    html = settingsBarHtml();
  } else if (view.mode === 'tests') {
    html = testsBarHtml(s);
  } else {
    const u = units.find(u => u.name === view.unit);
    if (!u) { view = { mode: 'units', unit: null }; return renderBar(); }
    const ex = u.idx.length - u.active.length;
    html = `<div class="crumb"><button id="back">‹ Grid</button><h2>${esc(u.short)}</h2></div>${noticeChip()}<span class="vh">Legend: filled cells are at goal, sand cells below goal, a dot is not started, hatched is skipped. Tap a skill to skip it for the course, a cell to skip it for one student.</span><span class="meta">${esc(u.title)} · ${plural(u.active.length, 'skill')} toward the goal${ex ? ` · ${ex} skipped` : ''} · goal ${t}</span>
      <div class="spacer"></div>
      <button class="pill toggle soft" id="hideUnit" aria-pressed="${u.assigned}" title="Whether this unit counts for the course: tap to change">${u.assigned ? 'Assigned' : 'Not assigned'}</button>
      ${s.receipts[u.name] ? `<button class="pill toggle" id="rcUnit" title="What was copied to Focus, and when">Copied ${fmtDate(localDayOf(s.receipts[u.name].at))}</button>` : ''}
      <button class="pill toggle" id="csvUnit" title="Download this unit as a CSV keyed by student ID">CSV</button>
      <button class="pill onbar" id="copyUnit"><svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>Copy</button>`;
  }
  $('#bar').innerHTML = html; $('#bar').classList.toggle('detail', view.mode !== 'units');

  const back = $('#back'); if (back) back.onclick = () => { view = { mode: 'units', unit: null }; render(); };
  const cu = $('#copyUnit'); if (cu) cu.onclick = () => copyUnit(s, units.find(u => u.name === view.unit));
  const ta = $('#toggleAll'); if (ta) ta.onclick = () => { state.settings.showAllUnits = !state.settings.showAllUnits; save(); render(); };
  const hu = $('#hideUnit'); if (hu) hu.onclick = () => { const u = units.find(u => u.name === view.unit); const want = !u.assigned; const cur = (state.settings.currentUnit || {})[s.prep]; const skip = (state.settings.skipFirst || {})[s.prep] || 0; const byDefault = u.num > 0 ? (u.num > skip && !!cur && u.num <= cur) : startedShare(s, u.idx) >= 0.25; if (want === byDefault) delete state.assigned[s.prep][u.name]; else state.assigned[s.prep][u.name] = want; save(); render(); toast(`${esc(u.short)} ${!u.assigned ? 'assigned' : 'unassigned'} for every ${s.prep === 'acc' ? 'accelerated' : 'on-level'} class`, false); };
  const po = $('#printOwed'); if (po) po.onclick = () => openStillOwed(s);
  const mt = $('#mToggleAll'); if (mt) mt.onclick = () => { state.settings.showAllUnits = !state.settings.showAllUnits; save(); render(); };
  const nt = $('#nToggle'); if (nt) nt.onclick = () => { noticesOpen = !noticesOpen; render(); };
  const cuSel = $('#curUnit'); if (cuSel) cuSel.onchange = () => { state.settings.currentUnit = state.settings.currentUnit || { acc: null, on: null }; state.settings.currentUnit[s.prep] = cuSel.value ? Number(cuSel.value) : null; state.settings.curUnitTouched = { ...(state.settings.curUnitTouched || {}), [s.prep]: true }; state.order.map(k => state.sections[k]).filter(x => x.prep === s.prep).forEach(snapshot); save(); landOnCurrent = true; render(); toast(cuSel.value ? `${s.prep === 'acc' ? 'Accelerated' : 'On-level'} classes are working in <b>Unit ${cuSel.value}</b>: ${(state.settings.skipFirst[s.prep] || 0) + 1 === Number(cuSel.value) ? `Unit ${cuSel.value} counts` : `Units ${(state.settings.skipFirst[s.prep] || 0) + 1}–${cuSel.value} count`}${(() => { const off = units.filter(u => u.num && u.num <= Number(cuSel.value) && u.num > (state.settings.skipFirst[s.prep] || 0) && state.assigned[s.prep][u.name] === false).map(u => u.num); return off.length ? ` (not Unit ${off.join(', ')}: marked Not assigned)` : ''; })()}; work in later units shows under Ahead.` : 'No current unit: no unit counts until you pick one.', false, 5000); };
  const gw = $('#gradesWeights'); if (gw) gw.onclick = () => openWeights(s);
  $('#bar').querySelectorAll('[data-gq]').forEach(b => b.onclick = () => { view.q = Number(b.dataset.gq); render(); });
  const gqz = $('#gradesQuarters'); if (gqz) gqz.onclick = openQuarters;
  $('#bar').querySelectorAll('#seatSub [data-sub]').forEach(b => b.onclick = () => { view.sub = b.dataset.sub; seatSel = null; render(); });
  const sp = $('#seatPrint'); if (sp) sp.onclick = () => openSeatPrint(s); const sw = $('#seatWeights'); if (sw) sw.onclick = () => openSeatWeights(s);
  const gc = $('#gradesCats'); if (gc) gc.onclick = () => { const t = $('.gasg'); if (t) t.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  const cv = $('#csvUnit'); if (cv) cv.onclick = () => downloadUnitCSV(s, units.find(u => u.name === view.unit));
  const rcb = $('#rcUnit'); if (rcb) rcb.onclick = () => openReceipt(s, view.unit);
  if (view.mode === 'tests') xtBarWire(s);
}
function renderRosterPanel(s) {
  const wrap = $('#gridwrap');
  wrap.innerHTML = `<div class="rpanel">
    <div class="rp-l">
      <h3>Paste the roster for ${esc(s.label)}</h3>
      <p>Select the student names in the Focus gradebook (ID columns and all), copy, and paste here: one student per line, in Focus order. Tally will match them to the ${plural(s.students.length, 'IXL name')} in this export.</p>
      <textarea id="rpText" placeholder="Doe, Jane&#10;Smith, John&#10;…" ${state.settings.hideNames ? 'disabled' : ''}>${esc(s.roster)}</textarea>
      ${state.settings.hideNames ? '<p class="warnline">Names are hidden: turn on Show names to paste a roster.</p>' : ''}
      <div class="rp-actions"><button class="pill" id="rpSave">Save roster</button><button class="pill pale" id="rpSkip">Show scores without a roster</button></div>
    </div>
    <div class="rp-r"><div class="report" id="rpReport">${matchReport(s, s.roster)}</div></div>
  </div>`;
  const ta = $('#rpText');
  ta.oninput = () => { $('#rpReport').innerHTML = matchReport(s, ta.value); };
  if (!state.settings.hideNames && !coarse()) ta.focus();
  $('#rpSave').onclick = () => { const txt = ta.value; if (!parseRosterText(txt).length) { toast("Couldn't read any names in that paste.", true); return; } s.roster = txt; s.rosterAt = new Date().toISOString(); s.skipRoster = false; if (s.pool) materialize(s); save(); render(); toast('Roster saved', false); };
  $('#rpSkip').onclick = () => { s.skipRoster = true; save(); render(); };
}
// The unit view's skill names are vertical text wrapped onto a few lines. The header is only as tall as this unit's longest
// name needs (a unit of short names gets a short header) and no name is ever cut: grow the line length until all fit.
const skillHeadH = new Map();
function fitSkillHeads(wrap, key) {
  const tbl = wrap.querySelector('table.grid'); const rots = [...wrap.querySelectorAll('th.skill .rot')]; if (!tbl || !rots.length) return;
  const known = skillHeadH.get(key); if (known) { tbl.style.setProperty('--skh', known + 'px'); return; }
  let hgt = 84; tbl.style.setProperty('--skh', hgt + 'px');
  while (hgt < 220 && rots.some(e => e.scrollWidth > e.clientWidth + 1)) { hgt += 12; tbl.style.setProperty('--skh', hgt + 'px'); }
  if (key && document.fonts && document.fonts.status === 'loaded') skillHeadH.set(key, hgt);   // (a measurement before the font is in would be of the fallback face)
}
function renderGrid() {
  const s = state.sections[state.active]; const units = unitsOf(s); const allRows = buildRows(s); const t = s.threshold;
  const rs = rosterState(s);
  if (!rs.count && !s.skipRoster && !s.placeholder && view.mode === 'units') return renderRosterPanel(s);
  if (view.mode === 'grades') { if (!s.grades) { view = { mode: 'units', unit: null }; return renderGrid(); } return renderGrades(s); }
  if (view.mode === 'seating') return renderSeating(s);
  const q = norm(search);
  const rows = allRows.map((r, i) => ({ ...r, n: i + 1 })).filter(r => !q || norm(r.display).includes(q) || norm(r.sub).includes(q));
  const wrap = $('#gridwrap');
  const nameCell = r => `<td class="stu"><div class="stuname">${r.status === 'ok' && r.tier === 'loose' ? `<button class="nm nmbtn" data-fix="${esc(r.display)}" title="Matched loosely to ${esc(shown(r.ixlName))}: tap to change">${esc(shown(r.display))}</button>` : r.status === 'ok' || r.status === 'rosterOnly' || r.status === 'noAccount' ? `<button class="nm nmbtn" data-prof="${esc(r.display)}" title="Open ${esc(shown(r.display))}'s page: grades, trends, what-ifs">${esc(shown(r.display))}</button>` : `<span class="nm">${esc(shown(r.display))}</span>`}${
      r.status === 'rosterOnly' && s.pool && s.awaitingPool ? '' :   // the course export hasn't arrived: nobody is "not in IXL" yet
      r.status === 'rosterOnly' ? `<button class="flag" data-fix="${esc(r.display)}">NOT IN IXL: FIX</button>` :
      r.status === 'ambiguous' ? `<button class="flag amb" data-fix="${esc(r.display)}">TWO MATCHES: PICK</button>` :
      r.status === 'noAccount' ? `<button class="flag quiet" data-fix="${esc(r.display)}" title="Tap to match this student to an IXL account">no IXL account</button>` :
      r.status === 'ixlOnly' ? `<button class="flag" data-ignore="${esc(r.key)}">NOT ON ROSTER: FIX</button>` :
      (r.sub && !state.settings.hideNames ? `<span class="sub">${esc(r.sub)}</span>` : '')}</div></td>`;
  if (view.mode === 'units') {
    // The grid is the units that count (up to "Working in"), then one column, Ahead, for work in later units — it only
    // speaks for students who have some. Review / unassigned units stay behind their toggle.
    const shownUnits = units.filter(u => u.upcoming ? false : !u.hidden || state.settings.showAllUnits);
    const ahead = units.filter(u => u.upcoming); const aheadOf = r => { if (r.ixl == null) return null; let sum = 0; const where = []; ahead.forEach(u => { const p = points(s, u, r.ixl); if (p) { sum += p; where.push(u); } }); return { sum, where }; };
    const aheadAll = ahead.length ? allRows.map(aheadOf) : []; const nAhead = aheadAll.filter(a => a && a.sum).length;
    const runOf = ahead.length > 1 && ahead.every((u, i) => u.num && (i === 0 || u.num === ahead[i - 1].num + 1)); const span = !ahead.length ? '' : ahead.length === 1 ? ahead[0].short : runOf ? `Units ${ahead[0].num}–${ahead[ahead.length - 1].num}` : plural(ahead.length, 'later unit');
    const checks = reconcile(s);
    let h = `<table class="grid"><thead><tr><th class="idx" scope="col">#</th><th class="stu" scope="col">Student</th>`;
    // One slot per line so every title in the header row sits on the same baseline: title, one-line subtitle, one status
    // (the Focus badge, else when it was copied, else a closed-quarter / now tag), then Copy for assigned units.
    shownUnits.forEach(u => { const ui = units.indexOf(u); const uq = unitClosed(s, u) ? unitQuarterOf(s, u) : null; const rc = checks.find(x => x.unit.name === u.name); const bad = rc ? rc.counts.differ + rc.counts.missing + (rc.maxOK ? 0 : 1) : 0;
      const stat = rc ? `<button class="fcheck ${bad ? 'bad' : rc.counts.stale ? 'stale' : 'ok'}" id="fc${ui}" data-fc="${esc(u.name)}" title="Compare with the Focus column">${!rc.maxOK ? 'Focus: points differ' : bad ? `Focus: ${plural(rc.counts.differ + rc.counts.missing, 'student')} off` : rc.counts.stale ? `Focus: ${rc.counts.stale} up since copy` : rc.counts.accepted ? `Focus ${ico('check', 'matches')} · ${rc.counts.accepted} kept` : `Focus ${ico('check', 'matches')}`}</button>`
        : uq ? `<span class="qtag" title="${qClosed(uq) ? `Quarter ${uq} is closed` : `From Quarter ${uq}, which the class has moved past`}: this unit is still tracked but raises no alerts">Q${uq}${qClosed(uq) ? ' closed' : ''}</span>`
        : u.current && !s.receipts[u.name] ? '<span class="utag now">now</span>' : '';
      // when it was copied stays in the header whatever the badge says (the slot holds both; Copy sits on the row's bottom line)
      const copied = s.receipts[u.name] && !uq ? `<button class="rlink" data-rc="${esc(u.name)}" title="What was copied to Focus, and when">copied ${fmtDate(localDayOf(s.receipts[u.name].at))}</button>` : '';
      h += `<th class="unit ${u.hidden ? 'quiet' : ''} ${u.current ? 'current' : ''} ${uq ? 'qclosed' : ''}" scope="col"><div class="uh"><button class="ulink" data-u="${ui}" aria-label="Open ${esc(u.short)}${u.title ? ': ' + esc(u.title) : ''}, out of ${u.total}" title="${esc(u.title)} · out of ${u.total}"><span class="t">${esc(u.short)}</span><span class="s">${esc(u.title)}</span></button><span class="ustat">${stat}${copied}</span><span class="usub det">out of ${u.total}${u.idx.length !== u.total ? ` · ${u.idx.length - u.total} skipped` : ''}</span><span class="uact"><button class="copy" data-c="${ui}" ${s.placeholder ? 'disabled' : ''} aria-label="Copy ${esc(u.short)} points"><svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>Copy</button></span></div></th>`; });
    if (ahead.length) h += `<th class="ahead" scope="col"><div class="uh"><button class="ulink" id="aheadBtn" aria-haspopup="true" aria-expanded="false" aria-label="Ahead: ${esc(span)}: open one" title="Later units: open one to see its skills, or to count it early"><span class="t">Ahead</span><span class="s">${esc(span)} · skills at goal</span></button></div></th>`;
    h += `</tr></thead><tbody>`;
    if (!rows.length) h += `<tr class="nomatch"><td class="idx"></td><td colspan="${shownUnits.length + 1 + (ahead.length ? 1 : 0)}">No students match “${esc(search)}”.</td></tr>`;
    rows.forEach(r => {
      h += `<tr><td class="idx">${r.n}</td>${nameCell(r)}`;
      shownUnits.forEach(u => {
        const ui = units.indexOf(u);
        if (r.ixl == null) { h += `<td class="pts na ${u.hidden ? 'quiet' : ''}">—</td>`; return; }
        const p = points(s, u, r.ixl); const tot = totalFor(s, u, r.ixl);
        h += `<td class="pts ${p === tot && tot ? 'full' : p === 0 ? 'zero' : ''} ${u.hidden ? 'quiet' : ''} ${tot !== u.total ? 'own' : ''}" data-u="${ui}" tabindex="0" role="button" aria-label="${esc(u.short)}: ${p} of ${tot}: open"><span class="v">${p}<small>/${tot}</small></span></td>`;
      });
      if (ahead.length) { const a = aheadOf(r);
        if (!a || !a.sum) h += `<td class="aheadc none"></td>`;
        else { const w = a.where; const at = w.length === 1 ? w[0].short : w.length === 2 && w.every(u => u.num) ? `Units ${w[0].num} and ${w[1].num}` : `in ${w.length} units`;
          h += `<td class="aheadc" data-u="${units.indexOf(w[0])}" tabindex="0" role="button" aria-label="Ahead: ${plural(a.sum, 'skill')} at goal, ${esc(at)}: open ${esc(w[0].short)}"><b>${plural(a.sum, 'skill')}</b> <small>· ${esc(at)}</small></td>`; } }
      h += `</tr>`;
    });
    h += `</tbody><tfoot><tr><td class="idx"></td><td class="stu">Class average</td>`;
    shownUnits.forEach(u => { let sum = 0, n = 0; allRows.forEach(r => { if (r.ixl != null && r.status !== 'ixlOnly') { sum += points(s, u, r.ixl); n++; } });   /* 15 Nov 2026 audit (IXL-10): the counted class, as the Race and Data Lab measure it: not the NOT ON ROSTER accounts */ h += `<td>${n ? (sum / n).toFixed(1) : '—'}</td>`; });
    if (ahead.length) h += `<td class="aheadc">${nAhead ? plural(nAhead, 'student') + ' ahead' : 'nobody yet'}</td>`;
    h += `</tr></tfoot></table>`;
    wrap.innerHTML = h;
    // The list of later units floats above the page (the table header is its own stacking layer, under the dismiss overlay).
    if (landOnCurrent) { landOnCurrent = false; wrap.scrollLeft = 0; const max = wrap.scrollWidth - wrap.clientWidth; const ath = wrap.querySelector('th.ahead');
      if (max > 0 && wrap.querySelector('th.unit.current')) { const pinned = wrap.querySelector('thead th.stu').getBoundingClientRect().right - wrap.getBoundingClientRect().left; const x0 = wrap.querySelector('table').getBoundingClientRect().left;
        const edges = [...wrap.querySelectorAll('thead th.unit, thead th.ahead')].map(th => th.getBoundingClientRect().left - x0 - pinned); const target = edges.find(e => e >= max - 0.5);
        if (ath && target != null && target > max) ath.style.minWidth = Math.ceil(ath.getBoundingClientRect().width + (target - max)) + 'px';   // widen the last column so the scroll can stop on a column edge
        wrap.scrollLeft = ath && target != null ? target : max; } }
    document.querySelectorAll('#aheadMenu').forEach(m => m.remove());
    const ab = $('#aheadBtn'); if (ab) { const menu = document.createElement('div'); menu.id = 'aheadMenu'; menu.className = 'menu floating hidden';
      menu.innerHTML = ahead.map(u => { const n = aheadAll.filter(a => a && a.where.includes(u)).length; return `<button data-open="${units.indexOf(u)}"><b>${esc(u.short)}</b><span>${esc(u.title)}</span>${n ? `<small>${plural(n, 'student')}</small>` : ''}</button>`; }).join('');
      document.body.appendChild(menu);
      // below the button when there is room for a useful list; otherwise as high as it needs to go to show one, never outside the window
      wireMenu(ab, menu, () => { const r = ab.getBoundingClientRect(); const room = Math.min(440, innerHeight - 24); const top = Math.max(8, Math.min(r.bottom + 8, innerHeight - Math.min(room, 300) - 12)); menu.style.top = top + 'px'; menu.style.maxHeight = Math.max(120, innerHeight - top - 12) + 'px'; menu.style.left = Math.max(8, Math.min(r.left - 8, innerWidth - menu.offsetWidth - 12)) + 'px'; });
      menu.querySelectorAll('[data-open]').forEach(el => el.onclick = () => { view = { mode: 'unit', unit: units[+el.dataset.open].name }; render(); wrap.scrollTop = 0; }); }
    wrap.querySelectorAll('[data-u]').forEach(el => { el.onclick = () => { view = { mode: 'unit', unit: units[+el.dataset.u].name }; render(); wrap.scrollTop = 0; }; if (el.tagName === 'TD') el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); } }; });
    wrap.querySelectorAll('[data-c]').forEach(el => el.onclick = (e) => { e.stopPropagation(); copyUnit(s, units[+el.dataset.c]); });
    wrap.querySelectorAll('[data-fc]').forEach(el => el.onclick = (e) => { e.stopPropagation(); openFocusCheck(s, el.dataset.fc); });
    wrap.querySelectorAll('[data-rc]').forEach(el => el.onclick = (e) => { e.stopPropagation(); openReceipt(s, el.dataset.rc); });
  } else {
    const u = units.find(u => u.name === view.unit); if (!u) { view = { mode: 'units', unit: null }; return renderGrid(); }
    const lessons = []; u.idx.forEach(k => { const L = s.skills[k].lesson; const last = lessons[lessons.length - 1]; if (last && last.name === L) last.n++; else lessons.push({ name: L, n: 1 }); });
    let h = `<table class="grid"><thead><tr class="lessons"><th class="idx"></th><th class="stu"></th><th class="ptsd"></th>`;
    lessons.forEach(L => { const m = L.name.match(/^Lesson\s+([\d.]+)/i); const rest = m ? L.name.slice(m[0].length).replace(/^[:\s]+/, '') : L.name;   // a lesson over one or two skills has room for its number, not for "1.2 CONVE…"
      h += `<th class="lname" colspan="${L.n}" scope="colgroup" title="${esc(L.name)}">${esc(m ? (L.n >= 3 ? m[1] + ' ' + rest : m[1]) : L.name)}</th>`; });
    h += `</tr><tr class="skills"><th class="idx" scope="col">#</th><th class="stu" scope="col"><div class="ukey" aria-hidden="true"><span><i class="lp"></i>At goal</span><span><i class="ll"></i>Below goal</span><span><i class="ln"></i>Not started</span><span><i class="lx"></i>Skipped</span></div>Student</th><th class="ptsd" scope="col">Points<br><span class="usub">of ${u.total}</span></th>`;
    u.idx.forEach(k => { const sk = s.skills[k]; const off = !!s.excluded[skillKey(sk)]; h += `<th class="skill ${off ? 'off' : ''}" scope="col"><button data-x="${k}" aria-pressed="${off}" aria-label="${esc(sk.name)}${off ? ' (excluded)' : ''}"><span class="rot">${esc(sk.name)}</span><span class="sid">${esc(sk.id)}</span></button></th>`; });
    h += `</tr></thead><tbody>`;
    if (!rows.length) h += `<tr class="nomatch"><td class="idx"></td><td colspan="${u.idx.length + 2}">No students match “${esc(search)}”.</td></tr>`;
    rows.forEach(r => {
      h += `<tr><td class="idx">${r.n}</td>${nameCell(r)}`;
      if (r.ixl == null) { h += `<td class="ptsd">—</td>` + u.idx.map(() => `<td class="sc none">—</td>`).join('') + `</tr>`; return; }
      const tot = totalFor(s, u, r.ixl); h += `<td class="ptsd">${points(s, u, r.ixl)}${tot !== u.total ? `<small>/${tot}</small>` : ''}</td>`;
      const mySkips = s.studentSkips[ixlKeyAt(s, r.ixl)] || {};
      u.idx.forEach(k => { const cur = s.scores[k][r.ixl]; const v = eff(s, k, r.ixl); const kk = skillKey(s.skills[k]); const off = s.excluded[kk] ? ' off' : mySkips[kk] ? ' off own' : ''; const dc = ` data-cell="${k}|${r.ixl}" tabindex="0" role="button" aria-label="${esc(s.skills[k].name)}: ${v == null ? 'not started' : v}: ${mySkips[kk] ? 'counting again' : 'skip for this student'}"`; const hist = v != null && v !== cur ? ' best' : ''; const tt = hist ? ` title="Best score ${v} from an earlier export; now ${cur == null ? 'blank' : cur}"` : ''; if (v == null) h += `<td class="sc none${off}"${dc}>·</td>`; else if (v >= t) h += `<td class="sc pass${off}${hist}"${tt}${dc}>${v}</td>`; else h += `<td class="sc low${off}${hist}"${tt}${dc}>${v}</td>`; });
      h += `</tr>`;
    });
    h += `</tbody><tfoot><tr><td class="idx"></td><td class="stu">% of class at goal</td><td class="ptsd"></td>`;
    u.idx.forEach(k => { let n = 0, p = 0; allRows.forEach(r => { if (r.ixl != null && r.status !== 'ixlOnly') { n++; const v = eff(s, k, r.ixl); if (v != null && v >= t) p++; } }); h += `<td>${n ? Math.round(p / n * 100) + '%' : '—'}</td>`; });
    h += `</tr></tfoot></table>`;
    wrap.innerHTML = h;
    fitSkillHeads(wrap, s.prep + '|' + u.name + '|' + u.idx.map(k => s.skills[k].name.length).join(','));
    wrap.querySelectorAll('[data-x]').forEach(el => el.onclick = () => {
      const sk = s.skills[+el.dataset.x]; const key = skillKey(sk);
      if (s.excluded[key]) delete s.excluded[key]; else s.excluded[key] = true;
      resnapshotPrep(s.prep); save(); const st = wrap.scrollLeft; render(); $('#gridwrap').scrollLeft = st;
      const uu = unitsOf(s).find(x => x.name === view.unit);
      toast(`${s.excluded[key] ? 'Skipped' : 'Counting'} <b>${esc(sk.name)}</b> for every ${s.prep === 'acc' ? 'accelerated' : 'on-level'} class · ${esc(uu.short)} is now out of <b>${uu.total}</b>`, false);
    });
  }
  wrap.querySelectorAll('[data-cell]').forEach(el => { el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); } }; });
  wrap.querySelectorAll('[data-cell]').forEach(el => el.onclick = () => {
    const [k, si] = el.dataset.cell.split('|').map(Number); const sk = s.skills[k]; const kk = skillKey(sk);
    if (s.excluded[kk]) { toast('That skill is skipped for the whole course.', false); return; }
    const key = ixlKeyAt(s, si); s.studentSkips[key] = s.studentSkips[key] || {};
    if (s.studentSkips[key][kk]) delete s.studentSkips[key][kk]; else s.studentSkips[key][kk] = true;
    if (!Object.keys(s.studentSkips[key]).length) delete s.studentSkips[key];
    snapshot(s); save(); const st = wrap.scrollLeft; render(); $('#gridwrap').scrollLeft = st;
    const uu = unitsOf(s).find(x => x.name === view.unit); const row = buildRows(s).find(r => r.ixl === si);
    toast(`${s.studentSkips[key] && s.studentSkips[key][kk] ? 'Skipped' : 'Counting'} <b>${esc(sk.name)}</b> for ${esc(shown(row ? row.display : s.students[si]))} · their ${esc(uu.short)} is out of <b>${totalFor(s, uu, si)}</b> <button class="tundo" id="undoCell">Undo</button>`, false, 6000);
    const un = $('#undoCell'); if (un) un.onclick = () => { s.studentSkips[key] = s.studentSkips[key] || {}; if (s.studentSkips[key][kk]) delete s.studentSkips[key][kk]; else s.studentSkips[key][kk] = true; if (!Object.keys(s.studentSkips[key]).length) delete s.studentSkips[key]; snapshot(s); save(); render(); toast('Undone', false, 1500); };
  });
  wrap.querySelectorAll('[data-ignore]').forEach(el => el.onclick = () => openNotOnRoster(s, el.dataset.ignore));
  wrap.querySelectorAll('[data-fix]').forEach(el => el.onclick = () => openFixer(s, el.dataset.fix));
  wrap.querySelectorAll('[data-prof]').forEach(el => el.onclick = e => { e.stopPropagation(); openProfile(s.key, el.dataset.prof); });
}

/* ---------- match fixer (tap a flag, pick the IXL account) ---------- */
// An IXL account that isn't on the pasted roster is either a new student (the roster is stale — re-paste it, so they
// get a row in the copy) or someone who left / a duplicate account (skip). Copies leave them out until one is chosen.
function openNotOnRoster(s, key) {
  const name = key.replace(/#\d+$/, '');
  const m = $('#modal'); m.classList.remove('hidden');
  m.innerHTML = `<div class="panel narrow">
    <header><h2>${esc(shown(ixlDisplay(name)))} is in IXL but not on the roster</h2><button id="mClose" aria-label="Close">×</button></header>
    <div class="body one">
      <p>Their scores show in the grid, but <b>Copy leaves them out</b> until the roster says where their row goes.</p>
      <div class="choice"><b>New student?</b>${openGb(s) ? `<p>Export a new gradebook from Focus and drop it on Tally. Copy follows the gradebook's rows, so the new export is what gives them a row in Focus order.</p><button class="pill pale" id="nrRoster">Re-paste roster</button>` : `<p>Re-paste the roster from Focus so they get a row in Focus order.</p><button class="pill" id="nrRoster">Re-paste roster</button>`}</div>
      <div class="choice"><b>Withdrawn, moved, or a duplicate IXL account?</b><p>Skip them: they leave the grid, copies, and the race. Undo any time in Settings.</p><button class="pill pale" id="nrSkip">Skip this account</button></div>
      <div class="rp-actions"><button class="pill pale" id="mCancel">Not now</button></div>
    </div></div>`;
  const close = () => { m.classList.add('hidden'); m.classList.remove('private'); m.innerHTML = ''; };
  m._cancel = close; $('#mClose').onclick = close; $('#mCancel').onclick = close; m.onclick = e => { if (e.target === m) close(); };
  $('#nrSkip').onclick = () => { s.ignored[key] = true; save(); close(); render(); toast(`${esc(shown(ixlDisplay(name)))} skipped for ${esc(s.label)}: undo in Settings.`, false); };
  $('#nrRoster').onclick = () => { close(); openSettings(); const ta = $('#roster'); if (ta) { ta.focus(); ta.scrollIntoView({ block: 'center' }); } };
}
function openFixer(s, display) {
  const rows = buildRows(s); const row = rows.find(r => r.display === display);
  const usedIdx = new Set(rows.filter(r => r.status === 'ok' && r.ixl != null && r.display !== display).map(r => r.ixl));
  let free = ixlList(s).filter(x => !s.ignored[x.key] && !usedIdx.has(x.i));
  // A pool class matches against the course-wide pool, so its choices are pool entries under their pool keys (a section-local
  // key like "Name#0" could point at the other student of that name once the class has only one of them).
  let cur = row && row.ixl != null ? row.ixl : null;
  if (s.pool && state.pools[s.prep]) { const pr = poolRows(s); const mine = pr.find(r => r.display === display); const others = new Set(pr.filter(r => r.display !== display).map(r => r.ixl)); cur = mine ? mine.ixl : null; free = poolLeftovers(s).filter(x => !others.has(x.i)).map(x => ({ name: x.name, key: '@pool:' + x.key, i: x.i, dup: x.dup, pkey: x.key })); }
  const m = $('#modal'); m.classList.remove('hidden');
  m.innerHTML = `<div class="panel narrow">
    <header><h2>Match ${esc(shown(display))}</h2><button id="mClose" aria-label="Close">×</button></header>
    <div class="body one">
      <p>${row && row.ixl != null ? `Currently matched to <b>${esc(shown(row.ixlName))}</b>. ` : row && row.status === 'noAccount' ? 'Marked as <b>no IXL account</b>. ' : ''}Pick the IXL account for this student${row && row.status === 'noAccount' ? ' if they have one now.' : ', or say they have none: Tally stops flagging them and copies a blank row.'}</p>
      <div class="picks">${free.map(x => `<button class="chip ${cur != null && cur === x.i ? 'on' : ''}" data-pick="${esc(x.key)}">${esc(shown(x.name))}${x.dup ? ` <small>#${(x.pkey || x.key).split('#')[1] * 1 + 1}</small>` : ''}</button>`).join('') || '<em>No unmatched IXL students left.</em>'}</div>
      <div class="rp-actions">${row && row.status === 'noAccount' ? '<button class="pill pale" id="reflag">Flag again</button>' : '<button class="pill pale" id="unmatch">No IXL account</button>'}<button class="pill pale" id="mCancel">Cancel</button></div>
    </div></div>`;
  const close = () => { m.classList.add('hidden'); m.classList.remove('private'); m.innerHTML = ''; };
  m._cancel = close; $('#mClose').onclick = close; $('#mCancel').onclick = close; m.onclick = e => { if (e.target === m) close(); };
  m.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { const pick = b.dataset.pick; s.aliases[display] = pick.startsWith('@pool:') ? pick.slice(6) : pick; if (s.pool) materialize(s); save(); close(); render(); toast(`${esc(shown(display))} → ${esc(shown(pick.replace(/^@pool:/, '').replace(/#\d+$/, '')))}`, false); });
  const um = $('#unmatch'); if (um) um.onclick = () => { s.aliases[display] = '#none'; if (s.pool) materialize(s); save(); close(); render(); toast(`${esc(shown(display))}: <b>no IXL account</b>. A blank row is copied; tap the tag to change it.`, false, 4500); };
  const rf = $('#reflag'); if (rf) rf.onclick = () => { delete s.aliases[display]; if (s.pool) materialize(s); save(); close(); render(); };
}

/* ---------- copy ---------- */
// The rows the teacher marked "Keep Focus" for a unit: display -> Focus's number (null = the cell stays blank).
function keptFor(sec, unit) { const rc = sec.grades ? reconcile(sec).find(c => c.unit.name === unit.name) : null; return rc ? new Map(rc.rows.filter(x => x.status === 'accepted').map(x => [x.display, x.focus])) : new Map(); }
function unitColumn(sec, unit, mode, keptIn) {
  const rows = copyRows(sec);
  const kept = keptIn || keptFor(sec, unit);
  return rows.map(r => {
    const p = r.ixl == null ? '' : kept.has(r.display) ? (kept.get(r.display) == null ? '' : String(kept.get(r.display))) : String(points(sec, unit, r.ixl));   // "Keep Focus" on a blank means the cell stays blank
    const own = r.ixl != null && totalFor(sec, unit, r.ixl) !== unit.total ? '\t/' + totalFor(sec, unit, r.ixl) : '';
    if (mode === 'names') return r.display + '\t' + p + own;
    if (mode === 'ids') return (r.id || '') + '\t' + p + own;
    return p;
  });
}
function downloadUnitCSV(sec, unit) {
  const rows = copyRows(sec);
  const q = v => { let t = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };   // a name that starts like a formula stays text in Excel
  const lines = [['Student ID', 'Student', 'IXL ' + unit.short, 'Out of', 'Goal', 'Export date'].map(q).join(',')];
  rows.forEach(r => lines.push([r.id || '', r.display, r.ixl == null ? '' : points(sec, unit, r.ixl), r.ixl == null ? '' : totalFor(sec, unit, r.ixl), sec.threshold, sec.date || ''].map(q).join(',')));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv' })); a.download = `${sec.label.replace(/[^\w-]+/g, '_')}_${unit.short.replace(/\s+/g, '')}_${sec.date || ''}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast(`CSV saved: ${plural(rows.length, 'row')} keyed by student ID${rows.some(r => !r.id) ? ' (some rows have no ID in the pasted roster)' : ''}`, false, 4500);
}
function legacyCopy(text) {
  const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;width:2em;height:2em;padding:0;border:0;outline:0;box-shadow:none;background:transparent;font-size:16px;opacity:.01';
  document.body.appendChild(ta); ta.focus(); ta.select(); try { ta.setSelectionRange(0, text.length); } catch (e) {}
  let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} ta.remove(); return ok;
}
// When nothing can reach the clipboard (a file opened from a file manager on Android, say), show the column to copy by hand.
function showCopyBox(text, title, into) {   // into: where the text goes, when it isn't a Focus column (Class lists: "a Deckhand roster box")
  const m = $('#modal'); m.classList.remove('hidden'); m.classList.add('private');
  m.innerHTML = `<div class="panel narrow"><header><h2>Copy by hand</h2><button id="mClose" aria-label="Close">×</button></header>
    <div class="body one"><p>This browser wouldn't let Tally write to the clipboard (it happens when the file is opened from a file manager instead of a web address). Tap <b>Select all</b>, then copy, and paste into ${into ? esc(into) : `the Focus column <b>${esc(title)}</b>`}.</p>
      <textarea id="copyBox" readonly style="width:100%;min-height:220px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:14px">${esc(text)}</textarea>
      <div class="rp-actions"><button class="pill" id="copySel">Select all</button><button class="pill pale" id="mCancel">Close</button></div></div></div>`;
  const close = () => { m.classList.add('hidden'); m.innerHTML = ''; };
  m._cancel = close; $('#mClose').onclick = close; $('#mCancel').onclick = close; m.onclick = e => { if (e.target === m) close(); };
  $('#copySel').onclick = () => { const ta = $('#copyBox'); ta.focus(); ta.select(); try { ta.setSelectionRange(0, text.length); } catch (e) {} };
}
/* ---------- Class lists (1 Dec 2026) ----------
   Croix: "can you have tally kick out both a roster with both first names only as well as a first and last name if I need
   it. Let me toggle." Deckhand runs from his website now, with its own browser storage, so its name picker had no class
   lists; the rosters live here. One dialog (Settings → Files, the Actions menu, the finder) shows every class's names as
   they will leave, with the toggle (settings.classLists: 'first' | 'full'), Copy per class (one name per line), Copy all,
   and one file for Deckhand (classListFile; Deckhand 7.68's Settings → Rosters → "Import a class list file…" fills its
   period boxes from it by period number). An export, not a save: Tally keeps two saves, Full and Board.
   The names: each class's own students (classStudents, the Students tab's list: Focus order, inactive rows already gone),
   split and cased the way Seating shows them (splitDisplay + seatParts: a "Shown as" name wins; no middle name). First
   names: students of one class who would print the same first name get as much of the last name as tells them apart
   ("Ben M." / "Ben R.", then "Ben Ma." / "Ben Mi."), the whole last name as the last resort; only they do. A name never
   carries a comma or a line break (the separators downstream) and is at most 40 characters. Under Hide names no name is
   drawn, not even into the markup, and Copy and Download are off. Never from the Board, Show student or a Board save. */
const CL_MARK = /\s*\((ID …\w+|\d+)\)$/;   // the mark uniqueNames gives two students of one name in a gradebook
const clTidy = s => String(s || '').replace(/[,\r\n\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim();
const clCap = s => { const a = [...s]; return a.length > 40 ? a.slice(0, 40).join('').trim() : s; };
function clParts(sec, display) {
  const d = String(display || '').replace(CL_MARK, ''); const si = sec.seatInfo || {}; const own = k => Object.prototype.hasOwnProperty.call(si, k) ? si[k] : null;
  const info = own(display) || own(d) || {};
  const p = seatParts({ ...splitDisplay(d), nick: clTidy(info.nick), shownLast: clTidy(info.shownLast) });
  return { first: clTidy(p.first), last: clTidy(p.last) };
}
function classListNames(sec, mode) {
  const ps = classStudents(sec).map(d => clParts(sec, d)).filter(p => p.first || p.last);
  if (mode === 'full') return ps.map(p => clCap(`${p.first} ${p.last}`.trim()));
  const low = s => s.toLowerCase(); const by = new Map();
  ps.forEach((p, i) => { const k = low(p.first || p.last); if (!by.has(k)) by.set(k, []); by.get(k).push(i); });
  return ps.map((p, i) => {
    const twins = by.get(low(p.first || p.last)).filter(j => j !== i); if (!twins.length || !p.first || !p.last) return clCap(p.first || p.last);
    const L = p.last, others = twins.map(j => low(ps[j].last));
    for (let k = 1; k < L.length; k++) { if (!/[\p{L}\p{N}]/u.test(L[k - 1])) continue; const pre = low(L.slice(0, k)); if (!others.some(o => o.startsWith(pre))) return clCap(`${p.first} ${L.slice(0, k)}.`); }   // never stop on an apostrophe or a space
    return clCap(`${p.first} ${L}`);   // the same last name too (or one that starts the other): the whole of it
  });
}
// Deckhand fills its boxes by period: the class's own period, else the one number in its name; none (or two) → not in the file
function classListPeriod(sec) { const n = Number(sec.period); if (Number.isInteger(n) && n >= 1 && n <= 99) return n; const m = String(sec.label || '').match(/\d+/g); return m && m.length === 1 && +m[0] >= 1 && +m[0] <= 99 ? +m[0] : null; }
function classLists(mode) {
  rowCache = new Map();   // classStudents reads through the Students screen's cache: read every class fresh
  const out = state.order.map((k, i) => ({ s: state.sections[k], i })).filter(x => x.s && !x.s.placeholder)
    .map(({ s, i }) => ({ key: s.key, label: String(s.label || s.key), sec: s, period: classListPeriod(s), names: classListNames(s, mode), i })).filter(c => c.names.length);
  out.sort((a, b) => (a.period == null) - (b.period == null) || (a.period || 0) - (b.period || 0) || a.i - b.i);
  const taken = new Set(); out.forEach(c => { c.inFile = c.period != null && !taken.has(c.period); if (c.inFile) taken.add(c.period); });   // one class a period: Deckhand has one box for it
  return out;
}
const classListName = mode => `Tally class lists (${mode === 'full' ? 'first and last' : 'first names'}).json`;
function classListFile(mode, lists) {
  return { tool: 'Tally', kind: 'class-lists', v: 1, made: localDay(new Date().toISOString()), names: mode === 'full' ? 'full' : 'first',
    classes: (lists || classLists(mode)).filter(c => c.inFile).map(c => ({ period: c.period, label: c.label, names: c.names.slice() })) };
}
const classListsText = lists => lists.map(c => `${c.period != null ? 'Period ' + c.period : c.label}\n${c.names.join('\n')}`).join('\n\n');
async function clCopy(text, msg) {
  let ok = legacyCopy(text);   // synchronous first, while the tap still counts (the tablet)
  if (!ok && window.isSecureContext && navigator.clipboard) { try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {} }
  if (ok) toast(msg, false, 4500); else showCopyBox(text, '', 'a Deckhand roster box, or wherever the list goes');
  return ok;
}
function openClassLists() {
  if (state.board || document.body.classList.contains('lbMode') || document.body.classList.contains('showMode')) return;   // a teacher screen: never from a student-facing one
  const m = $('#modal'); m.classList.remove('hidden'); m.classList.add('private'); $('#toast').classList.remove('show');
  const close = () => { m.classList.add('hidden'); m.classList.remove('private'); m.innerHTML = ''; };
  const draw = refocus => {
    const mode = state.settings.classLists === 'full' ? 'full' : 'first', H = !!state.settings.hideNames; const lists = classLists(mode);
    const body = m.querySelector('.body'); const top = body ? body.scrollTop : 0;
    const out = lists.filter(c => !c.inFile), inFile = lists.length - out.length;
    const why = c => c.period == null ? 'no period number in its name' : `another class is Period ${c.period}`;
    const seg = `<div class="seg" id="clMode" role="group" aria-label="Names">${[['first', 'First names'], ['full', 'First and last']].map(([k, n]) => `<button data-clm="${k}" class="${mode === k ? 'on' : ''}" aria-pressed="${mode === k}">${n}</button>`).join('')}</div>`;
    const card = (c, j) => `<section class="clCard" style="--cc:${classColor(c.sec)}" aria-label="${esc(c.label)}"><div class="clHead"><span class="dot"></span><b title="${esc(c.label)}">${esc(labShort(c.label))}</b><small>${plural(c.names.length, 'student')}</small><button class="pill pale small" data-clcopy="${j}" ${H ? 'disabled' : ''} aria-label="Copy ${esc(labShort(c.label))}">Copy</button></div>${H ? '' : `<ol class="clNames">${c.names.map(n => `<li>${esc(n)}</li>`).join('')}</ol>`}</section>`;
    m.innerHTML = `<div class="panel clPanel"><header><h2>Class lists <span class="hsub">Every class's names, to paste or to open in Deckhand</span></h2><button id="mClose" aria-label="Close">×</button></header>
      ${lists.length ? `<div class="body cl"><div class="clBar">${seg}<p class="ghint" id="clHint">${mode === 'full' ? 'First and last name, no middle names.' : 'Two students with the same first name get a last initial.'}</p></div>
        ${H ? '<p class="warnline" id="clHidden">Names are hidden. Turn on Show names to see, copy or download the class lists.</p>' : ''}
        <div class="clGrid">${lists.map(card).join('')}</div></div>
      <footer><small class="ghint clNote" id="clNote">${out.length ? `Not in the Deckhand file: ${out.map(c => `${esc(labShort(c.label))} (${why(c)})`).join('; ')}.` : 'In Deckhand: Settings → Rosters → Import a class list file.'}</small><span class="spacer"></span><button class="pill pale" id="clCopyAll" ${H ? 'disabled' : ''}>Copy all</button><button class="pill" id="clSave" ${H || !inFile ? 'disabled' : ''}>Download for Deckhand</button></footer>`
      : `<div class="body one"><p id="clEmpty">No class lists yet. Drop a Focus gradebook on Tally, or paste a roster in a class's Settings, first.</p><div class="rp-actions"><button class="pill pale" id="mCancel">Close</button></div></div>`}</div>`;
    const nb = m.querySelector('.body'); if (nb) nb.scrollTop = top;
    m._cancel = close; $('#mClose').onclick = close; const mc = $('#mCancel'); if (mc) mc.onclick = close; m.onclick = e => { if (e.target === m) close(); };
    m.querySelectorAll('[data-clm]').forEach(b => b.onclick = () => { if (state.settings.classLists === b.dataset.clm) return; state.settings.classLists = b.dataset.clm; save(); draw(b.dataset.clm); });
    if (refocus) { const b = m.querySelector(`[data-clm="${refocus}"]`); if (b) b.focus({ preventScroll: true }); }   // the toggle was redrawn under the finger: keep the focus on it
    if (H) return;
    m.querySelectorAll('[data-clcopy]').forEach(b => b.onclick = () => { const c = lists[+b.dataset.clcopy]; clCopy(c.names.join('\n'), `<b>${esc(c.label)}</b> copied: ${plural(c.names.length, 'name')}, one per line.`); });
    const ca = $('#clCopyAll'); if (ca) ca.onclick = () => clCopy(classListsText(lists), `Copied ${plural(lists.length, 'class')}: a period line, then its names.`);
    const sv = $('#clSave'); if (sv) sv.onclick = () => { const f = classListFile(mode, lists), name = classListName(mode); downloadJson(f, name); toast(`Saved <b>${esc(name)}</b>: ${plural(f.classes.length, 'class')}. In Deckhand: Settings → Rosters → Import a class list file.`, false, 6000); };
  };
  draw();
}
async function copyUnit(sec, unit) {
  if (sec.placeholder) { toast('Copy is disabled for this export because it has no student names.', true); return; }
  if (!unit.total) { toast(`${esc(unit.short)} has no skills that count: include at least one.`, true); return; }
  const rs = rosterState(sec);
  const rowsAll = copyRows(sec);
  const gbo = openGb(sec); if (gbo && gbo.students.length && rowsAll.length !== gbo.students.length) { toast(`Copy stopped: Tally has ${plural(rowsAll.length, 'row')} for the ${plural(gbo.students.length, 'student')} in the Focus gradebook, so the points would land on the wrong rows. Export the gradebook from Focus again and drop it on Tally.`, true, 10000); return; }   /* 15 Nov 2026 audit (IXL-06): never paste a column that is not one row per Focus student */
  /* 15 Nov 2026 audit (IXL-11): Copy follows the gradebook; a roster student matched in IXL who isn't in it would put every row below them off by one in Focus */
  const inGb = new Set(rowsAll.map(r => r.ixl).filter(i => i != null)); const notInGb = gbo && gbo.students.length ? buildRows(sec).filter(r => r.status === 'ok' && r.ixl != null && !inGb.has(r.ixl)) : [];
  if (notInGb.length && !await ask(`${notInGb.length === 1 ? '1 student on your roster is' : notInGb.length + ' students on your roster are'} not in the Focus gradebook Tally has: ${notInGb.map(r => shown(r.display)).join('; ')}. Copy follows the gradebook's rows, so in Focus every row below ${notInGb.length === 1 ? 'that student' : 'them'} would be off by one. Export a new gradebook from Focus and drop it on Tally to fix it.`, 'Copy anyway')) return;
  const unread = rowsAll.map((r, i) => r.unreadable ? i : -1).filter(i => i >= 0);
  if (unread.length && !await ask(`Tally can't read ${unread.length === 1 ? 'the name' : 'the names'} on ${unread.length === 1 ? 'row' : 'rows'} ${unread.map(i => i + 1).join(', ')} of the Focus gradebook (${unread.map(i => shown(rowsAll[i].display)).join('; ')}). ${unread.length === 1 ? 'That row is' : 'Those rows are'} left blank in the copy, and every other row stays on its own student. Type ${unread.length === 1 ? 'that student\'s' : 'their'} points into Focus by hand.`, 'Copy anyway')) return;
  const anyPts = rowsAll.some(r => r.ixl != null && points(sec, unit, r.ixl) > 0);
  if (!anyPts && !await ask(`Nobody in ${sec.label} has earned a point in ${unit.short} yet. Copy a column of zeros anyway?`)) return;
  const mode = !rs.count ? 'names' : state.settings.copyMode;   // no roster → always a checklist, never a bare column
  const kept = keptFor(sec, unit); const lines = unitColumn(sec, unit, mode, kept); const text = lines.join('\n');   /* 15 Nov 2026 audit (IXL-04): the receipt records the same kept numbers that were pasted */
  const modified = rowsAll.filter(r => r.ixl != null && totalFor(sec, unit, r.ixl) !== unit.total).length;
  let ok = false;
  ok = legacyCopy(text);   // synchronous first, while the tap still counts as a user gesture (needed on Android and anywhere without the clipboard API)
  if (!ok && window.isSecureContext && navigator.clipboard) { try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {} }
  const blanks = rowsAll.filter(r => r.ixl == null).length; const leftOut = buildRows(sec).filter(r => r.status === 'ixlOnly').length;
  if (ok) { sec.receipts[unit.name] = { at: new Date().toISOString(), exportDate: sec.date, goal: sec.threshold, outOf: unit.total, skipped: unit.idx.filter(k => !unit.active.includes(k)).map(k => sec.skills[k].name), rows: rowsAll.map(r => [r.display, r.ixl == null ? null : kept.has(r.display) ? kept.get(r.display) : points(sec, unit, r.ixl), r.ixl == null ? null : totalFor(sec, unit, r.ixl)]) }; save(); if (view.mode === 'units') { const sl = $('#gridwrap').scrollLeft; renderGrid(); $('#gridwrap').scrollLeft = sl; } }
  if (ok) toast(`<b>${esc(unit.short)}</b> copied: ${plural(lines.length, 'row')}${rs.count ? ' in Focus order' : ' with names (no roster, so order is by last name)'} · Focus title: <b>IXL ${esc(unit.short)} · ${fmtDate(sec.date) || 'today'} · /${unit.total}</b>${blanks ? ` · ${plural(blanks, 'blank row')} (not in IXL)` : ''}${leftOut ? ` · <b>${plural(leftOut, 'IXL student')} not on the roster: left out</b> (tap their flag)` : ''}${notInGb.length ? ` · <b>${plural(notInGb.length, 'roster student')} not in the Focus gradebook: export a new gradebook</b>` : ''}${modified ? ` · <b>${plural(modified, 'student')} on a modified list</b>: set their max by hand in Focus` : ''}`, false, (modified || blanks || leftOut || notInGb.length) ? 10000 : 6000);   // carries the title to type and who was left out, so it stays long enough to read twice
  else showCopyBox(text, `IXL ${unit.short} · ${fmtDate(sec.date) || 'today'} · /${unit.total}`);
}

/* ---------- Still owed: a printer-friendly, black-and-white page per class ---------- */
function openStillOwed(sec) {
  // Three ways out, each honest about who can see it: slips to hand out (a page per student, full names), one list
  // with initials (safe to post or project), one list with names (for the teacher or a co-teacher).
  const m = $('#modal'); m.classList.remove('hidden');
  m.innerHTML = `<div class="panel narrow"><header><h2>Still owed · ${esc(sec.label)}</h2><button id="mClose" aria-label="Close">×</button></header>
    <div class="body one">
      <div class="rp-actions col">
        <button class="pill" data-owed="slips">Slips to hand out <small>one page per student · full names</small></button>
        <button class="pill pale" data-owed="initials">One list, initials <small>safe to post or project</small></button>
        <button class="pill pale" data-owed="names">One list, full names <small>for you or a co-teacher</small></button>
      </div></div></div>`;
  const close = () => { m.classList.add('hidden'); m.innerHTML = ''; };
  m._cancel = close; $('#mClose').onclick = close; m.onclick = e => { if (e.target === m) close(); };
  m.querySelectorAll('[data-owed]').forEach(b => b.onclick = () => { const mode = b.dataset.owed; close(); printStillOwed(sec, mode); });
}
/* One class or every class at once (Croix, 25 Oct 2026: "a way to print all classes in one go"). Slips are a page per
   student, each with its class and export date at the top; a list is a page (or more) per class. For two-sided
   printing every slip and every class list starts on its own sheet. */
function printStillOwed(secOrList, mode) {
  const secs = (Array.isArray(secOrList) ? secOrList : [secOrList]).filter(Boolean);
  const initials = mode === 'initials', slips = mode === 'slips'; let count = 0;
  const parts = secs.map(sec => {
    const all = buildRows(sec).filter(r => r.status !== 'ixlOnly'); const rows = all.filter(r => r.status === 'ok' && r.ixl != null);
    const units = unitsOf(sec).filter(u => u.assigned && u.total && !unitClosed(sec, u)); const t = sec.threshold;   // a closed quarter's units aren't owed any more
    const nm = r => initials ? mask(r.display) : r.display;
    const meta = `IXL export of ${fmtDate(sec.date) || '?'} · goal SmartScore ${t} · one point per skill`;
    const block = r => {
      const head = slips ? `<p class="meta">${esc(sec.label)} · ${meta}</p>` : '';
      if (r.ixl == null) return `<section class="stu">${head}<h2>${esc(nm(r))}</h2><div class="l">${r.status === 'noAccount' ? 'No IXL account.' : `Not matched to an IXL account: check the roster in Tally (${r.status === 'ambiguous' ? 'two IXL names fit' : 'no IXL name fits'}).`}</div></section>`;
      const per = units.map(u => {
        const own = activeFor(sec, u, r.ixl); const p = points(sec, u, r.ixl);
        const below = own.filter(k => { const v = eff(sec, k, r.ixl); return v != null && v < t; }).map(k => `${sec.skills[k].name} (${eff(sec, k, r.ixl)})`);
        const notStarted = own.filter(k => eff(sec, k, r.ixl) == null).map(k => sec.skills[k].name);
        return `<div class="u"><div class="uh"><b>${esc(u.short)}</b> ${esc(u.title)} <span class="pts">${p} / ${own.length}</span></div>
          ${below.length ? `<div class="l"><span>Below goal (${t}):</span> ${esc(below.join(' · '))}</div>` : ''}
          ${notStarted.length ? `<div class="l"><span>Not started:</span> ${esc(notStarted.join(' · '))}</div>` : ''}
          ${!below.length && !notStarted.length ? `<div class="l done">All ${own.length} skills at goal</div>` : ''}</div>`;
      }).join('');
      return `<section class="stu">${head}<h2>${esc(nm(r))}</h2>${per || '<div class="l">No units assigned yet.</div>'}</section>`;
    };
    count += all.length;
    if (slips) return all.map(block).join('');
    // a list: the class heading, then every student (each block kept whole on a page)
    return `<section class="cls"><h1>Still owed · ${esc(sec.label)}</h1><p class="meta">${meta} · ${plural(rows.length, 'student')}${all.length > rows.length ? ` (${all.length - rows.length} not matched to IXL)` : ''} · ${units.length ? 'assigned: ' + esc(units.map(u => u.short).join(', ')) : 'no units assigned'}${initials ? ' · initials' : ''}</p>${all.map(block).join('').replace(/<section class="stu">/g, '<div class="stu">').replace(/<\/section>/g, '</div>')}</section>`;
  });
  const css = `@page{margin:.6in}
body{font-family:'DM Sans',Arial,Helvetica,sans-serif;color:#000;background:#fff;margin:24px;font-size:11pt;line-height:1.35}
h1{font-size:16pt;margin:0 0 2px}
.meta{font-size:9.5pt;margin:0 0 14px}
.stu{border-top:1.5px solid #000;padding:6px 0 8px;break-inside:avoid;page-break-inside:avoid}
section.stu{break-before:page;page-break-before:always;border-top:none;padding-top:0}section.stu:first-of-type{break-before:auto;page-break-before:auto}section.stu .meta{margin:0 0 6px}
section.cls+section.cls{break-before:page;page-break-before:always}
.stu h2{font-size:13pt;margin:0 0 4px}
.u{margin:2px 0 4px 10px}
.uh{font-size:10.5pt}
.uh .pts{float:right;font-weight:bold}
.l{margin:1px 0 0 14px;font-size:10.5pt}
.l span{font-weight:bold}
.l.done{font-style:italic}
.bar{position:fixed;bottom:14px;right:14px;z-index:10;padding:6px;background:#fff;border-radius:8px;box-shadow:0 1px 8px rgba(0,0,0,.25);display:flex;align-items:center;gap:10px}
.bar button{font:inherit;padding:6px 14px}.bar .hint{font-size:9pt;color:#333;padding-left:6px}
@media print{.bar{display:none}}`;
  const label = secs.length === 1 ? secs[0].label : 'All classes';
  openPrint(printDoc(`Still owed: ${label}`, css, parts.join(''), slips ? count : secs.length, slips ? 'student' : 'class'), `Still-owed_${label.replace(/[^\w-]+/g, '_')}.html`);
}

/* ---------- Guide: one printable page for you and the co-teacher ---------- */
function openGuide() {
  const secs = state.order.map(k => state.sections[k]);
  const thrs = [...new Set(secs.map(s => `${s.prep === 'acc' ? 'accelerated' : 'on-level'} ${s.threshold}`))];
  const goalLine = thrs.length ? thrs.join(', ') : `on-level ${DEFAULT_THR.on}, accelerated ${DEFAULT_THR.acc}`;
  const remind = state.settings.remindDays;
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Tally: guide</title>
<style>${printFontCss()}</style>
<style>
@page{margin:.55in}
body{font-family:'DM Sans',Arial,Helvetica,sans-serif;color:#000;background:#fff;margin:24px auto;max-width:7.4in;font-size:10.5pt;line-height:1.42}
h1{font-size:20pt;margin:0;letter-spacing:.06em}
.sub{font-size:10pt;margin:2px 0 12px}
h2{font-size:11.5pt;margin:14px 0 5px;text-transform:uppercase;letter-spacing:.08em;border-bottom:1.5px solid #000;padding-bottom:2px}
ol,ul{margin:4px 0;padding-left:20px}
li{margin:3px 0}
.two{display:grid;grid-template-columns:1fr 1fr;gap:0 26px}
.words{columns:2;column-gap:26px;font-size:9.6pt}
.words p{margin:0 0 6px;break-inside:avoid}
.box{border:1.5px solid #000;padding:8px 12px;margin-top:10px}
.page2{break-before:page}
.bar{position:fixed;top:0;right:0;padding:8px;background:#fff}
.bar button{font:inherit;padding:6px 14px}
@media print{.bar{display:none}body{margin:0;max-width:none}}
@media screen{.page2{margin-top:28px}}
</style></head><body>
<div class="bar"><button onclick="window.print()">Print</button></div>
<h1>TALLY</h1>
<p class="sub">IXL Score Grid → one grade per unit in Focus. One point per skill at goal (goal SmartScore: ${esc(goalLine)}). Everything stays in this browser; nothing is uploaded anywhere.</p>

<h2>Every week or two</h2>
<ol>
<li><b>Export</b> from IXL: Analytics → Score Grid → This school year → Export: one file per course or one per class, both work. From Focus: gradebook → Export, one per period.</li>
<li><b>Import</b> all of them at once (the button, or drag them onto the page). Each gradebook goes to its class by its students; Tally asks only when a file isn't plainly one class. Newer exports replace older; best scores are kept.</li>
<li>Look at <b>Needs attention</b> on the Overview (<b>All classes</b> on the rail) and the "N to fix" count beside each class (inside a class, the count on the Grid tab opens the list): roster mismatches, "Focus doesn't match Tally", old exports (reminder: ${remind ? 'after ' + remind + ' days' : 'off'}).</li>
<li>Tap <b>Copy</b> on a unit → paste into that unit's Focus column (rows are already in Focus order). The unit header then shows <i>copied ‹date›</i>.</li>
<li>After the next Focus export each unit's <b>Focus badge</b> says ${ico('check', 'a check')}, "N up since copy" or "N off". Tap it to see who, and <b>Copy corrections</b>.</li>
<li><b>Full save</b> to your school Drive (the foot of the rail; it says how long ago the last one was). It is everything, so another computer opens it and becomes this one. A <b>Board save</b> carries only the Race and the Data Lab, with no names, for the classroom panel. Either opens through Import. A <b>passphrase</b> (Settings › Files) locks every Full save, or Tally in this browser too (then it is asked each time Tally opens); it cannot be recovered, so print its sheet and keep it safe.</li>
</ol>
<div class="two">
<div>
<h2>Once per class</h2>
<ol>
<li>With a course-wide IXL export, a gradebook whose students are in no class yet asks for the <b>period and course</b>. The roster comes from that gradebook, with IDs (you can still paste one in the class's Settings).</li>
<li>Fix any flag on a name: <b>Not in IXL</b>, <b>Two matches</b>, <b>Not on roster</b>. No IXL account? Tap the flag → <b>No IXL account</b>.</li>
<li>If a unit's Focus badge says <b>points differ</b>, tap it: Tally asks which skills don't count.</li>
</ol>
</div>
<div>
<h2>For a co-teacher</h2>
<ul>
<li>Open the class, its <b>Reports</b> tab, <b>IXL still owed</b>: choose initials or names, print. That's the whole job.</li>
<li>Hide names (the eye button in the header) before projecting anything.</li>
<li>On a shared computer: Settings (the rail) → Files → <b>Clear all Tally data</b> when done.</li>
</ul>
</div>
</div>
<div class="box"><b>If something looks wrong:</b> the file name tells Tally the class and date, so don't rename IXL exports. "Points differ" means Focus and Tally disagree on how many skills count: skip or un-skip until they match, or fix the points in Focus.</div>

<div class="page2">
<h2>Words on the screen</h2>
<div class="words">
<p><b>Goal</b>: the SmartScore a skill must reach to earn its point.</p>
<p><b>Skip</b>: a skill that doesn't count: for the course (tap the skill in the unit view) or for one student (tap their cell).</p>
<p><b>Working in</b>: the unit each course is on (class bar). Until you pick one yourself it follows Focus's latest IXL column; your own pick is never changed. Units up to it are the grid's columns and count toward the Race and the Focus check.</p>
<p><b>Ahead</b>: the grid's last column: skills at goal past the current unit, for students who have some. Tap it to open a later unit; <b>Not assigned → Assigned</b> there counts it early.</p>
<p><b>Assigned</b>: a unit's button (open the unit). It overrides the rule for that unit, either way, for the whole course. A unit you unassign leaves the grid; the "N unassigned unit" button on the class bar brings it back. On-level's first unit is review and never counts (Settings → Course).</p>
<p><b>Best</b>: a score from an earlier export that was higher than today's. A point once earned is kept.</p>
<p><b>Copied</b>: a receipt of what went to Focus, and when. Tap it to see who has moved since.</p>
<p><b>Focus ${ico('check', 'check')} / off</b>: whether the Focus column matches what Tally counts today.</p>
<p><b>Grades</b>: with a Focus gradebook loaded: the real course grade (weighted categories, missing work as zero, excused work left out; proved against Focus's Grade column), the change since the last import, and what-ifs. <b>Sliding</b>: grade down 3 points or more, or more missing work, since the last import.</p>
<p><b>Students</b>: a class's tab, or every class's under All classes. Tap one for their page: grades by quarter, missing work, IXL still owed, the quickest way to the next letter. <b>Show student</b> turns the screen toward them.</p>
<p><b>Quarters</b>: when a quarter ends (2026–27: Oct 9, Dec 18, Mar 4, May 28) close it from the Overview. An assignment belongs to the quarter its Focus due date falls in. Tally keeps that quarter's gradebook and stops raising its missing work and Focus checks; open it under Grades → Q1. If the next quarter's export arrives first, the old quarter is kept automatically.</p>
<p><b>Seating</b>: draw the room once, then generate a chart for a class from flags, keep-apart links and standing. Tap a student to see why they're there, lock them, or swap. Prints a teacher and a student copy.</p>
<p><b>Reports</b> (a class's tab, and All classes'): weekly reports, FAST reports and the IXL still owed, for one class or all, with whose signed report is back beside them. Two-sided printing starts every student on a new sheet. The weekly report names the next test (Settings → Course).</p>
<p><b>Retake</b>: a student may retake an assessment when nothing is missing and every IXL skill in the unit the course is working in is at goal. The Students list, the student's page and Show student say "eligible" or what stands in the way. A retake ticket is made only for an eligible student: there is no override, and a newer IXL or Focus export is the way on.</p>
<p><b>Conference form</b>: on a student's page. Tally fills in the school's parent conference form (grades, FAST, missing work, assessments under 70%, retakes) and drafts Strengths and Concerns. Edit anything, then Print; edits are kept.</p>
<p><b>Notes and Family</b>: on a student's page: dated notes, parent contacts, a contact log, a box per weekly report to tick when it comes back signed (the Reports tab lists who is still out). Hidden when names are hidden, never on the Board.</p>
<p><b>FAST and PDFs</b>: import the Focus FAST report like any file; scores show on the student's page and the conference form. The state's score report PDF adds percentiles and categories; IXL's Students Quickview PDF adds questions, time and last practice by skill.</p>
<p><b>Google Site</b>: the page forgets everything when you leave, so open your newest Full save each visit. Tally autosaves one after 10 minutes of changes; Ctrl+S saves.</p>
<p><b>Board</b>: the student screen: the <b>Race</b> (classes ranked by how many students gained a skill since last week) and the <b>Data Lab</b> (plots of any unit, the whole quarter's IXL, a skill, an assignment or the course grade, with class averages). Names never show. Hold the exit button to leave.</p>
<p><b>Find</b> (the box at the top, or Ctrl+K): a student, class, unit, tab or action; Enter takes the first match.</p>
<p><b>Names</b>: the eye button in the header. Crossed out = initials only, for projecting.</p>
<p><b>The rail</b>: All classes, every class under its course; at the foot the Board, Details view, Settings, this Guide, Full save. <b>Actions</b> (class header): Copy, What changed, quarters, Board save, Class settings.</p>
</div>
</div>
</body></html>`;
  openPrint(html, 'Tally-guide.html');
}

/* ---------- Receipt: what was copied to Focus for a unit, and what has changed since ---------- */
function openReceipt(sec, unitName) {
  const rc = sec.receipts[unitName]; const u = unitsOf(sec).find(x => x.name === unitName); if (!rc || !u) return;
  const m = $('#modal'); m.classList.remove('hidden');
  const H = state.settings.hideNames; const nm = d => esc(H ? mask(d) : d);
  const rows = copyRows(sec);   /* 15 Nov 2026 audit (IXL-09): the copy's own rows (the gradebook's spelling when one is open), so a fresh receipt finds every student it copied */
  const now = new Map(rows.map(r => [r.display, r.ixl == null ? null : points(sec, u, r.ixl)])); const nowN = new Map(rows.map(r => [norm(r.display), now.get(r.display)]));
  const has = d => now.has(d) || nowN.has(norm(d)); const at = d => now.has(d) ? now.get(d) : nowN.get(norm(d));   // a receipt saved under the other spelling still finds its student
  const list = rc.rows.map(([d, p, own]) => { const cur = has(d) ? at(d) : undefined; const diff = p != null && cur != null ? cur - p : 0; return { d, p, own, cur, diff, gone: !has(d) }; });
  const up = list.filter(x => x.diff > 0).length, down = list.filter(x => x.diff < 0).length, gone = list.filter(x => x.gone).length;
  const line = x => `<tr class="${x.diff > 0 ? 'stale' : x.diff < 0 ? 'down' : ''}"><td>${nm(x.d)}</td><td>${x.p == null ? '<i>blank</i>' : x.p + (x.own !== rc.outOf ? ` <small>/${x.own}</small>` : '')}</td><td>${x.gone ? '<i>not on the roster now</i>' : x.cur == null ? '—' : x.cur}</td><td>${x.diff > 0 ? 'up ' + x.diff : x.diff < 0 ? 'down ' + (-x.diff) : ''}</td></tr>`;
  m.innerHTML = `<div class="panel"><header><h2>Copied · ${esc(u.short)}</h2><button id="mClose" aria-label="Close">×</button></header>
    <div class="body one">
      <p><b>${fmtTime(rc.at)}</b> · from the IXL export of ${fmtDate(rc.exportDate) || '?'} · goal ${rc.goal} · out of ${rc.outOf}${rc.skipped && rc.skipped.length ? ` · ${plural(rc.skipped.length, 'skill')} skipped` : ''} · ${plural(rc.rows.length, 'row')}.</p>
      ${rc.goal !== sec.threshold || rc.outOf !== u.total ? `<p class="warnline">Since then: ${rc.goal !== sec.threshold ? `the goal changed (${rc.goal} → ${sec.threshold})` : ''}${rc.goal !== sec.threshold && rc.outOf !== u.total ? ' and ' : ''}${rc.outOf !== u.total ? `the unit is now out of ${u.total}` : ''}. Focus has the old column until you copy again.</p>` : ''}
      <p class="checkSummary">${up ? `<span class="stale">${plural(up, 'student')} up since</span>` : '<span class="ok">Nobody has moved up since</span>'}${down ? ` · <span class="bad">${down} down</span>` : ''}${gone ? ` · ${gone} no longer on the roster` : ''}</p>
      ${rc.skipped && rc.skipped.length ? `<p><small>Skipped when copied: ${esc(rc.skipped.join(' · '))}</small></p>` : ''}
      <table class="checkTable"><thead><tr><th>Student</th><th>Copied</th><th>Now</th><th></th></tr></thead><tbody>${list.map(line).join('')}</tbody></table>
      <div class="rp-actions"><button class="pill" id="rcCopy">Copy ${esc(u.short)} again</button><button class="pill pale" id="mCancel">Close</button></div>
    </div></div>`;
  const close = () => { m.classList.add('hidden'); m.classList.remove('private'); m.innerHTML = ''; render(); };
  m._cancel = close; $('#mClose').onclick = close; $('#mCancel').onclick = close; m.onclick = e => { if (e.target === m) close(); };
  $('#rcCopy').onclick = () => { close(); copyUnit(sec, u); };
}

/* ---------- Focus check: does what's in the gradebook match what Tally computes? ---------- */
function gbUnitFor(sec, a) {
  const manual = (sec.gbUnitMap || {})[a.name]; if (manual === '') return null;
  const units = unitsOf(sec);
  if (manual) return units.find(u => u.name === manual) || null;
  if (!/\bixl\b/i.test(a.name) && a.category !== 'IXL') return null;
  const m = a.name.match(/\bunit\s*(\d+)\b/i); if (!m) return null;
  return units.find(u => u.short === 'Unit ' + m[1]) || null;
}
// Gradebook rows → IXL student indices, using the same matcher as the roster (names and IDs come from the same Focus screen)
/* The rows a Copy pastes, in the order Focus lists them. With a gradebook loaded that is the gradebook's own list —
   the Focus page being pasted into: so a student who left or joined can never shift everyone below by a row (audit,
   22 Oct 2026: a stale roster put 16 of 22 students' points on the wrong row). Without one, the roster. */
function copyRows(sec) { const gb = openGb(sec); return gb && gb.students.length ? gbRows({ ...sec, grades: gb }) : buildRows(sec).filter(r => r.status !== 'ixlOnly'); }
const openGb = sec => { if (!sec.grades) return null; try { const o = openSec(sec); return o && o.grades && o.grades.students && o.grades.students.length ? o.grades : sec.grades; } catch (e) { return sec.grades; } };
// The roster follows Focus: the newest gradebook's list, in its order, keeping any "= IXL name" written on a line.
function rosterFromGradebook(sec, gb) {
  const old = new Map(parseRosterText(sec.roster).filter(r => r.alias).map(r => [norm(r.display), r.alias]));
  return gb.students.map((n, i) => (gb.ids && gb.ids[i] ? gb.ids[i] + '\t' : '') + n + (old.has(norm(n)) ? ' = ' + old.get(norm(n)) : '')).join('\n');
}
// A parsed gradebook that goes into a kept quarter directly carries the same stamps as a live one (audit, 24 Oct: an
// unstamped record read "Focus gradebook of Dec 31" after a reload).
const stampGb = (gb, f, exportedAt) => ({ ...gb, importedAt: gb.importedAt || new Date().toISOString(), exportedAt: gb.exportedAt || exportedAt, file: gb.file || (f && f.name) || '' });
function gbRows(sec) {
  if (!sec.grades) return [];
  const gb = sec.grades; const lines = rosterFromGradebook(sec, gb).split('\n');   /* 15 Nov 2026 audit (IXL-01): keep the gradebook's Student IDs for ID + points */   // Focus order, with any "= IXL name" typed on the roster (audit, 24 Oct: a typed alias matched on the grid but Copy pasted a blank)
  /* 15 Nov 2026 audit (IXL-06): one row per gradebook student. A name the roster reader can't read (another script, one word) keeps its row, matched to no one, so the rows below it don't shift up */
  const bad = new Set(lines.map((l, i) => parseRosterText(l).length === 1 ? -1 : i).filter(i => i >= 0));
  const roster = lines.map((l, i) => bad.has(i) ? (gb.ids && gb.ids[i] ? gb.ids[i] + '\t' : '') + 'Zzunreadable, Zzrow' : l).join('\n');
  const rows = buildRows({ ...sec, roster }).slice(0, gb.students.length);
  bad.forEach(i => { if (rows[i]) rows[i] = { display: String(gb.students[i]), id: rows[i].id, ixlName: null, key: null, sub: "Tally can't read this name", ixl: null, status: 'rosterOnly', tier: '', unreadable: true }; });
  return rows;
}
function reconcile(sec) {
  if (!sec.grades) return [];
  const rows = gbRows(sec); const out = [];
  sec.grades.assignments.forEach(a => {
    const u = gbUnitFor(sec, a); if (!u || !u.assigned) return;
    if (aClosed(a, sec.grades)) return;   // a closed quarter's IXL column isn't checked any more (an open column for a closed unit still is)   // an unassigned unit isn't checked even if Focus has a column for it
    const rc = sec.receipts[u.name];
    const list = rows.map((r, i) => {
      const focus = a.values[i]; const excused = focus == null && a.excused && /^(ng|x|ex|e|i|exc|excused|exempt)$/i.test(String((sec.grades.raw || {})[a.name] ? sec.grades.raw[a.name][i] : ''));
      if (r.ixl == null) return { display: r.display, focus, tally: null, own: null, status: 'unmatched' };
      const tally = points(sec, u, r.ixl), own = totalFor(sec, u, r.ixl);
      const rcv = rc ? (rc.rows.find(x => x[0] === r.display) || [])[1] : undefined;
      let status = 'match';
      if (focus == null) status = tally > 0 ? 'missing' : (excused || (a.status && (a.status[i] === 'missing' || a.status[i] === 'excused')) ? 'match' : 'missing');   // a blank cell is left out of the grade, a 0 is not (audit): only NHI or an excused code equals Tally's 0
      else if (Math.abs(focus - tally) < 0.01) status = 'match';
      else if (rcv != null && Math.abs(focus - rcv) < 0.01 && tally > focus) status = 'stale';   // Focus has exactly what was copied; the student moved UP since (15 Nov 2026 audit, IXL-03: a drop below what was copied means Focus is too high, so it differs)
      else status = 'differ';
      const ov = overrideFor(sec, u.name, r.display); const honoured = ov && status !== 'match' && ((ov.focus == null && focus == null) || (ov.focus != null && focus != null && Math.abs(ov.focus - focus) < 0.01));
      if (honoured) status = 'accepted';   // the teacher chose Focus's number on purpose; it stays quiet until Focus changes
      return { display: r.display, id: r.id, focus, tally, own, receipt: rcv, status, override: honoured ? ov : null, staleOverride: ov && !honoured && status !== 'match' ? ov : null };
    });
    const n = k => list.filter(x => x.status === k).length;
    out.push({ unit: u, assignment: a, rows: list, maxOK: a.max == null || a.max === u.total, counts: { match: n('match'), stale: n('stale'), differ: n('differ'), missing: n('missing'), unmatched: n('unmatched'), accepted: n('accepted') }, copiedAt: rc ? rc.at : null });
  });
  return out;
}
function openFocusCheck(sec, unitName) {
  const all = reconcile(sec); const rc = all.find(x => x.unit.name === unitName); if (!rc) return;
  const m = $('#modal'); const openFolds = m.dataset.fc === sec.key + '|' + unitName ? [...m.querySelectorAll('details.fold[open]')].map(d => d.className) : []; openFolds.redraw = m.dataset.fc === sec.key + '|' + unitName && !m.classList.contains('hidden');   // acting on a row redraws the dialog: a fold the teacher opened stays open
  m.classList.remove('hidden');
  const H = state.settings.hideNames; const nm = d => esc(H ? mask(d) : d);
  const bad = rc.rows.filter(r => r.status !== 'match' && r.status !== 'accepted'); const kept = rc.rows.filter(r => r.status === 'accepted');
  const line = r => `<tr class="${r.status}"><td>${nm(r.display)}</td><td>${r.focus == null ? '<i>blank</i>' : fmtN(r.focus)}</td><td>${r.tally == null ? '—' : fmtN(r.tally) + (r.own !== rc.unit.total ? ` <small>/${r.own}</small>` : '')}</td><td>${r.status === 'match' ? '' : r.status === 'stale' ? `matches what you copied${rc.copiedAt ? ' ' + fmtDate(localDayOf(rc.copiedAt)) : ''}; up ${fmtN(r.tally - r.focus)} since` : r.status === 'missing' ? 'nothing in Focus yet' : r.status === 'unmatched' ? 'not found in IXL' : `<span class="vh">Focus differs from Tally</span>`}${r.staleOverride ? ` <small class="ghint">(you kept ${r.staleOverride.focus == null ? 'blank' : fmtN(r.staleOverride.focus)} on ${esc(fmtDate(localDayOf(r.staleOverride.at)))}: Focus has changed since)</small>` : ''}</td><td>${r.status === 'unmatched' ? '' : `<button class="pill pale small" data-keep="${esc(r.display)}" title="Focus is right for this student: stop flagging it">Keep Focus</button>`}</td></tr>`;
  // Two jobs, never both at once. SETUP (once per unit): Focus's column and Tally disagree on what the unit is out of, so
  // every student "differs" and the student table is noise — the dialog is only "which skills don't count?". CHECK
  // (weekly): the count is the headline, then only the students who differ, then one primary button. Which Focus column
  // this is sits behind "Wrong column?" in both.
  const setup = !rc.maxOK && rc.assignment.max != null; const diff = setup ? rc.unit.total - rc.assignment.max : 0;
  const course = sec.prep === 'acc' ? 'accelerated' : 'on-level';
  const mapFold = `<details class="fold fcmap"><summary>Wrong column?</summary><div class="field"><label for="gbMap">Focus's "${esc(rc.assignment.name)}" is</label><select id="gbMap">${[['', '— not an IXL unit —']].concat(unitsOf(sec).map(u => [u.name, u.short + (u.title ? ' · ' + u.title : '')])).map(([v, l]) => `<option value="${esc(v)}" ${v === rc.unit.name ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div></details>`;
  const summary = `<span class="ok">${rc.counts.match} match</span>${rc.counts.stale ? ` · <span class="stale">${rc.counts.stale} up since you copied</span>` : ''}${rc.counts.differ ? ` · <span class="bad">${rc.counts.differ} differ</span>` : ''}${rc.counts.missing ? ` · <span class="bad">${rc.counts.missing} blank in Focus</span>` : ''}${rc.counts.unmatched ? ` · ${rc.counts.unmatched} not matched to IXL` : ''}`;
  const table = bad.length ? `<table class="checkTable"><thead><tr><th>Student</th><th>Focus</th><th>Tally</th><th></th><th></th></tr></thead><tbody>${bad.map(line).join('')}</tbody></table>` : `<p class="ok">Every student matches${kept.length ? ' or is kept on purpose' : ''}. Nothing to fix.</p>`;
  const keptFold = kept.length ? `<details class="fold kept"><summary>${plural(kept.length, 'difference')} kept on purpose</summary><table class="checkTable"><thead><tr><th>Student</th><th>Focus</th><th>Tally</th><th>Why</th><th></th></tr></thead><tbody>${kept.map(r => `<tr class="accepted"><td>${nm(r.display)}</td><td>${r.focus == null ? '<i>blank</i>' : fmtN(r.focus)}</td><td>${fmtN(r.tally)}</td><td><small>${esc(fmtDate(localDayOf(r.override.at)))}${r.override.why ? ' · ' + esc(r.override.why) : ''}</small></td><td><button class="pill pale small" data-unkeep="${esc(r.display)}">Flag again</button></td></tr>`).join('')}</tbody></table><p class="ghint">Kept rows copy Focus's number, not Tally's, when you copy the column. If Focus changes for that student, the row is flagged again.</p></details>` : '';
  let body;
  if (setup) {
    // the skills fewest students touched are almost always the "also consider" extras that weren't required
    const pop = population(sec); const all = rc.unit.active.map(k => ({ k, n: pop.filter(x => sec.scores[k][x.i] != null).length })).sort((a, b) => a.n - b.n || a.k - b.k); const sug = new Set(all.slice(0, Math.max(0, diff)).map(c => c.k));
    body = `<p class="fclead"><b>Focus's "${esc(rc.assignment.name)}" is out of ${rc.assignment.max}.</b> Tally counts ${plural(rc.unit.total, 'skill')} in ${esc(rc.unit.short)}. ${diff > 0 ? `<b>Which ${diff} don't count?</b>` : `That is ${plural(-diff, 'skill')} fewer than Focus.`}</p>
      ${diff > 0 ? `<div class="skipPick"><p class="ghint">The ${diff} that the fewest students have touched are ticked: usually the "also consider" extras. This applies to every ${course} class.</p>
          <div class="skipList">${all.map(c => `<label><input type="checkbox" data-sk="${c.k}" ${sug.has(c.k) ? 'checked' : ''}> ${esc(sec.skills[c.k].name)} <small>${c.n} of ${pop.length}</small></label>`).join('')}</div>
          <p class="ghint" id="skipCount"></p></div>`
        : (rc.unit.idx.length > rc.unit.total ? `<p>Count ${plural(Math.min(-diff, rc.unit.idx.length - rc.unit.total), 'skill')} again in the unit view (tap a hatched skill)${rc.unit.idx.length < rc.assignment.max ? `; IXL has only ${rc.unit.idx.length} in this unit, so` : ', or'} change the assignment's points in Focus${rc.unit.idx.length < rc.assignment.max ? '' : ` to ${rc.unit.total}`}.</p>` : `<p>IXL has only ${plural(rc.unit.total, 'skill')} in ${esc(rc.unit.short)} and none is skipped: change the assignment's points in Focus to ${rc.unit.total}, or see <b>Wrong column?</b> below.</p>`)}
      <div class="rp-actions">${diff > 0 ? '<button class="pill" id="skipCand">Skip the ticked skills</button>' : `${rc.unit.idx.length > rc.unit.total ? `<button class="pill" id="fcOpenUnit">Open ${esc(rc.unit.short)}</button>` : ''}`}<button class="pill pale" id="mCancel">Close</button></div>
      <details class="fold fcrows"><summary>Student by student <small>(every row differs until the points agree)</small></summary><p class="checkSummary">${summary}</p>${table}<div id="keepForm" class="keepForm hidden"></div>${keptFold}
        <div class="rp-actions">${bad.length ? `<button class="pill pale small" id="copyFix" title="${state.settings.copyMode === 'ids' ? 'ID' : 'Name'} and Tally points, one student per line">Copy ${plural(bad.filter(r => r.tally != null).length, 'correction')}</button>` : ''}<button class="pill pale small" id="copyCol">Copy the whole column</button></div></details>
      ${mapFold}`;
  } else {
    const nFix = bad.filter(r => r.tally != null).length;
    body = `<p class="checkSummary lead">${summary}</p>
      <p class="ghint fcpair">Focus "${esc(rc.assignment.name)}" (${rc.assignment.max != null ? rc.assignment.max + ' points' : 'points unknown'}) against Tally ${esc(rc.unit.short)} (out of ${rc.unit.total}${rc.copiedAt ? ', copied ' + fmtDate(localDayOf(rc.copiedAt)) : ', never copied'}).</p>
      ${table}
      <div id="keepForm" class="keepForm hidden"></div>
      ${keptFold}
      <div class="rp-actions">${nFix ? `<button class="pill" id="copyFix" title="${state.settings.copyMode === 'ids' ? 'ID' : 'Name'} and Tally points, one student per line: paste beside the Focus column">Copy ${plural(nFix, 'correction')}</button>` : ''}<button class="pill pale" id="copyCol">Copy the whole column</button><button class="pill pale" id="mCancel">Close</button></div>
      ${mapFold}`;
  }
  m.innerHTML = `<div class="panel"><header><h2>${setup ? `Set up ${esc(rc.unit.short)} for Focus` : `Focus check · ${esc(rc.unit.short)}`}</h2><button id="mClose" aria-label="Close">×</button></header><div class="body one fc ${setup ? 'setup' : ''}">${body}</div></div>`;
  if (openFolds.redraw) { const panel = m.querySelector('.panel'); panel.tabIndex = -1; panel.focus({ preventScroll: true }); }
  m.dataset.fc = sec.key + '|' + unitName; openFolds.forEach(c => { const d = m.querySelector('details.' + c.trim().split(/\s+/).join('.')); if (d) d.open = true; });
  const close = () => { m.classList.add('hidden'); m.classList.remove('private'); m.innerHTML = ''; delete m.dataset.fc; render(); };
  m._cancel = close; $('#mClose').onclick = close; $('#mCancel').onclick = close; m.onclick = e => { if (e.target === m) close(); };
  $('#gbMap').onchange = async () => { const v = $('#gbMap').value; const to = v ? (unitsOf(sec).find(u => u.name === v) || {}).short : null;
    // this takes the column out of the check (or points it at another unit) for good, so it asks, and says where the way back is
    if (!await ask(v ? `Check Focus's "${rc.assignment.name}" against ${to} instead of ${rc.unit.short}?\n\nYou can undo this in Settings → This class → Focus gradebook.` : `Stop checking Focus's "${rc.assignment.name}" against Tally?\n\nIts badge will go. You can undo this in Settings → This class → Focus gradebook.`)) { $('#gbMap').value = rc.unit.name; return; }
    sec.gbUnitMap = sec.gbUnitMap || {}; sec.gbUnitMap[rc.assignment.name] = v; save(); close(); toast(v ? `Focus's "${esc(rc.assignment.name)}" is now checked against ${esc(to)}.` : `Focus's "${esc(rc.assignment.name)}" is no longer checked: undo in Settings → This class → Focus gradebook.`, false, 7000); if (v && reconcile(sec).some(x => x.unit.name === v)) openFocusCheck(sec, v); };
  const put = async (text, msg) => { let ok = legacyCopy(text); if (!ok && window.isSecureContext && navigator.clipboard) { try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {} } if (ok) toast(msg, false); else showCopyBox(text, rc.assignment.name); };
  const sc = $('#skipCand'); if (sc) {
    const count = () => { const n = m.querySelectorAll('[data-sk]:checked').length; const left = rc.unit.total - n; $('#skipCount').innerHTML = `${plural(n, 'skill')} ticked → ${esc(rc.unit.short)} out of <b>${left}</b>${left === rc.assignment.max ? ': matches Focus' : ` (Focus: ${rc.assignment.max})`}`; sc.disabled = n === 0; };
    m.querySelectorAll('[data-sk]').forEach(cb => cb.onchange = count); count();
    sc.onclick = () => { const ks = [...m.querySelectorAll('[data-sk]:checked')].map(cb => Number(cb.dataset.sk)); ks.forEach(k => { sec.excluded[skillKey(sec.skills[k])] = true; }); resnapshotPrep(sec.prep); save(); toast(`Skipped ${plural(ks.length, 'skill')} in ${esc(rc.unit.short)} for every ${sec.prep === 'acc' ? 'accelerated' : 'on-level'} class`, false); openFocusCheck(sec, unitName); };
  }
  m.querySelectorAll('[data-keep]').forEach(b => b.onclick = () => {
    const r = rc.rows.find(x => x.display === b.dataset.keep); if (!r) return; const f = $('#keepForm'); f.classList.remove('hidden');
    f.innerHTML = `<b>Keep Focus's ${r.focus == null ? 'blank' : fmtN(r.focus)} for ${nm(r.display)}</b> <span class="ghint">(Tally has ${fmtN(r.tally)})</span><div class="two"><input class="txt" id="keepWhy" maxlength="200" placeholder="Why: e.g. late penalty, retake on paper, excused (optional)"><span class="rp-actions"><button class="pill small" id="keepOk">Keep it</button><button class="pill pale small" id="keepNo">Cancel</button></span></div>`;
    if (!coarse()) $('#keepWhy').focus(); $('#keepWhy').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#keepOk').click(); } };
    $('#keepNo').onclick = () => { f.classList.add('hidden'); f.innerHTML = ''; };
    $('#keepOk').onclick = () => { sec.overrides = sec.overrides || {}; sec.overrides[rc.unit.name] = sec.overrides[rc.unit.name] || {}; sec.overrides[rc.unit.name][r.display] = { focus: r.focus, tally: r.tally, at: new Date().toISOString(), why: $('#keepWhy').value.trim().slice(0, 200) }; save(); toast(`Kept Focus's number for ${esc(nm(r.display))} in ${esc(rc.unit.short)}: it won't be flagged unless Focus changes.`, false, 5000); openFocusCheck(sec, unitName); };
  });
  m.querySelectorAll('[data-unkeep]').forEach(b => b.onclick = () => { if (sec.overrides && sec.overrides[rc.unit.name]) { delete sec.overrides[rc.unit.name][b.dataset.unkeep]; if (!Object.keys(sec.overrides[rc.unit.name]).length) delete sec.overrides[rc.unit.name]; } save(); openFocusCheck(sec, unitName); });
  const ou = $('#fcOpenUnit'); if (ou) ou.onclick = () => { m.classList.add('hidden'); m.classList.remove('private'); m.innerHTML = ''; view = { mode: 'unit', unit: rc.unit.name }; render(); };
  const cf = $('#copyFix'); if (cf) cf.onclick = () => { const lines = bad.filter(r => r.tally != null).map(r => (state.settings.copyMode === 'ids' ? (r.id || r.display) : r.display) + '\t' + r.tally); put(lines.join('\n'), `Copied ${plural(lines.length, 'correction')} for ${esc(rc.unit.short)}`); };
  $('#copyCol').onclick = () => copyUnit(sec, rc.unit);
}

/* ---------- settings ---------- */
function matchReport(s, rosterText) {
  const tmp = { ...s, roster: rosterText }; const rr = buildRows(tmp); const rs = rosterState(tmp); const H = state.settings.hideNames;
  const nm = d => esc(H ? mask(d) : d);
  if (!rs.hasText) return 'Nothing pasted yet.';
  if (!rs.count) return `<span class="bad">Couldn't read any names.</span> Paste one student per line, as <code>Last, First</code>. Extra columns (ID numbers, grades) are fine as long as the name is on the line.`;
  const ro = rr.filter(r => r.status === 'rosterOnly'), am = rr.filter(r => r.status === 'ambiguous'), io = rr.filter(r => r.status === 'ixlOnly'), loose = rr.filter(r => r.tier === 'loose'), okc = rr.filter(r => r.status === 'ok').length;
  const ign = Object.keys(s.ignored || {});
  let h = `<span class="${ro.length || am.length || io.length ? 'bad' : 'ok'}">${okc} of ${rs.count} roster names matched to IXL.</span>`;
  if (loose.length) h += `<div><span class="warn">Matched loosely: check once:</span><ul>${loose.map(r => `<li>${nm(r.display)} → ${nm(r.ixlName)}</li>`).join('')}</ul></div>`;
  if (ro.length) h += `<div>Not found in IXL (tap the flag in the grid to fix):<ul>${ro.map(r => `<li>${nm(r.display)}</li>`).join('')}</ul></div>`;
  const na = rr.filter(r => r.status === 'noAccount'); if (na.length) h += `<div>No IXL account (blank row in copies; tap the tag in the grid to change):<ul>${na.map(r => `<li>${nm(r.display)}</li>`).join('')}</ul></div>`;
  if (am.length) h += `<div>Two IXL matches (tap the flag to pick):<ul>${am.map(r => `<li>${nm(r.display)}</li>`).join('')}</ul></div>`;
  if (io.length) h += `<div>In IXL but not on roster:<ul>${io.map(r => `<li>${nm(r.ixlName)} <button data-ign="${esc(r.key)}">skip</button></li>`).join('')}</ul></div>`;
  if (ign.length) h += `<div>Skipped IXL accounts:<ul>${ign.map(k => `<li>${nm(k.replace(/#\d+$/, ''))} <button data-unign="${esc(k)}">count</button></li>`).join('')}</ul></div>`;
  if (s.rosterAt) h += `<div class="hint">Roster pasted ${fmtDate(localDayOf(s.rosterAt))}.</div>`;
  return h;
}
/* ---------- Saving and loading Tally files ----------
   Two saves (Croix, 21 Oct 2026: "I need a full save and a board save, that's it. No settings save." He had made a
   settings-only backup believing it was everything, refreshed, and lost the work). Three kinds of file still load:
   · a FULL SAVE (`full`): everything this browser holds: exports, rosters, gradebooks, settings. Loading it on another
     computer makes that computer this one. Student names and scores are in it: it belongs in the school Drive.
   · a BOARD FILE (`board`): only what the Race and the Data Lab draw: no names, no IDs, no rosters, no seating, and no
     student's row of Focus grades (each assignment's scores are shuffled on their own, so no row is a person). A Tally
     that loads one shows the Board and nothing else. For the classroom panel.
   · an old BACKUP (neither), written until 21 Oct 2026: rosters, goals, skips, matches, history and kept quarters, no
     scores, merged onto the classes that exist here. Tally no longer writes one; files in his Drive still load.
   Croix, 19 Oct 2026: the backup from his laptop would not load on the Promethean: a backup carries no scores, so with
   no exports there was nothing to show, and the picker only let Android offer files typed .json. */
// File names carry the minute, so the newest save is the last one in the folder: tally-full-2026-10-21-1432.json
const stamp = iso => { const d = new Date(iso); const p2 = n => String(n).padStart(2, '0'); return `${localDay(iso)}-${p2(d.getHours())}${p2(d.getMinutes())}`; };
function saveFull(how) {
  if (state.board) { toast('A Board save holds only the Board. Make a Full save on the computer that has your classes.', true); return; }
  if (vaultOn && !vaultK) { toast('Type the passphrase first.', true); return; }   // covered: nothing can be locked, and nothing plain goes out
  const was = { lastBackup: state.lastBackup, savedPrint: state.savedPrint, lastSaveName: state.lastSaveName, dirtySince, lastAutoSave }, S = state;
  const now = new Date().toISOString(); state.lastBackup = now; state.savedPrint = workPrint(); dirtySince = null; if (how === 'auto') lastAutoSave = Date.now();
  const st0 = stateForSave(); st0.exam = examForSave(st0.exam);   // Tests: a Full save carries every test's locked text (exams.js)
  const cfg = { tally: 4, full: { saved: now, classes: state.order.length, how: how === 'auto' ? 'auto' : 'manual' }, state: st0 };
  const name = 'tally-full-' + stamp(now) + '.json'; state.lastSaveName = name;
  /* Full saves only (19 Dec 2026): the snapshot is taken now; whether it goes out locked, or waits for the passphrase, is known
     once the key database is read. With no passphrase (and the database read) everything below runs at once, as before. */
  if (!vaultOn && (!savesLoaded || savesOn())) { save(); render(); return savesFull(cfg, name, how, r => {
    if (r === 'held') { if (state === S) { Object.assign(state, { lastBackup: was.lastBackup, savedPrint: was.savedPrint, lastSaveName: was.lastSaveName }); dirtySince = was.dirtySince; lastAutoSave = was.lastAutoSave; save(); render(); } return; }
    if (r === 'plain') { toast(how === 'auto' ? `Autosaved: ${esc(name)} is in your Downloads.` : storageFragile ? `Saved as ${esc(name)}. Next visit, open the newest save to pick up here.` : 'Full save downloaded. It holds everything, student names included, so keep it in your school Drive.', false, how === 'auto' ? 4000 : 5000); return; }
    toast(how === 'auto' ? `Autosaved, locked: ${esc(name)} is in your Downloads.` : 'Full save downloaded, locked with your passphrase. Keep it in your school Drive.', false, how === 'auto' ? 4000 : 5000); }); }
  if (vaultOn) vaultDownload(cfg, name); else downloadJson(cfg, name); save(); render();   // with a passphrase every Full save is locked with it (19 Dec 2026)
  toast(how === 'auto' ? `Autosaved: ${esc(name)} is in your Downloads.` : storageFragile ? `Saved as ${esc(name)}. Next visit, open the newest save to pick up here.` : vaultOn ? 'Full save downloaded, locked with your passphrase. Keep it in your school Drive.' : 'Full save downloaded. It holds everything, student names included, so keep it in your school Drive.', false, how === 'auto' ? 4000 : 5000);
}
/* What a Full save would hold, as a short fingerprint, leaving out where the screen is (the open class, view switches).
   Compared with the fingerprint taken at the last Full save, it tells whether there is work a Full save doesn't have. */
var printCache = { n: -1, v: "" };   // var: the boot reads it before this line runs
function workPrint() {
  if (printCache && printCache.n === saveCount) return printCache.v;
  const { active, lastBackup, savedPrint, lastSaveName, lastImport, settings, ...rest } = stateForSave(); const st = settings || {};
  const txt = JSON.stringify([rest, st.currentUnit, st.curUnitTouched, st.skipFirst, st.useBest, st.teacherName, st.gradeLevel, st.courseNames, st.remindDays, st.copyMode, st.autosave]);
  let h = 0x811c9dc5; for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  const v = (h >>> 0).toString(36) + '.' + txt.length.toString(36); printCache = { n: saveCount, v }; return v;
}
const unsavedWork = () => state.order.length > 0 && state.savedPrint !== workPrint();
function downloadJson(obj, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(obj)], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
// Two-letter stand-in names ("Aa", "Ab", …): one token, letters only, so every name helper treats them as distinct students.
const pseudoName = (j, prefix) => (prefix || '') + String.fromCharCode(65 + Math.floor(j / 26) % 26) + String.fromCharCode(97 + j % 26) + (j >= 676 ? String(Math.floor(j / 676)) : '');
const shuffled = n => { const a = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function boardFile() {
  const st = state.settings; const sections = {};
  const secs = state.order.map(k => state.sections[k]).filter(s => !s.placeholder && s.students.length);
  secs.forEach(s => {
    const pop = population(s); const perm = shuffled(pop.length).map(j => pop[j].i);   // the students counted, in a random order
    const keyMap = {}; perm.forEach((i, j) => keyMap[ixlKeyAt(s, i)] = pseudoName(j) + '#0');
    const remap = o => { const out = {}; if (o) for (const k in o) if (keyMap[k]) out[keyMap[k]] = o[k]; return out; };
    const scores = s.skills.map((sk, k) => perm.map(i => eff(s, k, i)));   // best scores baked in, so `best` need not travel
    const sec = { key: s.key, label: s.label, prep: s.prep, period: s.period, openUnits: openUnits(s).map(u => u.name), threshold: s.threshold, date: s.date, importedAt: s.importedAt, file: '', skills: s.skills.map(sk => ({ unit: sk.unit, lesson: sk.lesson, name: sk.name, id: sk.id })), students: perm.map((_, j) => pseudoName(j)), scores,
      studentSkips: remap(s.studentSkips), hiddenUnits: s.hiddenUnits || {}, roster: '', ignored: {}, aliases: {}, excluded: {}, overrides: {}, receipts: {}, seatInfo: {}, qArchive: {}, pool: false, allBlank: !scores.some(r => r.some(v => v != null)),
      history: (s.history || []).map(h => ({ date: h.date, at: h.at, thr: h.thr, students: h.students, per: remap(h.per), pu: Object.fromEntries(Object.entries(h.pu || {}).map(([u, m]) => [u, remap(m)])), ua: h.ua, ...(h.own ? { own: Object.fromEntries(Object.entries(h.own).map(([u, m]) => [u, remap(m)])) } : {}), ...(h.best != null ? { best: h.best } : {}) })) };   /* 15 Nov 2026 audit (IXL-13, IXL-07): each student's own totals (keys remapped like per and pu) and the best-score basis travel with the Board's snapshots */
    if (s.grades && s.grades.assignments.length) {
      const gb = s.grades, n = gb.students.length;
      sec.grades = { importedAt: gb.importedAt, file: '', students: gb.students.map((_, j) => pseudoName(j, 'G')), assignments: gb.assignments.map(a => { const idx = shuffled(n); return { name: a.name, category: a.category, categoryFromFile: a.categoryFromFile, max: a.max, percent: a.percent, due: a.due, assignedOn: a.assignedOn, missing: a.missing, excused: a.excused, unread: a.unread, values: idx.map(j => a.values[j]), status: a.status ? idx.map(j => a.status[j]) : undefined }; }) };
      const o = openSec(s); sec.boardGrades = o && o.grades ? shuffled(n).map(j => { const r = computeGrade(o, j); return r ? r.rounded : null; }).filter(v => v != null) : [];
    }
    sec.gradeHistory = (s.gradeHistory || []).map(h => { const idx = shuffled(h.students.length); return { date: h.date, at: h.at, q: h.q, file: '', students: idx.map(j => pseudoName(j, 'G')), grade: idx.map(j => h.grade[j]), missing: shuffled(h.students.length).map(j => (h.missing || [])[j]), cats: Object.fromEntries(Object.entries(h.cats || {}).map(([c, arr]) => { const ci = shuffled(h.students.length); return [c, ci.map(j => arr[j])]; })), assignments: h.assignments }; });   // each list shuffled on its own: no row ties a grade to a missing count (audit)
    sections[s.key] = sec;
  });
  const settings = { hideNames: true, leaderboard: true, lbFocus: st.lbFocus, lbTab: st.lbTab, labUnit: st.labUnit, labPick: st.labPick, labRows: st.labRows, labCmp: st.labCmp, labPairs: st.labPairs, labStats: st.labStats, labTukey: false, labDots: {}, labPrep: st.labPrep, labValues: false, labPct: st.labPct, labKind: st.labKind, labBin: st.labBin, labAvg: st.labAvg, useBest: true, skipFirst: st.skipFirst, skipFirstV2: true, currentUnit: st.currentUnit, curUnitTouched: st.curUnitTouched, details: false, copyMode: st.copyMode, remindDays: st.remindDays };
  return { tally: 4, board: { saved: new Date().toISOString(), classes: secs.length }, state: { settings, sections, order: secs.map(s => s.key), active: secs.length ? secs[0].key : null, pendingCfg: {}, pools: {}, assigned: state.assigned, skips: state.skips, custom: state.custom, grading: state.grading, quarters: quarters(), board: { saved: new Date().toISOString(), classes: secs.length } } };
}
function saveBoardFile() {
  const cfg = boardFile(); if (!cfg.board.classes) { toast('Nothing to put on the Board yet.', true); return; }
  downloadJson(cfg, 'tally-board-' + stamp(new Date().toISOString()) + '.json');
  toast('Board save downloaded. No names, no rosters, no student\'s row of grades. Open it on the classroom panel.', false, 5000);
}
// Any Tally file, dropped on the page or chosen through Import or Settings.
async function loadTallyFile(file, cfg) {
  if (!cfg || !cfg.tally) throw new Error('not tally');
  let fileK = null, fileMode = 'all'; if (cfg.locked) { const o = await vaultOpenFile(cfg, file); if (!o) return false; cfg = o.cfg; fileK = o.k; fileMode = o.mode; }   // a locked Full save (19 Dec 2026): opened with its passphrase, then as any Full save
  if (cfg.board || cfg.full) {
    const kind = cfg.board ? 'Board save' : 'Full save'; const meta = cfg.board || cfg.full || {}; const when = meta.saved ? whenText(meta.saved) : 'an unknown time';
    // never lose what is on screen: work that is in no Full save is saved first, before anything replaces it
    if (state.order.length && !state.board && unsavedWork()) { saveFull(); toast(`Your work here was saved first (${esc(state.lastSaveName || 'a Full save')}).`, false, 6000); }
    const older = cfg.full && meta.saved && state.lastBackup && meta.saved < state.lastBackup && !state.board;
    const here = state.order.length ? ` It replaces everything open here (${plural(state.order.length, 'class')}).` : '';
    if ((state.order.length || older) && !await ask(`Open the ${kind} from ${when} (${plural(meta.classes || 0, 'class')})?${older ? ` It is older than the Full save already open here (${whenText(state.lastBackup)}).` : ''}${here}`, 'Open it')) return false;
    const s = JSON.parse(JSON.stringify(cfg.state || {})); if (!s.sections || typeof s.sections !== 'object') throw new Error('not tally');
    if (cfg.board) { s.board = cfg.board; s.settings = { ...(s.settings || {}), hideNames: true, leaderboard: true }; } else delete s.board;
    const wasHidden = !!(state.settings && state.settings.hideNames) || !state.order.length;   // a Full save opened on a hidden or empty Tally (the panel) keeps names hidden
    const keysHere = cfg.full ? examKeysNow() : null;   // Tests: a Full save never takes away a key this Tally holds (exams.js)
    const adopting = !!(fileK && !vaultOn && !savesOn() && cfg.full) ? fileMode : null; if (adopting === 'all') vaultAdoptKey(fileK); else if (vaultOn && vaultK && cfg.full) vaultReady = true;   // a locked save locks a Tally that had no passphrase, in the mode it was made in (strict: the lock card; saves: Full saves only)   // a locked save locks a Tally that had no passphrase; any Full save mends a locked Tally that couldn't be read
    adopt(hydrate(s) || s); if (keysHere) examKeepKeys(keysHere); if (adopting === 'all') state.settings.saveLock = null; else if (adopting === 'saves') savesAdopt(fileK); else savesReconcile(); examReset(cfg.full ? cfg.full.saved || new Date().toISOString() : null); if (cfg.full) { if (wasHidden) state.settings.hideNames = true; state.lastBackup = cfg.full.saved || state.lastBackup; state.savedPrint = workPrint(); state.lastSaveName = file && file.name ? String(file.name).slice(0, 80) : state.lastSaveName; } view = { mode: 'home', unit: null }; noticesOpen = false; save(); render();   // a loaded Full save is saved work: nothing new to save yet
    toast(cfg.board ? `Board save opened: ${plural(state.order.length, 'class')}, no names.` : `Full save from ${esc(whenText(meta.saved))} opened: ${plural(state.order.length, 'class')}.${adopting === 'all' ? ' It was locked, so Tally in this browser is now locked with the same passphrase.' : adopting === 'saves' ? ' It was locked, so Full saves from this browser are locked with the same passphrase.' : ''}`, false, adopting ? 9000 : 5000);
    return true;
  }
  if (state.order.length && !state.board) {
    if (!await ask(`${file && file.name ? file.name + '\n\n' : ''}This is an old-style backup${cfg.exported ? ` from ${whenText(cfg.exported)}` : ''}: rosters, goals, skips and history, no scores. Add it to what is here? Its history, skips, notes and family contacts join the ones here. Its goals, grading, Focus check choices, hidden units, seating notes, seating charts and room replace the ones here.`, 'Add it')) return false;
  }
  return loadSettingsBackup(cfg);
}
// How full this browser's storage is. Pages opened from files (and every project on one Pages site) share one allowance
// of about five million characters, so "other saved pages" is counted too.
// what fills Tally's room in this browser, largest first (a save that fails says what is actually full)
function whatFills() { try { const mb = n => (n / 1048576).toFixed(1); const parts = [['Tests (responses and test summaries)', JSON.stringify(state.exam || {}).length]]; let ixl = 0, gb = 0, other = 0;
  for (const k of state.order) { const s = state.sections[k]; ixl += JSON.stringify([s.scores, s.history, s.best, s.skills]).length; gb += JSON.stringify([s.grades, s.gradeHistory, s.qArchive]).length; other += JSON.stringify(s).length; }
  other -= ixl + gb; parts.push(['IXL scores, history and best scores', ixl], ['gradebooks, grade history and kept quarters', gb], ['everything else', Math.max(0, other)]); const u = storageUse();
  return `Tally holds about ${mb(u.tally)} MB here: ${parts.sort((x, y) => y[1] - x[1]).map(p => `${p[0]} ${mb(p[1])} MB`).join('; ')}.${u.other > 200000 ? ` Other saved pages hold ${mb(u.other)} MB.` : ''}`; } catch (e) { return ''; } }
function storageUse() { const quota = 5242880; let total = 0, tally = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); const n = k.length + (localStorage.getItem(k) || '').length; total += n; if (k.indexOf(LS_KEY) === 0) tally += n; } } catch (e) {} return { quota, total, tally, other: total - tally, pct: Math.round(total / quota * 100), mb: n => (n / 1048576).toFixed(1) }; }
// The newest thing imported (an IXL export or a gradebook), to tell whether the last backup is behind it.
function latestImportAt() { let m = ''; for (const k of state.order) { const s = state.sections[k]; [s.importedAt, s.grades && s.grades.importedAt].forEach(v => { if (typeof v === 'string' && v > m) m = v; }); } return m || null; }
const backupBehind = () => { if (storageFragile) return unsavedWork(); const li = latestImportAt(); return !!(li && (!state.lastBackup || state.lastBackup < li)); };   // where this browser keeps nothing, any unsaved work is due
var settingsTab = 'class';   // the Settings tab last open (Class · Course · Tally · Files)
/* Settings is a page on the class spine (phase 4, 7 Nov 2026), not a dialog with its own class picker: the rail says
   which class, All classes › Settings holds what reaches every class (Tally, Files) and the way to each class's own.
   Cancel, Save and Escape go back to the page that was open. */
var settingsBack = null, settingsCancel = null, settingsOpener = '';
function openSettings(key, tab) {
  const toClass = key != null && state.sections[key]; const all = toClass ? false : key === undefined ? allScope() : false;
  if (view.mode !== 'settings') settingsBack = { view: { ...view }, active: state.active, stuClass };
  else if (toClass && key !== state.active) settingsBack = { view: { mode: 'units', unit: null }, active: key, stuClass };   // moved to another class on the rail: Cancel lands on that class's grid
  if (toClass) state.active = key;
  if (tab) settingsTab = tab;
  if (view.mode !== 'settings') settingsOpener = document.activeElement && document.activeElement.id || '';   // keyboard: focus lands on the page's tabs and goes back to the button that opened it
  view = { mode: 'settings', unit: null, all }; noticesOpen = false; render();
  const t = $('#stabs button.on'); if (t) { try { t.focus({ preventScroll: true }); } catch (e) {} }
}
let settingsUnsaved = null;   // the open Settings page's own "anything not saved yet?" test, so another tab's save waits for it (DAT-01)
function leaveSettings() {
  const b = settingsBack; settingsBack = null; pageGuard = null; settingsCancel = null; settingsUnsaved = null; setTimeout(extIdle, 0);
  if (b && b.view && b.view.mode && b.view.mode !== 'settings') { if (b.active && state.sections[b.active]) state.active = b.active; if (typeof b.stuClass === 'string') stuClass = b.stuClass; view = { ...b.view }; }
  else view = view.all ? { mode: 'home', unit: null } : { mode: 'units', unit: null };
  render();
  const back = settingsOpener && $('#' + settingsOpener); settingsOpener = ''; if (back && !back.disabled) { try { back.focus({ preventScroll: true }); } catch (e) {} }
}
const SETTINGS_TABS = { all: [['classes', 'Classes'], ['tally', 'Tally'], ['files', 'Files']], one: [['class', 'Class'], ['course', 'Course'], ['tally', 'Tally'], ['files', 'Files']] };
function settingsBarHtml() {
  const tabs = SETTINGS_TABS[view.all ? 'all' : 'one']; if (!tabs.some(t => t[0] === settingsTab)) settingsTab = tabs[0][0];
  return `<div class="crumb"><button id="setBack">‹ Back</button><h2>Settings</h2></div><div class="seg stabs" id="stabs" role="tablist">${tabs.map(([k, n]) => `<button data-stab="${k}" role="tab" class="${settingsTab === k ? 'on' : ''}" aria-selected="${settingsTab === k}">${n}</button>`).join('')}</div>`;
}
function renderSettingsPage() {
  const all = !!view.all; const s = state.sections[state.active]; if (!s) return;
  const m = $('#gridwrap'); const H = state.settings.hideNames;
  const classesTab = all ? `<section class="scope stab ${settingsTab === 'classes' ? 'on' : ''}" data-stab="classes">
        <div class="scopeHead"><b>Each class</b><span>its name, goal, roster and gradebook; its course's units and test dates</span></div>
        ${[['acc', 'Accelerated'], ['on', 'On-level']].map(([pp, name]) => { const ks = state.order.filter(k => state.sections[k].prep === pp); return ks.length ? `<h3 class="mt">${name}</h3><div class="setClasses">${ks.map(k => `<button class="pill pale" data-setk="${esc(k)}"><span class="dot" style="--cc:${classColor(state.sections[k])}"></span>${esc(state.sections[k].label)} <small>goal ${state.sections[k].threshold}${state.sections[k].grades ? ' · gradebook' : ''}</small></button>`).join('')}<button class="pill toggle" data-setcourse="${esc(ks[0])}">${name} course settings</button></div>` : ''; }).join('')}
        ${state.order.some(k => !['acc', 'on'].includes(state.sections[k].prep)) ? `<h3 class="mt">Classes</h3><div class="setClasses">${state.order.filter(k => !['acc', 'on'].includes(state.sections[k].prep)).map(k => `<button class="pill pale" data-setk="${esc(k)}">${esc(state.sections[k].label)}</button>`).join('')}</div>` : ''}
      </section>` : '';
  m.innerHTML = `<div class="spage">${classesTab}
${all ? '' : `      <section class="scope stab ${settingsTab === 'class' ? 'on' : ''}" data-stab="class">
        <div class="scopeHead"><b>This class</b><span>${esc(s.label)}</span></div>
        <div class="row2">
          <div class="field"><label>Class name (what students see)</label><input type="text" id="secLabel" value="${esc(s.label)}" placeholder="${esc(s.autoLabel)}"></div>
          <div class="field"><label>Goal SmartScore</label><input type="number" id="thr" min="1" max="100" value="${s.threshold}"></div>
        </div>
        <div class="field"><label>Course</label><div class="seg"><button data-prep="acc" class="${s.prep === 'acc' ? 'on' : ''}">Accelerated</button><button data-prep="on" class="${s.prep !== 'acc' ? 'on' : ''}">On-level</button></div></div>
        <div class="field"><label>Roster: paste from Focus, one student per line</label>${H ? '<p class="warnline">Names are hidden. Turn on Show names to view or edit the roster.</p>' : `<textarea id="roster" placeholder="Doe, Jane&#10;Smith, John&#10;…&#10;&#10;Pasting straight from the Focus gradebook works, ID columns and all.">${esc(s.roster)}</textarea>`}</div>
        <div class="report" id="matchReport">${matchReport(s, s.roster)}</div>
        <p>${esc(s.file)} · imported ${fmtTime(s.importedAt)}</p>
        ${s.grades ? `<h3 class="mt">Focus gradebook</h3><p>${plural(s.grades.assignments.length, 'assignment')} · ${plural(s.grades.students.length, 'student')} · imported ${fmtDate(localDayOf(s.grades.importedAt))} from ${esc(s.grades.file || 'file')}</p><button class="pill danger small" id="dropGrades">Remove this gradebook</button>${Object.keys(s.gbUnitMap || {}).length ? `<div id="gbMaps"><p style="margin:12px 0 4px">Focus columns you changed in a Focus check ("Wrong column?"):</p>${Object.keys(s.gbUnitMap).map(n => `<div class="customRow"><b>${esc(n)}</b> <span>${s.gbUnitMap[n] ? 'checked against ' + esc((unitsOf(s).find(u => u.name === s.gbUnitMap[n]) || { short: s.gbUnitMap[n] }).short) : 'not checked against any unit'}</span> <button class="pill pale small" data-unmap="${esc(n)}">Reset</button></div>`).join('')}</div>` : ''}` : ''}
        <h3 class="mt">Remove</h3>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="pill danger small" id="forget">Remove this class</button></div>
      </section>
      <section class="scope stab ${settingsTab === 'course' ? 'on' : ''}" data-stab="course">
        <div class="scopeHead"><b>This course</b><span id="courseOf">every ${s.prep === 'acc' ? 'accelerated' : 'on-level'} class</span></div>
        <div class="field"><label>Units not assigned at the start</label><div class="seg small" id="skipFirst">${[0, 1, 2, 3].map(n => `<button data-skip="${n}" class="${(state.settings.skipFirst || {})[s.prep] === n ? 'on' : ''}">${n === 0 ? 'None' : 'First ' + n}</button>`).join('')}</div><p style="margin-top:4px">Review units students don't do. They leave the Race, Data Lab, Focus check and copies. A unit you mark Assigned by hand still wins.</p></div>
        <div class="field"><label>Test dates</label><p style="margin:0" id="testNext">${testNextLine(s.prep)}</p><div><button class="pill pale small" id="setTests">Test dates</button></div></div>
        <h3 class="mt">Share with another teacher</h3>
        <p class="ghint">Goal, skipped skills and assigned units. No rosters, no names.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="pill pale small" id="exportCourse">Share this setup</button><button class="pill pale small" id="importCourse">Use a shared setup</button><input type="file" id="courseFile" accept=".json" class="hidden"></div>
      </section>`}
      <section class="scope stab ${settingsTab === 'tally' ? 'on' : ''}" data-stab="tally">
        <div class="scopeHead"><b>All of Tally</b><span>every class, both courses</span></div>
        <div class="field"><label class="check" style="margin:0"><input type="checkbox" id="useBest" ${state.settings.useBest ? 'checked' : ''}> Grade on each student's best score across imports</label><p style="margin-top:4px">SmartScores drop when a student keeps practicing and misses; this keeps a point once it's earned.</p></div>
        ${(() => { const q = quarters(), n = currentQuarter(), all = [1, 2, 3, 4].every(qClosed), QN = Q_NAMES[n - 1];
          return `<div class="field"><label>Quarters</label><p style="margin:0 0 6px">${all ? 'Every quarter is closed.' : `${esc(QN)} ends ${esc(fmtDate(q.ends[n - 1]))}.${quarterDue() ? ' It has ended and can be closed.' : ' Tally asks you to close it after that.'}`}</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="pill pale small" id="setQuarters">Quarter dates and closed quarters</button>${all || quarterDue() ? '' : `<button class="pill pale small" id="setQEarly">Close ${esc(QN)} early…</button>`}</div></div>`; })()}
        <div class="field"><label>Remind me when an export gets old</label><div class="seg small" id="remind">${REMIND.map(d => `<button data-remind="${d}" class="${state.settings.remindDays === d ? 'on' : ''}">${d ? d + ' days' : 'Off'}</button>`).join('')}</div><p style="margin-top:4px">A note appears on any class whose IXL export or Focus gradebook is older than this.</p></div>
        <div class="field"><label>Copy puts on the clipboard</label><div class="seg" id="copyMode">${[['points', 'Points only'], ['names', 'Name + points'], ['ids', 'ID + points']].map(([k, n]) => `<button data-cm="${k}" class="${state.settings.copyMode === k ? 'on' : ''}">${n}</button>`).join('')}</div><p style="margin-top:4px">Roster students missing from IXL get a blank line so the column stays aligned. Students on a modified list get their own "out of" after the points.</p></div>
      </section>
      <section class="scope stab ${settingsTab === 'files' ? 'on' : ''}" data-stab="files">
        <div class="scopeHead"><b>Files</b><span>saves, class lists, pages for the Board, this computer</span></div>
        <h3>Saving</h3>
        <p class="ghint"><b>Full save</b>: everything, names and grades included. Keep it in your school Drive. <b>Board save</b>: only what the Race and Data Lab draw, no names. A Tally that opens it shows the Board and nothing else.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="pill small" id="exportFull">Full save</button><button class="pill pale small" id="exportBoard">Board save</button><button class="pill pale small" id="importCfg">Open a save</button><input type="file" id="cfgFile" class="hidden"><small id="lastBk" class="ghint" style="margin:0">${state.lastBackup ? `Last full save ${esc(ageDays(localDay(state.lastBackup)) === 0 ? 'today' : fmtDate(localDay(state.lastBackup)))}.` : 'No full save from this browser yet.'}</small></div>
        <div class="field" style="margin-top:12px"><label>Privacy screen: blur Tally when nothing has been touched for</label><div class="seg small" id="privacy">${[0, 1, 2, 5, 10, 15].map(n => `<button data-priv="${n}" class="${state.settings.privacy === n ? 'on' : ''}">${n ? n + ' min' : 'Off'}</button>`).join('')}</div><div id="pinBox" class="pinBox"></div><p style="margin-top:4px">It stays off on the Board and a student's Show page, which are made to be seen. To hide the screen at once, type "hide" in the search box.</p></div>
        <div class="field" style="margin-top:12px"><label>Passphrase: lock every Full save, or this browser too</label><div id="vaultBox" class="pinBox"></div></div>
        <div class="field" style="margin-top:12px"><label>Autosave where the page can't keep your work (inside a Google Site)</label><div class="seg small" id="autosave">${[0, 5, 10, 15, 30].map(n => `<button data-auto="${n}" class="${state.settings.autosave === n ? 'on' : ''}">${n ? n + ' min' : 'Off'}</button>`).join('')}</div><p style="margin-top:4px">${storageFragile ? 'This page is one of them. ' : ''}A Full save downloads after that long with unsaved changes, and when you switch away from the page. Ctrl+S saves any time.</p></div>
        <h3 class="mt">Our own data (Data Lab)</h3>
        <p class="ghint">Numbers the classes collected themselves (minutes to school, letters in a first name). One list per class, no names.</p>
        <div id="customList">${state.custom.map(c => `<div class="customRow"><b>${esc(c.label)}</b> <span>${c.prep === 'acc' ? 'accelerated' : 'on-level'} · ${Object.values(c.values).filter(v => v.length).length} classes</span> <button class="pill pale small" data-editc="${esc(c.id)}">Edit</button> <button class="pill danger small" data-delc="${esc(c.id)}">Delete</button></div>`).join('') || '<p>None yet.</p>'}</div>
        <button class="pill pale small" id="addCustom">Add a data set</button>
        <h3 class="mt">Share</h3>
        <p class="ghint">The Race or the Data Lab as a page of its own. Class totals and values only, no names.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="pill pale small" id="saveRace">Save Race</button><button class="pill pale small" id="saveLab">Save Data Lab</button></div>
        <h3 class="mt">Class lists</h3>
        <p class="ghint">Every class's names (first names, or first and last) to copy, or to open in Deckhand. Names only: not a save.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="pill pale small" id="exportLists">Class lists…</button></div>
        <h3 class="mt">This computer</h3>
        ${(() => { const u = storageUse(); return `<p class="storeLine ${u.pct >= 80 ? 'full' : ''}" id="storeLine"><span class="storeBar"><i style="width:${Math.min(100, Math.max(2, u.pct))}%"></i></span>Storage: <b>${u.mb(u.total)} of about ${u.mb(u.quota)} MB</b> used in this browser${u.other > 20000 ? `: Tally ${u.mb(u.tally)} MB, other saved pages ${u.mb(u.other)} MB` : ''}.${u.pct >= 80 ? (u.other > u.tally ? ' Nearly full, mostly from other saved pages: save a backup, then clear those pages\' data.' : ' Nearly full: save a backup, then remove an old class or gradebook.') : ''}</p>`; })()}
        <p class="ghint">Everything Tally shows is saved in this browser. On a shared computer, clear it when you're done.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="pill danger small" id="wipe">Clear all Tally data</button></div>
      </section>
    <footer class="sfoot"><div class="spacer"></div><button class="pill pale" id="mCancel">Cancel</button><button class="pill" id="mSave">Save</button></footer>
  </div>`;
  let copyMode = state.settings.copyMode; m.querySelectorAll('[data-cm]').forEach(b => b.onclick = () => { copyMode = b.dataset.cm; m.querySelectorAll('[data-cm]').forEach(x => x.classList.toggle('on', x === b)); });
  let skipFirst = (state.settings.skipFirst || {})[s.prep] || 0, skipTouched = false;
  let prep = s.prep; m.querySelectorAll('[data-prep]').forEach(b => b.onclick = () => { prep = b.dataset.prep; m.querySelectorAll('[data-prep]').forEach(x => x.classList.toggle('on', x === b));
    // "This course" now means the course just chosen: its heading, and its own review-unit count
    const co = $('#courseOf'); if (co) co.textContent = `every ${prep === 'acc' ? 'accelerated' : 'on-level'} class`; const tn = $('#testNext'); if (tn) tn.innerHTML = testNextLine(prep); skipFirst = (state.settings.skipFirst || {})[prep] || 0; skipTouched = false; m.querySelectorAll('[data-skip]').forEach(x => x.classList.toggle('on', +x.dataset.skip === skipFirst)); }); m.querySelectorAll('[data-skip]').forEach(b => b.onclick = () => { skipFirst = +b.dataset.skip; skipTouched = true; m.querySelectorAll('[data-skip]').forEach(x => x.classList.toggle('on', x === b)); });
  let remind = state.settings.remindDays; m.querySelectorAll('[data-remind]').forEach(b => b.onclick = () => { remind = +b.dataset.remind; m.querySelectorAll('[data-remind]').forEach(x => x.classList.toggle('on', x === b)); });
  const rosterEl = $('#roster');
  const dirty = () => rosterEl && rosterEl.value !== s.roster;
  // anything typed or tapped but not saved — asked about before the picker shows another class (Cancel still just cancels)
  const unsaved = () => dirty() || (!all && (($('#secLabel').value.trim() || s.autoLabel) !== s.label || String($('#thr').value) !== String(s.threshold) || prep !== s.prep || skipTouched)) || remind !== state.settings.remindDays || copyMode !== state.settings.copyMode || $('#useBest').checked !== !!state.settings.useBest;
  const close = () => leaveSettings();
  const cancel = async () => { if (dirty() && !await ask('Discard the roster changes you pasted?')) return; close(); };
  settingsCancel = cancel; settingsUnsaved = unsaved;
  pageGuard = async () => !unsaved() || await ask(dirty() ? 'Discard the roster changes you pasted?' : `Discard the changes to ${all ? 'Tally' : s.label} you haven't saved?`);   // the rail, the tabs and the search box ask before leaving edits behind
  $('#setBack').onclick = cancel;
  m.querySelectorAll('[data-setk]').forEach(b => b.onclick = () => { settingsTab = 'class'; openSettings(b.dataset.setk); }); m.querySelectorAll('[data-setcourse]').forEach(b => b.onclick = () => { settingsTab = 'course'; openSettings(b.dataset.setcourse); });
  m.querySelectorAll('[data-unmap]').forEach(b => b.onclick = async () => { if (unsaved() && !await ask('Discard the changes you haven\'t saved?')) return; delete s.gbUnitMap[b.dataset.unmap]; save(); toast(`Focus's "${esc(b.dataset.unmap)}" is matched to its unit by name again.`, false, 5000); render(); });
  $('#mCancel').onclick = cancel;
  const wireReport = () => {
    m.querySelectorAll('[data-ign]').forEach(b => b.onclick = () => { s.ignored[b.dataset.ign] = true; save(); $('#matchReport').innerHTML = matchReport(s, rosterEl ? rosterEl.value : s.roster); wireReport(); });
    m.querySelectorAll('[data-unign]').forEach(b => b.onclick = () => { delete s.ignored[b.dataset.unign]; save(); $('#matchReport').innerHTML = matchReport(s, rosterEl ? rosterEl.value : s.roster); wireReport(); });
  };
  wireReport();
  if (rosterEl) { rosterEl.oninput = () => { $('#matchReport').innerHTML = matchReport(s, rosterEl.value); wireReport(); }; }
  $('#mSave').onclick = () => {
    if (all) { state.settings.copyMode = copyMode; state.settings.remindDays = remind; setUseBest($('#useBest').checked); save(); close(); toast('Saved', false); return; }
    const tv = parseInt($('#thr').value, 10); if (!isNaN(tv) && clampThr(tv) !== s.threshold) { s.threshold = clampThr(tv); snapshot(s); }
    state.settings.copyMode = copyMode; state.settings.remindDays = remind; state.settings.skipFirst = state.settings.skipFirst || { acc: 0, on: 1 }; if (skipTouched) state.settings.skipFirst[prep] = skipFirst;   /* defaultWorkingIn() below re-seats a Working in that the new count has swallowed */   // untouched: the other course's review count must not follow a course change
    const prepChanged = prep !== s.prep;
    s.label = $('#secLabel').value.trim() || s.autoLabel; s.team = ''; s.prep = prep; s.accelerated = prep === 'acc'; s.excluded = state.skips[prep]; setUseBest($('#useBest').checked);
    if (prepChanged) { if (s.pool) { s.autoLabel = `${PERIOD_ORD(s.period)} Period · ${prep === 'acc' ? 'Accelerated' : 'On-level'}`; if ($('#secLabel').value.trim() === '' || /Period · (Accelerated|On-level)$/.test(s.label)) s.label = s.autoLabel; } if (!$('#thr').value.trim() || clampThr($('#thr').value) === (prep === 'acc' ? DEFAULT_THR.on : DEFAULT_THR.acc)) { s.threshold = prep === 'acc' ? DEFAULT_THR.acc : DEFAULT_THR.on; } }
    const rosterChanged = !!rosterEl && rosterEl.value !== s.roster;
    if (rosterChanged) { s.roster = rosterEl.value; s.rosterAt = new Date().toISOString(); if (parseRosterText(s.roster).length) s.skipRoster = false; }
    if (s.pool && (prepChanged || rosterChanged)) materialize(s);   // a pool class carved from the other course's export needs its skills, scores and goal from that pool
    else if (prepChanged) snapshot(s);
    state.order.sort((a, b) => state.sections[a].label.localeCompare(state.sections[b].label, undefined, { numeric: true }));
    const wi = defaultWorkingIn(); noteWorkingIn(wi); save(); close(); toast('Saved' + wi.map(x => `<br>${x.prep === 'acc' ? 'Accelerated' : 'On-level'}: ${esc(wiText(x))}`).join(''), false, wi.length ? 9000 : undefined);
  };
  const fg = $('#forget'); if (fg) fg.onclick = async () => { if (!await ask(`Remove ${s.label} from Tally? Everything Tally holds for it goes: IXL data, gradebook, kept quarters, roster, notes, family contacts and the contact log, weekly reports and signed-report ticks, IXL practice, conference text, seating. ${unsavedWork() ? 'A Full save downloads first, so you can get it back.' : 'Your last Full save still has it.'}`, 'Remove the class')) return; if (unsavedWork()) saveFull(); delete state.sections[s.key]; delete seatWork[s.key]; delete seatCandsBy[s.key]; state.order = state.order.filter(k => k !== s.key); state.active = state.order[0] || null; settingsBack = null; pageGuard = null; view = { mode: 'units', unit: null }; save(); render(); };
  $('#wipe').onclick = async () => {
    const n = state.order.length, r = state.order.filter(k => rosterState(state.sections[k]).count).length;
    const xk = state.exam && state.exam.pairs && state.exam.pairs.length;
    if (!await ask(`Clear everything Tally has saved in this browser: ${plural(n, 'class')}, ${plural(r, 'pasted roster')}, goals${xk ? ', and Tests\' key with every test it has opened' : ''}? ${xk ? 'The key is what opens your students\' test records: if no Full save of yours holds it, nobody can open those records again. ' : ''}${unsavedWork() ? 'A Full save downloads first, so you can get it back.' : 'Your last Full save still has it.'}`, 'Clear everything')) return; if (unsavedWork()) await saveFull();
    if (vaultOn && vaultK) { try { await vaultSay('erase'); } catch (e) {} }   // F1: another unlocked tab starts over only on this note (it stays: the tabs read it after the keys go)
    try { localStorage.removeItem(LS_KEY); localStorage.removeItem(LS_KEY + '.broken'); localStorage.removeItem('tally.exam.local'); localStorage.removeItem(VAULT_KEY); localStorage.removeItem(VAULT_KEY + '.broken'); } catch (e) {} kdbDrop(); /* the kept key too (Full saves only) */ vaultOn = false; vaultK = null; vaultQ.next = null; try { xdbClear(); } catch (e) {} pinClear(); /* the locked copy too (19 Dec 2026) */ try { sessionStorage.removeItem(GB_KEY); } catch (e) {} wiping = true; setTimeout(() => location.reload(), 700);   // lets the Full save finish downloading
  };
  $('#addCustom').onclick = () => { openCustomEditor(null, s.prep); };
  document.querySelectorAll('#stabs [data-stab]').forEach(b => b.onclick = () => { settingsTab = b.dataset.stab; document.querySelectorAll('#stabs [data-stab]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); }); m.querySelectorAll('section.stab').forEach(x => x.classList.toggle('on', x.dataset.stab === settingsTab)); const gw = $('#gridwrap'); if (gw) gw.scrollTop = 0; });
  const toQ = early => async () => { if (unsaved() && !await ask('Discard the changes you haven\'t saved?')) return; openQuarters(early ? { early: true } : {}); };
  const sq = $('#setQuarters'); if (sq) sq.onclick = toQ(false); const se = $('#setQEarly'); if (se) se.onclick = toQ(true);
  const st = $('#setTests'); if (st) st.onclick = async () => { if (unsaved() && !await ask('Discard the changes you haven\'t saved?')) return; openTestDates(s.prep, () => render()); };   // Done comes back to this page
  m.querySelectorAll('[data-editc]').forEach(b => b.onclick = () => { openCustomEditor(b.dataset.editc); });
  m.querySelectorAll('[data-delc]').forEach(b => b.onclick = async () => { const c = state.custom.find(x => x.id === b.dataset.delc); if (!await ask(`Delete "${c.label}"?`)) return; state.custom = state.custom.filter(x => x.id !== c.id); save(); render(); });
  const ec = $('#exportCourse'); if (ec) ec.onclick = () => {
    const skipped = Object.keys(s.excluded).map(k => { const sk = s.skills.find(x => skillKey(x) === k); return { key: k, name: sk ? sk.name : k, unit: sk ? sk.unit : '' }; });
    const cfg = { tally: 'course', prep: s.prep, goal: s.threshold, assigned: state.assigned[s.prep], skipped, exported: new Date().toISOString() };
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(cfg, null, 2)], { type: 'application/json' })); a.download = `tally-course-${s.prep === 'acc' ? 'accelerated' : 'on-level'}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Course setup downloaded. No names in this file.', false);
  };
  const ic = $('#importCourse'); if (ic) ic.onclick = () => $('#courseFile').click();
  const cf = $('#courseFile'); if (cf) cf.onchange = async e => {
    try { const cfg = JSON.parse(await e.target.files[0].text()); if (cfg.tally !== 'course' || !['acc', 'on'].includes(cfg.prep)) throw 0;
      const targets = state.order.map(k => state.sections[k]).filter(x => x.prep === cfg.prep);
      if (!await ask(`Apply the ${cfg.prep === 'acc' ? 'accelerated' : 'on-level'} course settings (goal ${cfg.goal}, ${Object.keys(cfg.assigned || {}).length} unit marks, ${(cfg.skipped || []).length} skipped skills) to ${plural(targets.length, 'class')}?`)) return;
      state.assigned[cfg.prep] = { ...state.assigned[cfg.prep], ...Object.fromEntries(Object.entries(cfg.assigned && typeof cfg.assigned === 'object' ? cfg.assigned : {}).filter(([k]) => SAFE_KEY(k))) };   /* 15 Nov 2026 audit: keys from a file go through SAFE_KEY, as in loadSettingsBackup */
      targets.forEach(x => { x.threshold = clampThr(cfg.goal, x.threshold); (cfg.skipped || []).forEach(sk => { x.excluded[sk.key] = true; }); snapshot(x); });
      save(); render(); toast(`Course settings applied to ${plural(targets.length, 'class')}`, false);
    } catch (err) { toast('That file is not a Tally course settings file.', true); }
  };
  $('#saveRace').onclick = () => downloadLeaderboard('race'); $('#saveLab').onclick = () => downloadLeaderboard('lab');
  const dg = $('#dropGrades'); if (dg) dg.onclick = async () => { if (!await ask(`Remove the gradebook loaded for ${s.label}? Its grade history stays for trends.${unsavedWork() ? ' A Full save downloads first.' : ''}`, 'Remove the gradebook')) return; if (unsavedWork()) saveFull(); delete s.grades; if (settingsBack && settingsBack.view.mode === 'grades') settingsBack.view = { mode: 'units', unit: null }; save(); render(); };
  { const box = $('#pinBox'); const drawPin = form => { if (!box) return; const on = pinOn();
      box.innerHTML = form ? `<div class="pinForm"><input id="pin1" class="pinIn" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off" placeholder="PIN, 4 to 8 digits" aria-label="New PIN"><input id="pin2" class="pinIn" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off" placeholder="Again" aria-label="The PIN again"><button class="pill small" id="pinSave">Save PIN</button><button class="pill small toggle" id="pinCancel">Cancel</button></div><small id="pinMsg" aria-live="polite">The PIN stays on this computer; it is not in a save. If you forget it, one of your Full save files gets you back in.</small>`
        : on ? `<span><b>PIN is on.</b> Tally asks for it before it shows again, also after a reload.</span><button class="pill small pale" id="pinChange">Change</button><button class="pill small toggle" id="pinOff">Remove</button>`
        : `<span>A click or a key press brings it back.</span><button class="pill small pale" id="pinNew">Ask for a PIN instead</button>`;
      const on2 = (id, fn) => { const el = $('#' + id); if (el) el.onclick = fn; };
      on2('pinNew', () => { drawPin(true); $('#pin1').focus(); }); on2('pinChange', () => { drawPin(true); $('#pin1').focus(); }); on2('pinCancel', () => drawPin(false));
      on2('pinOff', () => { pinClear(); drawPin(false); toast('PIN removed.', false, 2500); });
      on2('pinSave', () => { const a = $('#pin1').value.trim(), b = $('#pin2').value.trim(), msg = $('#pinMsg'); if (!pinValid(a)) { msg.textContent = 'A PIN is 4 to 8 digits.'; $('#pin1').focus(); return; } if (a !== b) { msg.textContent = 'The two don\'t match. Type it again.'; $('#pin2').value = ''; $('#pin2').focus(); return; }
        pinSet(a); drawPin(false); toast(`PIN set. ${state.lastBackup ? '' : 'Make a Full save now: it is your way back in if you forget the PIN.'}`, false, 7000); });
      box.querySelectorAll('.pinIn').forEach(i => i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const sv = $('#pinSave'); if (sv) sv.click(); } }); };
    drawPin(false); }
  /* The passphrase (19 Dec 2026; Croix: "Yes" to "A passphrase that truly encrypts Tally's storage and Full saves. You'd type it
     each time, and a forgotten one can't be recovered"; then, on typing it each time, "Yes please do so." to Full saves only).
     Set: one of the two modes (Full saves only first and chosen), typed twice, 12 characters or more, with Suggest (six words
     drawn with crypto.getRandomValues, about 48 bits). Strict: Change and Remove ask for the current one. Full saves only: a new
     passphrase needs no old one (the old keys stay in the ring), Remove asks once. Going to the strict mode needs the passphrase
     proven; leaving it needs the current one. After a set or a change the sheet can be printed, while the form still holds the
     passphrase; Done (or leaving the page) drops it. */
  { const box = $('#vaultBox'); let sheet = null;   // { pass, mode }: only between a set or change and Done
    const drawVault = (form, mode0) => { if (!box) return; sheetGone(); if (form !== 'sheet') sheet = null;
      const strict = vaultOn && !!vaultK, saves = !vaultOn && savesOn(), lost = saves && !savesK;
      const inp = (id, ph, lab) => `<input id="${id}" class="passIn" type="password" autocomplete="off" spellcheck="false" placeholder="${ph}" aria-label="${lab}">`;
      const warn = '<p class="vaultWarn"><b>Nobody can recover a forgotten passphrase: not you, not Tally, not anyone.</b> Without it the Full saves locked with it stay locked for good. Print its sheet, or write it down, and keep it somewhere safe.</p>';
      const btns = (save, sug) => `${sug ? '<button class="pill small pale" id="vpSuggest">Suggest</button>' : ''}<button class="pill small${/Remove|off/.test(save) ? ' danger' : ''}" id="vpSave">${save}</button><button class="pill small toggle" id="vpCancel">Cancel</button>`;
      const mode = mode0 || 'saves';
      box.innerHTML = form === 'set' ? `<div class="seg small" id="vpMode"><button data-mode="saves" class="${mode === 'saves' ? 'on' : ''}">Full saves only</button><button data-mode="all" class="${mode === 'all' ? 'on' : ''}">Full saves and this browser</button></div><small id="vpModeLine">${mode === 'all' ? 'Asked each time Tally opens.' : 'Tally opens without it on this computer.'}</small><div class="pinForm">${inp('vp1', 'Passphrase, 12 characters or more', 'New passphrase')}${inp('vp2', 'Again', 'The passphrase again')}${btns(mode === 'all' ? 'Lock Tally' : 'Lock Full saves', true)}</div>${warn}<small id="vpMsg" aria-live="polite"></small>`
        : form === 'change' ? `<div class="pinForm">${inp('vpCur', 'Current passphrase', 'Current passphrase')}</div><div class="pinForm">${inp('vp1', 'New passphrase, 12 characters or more', 'New passphrase')}${inp('vp2', 'Again', 'The new passphrase again')}${btns('Change it', true)}</div>${warn}<small id="vpMsg" aria-live="polite"></small>`
        : form === 'new' ? `<div class="pinForm">${inp('vp1', 'New passphrase, 12 characters or more', 'New passphrase')}${inp('vp2', 'Again', 'The new passphrase again')}${btns('Use it', true)}</div>${warn}<small id="vpMsg" aria-live="polite">Full saves from now on use it. Older ones still open on this computer; elsewhere they need the passphrase they were made with.</small>`
        : form === 'off' ? `<div class="pinForm">${inp('vpCur', 'Current passphrase', 'Current passphrase')}${btns('Remove the passphrase')}</div><small id="vpMsg" aria-live="polite">Tally's data in this browser is kept unlocked again. Full saves locked with it still need it.</small>`
        : form === 'savesOff' ? `<div class="pinForm">${btns('Turn the lock off')}</div><small id="vpMsg" aria-live="polite">Full saves from now on are not locked. Those made before still need the passphrase.</small>`
        : form === 'toAll' ? `<div class="pinForm">${inp('vpCur', 'Passphrase', 'Passphrase')}${btns('Lock this browser')}</div><small id="vpMsg" aria-live="polite">Tally will ask for it each time it opens.</small>`
        : form === 'toSaves' ? `<div class="pinForm">${inp('vpCur', 'Current passphrase', 'Current passphrase')}${btns('Lock only Full saves')}</div><small id="vpMsg" aria-live="polite">Tally opens without it on this computer; Full saves stay locked.</small>`
        : form === 'key' ? `<div class="pinForm">${inp('vpCur', 'Passphrase', 'Passphrase')}${btns('Keep the key')}</div><small id="vpMsg" aria-live="polite"></small>`
        : form === 'check' ? `<div class="pinForm">${inp('vpCur', 'Passphrase, as the sheet has it', 'Passphrase')}${btns('Check it')}</div><small id="vpMsg" aria-live="polite"></small>`   /* 19 Dec 2026, evening: he is not asked for it day to day in this mode ("Remembering passwords is not one of my strong suits"), so the first time he would learn that the paper is wrong (a later passphrase, a slip of the pen, a key that is not his) is the day he needs a save on another computer. This tries what he types against the key this browser really locks with */
        : form === 'sheet' ? `<span><b>Print the passphrase sheet now.</b></span><button class="pill small" id="vpSheet">Print the sheet</button><button class="pill small pale" id="vpDone">Done</button><small id="vpMsg">Print it on paper: don't save it as a PDF or a file. Tally doesn't keep the passphrase, so this is the only time it can print it.</small>`
        : strict ? `<span><b>Passphrase is on.</b> Asked each time Tally opens.</span><button class="pill small pale" id="vaultChg">Change</button><button class="pill small pale" id="vaultToSaves">Full saves only</button><button class="pill small toggle" id="vaultOff">Remove</button>`
        : lost ? `<span><b>Full saves are locked, and this browser has lost the key.</b></span><button class="pill small" id="vaultKey">Type the passphrase</button><button class="pill small pale" id="vaultNewPass">New passphrase</button><button class="pill small toggle" id="vaultSavesOff">Turn off</button>`
        : saves ? `<span><b>Full saves are locked.</b> Tally opens without it here.</span><button class="pill small pale" id="vaultSheetChk">Check the sheet</button><button class="pill small pale" id="vaultNewPass">New passphrase</button><button class="pill small pale" id="vaultToAll">Lock this browser too</button><button class="pill small toggle" id="vaultSavesOff">Turn off</button>`
        : `<span>Off.</span><button class="pill small pale" id="vaultNew">Set a passphrase</button>`;
      const on2 = (id, fn) => { const el = $('#' + id); if (el) el.onclick = fn; }; const msg = t => { const m = $('#vpMsg'); if (m) m.textContent = t; };
      const first = () => { const f = $('#vpCur') || $('#vp1'); if (f) f.focus(); };
      on2('vaultNew', () => { drawVault('set'); first(); }); on2('vaultChg', () => { drawVault('change'); first(); }); on2('vaultOff', () => { drawVault('off'); first(); });
      on2('vaultNewPass', () => { drawVault('new'); first(); }); on2('vaultToAll', () => { drawVault('toAll'); first(); }); on2('vaultToSaves', () => { drawVault('toSaves'); first(); });
      on2('vaultSavesOff', () => drawVault('savesOff')); on2('vaultKey', () => { drawVault('key'); first(); }); on2('vaultSheetChk', () => { drawVault('check'); first(); }); on2('vpCancel', () => drawVault(false));
      box.querySelectorAll('#vpMode [data-mode]').forEach(b => b.onclick = () => { const a = $('#vp1').value, c = $('#vp2').value, t = $('#vp1').type; drawVault('set', b.dataset.mode); $('#vp1').value = a; $('#vp2').value = c; $('#vp1').type = $('#vp2').type = t; });
      on2('vpSuggest', () => { let w = ''; try { w = VX().suggest(6); } catch (e) { msg('This browser cannot draw random words.'); return; } ['vp1', 'vp2'].forEach(id => { const i = $('#' + id); i.type = 'text'; i.value = w; }); msg('Six words: ' + w + '. Print the sheet once it is set, or write them down.'); });   // the words in full under the fields (19 Dec 2026, evening: a field shows about five of the six, and the sixth was out of sight for anyone writing them down)
      on2('vpSheet', () => { if (sheet) passSheet(sheet.pass, sheet.mode); });
      on2('vpDone', () => { sheet = null; drawVault(false); });
      on2('vpSave', async () => { const b = $('#vpSave'), cur = $('#vpCur') ? $('#vpCur').value : null, a = $('#vp1') ? $('#vp1').value : null, a2 = $('#vp2') ? $('#vp2').value : null;
        const typed = ['set', 'change', 'new'].includes(form), m = form === 'set' ? mode : form === 'change' ? 'all' : 'saves';
        if (typed) { if (VX().normPass(a).length < VX().MIN_LEN) { msg(`A passphrase is ${VX().MIN_LEN} characters or more.`); $('#vp1').focus(); return; } if (VX().normPass(a) !== VX().normPass(a2)) { msg('The two don\'t match. Type it again.'); $('#vp2').value = ''; $('#vp2').focus(); return; } }
        if ($('#vpCur') && !cur) { msg('Type the passphrase.'); $('#vpCur').focus(); return; }
        b.disabled = true; msg(form === 'off' || form === 'savesOff' ? 'Removing…' : form === 'check' ? 'Checking…' : 'Locking…');
        try {
          if (form === 'set') await vaultSet(a, mode); else if (form === 'change') await vaultChange(cur, a); else if (form === 'new') await savesSet(a); else if (form === 'off') await vaultRemove(cur);
          else if (form === 'savesOff') await savesOff(); else if (form === 'toSaves') await vaultRemove(cur, true);
          else if (form === 'check') { await savesLoad(); if (!savesK) throw new Error('this browser has lost the key');   // a probe locked with the key in the ring, opened with the key the typed passphrase makes: the two are the same key, or it does not open (the check envelope in the state is not used: anything could have rewritten it)
            const probe = await VX().lock(savesK, 'check', 'tally'); try { await VX().openWith(cur, probe, 'check'); } catch (e) { throw Object.assign(new Error('key'), { why: 'key' }); } }
          else if (form === 'toAll' || form === 'key') { const mk = state.settings.saveLock || savesMeta; let k = null; try { k = (await VX().openWith(cur, mk.check, 'check')).k; } catch (e) { throw Object.assign(new Error('key'), { why: 'key' }); } if (form === 'toAll') await vaultSet(null, 'all', k); else await savesKeep(k, mk.check); }
        } catch (e) { b.disabled = false; msg(e && e.why === 'key' ? (['change', 'off', 'toSaves'].includes(form) ? 'That is not the current passphrase.' : form === 'check' ? 'That is not the passphrase in use. Full saves made here do not open with it.' : 'That is not the passphrase.') : e && e.why === 'tab' ? 'Another Tally tab changed the passphrase a moment ago.' : e && /quota/i.test(String(e.name + e.message)) ? 'This browser\'s storage is full: nothing was changed.' : 'Nothing was changed: ' + (e && e.message || e)); if ($('#vpCur') && e && e.why === 'key') { $('#vpCur').value = ''; $('#vpCur').focus(); } return; }
        renderKeep();
        toast(form === 'set' ? (mode === 'all' ? `Tally is locked with your passphrase. It is asked each time Tally opens, and every Full save is locked with it.${state.order.length ? ' Full saves you made before today are not: make a Full save now and keep that one.' : ''}` : `Full saves are locked with your passphrase. Tally opens without it on this computer.${state.order.length ? ' Full saves you made before today are not: make a Full save now and keep that one.' : ''}`)
          : form === 'change' ? 'Passphrase changed. Full saves made before still open with the old one.' : form === 'new' ? 'New passphrase in use. Older Full saves still open on this computer; elsewhere they need the passphrase they were made with.'
          : form === 'off' ? 'Passphrase removed. Full saves locked with it still need it.' : form === 'savesOff' ? 'Full saves are no longer locked. Those made before still need the passphrase.'
          : form === 'check' ? 'That is the passphrase in use: it opens the Full saves made on this computer.' : form === 'toAll' ? 'This browser is locked too: Tally asks for the passphrase each time it opens.' : form === 'toSaves' ? 'Only Full saves are locked now: Tally opens without the passphrase on this computer.' : 'The key is kept again: Full saves are locked.', false, 10000);
        if (typed) { sheet = { pass: a, mode: m }; drawVault('sheet'); } else drawVault(false); });
      box.querySelectorAll('.passIn').forEach(i => i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const sv = $('#vpSave'); if (sv) sv.click(); } }); };
    drawVault(false); if (!vaultOn) savesLoad().then(() => { if (document.contains(box) && !box.querySelector('input')) drawVault(false); }); }
  m.querySelectorAll('[data-priv]').forEach(b => b.onclick = () => { state.settings.privacy = Number(b.dataset.priv); lastUse = Date.now(); save(); m.querySelectorAll('[data-priv]').forEach(x => x.classList.toggle('on', x === b)); });
  m.querySelectorAll('[data-auto]').forEach(b => b.onclick = () => { state.settings.autosave = Number(b.dataset.auto); save(); m.querySelectorAll('[data-auto]').forEach(x => x.classList.toggle('on', x === b)); renderKeep(); });
  $('#exportBoard').onclick = () => saveBoardFile(); $('#exportLists').onclick = openClassLists; $('#exportFull').onclick = () => { saveFull(); const lb = $('#lastBk'); if (lb) lb.textContent = 'Last full save today.'; };
  $('#importCfg').onclick = () => $('#cfgFile').click();
  $('#cfgFile').onchange = async e => {
    const f = e.target.files[0]; if (!f) return; e.target.value = '';
    try { const cfg = JSON.parse(await f.text()); await loadTallyFile(f, cfg); }
    catch (err) { console.error(err); toast('That file is not a Tally backup.', true); }
  };
}
function loadSettingsBackup(cfg) {
    try { if (!cfg || !cfg.tally || typeof cfg.sections !== 'object') throw 0;
      if (cfg.settings) { if (cfg.settings.curUnitTouched && typeof cfg.settings.curUnitTouched === 'object') state.settings.curUnitTouched = { acc: !!cfg.settings.curUnitTouched.acc, on: !!cfg.settings.curUnitTouched.on }; if (cfg.settings.currentUnit && typeof cfg.settings.currentUnit === 'object') state.settings.currentUnit = { acc: Number.isInteger(cfg.settings.currentUnit.acc) ? cfg.settings.currentUnit.acc : ((state.settings.currentUnit || {}).acc || null), on: Number.isInteger(cfg.settings.currentUnit.on) ? cfg.settings.currentUnit.on : ((state.settings.currentUnit || {}).on || null) }   /* a backup saved before a unit was picked must not erase this device's */; if (cfg.settings.skipFirst && typeof cfg.settings.skipFirst === 'object' && cfg.settings.skipFirstV2) state.settings.skipFirst = { acc: Number.isInteger(cfg.settings.skipFirst.acc) ? cfg.settings.skipFirst.acc : 0, on: Number.isInteger(cfg.settings.skipFirst.on) ? cfg.settings.skipFirst.on : 1 }; if (['points', 'names', 'ids'].includes(cfg.settings.copyMode)) state.settings.copyMode = cfg.settings.copyMode; if (cfg.settings.copyNames) state.settings.copyMode = 'names'; if (cfg.settings.useBest != null) state.settings.useBest = !!cfg.settings.useBest; if (REMIND.includes(cfg.settings.remindDays)) state.settings.remindDays = cfg.settings.remindDays; ['teacherName', 'gradeLevel'].forEach(k => { if (typeof cfg.settings[k] === 'string' && cfg.settings[k].trim()) state.settings[k] = cfg.settings[k].slice(0, k === 'gradeLevel' ? 4 : 80); }); if (cfg.settings.courseNames && typeof cfg.settings.courseNames === 'object') ['acc', 'on'].forEach(pp => { const v = cfg.settings.courseNames[pp]; if (typeof v === 'string' && v.trim()) state.settings.courseNames[pp] = v.slice(0, 80); }); }
      if (cfg.tests && typeof cfg.tests === 'object') state.tests = mergeTests(state.tests, cleanTests(cfg.tests));
      const safeObj = o => { const out = {}; if (o && typeof o === 'object') for (const k of Object.keys(o)) if (SAFE_KEY(k)) out[k] = o[k]; return out; };
      if (cfg.assigned && typeof cfg.assigned === 'object') { state.assigned.acc = { ...state.assigned.acc, ...safeObj(cfg.assigned.acc) }; state.assigned.on = { ...state.assigned.on, ...safeObj(cfg.assigned.on) }; }
      if (cfg.grading && typeof cfg.grading === 'object') ['acc', 'on'].forEach(pp => { const g = cfg.grading[pp]; if (g && Array.isArray(g.cats) && g.cats.length) state.grading[pp] = { cats: g.cats.filter(c => c && c.name && isFinite(c.w)).map(c => ({ name: String(c.name), w: Number(c.w) })), map: safeObj(g.map), how: safeObj(g.how) }; });
      if (cfg.room && typeof cfg.room === 'object' && Array.isArray(cfg.room.desks)) { state.room = cfg.room; roomOK(); } if (cfg.seatWeights && typeof cfg.seatWeights === 'object') state.seatWeights = cfg.seatWeights; if (typeof cfg.seatBasis === 'string') state.seatBasis = cfg.seatBasis; if (typeof cfg.seatPairs === 'string') state.seatPairs = cfg.seatPairs;
      // Quarters merge, never undo: a backup from a device that hasn't closed Q1 must not reopen it here.
      if (cfg.quarters && typeof cfg.quarters === 'object') { const loc = JSON.parse(JSON.stringify(quarters())); const had = Object.keys(loc.closed).length; state.quarters = { ends: cfg.quarters.ends, closed: cfg.quarters.closed, units: cfg.quarters.units }; const inc = quarters(); state.quarters = { ends: had ? loc.ends : inc.ends, closed: { ...inc.closed, ...loc.closed }, units: { acc: { ...inc.units.acc, ...loc.units.acc }, on: { ...inc.units.on, ...loc.units.on } } }; quarters(); }
      if (Array.isArray(cfg.custom)) cfg.custom.forEach(c => { if (c && c.id && c.label && !state.custom.some(x => x.id === c.id)) state.custom.push(c); });
      const clean = (c, prev) => ({
        label: typeof c.label === 'string' && c.label.trim() ? c.label.trim() : (prev ? prev.label : undefined),
        threshold: clampThr(c.threshold, prev ? prev.threshold : (c.accelerated ? DEFAULT_THR.acc : DEFAULT_THR.on)),
        roster: typeof c.roster === 'string' ? c.roster : (prev ? prev.roster : ''), rosterAt: c.rosterAt || (prev ? prev.rosterAt : null), skipRoster: !!c.skipRoster,
        excluded: c.excluded && typeof c.excluded === 'object' ? c.excluded : {}, ignored: c.ignored && typeof c.ignored === 'object' ? c.ignored : {},
        aliases: c.aliases && typeof c.aliases === 'object' ? c.aliases : {}, hiddenUnits: c.hiddenUnits && typeof c.hiddenUnits === 'object' ? c.hiddenUnits : {},
        overrides: c.overrides && typeof c.overrides === 'object' ? cleanOverrides(c.overrides) : (prev ? prev.overrides : {}),
        seatInfo: c.seatInfo && typeof c.seatInfo === 'object' ? c.seatInfo : (prev ? prev.seatInfo : {}), stuNotes: c.stuNotes && typeof c.stuNotes === 'object' ? { ...(prev ? prev.stuNotes : {}), ...cleanNotes(c.stuNotes) } : (prev ? prev.stuNotes : {}), family: c.family && typeof c.family === 'object' ? { ...(prev ? prev.family : {}), ...cleanFamily(c.family) } : (prev ? prev.family : {}), practice: c.practice && typeof c.practice === 'object' ? { ...(prev ? prev.practice : {}), ...cleanPractice(c.practice) } : (prev ? prev.practice : {}), confForms: c.confForms && typeof c.confForms === 'object' ? { ...(prev ? prev.confForms : {}), ...cleanConfForms(c.confForms) } : (prev ? prev.confForms : {}), seating: c.seating && typeof c.seating === 'object' && c.seating.seats ? c.seating : (prev ? prev.seating : undefined),
        studentSkips: c.studentSkips && typeof c.studentSkips === 'object' ? c.studentSkips : {}, qArchive: mergeArchives(prev ? prev.qArchive : {}, cleanArchive(c.qArchive)), prep: c.prep === 'acc' || c.prep === 'on' ? c.prep : undefined, gradeHistory: Array.isArray(c.gradeHistory) ? c.gradeHistory.filter(h => h && typeof h.date === 'string' && Array.isArray(h.grade)) : (prev ? prev.gradeHistory : []), history: Array.isArray(c.history) ? c.history.filter(h => h && typeof h.date === 'string' && h.per).map(h => ({ date: h.date, at: h.at, thr: h.thr, students: h.students, per: h.per, pu: h.pu, ua: h.ua, ...(h.own ? { own: h.own } : {}), ...(h.best != null ? { best: h.best } : {}) })) : (prev ? prev.history : [])
      });
      let applied = 0, held = 0;
      // An old backup adds to what is here, never takes it away (audit, 22 Oct 2026: its histories, skips, ignores and
      // aliases used to replace this computer's wholesale): histories join by date, the rest unite with this side winning.
      const byDate = (a, b, key) => { const seen = new Set((a || []).map(key)); return [...(a || []), ...(b || []).filter(h => !seen.has(key(h)))].sort((x, y) => String(x.date).localeCompare(String(y.date))); };
      const join = (here, back) => ({ ...(back || {}), ...(here || {}) });
      for (const k in cfg.sections) { if (!SAFE_KEY(k)) continue; const c = cfg.sections[k] || {}; if (state.sections[k]) { const prev = state.sections[k]; const cl = clean(c, prev);
        cl.history = byDate(prev.history, cl.history, h => h.date); cl.gradeHistory = byDate(prev.gradeHistory, cl.gradeHistory, h => h.date + '|' + (h.q || ''));
        cl.studentSkips = join(prev.studentSkips, cl.studentSkips); cl.ignored = join(prev.ignored, cl.ignored); cl.aliases = join(prev.aliases, cl.aliases);
        if (prev.grades && rosterState(prev).count) { cl.roster = prev.roster; cl.rosterAt = prev.rosterAt; }   // the roster here follows Focus; an old one would bring back students who left
        Object.assign(state.sections[k], cl); applied++; } else { const cl = clean(c, null); if (!cl.label) cl.label = k; state.pendingCfg[k] = cl; held++; } }
      migrate(); state.order.map(k => state.sections[k]).forEach(x => { if (x.pool) materialize(x); }); const wi = defaultWorkingIn(); noteWorkingIn(wi); save(); render(); toast(`Loaded settings for ${plural(applied, 'class')}${held ? ` · ${held} waiting for their exports to be imported` : ''}${wi.map(x => `<br>${x.prep === 'acc' ? 'Accelerated' : 'On-level'}: ${esc(wiText(x))}`).join('')}`, false, wi.length ? 9000 : 5000);
      return true;
    } catch (err) { console.error(err); toast('That file is not a Tally backup.', true); return false; }
}

function openCustomEditor(id, prep) {
  const c = id ? state.custom.find(x => x.id === id) : { id: 'c' + Date.now().toString(36), label: '', unit: '', prep: prep || 'on', values: {} };
  const m = $('#modal'); m.classList.remove('hidden');
  const classes = state.order.map(k => state.sections[k]).filter(x => x.prep === c.prep);
  m.innerHTML = `<div class="panel narrow"><header><h2>${id ? 'Edit' : 'New'} data set</h2><button id="mClose" aria-label="Close">×</button></header>
    <div class="body one">
      <div class="row2"><div class="field"><label>Name</label><input type="text" id="cLabel" value="${esc(c.label)}" placeholder="Minutes to get to school"></div><div class="field"><label>Unit (shown on the axis)</label><input type="text" id="cUnit" value="${esc(c.unit || '')}" placeholder="minutes"></div></div>
      <div class="field"><label>Course</label><div class="seg">${[['acc', 'Accelerated'], ['on', 'On-level']].map(([k, n]) => `<button data-cprep="${k}" class="${c.prep === k ? 'on' : ''}">${n}</button>`).join('')}</div></div>
      <div id="cLists">${classes.map(x => `<div class="field"><label>${esc(x.label)}: one number per student, any order</label><textarea class="cVals" data-sec="${esc(x.key)}" style="min-height:70px">${esc((Array.isArray(c.values[x.key]) ? c.values[x.key] : []).filter(v => typeof v === 'number').join(' '))}</textarea></div>`).join('') || '<p>No classes in this course yet.</p>'}</div>
      <div class="rp-actions"><button class="pill" id="cSave">Save</button><button class="pill pale" id="mCancel">Cancel</button></div>
    </div></div>`;
  const close = () => { m.classList.add('hidden'); m.classList.remove('private'); m.innerHTML = ''; };
  m._cancel = close; $('#mClose').onclick = close; $('#mCancel').onclick = close; m.onclick = e => { if (e.target === m) close(); };
  m.querySelectorAll('[data-cprep]').forEach(b => b.onclick = () => { c.prep = b.dataset.cprep; c.label = $('#cLabel').value; c.unit = $('#cUnit').value; if (!id) { openCustomEditor(null, c.prep); const l = $('#cLabel'); if (l) l.value = c.label; } else openCustomEditor(id); });
  $('#cSave').onclick = () => {
    c.label = $('#cLabel').value.trim(); c.unit = $('#cUnit').value.trim(); if (!c.label) { toast('Give the data set a name.', true); return; }
    c.values = {}; m.querySelectorAll('.cVals').forEach(ta => { const v = parseNums(ta.value); if (v.length) c.values[ta.dataset.sec] = v; });
    if (!id) state.custom.push(c); save(); close(); render(); toast(`Saved <b>${esc(c.label)}</b>: find it under "Our own data" in the Data Lab.`, false, 4000);
  };
}

/* ---------- toast ---------- */
let toastT, lastSaveFail = 0;
// A toast can be tapped away (it sits over the grid's bottom-right cells); buttons inside it keep their own handlers.
/* Yes/no questions. A page inside a Google Site may not be allowed to open the browser's own confirm box (a sandboxed
   frame without "allow-modals" gets an instant, silent No), so there Tally asks in its own dialog; everywhere else the
   browser's box is kept. Resolves true for the named action, false for Cancel, Escape or a tap outside. */
function ask(msg, okLabel) {
  if (!storageFragile) return Promise.resolve(confirm(msg));
  return new Promise(res => {
    const d = $('#ask'); const prev = document.activeElement;
    d.innerHTML = `<div class="askBox" role="alertdialog" aria-modal="true" aria-labelledby="askMsg"><p id="askMsg">${esc(msg).replace(/\n/g, '<br>')}</p><div class="askRow"><button class="pill pale" id="askNo">Cancel</button><button class="pill" id="askYes">${esc(okLabel || 'OK')}</button></div></div>`;
    d.classList.remove('hidden');
    const done = v => { d.classList.add('hidden'); d.innerHTML = ''; document.removeEventListener('keydown', key, true); try { if (prev && prev.focus) prev.focus(); } catch (e) {} res(v); };
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); } else if (e.key === 'Enter' && document.activeElement && document.activeElement.id !== 'askNo') { e.preventDefault(); e.stopPropagation(); done(true); } };
    document.addEventListener('keydown', key, true);
    $('#askYes').onclick = () => done(true); $('#askNo').onclick = () => done(false); d.onclick = e => { if (e.target === d) done(false); };
    $('#askYes').focus();
  });
}
/* Every printed page opens in its own window. Where pop-ups are blocked it downloads as a file to open and print
   instead, and where the window can't start printing by itself (a page inside a Google Site may not be allowed to
   open the print box) the page says to press Ctrl+P. */
function openPrint(html, file, autoPrint, w0) {   // w0: a window opened at the press, before the work that made the page (tickets.js: a window opened after a wait on the network is taken for a pop-up and blocked)
  const hint = storageFragile ? '<small style="margin-left:10px;font:12px Arial,sans-serif;color:#555">If Print does nothing, press Ctrl+P.</small>' : '';
  const bar = `<div class="tprint" style="position:fixed;top:8px;right:8px;z-index:9;background:#fff;padding:4px 6px;border-radius:6px;box-shadow:0 1px 6px rgba(0,0,0,.2)"><button onclick="window.print()" style="font:14px Arial,sans-serif;padding:6px 14px">Print</button>${hint}</div><style>@media print{.tprint{display:none!important}}</style>`;
  if (!/window\.print\(\)/.test(html)) html = html.replace(/<body([^>]*)>/i, m => m + bar);
  else if (hint) html = html.replace(/(<button onclick="window\.print\(\)">Print<\/button>)/, '$1' + hint);
  let w = w0 && !w0.closed ? w0 : null; if (!w) { try { w = window.open('', '_blank'); } catch (e) {} }
  if (!w) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = file; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Pop-ups are blocked here, so it downloaded as a file instead. Open it and print.', false, 6000); return null; }
  try { w.document.open(); w.document.write(html); w.document.close(); }
  catch (e) {   // a sandboxed page (a Google Site) may not write into its own pop-up: send the pop-up to the page as a file instead
    const url = URL.createObjectURL(new Blob([autoPrint ? html.replace(/<\/body>/i, '<script>addEventListener("load",function(){(window.__paged||Promise.resolve()).then(function(){setTimeout(function(){try{print()}catch(e){}},300)})})<\/script></body>') : html], { type: 'text/html' }));
    try { w.location.href = url; } catch (x) { try { w.close(); } catch (y) {} const a = document.createElement('a'); a.href = url; a.download = file; a.click(); toast('This page could not open the print window, so it downloaded as a file instead. Open it and print.', false, 6000); }
    setTimeout(() => URL.revokeObjectURL(url), 60000); return null;
  }
  if (autoPrint) setTimeout(() => { const go = () => { try { w.focus(); w.print(); } catch (e) {} }; let pg = null; try { pg = w.__paged; } catch (e) {} if (pg && pg.then) pg.then(go, go); else go(); }, 400);   // a print page lays itself out first
  return w;
}
function toast(html, err, ms, fromLb) { if (document.body.classList.contains('lbMode') && !fromLb) return; if (!err && Date.now() - lastSaveFail < 1500) return; /* the save just failed: leave that message up */ const t = $('#toast'); t.innerHTML = html; t.classList.toggle('err', !!err); t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms || (err ? 6000 : 3200)); }

/* ---------- wiring ---------- */
$('#btnImport').onclick = () => $('#file').click();
$('#btnTicket').onclick = () => sitMakeSheet(null, 'student');
$('#launch').onclick = () => $('#file').click();
$('#file').onchange = e => { importFiles([...e.target.files]); e.target.value = ''; };
$('#btnGuide0').onclick = openGuide;
$('#btnHide').onclick = () => { state.settings.hideNames = !state.settings.hideNames; save(); render(); };
/* Phones: a table wider than its box becomes one card per row (its column headings become each value's label), so
   nothing scrolls sideways. The class grid and the Students list have their own phone layouts. (Croix, 23 Oct 2026.) */
var lbOptsOpen = false;   // the Board's controls on a phone: folded behind Options until opened
function phoneTables() {
  if (!PHONE()) return;
  document.querySelectorAll('#gridwrap table.checkTable, #modal table.checkTable').forEach(t => {
    if (t.classList.contains('sdir') || t.dataset.phone) return; t.dataset.phone = '1';
    const heads = t.tHead ? [...t.tHead.rows[0].cells].flatMap(th => Array(th.colSpan || 1).fill(th.textContent.trim())) : [];
    if (heads.length) t.querySelectorAll('tbody tr').forEach(tr => { let c = 0; [...tr.cells].forEach(td => { if (!td.dataset.l && heads[c] && c > 0) td.dataset.l = heads[c]; c += td.colSpan || 1; }); });
    const box = t.parentElement; if (t.scrollWidth > (box ? box.clientWidth : innerWidth) + 2) t.classList.add('asCards');
  });
}
var phoneT = 0; const phoneObs = new MutationObserver(() => { cancelAnimationFrame(phoneT); phoneT = requestAnimationFrame(phoneTables); });
['#gridwrap', '#modal'].forEach(id => { const el = $(id); if (el) phoneObs.observe(el, { childList: true, subtree: true }); });
requestAnimationFrame(phoneTables);
$('#search').oninput = e => { search = e.target.value; if (search.trim()) finderShow(); else finderHide();   // the finder lists what matches; the grid and the Students list also filter their rows (other pages stay put: the finder is the way on)
  if (view.mode === 'units' || view.mode === 'unit') renderGrid(); else if (view.mode === 'students') render(); };
/* ---------- The finder (phase 5 of the navigation redesign, 7 Nov 2026: "It's difficult to tell sometimes how to navigate
   or find something") ----------
   The search box is also the way anywhere: type a student, a class, a unit, a page or an action and pick it from the
   list under the box (Enter takes the first). Ctrl+K or ⌘K puts the cursor in the box; with nothing typed the list is
   the places and actions of the class you are on. Students stay out of the list while names are hidden. */
let finderSel = 0;
const fnorm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();   // norm() drops digits; "unit 5" needs its 5
function finderItems(q) {
  const out = []; const add = (kind, label, sub, go, keys) => out.push({ kind, label, sub: sub || '', go, text: fnorm(label + ' ' + (sub || '') + ' ' + (keys || '')) });
  const all = allScope() || sitHub(); const s = state.sections[state.active]; const here = !all && s ? s : null; const where = here ? labShort(here.label) : '';
  const qn = fnorm(q); const hit = it => !qn || it.text.includes(qn); const tests = sitInUse();   // tickets.js, 18 Dec 2026: a student who is testing has Watch above their name, and every student a Ticket under the names
  const toClass = k => nav(() => { state.active = k; view = { mode: 'units', unit: null }; noticesOpen = false; save(); render(); });
  const inClass = fn => { if (here) fn(here); else { const k = state.order[0]; if (!k) return; state.active = k; fn(state.sections[k]); } };
  // students: this class first, then every class (only while names show)
  if (qn && !state.settings.hideNames) { const seen = new Set(); const keys = here ? [here.key, ...state.order.filter(k => k !== here.key)] : state.order;
    const tk = [];
    keys.forEach(k => { const sec = state.sections[k]; classStudents(sec).forEach(nm => { const id = k + '|' + nm; if (seen.has(id) || !fnorm(nm).includes(qn)) return; seen.add(id);
      const live = tests ? sitRowOf(k, nm) : null; if (live) add('watch', niceName(nm), sitRowWords(live), () => sitWatchStudent(k, nm), nm);
      add('student', niceName(nm), labShort(sec.label), () => openProfile(k, nm), nm); if (tests) tk.push([k, nm, sec]); }); });
    tk.forEach(([k, nm, sec]) => add('ticket', niceName(nm), labShort(sec.label), () => sitMakeSheet(sec, 'student', { who: { sec: k, n: nm } }), nm)); }
  state.order.forEach(k => { const x = state.sections[k]; if (!here || k !== here.key) add('class', labShort(x.label), x.prep === 'acc' ? 'Accelerated' : x.prep === 'on' ? 'On-level' : '', () => toClass(k), 'class period'); });
  if (here) unitsOf(here).filter(u => !u.hidden || state.settings.showAllUnits).forEach(u => add('unit', u.short, u.title, () => nav(() => { view = { mode: 'unit', unit: u.name }; render(); }), 'unit ' + u.num));
  const page = (label, sub, go, keys) => add('page', label, sub, go, keys);
  page('Overview', 'All classes', () => nav(() => { view = { mode: 'home', unit: null }; noticesOpen = false; render(); }), 'home all classes needs attention');
  if (tests) page('Tests', 'the room and the tickets', () => sitOpenHub(), 'live room tickets testing watch test retake');
  if (here) { page('Grid', where, () => nav(() => { view = { mode: 'units', unit: null }; render(); }), 'units skills points'); if (here.grades) page('Grades', where, () => nav(() => { view = { mode: 'grades', unit: null }; render(); }), 'gradebook focus');
    page('Students', where, () => nav(() => { stuClass = here.key; view = { mode: 'students', unit: null }; render(); }), 'roster'); page('Seating', where, () => nav(() => { view = { mode: 'seating', unit: null, sub: 'chart' }; seatSel = null; seatPending = null; render(); }), 'chart desks'); }
  else page('Students', 'every class', () => nav(() => { stuClass = ''; view = { mode: 'students', unit: null }; render(); }), 'roster');
  page('Reports', here ? where : 'every class', () => nav(() => openPrintMenu(here, !here)), 'print weekly report fast report still owed slips signed reports');
  page('Settings', here ? where : 'Tally', () => nav(() => openSettings(here ? here.key : undefined)), 'roster goal course files clear data autosave');
  page('Board', 'Race and Data Lab', () => enterProjected(), 'student screen projector');
  page('Guide', 'printable', () => openGuide(), 'help words');
  const act = (label, sub, go, keys) => add('action', label, sub, go, keys);
  const qd = quarterDue(); act(qd ? `Close ${Q_NAMES[qd - 1]}` : 'Quarters', qd ? 'ended ' + fmtDate(quarters().ends[qd - 1]) : 'dates and closed quarters', () => openQuarters(), 'close quarter end');
  if (here) { const u = unitsOf(here).find(u => u.current); if (u && !here.placeholder) act(`Copy ${u.short} to Focus`, where, () => copyUnit(here, u), 'clipboard points');
    act('What changed this week', where, () => openDigest(here), 'digest'); act('Signed reports', `${where} · Reports`, () => { retEditing = null; openPrintMenu(here, false); }, 'back out'); act('Test dates', here.prep === 'acc' ? 'accelerated' : 'on-level', () => openTestDates(here.prep, () => render()), 'assessment'); }
  act('Board save', 'no names', () => saveBoardFile(), 'file panel'); act('Class lists', 'names for Deckhand', () => openClassLists(), 'roster first names last names export copy deckhand'); act('Full save', 'everything, for Drive', () => saveFull(), 'backup download');
  act('Import', 'IXL and Focus exports', () => $('#file').click(), 'open file drop');
  if (tests) { act('Ticket', 'for a student', () => sitMakeSheet(null, 'student'), 'retake make up test quiz check print ticket'); act('Make tickets', here ? where : 'for a class', () => sitMakeSheet(here, 'class'), 'class set test quiz check print tickets'); }
  { const fw = fastWaiting().length; if (fw) act('FAST results without a student', plural(fw, 'result'), () => openFastWaiting(), 'fast pm unmatched match assign student report'); }   // 10 Dec 2026
  act(state.settings.hideNames ? 'Show names' : 'Hide names', 'the eye button', () => $('#btnHide').click(), 'initials project'); act('Hide the screen now', 'privacy screen', () => setTimeout(() => veil('now'), 0), 'blur lock privacy away'); act(state.settings.details ? 'Details view off' : 'Details view on', 'every count and legend', () => { state.settings.details = !state.settings.details; save(); render(); }, 'dense');
  if (!qn) { const rank = { page: 0, action: 1, class: 2 }; return out.filter(it => it.kind in rank).sort((a, b) => rank[a.kind] - rank[b.kind]); }   // nothing typed: where you can go and what you can do, not the whole unit list
  const starts = it => fnorm(it.label).startsWith(qn) ? 0 : 1;
  return out.filter(hit).map((it, i) => [it, i]).sort((a, b) => starts(a[0]) - starts(b[0]) || a[1] - b[1]).map(x => x[0]);   // a label that begins with what was typed comes first; otherwise the order above
}
function finderShow() {
  const f = $('#finder'); if (!f || !state.order.length || state.board) return;
  const q = $('#search').value; const items = finderItems(q).slice(0, qn(q) ? 9 : 12); f._items = items; finderSel = 0;
  if (!items.length) { f.innerHTML = `<div class="fnone">Nothing called "${esc(q.trim())}". Try a name, a unit number, a tab or an action.</div>`; f.classList.remove('hidden'); return; }
  const KIND = { student: 'Student', class: 'Class', unit: 'Unit', page: 'Go to', action: 'Do', watch: 'Watch', ticket: 'Ticket' };
  f.innerHTML = items.map((it, i) => `<button role="option" data-fi="${i}" aria-selected="${i === finderSel}"><span class="fk">${KIND[it.kind]}</span><span class="fl">${esc(it.label)}</span>${it.sub ? `<span class="fs">${esc(it.sub)}</span>` : ''}</button>`).join('');
  f.classList.remove('hidden'); f.querySelectorAll('[data-fi]').forEach(b => { b.onmousedown = e => e.preventDefault(); b.onclick = () => finderGo(+b.dataset.fi); });
  function qn(x) { return fnorm(x).length > 0; }
}
function finderHide() { const f = $('#finder'); if (f) { f.classList.add('hidden'); f.innerHTML = ''; f._items = null; } }
function finderGo(i) { const f = $('#finder'); const it = f && f._items && f._items[i]; if (!it) return; finderHide(); search = ''; $('#search').value = ''; $('#search').blur(); it.go(); }
function finderMove(d) { const f = $('#finder'); if (!f || f.classList.contains('hidden') || !f._items || !f._items.length) return; finderSel = (finderSel + d + f._items.length) % f._items.length; f.querySelectorAll('[data-fi]').forEach((b, i) => { b.setAttribute('aria-selected', String(i === finderSel)); if (i === finderSel) b.scrollIntoView({ block: 'nearest' }); }); }
$('#search').onkeydown = e => { const f = $('#finder'); const open = f && !f.classList.contains('hidden');
  if (e.key === 'ArrowDown') { e.preventDefault(); if (!open) finderShow(); else finderMove(1); } else if (e.key === 'ArrowUp') { e.preventDefault(); finderMove(-1); }
  else if (e.key === 'Enter') { if (open && f._items && f._items.length) { e.preventDefault(); finderGo(finderSel); } }
  else if (e.key === 'Escape') { if (open) { e.preventDefault(); e.stopPropagation(); finderHide(); } else if ($('#search').value) { search = ''; $('#search').value = ''; $('#search').oninput({ target: $('#search') }); finderHide(); } } };
$('#search').onfocus = () => { if ($('#search').value || !coarse()) finderShow(); };
$('#search').onblur = () => setTimeout(() => { if (document.activeElement !== $('#search')) finderHide(); }, 120);
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k' && state.order.length && !state.board && !document.body.classList.contains('lbMode') && !document.body.classList.contains('showMode')) { e.preventDefault(); const sb = $('#search'); sb.focus(); sb.select(); finderShow(); } });
let dragDepth = 0;
document.addEventListener('dragenter', e => { e.preventDefault(); if (document.body.classList.contains('lbMode')) return; dragDepth++; document.body.classList.add('dragging'); });
document.addEventListener('dragleave', e => { e.preventDefault(); if (--dragDepth <= 0) { dragDepth = 0; document.body.classList.remove('dragging'); } });
document.addEventListener('dragover', e => e.preventDefault());
document.addEventListener('drop', e => { e.preventDefault(); dragDepth = 0; document.body.classList.remove('dragging'); if (document.body.classList.contains('lbMode') || document.body.classList.contains('showMode')) return; if (document.body.classList.contains('veiled') && pinOn()) { const vm = $('#veilMsg'); if (vm) vm.textContent = 'Enter the PIN first, then drop the file again.'; return; }   /* 15 Nov 2026 audit (DAT-04): nothing is imported behind the PIN screen */
  const fs = [...e.dataTransfer.files].filter(f => /\.(xlsx|csv|xls|txt|tsv|html?|json|pdf)$/i.test(f.name)); if (fs.length) importFiles(fs); else toast('Drop an IXL Score Grid, a Focus gradebook export (.xlsx, .csv, .xls), a Seating Chart backup (.json), or a FAST score report or IXL Quickview (.pdf).', true); });
// Every dialog goes through #modal, so one observer gives them all the same manners: focus moves into the panel on
// open (to the panel itself — never an input, which would raise the tablet's keyboard), Tab stays inside, the dialog is
// named by its own heading, and focus goes back to whatever opened it on close.
const FOCUSABLE = 'button:not([disabled]),[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';
// really reachable: rendered, and not tucked inside a closed <details> (its own <summary> is)
const tabbable = el => { if (el.type === 'file' || el.classList.contains('hidden')) return false; const d = el.closest('details:not([open])'); if (d && !(el.tagName === 'SUMMARY' && el.parentElement === d)) return false; return el.checkVisibility ? el.checkVisibility() : el.offsetParent !== null; };
// The dialog is named by its header's h2 (or "Dialog" when it has none). Done again whenever its contents change: many dialogs
// redraw their innerHTML while open, and the new h2 had no id, so aria-labelledby named nothing (outside review, 29 Nov 2026).
function nameModal() { const m = $('#modal'); const h = m.querySelector('.panel header h2'); if (h) { if (!h.id) h.id = 'mTitle'; m.setAttribute('aria-labelledby', h.id); m.removeAttribute('aria-label'); } else { m.removeAttribute('aria-labelledby'); m.setAttribute('aria-label', 'Dialog'); } }
let modalOpener = null, modalOpenerId = null, lastOutside = null;
document.addEventListener('focusin', e => { if (!e.target.closest('#modal')) lastOutside = e.target; });   // the observer runs after the opener may have focused an input, so remember the last focus outside the dialog
new MutationObserver(() => {
  const m = $('#modal'); const open = !m.classList.contains('hidden');
  if (open && !m._open) { m._open = true; modalOpener = lastOutside; modalOpenerId = modalOpener && modalOpener.id; setTimeout(() => { if (m.classList.contains('hidden')) return; const panel = m.querySelector('.panel'); if (!panel) return; nameModal(); panel.tabIndex = -1; (panel.querySelector('[data-autofocus]') || panel).focus({ preventScroll: true }); }, 0); }   // a dialog may name the button to start on (Tests' Delete: Cancel)
  else if (!open && m._open) { m._open = false; const el = modalOpener, id = modalOpenerId; modalOpener = null; setTimeout(() => { const target = el && el.isConnected ? el : (id ? $('#' + id) : null); if (target && !target.closest('#modal')) { try { target.focus({ preventScroll: true }); } catch (e) {} } }, 0); }   // the close usually re-renders, so fall back to the opener's id
}).observe($('#modal'), { attributes: true, attributeFilter: ['class'] });
new MutationObserver(nameModal).observe($('#modal'), { childList: true, subtree: true });   // only the tree: the id and aria attributes nameModal sets are attribute changes, so no loop
document.addEventListener('keydown', e => {
  const m = $('#modal'); const open = !m.classList.contains('hidden');
  if (e.key === 'Tab' && open) { const items = [...m.querySelectorAll(FOCUSABLE)].filter(tabbable); if (!items.length) return; const i = items.indexOf(document.activeElement); if (e.shiftKey && (i <= 0)) { e.preventDefault(); items[items.length - 1].focus(); } else if (!e.shiftKey && (i === -1 || i === items.length - 1)) { e.preventDefault(); items[0].focus(); } return; }
  if (e.key !== 'Escape') return;
  if (open) { (m._cancel || (() => m.classList.add('hidden')))(); return; }
  if (view.mode === 'seating' && (seatSel || seatPending)) { seatSel = null; seatPending = null; seatHover = null; render(); return; }
  if (view.mode === 'unit') { view = { mode: 'units', unit: null }; render(); }
  else if (view.mode === 'settings') { if (settingsCancel) settingsCancel(); }
  else if (view.mode === 'tests' && (view.code || view.connect) && !(e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName))) { view.code = null; view.connect = false; render(); }
  else if (view.mode === 'student' && !(e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName))) profileLeave();
});
window.__tally = { vault: { get on() { return vaultOn; }, get ready() { return vaultReady; }, get key() { return !!vaultK; }, get following() { return vaultFollowing; }, get pending() { return vaultQ.busy || vaultQ.next != null; }, get dirty() { return vaultDirty; }, set: vaultSet, change: vaultChange, remove: vaultRemove, flush: vaultFlush, KEY: VAULT_KEY, NOTE: VAULT_NOTE, get mode() { return vaultOn ? 'all' : savesOn() ? 'saves' : null; }, get savesKey() { return !!savesK; }, get ring() { return savesRing.length; }, savesLoad, savesSet, savesOff }, accountPlaces(v) { ACCOUNT_PLACES = !!v; return ACCOUNT_PLACES; }, openUnits, labSeries, labDatasets, pieParts, pinOn, pinSet, pinClear, pinOK, ownSave, stateForSave, veil, unveil, veilTick, idle(ms) { lastUse = Date.now() - ms; }, printsOf, removePrint, csvToRows, sniffDelim, merge3, uniqueNames, fitCache, ixlFor, unitClosed, unitQuarterOf, unitColumnQuarters, unitsDueIn, liveQuarter, attentionGroups, fixCount, gbUnitFor, pendingCopies, owedWork, reportGaps, openQuarters, printDoc, adopt, niceName, askCategories, catGuesses, catCheck, cleanDismissed, nextTest, testDays, testUnitNums, cleanTestDates, openTestDates, testDatesOf, TEST_DATES, closedEarly, quarterDue, openSettings, gradeSummary, fastTargets, fastBucket, fastGainFloor, fastReportSection, logReport, fastBandWidths, fastScaleHtml, fastLevelFloor, printFontCss, get REPORT_CSS() { return REPORT_CSS; }, get FAST_REPORT_CSS() { return FAST_REPORT_CSS; }, poolRows, get state() { return state; }, save, workPrint, saveFull, autoTick, ask, openPrint, get storageFragile() { return storageFragile; }, ageUnsaved(ms) { unsavedFor(); dirtySince = Date.now() - ms; lastAutoSave = 0; }, retakeStatus, conferenceData, conferenceDraft, conferenceWork, conferenceChecks, conferenceTests, conferenceHtml, reportCard, testHistory, cleanTests, importFast, importFastItems, parseFastItemsPdf, pdfTextPages, mergeTests, openConference, addNote, notesOf, parseFastReport, boardFile, retakeWhy, skillKey, ixlKeyAt, matchSection, points, startedShare, nextAssessment, defaultWorkingIn, sectionWarn, attentionItems, attentionGroups, quarters, closeQuarter, reopenQuarter, qSec, openSec, aQuarter, mdToISO, currentQuarter, studentSummary, quickestPath, openProfile, openShow, gradeWith, findStudent, classStudents, snapBasis, computeGrade, gradeAll, fitCategories, applyCategories, neededOn, withNext, gradeSnapshot, gradingFor, catOf, labCorrMarkup, corrPick, ixlVsTests, ixlTestPairs, asgUnitNums, isUnitAssessment, gradeDiff, gradeOff, gradeDiffKey, gbQuestions, applyCodes, parseGradebook, regradeCourse, classAverage, pearson, openGuide, openReceipt, ageDays, ageText, overdue, totalFor, activeFor, reconcile, gbRows, get bootError() { return bootError; }, importFiles, buildRows, unitsOf, unitColumn, render, parseRosterText, ixlList, leaderboardData, snapshot, stats, labSeries, parseGradebook, fileToRows, population, eff, mergeBest, movement, assignedIdx, studentReportSection, printStudentReports, openStudentReports, openPrintMenu, staleExports, familyOf, setFamily, cleanFamily, reportsOf, markReportBack, openReturns, parseIxlQuickviewPdf, importQuickview, practiceOf, skillPractice, cleanPractice, practiceIdle, retakeOkWhy, cleanReportLog, weekOf, safeSection, fastYearNow, printFastReports, fastLineChart, fmtDate, todayISO, localDayOf, norm, testKeys, printWeekly, printFast, printClasses, printStillOwed, get reportWho() { return reportWho; }, get view() { return view; }, seatStudents, geometry, deskNumbers, importSeatingBackup, explainSeats, get seatWork() { return seatWork; } };
$('#toast').addEventListener('click', e => { if (e.target.closest('button')) return; $('#toast').classList.remove('show'); });
// An older save can have a course with no "Working in" (it ran on a guess). Give it one before the first paint, and leave
// a note on the Overview's card — a toast alone is gone in seconds and never shows when Tally reopens on the Board.
// a locked Tally: what an older Tally.html (or anything else) saved in tally.v1 meanwhile is set aside, locked, and the note goes back (R7; F2)
if (vaultOn && vaultReady) { let left = null; try { left = localStorage.getItem(LS_KEY); } catch (e) {} if (left !== VAULT_NOTE) { if (left) vaultQuarantine(left, 600); try { localStorage.setItem(LS_KEY, VAULT_NOTE); } catch (e) {} } }   // F2: set aside, never taken in
try { const wi = bootError ? [] : defaultWorkingIn(); if (wi.length) { noteWorkingIn(wi); save(); setTimeout(() => toast(wi.map(x => `${x.prep === 'acc' ? 'Accelerated' : 'On-level'}: ${esc(wiText(x))}`).join('<br>'), false, 9000), 400); } } catch (e) { console.error('Tally: could not set Working in', e); }
render();
try { examLoadLocked().then(() => { if (view.mode === 'tests') render(); }); } catch (e) { console.error(e); }   // Tests: the locked texts from IndexedDB (exams.js)
if (foldedTwins.length && !bootError) { save(); setTimeout(() => toast(`${esc(foldedTwins.join(', '))} ${foldedTwins.length === 1 ? 'was' : 'were'} in Tally twice: an IXL export had made a second copy. ${foldedTwins.length === 1 ? 'It is' : 'They are'} one class again, with the newer IXL data.`, false, 9000), 500); }
// Saved data that can't be read is downloaded as a file before Tally may write anything (audit, 22 Oct 2026: on a big
// Tally the in-browser copy failed for space, the message still said it was kept, and the first save wrote over it).
/* Part of the saved data was unreadable (one class's gradebook, or a class): the rest loaded, and that part used to
   vanish without a word, for good at the next save (review, 14 Nov 2026). Now the data as it was is downloaded
   first and the message says what is gone and what to do. */
if (!bootError && bootLost.length) { let fileName = '';
  if (bootRaw && bootRaw.length > 2) { try { fileName = 'tally-before-repair-' + stamp(new Date().toISOString()) + '.json'; if (vaultOn) vaultKeepRaw(fileName); else savesKeepRaw(fileName);   /* Full saves only: locked when the key is at hand */ } catch (e) { fileName = ''; } }
  const gbs = bootLost.filter(x => x.what === 'gradebook').map(x => x.label), cls = bootLost.filter(x => x.what === 'class').map(x => x.label);
  setTimeout(() => toast(`${gbs.length ? `Tally couldn't read the saved gradebook for ${esc(gbs.join(', '))}, so ${gbs.length === 1 ? 'that class has' : 'those classes have'} none now: import the Focus export again. ` : ''}${cls.length ? `${cls.length === 1 ? 'A saved class' : plural(cls.length, 'saved class')} (${esc(cls.join(', '))}) couldn't be read and ${cls.length === 1 ? 'was' : 'were'} left out. ` : ''}${fileName ? `The data as it was has been downloaded as ${esc(fileName)}; keep it.` : ''}`, true, 20000), 300); }
if (bootError) { let fileName = '';
  if (bootRaw && bootRaw.length > 2) { try { fileName = 'tally-unreadable-' + stamp(new Date().toISOString()) + '.json'; if (vaultOn) vaultKeepRaw(fileName); else savesKeepRaw(fileName);   /* Full saves only: locked when the key is at hand */ } catch (e) { fileName = ''; } }
  setTimeout(() => toast(`Tally couldn't read what this browser had saved, so it started empty.${fileName ? ` The unreadable data was downloaded as ${esc(fileName)}; keep it.` : ''} Open your newest Full save to carry on.`, true, 12000), 300); }
})();
