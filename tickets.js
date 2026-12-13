/* ---------- Tickets (12 Dec 2026; branch `tickets`): a printed ticket for each student and each check, quiz, test and retake ----------
   Croix, 11–12 Dec 2026: "We have tickets we give the students. I could have tally create a unique ticket/username for each student
   for each test. Id print them out before each test." · "if a kid has to take multiple retakes, they should have multiple tickets
   generated." · on the retake list, "Show everyone and flag. But let me manually override as needed." · "I'll put in time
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
/* one ticket a request; a request with parts is one ticket a part, each after the one before. req: {who: {sec, n}, course, unit,
   scope, scopeName, kind, parts, cut, cont, mult, override (words, when his rule did not clear it)} → the tickets made */
async function sitMake(reqs, batch) {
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
  const cat = X.catalog && X.catalog.data; const probs = list.map(t => [t, EX().ticketProblem(t, cat)]).filter(x => x[1]);
  if (probs.length) { probs.forEach(([t, w]) => { t.bad = w; }); save(); render(); toast(`${plural(probs.length, 'ticket')} can't go: ${esc(probs[0][1])}.`, true, 8000); return { left: probs.length }; }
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
    if (out.pass) toast(esc(SIT_PASSW[out.pass] || 'Tally couldn\'t reach the site.') + ' The tickets wait here until they go.', true, 8000);
    else if (out.net) toast(`${out.sent ? `${plural(out.sent, 'ticket')} sent. ` : ''}The site couldn't be reached for the rest${out.status ? ` (it answered ${out.status})` : ''}: they wait here. Send again, or save a tickets file for the cockpit.`, true, 9000);
    after = { changed, out };
  } finally { sitSending = false; }
  if (after) { const { changed, out } = after; const re = changed.filter(c => c.from.printed);
    if (changed.length) { await sitSend(changed.map(c => c.to)); toast(`${plural(changed.length, 'ticket')} got a new code (the site already had the old one).${re.length ? ` <b>Print again: ${re.map(c => esc(shown(c.to.student.n)) + ' (' + esc(c.to.tag) + ')').join(', ')}</b>.` : ''}`, !!re.length, 12000); }
    else if (out.bad.length) toast(`${plural(out.sent, 'ticket')} sent. <b>${plural(out.bad.length, 'ticket')} refused</b>: ${out.bad.slice(0, 3).map(t => esc(t.tag) + ', ' + esc(t.bad)).join('; ')}${out.bad.length > 3 ? '…' : ''}.`, true, 12000);
    else if (!out.net && !out.pass) toast(`${plural(out.sent, 'ticket')} on the site.`, false, 4000); }
  return { left: list.filter(t => t.state === 'made').length };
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
function sitPrint(list, what) {
  list = list.filter(t => t.state !== 'void'); if (!list.length) { toast('No ticket to print.', true); return; }
  const now = sitIso(); openPrint(sitSheetHtml(list), 'Tickets_' + String(what || 'tickets').replace(/[^\w-]+/g, '_') + '.html', false);
  list.forEach(t => { if (!t.printed) t.log.push([now, 'Printed']); else t.log.push([now, 'Printed again']); t.printed = now; }); save(); render();
}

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
async function sitBoardTick() {
  if (view.mode !== 'tests' || view.xv !== 'live' || document.visibilityState !== 'visible') { sitBoardStop(); return; }
  if (sitBoardBusy) return; sitBoardBusy = true;
  try { const r = await sitCall('GET', '/api/tally/board');
    if (r.ok && r.j) { sitBoardNow = EX().readBoard(r.j); sitBoardAt = Date.now(); sitBoardErr = null; sitBoardLearn(sitBoardNow); }
    else sitBoardErr = r.pass ? r.why : 'net';
    if (view.mode === 'tests' && view.xv === 'live') sitPaintLive();
    sitRecords(false); } finally { sitBoardBusy = false; }
}
function sitBoardStart() { if (sitBoardTimer) return; sitBoardTick(); sitBoardTimer = setInterval(sitBoardTick, 5000); }
function sitBoardStop() { if (sitBoardTimer) { clearInterval(sitBoardTimer); sitBoardTimer = null; } }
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
    sitBoardNow = EX().readBoard(r.j); sitBoardAt = Date.now(); sitBoardLearn(sitBoardNow);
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
      const R = sitRetakeOf(x.key, n, course, unit); out.push({ sec: x.key, n, score: sc, r: retakeStatus(x, n), has: !!R.live, live: R.live, retook: R.retook, rscore: R.rscore }); }); });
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
document.addEventListener('click', e => { const x = e.target && e.target.closest && e.target.closest('#xtSeg [data-xv]'); if (!x || view.mode !== 'tests') return; view.xv = x.dataset.xv; view.code = null; view.connect = false; if (view.xv !== 'live') sitBoardStop(); render(); });
function sitBarWire() { const b = $('#bar'); if (!b) return;
  const on = (id, fn) => { const x = b.querySelector(id); if (x) x.onclick = fn; }; on('#skMake', () => sitMakeSheet(state.sections[state.active], 'class')); on('#skPrintCls', () => { const s = state.sections[state.active]; sitPrint(sitAll().filter(t => sitLive(t) && (sitStudent(t) || t.student).sec === s.key), s.label); }); }
const sitClassTickets = s => sitAll().filter(t => (sitStudent(t) || t.student).sec === s.key);
function renderTickets(s) {
  const X = sitS(), wrap = $('#gridwrap'); const mine = sitClassTickets(s); const live = mine.filter(sitLive), old = mine.filter(t => !sitLive(t));
  const waiting = sitAll().filter(t => t.state === 'made'), refused = waiting.filter(t => t.bad), unvoided = sitAll().filter(t => t.unvoided);
  if (sitConnected()) { sitCatalog(false).then(() => {}); sitRecords(false); sitBoardPeek(false); if (unvoided.length) sitVoidSite().then(r => { if (r.ok && view.xv === 'tickets') render(); }); }
  const H = sitMasked(); const batches = new Map(); live.forEach(t => { if (!batches.has(t.batch)) batches.set(t.batch, []); batches.get(t.batch).push(t); });
  const row = t => { const w = sitStudent(t); const gone = !w; return `<tr data-tid="${t.tid}"><td class="stu"><span class="nm">${esc(gone ? shown(t.student.n) : sitName(w))}</span>${gone ? '<small class="xtHow">no longer on a roster</small>' : ''}</td><td class="num skTag">${esc(t.tag)}</td><td>${esc(EX().ticketLine(t, t.scopeName))}</td><td class="skCode">${esc(sitCodeShown(t))}</td>${H ? '' : `<td class="skTime">${t.mult === 100 ? '' : esc(SIT_MULT[t.mult])}</td>`}<td><span class="skState ${t.state}${t.bad ? ' bad' : ''}">${esc(sitStateW(t))}</span>${t.printed ? ` <small class="xtHow">printed</small>` : ''}${t.bad ? `<small class="skWhy">${esc(t.bad)}</small>` : ''}</td>
    <td class="skActs1">${sitLive(t) ? `<span class="skRowBtns"><button class="linkbtn" data-skprint="${t.tid}">Print</button><button class="linkbtn" data-sknew="${t.tid}" title="A new code for the same test; this one stops working">New code</button><button class="linkbtn" data-skvoid="${t.tid}">Void</button></span>` : ''}</td></tr>`; };
  const head = `<thead><tr><th>Student</th><th class="num">Tag</th><th>Assessment</th><th>Code</th>${H ? '' : '<th>Time</th>'}<th>State</th><th></th></tr></thead>`;
  const bName = ts => { const a = ts[0]; const kinds = [...new Set(ts.map(t => EX().ticketLine({ ...t, part: 0, parts: 0 }, t.scopeName)))]; return kinds.length === 1 ? kinds[0] + (a.parts ? ` · ${a.parts} parts` : '') : plural(kinds.length, 'assessment'); };
  const kept = Object.values(X.kept).map(k => ({ k, t: k.tid && sitTicket(k.tid) })).filter(x => x.t && (sitStudent(x.t) || x.t.student).sec === s.key);
  const cat = X.catalog;
  wrap.innerHTML = `<div class="grades xt xk">
    <div class="xtTop"><h2 class="xtTitle">Tickets</h2><div class="xtTopR">${sitBarHtml()}${xtStatusHtml()}</div></div>
    ${!sitConnected() ? `<p class="ghint">${cat ? `Not connected: tickets are made from the site's list of tests of ${esc(fmtDate(localDay(cat.at)))}, and wait here until they are sent or saved as a file.` : 'Not connected: Tally needs the site\'s list of tests once. Connect, then make tickets.'}</p>` : ''}
    ${waiting.length ? `<div class="notice ${refused.length ? '' : 'info'} skWait" role="status"><span>${ico(refused.length ? 'warn' : 'info')}</span><span><b>${plural(waiting.length, 'ticket')} not on the site yet</b>${refused.length ? ` · ${refused.length} refused: see below` : ''}${waiting.some(t => t.out) ? ' · some went out with no answer: send again' : ''}</span><button class="pill small" id="skSend">Send</button><button class="pill small pale" id="skFile">Save a tickets file</button></div>` : ''}
    ${unvoided.length ? `<div class="notice info" role="status"><span>${ico('info')}</span><span>${plural(unvoided.length, 'void ticket')} the site hasn't heard about yet: Tally tells it when it can reach it.</span></div>` : ''}
    ${!live.length ? `<div class="gempty xtEmpty"><h3>No tickets for ${esc(labShort(s.label))}</h3><p>A ticket is one student's code for one test, printed ten to a page.</p><div class="rp-actions"><button class="pill" id="skMake2">Make tickets</button></div></div>` : [...batches.values()].map(ts => { ts = sitSortForPrint(ts); const b = ts[0].batch; const all = sitAll().filter(t => t.batch === b && sitLive(t));
      return `<section class="gsec xtTable skBatch"><div class="skBHead"><h3>${esc(bName(ts))} <small>made ${esc(whenText(ts[0].made))}${all.length > ts.length ? ` · ${all.length} in all classes` : ''}</small></h3><span class="xtBtns"><button class="pill small pale" data-skpb="${b}">Print ${all.length > ts.length ? 'all ' + all.length : ts.length}</button></span></div><table class="checkTable xtList skList">${head}<tbody>${ts.map(row).join('')}</tbody></table></section>`; }).join('')}
    ${kept.length ? `<section class="gsec skKept"><h3>Kept tests</h3><table class="checkTable">${kept.map(({ k, t }) => { const w = sitStudent(t) || t.student; const ok = t.mult > 100 && (k.left || 0) > 0; return `<tr><td class="stu">${esc(sitName(w))}</td><td>${esc(EX().ticketLine(t, t.scopeName))}</td><td class="num">${k.left != null ? esc(EX().clock(k.left)) + ' left' : ''}</td><td class="skActs1">${sitAll().some(x => x.cont === k.id && x.state !== 'void') ? '<small class="xtHow">continue ticket made</small>' : `<button class="pill small ${ok ? '' : 'pale'}" data-skcont="${k.id}">${ok ? 'Make continue ticket' : 'Continue anyway'}</button>`}</td></tr>`; }).join('')}</table></section>` : ''}
    ${old.length ? `<details class="xtQuiet"><summary>Used and void (${old.length})</summary><div class="xtQuietBody"><table class="checkTable xtList skList">${head}<tbody>${sitSortForPrint(old).map(row).join('')}</tbody></table></div></details>` : ''}
  </div>`;
  const on = (sel, fn) => wrap.querySelectorAll(sel).forEach(b => b.onclick = e => { e.stopPropagation(); fn(b); });
  on('#skMake2', () => sitMakeSheet(s, 'class')); on('#xtConnBtn', () => { view.xv = 'results'; view.connect = true; render(); });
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

/* ---------------------------------------------------------------- Make tickets: for the class, for a student, from the retake list */
function sitMakeSheet(s, mode, preset) {
  const m = $('#modal'); m.classList.remove('hidden'); m.classList.add('private'); const X = sitS();
  const M = { mode: mode || 'class', course: sitCourseOf(s), unit: null, scope: '', kind: 'test', parts: 0, cut: null, off: new Set(), who: preset && preset.who ? preset.who : null, rows: [], ret: new Map(),
    sc: { course: sitCourseOf(s), unit: null, cutoff: X.cutoff || 60, tick: new Map(), done: null } };   // Retakes by score: the cutoff he last used, 60 the first time
  const firstUnit = c => { const us = sitUnits(c); const cur = (state.settings.currentUnit || {})[c === 'a7' ? 'acc' : 'on']; return (us.find(u => u.unit === cur) || us[0] || { unit: null }).unit; };
  M.unit = firstUnit(M.course);
  // Retakes by score opens on the course's unit test with the newest Focus column (A7's tests are not in unit order), else the unit worked in
  const scoreUnit = c => { let best = null, bestD = ''; state.order.map(k => state.sections[k]).filter(x => x && !x.placeholder && sitCourseOf(x) === c && x.grades).forEach(x => x.grades.assignments.forEach(a => { const u = sitUnits(c).find(v => SIT_UNITCOL(a, v.unit)); if (!u) return; const d = aDate(a, x.grades) || ''; if (best == null || d > bestD) { best = u.unit; bestD = d; } })); return best != null ? best : firstUnit(c); };
  M.sc.unit = scoreUnit(M.sc.course);
  const scKey = r => r.sec + '\u0001' + r.n, scOn = r => !r.has && (M.sc.tick.has(scKey(r)) ? M.sc.tick.get(scKey(r)) : r.r.ok && !r.retook);
  const newRow = () => { const c = M.who ? sitCourseOf(state.sections[M.who.sec]) : M.course; return { course: c, unit: firstUnit(c), scope: '', kind: 'retake' }; };
  if (!M.who) { const st = classStudents(s); if (st.length) M.who = { sec: s.key, n: st[0] }; } M.rows = [newRow()];
  const studs = classStudents(s).slice().sort((a, b) => norm(a).localeCompare(norm(b)));
  studs.forEach(n => { const r = retakeStatus(s, n); const sg = sitSuggest(s, n); M.ret.set(n, { on: false, unit: sg.length ? sg[0].unit : firstUnit(M.course), r, sg }); });
  const close = () => { m.classList.add('hidden'); m.classList.remove('private'); m.innerHTML = ''; };
  let cat = X.catalog; const H = sitMasked();
  const unitSel = (id, c, u, attrs) => { const us = sitUnits(c); return `<select ${id ? `id="${id}"` : ''} ${attrs || ''} aria-label="Unit">${us.map(x => `<option value="${x.unit}" ${x.unit === u ? 'selected' : ''}>Unit ${x.unit}${x.title ? ' · ' + esc(x.title) : ''}</option>`).join('')}</select>`; };
  const scopeSel = (id, c, u, sc, attrs) => { const x = sitUnit(c, u); return `<select ${id ? `id="${id}"` : ''} ${attrs || ''} aria-label="What"><option value="" ${!sc ? 'selected' : ''}>Unit test</option>${(x ? x.lessons : []).map(l => `<option value="${esc(l.scope)}" ${l.scope === sc ? 'selected' : ''}>${esc(EX().scopeShort(l.scope, l.name))}${l.name && l.name.includes(' · ') ? ' · ' + esc(l.name.split(' · ').slice(1).join(' · ')) : ''}</option>`).join('')}</select>`; };
  const courseSeg = (cur, attr) => `<div class="seg small">${[['m7', 'M7'], ['a7', 'A7']].map(([k, w]) => `<button type="button" ${attr}="${k}" class="${cur === k ? 'on' : ''}" aria-pressed="${cur === k}">${w}</button>`).join('')}</div>`;
  const timeW = (sec, n) => { if (H) return ''; const v = sitMultOf(sec, n); return v === 100 ? '' : `<small class="skTimeW">${esc(SIT_MULT[v])}</small>`; };
  const nameOf = n => esc(shown(n));
  function body() {
    if (!cat) return `<p>Tally needs the site's list of tests once. Connect to the site (Tests › Connection), then make tickets.</p>`;
    if (M.mode === 'class') {
      const u = sitUnit(M.course, M.unit); const can = u && !M.scope && u.sections.length >= 2; if (!can) M.parts = 0;
      if (M.parts && (!M.cut || M.cut.length !== M.parts - 1)) M.cut = EX().proposeCut(u.sections, M.parts);
      const P = M.parts ? EX().partsOfCut(u.sections, M.cut) : null; const on = studs.filter(n => !M.off.has(n));
      const breakSel = k => `<select data-skcut="${k}" aria-label="Where part ${k + 1} starts">${u.sections.map((x, i) => i === 0 ? '' : `<option value="${i}" ${M.cut[k] === i ? 'selected' : ''}>Before ${esc(x.title || 'section ' + (i + 1))}</option>`).join('')}</select>`;
      return `<div class="field"><label>Course</label>${courseSeg(M.course, 'data-skc')}</div>
        <div class="row2"><div class="field"><label for="skUnit">Unit</label>${unitSel('skUnit', M.course, M.unit)}</div><div class="field"><label for="skScope">What</label>${scopeSel('skScope', M.course, M.unit, M.scope)}</div></div>
        <div class="field"><label>Kind</label><div class="seg small">${[['test', 'Test'], ['quiz', 'Quiz'], ['check', 'Check']].map(([k, w]) => `<button type="button" data-skk="${k}" class="${M.kind === k ? 'on' : ''}" aria-pressed="${M.kind === k}">${w}</button>`).join('')}</div></div>
        ${can ? `<div class="field"><label>Days</label><div class="seg small">${[[0, 'Whole'], [2, 'Two parts'], [3, 'Three parts']].filter(x => !x[0] || u.sections.length >= x[0]).map(([k, w]) => `<button type="button" data-skp="${k}" class="${M.parts === k ? 'on' : ''}" aria-pressed="${M.parts === k}">${w}</button>`).join('')}</div></div>
          ${P ? `<div class="skParts">${P.map((p, k) => `<div><b>Part ${p.part}</b> <small>${p.points} points · ${plural(p.questions, 'question')}</small>${k < P.length - 1 ? breakSel(k) : ''}</div>`).join('')}</div>` : ''}` : ''}
        <div class="field"><label>Students <small>${on.length} of ${studs.length}</small></label><div class="skStuds">${studs.map((n, i) => `<label class="skStu"><input type="checkbox" data-skon="${i}" ${M.off.has(n) ? '' : 'checked'}> <span>${nameOf(n)}</span>${timeW(s.key, n)}</label>`).join('')}</div></div>`;
    }
    if (M.mode === 'student') {
      const opts = state.order.map(k => state.sections[k]).filter(x => x && !x.placeholder).map(x => `<optgroup label="${esc(labShort(x.label))}">${classStudents(x).map(n => `<option value="${esc(x.key + '\u0001' + n)}" ${M.who && M.who.sec === x.key && M.who.n === n ? 'selected' : ''}>${nameOf(n)}</option>`).join('')}</optgroup>`).join('');
      return `<div class="field"><label for="skWho">Student</label><select id="skWho">${opts}</select>${M.who ? timeW(M.who.sec, M.who.n) : ''}</div>
        <div class="skRows">${M.rows.map((r, i) => `<div class="skRow">${courseSeg(r.course, `data-skrc="${i}" data-v`)}${unitSel('', r.course, r.unit, `data-skru="${i}"`)}${scopeSel('', r.course, r.unit, r.scope, `data-skrs="${i}"`)}<select data-skrk="${i}" aria-label="Kind">${[['test', 'Test'], ['retake', 'Retake'], ['quiz', 'Quiz'], ['check', 'Check']].map(([k, w]) => `<option value="${k}" ${r.kind === k ? 'selected' : ''}>${w}</option>`).join('')}</select>${M.rows.length > 1 ? `<button type="button" class="linkbtn" data-skrx="${i}" aria-label="Remove">Remove</button>` : ''}</div>`).join('')}</div>
        <button type="button" class="linkbtn" id="skAdd">Another</button>`;
    }
    if (M.mode === 'score') {
      const S = M.sc, us = sitUnits(S.course);
      if (S.done) { const D = S.done; return `<div class="skDone" role="status"><p><b>${plural(D.made, 'retake ticket')} made</b> for ${esc(S.course.toUpperCase())} Unit ${S.unit} (scored under ${S.cutoff}%)${D.had ? `; ${D.had} already had one` : ''}.${D.waiting ? ' They wait here until they are sent or saved as a file (Tests › Tickets).' : ''}</p><p class="ghint">The report lists everyone under ${S.cutoff}%, with scores and what was done: no codes and no time settings.</p></div>`; }
      const rows = sitUnder(S.course, S.unit, S.cutoff); M.scRows = rows;
      const any = rows.length || sitUnder(S.course, S.unit, 101).length; const by = new Map(); rows.forEach((r, i) => { if (!by.has(r.sec)) by.set(r.sec, []); by.get(r.sec).push([r, i]); });
      const why = r => r.has ? `<span class="rtag">has a retake ticket · made ${esc(fmtDate(localDay(r.live.made)))}</span>` : `${r.retook ? `<span class="rtag skRetook">retook${r.rscore ? ' · ' + esc(sitPctW(r.rscore)) : ''}</span> ` : ''}${r.r.ok ? (r.retook ? '' : `<span class="rtag ok">${ico('check', 'cleared')} cleared</span>`) : `<span class="rtag">${esc(retakeWhy(r.r) || 'not cleared')}</span>`}`;
      const row = ([r, i]) => { const on = scOn(r); return `<tr class="${r.has ? 'skHas' : r.r.ok ? '' : 'skFlag'}"><td><input type="checkbox" data-skst="${i}" ${on ? 'checked' : ''} ${r.has ? 'disabled' : ''} aria-label="A retake ticket for ${esc(shown(r.n))}"></td><td class="stu">${nameOf(r.n)}${timeW(r.sec, r.n)}</td><td class="num skSc">${esc(sitPctW(r.score))}<small>${esc(String(+r.score.points.toFixed(2)))} / ${esc(String(r.score.of))}${r.score.from === 'site' ? ' · from the site' : ''}</small></td>
        <td>${why(r)}${on && r.retook ? ' <span class="xtChip warn">Second retake</span>' : ''}${on && !r.r.ok ? ' <span class="xtChip warn">Override</span>' : ''}</td></tr>`; };
      // Tick all means "everyone who flunked and hasn't retaken" (the coordinator, 12 Dec): every student listed with no live ticket who has not
      // retaken it. Those who retook stay as they are (a second retake is ticked by hand: Focus may still hold the old score of one who
      // retook at 72%). It reads Untick all once all of those are ticked, and that unticks everyone.
      const group = rows.filter(r => !r.has && !r.retook), allOn = group.every(scOn), showAll = group.length > 0 || rows.some(scOn);
      return `<div class="row2"><div class="field"><label>Course</label>${courseSeg(S.course, 'data-sksc')}</div><div class="field"><label for="skSU">Unit test</label><select id="skSU">${us.map(x => `<option value="${x.unit}" ${x.unit === S.unit ? 'selected' : ''}>Unit ${x.unit}${x.title ? ' · ' + esc(x.title) : ''}</option>`).join('')}</select></div></div>
        <div class="field"><label for="skCut">Scored under</label><div class="skCutRow"><input type="number" id="skCut" min="1" max="100" step="1" value="${S.cutoff}"><span>%</span><div class="seg small">${[60, 70].map(v => `<button type="button" data-skcv="${v}" class="${S.cutoff === v ? 'on' : ''}" aria-pressed="${S.cutoff === v}">${v}%</button>`).join('')}</div></div></div>
        ${rows.length ? `<div class="skListHead"><p class="ghint">Ticked: cleared by your retake rule. Ticking a flagged one is an override; ticking one who retook, a second retake. Both are noted on the ticket.</p>${showAll ? `<button type="button" class="linkbtn" id="skTickAll" title="${allOn ? 'Untick everyone' : 'Everyone listed who has no retake ticket and has not retaken it'}">${allOn ? 'Untick all' : 'Tick all'}</button>` : ''}</div><table class="checkTable skRet skScore"><tbody>${[...by.entries()].map(([sec, rs]) => `<tr class="skCls"><th colspan="4">${esc(labShort(state.sections[sec].label))} <small>${plural(rs.length, 'student')}</small></th></tr>${rs.map(row).join('')}`).join('')}</tbody></table>`
          : `<p class="ghint">${any ? `Nobody in ${esc(S.course.toUpperCase())} scored under ${S.cutoff}% on Unit ${S.unit}.` : `No scores for the Unit ${S.unit} test in ${esc(S.course.toUpperCase())}'s classes yet.`}</p>`}`;
    }
    const us = sitUnits(M.course);
    return `<p class="ghint">Flagged: not cleared by your retake rule. Ticking one is an override, noted on the ticket.</p>
      <table class="checkTable skRet"><tbody>${studs.map((n, i) => { const R = M.ret.get(n); const ok = R.r.ok; return `<tr class="${ok ? '' : 'skFlag'}"><td><input type="checkbox" data-skrt="${i}" ${R.on ? 'checked' : ''} aria-label="A retake ticket for ${esc(shown(n))}"></td><td class="stu">${nameOf(n)}${timeW(s.key, n)}</td><td>${ok ? `<span class="rtag ok">${ico('check', 'cleared')} cleared</span>` : `<span class="rtag">${esc(retakeWhy(R.r) || 'not cleared')}</span>`}${R.on && !ok ? ' <span class="xtChip warn">Override</span>' : ''}</td>
        <td><select data-skrtu="${i}" aria-label="Unit">${us.map(x => `<option value="${x.unit}" ${x.unit === R.unit ? 'selected' : ''}>Unit ${x.unit}${R.sg.some(g => g.unit === x.unit) ? ' · ' + R.sg.find(g => g.unit === x.unit).pct + '%' : ''}</option>`).join('')}</select></td></tr>`; }).join('')}</tbody></table>`;
  }
  const count = () => { if (!cat) return 0; if (M.mode === 'score') return M.sc.done ? 0 : sitUnder(M.sc.course, M.sc.unit, M.sc.cutoff).filter(scOn).length; if (M.mode === 'class') return studs.filter(n => !M.off.has(n)).length * (M.parts || 1); if (M.mode === 'student') return M.who ? M.rows.filter(r => r.unit != null).length : 0; return [...M.ret.values()].filter(r => r.on).length; };
  function paint() {
    m.innerHTML = `<div class="panel skPanel"><header><h2>Make tickets</h2><button id="mClose" aria-label="Close">×</button></header><div class="body one skBody">
      <div class="seg skModes" role="tablist">${[['class', 'For the class'], ['student', 'For a student'], ['retake', 'Retakes'], ['score', 'Retakes by score']].map(([k, w]) => `<button type="button" data-skm="${k}" role="tab" aria-selected="${M.mode === k}" class="${M.mode === k ? 'on' : ''}">${w}</button>`).join('')}</div>
      ${cat && !sitConnected() ? `<p class="ghint">Not connected: the site's list of tests of ${esc(fmtDate(localDay(cat.at)))}.</p>` : ''}
      ${body()}
      <div class="rp-actions">${M.mode === 'score' && M.sc.done ? '<button class="pill" id="skPT">Print tickets</button><button class="pill" id="skPR">Print report</button><button class="pill pale" id="mCancel">Done</button>' : `<button class="pill" id="skGo" ${count() ? '' : 'disabled'}>Make ${plural(count(), M.mode === 'score' ? 'retake ticket' : 'ticket')}</button>${M.mode === 'score' && cat && M.sc.unit != null ? '<button class="pill toggle" id="skPR" title="Everyone under the cutoff, as things stand: no codes, no time settings">Print report</button>' : ''}<button class="pill pale" id="mCancel">Cancel</button>`}</div></div></div>`;
    wire();
  }
  function wire() {
    m._cancel = close; $('#mClose').onclick = close; $('#mCancel').onclick = () => { const was = M.mode === 'score' && M.sc.done; close(); if (was) { view.xv = 'tickets'; render(); } }; m.onclick = e => { if (e.target === m) close(); };
    const on = (sel, ev, fn) => m.querySelectorAll(sel).forEach(b => b[ev] = e => fn(b, e));
    on('[data-skm]', 'onclick', b => { M.mode = b.dataset.skm; M.sc.done = null; paint(); });
    // Retakes by score
    on('[data-sksc]', 'onclick', b => { M.sc.course = b.dataset.sksc; M.sc.unit = scoreUnit(M.sc.course); M.sc.tick.clear(); paint(); });
    on('#skSU', 'onchange', b => { M.sc.unit = +b.value; M.sc.tick.clear(); paint(); });
    on('#skCut', 'onchange', b => { const v = Math.round(+b.value); if (v === M.sc.cutoff) return; if (!(v >= 1 && v <= 100)) { toast('A percent from 1 to 100.', true); setTimeout(paint, 0); return; } M.sc.cutoff = v; setTimeout(paint, 0); });   // later: a change fired by the blur of a field being replaced must not repaint inside that repaint
    on('#skCut', 'onkeydown', (b, e) => { if (e.key === 'Enter') { e.preventDefault(); b.blur(); } });
    on('[data-skcv]', 'onclick', b => { M.sc.cutoff = +b.dataset.skcv; paint(); });
    on('[data-skst]', 'onchange', b => { const r = M.scRows[+b.dataset.skst]; if (r) M.sc.tick.set(scKey(r), b.checked); paint(); });
    on('#skPT', 'onclick', () => { const D = M.sc.done; const who = new Set(D.who); sitPrint(sitAll().filter(t => sitLive(t) && t.kind === 'retake' && t.course === D.course && t.unit === D.unit && !t.scope && who.has((w => w.sec + '\u0001' + w.n)(sitStudent(t) || t.student))), 'retakes'); });
    on('#skPR', 'onclick', () => { const D = M.sc.done; sitPrintReport(sitReportData(D ? D.course : M.sc.course, D ? D.unit : M.sc.unit, M.sc.cutoff)); });   // as things stand: before Make or after
    on('#skTickAll', 'onclick', () => { const rows = sitUnder(M.sc.course, M.sc.unit, M.sc.cutoff).filter(r => !r.has), group = rows.filter(r => !r.retook);
      if (group.every(scOn)) rows.forEach(r => M.sc.tick.set(scKey(r), false)); else group.forEach(r => M.sc.tick.set(scKey(r), true)); paint(); });
    on('[data-skc]', 'onclick', b => { M.course = b.dataset.skc; M.unit = firstUnit(M.course); M.scope = ''; M.parts = 0; M.cut = null; M.ret.forEach(r => { r.unit = r.sg.length && M.course === sitCourseOf(s) ? r.sg[0].unit : firstUnit(M.course); }); paint(); });
    on('#skUnit', 'onchange', b => { M.unit = +b.value; M.scope = ''; M.cut = null; paint(); });
    on('#skScope', 'onchange', b => { M.scope = b.value; if (M.scope) M.parts = 0; paint(); });
    on('[data-skk]', 'onclick', b => { M.kind = b.dataset.skk; paint(); });
    on('[data-skp]', 'onclick', b => { M.parts = +b.dataset.skp; M.cut = null; paint(); });
    on('[data-skcut]', 'onchange', b => { const k = +b.dataset.skcut, v = +b.value, c = M.cut.slice(); c[k] = v; if (EX().cutOk(c, M.parts, sitUnit(M.course, M.unit).sections.length)) M.cut = c; else toast('Each part needs at least one section.', true); paint(); });
    on('[data-skon]', 'onchange', b => { const n = studs[+b.dataset.skon]; if (b.checked) M.off.delete(n); else M.off.add(n); paint(); });
    on('#skWho', 'onchange', b => { const [sec, n] = b.value.split('\u0001'); M.who = { sec, n }; paint(); });
    on('[data-skrc]', 'onclick', b => { const r = M.rows[+b.dataset.skrc]; r.course = b.dataset.v; r.unit = firstUnit(r.course); r.scope = ''; paint(); });
    on('[data-skru]', 'onchange', b => { const r = M.rows[+b.dataset.skru]; r.unit = +b.value; r.scope = ''; paint(); });
    on('[data-skrs]', 'onchange', b => { M.rows[+b.dataset.skrs].scope = b.value; paint(); });
    on('[data-skrk]', 'onchange', b => { M.rows[+b.dataset.skrk].kind = b.value; });
    on('[data-skrx]', 'onclick', b => { M.rows.splice(+b.dataset.skrx, 1); paint(); });
    on('#skAdd', 'onclick', () => { M.rows.push(newRow()); paint(); });
    on('[data-skrt]', 'onchange', b => { M.ret.get(studs[+b.dataset.skrt]).on = b.checked; paint(); });
    on('[data-skrtu]', 'onchange', b => { M.ret.get(studs[+b.dataset.skrtu]).unit = +b.value; });
    on('#skGo', 'onclick', async b => { b.disabled = true; const reqs = [];
      const nameOfScope = (c, u, sc) => { const x = sitUnit(c, u); const l = x && x.lessons.find(y => y.scope === sc); return l ? l.name : ''; };
      if (M.mode === 'class') studs.filter(n => !M.off.has(n)).forEach(n => reqs.push({ who: { sec: s.key, n }, course: M.course, unit: M.unit, scope: M.scope, scopeName: nameOfScope(M.course, M.unit, M.scope), kind: M.kind, parts: M.parts, cut: M.cut || [] }));
      else if (M.mode === 'student') M.rows.filter(r => r.unit != null).forEach(r => reqs.push({ who: M.who, course: r.course, unit: r.unit, scope: r.scope, scopeName: nameOfScope(r.course, r.unit, r.scope), kind: r.kind, parts: 0, cut: [] }));
      else if (M.mode === 'score') { const S = M.sc; sitUnder(S.course, S.unit, S.cutoff).filter(scOn).forEach(r => reqs.push({ who: { sec: r.sec, n: r.n }, course: S.course, unit: S.unit, scope: '', kind: 'retake', parts: 0, cut: [], override: r.r.ok ? null : 'retake given though the retake rule did not clear it (' + (retakeWhy(r.r) || 'not cleared') + ')',
        second: r.retook ? 'already retook the Unit ' + S.unit + ' test' + (r.rscore ? ' (' + sitPctW(r.rscore) + ')' : '') : null })); }
      else M.ret.forEach((R, n) => { if (R.on) reqs.push({ who: { sec: s.key, n }, course: M.course, unit: R.unit, scope: '', kind: 'retake', parts: 0, cut: [], override: R.r.ok ? null : 'retake given though the retake rule did not clear it (' + (retakeWhy(R.r) || 'not cleared') + ')' }); });
      if (M.mode === 'score') {   // the sheet stays open, with Print tickets and Print report
        const S = M.sc, rows = sitUnder(S.course, S.unit, S.cutoff), ticked = rows.filter(scOn), had = rows.filter(r => r.has);
        const made = await sitMake(reqs); X.cutoff = S.cutoff; save();
        const sent = sitConnected() ? await sitSend(made) : null;
        S.done = { course: S.course, unit: S.unit, made: made.length, had: had.length, waiting: sitAll().filter(t => made.some(x => x.tid === t.tid) && t.state === 'made').length, who: ticked.map(scKey) };
        render(); paint(); if (!(sent && sent.left)) toast(`${plural(made.length, 'retake ticket')} made.`, false, 4000); return; }
      const made = await sitMake(reqs); close(); view.xv = 'tickets'; render();
      const sent = sitConnected() ? await sitSend(made) : null; if (sent && sent.left) return;   // what went wrong is already said
      toast(`${plural(made.length, 'ticket')} made${sitConnected() ? '' : ': they wait here until they are sent or saved as a file'}. Print ${made.length === 1 ? 'it' : 'them'} from Tickets.`, false, 6000); });
  }
  paint();
  if (sitConnected() && (!cat || Date.now() - Date.parse(cat.at) > 60000)) sitCatalog(true).then(() => { if (!m.classList.contains('hidden') && m.querySelector('.skPanel')) { const had = !!cat; cat = sitS().catalog; if (!had && cat) { M.unit = firstUnit(M.course); M.sc.unit = scoreUnit(M.sc.course); M.rows = [newRow()]; M.ret.forEach((r, n) => { r.sg = sitSuggest(s, n); r.unit = r.sg.length ? r.sg[0].unit : firstUnit(M.course); }); } paint(); } });
}

/* ---------------------------------------------------------------- Live (Tests › Live): the site's board with names */
const SIT_STW = { new: 'Not started', open: 'Working', held: 'Held', kept: 'Kept', finished: 'Finished', sealed: 'Turned in' };
const SIT_LOOKW = { time: 'out of time', away: 'away', idle: 'idle', net: 'network', late: 'from an earlier sitting' };
function renderLive(s) {
  $('#gridwrap').innerHTML = `<div class="grades xt xk"><div class="xtTop"><h2 class="xtTitle">Live</h2><div class="xtTopR">${sitBarHtml()}${xtStatusHtml()}</div></div><div id="skLive"></div></div>`;
  const cb = $('#gridwrap #xtConnBtn'); if (cb) cb.onclick = () => { view.xv = 'results'; view.connect = true; render(); };
  sitPaintLive(); if (sitConnected()) sitBoardStart();
}
function sitPaintLive() {
  const el = $('#skLive'); if (!el) return; const B = sitBoardNow; const H = sitMasked();
  if (!sitConnected()) { el.innerHTML = `<p class="ghint">Connect to the site to see the room.</p>`; return; }
  if (!B) { el.innerHTML = sitBoardErr ? `<div class="notice"><span>${ico('warn')}</span><span>${esc(SIT_PASSW[sitBoardErr] || 'Tally couldn\'t reach the site.')} It tries again every few seconds.</span></div>` : `<p class="xtProg"><span class="xtSpin" aria-hidden="true"></span>Asking the site…</p>`; return; }
  const rows = B.rows.slice(); const T = sitS().tickets;
  const who = r => { const t = r.tid && T[r.tid]; const w = t && (sitStudent(t) || t.student); return { t, w }; };
  rows.sort((a, b) => { const A = who(a), Bb = who(b); return (A.w ? 0 : 1) - (Bb.w ? 0 : 1) || norm(A.w ? A.w.n : a.tag || '').localeCompare(norm(Bb.w ? Bb.w.n : b.tag || '')); });
  const cnt = k => rows.filter(r => r.status === k).length; const R = B.room;
  const mins = v => v == null ? '' : v <= 0 ? '0 min' : Math.ceil(v / 60) + ' min';
  el.innerHTML = `${sitBoardErr ? `<div class="notice"><span>${ico('warn')}</span><span>The site couldn't be reached just now: this is from ${esc(EX().hm(sitBoardAt))}.</span></div>` : ''}
    <div class="gcards">${R ? `<div class="gcard"><small>Room code</small><b class="skRoom">${esc(H ? '••••' : R.code)}</b><span>${esc(R.label)}${R.ends ? ' · ends ' + esc(EX().hm(R.ends)) : ''}${R.wrap ? ' · wrapping up' : ''}${R.hold ? ' · everyone held' : ''}</span></div>` : '<div class="gcard"><small>Room</small><b>—</b><span>no sitting open</span></div>'}
      <div class="gcard"><small>Working</small><b>${cnt('open')}</b></div><div class="gcard"><small>Held</small><b>${cnt('held')}</b></div><div class="gcard"><small>Finished</small><b>${cnt('finished') + cnt('sealed')}</b></div><div class="gcard"><small>Not started</small><b>${cnt('new')}</b></div></div>
    ${rows.length ? `<section class="gsec xtTable"><table class="checkTable xtList skLive"><thead><tr><th>Student</th><th>Assessment</th><th class="num">Question</th><th class="num">Time left</th><th class="num">Away</th><th>State</th><th></th></tr></thead><tbody>${rows.map((r, i) => { const { t, w } = who(r);
      const nm = w ? `<span class="nm">${esc(sitName(w))}</span><small class="xtHow">${esc(r.tag || (t && t.tag) || '')}</small>` : `<span class="nm skTagOnly">${esc(r.tag || 'no tag')}</span>`;
      const line = t ? EX().ticketLine(t, t.scopeName) : r.course ? EX().ticketLine({ course: r.course, unit: r.unit, scope: r.scope, kind: r.kind, part: r.part, parts: r.parts }, r.name) : (r.name || '');
      const q = r.status === 'new' ? '' : `${r.cur != null && typeof r.cur === 'number' ? r.cur : r.front ?? '?'} of ${r.total ?? '?'}`;
      const look = r.look.length ? `<small class="skLook">${esc(r.look.map(x => SIT_LOOKW[x]).join(', '))}</small>` : '';
      const main = !r.id ? '' : r.status === 'open' ? `<button class="pill small pale" data-skact="${i}" data-a="hold">Hold</button>` : r.status === 'held' ? `<button class="pill small" data-skact="${i}" data-a="resume">Resume</button>` : r.status === 'kept' ? `<button class="pill small pale" data-skact="${i}" data-a="final">Make final</button>` : '';
      return `<tr class="${r.look.length ? 'look' : ''}"><td class="stu">${nm}</td><td>${esc(line)}</td><td class="num">${esc(q)}</td><td class="num ${r.look.includes('time') ? 'away' : ''}">${['open', 'held', 'kept'].includes(r.status) ? esc(mins(r.left)) : ''}</td><td class="num ${r.away ? 'away' : ''}">${r.status === 'new' ? '' : r.away ?? 0}</td><td><span class="skState st-${r.status}">${esc(SIT_STW[r.status])}</span>${r.keep ? ' <small class="xtHow">keep</small>' : ''}${look}</td><td class="skActs1"><span class="skRowBtns">${main}${r.id && ['open', 'held', 'kept'].includes(r.status) ? `<button class="linkbtn" data-skmore="${i}" aria-label="More for ${esc(w ? sitName(w) : r.tag || 'this test')}">More</button>` : ''}</span></td></tr>`; }).join('')}</tbody></table>
      <p class="ghint">From the site at ${esc(EX().hm(sitBoardAt))}; it refreshes every 5 seconds while this is open.</p></section>` : `<div class="gempty xtEmpty"><h3>Nobody is testing</h3><p>Start a sitting in the cockpit (Tests › Run a test); the room shows here.</p></div>`}`;
  el.querySelectorAll('[data-skact]').forEach(b => b.onclick = async () => { const r = rows[+b.dataset.skact]; if (b.dataset.a === 'final' && !await ask(`Make this kept test final as it stands? Questions never reached earn nothing.`, 'Make final')) return; sitRowAct(r, b.dataset.a); });
  el.querySelectorAll('[data-skmore]').forEach(b => b.onclick = () => sitRowMore(rows[+b.dataset.skmore]));
}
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
    <div class="rp-actions"><button class="pill small" id="pSitMake">Make tickets</button>${live.length ? `<button class="pill small pale" id="pSitPrint">Print ${live.length === 1 ? 'it' : 'all ' + live.length}</button>` : ''}</div>
    ${ov.length ? `<h4 class="subh">Overrides</h4><ul class="skPList">${ov.slice(0, 20).map(o => `<li><span>${esc(o.what)}</span><small>${esc(o.on)} · ${esc(EX().hm(o.at))} ${esc(fmtDate(localDay(new Date(o.at).toISOString())))} · ${esc(o.by)}</small></li>`).join('')}</ul>` : ''}</section>`;
}
function sitProfileWire(sec, name) {
  const el = $('#pSit'); if (!el) return;
  el.querySelectorAll('[data-mult]').forEach(b => b.onclick = () => { sitSetMult(sec.key, name, +b.dataset.mult); render(); toast(`Time: ${esc(SIT_MULT[+b.dataset.mult])}. Tickets made from now on carry it.`, false, 3500); });
  const mk = $('#pSitMake'); if (mk) mk.onclick = () => sitMakeSheet(sec, 'student', { who: { sec: sec.key, n: name } });
  const pr = $('#pSitPrint'); if (pr) pr.onclick = () => sitPrint(sitAll().filter(t => { const w = sitStudent(t) || t.student; return sitLive(t) && w.sec === sec.key && w.n === name; }), 'student');
}
