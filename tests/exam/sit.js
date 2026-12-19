/* A stand-in for the site's ticket addresses (SIT_DESIGN.md, "Tally's addresses"; 12 Dec 2026), mounted by tests/exam/site.js.
   It behaves as the contract says, as strictly as the real site must:
     POST /api/tally/pass            409 unproven until the pairing is proven; 10 an hour (429); → {pass: the locked {v, pass, ends}},
                                     sealed with vendor/seal.js to the Tally key pasted into the cockpit and signed with the site's key
     every other /api/tally/ route   needs Authorization: Bearer <a pass it gave out, not past its end> (401 {error: 'pass'})
     GET  /api/tally/catalog         two courses, their units, sections (title, points, questions) and lessons
     PUT  /api/tally/tickets         {batch, tickets: [...]} → {ok, added, dup: [tid], bad: [{i, error}]}; a key the contract does not
                                     list is refused, every field is checked as the store pins it; at most 400
     POST /api/tally/void            {tids} → {ok, voided} (an unused ticket stops; a used one is left alone)
     GET  /api/tally/board           {on, now, room, counts, rows, needs, forms}: today's tests and the waiting tickets of the room's period
     POST /api/tally/row             {id, act, minutes} → {ok}: hold, resume, end, final, keep, unkeep, time, move
     GET  /api/tally/records?since=  {records: [{code, finished, record}], next}: NO tid beside a record (the coordinator, 12 Dec);
                                     the record is a real v: 2 record, locked to Tally's key; pages of 3
     GET  /api/tally/watch?id=       (19 Dec 2026) one test as it stands: {id, status, now, seen, saves, lock, front, total, cur, answered,
                                     right, parts: [{q, id, type, typed, v, almost, flag, locked, changes}]}, the reached parts only, no key;
                                     a locked test {id, status: 'sealed', now, points, of}; 400 body, 404 no test. This stand-in does not
                                     judge: a suite says what each part holds and what the judge says of it (/__ctl/sit/answers)
   And for the suites (/__ctl/sit/…): finish {…, ended, unreached, foreign (the record named by a later sitting's ticket)} ·
   prove · off {off} (the engine off: 404 {error: 'off'}) · late {minutes} (the newest record's
   finish moved back, as one locked minutes after it finished) · room {per, label, base} · start {tid} · finish {tid, points, of, keep, ended} ·
   keep {tid, used} · at {tid, cur, front, answered, flagged, away, awaySec, seen, used} (a test moved along) · close (the 4:15 close: locked rows lose tag and tid) · preload {tids} (codes the site already holds) ·
   down {routes: [...]} (those routes fail) · answers {tid, parts: [...], saves} (what a test's parts hold, for the watch) · old {watch}
   (a site from before the watch: that address is 404 {error: 'no route'}) · state (everything it holds, and every request with its body). */
'use strict';
const path = require('path'), crypto = require('crypto');
const SEAL = require(path.join(__dirname, '..', '..', 'vendor', 'seal.js'));
const F = require('./fixtures.js');
const KEYS = ['tid', 'tag', 'per', 'course', 'unit', 'scope', 'kind', 'part', 'parts', 'cut', 'mult', 'after', 'cont'];
const CATALOG = { courses: [
  { course: 'm7', units: [
    { unit: 9, title: 'Expressions', kit: '7f3a9c21b04e', cv: 3, sections: [{ title: 'Like terms', points: 10, questions: 5 }, { title: 'Distributing', points: 12, questions: 6 }, { title: 'Factoring', points: 8, questions: 4 }], lessons: [{ scope: 'lesson-9.01', name: 'Lesson 9.01 · Like terms' }] },
    { unit: 10, title: 'Equations and Inequalities', kit: '7f3a9c21b04e', cv: 3, sections: [{ title: 'One-step', points: 8, questions: 4 }, { title: 'Two-step', points: 10, questions: 5 }, { title: 'Inequalities', points: 12, questions: 6 }, { title: 'Word problems', points: 10, questions: 4 }],
      lessons: [{ scope: 'lesson-10.03', name: 'Lesson 10.03 · Writing inequalities' }, { scope: 'lesson-10.09+10', name: 'Lessons 10.09 and 10.10 · Review' }] },
    { unit: 11, title: 'Geometry', kit: '7f3a9c21b04e', cv: 3, sections: [{ title: 'Angles', points: 10, questions: 5 }, { title: 'Area', points: 10, questions: 5 }], lessons: [] }] },
  { course: 'a7', units: [{ unit: 4, title: 'Proportional Relationships', kit: '7f3a9c21b04e', cv: 3, sections: [{ title: 'Ratios', points: 10, questions: 5 }, { title: 'Graphs', points: 10, questions: 5 }], lessons: [] }] }] };
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const hex = n => crypto.randomBytes(n).toString('hex');

function mount(st) {
  const S = st.sit = { proven: false, passes: new Map(), passTimes: [], tickets: new Map(), tests: new Map(), records: [], acts: [], log: [], room: null, on: true, down: new Set(), closed: false };
  const unitOf = (c, u) => { const C = CATALOG.courses.find(x => x.course === c); return C && C.units.find(x => x.unit === u); };
  function checkTicket(t, have) {
    if (!t || typeof t !== 'object' || Array.isArray(t)) return 'ticket';
    for (const k of Object.keys(t)) if (!KEYS.includes(k)) return 'key';
    for (const k of KEYS) if (!(k in t)) return 'key';
    if (typeof t.tid !== 'string' || !/^[0-9a-f]{16}$/.test(t.tid)) return 'tid';
    if (typeof t.tag !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9 .-]{0,11}$/.test(t.tag)) return 'tag';
    if (typeof t.per !== 'string' || !/^[A-Za-z0-9]{0,3}$/.test(t.per)) return 'per';
    const u = unitOf(t.course, t.unit); if (!CATALOG.courses.some(c => c.course === t.course)) return 'course'; if (!u) return 'unit';
    if (typeof t.scope !== 'string' || (t.scope && !u.lessons.some(l => l.scope === t.scope))) return 'scope';
    if (!['test', 'retake', 'quiz', 'check'].includes(t.kind)) return 'kind';
    if (![100, 150, 200].includes(t.mult)) return 'mult';
    if (t.parts === 0) { if (t.part !== 0 || !Array.isArray(t.cut) || t.cut.length) return 'parts'; }
    else { if (t.scope !== '' || !(t.parts >= 2 && t.parts <= 4) || !(t.part >= 1 && t.part <= t.parts)) return 'parts';
      if (!Array.isArray(t.cut) || t.cut.length !== t.parts - 1 || t.cut.some((c, i) => !Number.isInteger(c) || c < 1 || c > u.sections.length - 1 || (i && c <= t.cut[i - 1]))) return 'cut'; }
    // as the real engine (sit.js checkTicket): a continue ticket names a kept test of the same assessment and part, with no after;
    // a later part names the part before it (same tag, unit, scope, parts and cut); Part 1 and a whole test have no after
    if (t.cont !== null) { const k = typeof t.cont === 'string' && S.tests.get(t.cont); if (!k || k.status !== 'kept' || t.after !== null || k.ticket.course !== t.course || k.ticket.unit !== t.unit || k.ticket.scope !== t.scope || k.ticket.part !== t.part || k.ticket.parts !== t.parts) return 'cont'; }
    else if (t.part > 1) { const q = typeof t.after === 'string' && (have.get(t.after) || S.tickets.get(t.after)); if (!q || q.course !== t.course || q.unit !== t.unit || q.scope !== t.scope || q.parts !== t.parts || q.part !== t.part - 1 || q.tag !== t.tag || JSON.stringify(q.cut) !== JSON.stringify(t.cut)) return 'after'; }
    else if (t.after !== null) return 'after';
    return null;
  }
  // a v: 2 record of a ticket's test, today's record shape (the fixtures' sitting) with the contract's added keys
  function record(test, o) {
    const base = JSON.parse(JSON.stringify(st.b.recs[(S.records.length * 7) % st.b.recs.length].record)); const t = test.ticket;
    const code = SEAL.newCode(); const now = Date.now();
    const parts = base.parts.map((p, i) => ({ ...p, ...(o.unreached && i >= base.parts.length - o.unreached ? { reached: false, v: 'blank', typed: null } : {}) }));
    const rec = { ...base, v: 2, code, id: test.id, course: t.course, unit: t.unit, ...(t.scope ? { scope: t.scope, scopeName: (unitOf(t.course, t.unit).lessons.find(l => l.scope === t.scope) || {}).name } : {}),
      site: { ...base.site, started: test.first, finished: now, limit: null }, parts, points: o.points != null ? o.points : base.points, of: o.of != null ? o.of : base.of,
      ticket: t.tid, tag: t.tag, kind: t.kind, part: t.part, nparts: t.parts, window: [0, base.parts.length], reached: base.parts.length - (o.unreached || 0), mult: t.mult,
      allow: test.allow, used: o.used != null ? o.used : 1500, ended: o.ended || 'student',
      sittings: [{ room: S.room ? S.room.id : now, label: S.room ? S.room.label : '', tid: t.tid, started: test.first, ended: now, how: o.ended || 'student', qoff: 0, front: base.parts.length, away: 0, awaySeconds: 0, log: null }],
      acts: S.acts.filter(a => a.id === test.id).map(a => ({ at: a.at, act: a.act, by: 'tally', ...(a.minutes ? { minutes: a.minutes } : {}) })) };
    // a continued test is named by its last sitting's ticket; the first sitting's is in sittings[0].tid (the site's SIT_NOTES)
    if (o.foreign) { const other = hex(8); rec.ticket = other; rec.sittings = [rec.sittings[0], { ...rec.sittings[0], tid: other }]; }
    return rec;
  }
  const authOk = req => { const h = String(req.headers.authorization || ''); const m = /^Bearer (\S+)$/.exec(h); if (!m) return false; const e = S.passes.get(sha(m[1])); return !!e && e > Date.now(); };
  const row = (x, i) => ({ id: x.id, tid: x.lockedAt && S.closed ? undefined : x.ticket.tid, tag: x.lockedAt && S.closed ? undefined : x.ticket.tag, per: x.ticket.per, course: x.ticket.course, unit: x.ticket.unit, scope: x.ticket.scope, name: 'Unit ' + x.ticket.unit, kind: x.ticket.kind, part: x.ticket.part, parts: x.ticket.parts,
    status: x.status, cur: x.cur || x.front, front: x.front, total: 18, answered: x.answered != null ? x.answered : x.front - 1, flagged: x.flagged || 0, left: x.allow + x.added - x.used, allow: x.allow, mult: x.ticket.mult, away: x.away || 0, awaySec: x.awaySec || 0, seen: x.seen || Date.now(), net: 'school',
    ...(x.lockedAt && x.points != null ? { points: x.points, of: x.of } : {}), keep: !!x.keep, look: ['open', 'held'].includes(x.status) ? [...(x.allow + x.added - x.used <= 0 ? ['time'] : []), ...(x.away > 0 ? ['away'] : [])] : [] });   // as the site's rowOf: out of time, and away once the student has left the test

  return async function handle(req, res, u, body, send) {
    const p = u.pathname;
    if (p.startsWith('/__ctl/sit/')) {
      const w = p.slice(11);
      if (w === 'prove') { S.proven = true; return send(200, { ok: true }); }
      if (w === 'room') { S.room = { id: Date.now(), code: 'K7QF', label: body.label || '4th period', per: body.per || '4', ends: Date.now() + 3600e3, base: body.base || 3000, wrap: false, hold: false, state: 'open' }; return send(200, { room: S.room }); }
      if (w === 'start') { const t = S.tickets.get(body.tid); if (!t || t.state !== 'new') return send(403, { error: 'used' }); t.state = 'used'; const id = hex(8);
        const kept = t.cont ? S.tests.get(t.cont) : null; const allow = kept ? kept.allow + kept.added - kept.used : Math.round((S.room ? S.room.base : 3000) * t.mult / 100);
        S.tests.set(id, { id, ticket: t, status: 'open', front: 1, allow, added: 0, used: body.used || 0, first: Date.now(), keep: false }); if (kept) kept.status = 'continued'; return send(200, { id }); }
      if (w === 'finish' || w === 'keep') { const x = [...S.tests.values()].find(y => (body.tid && y.ticket.tid === body.tid) || y.id === body.id); if (!x) return send(404, { error: 'none' });
        if (w === 'keep') { x.status = 'kept'; x.used = body.used != null ? body.used : x.used; return send(200, { id: x.id, left: x.allow + x.added - x.used }); }
        const rec = record(x, body); x.status = 'sealed'; x.lockedAt = Date.now(); x.points = rec.points; x.of = rec.of; const locked = await SEAL.seal(rec, st.siteNow.priv, body.otherKey ? st.keys.other.pub : st.tallyPub);
        S.records.push({ code: rec.code, finished: rec.site.finished, record: locked, rec }); return send(200, { code: rec.code, id: x.id }); }
      if (w === 'at') { const x = [...S.tests.values()].find(y => y.ticket.tid === body.tid); if (!x) return send(404, { error: 'none' });
        ['cur', 'front', 'answered', 'flagged', 'away', 'awaySec', 'seen', 'used'].forEach(k => { if (body[k] != null) x[k] = body[k]; }); if (body.cur != null && body.front == null && body.cur > x.front) x.front = body.cur; return send(200, { ok: true }); }
      if (w === 'close') { S.closed = true; return send(200, { ok: true }); }
      if (w === 'off') { S.off = !!body.off; return send(200, { off: S.off }); }
      if (w === 'late') { const x = S.records[S.records.length - 1]; if (x) { x.finished -= (body.minutes || 10) * 60e3; } return send(200, { ok: true }); }
      if (w === 'preload') { (body.tids || []).forEach(tid => S.tickets.set(tid, { tid, tag: body.tag || '9-99', per: body.per || '9', course: 'm7', unit: 10, scope: '', kind: 'test', part: 0, parts: 0, cut: [], mult: 100, after: null, cont: null, state: 'new', batch: 'other' })); return send(200, { ok: true }); }
      if (w === 'down') { S.down = new Set(body.routes || []); return send(200, { ok: true }); }
      if (w === 'answers') { const x = [...S.tests.values()].find(y => y.ticket.tid === body.tid); if (!x) return send(404, { error: 'none' }); x.parts = Array.isArray(body.parts) ? body.parts : []; x.saves = body.saves != null ? body.saves : (x.saves || 0) + 1; return send(200, { ok: true }); }
      if (w === 'old') { S.old = { watch: !!body.watch }; return send(200, { ok: true }); }
      if (w === 'state') return send(200, { tickets: [...S.tickets.values()], tests: [...S.tests.values()].map(x => ({ ...x, ticket: x.ticket.tid })), acts: S.acts, log: S.log, records: S.records.map(r => ({ code: r.code, finished: r.finished })), passes: S.passes.size, passMade: S.passMade || 0, recAsks: S.recAsks || [] });
      return send(404, { error: 'ctl' });
    }
    if (!p.startsWith('/api/tally/')) return false;
    S.log.push({ method: req.method, path: p + u.search, headers: { ...req.headers }, body: body === undefined ? null : body });
    if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, PUT', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '600' }); res.end(); return true; }
    const r = p.slice(11);
    if (S.down.has(r)) { req.socket.destroy(); return true; }
    if (S.off) return send(404, { error: 'off' });   // the engine off: every Tally address, the pass and the catalog too (preflights still answered)
    if (r === 'pass' && req.method === 'POST') {
      if (!st.tallyPub || !S.proven) return send(409, { error: 'unproven' });
      S.passTimes = S.passTimes.filter(t => t > Date.now() - 3600e3); if (S.passTimes.length >= 10) return send(429, { error: 'wait' }); S.passTimes.push(Date.now());
      const pass = hex(16), ends = Date.now() + 18 * 3600e3, made = Date.now(); S.passes.set(sha(pass), ends); S.passMade = (S.passMade || 0) + 1;
      return send(200, { pass: await SEAL.seal({ v: 1, kind: 'tally-pass', pass, ends, made }, st.siteNow.priv, st.tallyPub), ends });   // as sit.js makePass
    }
    if (!authOk(req)) return send(401, { error: 'pass' });
    if (r === 'catalog' && req.method === 'GET') return send(200, { on: S.on, now: Date.now(), units: CATALOG.courses.flatMap(c => c.units.map(u => ({ course: c.course, ...JSON.parse(JSON.stringify(u)) }))) });   // the real site's layout (sit.js catalog())
    if (r === 'tickets' && req.method === 'PUT') {
      if (!body || typeof body.batch !== 'string' || !Array.isArray(body.tickets) || Object.keys(body).some(k => !['batch', 'tickets'].includes(k))) return send(400, { error: 'body' });
      if (body.tickets.length > 400) return send(400, { error: 'many' });
      const dup = [], bad = [], have = new Map(); let added = 0;
      body.tickets.forEach(t => { if (t && typeof t.tid === 'string') have.set(t.tid, t); });
      body.tickets.forEach((t, i) => { const e = checkTicket(t, have); if (e) { bad.push({ i, error: e }); return; } if (S.tickets.has(t.tid)) { dup.push(t.tid); return; }
        S.tickets.set(t.tid, { ...t, state: 'new', batch: body.batch, got: Date.now() }); added++; });
      return send(200, { ok: true, added, dup, bad });
    }
    if (r === 'void' && req.method === 'POST') { if (!body || !Array.isArray(body.tids)) return send(400, { error: 'body' }); let n = 0; body.tids.forEach(tid => { const t = S.tickets.get(tid); if (t && t.state === 'new') { t.state = 'void'; n++; } }); return send(200, { ok: true, voided: n }); }
    if (r === 'board' && req.method === 'GET') {
      const rows = [...S.tests.values()].filter(x => x.status !== 'continued').map(row).map(o => { Object.keys(o).forEach(k => o[k] === undefined && delete o[k]); return o; });
      if (S.room) [...S.tickets.values()].filter(t => t.state === 'new' && t.per === S.room.per).forEach(t => rows.push({ tid: t.tid, tag: t.tag, per: t.per, course: t.course, unit: t.unit, scope: t.scope, name: 'Unit ' + t.unit, kind: t.kind, part: t.part, parts: t.parts, status: 'new', mult: t.mult, look: [] }));
      return send(200, { on: S.on, now: Date.now(), room: S.room, counts: {}, rows, needs: [], forms: [] });
    }
    if (r === 'row' && req.method === 'POST') {
      const x = body && S.tests.get(body.id); if (!x) return send(404, { error: 'none' }); const a = body.act;
      if (!['hold', 'resume', 'end', 'final', 'keep', 'unkeep', 'time', 'move', 'unlock'].includes(a)) return send(400, { error: 'act' });
      if (a === 'time' && !(Number.isInteger(body.minutes) && body.minutes >= 1 && body.minutes <= 120)) return send(400, { error: 'minutes' });
      if (a === 'hold') x.status = 'held'; if (a === 'resume') x.status = 'open'; if (a === 'keep') x.keep = true; if (a === 'unkeep') x.keep = false; if (a === 'time') x.added += body.minutes * 60;
      if (a === 'end') x.status = (x.ticket.mult > 100 && x.allow + x.added - x.used > 0) || x.keep ? 'kept' : 'finished';
      if (a === 'final') x.status = 'finished';
      S.acts.push({ at: Date.now(), id: x.id, act: a, ...(a === 'time' ? { minutes: body.minutes } : {}) }); return send(200, { ok: true });
    }
    if (r === 'watch') {
      // as sit.js watch(): Tally's pass (checked above), GET only, the test's id and nothing else; the reached parts and no key
      if (S.old && S.old.watch) return send(404, { error: 'no route' });
      if (req.method !== 'GET') return send(404, { error: 'no route' });
      const id = u.searchParams.get('id'); if ([...u.searchParams.keys()].join() !== 'id' || !/^[0-9a-f]{16}$/.test(id || '')) return send(400, { error: 'body' });
      const x = S.tests.get(id); if (!x || x.status === 'continued') return send(404, { error: 'no test' });
      if (x.status === 'sealed') return send(200, { id, status: 'sealed', now: Date.now(), points: x.points != null ? x.points : null, of: x.of != null ? x.of : null });
      const blank = v => v == null || (typeof v === 'string' ? !v.trim() : Array.isArray(v) ? v.every(blank) : typeof v === 'object' ? !Object.keys(v).length : false);
      const parts = (x.parts || []).filter(p => p.q <= x.front).map(p => ({ q: p.q, id: p.id, type: p.type, typed: p.typed == null ? null : p.typed, v: blank(p.typed) ? 'blank' : p.v, almost: !!p.almost, flag: !!p.flag, locked: !!p.locked, changes: p.changes || 0 }));
      return send(200, { id, status: x.status, now: Date.now(), seen: x.seen != null ? x.seen : null, saves: x.saves || 0, lock: x.lock || 0, front: x.front, total: 18, cur: x.cur != null ? x.cur : null,
        answered: parts.filter(p => !blank(p.typed)).length, right: parts.filter(p => !blank(p.typed) && p.v === 'right').length, parts });
    }
    if (r === 'records' && req.method === 'GET') {
      // as sit.js records(): since inclusive; a page (3 here) ends between two finish times; next is the finish time to go on from
      const since = +u.searchParams.get('since') || 0; const l = S.records.filter(x => x.finished >= since).sort((a, b) => a.finished - b.finished || (a.code < b.code ? -1 : 1));
      let page = l.slice(0, 3), next = l.length > 3 ? l[3].finished : null; if (next != null) while (page.length > 1 && page[page.length - 1].finished === next) page.pop();
      S.recAsks = (S.recAsks || []).concat([since]);
      return send(200, { records: page.map(x => ({ code: x.code, finished: x.finished, record: x.record })), next });
    }
    return send(404, { error: 'no route' });
  };
}
module.exports = { mount, CATALOG, KEYS };
