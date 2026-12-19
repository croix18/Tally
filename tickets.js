/* ---------- Tickets (12 Dec 2026; branch `tickets`): a printed ticket for each student and each check, quiz, test and retake ----------
   Croix, 11–12 Dec 2026: "We have tickets we give the students. I could have tally create a unique ticket/username for each student
   for each test. Id print them out before each test." · "if a kid has to take multiple retakes, they should have multiple tickets
   generated." · on the retake list, "Show everyone and flag. But let me manually override as needed." (the override ended on 19 Dec
   2026: "Yes, hard block on stop": a retake his retake rule does not clear is not made, sitRetakeBarred) · "I'll put in time
   accommadations. And tally can adjust perfectly for the ones who have no extra time, 1.5 time, and double time." · a test stopped
   before its end goes on with a continue ticket, "But only for students that get it". The contract with the site is the site
   repo's SIT_DESIGN.md ("Tally's addresses", "The store", "Ending, grading, the record"); the pure half (codes, tids, the
   catalog, parts, the wire shape, the board, a v2 record) is examcore.js. This file: what Tally keeps, the requests, the screens.

   state.sit = {v: 1,
     tickets: {tid: {code, tid, student: {sec, n, id?}, course, unit, scope, scopeName, kind, part, parts, cut, mult, tag, per, batch,
                     made (ISO), state: 'made' | 'sent' | 'void' | 'used', after (tid | null), cont (test id | null), printed (ISO | null),
                     out (ISO: it went out in a request or a file that got no answer), bad (the site's refusal, in words), unvoided (a
                     void the site has not heard yet), log: [[ISO, words]]}},
     time: {'id:<Focus ID>' | '<sec>\u0001<name>': 150 | 200}   (Standard is no entry; never sent, printed or shown to a student)
     acts: [{at, act, id, tid, minutes}]   (every row action Tally asked of the site, with its time)
     kept: {test id: {id, tid, left, allow, mult, at}}   (kept tests the board has shown; gone once the test is final)
     catalog: {at, data} | null (the last catalog the site gave), since: ms (records fetched up to),
     cutoff: the percent Retakes by score was last used with (60 until then)}
   Never in a Board save (boardFile builds its own state), a print but the tickets themselves, Show student or any request: what
   a request carries is examcore's wireTicket (13 keys) or a tid list, a test id and an act. tests/sit-privacy.js proves it. */
const SIT_MULT = { 100: 'Standard', 150: 'Time and a half', 200: 'Double' };
const SIT_ACTW = { hold: 'Held', resume: 'Resumed', keep: 'Kept', unkeep: 'Not kept', time: 'Added time', move: 'Let it move', end: 'Ended', final: 'Made final' };
const sitIso = () => new Date().toISOString();
const sitTidOk = t => typeof t === 'string' && /^[0-9a-f]{16}$/.test(t);
function cleanSitTicket(t) {
  if (!t || typeof t !== 'object' || !sitTidOk(t.tid) || typeof t.code !== 'string' || !/^[a-z]+-[a-z]+-\d\d$/.test(t.code)) return null;
  const w = t.student && typeof t.student === 'object' && typeof t.student.sec === 'string' && typeof t.student.n === 'string' ? { sec: t.student.sec, n: t.student.n.slice(0, 120), ...(typeof t.student.id === 'string' && /^\d{4,20}$/.test(t.student.id) ? { id: t.student.id } : {}) } : null;
  if (!w || !EX().COURSES[t.course] || !Number.isInteger(t.unit)) return null;
  const parts = [2, 3, 4].includes(t.parts) ? t.parts : 0;
  return { code: t.code, tid: t.tid, student: w, course: t.course, unit: t.unit, scope: typeof t.scope === 'string' && /^[a-z0-9][a-z0-9.+\-]{0,39}$/i.test(t.scope) ? t.scope : '', scopeName: xtStr(t.scopeName, 160) || '',
    kind: EX().KINDS.includes(t.kind) ? t.kind : 'test', part: parts && Number.isInteger(t.part) ? t.part : 0, parts, cut: parts && Array.isArray(t.cut) ? t.cut.filter(Number.isInteger).slice(0, 3) : [],
    mult: [100, 150, 200].includes(t.mult) ? t.mult : 100, tag: xtStr(t.tag, 12) || '', per: xtStr(t.per, 3) || '', batch: xtStr(t.batch, 24) || '', made: xtStr(t.made, 30) || sitIso(),
    state: ['made', 'sent', 'void', 'used'].includes(t.state) ? t.state : 'made', after: sitTidOk(t.after) ? t.after : null, cont: typeof t.cont === 'string' && /^[0-9a-f]{16}$/.test(t.cont) ? t.cont : null,
    printed: xtStr(t.printed, 30), out: xtStr(t.out, 30), bad: xtStr(t.bad, 200), unvoided: !!t.unvoided,
    log: (Array.isArray(t.log) ? t.log : []).filter(e => Array.isArray(e) && typeof e[0] === 'string' && typeof e[1] === 'string').slice(-40).map(e => [e[0].slice(0, 30), e[1].slice(0, 300), ...(e[2] === 'override' || e[2] === 'second' ? [e[2]] : [])]) };
}
function cleanSit(x) {
  x = x && typeof x === 'object' ? x : {};
  const tickets = {}; if (x.tickets && typeof x.tickets === 'object') for (const k of Object.keys(x.tickets)) { const t = cleanSitTicket(x.tickets[k]); if (t && t.tid === k) tickets[k] = t; }
  const time = {}; if (x.time && typeof x.time === 'object') for (const k of Object.keys(x.time)) if (SAFE_KEY(k) && [150, 200].includes(x.time[k])) time[k] = x.time[k];
  const acts = (Array.isArray(x.acts) ? x.acts : []).filter(a => a && typeof a.at === 'string' && SIT_ACTW[a.act]).slice(-2000).map(a => ({ at: a.at.slice(0, 30), act: a.act, id: xtStr(a.id, 16), tid: sitTidOk(a.tid) ? a.tid : null, minutes: xtNum(a.minutes) }));
  const kept = {}; if (x.kept && typeof x.kept === 'object') for (const k of Object.keys(x.kept)) { const e = x.kept[k]; if (/^[0-9a-f]{16}$/.test(k) && e && typeof e === 'object') kept[k] = { id: k, tid: sitTidOk(e.tid) ? e.tid : null, left: xtNum(e.left), allow: xtNum(e.allow), mult: [100, 150, 200].includes(e.mult) ? e.mult : null, at: xtStr(e.at, 30) }; }
  const catalog = x.catalog && typeof x.catalog === 'object' && typeof x.catalog.at === 'string' ? { at: x.catalog.at.slice(0, 30), data: EX().readCatalog(x.catalog.data && { on: x.catalog.data.on, now: x.catalog.data.now, courses: Object.keys(x.catalog.data.courses || {}).map(c => ({ course: c, units: x.catalog.data.courses[c] })) }) } : null;
  return { v: 1, tickets, time, acts, kept, catalog, since: xtNum(x.since) || 0, cutoff: Number.isInteger(x.cutoff) && x.cutoff >= 1 && x.cutoff <= 100 ? x.cutoff : null };
}
const sitS = () => (state.sit = state.sit && state.sit.v === 1 && state.sit.tickets ? state.sit : cleanSit(state.sit));
const sitTicket = tid => sitS().tickets[tid] || null;
const sitAll = () => Object.values(sitS().tickets);
const sitLive = t => t.state === 'made' || t.state === 'sent';

/* ---------------------------------------------------------------- students: who, the time setting, the tag, the printed name */
function sitWho(sec, n) { const x = examRoster().find(r => r.sec === sec && r.n === n); return { sec, n, ...(x && x.id ? { id: x.id } : {}) }; }
// a ticket's student as the rosters have them now: the same Focus ID anywhere, else the same class and name; null when gone
let sitRosterMemo = { c: null, n: -1, r: null };   // one roster for a whole paint (a list of hundreds of tickets asks it once a ticket); any save or new paint reads it again
const sitRoster = () => { if (!sitRosterMemo.r || sitRosterMemo.c !== rowCache || sitRosterMemo.n !== saveCount) sitRosterMemo = { c: rowCache, n: saveCount, r: examRoster() }; return sitRosterMemo.r; };
function sitStudent(t, roster) { const R = roster || sitRoster(), w = t.student; if (w.id) { const h = R.filter(r => r.id === w.id); if (h.length === 1) return { sec: h[0].sec, n: h[0].n, id: w.id }; }
  const x = R.find(r => r.sec === w.sec && r.n === w.n); return x && !(w.id && x.id && x.id !== w.id) ? { sec: x.sec, n: x.n, ...(x.id ? { id: x.id } : {}) } : null; }
const sitTimeKey = w => w.id ? 'id:' + w.id : w.sec + '\u0001' + w.n;
function sitMultOf(sec, n) { const w = sitWho(sec, n), T = sitS().time; return T[sitTimeKey(w)] || T[sec + '\u0001' + n] || 100; }
function sitSetMult(sec, n, m) { const w = sitWho(sec, n), T = sitS().time; delete T[sec + '\u0001' + n]; delete T[sitTimeKey(w)]; if (m === 150 || m === 200) T[sitTimeKey(w)] = m; save(); }
// the period: the class's own, else the one number in its name (as Class lists reads it)
const sitPer = sec => { const p = classListPeriod(sec); return p == null ? '' : String(p); };
// the tag (the fresh-eyes review, H1, 12 Dec 2026): the period and a random number 10-99 (ExamCore.drawTags), different for every
// ticket of the period in one Make; a later part shares its Part 1's tag (the site checks it) and a continue ticket keeps the kept
// ticket's. Never a roster place, never a name or part of one. The numbers the period's live tickets hold are used last.
const sitTagNum = (t, per) => { const m = new RegExp('^' + (per ? per.replace(/[^A-Za-z0-9]/g, '') + '-' : '') + '(\\d{2,3})$').exec(t.tag || ''); return m ? +m[1] : null; };
/* the name a ticket prints (Croix, 12 Dec 2026, 3:37 pm: "I need the students full name on the ticket. I have several with the same name and
   similar last names."): the first name (or what they go by) and the whole last name, as Class lists' "First and last" has it (no middle
   name); where two students of the class would still print the same, the middle initial when Tally has one ("Bobby J. Rodriguez").
   Never cut: the sheet makes it smaller to fit one line, down to 16 px, and wraps it below that (SIT_FIT). */
// → {lead: the first name (and the middle initial when it is needed), last: the whole last name}
function sitNameParts(sec, n) {
  if (typeof sec === 'string') sec = state.sections[sec];
  const tidy = x => String(x || '').replace(/\s+/g, ' ').trim();
  if (!sec) { const m = niceName(n).split(' '); return { lead: m[0] || '', last: m.slice(1).join(' ') }; }
  const full = d => { const p = clParts(sec, d); return tidy(`${p.first} ${p.last}`); }, low = x => x.toLocaleLowerCase();
  const p = clParts(sec, n), me = full(n);
  const twin = classStudents(sec).some(d => d !== n && low(full(d)) === low(me));
  const mid = twin ? splitDisplay(String(n).replace(CL_MARK, '')).middle.trim() : '';
  return { lead: tidy(p.first + (mid ? ` ${mid[0].toLocaleUpperCase()}.` : '')), last: tidy(p.last) };
}
function sitFullName(sec, n) { const x = sitNameParts(sec, n); return `${x.lead} ${x.last}`.trim(); }
const sitCourseOf = sec => sec.prep === 'acc' ? 'a7' : 'm7';

/* ---------------------------------------------------------------- making */
const sitRand = k => crypto.getRandomValues(new Uint8Array(k));
const sitBatch = () => Array.from(sitRand(6), b => b.toString(16).padStart(2, '0')).join('');
// a fresh code, unique among every ticket Tally holds (live or not: a code is never handed out twice)
async function sitNewCode() { const have = new Set(sitAll().map(t => t.code)); for (let i = 0; i < 200; i++) { const c = EX().sitCode(sitRand); if (!have.has(c)) return { code: c, tid: await EX().sitTid(c) }; } throw new Error('no code'); }
/* THE HARD BLOCK (Croix, 19 Dec 2026, of the stop built the day before, which he could still pass with "Give it anyway": "Yes, hard
   block on stop."). A retake ticket is never made for a student his retake rule does not clear (retakeStatus, students.js: nothing
   not handed in, every IXL unit Focus grades at goal). There is no override. It is refused here, in the one function that makes a
   ticket, so no screen, and nothing added later, can make one. Not judged: a ticket made as a Test, Quiz or Check (a make-up is not
   a retake), and a continue ticket (a sitting that was already allowed goes on). */
const sitRetakeBarred = q => q.kind === 'retake' && !q.cont && !!state.sections[q.who.sec] && !sitRule(state.sections[q.who.sec], q.who.n).ok;
/* The retake rule as the tickets read it: retakeStatus, and one reading of their own. With no override, "IXL not linked" would be
   a wall for two kinds of student whose IXL Tally cannot see, so each has a way on (19 Dec 2026):
   - marked "No IXL account" (the match fixer's answer; Tally stops flagging them and copies a blank row): they owe no IXL, so only
     missing work can stand in their way. → {…the rule's answer, ok: nothing missing, noAccount: true}
   - not matched to an IXL account: still not cleared (Tally cannot tell), and the stop offers the fixer (unlinked: true).
   The screens that only inform (Students, a student's page, the reports) keep the rule's own words for both. */
function sitRule(sec, n) {
  const r = retakeStatus(sec, n); if (!r.noIxl) return r;
  const f = findStudent(sec, n);
  return f.noAccount ? { ...r, ok: !r.missing.length, noIxl: false, noAccount: true } : { ...r, unlinked: true };   // noIxl off: what is owed, and the words for it, name no IXL
}
/* one ticket a request; a request with parts is one ticket a part, each after the one before. req: {who: {sec, n}, course, unit,
   scope, scopeName, kind, parts, cut, cont, mult, override (words: a continue ticket with no extra time left), second (words: a
   second retake of the same test)} → the tickets made (a retake the retake rule does not clear makes none) */
async function sitMake(reqs, batch) {
  reqs = reqs.filter(q => !sitRetakeBarred(q));
  const X = sitS(), made = [], now = sitIso(); batch = batch || sitBatch();
  // one random number a request (its parts share it), drawn for each period, those its live tickets hold now last
  const per = q => q.per != null ? q.per : state.sections[q.who.sec] ? sitPer(state.sections[q.who.sec]) : '';
  const tagOf = new Map(), byPer = new Map(); reqs.forEach(q => { if (q.tag) return; const p = per(q); if (!byPer.has(p)) byPer.set(p, []); byPer.get(p).push(q); });
  for (const [p, qs] of byPer) { const held = sitAll().filter(t => (sitLive(t) || Object.values(X.kept).some(k => k.tid === t.tid)) && t.per === p).map(t => sitTagNum(t, p)).filter(v => v != null);
    const nums = EX().drawTags(qs.length, held, sitRand); qs.forEach((q, i) => tagOf.set(q, (p ? p + '-' : '') + nums[i])); }
  for (const q of reqs) {
    const sec = state.sections[q.who.sec]; if (!sec) continue; const who = sitWho(q.who.sec, q.who.n);
    const n = q.parts ? q.parts : 1; let prev = null;
    for (let k = 1; k <= n; k++) {
      const { code, tid } = await sitNewCode();
      const t = { code, tid, student: who, course: q.course, unit: q.unit, scope: q.scope || '', scopeName: q.scopeName || '', kind: q.kind, part: q.parts ? k : 0, parts: q.parts || 0, cut: q.parts ? q.cut.slice() : [],
        mult: q.mult || sitMultOf(who.sec, who.n), tag: q.tag || tagOf.get(q), per: per(q), batch, made: now, state: 'made', after: prev, cont: q.cont || null, printed: null, out: null, bad: null, unvoided: false,
        log: [[now, 'Made' + (q.cont ? ' (continues a kept test)' : '')]].concat(q.override ? [[now, 'Override: ' + q.override, 'override']] : [], q.second ? [[now, 'Second retake: ' + q.second, 'second']] : []) };
      X.tickets[tid] = t; made.push(t); prev = tid;
    }
  }
  save(); return made;
}
// a new code for the same student and assessment; the tickets that wait on it follow (a Part 2 names its Part 1)
async function sitRekey(t, why, after) {
  const X = sitS(), now = sitIso(), { code, tid } = await sitNewCode(); const old = { ...t };
  const n = { ...t, code, tid, ...(after ? { after } : {}), state: 'made', printed: null, out: null, bad: null, unvoided: false, made: now, log: t.log.concat([[now, why + ' (was ' + t.code + ')']]) };
  X.tickets[tid] = n; const changed = [{ from: old, to: n }];
  if (old.state === 'sent' || old.out) { t.state = 'void'; t.unvoided = true; } else t.state = 'void';
  t.log.push([now, why + ': now ' + code]);
  for (const d of sitAll().filter(x => x.after === old.tid && sitLive(x))) { if (d.state === 'made' && !d.out) { d.after = tid; d.log.push([now, 'Its first part changed: now waits on ' + code]); } else changed.push(...await sitRekey(d, 'Its first part changed', tid)); }
  return changed;
}

/* ---------------------------------------------------------------- the network: a pass, then the calls (no name in any) */
let sitPass = null;   // {pass, ends}: in memory only, never stored or saved
let sitPassErr = null;   // why the last pass was refused: 'unproven' | 'many' | 'net' | 'bad'
async function sitRaw(method, path, body, auth) {
  const ctl = typeof AbortController === 'function' ? new AbortController() : null; const tm = ctl ? setTimeout(() => ctl.abort(), 15000) : null;
  try { const r = await fetch(examS().site + path, { method, mode: 'cors', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal: ctl ? ctl.signal : undefined,
      headers: { ...(auth ? { Authorization: 'Bearer ' + auth } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
    let j = null; try { j = await r.json(); } catch (e) {} return { status: r.status, ok: r.ok, j }; }
  catch (e) { return { status: 0, ok: false, j: null, net: true }; }
  finally { if (tm) clearTimeout(tm); }
}
/* The pass (POST /api/tally/pass): the site seals {pass, ends} to this Tally's key and signs it as it signs a record; Tally opens it
   with its own key and takes it only when the signature is from a site key this browser has checked. Kept 18 hours, in memory. */
async function sitGetPass(force) {
  if (!force && sitPass && sitPass.ends - Date.now() > 30000) return sitPass.pass;   // kept for its 18 hours: the site gives 10 an hour an address
  sitPass = null; if (!examCan()) { sitPassErr = 'crypto'; return null; } if (!examPairs().length) { sitPassErr = 'nokey'; return null; }
  const r = await sitRaw('POST', '/api/tally/pass', {});
  if (r.net || !r.status) { sitPassErr = 'net'; return null; }
  if (r.status === 404 && r.j && r.j.error === 'off') { sitPassErr = 'off'; return null; }
  if (r.status === 409) { sitPassErr = 'unproven'; return null; } if (r.status === 429) { sitPassErr = 'many'; return null; }
  if (!r.ok || !r.j || typeof r.j.pass !== 'string') { sitPassErr = 'net'; return null; }
  try { const { rec, checked } = await examOpen(r.j.pass); if (!checked || !rec || typeof rec.pass !== 'string' || !/^[A-Za-z0-9_\-.]{16,200}$/.test(rec.pass) || rec.trial) { sitPassErr = 'bad'; return null; }
    const ends = typeof rec.ends === 'number' && isFinite(rec.ends) ? Math.min(rec.ends, Date.now() + 18 * 3600000) : Date.now() + 18 * 3600000; sitPass = { pass: rec.pass, ends }; sitPassErr = null; return rec.pass; }
  catch (e) { sitPassErr = 'bad'; return null; }
}
const SIT_PASSW = { off: 'Tickets are off on the site: turn them on in the cockpit (Tests › Run a test).', unproven: 'The site has not confirmed the pairing yet: type the four words into the cockpit (Connection).', many: 'The site has given out its passes for this hour. Try again later.', net: 'Tally couldn\'t reach the site.', bad: 'The site\'s answer was not signed with the key this Tally checked: check Connection.', crypto: 'This browser can\'t open what the site sends. Use Tally on your laptop in Chrome or Edge.', nokey: 'Connect Tally to the site first (Connection).' };
// a call with the pass; a pass the site no longer takes (401) is got again once
async function sitCall(method, path, body) {
  let p = await sitGetPass(); if (!p) return { ok: false, status: 0, pass: true, why: sitPassErr };
  let r = await sitRaw(method, path, body, p);
  if (r.status === 401) { p = await sitGetPass(true); if (!p) return { ok: false, status: 0, pass: true, why: sitPassErr }; r = await sitRaw(method, path, body, p); }
  if (r.status === 404 && r.j && r.j.error === 'off') return { ok: false, status: 404, pass: true, why: 'off' };   // the engine is off: said as such, never as a network failure
  return r;
}
const sitConnected = () => examPairs().length > 0 && examChecked().length > 0;
/* the catalog: what the site publishes. The last one seen is kept (it holds nothing about a student), so tickets can be made
   with no connection; the screen says which day's it is. */
let sitCatAsk = null;
async function sitCatalog(force) {
  const X = sitS(); if (!force && sitCatAsk && Date.now() - sitCatAsk < 60000) return X.catalog; sitCatAsk = Date.now();
  if (!sitConnected()) return X.catalog;
  const r = await sitCall('GET', '/api/tally/catalog');
  if (r.ok && r.j) { const data = EX().readCatalog(r.j); if (Object.keys(data.courses).length) { X.catalog = { at: sitIso(), data }; save(); } }
  return X.catalog;
}
const sitUnits = course => { const c = sitS().catalog; return c && c.data.courses[course] || []; };
const sitUnit = (course, unit) => sitUnits(course).find(u => u.unit === unit) || null;

/* ---------------------------------------------------------------- send, void, the tickets file */
let sitSending = false;
async function sitSend(only) {
  if (sitSending) return { left: -1 }; const X = sitS(); const list = (only || sitAll()).filter(t => t.state === 'made');
  if (!list.length) { toast('Every ticket is already on the site.'); return { left: 0 }; }
  let said = '';   // what the screen was told when a ticket did not go (Make and print repeats it: nothing is printed until the site has the code)
  const cat = X.catalog && X.catalog.data; const probs = list.map(t => [t, EX().ticketProblem(t, cat)]).filter(x => x[1]);
  if (probs.length) { probs.forEach(([t, w]) => { t.bad = w; }); save(); render(); said = `${plural(probs.length, 'ticket')} can't go: ${esc(probs[0][1])}.`; toast(said, true, 8000); return { left: probs.length, said }; }
  sitSending = true; const out = { sent: 0, dup: [], bad: [], net: false, pass: null }; let after = null;
  try {
    const byB = new Map(); list.forEach(t => { if (!byB.has(t.batch)) byB.set(t.batch, []); byB.get(t.batch).push(t); });
    for (const [batch, ts] of byB) {
      // a part before the part that waits on it
      ts.sort((a, b) => (a.part || 0) - (b.part || 0));
      for (let i = 0; i < ts.length; i += 400) {
        const chunk = ts.slice(i, i + 400); const now = sitIso();
        const r = await sitCall('PUT', '/api/tally/tickets', { batch, tickets: chunk.map(EX().wireTicket) });
        if (r.pass) { out.pass = r.why; break; }
        const got = r.ok ? EX().readSent(r.j, chunk.length) : null;
        if (!got) { if (r.net || !r.status || r.status >= 500 || r.status === 0) chunk.forEach(t => { t.out = t.out || now; }); out.net = true; out.status = r.status; continue; }
        for (let k = 0; k < chunk.length; k++) { const t = chunk[k];
          if (got.bad.has(k)) { t.bad = EX().badWords(got.bad.get(k)); out.bad.push(t); continue; }
          if (got.dup.has(t.tid)) { if (t.out) { t.state = 'sent'; t.out = null; t.bad = null; t.log.push([now, 'Sent (the site already had it)']); out.sent++; } else out.dup.push(t); continue; }
          t.state = 'sent'; t.out = null; t.bad = null; t.log.push([now, 'Sent']); out.sent++; }
      }
      if (out.pass) break;
    }
    // dup: a code the site already holds (made twice by two copies of Tally): a new code for each; a printed strip changes
    const changed = []; for (const t of out.dup) changed.push(...await sitRekey(t, 'The site already had this code'));
    save(); render();
    if (out.pass) { said = esc(SIT_PASSW[out.pass] || 'Tally couldn\'t reach the site.') + ' The tickets wait here until they go.'; toast(said, true, 8000); }
    else if (out.net) { said = `${out.sent ? `${plural(out.sent, 'ticket')} sent. ` : ''}The site couldn't be reached for the rest${out.status ? ` (it answered ${out.status})` : ''}: they wait here. Send again, or save a tickets file for the cockpit.`; toast(said, true, 9000); }
    after = { changed, out };
  } finally { sitSending = false; }
  if (after) { const { changed, out } = after; const re = changed.filter(c => c.from.printed);
    if (changed.length) { await sitSend(changed.map(c => c.to)); toast(`${plural(changed.length, 'ticket')} got a new code (the site already had the old one).${re.length ? ` <b>Print again: ${re.map(c => esc(shown(c.to.student.n)) + ' (' + esc(c.to.tag) + ')').join(', ')}</b>.` : ''}`, !!re.length, 12000); }
    else if (out.bad.length) { said = `${plural(out.sent, 'ticket')} sent. <b>${plural(out.bad.length, 'ticket')} refused</b>: ${out.bad.slice(0, 3).map(t => esc(t.tag) + ', ' + esc(t.bad)).join('; ')}${out.bad.length > 3 ? '…' : ''}.`; toast(said, true, 12000); }
    else if (!out.net && !out.pass) toast(`${plural(out.sent, 'ticket')} on the site.`, false, 4000); }
  return { left: list.filter(t => t.state === 'made').length, said };
}
// no connection: the same body as a file for the cockpit (Tests › Run a test takes it); the tickets wait as made
function sitFile(only) {
  const list = (only || sitAll()).filter(t => t.state === 'made'); if (!list.length) { toast('No ticket is waiting to go.'); return; }
  const byB = new Map(); list.forEach(t => { if (!byB.has(t.batch)) byB.set(t.batch, []); byB.get(t.batch).push(t); }); const now = sitIso();
  for (const [batch, ts] of byB) { ts.sort((a, b) => (a.part || 0) - (b.part || 0)); downloadJson({ batch, tickets: ts.map(EX().wireTicket) }, 'tickets-' + stamp(now) + (byB.size > 1 ? '-' + batch.slice(0, 4) : '') + '.json'); ts.forEach(t => { t.out = t.out || now; t.log.push([now, 'In a tickets file']); }); }
  save(); render(); toast(`${plural(list.length, 'ticket')} in ${byB.size === 1 ? 'a tickets file' : byB.size + ' tickets files'}: open it in the cockpit (Tests › Run a test). No names are in it.`, false, 7000);
}
async function sitVoid(list, why) {
  const now = sitIso(); list = list.filter(t => t.state !== 'void' && t.state !== 'used'); if (!list.length) return { voided: 0 };
  list.forEach(t => { const site = t.state === 'sent' || !!t.out; t.state = 'void'; t.unvoided = site; t.log.push([now, why || 'Void']); });
  const r = await sitVoidSite(); save(); render(); return r;
}
// tell the site of every void it hasn't heard (again whenever Tally gets a pass)
async function sitVoidSite() {
  const todo = sitAll().filter(t => t.unvoided); if (!todo.length) return { ok: true };
  const r = await sitCall('POST', '/api/tally/void', { tids: todo.map(t => t.tid) });
  if (r.ok && r.j && r.j.ok === true) { todo.forEach(t => { t.unvoided = false; t.log.push([sitIso(), 'Void on the site']); }); save(); return { ok: true }; }
  return { ok: false, why: r.pass ? r.why : 'net' };
}
async function sitReprint(t) {
  if (t.state === 'used' || t.state === 'void') return null;
  const ch = await sitRekey(t, 'New code'); save(); await sitVoidSite(); const fresh = ch.map(c => c.to);
  if (sitConnected()) await sitSend(fresh); save(); render(); return ch;
}

/* ---------------------------------------------------------------- the print: ten to a Letter page */
/* The approved mockup (Croix, 12 Dec: "10 is fine. Can you utilize the most space with the largest text that still gives me space.
   … Just give me dotted cut lines." "I don't want the good for line."): 2 by 5, about 4 in by 2 in each; the name, the tag, the
   assessment, the code large, mrshaffer.org/test; dotted cut lines only between tickets, a quarter inch clear inside each; a long
   name or code is made smaller to stay on one line. No time setting and no expiry are printed. Sorted by class, then name. */
function sitSortForPrint(list) { const ord = k => { const i = state.order.indexOf(k); return i < 0 ? 999 : i; };
  return list.slice().sort((a, b) => ord(a.student.sec) - ord(b.student.sec) || norm(a.student.n).localeCompare(norm(b.student.n)) || a.course.localeCompare(b.course) || a.unit - b.unit || (a.part || 0) - (b.part || 0)); }
const SIT_SHEET_CSS = `@page{size:letter;margin:0}*{box-sizing:border-box}html,body{margin:0;background:#fff;color:#111;font-family:'DM Sans',Arial,Helvetica,sans-serif}
.sheet{width:8.5in;height:11in;padding:.2in;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(5,minmax(0,1fr));break-after:page;page-break-after:always;overflow:hidden}
.sheet:last-child{break-after:auto;page-break-after:auto}
.tk{display:flex;flex-direction:column;justify-content:space-between;padding:.24in .27in;min-width:0;min-height:0;overflow:hidden}
.tk.l{border-right:2px dotted #555}.tk.a{border-bottom:2px dotted #555}
.tk .top{display:flex;align-items:baseline;justify-content:space-between;gap:12px;min-width:0}
.tk .nm{font-size:28px;font-weight:700;line-height:1.2;white-space:nowrap;min-width:0;overflow:hidden}.tk .nm.wrap{white-space:normal;overflow:visible;overflow-wrap:anywhere}.tk .nm.wrap .nb{white-space:nowrap}.tk .nm.wrap.loose .nb{white-space:normal}
.tk .tag{font-size:15px;font-weight:700;letter-spacing:.08em;color:#444;white-space:nowrap;flex:none}
.tk .as{font-size:19px;font-weight:600;line-height:1.3;white-space:nowrap;overflow:hidden}
.tk .cd{font-size:44px;font-weight:700;line-height:1.15;letter-spacing:.01em;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden}
.tk .url{font-size:17px;line-height:1.3;color:#444;white-space:nowrap}
@media screen{body{background:#e8e6e0}.sheet{background:#fff;margin:12px auto;box-shadow:0 1px 6px rgba(0,0,0,.2)}}
@media print{.tprint{display:none!important}}`;
/* After the fonts load: the name at the largest size that fits on one line, down to 16 px; a name longer than that wraps (never cut,
   never shortened), between the first name and the last while the whole last name fits a line, else within it. The assessment and the code each at the largest size that fits one line. Then, should a ticket's lines still be
   taller than the ticket (a name of three lines), the code gives way a pixel at a time, so nothing is clipped. Then the page may print. */
const SIT_FIT = `<script>(function(){function shrink(e,floor){var s=parseFloat(getComputedStyle(e).fontSize),g=0;while(e.scrollWidth>e.clientWidth+0.5&&s>floor&&g++<120){s=Math.max(floor,s-0.5);e.style.fontSize=s+'px';}return e.scrollWidth<=e.clientWidth+0.5;}
function fit(){var i,ns=document.querySelectorAll('.tk .nm');for(i=0;i<ns.length;i++){if(!shrink(ns[i],16)){ns[i].classList.add('wrap');if(ns[i].scrollWidth>ns[i].clientWidth+0.5)ns[i].classList.add('loose');}}
var ls=document.querySelectorAll('.tk .as,.tk .cd');for(i=0;i<ls.length;i++)shrink(ls[i],8);
var ts=document.querySelectorAll('.tk');for(i=0;i<ts.length;i++){var t=ts[i],cd=t.querySelector('.cd'),g=0;while(t.scrollHeight>t.clientHeight+0.5&&g++<40){var s=parseFloat(getComputedStyle(cd).fontSize);if(s<=20)break;cd.style.fontSize=(s-1)+'px';}}
document.body.setAttribute('data-fit','1');}window.__paged=(document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve()).then(fit);})();<\/script>`;
function sitSheetHtml(list) {
  const host = (() => { try { return new URL(examS().site).host; } catch (e) { return 'mrshaffer.org'; } })();
  const cells = sitSortForPrint(list).map(t => { const w = sitStudent(t) || t.student; const sec = state.sections[w.sec];
    return { name: sitNameParts(sec || w.sec, w.n), tag: t.tag, line: EX().ticketLine(t, t.scopeName), code: t.code }; });
  const pages = []; for (let i = 0; i < cells.length; i += 10) pages.push(cells.slice(i, i + 10));
  const body = pages.map(pg => `<section class="sheet">${pg.map((c, i) => `<div class="tk${i % 2 === 0 ? ' l' : ''}${i < 8 ? ' a' : ''}"><div class="top"><div class="nm">${esc(c.name.lead)}${c.name.lead && c.name.last ? ' ' : ''}<span class="nb">${esc(c.name.last)}</span></div><div class="tag">${esc(c.tag)}</div></div><div class="as">${esc(c.line)}</div><div class="cd">${esc(c.code)}</div><div class="url">${esc(host)}/test</div></div>`).join('')}</section>`).join('');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Tickets</title><style>${printFontCss()}</style><style>${SIT_SHEET_CSS}</style></head><body>${body}${SIT_FIT}</body></html>`;
}
/* The print box opens by itself (Croix, 18 Dec 2026: "to print a retake is ridiculous"; until then the sheet opened in its own window and
   waited for its Print button, a press and a window more for every strip). On a computer the sheet's window closes once the print box
   has (printed or cancelled: the ticket's own Print prints it again); on a tablet it stays, where the print box may still be open
   when the page hears it has closed. Where the window can't be written (pop-ups blocked) openPrint downloads the sheet, as before. */
function sitPrint(list, what, w0) {
  list = list.filter(t => t.state !== 'void'); if (!list.length) { sitPrintShut(w0); toast('No ticket to print.', true); return null; }
  const now = sitIso(); const w = openPrint(sitSheetHtml(list), 'Tickets_' + String(what || 'tickets').replace(/[^\w-]+/g, '_') + '.html', true, w0);
  if (w && !coarse()) { try { w.addEventListener('afterprint', () => setTimeout(() => { try { w.close(); } catch (e) {} }, 250)); } catch (e) {} }
  list.forEach(t => { if (!t.printed) t.log.push([now, 'Printed']); else t.log.push([now, 'Printed again']); t.printed = now; }); save(); render(); return w;
}

/* Make and print makes and sends the tickets before it prints them, and a browser lets a page open a window only at a press: a window
   opened after the wait on the site would be blocked as a pop-up (and the sheet would download as a file instead). So the sheet's
   window opens at the press, says what it is waiting for, and gets the sheet when the tickets are on the site; it is shut again when
   there is nothing to print. null where no window may open (the sheet then opens, or downloads, the way every print does). */
function sitPrintWindow() { let w = null; try { w = window.open('', '_blank'); } catch (e) {} if (!w) return null;
  try { w.document.open(); w.document.write('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Tickets</title></head><body style="font:16px Arial,Helvetica,sans-serif;color:#16213A;margin:40px">Making the tickets…</body></html>'); w.document.close(); } catch (e) {} return w; }
function sitPrintShut(w) { if (w) { try { w.close(); } catch (e) {} } }
/* ---------------------------------------------------------------- records back, placed by their ticket */
/* GET /api/tally/records?since= → {records: [{code, finished, record}], next}: the locked records of ticket tests, oldest first.
   No tid travels beside a record (the site can't tie a test to a student): each is opened with Tally's key and checked like any
   other (examOpen, examPut, the session's check) and placed by the ticket inside it (sitPlace, from examRefile). */
let sitRecJob = null, sitRecAt = 0;
async function sitRecords(force) {
  if (sitRecJob) return force ? sitRecJob.then(() => sitRecords(true)) : sitRecJob;   // asked for now while a pass runs: another pass after it, for what came in meanwhile
  if (!force && Date.now() - sitRecAt < 60000) return; if (!sitConnected() || !examCan()) return;
  if (!force && !sitAwaited()) return;   // no request at all until a ticket on the site still waits for its record
  sitRecAt = Date.now();
  sitRecJob = (async () => { const X = sitS(), E = examS(); let since = Math.max(0, (X.since || 0) - 15 * 60000)   /* a record can be locked minutes after its finish (SIT_NOTES 18): ask from 15 minutes before the newest finish held; each code is kept once */, got = 0, pages = 0, nocode = 0;
    while (pages++ < 50) {
      const r = await sitCall('GET', '/api/tally/records?since=' + encodeURIComponent(since));
      if (!r.ok || !r.j || !Array.isArray(r.j.records)) break;
      for (const x of r.j.records) { const code = x && typeof x.code === 'string' ? SEALX().readCode(x.code) : null;
        if (!code || typeof x.record !== 'string') { nocode++; continue; } if (typeof x.finished === 'number' && x.finished > (X.since || 0)) X.since = x.finished;
        if (E.recs[code] && !E.recs[code].legacy) continue; if (xtDeletedCode(code)) continue;
        try { const { rec, checked } = await examOpen(x.record, code); if (rec.trial) continue; await examPut(code, x.record, rec, checked, 'site'); got++;
          const v = EX().readRecord(rec); [v.ticket].concat(v.sittings.map(x => x.tid)).forEach(tid => { const t = tid && X.tickets[tid]; if (t && t.state !== 'used') { t.state = 'used'; t.log.push([sitIso(), 'Turned in']); } });
          if (v.id && X.kept[v.id]) delete X.kept[v.id]; }
        catch (e) { E.fails[code] = { why: ['format', 'key', 'signature', 'code'].includes(e.why) ? e.why : 'net', at: sitIso() }; } }
      const nx = r.j.next; if (typeof nx === 'number' && isFinite(nx) && nx > since && r.j.records.length) since = nx; else break;
    }
    if (got) { examRefile(); } save(); if (got && view.mode === 'tests') render(); return { got, nocode }; })().finally(() => { sitRecJob = null; });
  return sitRecJob;
}
// a ticket on the site (sent or started) whose record Tally doesn't hold yet, made in the last 45 days: an unused ticket is good for
// 10 school days (the site counts school days since the review's M2, so over winter break that is three weeks and more)
function sitAwaited() { const have = new Set(); examAll().forEach(x => { if (x.e.sum && x.e.sum.ticket) have.add(x.e.sum.ticket); if (x.e.sum) (x.e.sum.tids || []).forEach(t => have.add(t)); });
  const old = Date.now() - 45 * 864e5; return sitAll().some(t => (t.state === 'sent' || t.state === 'used') && !have.has(t.tid) && Date.parse(t.made) > old) || Object.keys(sitS().kept).length > 0; }
// examRefile calls this first: a ticket's record goes on the ticket's student (how 'ticket'), unless he has said otherwise
function sitPlace() {
  const X = examS(), T = sitS().tickets, R = examRoster(); for (const code of Object.keys(X.recs)) { const e = X.recs[code], u = e.sum; if (!u || !u.ticket || e.who || e.nobody || e.gone) continue;
    const t = T[u.ticket] || (u.tids || []).map(x => T[x]).find(Boolean); if (!t) continue; const w = sitStudent(t, R);   // a continued test is named by its last sitting's ticket; the first sitting's is in sittings[0].tid (the site's SIT_NOTES): either places it if (!w || (e.no || []).some(q => q.sec === w.sec && q.n === w.n)) continue;
    e.who = { ...w, how: 'ticket', at: sitIso() }; e.was = null; }
}

/* ---------------------------------------------------------------- the live view: the site's board, with names */
let sitBoardNow = null, sitBoardAt = 0, sitBoardErr = null, sitBoardTimer = null, sitBoardBusy = false;
let sitAns = null;   // Watch's answers: {id, at, data} of the one student pulled up, in memory only (sitAnsAsk, below)
const sitAnsM = { no: 0, busy: false, tryId: null, tryAt: 0, sig: '' };   // when the site last said it has no such address · an ask under way · the last ask · what the card was last painted from
async function sitBoardTick() {
  if (view.mode !== 'tests' || view.xv !== 'live' || document.visibilityState !== 'visible') { sitBoardStop(); return; }
  if (sitBoardBusy) return; sitBoardBusy = true;
  try { const r = await sitCall('GET', '/api/tally/board');
    if (r.ok && r.j) { sitBoardNow = EX().readBoard(r.j); sitBoardAt = Date.now(); sitBoardErr = null; sitBoardLearn(sitBoardNow); sitTrailLearn(sitBoardNow); }
    else sitBoardErr = r.pass ? r.why : 'net';
    if (view.mode === 'tests' && view.xv === 'live') sitPaintLive();
    sitRecords(false); } finally { sitBoardBusy = false; }
}
function sitBoardStart() { if (sitBoardTimer) return; sitBoardTick(); sitBoardTimer = setInterval(sitBoardTick, 5000); }
function sitBoardStop() { if (sitBoardTimer) { clearInterval(sitBoardTimer); sitBoardTimer = null; } sitAns = null; sitAnsM.sig = ''; }   // away from Live (or the tab hidden): a student's answers are not kept
try { document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && view.mode === 'tests' && view.xv === 'live') sitBoardStart(); }); } catch (e) {}
// what the board teaches Tally: a ticket started is used; a kept test is remembered (for its continue ticket) until it is final
function sitBoardLearn(B) { const X = sitS(); let ch = false;
  B.rows.forEach(r => { const t = r.tid && X.tickets[r.tid]; if (t && r.status !== 'new' && t.state !== 'used' && t.state !== 'void') { t.state = 'used'; t.log.push([sitIso(), 'Started']); ch = true; }
    if (r.id && r.status === 'kept') { const k = X.kept[r.id]; const v = { id: r.id, tid: r.tid || (k && k.tid) || null, left: r.left, allow: r.allow, mult: r.mult || (t && t.mult) || null, at: (k && k.at) || sitIso() }; if (!k || k.left !== v.left || k.tid !== v.tid) { X.kept[r.id] = v; ch = true; } }
    else if (r.id && X.kept[r.id] && ['finished', 'sealed'].includes(r.status)) { delete X.kept[r.id]; ch = true; } });
  if (ch) save(); }
// one look at the board when Tickets opens (at most once a minute, and only with tickets out): every kept test is on it until it is
// final, whatever its day (the site's decision 26), so a continue ticket can be made though Live was not open the day it was kept
const sitPeek = { at: 0, busy: false };
async function sitBoardPeek(force) {
  if (sitPeek.busy || !sitConnected() || (!force && Date.now() - sitPeek.at < 60000) || !sitAll().some(t => t.state === 'sent' || t.state === 'used')) return;
  sitPeek.at = Date.now(); sitPeek.busy = true;
  try { const r = await sitCall('GET', '/api/tally/board'); if (!r.ok || !r.j) return; const before = JSON.stringify(sitS().kept) + sitAll().filter(t => t.state === 'used').length;
    sitBoardNow = EX().readBoard(r.j); sitBoardAt = Date.now(); sitBoardLearn(sitBoardNow); sitTrailLearn(sitBoardNow); sitRailBadge();
    if (before !== JSON.stringify(sitS().kept) + sitAll().filter(t => t.state === 'used').length && view.mode === 'tests' && view.xv === 'tickets') render(); }
  finally { sitPeek.busy = false; }
}
async function sitRowAct(row, act, minutes) {
  const body = { id: row.id, act, ...(act === 'time' ? { minutes } : {}) }; const r = await sitCall('POST', '/api/tally/row', body);
  if (!r.ok) { toast(r.pass ? esc(SIT_PASSW[r.why] || 'Tally couldn\'t reach the site.') : `The site didn't take that${r.status ? ` (it answered ${r.status})` : ': it couldn\'t be reached'}.`, true, 6000); return false; }
  sitS().acts.push({ at: sitIso(), act, id: row.id, tid: row.tid || null, minutes: act === 'time' ? minutes : null }); save();
  toast(`${esc(SIT_ACTW[act])}${act === 'time' ? ' ' + minutes + ' min' : ''}.`, false, 2500); sitBoardTick(); return true;
}

/* ---------------------------------------------------------------- what the screens need */
const sitMasked = () => !!state.settings.hideNames;
const sitCodeShown = t => sitMasked() ? '•••• ' + t.tag : t.code;
const sitStateW = t => t.state === 'made' ? (t.bad ? 'Refused' : t.out ? 'Not confirmed' : 'Not sent') : t.state === 'sent' ? 'Ready' : t.state === 'used' ? 'Used' : 'Void';
const sitName = w => w ? shown(w.n) : '';
/* RETAKES BY SCORE (Croix, 12 Dec 2026, 4:59 pm: "Can I get an option for tally to auto create all the tickets for all the students that
   scored a certain grade on a test like everyone who flunked a ticket I can auto generate a report and tickets.")
   The score Tally reads for a unit test: its Focus column, found by grades.js's own readers (the ones the correlation chart uses,
   hardened in the Nov 13-15 audit): a unit assessment (assessment, test or exam; never a quiz, vocabulary, notebook, practice,
   review, corrections, retake or re-test), not a pre-test, named for that one unit and no other, with points; with two, the one most of
   the class has a score in; newest quarter first. Where that cell holds no score (blank, or not handed in) or no gradebook has the
   column, the newest checked record of that unit test from the site (whole, not in parts), when Tally has one. Excused in Focus, or no
   score anywhere → null: the student is not listed (one who never sat the test needs the test, not a retake). → {pct, points, of, from}
   The retake suggestions (the Retakes way) read the same score, so both ways read the same column. */
const SIT_UNITCOL = (a, unit) => { if (!a || !(a.max > 0) || !isUnitAssessment(a.name) || isPretest(a.name)) return false; const u = asgUnitNums(a.name); return u.length === 1 && u[0] === unit; };
function sitUnitScore(sec, n, course, unit, books) {
  try { for (const b of (books || studentBooks(sec, n)).slice().reverse()) {
    const cols = b.s.grades.assignments.filter(a => SIT_UNITCOL(a, unit)); if (!cols.length) continue;
    const scored = a => a.values.filter((v, i) => v != null && (!a.status || a.status[i] === 'score')).length;
    const a = cols.length === 1 ? cols[0] : cols.slice().sort((x, y) => scored(y) - scored(x))[0]; const c = cellOf(a, b.i);
    if (c.st === 'score' && c.v != null && isFinite(+c.v)) return { pct: +c.v / a.max * 100, points: +c.v, of: a.max, from: 'focus' };
    if (c.st === 'excused') return null; break; } } catch (e) {}
  const r = sitRecs(sec.key, n, course, unit, k => !k || k === 'test')[0];
  return r ? { pct: r.points / r.of * 100, points: r.points, of: r.of, from: 'site' } : null;
}
// the checked records of a student's unit test (whole, not in parts) of the kinds asked for, newest first
const sitRecs = (sec, n, course, unit, kindOk) => examAll().filter(x => x.sec === sec && x.n === n && x.e.sum && xtOk(x.code)).map(x => x.e.sum)
  .filter(u => u.course === course && u.unit === unit && !u.scope && !u.parts && kindOk(u.kind) && u.of > 0 && u.points != null).sort((x, y) => (y.finished || 0) - (x.finished || 0));
// retakes Tally can suggest (the Retakes way): a unit test the site publishes, scored under 70% (the score above)
function sitSuggest(sec, n) {
  const course = sitCourseOf(sec); let books = null; try { books = studentBooks(sec, n); } catch (e) { books = []; }
  return sitUnits(course).map(u => { const sc = sitUnitScore(sec, n, course, u.unit, books); return sc && sc.pct < 70 ? { unit: u.unit, pct: Math.round(sc.pct) } : null; }).filter(Boolean);
}
const sitPctW = x => (Math.round(x.pct * 10) / 10).toString().replace(/\.0$/, '') + '%';
/* A student's retakes of a unit test: the live, unused retake ticket (Retakes by score makes no second one while it lives: "has a
   retake ticket · made Dec 14"), and whether they retook it (a used retake ticket, or a retake record), with the retake's score when
   Tally has its record (kind retake, whole, newest). Void tickets don't count. */
function sitRetakeOf(sec, n, course, unit) {
  const mine = sitAll().filter(t => t.kind === 'retake' && t.course === course && t.unit === unit && !t.scope && t.state !== 'void' && (w => w.sec === sec && w.n === n)(sitStudent(t) || t.student));
  const live = mine.filter(sitLive).sort((a, b) => String(b.made).localeCompare(String(a.made)))[0] || null;
  const rec = sitRecs(sec, n, course, unit, k => k === 'retake')[0];
  return { live, retook: mine.some(t => t.state === 'used') || !!rec, rscore: rec ? { pct: rec.points / rec.of * 100, points: rec.points, of: rec.of } : null };
}
const sitLogHas = (t, k) => !!t && t.log.some(e => e[2] === k);
// every student of the course's classes under the cutoff, by class, then name: [{sec, n, score, r (retakeStatus), has, live, retook, rscore}]
function sitUnder(course, unit, cutoff) {
  const out = []; state.order.map(k => state.sections[k]).filter(x => x && !x.placeholder && sitCourseOf(x) === course).forEach(x => {
    classStudents(x).slice().sort((a, b) => norm(a).localeCompare(norm(b)) || a.localeCompare(b)).forEach(n => { const sc = sitUnitScore(x, n, course, unit); if (!sc || !(sc.pct < cutoff)) return;
      const R = sitRetakeOf(x.key, n, course, unit); out.push({ sec: x.key, n, score: sc, r: sitRule(x, n), has: !!R.live, live: R.live, retook: R.retook, rscore: R.rscore }); }); });
  return out;
}
/* The report: everyone under the cutoff (Croix asked for a report of "everyone who flunked"), whatever was done about them, as things
   stand when it is printed (before Make or after). Per class, by name: Name | Score | Status, the status one of
     "Retake ticket" (+ " · override" / " · second retake" when its ticket's log says so) · "Retook · 72%" ("Retook" with no record) ·
     "Not cleared: " + the retake rule's words · "Cleared · no ticket";
   each class headed with how many of it are under the cutoff; the totals at the foot. No ticket code, no time setting, no
   accommodation: he may hand it to the teachers whose students come to HOWL. Letter; a class is never split across pages unless it
   alone is longer than one. */
function sitReportData(course, unit, cutoff) {
  return { course, unit, cutoff, at: sitIso(), rows: sitUnder(course, unit, cutoff).map(r => {
    const st = r.live ? { k: 'ticket', ov: sitLogHas(r.live, 'override'), second: sitLogHas(r.live, 'second') } : r.retook ? { k: 'retook' } : !r.r.ok ? { k: 'not' } : { k: 'cleared' };
    st.w = st.k === 'ticket' ? 'Retake ticket' + (st.ov ? ' · override' : '') + (st.second ? ' · second retake' : '') : st.k === 'retook' ? 'Retook' + (r.rscore ? ' · ' + sitPctW(r.rscore) : '') : st.k === 'not' ? 'Not cleared: ' + (retakeWhy(r.r) || 'not cleared') : 'Cleared · no ticket';
    return { sec: r.sec, n: r.n, score: r.score, st }; }) };
}
const SIT_REPORT_CSS = `@page{size:letter;margin:.6in}*{box-sizing:border-box}
body{font-family:'DM Sans',Arial,Helvetica,sans-serif;color:#000;background:#fff;margin:24px;width:7.3in;font-size:11pt;line-height:1.35}
h1{font-size:18pt;margin:0 0 2px;letter-spacing:.01em}.meta{font-size:10pt;margin:0 0 16px}
.cls{break-inside:avoid;page-break-inside:avoid;margin:0 0 16px}.cls.long{break-inside:auto;page-break-inside:auto}.cls h2{break-after:avoid;page-break-after:avoid;font-size:12.5pt;margin:0 0 4px;display:flex;justify-content:space-between;align-items:baseline;gap:12px;border-bottom:1.5px solid #000;padding-bottom:3px}.cls h2 small{font-size:10pt;font-weight:600}
table{width:100%;border-collapse:collapse}tr{break-inside:avoid;page-break-inside:avoid}th{font-size:8.5pt;text-transform:uppercase;letter-spacing:.06em;text-align:left;padding:3px 6px 3px 0;color:#333;font-weight:700}th.sc{text-align:right}
td{padding:4px 6px 4px 0;border-bottom:1px solid #ccc;vertical-align:top;overflow-wrap:anywhere}td.nm{width:42%}td.sc,th.sc{white-space:nowrap;text-align:right;width:1%;padding-left:14px;padding-right:18px;font-variant-numeric:tabular-nums}td.st{font-size:10pt}td.st b{font-weight:700}
.tot{margin-top:10px;font-size:10pt}
.bar{position:fixed;top:0;right:0;padding:8px;background:#fff}.bar button{font:inherit;padding:6px 14px}@media print{.bar{display:none}body{margin:0;width:auto}}`;
/* A class is kept on one page (moved whole to the next when it does not fit what is left); one longer than a page by itself starts
   where it falls and runs on, so the first page is never left with the heading alone. The body is the page's width on screen as in
   print (Letter less its margins), so the height measured here is the printed one. */
const SIT_REPORT_FIT = `<script>(function(){function fit(){var H=9.8*96-2;[].forEach.call(document.querySelectorAll('.cls'),function(c){c.classList.toggle('long',c.getBoundingClientRect().height>H);});document.body.setAttribute('data-fit','1');}
window.__paged=(document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve()).then(fit);})();<\/script>`;
function sitReportTotals(rows, cutoff) {
  const n = k => rows.filter(r => r.st.k === k).length, ov = rows.filter(r => r.st.ov).length, sr = rows.filter(r => r.st.second).length;
  return [`${rows.length} under ${cutoff}%`, plural(n('ticket'), 'retake ticket'), n('retook') ? `${n('retook')} retook` : '', n('not') ? `${n('not')} not cleared` : '', n('cleared') ? `${n('cleared')} cleared, no ticket` : '', ov ? plural(ov, 'override') : '', sr ? plural(sr, 'second retake') : ''].filter(Boolean).join(' · ');
}
function sitReportHtml(rep) {
  const title = `${String(rep.course).toUpperCase()} · Unit ${rep.unit} Test`, day = new Date(rep.at).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const by = new Map(); rep.rows.forEach(r => { if (!by.has(r.sec)) by.set(r.sec, []); by.get(r.sec).push(r); });
  const stHtml = st => st.k === 'ticket' ? `<b>Retake ticket</b>${st.ov ? ' · override' : ''}${st.second ? ' · second retake' : ''}` : esc(st.w);
  const cls = [...by.entries()].map(([sec, rs]) => { const x = state.sections[sec];
    return `<section class="cls"><h2><span>${esc(x ? x.label : '')}</span><small>${plural(rs.length, 'student')} under ${rep.cutoff}%</small></h2><table><thead><tr><th>Name</th><th class="sc">Score</th><th>Status</th></tr></thead><tbody>${rs.map(r => `<tr><td class="nm">${esc(sitFullName(sec, r.n))}</td><td class="sc">${esc(sitPctW(r.score))}</td><td class="st">${stHtml(r.st)}</td></tr>`).join('')}</tbody></table></section>`; }).join('');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Retakes: ${esc(title)}</title><style>${printFontCss()}</style><style>${SIT_REPORT_CSS}</style></head><body><div class="bar"><button onclick="window.print()">Print</button></div>
    <h1>Retakes · ${esc(title)}</h1><p class="meta">Scored under ${rep.cutoff}% · ${esc(day)}</p>${cls || '<p>Nobody.</p>'}<p class="tot">${esc(sitReportTotals(rep.rows, rep.cutoff))}</p>${SIT_REPORT_FIT}</body></html>`;
}
function sitPrintReport(rep) { openPrint(sitReportHtml(rep), `Retakes_${String(rep.course).toUpperCase()}_Unit-${rep.unit}.html`, false); }
// one list of a student's overrides: the site's acts on their records, Tally's own row actions and the tickets it made against his rule
function sitOverrides(sec, n) {
  const mine = sitAll().filter(t => { const w = sitStudent(t) || t.student; return w.sec === sec && w.n === n; }); const tids = new Set(mine.map(t => t.tid)); const out = [];
  mine.forEach(t => t.log.filter(e => e[2] === 'override' || e[2] === 'second').forEach(e => out.push({ at: Date.parse(e[0]), what: e[1].replace(/^Override: /, ''), on: EX().ticketLine(t, t.scopeName), by: 'Tally' })));
  sitS().acts.filter(a => a.tid && tids.has(a.tid)).forEach(a => { const t = sitTicket(a.tid); out.push({ at: Date.parse(a.at), what: SIT_ACTW[a.act] + (a.act === 'time' ? ' ' + a.minutes + ' min' : ''), on: t ? EX().ticketLine(t, t.scopeName) : '', by: 'Tally' }); });
  examAll().forEach(x => { if (x.sec !== sec || x.n !== n || !xtOk(x.code)) return; const rec = xtOpened.get(x.code); if (!rec) return; const v = EX().readRecord(rec); if (v.v !== 2) return;
    v.acts.forEach(a => { if (out.some(o => Math.abs(o.at - a.at) < 3000 && o.what.startsWith(SIT_ACTW[a.act] || a.act))) return; out.push({ at: a.at, what: (SIT_ACTW[a.act] || a.act) + (a.minutes ? ' ' + a.minutes + ' min' : ''), on: EX().testName(v.course, v.unit, v.scope, v.scopeName, v.kind) + (v.nparts ? ' · Part ' + v.part : ''), by: a.by === 'tally' ? 'Tally' : 'the cockpit' }); }); });
  return out.sort((a, b) => b.at - a.at);
}

/* ---------------------------------------------------------------- the Tickets screen (Tests › Tickets) */
function sitBarHtml() { return `<div class="seg small xtSeg" id="xtSeg" role="tablist" aria-label="Tests">${[['results', 'Results'], ['tickets', 'Tickets'], ['live', 'Live']].map(([k, w]) => `<button data-xv="${k}" role="tab" aria-selected="${(view.xv || 'results') === k}" class="${(view.xv || 'results') === k ? 'on' : ''}">${w}</button>`).join('')}</div>`; }
// Results · Tickets · Live sit at the head of every Tests page (one press away, whatever the page)
document.addEventListener('click', e => { const x = e.target && e.target.closest && e.target.closest('#xtSeg [data-xv]'); if (!x || view.mode !== 'tests') return; view.xv = x.dataset.xv; view.code = null; view.connect = false; view.hub = false; if (view.xv !== 'live') sitBoardStop(); render(); });
function sitBarWire() { const b = $('#bar'); if (!b) return;
  const on = (id, fn) => { const x = b.querySelector(id); if (x) x.onclick = fn; }; on('#skMake', () => sitMakeSheet(state.sections[state.active], 'class')); on('#skPrintCls', () => { const s = state.sections[state.active]; sitPrint(sitAll().filter(t => sitLive(t) && (sitStudent(t) || t.student).sec === s.key), s.label); });
  on('#skPrintNew', () => sitPrint(sitUnprinted(), 'tickets')); }
const sitClassTickets = s => sitAll().filter(t => (sitStudent(t) || t.student).sec === s.key);
const sitUnprinted = () => sitAll().filter(t => sitLive(t) && !t.printed && (t.state === 'sent' || !sitConnected()));   // every strip not yet on paper, whatever its class: one sheet for all of them (connected, only the ones the site holds: a code it lacks would not work)
function renderTickets(s) {
  const hub = sitHub();   // the rail's Tests: every class's tickets in one list (18 Dec 2026)
  const X = sitS(), wrap = $('#gridwrap'); const mine = hub ? sitAll() : sitClassTickets(s); const live = mine.filter(sitLive), old = mine.filter(t => !sitLive(t));
  const waiting = sitAll().filter(t => t.state === 'made'), refused = waiting.filter(t => t.bad), unvoided = sitAll().filter(t => t.unvoided);
  if (sitConnected()) { sitCatalog(false).then(() => {}); sitRecords(false); sitBoardPeek(false); if (unvoided.length) sitVoidSite().then(r => { if (r.ok && view.xv === 'tickets') render(); }); }
  const H = sitMasked(); const batches = new Map(); live.forEach(t => { if (!batches.has(t.batch)) batches.set(t.batch, []); batches.get(t.batch).push(t); });
  const clsOf = w => { const x = w && state.sections[w.sec]; return x ? labShort(x.label) : ''; };
  const row = t => { const w = sitStudent(t); const gone = !w; return `<tr data-tid="${t.tid}"><td class="stu"><span class="nm">${esc(gone ? shown(t.student.n) : sitName(w))}</span>${gone ? '<small class="xtHow">no longer on a roster</small>' : hub ? `<small class="xtHow">${esc(clsOf(w))}</small>` : ''}</td><td class="num skTag">${esc(t.tag)}</td><td>${esc(EX().ticketLine(t, t.scopeName))}</td><td class="skCode">${esc(sitCodeShown(t))}</td>${H ? '' : `<td class="skTime">${t.mult === 100 ? '' : esc(SIT_MULT[t.mult])}</td>`}<td><span class="skState ${t.state}${t.bad ? ' bad' : ''}">${esc(sitStateW(t))}</span>${t.printed ? ` <small class="xtHow">printed</small>` : ''}${t.bad ? `<small class="skWhy">${esc(t.bad)}</small>` : ''}</td>
    <td class="skActs1">${sitLive(t) ? `<span class="skRowBtns"><button class="linkbtn" data-skprint="${t.tid}">Print</button><button class="linkbtn" data-sknew="${t.tid}" title="A new code for the same test; this one stops working">New code</button><button class="linkbtn" data-skvoid="${t.tid}">Void</button></span>` : ''}</td></tr>`; };
  const head = `<thead><tr><th>Student</th><th class="num">Tag</th><th>Assessment</th><th>Code</th>${H ? '' : '<th>Time</th>'}<th>State</th><th></th></tr></thead>`;
  const bName = ts => { const a = ts[0]; const kinds = [...new Set(ts.map(t => EX().ticketLine({ ...t, part: 0, parts: 0 }, t.scopeName)))]; return kinds.length === 1 ? kinds[0] + (a.parts ? ` · ${a.parts} parts` : '') : plural(kinds.length, 'assessment'); };
  const kept = Object.values(X.kept).map(k => ({ k, t: k.tid && sitTicket(k.tid) })).filter(x => x.t && (hub || (sitStudent(x.t) || x.t.student).sec === s.key));
  const cat = X.catalog;
  wrap.innerHTML = `<div class="grades xt xk">
    <div class="xtTop">${hub ? '' : '<h2 class="xtTitle">Tickets</h2>'}<div class="xtTopR">${hub ? '' : sitBarHtml()}${xtStatusHtml()}</div></div>
    ${!sitConnected() ? `<p class="ghint">${cat ? `Not connected: tickets are made from the site's list of tests of ${esc(fmtDate(localDay(cat.at)))}, and wait here until they are sent or saved as a file.` : 'Not connected: Tally needs the site\'s list of tests once. Connect, then make tickets.'}</p>` : ''}
    ${waiting.length ? `<div class="notice ${refused.length ? '' : 'info'} skWait" role="status"><span>${ico(refused.length ? 'warn' : 'info')}</span><span><b>${plural(waiting.length, 'ticket')} not on the site yet</b>${refused.length ? ` · ${refused.length} refused: see below` : ''}${waiting.some(t => t.out) ? ' · some went out with no answer: send again' : ''}</span><button class="pill small" id="skSend">Send</button><button class="pill small pale" id="skFile">Save a tickets file</button></div>` : ''}
    ${unvoided.length ? `<div class="notice info" role="status"><span>${ico('info')}</span><span>${plural(unvoided.length, 'void ticket')} the site hasn't heard about yet: Tally tells it when it can reach it.</span></div>` : ''}
    ${!live.length ? `<div class="gempty xtEmpty"><h3>${hub ? 'No tickets' : `No tickets for ${esc(labShort(s.label))}`}</h3><p>A ticket is one student's code for one test, printed ten to a page.</p><div class="rp-actions"><button class="pill" id="skMake2">Make tickets</button></div></div>` : [...batches.values()].map(ts => { ts = sitSortForPrint(ts); const b = ts[0].batch; const all = sitAll().filter(t => t.batch === b && sitLive(t));
      return `<section class="gsec xtTable skBatch"><div class="skBHead"><h3>${esc(bName(ts))} <small>made ${esc(whenText(ts[0].made))}${all.length > ts.length ? ` · ${all.length} in all classes` : ''}</small></h3><span class="xtBtns"><button class="pill small pale" data-skpb="${b}">Print ${all.length > ts.length ? 'all ' + all.length : ts.length}</button></span></div><table class="checkTable xtList skList">${head}<tbody>${ts.map(row).join('')}</tbody></table></section>`; }).join('')}
    ${kept.length ? `<section class="gsec skKept"><h3>Kept tests</h3><table class="checkTable">${kept.map(({ k, t }) => { const w = sitStudent(t) || t.student; const ok = t.mult > 100 && (k.left || 0) > 0; return `<tr><td class="stu">${esc(sitName(w))}</td><td>${esc(EX().ticketLine(t, t.scopeName))}</td><td class="num">${k.left != null ? esc(EX().clock(k.left)) + ' left' : ''}</td><td class="skActs1">${sitAll().some(x => x.cont === k.id && x.state !== 'void') ? '<small class="xtHow">continue ticket made</small>' : `<button class="pill small ${ok ? '' : 'pale'}" data-skcont="${k.id}">${ok ? 'Make continue ticket' : 'Continue anyway'}</button>`}</td></tr>`; }).join('')}</table></section>` : ''}
    ${old.length ? `<details class="xtQuiet"><summary>Used and void (${old.length})</summary><div class="xtQuietBody"><table class="checkTable xtList skList">${head}<tbody>${sitSortForPrint(old).map(row).join('')}</tbody></table></div></details>` : ''}
  </div>`;
  const on = (sel, fn) => wrap.querySelectorAll(sel).forEach(b => b.onclick = e => { e.stopPropagation(); fn(b); });
  on('#skMake2', () => sitMakeSheet(s, 'class')); on('#xtConnBtn', () => { view = { mode: 'tests', unit: null, xv: 'results', connect: true }; render(); });
  on('#skSend', () => sitSend()); on('#skFile', () => sitFile());
  on('[data-skprint]', b => { const t = sitTicket(b.dataset.skprint); if (t) sitPrint([t], t.tag); });
  on('[data-skpb]', b => sitPrint(sitAll().filter(t => t.batch === b.dataset.skpb && sitLive(t)), 'batch'));
  on('[data-sknew]', async b => { const t = sitTicket(b.dataset.sknew); if (!t) return; if (!await ask(`A new code for ${sitName(sitStudent(t) || t.student)}'s ${EX().ticketLine(t, t.scopeName)}? The code ${sitMasked() ? 'printed now' : t.code} stops working.`, 'New code')) return;
    const ch = await sitReprint(t); if (ch) { toast(`New code${ch.length > 1 ? 's' : ''} made${ch.length > 1 ? ` (${ch.length - 1} later part${ch.length > 2 ? 's' : ''} too)` : ''}. Print ${ch.length > 1 ? 'them' : 'it'}:`, false, 6000); sitPrint(ch.map(c => c.to), 'reprint'); } });
  on('[data-skvoid]', async b => { const t = sitTicket(b.dataset.skvoid); if (!t) return; if (!await ask(`Void ${sitName(sitStudent(t) || t.student)}'s ticket for ${EX().ticketLine(t, t.scopeName)}? It stops working.`, 'Void')) return;
    const r = await sitVoid([t]); toast(r.ok === false ? 'Void here. The site couldn\'t be reached: Tally tells it when it can.' : 'Void.', r.ok === false, 5000); });
  on('[data-skcont]', b => sitContinue(b.dataset.skcont));
}
// a continue ticket (rule 10): the kept test goes on with what was left; only where the time setting leaves time, else an override
async function sitContinue(id) {
  const k = sitS().kept[id]; const t = k && k.tid && sitTicket(k.tid); if (!t) return; const w = sitStudent(t); if (!w) { toast('That student is no longer on a roster.', true); return; }
  const ok = t.mult > 100 && (k.left || 0) > 0; let override = null;
  if (!ok) { if (!await ask(`${sitName(w)}'s time setting is ${SIT_MULT[t.mult]}${(k.left || 0) > 0 ? '' : ' and no time is left'}. Make a continue ticket anyway? It is noted as an override.`, 'Make it')) return; override = 'continue ticket without extra time left'; }
  const made = await sitMake([{ who: w, course: t.course, unit: t.unit, scope: t.scope, scopeName: t.scopeName, kind: t.kind, parts: 0, cut: [], cont: id, mult: t.mult, tag: t.tag, per: t.per, override }]);
  made.forEach(m => { if (t.parts) { m.part = t.part; m.parts = t.parts; m.cut = t.cut.slice(); } }); save();
  if (sitConnected()) await sitSend(made); render(); toast('Continue ticket made: print it from the list.', false, 5000);
}

/* ---------------------------------------------------------------- Make tickets: for the class, for a student, from the retake list, by score */
/* 18 Dec 2026 (Croix, after the retake week of 14–18 Dec: "The test tickets work ok but there are a lot of clicks to get there. And no
   way to stop me if the kid hasn't done their ixls. And also to print a retake is ridiculous."). Until then one retake ticket was ten
   presses over three screens and a window, For a student never looked at the retake rule, and the two retake lists only tinted a row.
   - For a student: found by name (any class, several students in one go), Tally proposes the test (sitPropose), and one press makes
     the tickets, sends them and opens the print box. It opens from the header's Ticket, the finder, a student's page and Tests.
   - THE STOP: a retake for a student the retake rule does not clear is not made. The card names what is owed (each missing
     assignment, each unit's IXL and the skills nearest the goal) and the day the numbers are from. On 18 Dec it could be passed
     ("Give it anyway", logged as an override; the two lists stopped at Make with Only the N cleared / All N anyway). On 19 Dec
     2026 Croix made it a hard block ("Yes, hard block on stop"): the card has no way past it, a flagged row of either list cannot
     be ticked, and sitMake refuses the ticket whoever asks. The way on is the work itself: the stop offers Import, and the sheet
     reads the new numbers the moment they are in (sitSheetFresh). A second retake of a test the rule does clear is still his
     call: a tick on the card ("Give a second retake") or on the list, noted on the ticket's log.
   - A student who holds an unused ticket for the same test gets that one printed again, never a second code (New code is on its row).
   - Every way has Make and print; Make only does what Make did before. The buttons stay in view under a list that scrolls.
   - For the class takes several classes at once (a test day is every class of the course), and Retakes names its class: the sheet
     opens from anywhere now, so it no longer leans on the class page it was opened from. */
// the test Tally proposes for one student: the retake of a unit test under 70% that has not been retaken (the first the site lists),
// else the unit being worked in: its retake when they have a score for it, the test itself when they have none (they were out)
function sitPropose(sec, n) {
  const c = sitCourseOf(sec), us = sitUnits(c);
  if (!us.length) { const alt = Object.keys(EX().COURSES).find(x => sitUnits(x).length); return alt ? { course: alt, unit: sitUnits(alt)[0].unit, scope: '', kind: 'test' } : { course: c, unit: null, scope: '', kind: 'retake' }; }   // the site lists none of their course's tests: the first test it does list, for him to change
  const sg = sitSuggest(sec, n).filter(g => !sitRetakeOf(sec.key, n, c, g.unit).retook);
  if (sg.length) return { course: c, unit: sg[0].unit, scope: '', kind: 'retake' };
  const cur = (state.settings.currentUnit || {})[c === 'a7' ? 'acc' : 'on']; const u = (us.find(x => x.unit === cur) || us[0]).unit;
  return { course: c, unit: u, scope: '', kind: sitUnitScore(sec, n, c, u) ? 'retake' : 'test' };
}
/* An unused ticket is good on the site for 10 school days after the site got it (the site's rule 1), and Tally is not told when one
   expires. Ten school days are never over within 14 days, so a ticket the site has held longer than that may no longer work: it is
   never offered as "prints again"; it gets a new code instead (the old one void, as New code on its row does). */
const sitMayBeExpired = t => (t.state === 'sent' || !!t.out) && Date.now() - Date.parse(t.made) > 14 * 864e5;
// the unused ticket a student already holds for this very test (whole, not a continue ticket), or null
function sitHave(secKey, n, r) {
  return sitAll().find(t => sitLive(t) && t.kind === r.kind && t.course === r.course && t.unit === r.unit && (t.scope || '') === (r.scope || '') && !t.parts && !t.cont && (w => !!w && w.sec === secKey && w.n === n)(sitStudent(t))) || null;
}
/* What the retake rule still wants of a student, for the stop: [{k: 'missing', head, items: [name]} · {k: 'noixl', head} ·
   {k: 'ixl', head, n (skills to go), items: [{name, v}] (the skills nearest the goal, as many as are needed)}] */
function sitOwed(sec, n, r) {
  r = r || sitRule(sec, n); const out = [];
  if (r.missing.length) out.push({ k: 'missing', head: plural(r.missing.length, 'missing assignment'), items: r.missing.slice() });
  if (r.noIxl) out.push({ k: 'noixl', head: 'IXL not linked', items: [] });
  else [...(r.short.length ? [{ unit: r.unit, short: r.short, need: r.need }] : []), ...(r.behind || [])].forEach(x => { const need = x.need || x.short.length;
    const near = x.short.slice().sort((a, b) => (b.v == null ? -1 : b.v) - (a.v == null ? -1 : a.v)).slice(0, need);
    out.push({ k: 'ixl', head: `${x.unit.short} IXL`, n: need, items: near.map(q => ({ name: q.name, v: q.v })) }); });
  return out;
}
// the day the numbers behind the retake rule are from: "IXL of Nov 16 · 4 weeks ago · Focus of Dec 18"
function sitAsOf(secs, owed) {
  const ix = secs.map(dataDate).filter(Boolean).sort()[0], fo = secs.map(x => { const o = openSec(x); return o && o.grades && o.grades.importedAt ? localDayOf(o.grades.importedAt) : null; }).filter(Boolean).sort()[0];
  const wantIxl = !owed || owed.some(o => o.k === 'ixl' || o.k === 'noixl'), wantFo = !owed || owed.some(o => o.k === 'missing');
  return [wantIxl && ix ? `IXL of ${fmtDate(ix)} · ${ageText(ix)}` : '', wantFo && fo ? `Focus of ${fmtDate(fo)}${ageDays(fo) ? ' · ' + ageText(fo) : ''}` : ''].filter(Boolean).join(' · ');
}
function sitOwedHtml(sec, n, r) {
  const owed = sitOwed(sec, n, r); const sk = q => `${esc(q.name)} <i>${q.v == null ? 'not started' : esc(String(q.v))}</i>`;
  return `<p class="skStopHead">${ico('warn')}<b>Not cleared for a retake</b><small>${esc(sitAsOf([sec], owed))}</small></p>
    <ul class="skOwed">${owed.map(o => `<li><b>${esc(o.head)}</b>${o.k === 'ixl' ? `<span>${plural(o.n, 'skill')} to go · goal ${esc(String(sec.threshold))}</span>` : ''}${o.items.length ? `<small>${o.k === 'ixl' ? o.items.slice(0, 5).map(sk).join(' · ') + (o.items.length > 5 ? ` · ${o.items.length - 5} more` : '') : o.items.slice(0, 5).map(esc).join(' · ') + (o.items.length > 5 ? ` · ${o.items.length - 5} more` : '')}</small>` : ''}</li>`).join('')}</ul>`;
}
// the open Make sheet's own "read the numbers again", or null: importFiles calls it when an import is done (app.js)
let sitSheetLive = null;
function sitSheetFresh() { if (sitSheetLive) { try { sitSheetLive(); } catch (e) { console.error('Tally: the ticket sheet could not be read again', e); } } }
// a ticket that got a new code in the send (the site already had the old one) is void: the live one that took its place
const sitNow = t => sitLive(t) ? t : sitAll().find(x => sitLive(x) && x.batch === t.batch && x.course === t.course && x.unit === t.unit && x.scope === t.scope && x.kind === t.kind && x.part === t.part && x.student.sec === t.student.sec && x.student.n === t.student.n) || null;
function sitMakeSheet(s, mode, preset) {
  s = s || state.sections[state.active] || state.sections[state.order[0]]; if (!s) return;
  const m = $('#modal'); m.classList.remove('hidden'); m.classList.add('private'); const X = sitS();
  const M = { mode: mode || 'class', course: sitCourseOf(s), unit: null, scope: '', kind: 'test', parts: 0, cut: null, off: new Set(), cls: new Set([s.key]), rs: s.key, picks: [], q: '', sel: 0, ret: new Map(), busy: false,
    sc: { course: sitCourseOf(s), unit: null, cutoff: X.cutoff || 60, tick: new Map(), done: null } };   // Retakes by score: the cutoff he last used, 60 the first time
  const firstUnit = c => { const us = sitUnits(c); const cur = (state.settings.currentUnit || {})[c === 'a7' ? 'acc' : 'on']; return (us.find(u => u.unit === cur) || us[0] || { unit: null }).unit; };
  M.unit = firstUnit(M.course);
  // Retakes by score opens on the course's unit test with the newest Focus column (A7's tests are not in unit order), else the unit worked in
  const scoreUnit = c => { let best = null, bestD = ''; state.order.map(k => state.sections[k]).filter(x => x && !x.placeholder && sitCourseOf(x) === c && x.grades).forEach(x => x.grades.assignments.forEach(a => { const u = sitUnits(c).find(v => SIT_UNITCOL(a, v.unit)); if (!u) return; const d = aDate(a, x.grades) || ''; if (best == null || d > bestD) { best = u.unit; bestD = d; } })); return best != null ? best : firstUnit(c); };
  M.sc.unit = scoreUnit(M.sc.course);
  const scKey = r => r.sec + '\u0001' + r.n, scOn = r => !r.has && r.r.ok && (M.sc.tick.has(scKey(r)) ? M.sc.tick.get(scKey(r)) : !r.retook);   // one the rule does not clear is never ticked (19 Dec 2026)
  const clsKeys = state.order.filter(k => state.sections[k] && !state.sections[k].placeholder);
  const sorted = k => classStudents(state.sections[k]).slice().sort((a, b) => norm(a).localeCompare(norm(b)));
  // For the class: every student of the classes ticked, class by class in the rail's order; M.off holds the ones unticked
  const flat = () => clsKeys.filter(k => M.cls.has(k)).flatMap(k => sorted(k).map(n => ({ sec: k, n }))), offKey = w => w.sec + '\u0001' + w.n;
  // Retakes: one class's list (M.rs), each student with what the retake rule says and the unit Tally suggests
  let studs = [];
  const loadRet = () => { const x = state.sections[M.rs]; studs = sorted(M.rs); M.ret = new Map(); studs.forEach(n => { const r = sitRule(x, n); const sg = M.course === sitCourseOf(x) ? sitSuggest(x, n) : []; M.ret.set(n, { on: false, unit: sg.length ? sg[0].unit : firstUnit(M.course), r, sg }); }); };
  loadRet();
  const close = () => { m.classList.add('hidden'); m.classList.remove('private'); m.innerHTML = ''; sitSheetLive = null; };
  // newer numbers came in while the sheet is open (the stop's Import, or a file dropped on Tally): every card and list is judged again.
  // A tick on the retake list stays where the rule still clears the student.
  sitSheetLive = () => { if (m.classList.contains('hidden') || !m.querySelector('.skPanel')) { sitSheetLive = null; return; } if (M.busy) return;
    const was = M.ret; M.picks = M.picks.filter(p => state.sections[p.sec] && classStudents(state.sections[p.sec]).includes(p.n)); M.picks.forEach(p => p.sc.clear());
    if (!state.sections[M.rs]) { close(); return; } loadRet(); was.forEach((R, n) => { const N = M.ret.get(n); if (N) { N.on = R.on && N.r.ok; N.unit = R.unit; } }); paint(); };
  let cat = X.catalog; const H = sitMasked();
  const unitSel = (id, c, u, attrs) => { const us = sitUnits(c); return `<select ${id ? `id="${id}"` : ''} ${attrs || ''} aria-label="Unit">${us.map(x => `<option value="${x.unit}" ${x.unit === u ? 'selected' : ''}>Unit ${x.unit}${x.title ? ' · ' + esc(x.title) : ''}</option>`).join('')}</select>`; };
  const scopeSel = (id, c, u, sc, attrs) => { const x = sitUnit(c, u); return `<select ${id ? `id="${id}"` : ''} ${attrs || ''} aria-label="What"><option value="" ${!sc ? 'selected' : ''}>Unit test</option>${(x ? x.lessons : []).map(l => `<option value="${esc(l.scope)}" ${l.scope === sc ? 'selected' : ''}>${esc(EX().scopeShort(l.scope, l.name))}${l.name && l.name.includes(' · ') ? ' · ' + esc(l.name.split(' · ').slice(1).join(' · ')) : ''}</option>`).join('')}</select>`; };
  const courseSeg = (cur, attr) => `<div class="seg small">${[['m7', 'M7'], ['a7', 'A7']].map(([k, w]) => `<button type="button" ${attr}="${k}" class="${cur === k ? 'on' : ''}" aria-pressed="${cur === k}">${w}</button>`).join('')}</div>`;
  const timeW = (sec, n) => { if (H) return ''; const v = sitMultOf(sec, n); return v === 100 ? '' : `<small class="skTimeW">${esc(SIT_MULT[v])}</small>`; };
  const nameOf = n => esc(shown(n));
  const nameOfScope = (c, u, sc) => { const x = sitUnit(c, u); const l = x && x.lessons.find(y => y.scope === sc); return l ? l.name : ''; };
  const secondW = (unit, rs) => 'already retook the Unit ' + unit + ' test' + (rs ? ' (' + sitPctW(rs) + ')' : '');

  /* ---- For a student: found by name, the test proposed, the stop ---- */
  const full = (sec, n) => H ? mask(n) : sitFullName(sec, n);
  const everyone = () => { const out = []; state.order.map(k => state.sections[k]).filter(x => x && !x.placeholder).forEach(x => classStudents(x).forEach(n => out.push({ sec: x.key, n }))); return out; };
  // every word typed begins a word of the name ("ko ab" finds Abara, Kofi); the class the sheet was opened from first, then by name
  const found = q => { const tk = fnorm(q).split(' ').filter(Boolean); if (!tk.length) return [];
    return everyone().filter(w => !M.picks.some(p => p.sec === w.sec && p.n === w.n) && (parts => tk.every(t => parts.some(x => x.startsWith(t))))(fnorm(w.n).split(' ')))
      .sort((a, b) => (a.sec === s.key ? 0 : 1) - (b.sec === s.key ? 0 : 1) || norm(a.n).localeCompare(norm(b.n))).slice(0, 6); };
  const addPick = w => { if (!state.sections[w.sec] || M.picks.some(p => p.sec === w.sec && p.n === w.n)) return; M.picks.push({ sec: w.sec, n: w.n, rows: [sitPropose(state.sections[w.sec], w.n)], over: false, sc: new Map() }); };
  const scoreOf = (p, c, u) => { const k = c + '|' + u; if (!p.sc.has(k)) p.sc.set(k, sitUnitScore(state.sections[p.sec], p.n, c, u)); return p.sc.get(k); };
  // one row of a pick: the unused ticket they already hold for it (old: the site may no longer take its code); for a retake with no
  // ticket that still works, what the rule says (stop: not cleared, so it is never made: an old ticket gets no new code either) and
  // whether it would be a second one
  const rowState = (p, r) => { const have = r.unit == null ? null : sitHave(p.sec, p.n, r); const old = !!have && sitMayBeExpired(have); const ret = r.kind === 'retake' && (!have || old);
    const rule = ret ? sitRule(state.sections[p.sec], p.n) : null; const K = ret && !have && !r.scope && r.unit != null ? sitRetakeOf(p.sec, p.n, r.course, r.unit) : null;
    return { have, old, rule, stop: !!rule && !rule.ok, second: !!K && K.retook, rscore: K ? K.rscore : null }; };
  const barredPick = p => p.rows.some(r => rowState(p, r).stop);   // holds a retake the rule does not clear: that ticket is not made (19 Dec 2026, the hard block)
  const needsOver = p => !barredPick(p) && p.rows.some(r => rowState(p, r).second);   // cleared, and a second retake of the same test: it waits for his tick
  const blocked = () => M.picks.filter(p => needsOver(p) && !p.over), barred = () => M.picks.filter(barredPick);
  const namesOf = ps => ps.map(p => full(state.sections[p.sec], p.n)).join(', ');
  const nextRow = p => { const sec = state.sections[p.sec], c = sitCourseOf(sec); const used = new Set(p.rows.filter(r => r.kind === 'retake' && r.course === c && !r.scope).map(r => r.unit));
    const sg = sitSuggest(sec, p.n).find(g => !used.has(g.unit)); return { course: c, unit: sg ? sg.unit : firstUnit(c), scope: '', kind: 'retake' }; };
  const unitSel2 = (p, r, key) => { const own = sitCourseOf(state.sections[p.sec]); const cs = [own, ...Object.keys(EX().COURSES).filter(c => c !== own)].filter(c => sitUnits(c).length);
    const opt = (c, x) => { const sc = c === own ? scoreOf(p, c, x.unit) : null; return `<option value="${c}|${x.unit}" ${r.course === c && r.unit === x.unit ? 'selected' : ''}>Unit ${x.unit}${x.title ? ' · ' + esc(x.title) : ''}${sc ? ' · ' + Math.round(sc.pct) + '%' : ''}</option>`; };
    return `<select data-skru="${key}" aria-label="Unit">${cs.length > 1 ? cs.map(c => `<optgroup label="${c.toUpperCase()}">${sitUnits(c).map(x => opt(c, x)).join('')}</optgroup>`).join('') : cs.length ? sitUnits(cs[0]).map(x => opt(cs[0], x)).join('') : ''}</select>`; };
  const pickHtml = (p, i) => { const sec = state.sections[p.sec]; const st = p.rows.map(r => rowState(p, r)); const rule = st.find(x => x.stop), sec2 = p.rows.map((r, j) => [r, st[j]]).filter(x => x[1].second);
    const hard = !!rule, asks = !hard && sec2.length > 0, stop = hard || (asks && !p.over);   // hard: no way past it on the card; asks: a second retake, his tick
    return `<section class="skPick ${stop ? 'stop' : ''}" data-skpi="${i}"><div class="skPickHead"><b>${esc(full(sec, p.n))}</b><small>${esc(labShort(sec.label))}</small>${timeW(p.sec, p.n)}<button type="button" class="linkbtn" data-skpx="${i}">Remove</button></div>
      ${p.rows.map((r, j) => { const k = i + '.' + j, x = st[j];
        return `<div class="skRow"><select data-skrk="${k}" aria-label="Kind">${[['retake', 'Retake'], ['test', 'Test'], ['quiz', 'Quiz'], ['check', 'Check']].map(([v, w]) => `<option value="${v}" ${r.kind === v ? 'selected' : ''}>${w}</option>`).join('')}</select>${unitSel2(p, r, k)}${scopeSel('', r.course, r.unit, r.scope, `data-skrs="${k}"`)}${p.rows.length > 1 ? `<button type="button" class="linkbtn" data-skrx="${k}">Remove</button>` : '<span></span>'}</div>
          ${x.have ? `<p class="skNote skHave">Has this ticket · made ${esc(fmtDate(localDay(x.have.made)))} · ${x.old ? `it may have expired on the site${x.stop ? '' : ': it gets a new code'}` : `<span class="skCode">${esc(sitCodeShown(x.have))}</span> · it prints again`}</p>` : ''}`; }).join('')}
      <button type="button" class="linkbtn skMore" data-skpadd="${i}">Another test</button>
      ${hard || asks ? `<div class="skStop ${hard ? 'hard' : p.over ? 'over' : ''}" ${stop ? 'role="alert"' : ''}>${hard ? sitOwedHtml(sec, p.n, rule.rule) : ''}${sec2.map(([r, x]) => `<p class="skStopHead">${ico('warn')}<b>Already retook the Unit ${r.unit} test</b>${x.rscore ? `<small>${esc(sitPctW(x.rscore))}</small>` : ''}</p>`).join('')}
        ${hard ? `<p class="skWay">${rule.rule.unlinked ? `<button type="button" class="linkbtn" data-skfix="${i}">Match to an IXL account</button>` : ''}<button type="button" class="linkbtn" data-skimp>Import a newer export</button></p>` : `<label class="skOver"><input type="checkbox" data-skov="${i}" ${p.over ? 'checked' : ''}> <span>Give a second retake</span></label>`}</div>` : p.rows.some((r, j) => r.kind === 'retake' && !st[j].have) ? `<p class="skNote skClear"><span class="rtag ok">${ico('check', 'cleared')} cleared</span>${st.some(x => x.rule && x.rule.noAccount) ? '<small class="skNoAcct">no IXL account</small>' : ''}</p>` : ''}</section>`; };
  const foundHtml = () => { const F = found(M.q); M.found = F; if (!M.q.trim()) return ''; if (!F.length) return `<div class="skNone">Nobody by that name.</div>`; if (M.sel >= F.length) M.sel = 0;
    return F.map((w, i) => { const sec = state.sections[w.sec]; return `<button type="button" role="option" data-skf="${i}" aria-selected="${i === M.sel}"><b>${esc(full(sec, w.n))}</b><small>${esc(labShort(sec.label))}</small></button>`; }).join(''); };

  function body() {
    if (!cat) return `<p>Tally needs the site's list of tests once. Connect to the site (Tests › Connection), then make tickets.</p>`;
    if (M.mode === 'class') {
      const u = sitUnit(M.course, M.unit); const can = u && !M.scope && u.sections.length >= 2; if (!can) M.parts = 0;
      if (M.parts && (!M.cut || M.cut.length !== M.parts - 1)) M.cut = EX().proposeCut(u.sections, M.parts);
      const P = M.parts ? EX().partsOfCut(u.sections, M.cut) : null; const all = flat(), on = all.filter(w => !M.off.has(offKey(w))); const many = M.cls.size > 1;
      const breakSel = k => `<select data-skcut="${k}" aria-label="Where part ${k + 1} starts">${u.sections.map((x, i) => i === 0 ? '' : `<option value="${i}" ${M.cut[k] === i ? 'selected' : ''}>Before ${esc(x.title || 'section ' + (i + 1))}</option>`).join('')}</select>`;
      return `${clsKeys.length > 1 ? `<div class="field"><label>Classes</label><div class="skCls">${clsKeys.map(k => `<button type="button" class="pill toggle" data-skcl="${esc(k)}" aria-pressed="${M.cls.has(k)}">${esc(labShort(state.sections[k].label))}</button>`).join('')}</div></div>` : ''}
        <div class="field"><label>Course</label>${courseSeg(M.course, 'data-skc')}</div>
        <div class="row2"><div class="field"><label for="skUnit">Unit</label>${unitSel('skUnit', M.course, M.unit)}</div><div class="field"><label for="skScope">What</label>${scopeSel('skScope', M.course, M.unit, M.scope)}</div></div>
        <div class="field"><label>Kind</label><div class="seg small">${[['test', 'Test'], ['quiz', 'Quiz'], ['check', 'Check']].map(([k, w]) => `<button type="button" data-skk="${k}" class="${M.kind === k ? 'on' : ''}" aria-pressed="${M.kind === k}">${w}</button>`).join('')}</div></div>
        ${can ? `<div class="field"><label>Days</label><div class="seg small">${[[0, 'Whole'], [2, 'Two parts'], [3, 'Three parts']].filter(x => !x[0] || u.sections.length >= x[0]).map(([k, w]) => `<button type="button" data-skp="${k}" class="${M.parts === k ? 'on' : ''}" aria-pressed="${M.parts === k}">${w}</button>`).join('')}</div></div>
          ${P ? `<div class="skParts">${P.map((p, k) => `<div><b>Part ${p.part}</b> <small>${p.points} points · ${plural(p.questions, 'question')}</small>${k < P.length - 1 ? breakSel(k) : ''}</div>`).join('')}</div>` : ''}` : ''}
        <div class="field"><label>Students <small>${on.length} of ${all.length}</small></label><div class="skStuds">${all.map((w, i) => `${many && (i === 0 || all[i - 1].sec !== w.sec) ? `<b class="skStuCls">${esc(labShort(state.sections[w.sec].label))}</b>` : ''}<label class="skStu"><input type="checkbox" data-skon="${i}" ${M.off.has(offKey(w)) ? '' : 'checked'}> <span>${nameOf(w.n)}</span>${timeW(w.sec, w.n)}</label>`).join('')}</div></div>`;
    }
    if (M.mode === 'student') {
      return `<div class="skFindWrap"><input type="search" id="skFind" placeholder="Student" aria-label="Find a student by name" autocomplete="off" spellcheck="false" aria-controls="skFound" value="${esc(M.q)}" ${coarse() ? '' : 'data-autofocus'}><div id="skFound" role="listbox" aria-label="Students">${foundHtml()}</div></div>
        <div class="skPicks">${M.picks.map(pickHtml).join('')}</div>`;
    }
    if (M.mode === 'score') {
      const S = M.sc, us = sitUnits(S.course);
      if (S.done) { const D = S.done; return `<div class="skDone" role="status"><p><b>${plural(D.made, 'retake ticket')} made</b> for ${esc(S.course.toUpperCase())} Unit ${S.unit} (scored under ${S.cutoff}%)${D.had ? `; ${D.had} already had one` : ''}.${D.waiting ? ' They wait here until they are sent or saved as a file (Tests › Tickets).' : ''}</p><p class="ghint">The report lists everyone under ${S.cutoff}%, with scores and what was done: no codes and no time settings.</p></div>`; }
      const rows = sitUnder(S.course, S.unit, S.cutoff); M.scRows = rows;
      const any = rows.length || sitUnder(S.course, S.unit, 101).length; const by = new Map(); rows.forEach((r, i) => { if (!by.has(r.sec)) by.set(r.sec, []); by.get(r.sec).push([r, i]); });
      const why = r => r.has ? `<span class="rtag">has a retake ticket · made ${esc(fmtDate(localDay(r.live.made)))}</span>` : `${r.retook ? `<span class="rtag skRetook">retook${r.rscore ? ' · ' + esc(sitPctW(r.rscore)) : ''}</span> ` : ''}${r.r.ok ? (r.retook ? '' : `<span class="rtag ok">${ico('check', 'cleared')} cleared</span>${r.r.noAccount ? '<small class="skNoAcct">no IXL account</small>' : ''}`) : `<span class="rtag">${esc(retakeWhy(r.r) || 'not cleared')}</span>`}`;
      const row = ([r, i]) => { const on = scOn(r); return `<tr class="${r.has ? 'skHas' : r.r.ok ? '' : 'skFlag'}"><td><input type="checkbox" data-skst="${i}" ${on ? 'checked' : ''} ${r.has || !r.r.ok ? 'disabled' : ''} aria-label="A retake ticket for ${esc(shown(r.n))}"></td><td class="stu">${nameOf(r.n)}${timeW(r.sec, r.n)}</td><td class="num skSc">${esc(sitPctW(r.score))}<small>${esc(String(+r.score.points.toFixed(2)))} / ${esc(String(r.score.of))}${r.score.from === 'site' ? ' · from the site' : ''}</small></td>
        <td>${why(r)}${on && r.retook ? ' <span class="xtChip warn">Second retake</span>' : ''}</td></tr>`; };
      // Tick all means "everyone who flunked and hasn't retaken" (the coordinator, 12 Dec) whom the retake rule clears (the hard block, 19
      // Dec: a flagged row cannot be ticked at all): every such student listed with no live ticket. Those who retook stay as they are (a
      // second retake is ticked by hand: Focus may still hold the old score of one who retook at 72%). It reads Untick all once all of
      // those are ticked, and that unticks everyone.
      const group = rows.filter(r => !r.has && !r.retook && r.r.ok), allOn = group.every(scOn), showAll = group.length > 0 || rows.some(scOn);
      const flagSecs = [...new Set(rows.filter(r => !r.has && !r.r.ok).map(r => r.sec))].map(k => state.sections[k]).filter(Boolean);
      return `<div class="row2"><div class="field"><label>Course</label>${courseSeg(S.course, 'data-sksc')}</div><div class="field"><label for="skSU">Unit test</label><select id="skSU">${us.map(x => `<option value="${x.unit}" ${x.unit === S.unit ? 'selected' : ''}>Unit ${x.unit}${x.title ? ' · ' + esc(x.title) : ''}</option>`).join('')}</select></div></div>
        <div class="field"><label for="skCut">Scored under</label><div class="skCutRow"><input type="number" id="skCut" min="1" max="100" step="1" value="${S.cutoff}"><span>%</span><div class="seg small">${[60, 70].map(v => `<button type="button" data-skcv="${v}" class="${S.cutoff === v ? 'on' : ''}" aria-pressed="${S.cutoff === v}">${v}%</button>`).join('')}</div></div></div>
        ${rows.length ? `<div class="skListHead"><p class="ghint">Ticked: cleared by your retake rule. Flagged: not cleared. Ticking one who retook is a second retake, noted on the ticket.</p>${showAll ? `<button type="button" class="linkbtn" id="skTickAll" title="${allOn ? 'Untick everyone' : 'Everyone listed who has no retake ticket and has not retaken it'}">${allOn ? 'Untick all' : 'Tick all'}</button>` : ''}</div><table class="checkTable skRet skScore"><tbody>${[...by.entries()].map(([sec, rs]) => `<tr class="skCls"><th colspan="4">${esc(labShort(state.sections[sec].label))} <small>${plural(rs.length, 'student')}</small></th></tr>${rs.map(row).join('')}`).join('')}</tbody></table>${flagSecs.length ? asOfLine(flagSecs) : ''}`
          : `<p class="ghint">${any ? `Nobody in ${esc(S.course.toUpperCase())} scored under ${S.cutoff}% on Unit ${S.unit}.` : `No scores for the Unit ${S.unit} test in ${esc(S.course.toUpperCase())}'s classes yet.`}</p>`}`;
    }
    const us = sitUnits(M.course);
    return `${clsKeys.length > 1 ? `<div class="field"><label for="skRetCls">Class</label><select id="skRetCls">${clsKeys.map(k => `<option value="${esc(k)}" ${k === M.rs ? 'selected' : ''}>${esc(labShort(state.sections[k].label))}</option>`).join('')}</select></div>` : ''}<p class="ghint">Flagged: not cleared by your retake rule.</p>
      <table class="checkTable skRet"><tbody>${studs.map((n, i) => { const R = M.ret.get(n); const ok = R.r.ok; const K = retOf(n); if (K.live || !ok) R.on = false;
        return `<tr class="${K.live ? 'skHas' : ok ? '' : 'skFlag'}"><td><input type="checkbox" data-skrt="${i}" ${R.on ? 'checked' : ''} ${K.live || !ok ? 'disabled' : ''} aria-label="A retake ticket for ${esc(shown(n))}"></td><td class="stu">${nameOf(n)}${timeW(M.rs, n)}</td><td>${K.live ? `<span class="rtag">has a retake ticket · made ${esc(fmtDate(localDay(K.live.made)))}</span>` : `${K.retook ? `<span class="rtag skRetook">retook${K.rscore ? ' · ' + esc(sitPctW(K.rscore)) : ''}</span> ` : ''}${ok ? (K.retook ? '' : `<span class="rtag ok">${ico('check', 'cleared')} cleared</span>${R.r.noAccount ? '<small class="skNoAcct">no IXL account</small>' : ''}`) : `<span class="rtag">${esc(retakeWhy(R.r) || 'not cleared')}</span>`}`}${R.on && K.retook ? ' <span class="xtChip warn">Second retake</span>' : ''}</td>
        <td><select data-skrtu="${i}" aria-label="Unit">${us.map(x => `<option value="${x.unit}" ${x.unit === R.unit ? 'selected' : ''}>Unit ${x.unit}${R.sg.some(g => g.unit === x.unit) ? ' · ' + R.sg.find(g => g.unit === x.unit).pct + '%' : ''}</option>`).join('')}</select></td></tr>`; }).join('')}</tbody></table>${studs.some(n => !M.ret.get(n).r.ok && !retOf(n).live) ? asOfLine([state.sections[M.rs]]) : ''}`;
  }
  // the retake list: the student's retakes of the unit chosen on their row (an unused retake ticket can't be doubled; one who retook is a second retake)
  const retOf = n => { const R = M.ret.get(n); return R.unit == null ? { live: null, retook: false, rscore: null } : sitRetakeOf(M.rs, n, M.course, R.unit); };
  // the day the flags' numbers are from, with the way to newer ones
  const asOfLine = secs => `<p class="skAsOf">${esc(sitAsOf(secs))} <button type="button" class="linkbtn" data-skimp>Import a newer export</button></p>`;
  // what one press would make: [{req, n, sec}], the unused tickets that print again (reuse) and the old ones that get a new code (renew).
  // A retake the retake rule does not clear is on none of them (the hard block, 19 Dec 2026).
  function plan() {
    const cand = [], reuse = [], renew = [];
    if (!cat) return { cand, reuse, renew };
    if (M.mode === 'class') { if (M.unit != null) flat().filter(w => !M.off.has(offKey(w))).forEach(w => cand.push({ n: w.n, sec: w.sec, req: { who: { sec: w.sec, n: w.n }, course: M.course, unit: M.unit, scope: M.scope, scopeName: nameOfScope(M.course, M.unit, M.scope), kind: M.kind, parts: M.parts, cut: M.cut || [] } })); }
    else if (M.mode === 'student') M.picks.forEach(p => p.rows.filter(r => r.unit != null).forEach(r => { const x = rowState(p, r); if (x.have && !x.old) { if (!reuse.includes(x.have)) reuse.push(x.have); return; }
      if (x.stop) return; if (x.have) { if (!renew.includes(x.have)) renew.push(x.have); return; }
      cand.push({ n: p.n, sec: p.sec, req: { who: { sec: p.sec, n: p.n }, course: r.course, unit: r.unit, scope: r.scope, scopeName: nameOfScope(r.course, r.unit, r.scope), kind: r.kind, parts: 0, cut: [], second: x.second ? secondW(r.unit, x.rscore) : null } }); }));
    else if (M.mode === 'score') { const S = M.sc; if (!S.done) sitUnder(S.course, S.unit, S.cutoff).filter(scOn).forEach(r => cand.push({ n: r.n, sec: r.sec,
      req: { who: { sec: r.sec, n: r.n }, course: S.course, unit: S.unit, scope: '', kind: 'retake', parts: 0, cut: [], second: r.retook ? secondW(S.unit, r.rscore) : null } })); }
    else M.ret.forEach((R, n) => { if (!R.on || !R.r.ok || R.unit == null) return; const K = retOf(n); if (K.live) return;
      cand.push({ n, sec: M.rs, req: { who: { sec: M.rs, n }, course: M.course, unit: R.unit, scope: '', kind: 'retake', parts: 0, cut: [], second: K.retook ? secondW(R.unit, K.rscore) : null } }); });
    cand.splice(0, cand.length, ...cand.filter(c => !sitRetakeBarred(c.req)));   // and nothing sitMake would refuse is counted on a button (a list read before newer numbers came in)
    return { cand, reuse, renew };
  }
  function foot() {
    if (M.mode === 'score' && M.sc.done) return '<button class="pill" id="skPT">Print tickets</button><button class="pill" id="skPR">Print report</button><button class="pill pale" id="mCancel">Done</button>';
    const P = plan(), n = P.cand.reduce((a, c) => a + (c.req.parts || 1), 0) + P.renew.length, re = P.reuse.length, bl = M.mode === 'student' ? blocked() : [], br = M.mode === 'student' ? barred() : [];
    const w = M.mode === 'score' ? 'retake ticket' : 'ticket';
    return `<button class="pill" id="skGoP" ${(n || re) && !bl.length ? '' : 'disabled'}>${n ? `Make and print ${plural(n + re, w)}` : re ? `Print ${plural(re, 'ticket')}` : `Make and print`}</button><button class="pill pale" id="skGo" ${n && !bl.length ? '' : 'disabled'}>Make ${plural(n, w)}</button>${M.mode === 'score' && cat && M.sc.unit != null ? '<button class="pill toggle" id="skPR" title="Everyone under the cutoff, as things stand: no codes, no time settings">Print report</button>' : ''}<button class="pill pale" id="mCancel">Cancel</button>${br.length || bl.length ? `<span class="skBlocked" role="status">${esc([br.length ? namesOf(br) + ' not cleared: no retake ticket' : '', bl.length ? namesOf(bl) + ' already retook' : ''].filter(Boolean).join(' · '))}</span>` : ''}`;
  }
  function paint(focus) {
    m.innerHTML = `<div class="panel skPanel"><header><h2>Make tickets</h2><button id="mClose" aria-label="Close">×</button></header><div class="body one skBody">
      <div class="seg skModes" role="tablist">${[['class', 'For the class'], ['student', 'For a student'], ['retake', 'Retakes'], ['score', 'Retakes by score']].map(([k, w]) => `<button type="button" data-skm="${k}" role="tab" aria-selected="${M.mode === k}" class="${M.mode === k ? 'on' : ''}">${w}</button>`).join('')}</div>
      ${cat && !sitConnected() ? `<p class="ghint">Not connected: the site's list of tests of ${esc(fmtDate(localDay(cat.at)))}.</p>` : ''}
      ${body()}</div><div class="skFoot">${foot()}</div></div>`;
    wire(); if (focus) { const f = m.querySelector(focus); if (f) { try { f.focus({ preventScroll: true }); } catch (e) {} } }
  }
  // the search list alone (the box keeps the cursor and what was typed)
  function paintFound() { const el = $('#skFound'); if (!el) return; el.innerHTML = foundHtml(); el.querySelectorAll('[data-skf]').forEach(b => { b.onmousedown = e => e.preventDefault(); b.onclick = () => take(+b.dataset.skf); }); }
  function take(i) { const w = (M.found || [])[i]; if (!w) return; addPick(w); M.q = ''; M.sel = 0; paint(coarse() ? null : '#skFind'); }
  /* One press: the tickets made, sent, and (Make and print) at the printer. Nothing is printed for a ticket the site does not hold yet: its
     code would not work. With no connection at all the strips print and the tickets wait for a tickets file, as before. A student on the
     sheet whom the retake rule does not clear gets no retake ticket (plan() leaves it out, sitMake would refuse it): the others' are
     made, and the message after names who got none. */
  async function go(print) {
    if (M.busy) return; const { cand, reuse, renew } = plan();
    if (M.mode === 'student' && blocked().length) return;
    if (!cand.length && !reuse.length && !renew.length) { paint(); return; }
    const out = M.mode === 'student' ? barred() : [], outW = out.length ? ` ${esc(namesOf(out))}: not cleared, no retake ticket.` : '';
    M.busy = true; m.querySelectorAll('.skFoot button').forEach(b => { b.disabled = true; });
    let w0 = print ? sitPrintWindow() : null;   // at the press, before any wait on the site
    try {
      const S = M.sc; const had = M.mode === 'score' ? sitUnder(S.course, S.unit, S.cutoff).filter(r => r.has).length : 0;
      const made = cand.length ? await sitMake(cand.map(c => c.req)) : []; if (M.mode === 'score') { X.cutoff = S.cutoff; save(); }
      if (M.mode !== 'score') { close(); if (M.mode !== 'student' && view.mode === 'tests') view.xv = 'tickets'; render(); }
      const toSend = made.concat(reuse.filter(t => t.state === 'made')); const sent = sitConnected() && toSend.length ? await sitSend(toSend) : null;
      const renewed = []; for (const t of renew) { const ch = await sitReprint(t); if (ch) renewed.push(...ch.map(c => c.to)); }   // an old ticket: a new code, the old one void (here and on the site)
      const live = made.concat(renewed).map(sitNow).filter(Boolean).concat(reuse.filter(sitLive)); const waiting = live.filter(t => t.state === 'made');
      if (M.mode === 'score') { S.done = { course: S.course, unit: S.unit, made: made.length, had, waiting: waiting.length, who: cand.map(c => c.sec + '\u0001' + c.n) }; render(); paint(); }
      const held = sitConnected() && waiting.length > 0;   // the site was asked and does not hold them all
      if (print && !held && live.length) { sitPrint(live, M.mode === 'class' && M.cls.size === 1 ? state.sections[[...M.cls][0]].label : 'tickets', w0); w0 = null; }
      if (print && held) toast(`${sent && sent.said ? sent.said + ' ' : ''}<b>Nothing was printed</b>: a code works once the site has it.${outW}`, true, 12000);
      else if (!(sent && sent.left)) { const nm = made.length + renewed.length; toast((nm ? `${plural(nm, M.mode === 'score' ? 'retake ticket' : 'ticket')} made${sitConnected() ? '' : ': they wait here until they are sent or saved as a file'}.${print || M.mode === 'score' ? '' : ` Print ${nm === 1 ? 'it' : 'them'} from Tickets.`}` : `Printing ${plural(reuse.length, 'ticket')} again.`) + outW, false, out.length ? 9000 : print ? 4000 : 6000); }
    } catch (e) { console.error('Tally: could not make the tickets', e); toast('The tickets could not be made. Nothing was printed; try again.', true, 8000); M.busy = false; if (!m.classList.contains('hidden') && m.querySelector('.skPanel')) paint(); }
    finally { M.busy = false; sitPrintShut(w0); }
  }
  function wire() {
    m._cancel = close; $('#mClose').onclick = close; const mc = $('#mCancel'); if (mc) mc.onclick = () => { const was = M.mode === 'score' && M.sc.done; close(); if (was && view.mode === 'tests') { view.xv = 'tickets'; render(); } }; m.onclick = e => { if (e.target === m) close(); };
    const on = (sel, ev, fn) => m.querySelectorAll(sel).forEach(b => b[ev] = e => fn(b, e));
    on('[data-skm]', 'onclick', b => { M.mode = b.dataset.skm; M.sc.done = null; paint(M.mode === 'student' && !coarse() ? '#skFind' : null); });
    // the stop's way on: newer numbers. The sheet stays as it is and reads them the moment they are in (sitSheetFresh, from importFiles)
    on('[data-skimp]', 'onclick', () => $('#file').click());
    on('[data-skfix]', 'onclick', b => { const p = M.picks[+b.dataset.skfix]; if (!p) return; const sec = state.sections[p.sec], f = findStudent(sec, p.n); close(); openFixer(sec, f.row ? f.row.display : p.n); });   // matched there, the next Ticket for them is judged by their IXL
    // For a student
    on('#skFind', 'oninput', b => { M.q = b.value; M.sel = 0; paintFound(); });
    on('#skFind', 'onkeydown', (b, e) => { const F = M.found || [];
      if (e.key === 'ArrowDown' && F.length) { e.preventDefault(); M.sel = (M.sel + 1) % F.length; paintFound(); } else if (e.key === 'ArrowUp' && F.length) { e.preventDefault(); M.sel = (M.sel + F.length - 1) % F.length; paintFound(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (M.q.trim()) take(M.sel); else { const g = $('#skGoP'); if (g && !g.disabled) g.click(); } }
      else if (e.key === 'Escape' && M.q) { e.preventDefault(); e.stopPropagation(); M.q = ''; b.value = ''; paintFound(); } });
    m.querySelectorAll('#skFound [data-skf]').forEach(b => { b.onmousedown = e => e.preventDefault(); b.onclick = () => take(+b.dataset.skf); });
    const at = b => (b.dataset.skrk || b.dataset.skru || b.dataset.skrs || b.dataset.skrx).split('.').map(Number);
    on('[data-skpx]', 'onclick', b => { M.picks.splice(+b.dataset.skpx, 1); paint(coarse() ? null : '#skFind'); });
    on('[data-skpadd]', 'onclick', b => { const p = M.picks[+b.dataset.skpadd]; p.rows.push(nextRow(p)); p.over = false; paint(); });   // a tick was for the tests then on the card
    on('[data-skov]', 'onchange', b => { M.picks[+b.dataset.skov].over = b.checked; paint(b.checked ? '#skGoP' : `[data-skov="${b.dataset.skov}"]`); });
    on('[data-skrk]', 'onchange', b => { const [i, j] = at(b); M.picks[i].rows[j].kind = b.value; M.picks[i].over = false; paint(`[data-skrk="${b.dataset.skrk}"]`); });
    on('[data-skru]', 'onchange', b => { const [i, j] = at(b), r = M.picks[i].rows[j], [c, u] = b.value.split('|'); r.course = c; r.unit = +u; r.scope = ''; M.picks[i].over = false; paint(`[data-skru="${b.dataset.skru}"]`); });
    on('[data-skrs]', 'onchange', b => { const [i, j] = at(b); M.picks[i].rows[j].scope = b.value; M.picks[i].over = false; paint(`[data-skrs="${b.dataset.skrs}"]`); });
    on('[data-skrx]', 'onclick', b => { const [i, j] = at(b); M.picks[i].rows.splice(j, 1); M.picks[i].over = false; paint(); });
    // Retakes by score
    on('[data-sksc]', 'onclick', b => { M.sc.course = b.dataset.sksc; M.sc.unit = scoreUnit(M.sc.course); M.sc.tick.clear(); paint(); });
    on('#skSU', 'onchange', b => { M.sc.unit = +b.value; M.sc.tick.clear(); paint(); });
    on('#skCut', 'onchange', b => { const v = Math.round(+b.value); if (v === M.sc.cutoff) return; if (!(v >= 1 && v <= 100)) { toast('A percent from 1 to 100.', true); setTimeout(paint, 0); return; } M.sc.cutoff = v; setTimeout(paint, 0); });   // later: a change fired by the blur of a field being replaced must not repaint inside that repaint
    on('#skCut', 'onkeydown', (b, e) => { if (e.key === 'Enter') { e.preventDefault(); b.blur(); } });
    on('[data-skcv]', 'onclick', b => { M.sc.cutoff = +b.dataset.skcv; paint(); });
    on('[data-skst]', 'onchange', b => { const r = M.scRows[+b.dataset.skst]; if (r) M.sc.tick.set(scKey(r), b.checked && r.r.ok); paint(); });
    on('#skPT', 'onclick', () => { const D = M.sc.done; const who = new Set(D.who); sitPrint(sitAll().filter(t => sitLive(t) && t.kind === 'retake' && t.course === D.course && t.unit === D.unit && !t.scope && who.has((w => w.sec + '\u0001' + w.n)(sitStudent(t) || t.student))), 'retakes'); });
    on('#skPR', 'onclick', () => { const D = M.sc.done; sitPrintReport(sitReportData(D ? D.course : M.sc.course, D ? D.unit : M.sc.unit, M.sc.cutoff)); });   // as things stand: before Make or after
    on('#skTickAll', 'onclick', () => { const rows = sitUnder(M.sc.course, M.sc.unit, M.sc.cutoff).filter(r => !r.has && r.r.ok), group = rows.filter(r => !r.retook);
      if (group.every(scOn)) rows.forEach(r => M.sc.tick.set(scKey(r), false)); else group.forEach(r => M.sc.tick.set(scKey(r), true)); paint(); });
    // For the class, and the retake list
    on('[data-skc]', 'onclick', b => { M.course = b.dataset.skc; M.unit = firstUnit(M.course); M.scope = ''; M.parts = 0; M.cut = null; loadRet(); paint(); });
    on('[data-skcl]', 'onclick', b => { const k = b.dataset.skcl; if (M.cls.has(k)) { if (M.cls.size > 1) M.cls.delete(k); } else M.cls.add(k); paint(`[data-skcl="${CSS.escape(k)}"]`); });
    on('#skRetCls', 'onchange', b => { M.rs = b.value; M.course = sitCourseOf(state.sections[M.rs]); M.unit = firstUnit(M.course); M.scope = ''; M.parts = 0; M.cut = null; loadRet(); paint('#skRetCls'); });
    on('#skUnit', 'onchange', b => { M.unit = +b.value; M.scope = ''; M.cut = null; paint(); });
    on('#skScope', 'onchange', b => { M.scope = b.value; if (M.scope) M.parts = 0; paint(); });
    on('[data-skk]', 'onclick', b => { M.kind = b.dataset.skk; paint(); });
    on('[data-skp]', 'onclick', b => { M.parts = +b.dataset.skp; M.cut = null; paint(); });
    on('[data-skcut]', 'onchange', b => { const k = +b.dataset.skcut, v = +b.value, c = M.cut.slice(); c[k] = v; if (EX().cutOk(c, M.parts, sitUnit(M.course, M.unit).sections.length)) M.cut = c; else toast('Each part needs at least one section.', true); paint(); });
    on('[data-skon]', 'onchange', b => { const w = flat()[+b.dataset.skon]; if (!w) return; if (b.checked) M.off.delete(offKey(w)); else M.off.add(offKey(w)); paint(`[data-skon="${b.dataset.skon}"]`); });
    on('[data-skrt]', 'onchange', b => { const R = M.ret.get(studs[+b.dataset.skrt]); R.on = b.checked && R.r.ok; paint(); });
    on('[data-skrtu]', 'onchange', b => { M.ret.get(studs[+b.dataset.skrtu]).unit = +b.value; paint(`[data-skrtu="${b.dataset.skrtu}"]`); });
    on('#skGo', 'onclick', () => go(false)); on('#skGoP', 'onclick', () => go(true));
  }
  if (preset && preset.who) addPick(preset.who);
  paint();
  if (sitConnected() && (!cat || Date.now() - Date.parse(cat.at) > 60000)) sitCatalog(true).then(() => { if (!m.classList.contains('hidden') && m.querySelector('.skPanel')) { const had = !!cat; cat = sitS().catalog; if (!had && cat) { M.unit = firstUnit(M.course); M.sc.unit = scoreUnit(M.sc.course); M.picks.forEach(p => { p.rows = [sitPropose(state.sections[p.sec], p.n)]; }); loadRet(); }
    const typing = document.activeElement && document.activeElement.closest && document.activeElement.closest('#modal') && /INPUT|SELECT/.test(document.activeElement.tagName);   // a fresher list never repaints under a box being used
    if (!had) paint(M.mode === 'student' && !coarse() ? '#skFind' : null); else if (!typing) paint(); } });
}

/* ---------------------------------------------------------------- Live: the site's board with names, and one student pulled up to watch */
/* 18 Dec 2026 (Croix: "I find it difficult to pull up a student who is currently testing to watch them."). Until then Live opened only
   from inside a class (class, Tests, Live) though the room is one room whatever the class, and a row was all there was of a student.
   - The room is one press from anywhere: the rail's Tests (every class at once: Live and Tickets), which counts who is at a test now.
     Tally looks at the board by itself while tickets are out (sitQuiet), so the count, the finder ("Watch" beside a student who is
     testing) and a student's page know without Live being open.
   - WATCH: a row pressed (or a student chosen in the finder, or Watch on their page) is pulled up over the list: the question they
     are on, how many are answered and flagged, the time left, the times and the time away, when the site last heard from the
     device, every question with the time Tally saw them spend on it, and Hold, five more minutes and the rest of the row's actions.
     With one student testing, that student is pulled up without a press.
   The board says where a student is, never what they answered: the answers are in the record, once the test is turned in. */
const SIT_STW = { new: 'Not started', open: 'Working', held: 'Held', kept: 'Kept', finished: 'Finished', sealed: 'Turned in' };
const SIT_LOOKW = { time: 'out of time', away: 'away', idle: 'idle', net: 'network', late: 'from an earlier sitting' };
const sitInUse = () => sitConnected() || !!sitS().catalog || sitAll().length > 0;   // a Tally that never gave a test on the site shows none of this
const sitHub = () => view.mode === 'tests' && !!view.hub;
const sitGoing = r => r.status === 'open' || r.status === 'held';
const sitRowWho = r => { const t = (r.tid && sitTicket(r.tid)) || null; const w = t ? (sitStudent(t) || t.student) : null; return { t, w }; };
const sitRowLine = (r, t) => t ? EX().ticketLine(t, t.scopeName) : r.course ? EX().ticketLine({ course: r.course, unit: r.unit, scope: r.scope, kind: r.kind, part: r.part, parts: r.parts }, r.name) : (r.name || '');
const sitQ = r => typeof r.cur === 'number' ? r.cur : r.front;
const sitMins = v => v == null ? '' : v <= 0 ? '0 min' : Math.ceil(v / 60) + ' min';
const sitBoardFresh = () => !!sitBoardNow && Date.now() - sitBoardAt < 120000;
// the room as Tally last saw it (in the last two minutes): who is at a test, and how many of them want a look
function sitRoom() { const B = sitBoardFresh() ? sitBoardNow : null; const go = B ? B.rows.filter(sitGoing) : []; return { B, room: B ? B.room : null, going: go.length, look: go.filter(r => r.look.length).length }; }
// the test a student is at now (working or held), as the board last showed it, or null
function sitRowOf(secKey, n) { if (!sitBoardFresh()) return null; return sitBoardNow.rows.find(r => sitGoing(r) && (w => !!w && w.sec === secKey && w.n === n)(sitRowWho(r).w)) || null; }
const sitRowWords = r => r.status === 'new' ? 'Not started' : `Question ${sitQ(r) ?? '?'} of ${r.total ?? '?'}${sitGoing(r) && r.left != null ? ` · ${sitMins(r.left)} left` : ''}`;
// a watch names its row by the ticket and by the test: a waiting ticket has no test yet, and a locked row loses its ticket at 4:15
const sitWatchOf = r => ({ id: r.id || null, tid: r.tid || null });
const sitWatched = (r, W) => !!W && ((!!W.tid && r.tid === W.tid) || (!!W.id && r.id === W.id));
function sitOpenHub(xv, watch) { nav(() => { const R = sitRoom(); view = { mode: 'tests', unit: null, hub: true, xv: xv || (R.going || R.room ? 'live' : 'tickets') }; if (watch) view.watch = watch; noticesOpen = false; render(); }); }
function sitWatchStudent(secKey, n) { const r = sitRowOf(secKey, n); if (!r) { toast('Not at a test just now.', false, 3000); return; } const m = $('#modal'); if (!m.classList.contains('hidden') && m._cancel) m._cancel(); sitOpenHub('live', sitWatchOf(r)); }

/* What Tally saw of a test while it looked: each stretch on a question, from the board read every few seconds. The board says where a
   student is, not where they were, so the times begin when Tally first saw the test. In memory only. */
const sitTrail = new Map();
function sitTrailLearn(B) { const now = Date.now(), news = [];
  B.rows.forEach(r => { if (!r.id) return; let T = sitTrail.get(r.id); const last = T && T.steps[T.steps.length - 1];
    if (!sitGoing(r)) { if (last && !last.end) last.end = now; return; }
    if (!T) { T = { since: now, steps: [], away: r.away || 0, time: r.look.includes('time') }; sitTrail.set(r.id, T); }   // what was already so when Tally first saw the test is not news
    else { if ((r.away || 0) > T.away) news.push({ r, what: 'away' }); if (r.look.includes('time') && !T.time) news.push({ r, what: 'time' }); T.away = Math.max(T.away, r.away || 0); T.time = r.look.includes('time'); }
    if (r.status !== 'open') { if (last && !last.end) last.end = now; return; }   // held: the clock on the question stops
    const q = sitQ(r); if (last && !last.end && last.q === q) return; if (last && !last.end) last.end = now;
    T.steps.push({ q, at: now, end: null }); if (T.steps.length > 600) T.steps.splice(0, 100); });
  if (sitTrail.size > 400) [...sitTrail.keys()].slice(0, 100).forEach(k => sitTrail.delete(k));
  if (news.length) sitSay(news); }
/* A student leaves the test, or runs out of time, while he is somewhere else in Tally: said once, with the way to them. Not on Live
   (the row and the card show it), not on a screen turned toward students (the Board, Show student), not behind the privacy screen. */
function sitSay(news) {
  if ((view.mode === 'tests' && view.xv === 'live') || ['lbMode', 'showMode', 'veiled'].some(c => document.body.classList.contains(c))) return;
  const e = news[news.length - 1], { w } = sitRowWho(e.r); const who = w ? (sitMasked() ? mask(w.n) : niceName(w.n)) : (e.r.tag || 'A student');
  toast(`<b>${esc(who)}</b> ${e.what === 'away' ? `left the test${e.r.away > 1 ? ` (${e.r.away} times)` : ''}` : 'is out of time'}${news.length > 1 ? ` · ${news.length - 1} more` : ''} <button class="tundo" id="skSayW">Watch</button>`, true, 10000);
  const b = $('#skSayW'); if (b) b.onclick = () => { $('#toast').classList.remove('show'); sitOpenHub('live', sitWatchOf(e.r)); };
}
// by question: the milliseconds of its finished stretches, how many times it was come to, and when the stretch now going began (or null)
function sitTrailOf(id) { const T = id && sitTrail.get(id), by = new Map(); if (!T) return { since: null, by };
  T.steps.forEach(x => { const e = by.get(x.q) || { ms: 0, n: 0, on: null }; e.n++; if (x.end) e.ms += x.end - x.at; else e.on = x.at; by.set(x.q, e); }); return { since: T.since, by }; }

/* The room, quietly: one look at the board a minute while tickets are out, every ten seconds while a sitting is open or a test is going,
   only with the window in view, and never while Live is open (it asks every five seconds itself). A Tally with no ticket out asks
   nothing, as before. What it learns: who started (their ticket is Used), kept tests, the rail's count, the finder's Watch. */
let sitQuietTimer = null, sitQuietBusy = false, sitQuietNext = 0;
async function sitQuiet(now) {   // now: look without waiting for the minute (never without a ticket out)
  if (!state || sitQuietBusy || sitBoardBusy || state.board || document.visibilityState !== 'visible' || !sitConnected() || !examCan()) return;   // !state: a locked Tally waiting for its passphrase (19 Dec 2026)
  if (view.mode === 'tests' && view.xv === 'live') return;
  const R = sitBoardNow; const active = !!R && Date.now() - sitBoardAt < 180000 && (!!R.room || R.rows.some(sitGoing));
  if ((now !== true && (Date.now() < sitQuietNext || Date.now() - sitBoardAt < (active ? 10000 : 60000) - 500)) || !sitAwaited()) { if (!sitBoardFresh()) { sitRailBadge(); sitLiveLine(); } return; }
  sitQuietBusy = true;
  try { const r = await sitCall('GET', '/api/tally/board');
    if (r.ok && r.j) { sitBoardNow = EX().readBoard(r.j); sitBoardAt = Date.now(); sitBoardErr = null; sitBoardLearn(sitBoardNow); sitTrailLearn(sitBoardNow); sitQuietNext = 0; }
    else sitQuietNext = Date.now() + (r.pass ? 5 * 60000 : 60000);   // refused a pass (off, unproven, the hour's passes used): five minutes; the site not reached: one
    sitRailBadge(); sitLiveLine(); sitRecords(false); }
  finally { sitQuietBusy = false; }
}
function sitQuietStart() { if (!sitQuietTimer) sitQuietTimer = setInterval(sitQuiet, 10000); setTimeout(sitQuiet, 1500); }
try { sitQuietStart(); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(sitQuiet, 300); }); } catch (e) {}
// the rail's count of who is at a test (coral when one of them wants a look); set in place, so a page being used is never redrawn for it
function sitRailBadge() { const b = $('#btnTests'); if (!b) return; const R = sitRoom(); let n = b.querySelector('.n');
  if (!R.going) { if (n) n.remove(); b.title = 'Tests: the room and the tickets, every class'; return; }
  if (!n) { n = document.createElement('span'); b.appendChild(n); } n.className = 'n ' + (R.look ? 'look' : 'calm'); n.textContent = R.going; b.title = `${plural(R.going, 'student')} testing${R.look ? ` · ${R.look} to look at` : ''}`; }
// a student's page says so while they are at a test (students.js draws #pLive; this keeps its words current)
function sitLiveLineHtml(secKey, n) { const r = sitRowOf(secKey, n); if (!r) return ''; const { t } = sitRowWho(r);
  return `<span class="skDot ${r.look.length ? 'look' : ''}" aria-hidden="true"></span><span><b>${r.status === 'held' ? 'Held' : 'Testing now'}</b> · ${esc(sitRowLine(r, t))} · ${esc(sitRowWords(r))}${r.look.length ? ` · <em>${esc(r.look.map(x => SIT_LOOKW[x]).join(', '))}</em>` : ''}</span><button class="pill small" id="pWatch">Watch</button>`; }
function sitLiveLine() { const el = $('#pLive'); if (!el || view.mode !== 'student' || !view.stu) return; const h = sitMasked() ? '' : sitLiveLineHtml(view.stu.key, view.stu.name); el.innerHTML = h; el.classList.toggle('hidden', !h);
  const b = $('#pWatch'); if (b) b.onclick = () => sitWatchStudent(view.stu.key, view.stu.name); }

function renderLive(s) {
  $('#gridwrap').innerHTML = `<div class="grades xt xk"><div class="xtTop">${sitHub() ? '' : '<h2 class="xtTitle">Live</h2>'}<div class="xtTopR">${sitHub() ? '' : sitBarHtml()}${xtStatusHtml()}</div></div><div id="skLive"></div></div>`;
  const cb = $('#gridwrap #xtConnBtn'); if (cb) cb.onclick = () => { view = { mode: 'tests', unit: null, xv: 'results', connect: true }; render(); };
  sitPaintLive(); if (sitConnected()) sitBoardStart();
}
let sitLiveQ = '';   // the list's own filter: a name or a tag
/* WATCH'S ANSWERS (19 Dec 2026). Croix, asked whether Watch should show what the student has put (the board only says where they
   are): "yes I want live answers in watch." While a student's card is open and their test still holds its answers (going, held,
   kept, or handed in and not locked yet), Tally asks the site for that one test (GET /api/tally/watch?id=: the pass and the
   test's id, which the board gave it; no name, no tag, no ticket) and shows each reached question with what it holds and what
   the judge says of it. No right answer comes with it: that is in the record, after the hand-in, as before.
   - In memory only, for the one student pulled up, and dropped when the card closes or another student is pulled up: the lasting
     copy is the record. Nothing of it is in a save, in the Board file or on any other screen.
   - Asked when the card is first painted and then with the board (every 5 s while Live is open), never more than once in 4 s.
   - A site that does not have the address yet (404 "no route": the site's side waits for Croix's word to go out) is not asked
     again for ten minutes, and the card is exactly as it was before this.
   - The site out of reach: what was read last stays, with its time on it once it is older than 20 s. */
const sitAnsOf = r => sitAns && r && r.id && sitAns.id === r.id ? sitAns.data : null;
const sitAnsRow = () => { const W = view.watch, B = sitBoardNow; return W && B && view.mode === 'tests' && view.xv === 'live' ? B.rows.find(x => sitWatched(x, W)) || null : null; };
async function sitAnsAsk(now) {   // now: without waiting out the 4 s (a suite; the board's own tick never needs it)
  const r = sitAnsRow();
  if (!r || !r.id || !['open', 'held', 'kept', 'finished'].includes(r.status)) { sitAns = null; sitAnsM.sig = ''; sitAnsM.tryId = null; return; }   // no card (or a locked test): nothing is held, and the next card asks at once
  if (sitAns && sitAns.id !== r.id) { sitAns = null; sitAnsM.sig = ''; }   // another student's is never shown under this one
  if (sitAnsM.busy || !sitConnected() || Date.now() - sitAnsM.no < 600000 || (!now && sitAnsM.tryId === r.id && Date.now() - sitAnsM.tryAt < 4000)) return;
  sitAnsM.busy = true; sitAnsM.tryId = r.id; sitAnsM.tryAt = Date.now(); const wasOld = !!sitAns && Date.now() - sitAns.at > 20000;   // the card says "Answers from …" just now
  try { const a = await sitCall('GET', '/api/tally/watch?id=' + r.id);
    if (a.ok && a.j) { const d = EX().readWatch(a.j); if (d.id === r.id) sitAns = d.sealed ? null : { id: r.id, at: Date.now(), data: d }; }
    else if (a.status === 404 && a.j && a.j.error === 'no route') { sitAnsM.no = Date.now(); sitAns = null; }
    else if (a.status === 404 || a.status === 400) sitAns = null;   // no such test any more
  } finally { sitAnsM.busy = false; }
  const still = sitAnsRow();
  if (still && still.id && still.id !== r.id) { sitAns = null; sitAnsM.sig = ''; return sitAnsAsk(now); }   // another student was pulled up while the site answered: theirs is asked for at once
  const sig = sitAns ? sitAns.id + '|' + JSON.stringify(sitAns.data.questions) : '';
  const fresh = !!sitAns && Date.now() - sitAns.at <= 20000;
  if (sig !== sitAnsM.sig || (wasOld && fresh)) { sitAnsM.sig = sig; if (still && still.id === r.id) sitPaintLive(); }   // painted again only when what it holds has changed (or is no longer old)
}
function sitWatchHtml(r) {
  const H = sitMasked(), { t, w } = sitRowWho(r); const sec = w && state.sections[w.sec]; const going = sitGoing(r), q = sitQ(r), tot = r.total || 0;
  const name = w ? (H ? mask(w.n) : sitFullName(sec || w.sec, w.n)) : (r.tag || 'No tag'); const TR = sitTrailOf(r.id);
  const skew = sitBoardNow && sitBoardNow.now ? sitBoardNow.now - sitBoardAt : 0;   // the site's clock less this one's, when the board was read
  const stat = (k, v, sub, cls) => `<div class="${cls || ''}"><small>${k}</small><b>${v}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;
  const leftNow = r.left == null ? null : r.status === 'open' ? Math.max(0, r.left - (Date.now() - sitBoardAt) / 1000) : r.left;
  const leftW = leftNow == null ? '' : leftNow < 300 ? EX().clock(leftNow) : sitMins(leftNow);
  const rec = !going && r.tid ? examAll().find(x => x.e.sum && (x.e.sum.ticket === r.tid || (x.e.sum.tids || []).includes(r.tid))) : null;
  const AN = sitAnsOf(r), QA = new Map(AN ? AN.questions.map(Q => [Q.q, Q]) : []);   // what they have put, question by question (the site's watch), or nothing
  const stats = r.status === 'new' ? '' : `<div class="skWStats">
    ${stat(going ? 'Question' : 'Reached', `${(going ? q : r.front) ?? '?'}<i>of ${tot || '?'}</i>`)}
    ${stat('Answered', `${r.answered ?? 0}`, r.flagged ? `${r.flagged} flagged` : '')}
    ${AN && AN.questions.some(Q => Q.v != null) ? stat('Points', `${AN.right}<i>of ${AN.answered}</i>`, 'so far') : ''}
    ${r.points != null && r.of ? stat('Score', `${Math.round(r.points / r.of * 100)}%`, `${+r.points.toFixed(2)} of ${r.of}`) : ['open', 'held', 'kept'].includes(r.status) ? stat('Time left', `<span ${r.status === 'open' && leftNow != null && leftNow < 300 ? `data-skleft="${Date.now() + leftNow * 1000}"` : ''}>${esc(leftW)}</span>`, '', r.look.includes('time') ? 'bad' : '') : ''}
    ${stat('Away', `${r.away ?? 0}`, r.awaySec ? `${esc(EX().clock(r.awaySec))} in all` : '', r.away ? 'bad' : '')}
    ${going && r.seen != null ? stat('Last heard', `<span data-skage="${r.seen - skew}">${esc(sitAgo(Date.now() - (r.seen - skew)))}</span>`, esc(r.net || ''), r.look.includes('idle') ? 'bad' : '') : ''}</div>`;
  const cells = tot && r.status !== 'new' ? `<div class="skWTrack" role="img" aria-label="Question ${q ?? '?'} of ${tot}, ${r.front ?? 0} reached">${Array.from({ length: tot }, (_, i) => { const n = i + 1, e = TR.by.get(n); const run = e && e.on != null && n === q && r.status === 'open';
    const V = QA.get(n), vc = V && V.v && V.v !== 'blank' ? ' v-' + V.v : '';
    return `<i class="${n === q && going ? 'cur' : n <= (r.front || 0) ? 'seen' : ''}${vc}"><b>${n}</b>${e ? `<span ${run ? `data-skrun="${e.on - e.ms}"` : ''}>${esc(EX().clock(Math.round((e.ms + (run ? Date.now() - e.on : 0)) / 1000)))}</span>` : ''}</i>`; }).join('')}</div>${TR.since ? `<p class="ghint skWSince">Timed since ${esc(EX().hm(TR.since))}</p>` : ''}` : '';
  // each reached question with what it holds and the judge's word on it; a question still being answered says nothing of its blanks
  const ans = AN && AN.questions.length ? `<ol class="skWAns" aria-label="Answers">${AN.questions.map(Q => Q.parts.map((p, i) => `<li class="${Q.q === q && going ? 'cur' : ''}"${p.changes > 1 ? ` title="Saved ${p.changes} times with another value"` : ''}><b>${Q.q}${esc(p.label)}</b>${p.blank ? '<span class="skWTyped none">nothing yet</span>' : `<span class="xtTyped skWTyped" title="${esc(p.text)}">${esc(p.text)}</span>`}${p.v == null || (p.blank && Q.q >= (r.front || 0)) ? '' : xtVerdict(p.v, p.almost)}${i === 0 && Q.flag ? '<span class="xtChip info">Flagged</span>' : ''}</li>`).join('')).join('')}</ol>${Date.now() - sitAns.at > 20000 ? `<p class="ghint skWSince">Answers from ${esc(EX().hm(sitAns.at))}</p>` : ''}` : '';
  const main = !r.id ? '' : r.status === 'open' ? `<button class="pill small" data-skwa="hold">Hold</button><button class="pill small pale" data-skwa="time5">5 more minutes</button>` : r.status === 'held' ? `<button class="pill small" data-skwa="resume">Resume</button><button class="pill small pale" data-skwa="time5">5 more minutes</button>` : r.status === 'kept' ? `<button class="pill small pale" data-skwa="final">Make final</button>` : '';
  return `<section class="gsec skWatch ${r.look.length ? 'look' : ''}" id="skWatch"><div class="skWHead"><div class="skWWho">${w && !H ? `<button class="skWName" id="skWProf" title="Open their page">${esc(name)}</button>` : `<b class="skWName">${esc(name)}</b>`}<small>${esc([w ? r.tag || (t && t.tag) || '' : '', sec ? labShort(sec.label) : ''].filter(Boolean).join(' · '))}</small><span class="skState st-${r.status}">${esc(SIT_STW[r.status])}</span>${r.keep ? '<small class="xtHow">keep</small>' : ''}${r.look.length ? `<span class="skLook">${esc(r.look.map(x => SIT_LOOKW[x]).join(', '))}</span>` : ''}</div>
      <div class="skWBtns">${main}${r.id && ['open', 'held', 'kept'].includes(r.status) ? '<button class="linkbtn" data-skwa="more">More</button>' : ''}${rec ? `<button class="pill small pale" data-skwa="rec">See the test</button>` : ''}<button class="skWX" id="skWX" aria-label="Stop watching">${ico('x')}</button></div></div>
    <p class="skWLine">${esc(sitRowLine(r, t))}</p>${stats}${cells}${ans}</section>`;
}
const sitAgo = ms => { const s = Math.max(0, Math.round(ms / 1000)); return s < 90 ? s + ' s ago' : Math.round(s / 60) + ' min ago'; };
function sitPaintLive() {
  const el = $('#skLive'); if (!el) return; const B = sitBoardNow; const H = sitMasked();
  if (!sitConnected()) { el.innerHTML = `<p class="ghint">Connect to the site to see the room.</p>`; return; }
  if (!B) { el.innerHTML = sitBoardErr ? `<div class="notice"><span>${ico('warn')}</span><span>${esc(SIT_PASSW[sitBoardErr] || 'Tally couldn\'t reach the site.')} It tries again every few seconds.</span></div>` : `<p class="xtProg"><span class="xtSpin" aria-hidden="true"></span>Asking the site…</p>`; return; }
  const keep = (a => a && a.id && el.contains(a) && a.tagName === 'INPUT' ? { id: a.id, s: a.selectionStart, e: a.selectionEnd } : null)(document.activeElement);   // the filter keeps its cursor through a repaint
  const rows = B.rows.slice();
  rows.sort((a, b) => { const A = sitRowWho(a), Bb = sitRowWho(b); return (A.w ? 0 : 1) - (Bb.w ? 0 : 1) || norm(A.w ? A.w.n : a.tag || '').localeCompare(norm(Bb.w ? Bb.w.n : b.tag || '')); });
  const going = rows.filter(sitGoing);
  if (view.watch == null && going.length === 1) view.watch = sitWatchOf(going[0]);   // one student testing: that is who he wants to see
  let W = view.watch ? rows.find(r => sitWatched(r, view.watch)) : null; if (W) view.watch = sitWatchOf(W); else if (view.watch) view.watch = null;
  const cnt = k => rows.filter(r => r.status === k).length; const R = B.room;
  if (rows.length <= 7) sitLiveQ = '';   // the box is gone with the long list: nothing stays filtered out of sight
  const fq = fnorm(sitLiveQ); const hit = r => { if (!fq) return true; const { w } = sitRowWho(r); return fnorm((w && !H ? w.n : '') + ' ' + (r.tag || '')).split(' ').some(x => x.startsWith(fq)) || fnorm((w && !H ? w.n : '') + ' ' + (r.tag || '')).includes(fq); };
  const list = rows.map((r, i) => [r, i]).filter(x => hit(x[0]));
  el.innerHTML = `${sitBoardErr ? `<div class="notice"><span>${ico('warn')}</span><span>The site couldn't be reached just now: this is from ${esc(EX().hm(sitBoardAt))}.</span></div>` : ''}
    <div class="gcards">${R ? `<div class="gcard"><small>Room code</small><b class="skRoom">${esc(H ? '••••' : R.code)}</b><span>${esc(R.label)}${R.ends ? ' · ends ' + esc(EX().hm(R.ends)) : ''}${R.wrap ? ' · wrapping up' : ''}${R.hold ? ' · everyone held' : ''}</span></div>` : '<div class="gcard"><small>Room</small><b>—</b><span>no sitting open</span></div>'}
      <div class="gcard"><small>Working</small><b>${cnt('open')}</b></div><div class="gcard"><small>Held</small><b>${cnt('held')}</b></div><div class="gcard"><small>Finished</small><b>${cnt('finished') + cnt('sealed')}</b></div><div class="gcard"><small>Not started</small><b>${cnt('new')}</b></div></div>
    ${W ? sitWatchHtml(W) : ''}
    ${rows.length ? `<section class="gsec xtTable">${rows.length > 7 ? `<div class="skLiveBar"><input type="search" id="skLiveFind" placeholder="Name or tag" aria-label="Find in the room by name or tag" autocomplete="off" spellcheck="false" value="${esc(sitLiveQ)}"></div>` : ''}<table class="checkTable xtList skLive"><thead><tr><th>Student</th><th>Assessment</th><th class="num">Question</th><th class="num">Time left</th><th class="num">Away</th><th>State</th><th></th></tr></thead><tbody>${list.map(([r, i]) => { const { t, w } = sitRowWho(r);
      const nm = w ? `<span class="nm">${esc(sitName(w))}</span><small class="xtHow">${esc(r.tag || (t && t.tag) || '')}</small>` : `<span class="nm skTagOnly">${esc(r.tag || 'no tag')}</span>`;
      const line = sitRowLine(r, t);
      const q = r.status === 'new' ? '' : `${r.cur != null && typeof r.cur === 'number' ? r.cur : r.front ?? '?'} of ${r.total ?? '?'}`;
      const look = r.look.length ? `<small class="skLook">${esc(r.look.map(x => SIT_LOOKW[x]).join(', '))}</small>` : '';
      const main = !r.id ? '' : r.status === 'open' ? `<button class="pill small pale" data-skact="${i}" data-a="hold">Hold</button>` : r.status === 'held' ? `<button class="pill small" data-skact="${i}" data-a="resume">Resume</button>` : r.status === 'kept' ? `<button class="pill small pale" data-skact="${i}" data-a="final">Make final</button>` : '';
      const sc = r.points != null && r.of ? ` <small class="xtHow">${Math.round(r.points / r.of * 100)}%</small>` : '';
      return `<tr class="${r.look.length ? 'look' : ''} ${W === r ? 'on' : ''}" data-skw="${i}" tabindex="0" aria-selected="${W === r}"><td class="stu">${nm}</td><td>${esc(line)}</td><td class="num">${esc(q)}</td><td class="num ${r.look.includes('time') ? 'away' : ''}">${['open', 'held', 'kept'].includes(r.status) ? esc(sitMins(r.left)) : ''}</td><td class="num ${r.away ? 'away' : ''}">${r.status === 'new' ? '' : r.away ?? 0}</td><td><span class="skState st-${r.status}">${esc(SIT_STW[r.status])}</span>${sc}${r.keep ? ' <small class="xtHow">keep</small>' : ''}${look}</td><td class="skActs1"><span class="skRowBtns">${main}${r.id && ['open', 'held', 'kept'].includes(r.status) ? `<button class="linkbtn" data-skmore="${i}" aria-label="More for ${esc(w ? sitName(w) : r.tag || 'this test')}">More</button>` : ''}</span></td></tr>`; }).join('')}${list.length ? '' : `<tr><td colspan="7" class="ghint">Nobody in the room by that name or tag.</td></tr>`}</tbody></table>
      <p class="ghint">From the site at ${esc(EX().hm(sitBoardAt))}; it refreshes every 5 seconds while this is open.</p></section>` : `<div class="gempty xtEmpty"><h3>Nobody is testing</h3><p>Start a sitting in the cockpit (Tests › Run a test); the room shows here.</p></div>`}`;
  const final = async r => await ask(`Make this kept test final as it stands? Questions never reached earn nothing.`, 'Make final');
  el.querySelectorAll('[data-skact]').forEach(b => b.onclick = async e => { e.stopPropagation(); const r = rows[+b.dataset.skact]; if (b.dataset.a === 'final' && !await final(r)) return; sitRowAct(r, b.dataset.a); });
  el.querySelectorAll('[data-skmore]').forEach(b => b.onclick = e => { e.stopPropagation(); sitRowMore(rows[+b.dataset.skmore]); });
  el.querySelectorAll('tr[data-skw]').forEach(tr => { const pick = () => { const r = rows[+tr.dataset.skw]; view.watch = W === r ? false : sitWatchOf(r); sitPaintLive(); if (view.watch) { const c = $('#skWatch'); if (c && c.scrollIntoView) c.scrollIntoView({ block: 'nearest' }); } };
    tr.onclick = pick; tr.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === tr) { e.preventDefault(); pick(); } }; });
  const f = $('#skLiveFind'); if (f) f.oninput = () => { sitLiveQ = f.value; sitPaintLive(); };
  if (W) { const on = (sel, fn) => el.querySelectorAll('#skWatch ' + sel).forEach(b => b.onclick = fn);
    on('#skWX', () => { view.watch = false; sitPaintLive(); }); on('#skWProf', () => { const { w } = sitRowWho(W); if (w) openProfile(w.sec, w.n); });
    on('[data-skwa]', async e => { const a = e.currentTarget.dataset.skwa; if (a === 'more') return sitRowMore(W); if (a === 'time5') return sitRowAct(W, 'time', 5);
      if (a === 'rec') { const x = examAll().find(x => x.e.sum && (x.e.sum.ticket === W.tid || (x.e.sum.tids || []).includes(W.tid))); if (x && x.sec && state.sections[x.sec]) { state.active = x.sec; view = { mode: 'tests', unit: null, xv: 'results', code: x.code }; render(); } return; }
      if (a === 'final' && !await final(W)) return; sitRowAct(W, a); }); }
  if (keep) { const a = document.getElementById(keep.id); if (a) { try { a.focus({ preventScroll: true }); a.setSelectionRange(keep.s, keep.e); } catch (e) {} } }
  sitRailBadge(); sitAnsAsk();   // the answers of the student pulled up (asked at most once in 4 s; a card closed drops them)
}
// the clocks of the watch tick between two reads of the board: the time on the question now, the time left under five minutes, last heard
setInterval(() => { const c = document.getElementById('skWatch'); if (!c || document.visibilityState !== 'visible') return; const now = Date.now();
  c.querySelectorAll('[data-skrun]').forEach(x => { x.textContent = EX().clock(Math.round((now - +x.dataset.skrun) / 1000)); });
  c.querySelectorAll('[data-skleft]').forEach(x => { x.textContent = EX().clock(Math.max(0, (+x.dataset.skleft - now) / 1000)); });
  c.querySelectorAll('[data-skage]').forEach(x => { x.textContent = sitAgo(now - +x.dataset.skage); }); }, 1000);
function sitRowMore(r) {
  const m = $('#modal'); m.classList.remove('hidden'); m.classList.add('private'); const t = r.tid && sitTicket(r.tid); const w = t && (sitStudent(t) || t.student);
  const acts = r.status === 'open' ? ['hold', 'time', 'move', r.keep ? 'unkeep' : 'keep', 'end'] : r.status === 'held' ? ['resume', 'time', 'move', r.keep ? 'unkeep' : 'keep', 'end'] : ['final', 'time', 'move', 'unkeep'];
  const W = { hold: 'Hold', resume: 'Resume', time: 'Add time', move: 'Let it move to another device', keep: 'Keep (goes on with a continue ticket)', unkeep: 'Don\'t keep', end: 'End the test', final: 'Make final as it stands' };
  m.innerHTML = `<div class="panel narrow"><header><h2>${esc(w ? sitName(w) : r.tag || 'This test')}</h2><button id="mClose" aria-label="Close">×</button></header><div class="body one"><p>${esc(t ? EX().ticketLine(t, t.scopeName) : r.name)} · ${esc(SIT_STW[r.status])}${t && t.mult !== 100 && !sitMasked() ? ' · ' + esc(SIT_MULT[t.mult]) : ''}</p>
    <div class="skActs">${acts.map(a => `<button class="pill ${a === 'end' || a === 'final' ? '' : 'pale'}" data-a="${a}">${W[a]}</button>`).join('')}</div>
    <div class="skMins hidden" id="skMins"><label for="skMinsIn">Minutes</label><input id="skMinsIn" type="number" min="1" max="120" value="5"><button class="pill small" id="skMinsGo">Add</button></div>
    <div class="rp-actions"><button class="pill pale" id="mCancel">Cancel</button></div></div></div>`;
  const close = () => { m.classList.add('hidden'); m.classList.remove('private'); m.innerHTML = ''; };
  m._cancel = close; $('#mClose').onclick = close; $('#mCancel').onclick = close; m.onclick = e => { if (e.target === m) close(); };
  m.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => { const a = b.dataset.a;
    if (a === 'time') { $('#skMins').classList.remove('hidden'); $('#skMinsIn').focus(); return; }
    if ((a === 'end' || a === 'final') && !await ask(a === 'end' ? 'End this test now? It is kept or made final by the rule (extra time left, or Keep).' : 'Make this kept test final as it stands?', a === 'end' ? 'End it' : 'Make final')) return;
    close(); sitRowAct(r, a); });
  $('#skMinsGo').onclick = () => { const v = Math.round(+$('#skMinsIn').value); if (!(v >= 1 && v <= 120)) { toast('From 1 to 120 minutes.', true); return; } close(); sitRowAct(r, 'time', v); };
}

/* ---------------------------------------------------------------- the student's page: time setting, tickets, kept tests, overrides */
function sitProfileSection(sec, name) {
  const H = sitMasked(); const mult = sitMultOf(sec.key, name);
  const mine = sitAll().filter(t => { const w = sitStudent(t) || t.student; return w.sec === sec.key && w.n === name; }); const live = sitSortForPrint(mine.filter(sitLive));
  const kept = Object.values(sitS().kept).filter(k => { const t = k.tid && sitTicket(k.tid); const w = t && (sitStudent(t) || t.student); return w && w.sec === sec.key && w.n === name; });
  const ov = sitOverrides(sec.key, name);
  return `<section class="gsec" id="pSit"><h3>Tests on the site</h3>
    ${H ? '' : `<div class="field"><label>Time</label><div class="seg small" id="pSitTime">${[100, 150, 200].map(v => `<button type="button" data-mult="${v}" class="${mult === v ? 'on' : ''}" aria-pressed="${mult === v}">${SIT_MULT[v]}</button>`).join('')}</div></div>`}
    ${live.length ? `<ul class="skPList">${live.map(t => `<li><span>${esc(EX().ticketLine(t, t.scopeName))}</span><span class="skCode">${esc(sitCodeShown(t))}</span><small>${esc(sitStateW(t))}${t.printed ? ' · printed' : ''}</small></li>`).join('')}</ul>` : '<p class="ghint">No tickets waiting.</p>'}
    ${kept.length ? `<p class="ghint">${plural(kept.length, 'kept test')}: make the continue ticket from Tests › Tickets.</p>` : ''}
    <div class="rp-actions"><button class="pill small" id="pSitMake">Ticket</button>${live.length ? `<button class="pill small pale" id="pSitPrint">Print ${live.length === 1 ? 'it' : 'all ' + live.length}</button>` : ''}</div>
    ${ov.length ? `<h4 class="subh">Overrides</h4><ul class="skPList">${ov.slice(0, 20).map(o => `<li><span>${esc(o.what)}</span><small>${esc(o.on)} · ${esc(EX().hm(o.at))} ${esc(fmtDate(localDay(new Date(o.at).toISOString())))} · ${esc(o.by)}</small></li>`).join('')}</ul>` : ''}</section>`;
}
function sitProfileWire(sec, name) {
  const el = $('#pSit'); if (!el) return;
  el.querySelectorAll('[data-mult]').forEach(b => b.onclick = () => { sitSetMult(sec.key, name, +b.dataset.mult); render(); toast(`Time: ${esc(SIT_MULT[+b.dataset.mult])}. Tickets made from now on carry it.`, false, 3500); });
  const mk = $('#pSitMake'); if (mk) mk.onclick = () => sitMakeSheet(sec, 'student', { who: { sec: sec.key, n: name } });
  const pr = $('#pSitPrint'); if (pr) pr.onclick = () => sitPrint(sitAll().filter(t => { const w = sitStudent(t) || t.student; return sitLive(t) && w.sec === sec.key && w.n === name; }), 'student');
}
