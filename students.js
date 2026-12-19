/* ---------- students.js — Students: every student in one place, for the teacher ----------
   Spliced into app.js's closure. Teacher-only: never reachable from the projected Race/Data Lab, and the Names toggle
   masks names here as everywhere. Three surfaces:
     · Students (view.mode 'students'): every student of every class, searchable, with grade, change, missing, IXL.
     · A student's page (view.mode 'student', view.stu = { key, name }): the grade now and at the end of each closed
       quarter, trends across the year, every assignment and assessment, IXL by unit, and what would move the grade.
     · Show student (#show): the what-ifs turned toward the student: only their numbers, sliders they can drag,
       nothing else on screen until the teacher holds to exit. */

const tcase = s => String(s || '').toLowerCase().replace(/(^|[\s\-'])([a-z])/g, (m, p, c) => p + c.toUpperCase()).replace(/\bMc([a-z])/g, (m, c) => 'Mc' + c.toUpperCase()).replace(/\bO'([a-z])/g, (m, c) => "O'" + c.toUpperCase());
// "LAST, FIRST MIDDLE" → "First Last"; anything else title-cased as it is.
const niceName = d => { const m = String(d || '').match(/^([^,]+),\s*(.+)$/); return m ? tcase(m[2].split(/\s+/)[0] + ' ' + m[1]) : tcase(d); };
const firstName = d => { const m = String(d || '').match(/^[^,]+,\s*(\S+)/); return tcase(m ? m[1] : String(d || '').split(/\s+/)[0]); };
const mean = a => { const v = a.filter(x => x != null); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null; };

// Name matching is the expensive part (buildRows), so one screen reads each class's rows once: renderStudentsView and
// renderProfile reset the cache, everything they call shares it.
let rowCache = new Map();
const cachedRows = (sec, kind) => { const k = sec.key + '|' + kind; if (!rowCache.has(k)) rowCache.set(k, kind === 'gb' ? gbRows(sec) : buildRows(sec)); return rowCache.get(k); };
// Where a student sits in a class: their gradebook row (gi, -1 if none) and IXL row (ixl, null if unmatched).
// Where a name sits in a list: the exact name when one entry has it, else the plain name (norm) when one entry has that.
// Two students of one name are told apart by the mark the import gives them (uniqueNames), which norm() strips, so a
// plain name two entries share finds neither (15 Nov 2026 audit, WIF-01: the second of a pair got the first one's numbers).
function nameAt(names, name, ok) { const one = t => { let hit = -1, n = 0; names.forEach((x, j) => { if (t(x) && (!ok || ok(j))) { hit = j; n++; } }); return n === 1 ? hit : n ? -2 : -1; };
  const e = one(x => x === name); if (e !== -1) return e < 0 ? -1 : e; const nn = norm(name); const r = one(x => norm(x) === nn); return r < 0 ? -1 : r; }
// A student's row in one gradebook: the Focus ID first (a kept quarter can hold the names without the mark), then the
// name as nameAt reads it, never a row that carries another student's ID.
function gbIndex(gb, name, id) {
  if (!gb || !Array.isArray(gb.students)) return -1; const ids = Array.isArray(gb.ids) ? gb.ids : []; const key = gbIdKey; const me = key(id);
  if (me) { const k = ids.findIndex(x => key(x) === me); if (k >= 0) return k; }
  return nameAt(gb.students, name, me ? j => !key(ids[j]) : null);
}
// The key a student's own records are kept under (notes, family, the report log, conference edits): the plain name, as
// always, unless another student of the class has the same plain name; then the Focus ID (the marked name when the
// export has no IDs). An entry already kept under a plain name two students share is shown to neither, and kept
// (15 Nov 2026 audit, round 2: the second of a pair was shown the first one's notes and parent's phone number).
function stuKey(sec, name) {
  const nn = norm(name); const gb = sec && sec.grades; if (!gb || !Array.isArray(gb.students) || gb.students.filter(x => norm(x) === nn).length < 2) return nn;
  const i = gbIndex(gb, name); const id = i >= 0 && Array.isArray(gb.ids) ? String(gb.ids[i] == null ? '' : gb.ids[i]).replace(/\s+/g, '') : ''; return id ? 'id:' + id : 'n:' + name;
}
function findStudent(sec, name) {
  const nn = norm(name); const gb = sec.grades;
  let gi = gbIndex(gb, name);
  let row = gi >= 0 ? cachedRows(sec, 'gb')[gi] : null;
  /* the roster's row by plain name only when that name is no one else's (15 Nov 2026 audit, CON-01: the second of a pair was shown the first one's IXL) */
  if (!row || row.ixl == null) { const same = cachedRows(sec, 'all').filter(r => norm(r.display) === nn && r.status !== 'ixlOnly'); const r2 = same.length === 1 && (!gb || gb.students.filter(n => norm(n) === nn).length <= 1) ? same[0] : null; if (r2) row = r2; }
  return { gi, ixl: row && row.ixl != null ? row.ixl : null, row, noAccount: !!(row && row.status === 'noAccount'), id: row && row.id ? row.id : (gb && gi >= 0 && gb.ids ? gb.ids[gi] : '') };
}
// The students of a class, in Focus order: the roster rows (the gradebook's list when one is loaded).
function classStudents(sec) {
  if (sec.placeholder) return [];
  const rows = cachedRows(sec, 'all').filter(r => r.status !== 'ixlOnly'); const seen = new Set(rows.map(r => norm(r.display)));
  const extra = sec.grades ? sec.grades.students.filter(n => !seen.has(norm(n))) : [];
  return rows.map(r => r.display).concat(extra);
}
// IXL for one student: per assigned unit (points, own total, skills below goal / not started), split open vs closed.
function ixlFor(sec, si) {
  if (si == null) return null; const t = sec.threshold;
  const units = unitsOf(sec).filter(u => u.assigned && u.total).map(u => { const own = activeFor(sec, u, si);
    return { u, q: unitQuarterOf(sec, u), closed: unitClosed(sec, u), p: points(sec, u, si), n: own.length,
      below: own.filter(k => { const v = eff(sec, k, si); return v != null && v < t; }).map(k => ({ name: sec.skills[k].name, v: eff(sec, k, si) })),
      notStarted: own.filter(k => eff(sec, k, si) == null).map(k => sec.skills[k].name) }; });
  const open = units.filter(x => !x.closed); const basis = open.length ? open : units;
  const done = basis.reduce((a, x) => a + x.p, 0), poss = basis.reduce((a, x) => a + x.n, 0);
  return { units, open, done, poss, pct: poss ? done / poss * 100 : null, basisClosed: !open.length && units.length > 0 };
}
// Skills at goal on today's assigned units at each IXL import (the same reading the Race uses), and the class mean.
// Counted on the units ixlFor counts (the open ones once a quarter closes), so the tile's figures share one basis (15 Nov
// 2026 audit, WIF-10); an import kept without per-unit counts has no figure on that narrower basis.
function ixlTrend(sec, si) {
  const hist = sec.history || []; if (!hist.length || si == null) return null; const key = ixlKeyAt(sec, si);
  const all = unitsOf(sec).filter(u => u.assigned); const ix = ixlFor(sec, si); const units = ix && ix.open.length ? ix.open.map(x => x.u) : all; const whole = all.filter(u => u.total).every(u => units.some(x => x.name === u.name));
  const val = (h, k) => h.pu ? units.reduce((a, u) => a + ((h.pu[u.name] || {})[k] || 0), 0) : (whole && h.per[k] != null ? h.per[k] : null);
  const pop = new Set(population(sec).map(x => x.key)); const inClass = h => { const ks = Object.keys(h.per).filter(k => pop.has(k)); return ks.length ? ks : Object.keys(h.per); };   // the roster-matched class, as on the Race and the grid
  return { dates: hist.map(h => h.date), mine: hist.map(h => h.per[key] == null ? null : val(h, key)), cls: hist.map(h => mean(inClass(h).map(k => val(h, k)))) };
}
// Every gradebook this student appears in, oldest quarter first: the closed archives, then the open gradebook.
function studentBooks(sec, name) {
  const out = []; const id = findStudent(sec, name).id;
  for (let n = 1; n <= 4; n++) { const s = qSec(sec, n); if (!s || !s._arch) continue; const i = gbIndex(s.grades, name, id); if (i >= 0) out.push({ q: n, closed: true, final: s._closed, s, i }); }
  if (sec.grades) { const s = openSec(sec); const i = gbIndex(s.grades, name, id); if (i >= 0 && s.grades.assignments.length) out.push({ q: snapBasis(sec).q, closed: false, s, i }); }
  return out;
}
const cellOf = (a, i) => { const st = a.status ? a.status[i] : (a.values[i] == null ? 'blank' : 'score'); return { st, v: a.values[i] }; };
const avgPct = a => { const v = a.values.filter(x => x != null); return v.length && a.max ? v.reduce((x, y) => x + y, 0) / v.length / a.max * 100 : null; };
const isAssess = (s, a) => catIn(s, a) === 'Assessments' && !/\bixl\b/i.test(a.name) && a.max > 0;

// One summary line per student for the directory and the class navigation.
function studentSummary(sec, name) {
  const f = findStudent(sec, name); const o = openSec(sec); const out = { sec, name, f, grade: null, d: null, missing: 0, ixl: null, finals: [] };
  if (o && o.grades && f.gi >= 0 && o.grades.assignments.length) {
    const r = computeGrade(o, f.gi); out.grade = r; out.missing = o.grades.assignments.filter(a => a.status && a.status[f.gi] === 'missing').length;
    const prev = prevGradeSnap(o); if (prev && r && r.rounded != null) { const j = prev.students.indexOf(name); if (j >= 0 && prev.grade[j] != null) out.d = r.rounded - prev.grade[j]; if (j >= 0) out.dMissing = out.missing - prev.missing[j]; }
    out.sliding = (out.d != null && out.d <= -3) || out.dMissing > 0;
  }
  for (let n = 1; n <= 4; n++) { const k = qSec(sec, n); if (!k || !k._arch) continue; const a = sec.qArchive[n]; const i = gbIndex(a.gb, name, f.id); if (i >= 0 && a.final[i] != null) out.finals.push({ q: n, g: a.final[i], closed: k._closed }); }
  const ix = ixlFor(sec, f.ixl); if (ix) out.ixl = ix;
  return out;
}

/* ---------- Student notes ----------
   A dated log per student, kept on the class (sec.stuNotes[norm(name)] = [{ id, at, text }], newest last). Teacher-only:
   hidden while names are hidden, never on Show student, never in a Board file; carried by the backup and a full save. */
const NOTE_MAX = 2000;
function cleanNotes(o) { const out = {}; if (o && typeof o === 'object') for (const k of Object.keys(o)) { if (!SAFE_KEY(k) || !Array.isArray(o[k])) continue; const list = o[k].filter(n => n && typeof n.text === 'string' && n.text.trim() && typeof n.at === 'string').map(n => ({ id: typeof n.id === 'string' ? n.id.slice(0, 20) : Math.random().toString(36).slice(2, 10), at: n.at.slice(0, 30), text: n.text.slice(0, 2000) })).slice(-200); if (list.length) out[k] = list; } return out; }   /* a declaration: migrate() runs before this file's consts exist */
const notesOf = (sec, name) => ((sec.stuNotes || {})[stuKey(sec, name)] || []);
function addNote(sec, name, text) { text = String(text || '').trim().slice(0, NOTE_MAX); if (!text) return null; sec.stuNotes = sec.stuNotes || {}; const k = stuKey(sec, name); const n = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), at: new Date().toISOString(), text }; (sec.stuNotes[k] = sec.stuNotes[k] || []).push(n); return n; }
function dropNote(sec, name, id) { const k = stuKey(sec, name); const l = (sec.stuNotes || {})[k]; if (!l) return; sec.stuNotes[k] = l.filter(n => n.id !== id); if (!sec.stuNotes[k].length) delete sec.stuNotes[k]; }
function notesSection(sec, name) {
  const H = state.settings.hideNames; const list = notesOf(sec, name).slice().reverse();
  if (H) return `<section class="gsec" id="pNotes"><h3>Notes${list.length ? ` <small>${list.length}</small>` : ''}</h3><p class="ghint">Hidden while names are hidden.</p></section>`;
  return `<section class="gsec" id="pNotes"><h3>Notes${list.length ? ` <small>${list.length}</small>` : ''}</h3>
    <div class="noteAdd"><textarea id="noteText" rows="2" maxlength="${NOTE_MAX}" placeholder="New note" aria-label="New note"></textarea><button class="pill small" id="noteAdd">Add</button></div>
    ${list.length ? `<ul class="notes">${list.map(n => `<li data-nid="${esc(n.id)}"><time datetime="${esc(n.at)}">${esc(fmtDate(localDay(n.at)))}</time><p>${esc(n.text)}</p><button class="linkbtn" data-ndel="${esc(n.id)}" aria-label="Remove this note">Remove</button></li>`).join('')}</ul>` : ''}</section>`;
}
function wireNotes(sec, name) {
  const add = $('#noteAdd'), ta = $('#noteText'); if (!add || !ta) return;
  const go = () => { if (!ta.value.trim()) { toast('Type the note first.', false, 2500); ta.focus(); return; } if (addNote(sec, name, ta.value)) { save(); render(); const t = $('#noteText'); if (t) t.focus(); } };
  add.onclick = go; ta.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); go(); } };
  document.querySelectorAll('#pNotes [data-ndel]').forEach(b => b.onclick = async () => { if (!await ask('Remove this note?')) return; dropNote(sec, name, b.dataset.ndel); save(); render(); });
}

/* ---------- IXL Students Quickview (a PDF) ----------
   Analytics → Students Quickview, printed: for every student, every skill practised this school year with questions
   answered, time spent, the score they started at and where they are now, plus the student's totals and when they
   last practised (Croix, 25 Oct 2026: "I have pdfs with this data. Can you utilize it?"). What the Score Grid cannot
   say: effort (questions, minutes), recency, and practice outside the assigned units. Kept on the class as
   sec.practice[norm(ixlName)] = { asOf, questions, minutes, last, mastered, proficient, skills: { ID: [questions,
   minutes, start score, current score] } }, matched by the IXL name (the Quickview shows "Hayden Sutter"; the Score
   Grid "HAYDEN SUTTER"). The names of skills the class's own export doesn't list are kept once for the class, under
   sec.practice['#names'] = { ID: [name, grade] } (audit, 25 Oct 2026: a name on every student's every skill took
   most of the space). */
const MONTHS3 = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const QV_NAMES = '#names';
function parseMins(t) { const m = /(?:(\d+)\s*hr)?\s*(?:(\d+)\s*min)?/.exec(String(t || '')); if (/<\s*1\s*min/.test(t)) return 0; return (Number(m && m[1] || 0) * 60) + Number(m && m[2] || 0); }
const QV_GRADE = /^(\d{1,2}(?:st|nd|rd|th)|Pre-K|K|Alg(?:ebra)?\s?[12]|Geo(?:metry)?)(?=[\s(]|$)/;
function parseIxlQuickviewPdf(pages) {
  const clean = t => String(t || '').replace(/[\u0000-\u001F\u007F-\u009F\u00A0\u2000-\u200B\u202F\u205F\u3000\uFEFF]/g, ' ').replace(/\s+/g, ' ').trim();   // odd spaces and controls only: a name keeps its accents
  const flat = pages.flat().map(i => i.s).join(' ').replace(/\s+/g, ' ');
  if (!/STUDENTS\s+QUICKVIEW/i.test(flat)) return null;
  const dr = /DATE RANGE:\s*(.*?):\s*([A-Za-z]{3})\w*\.? (\d{1,2})(?:,? (\d{4}))?\s*[-–]\s*([A-Za-z]{3})\w*\.? (\d{1,2})(?:,? (\d{4}))?/.exec(flat);
  let asOf = todayISO(), range = '';
  if (dr) { const mo = MONTHS3.indexOf(dr[5].toLowerCase()) + 1; const start = Number(quarters().ends[0].slice(0, 4)); const y = dr[7] ? Number(dr[7]) : (mo >= 7 ? start : start + 1); if (mo) asOf = `${y}-${String(mo).padStart(2, '0')}-${String(Number(dr[6])).padStart(2, '0')}`; range = `${dr[2]} ${dr[3]} to ${dr[5]} ${dr[6]}`; }
  if (isNaN(new Date(asOf + 'T12:00:00'))) asOf = todayISO();
  const course = clean((/STUDENTS:\s*(.+?)\s+SKILL GRADES/i.exec(flat) || [])[1] || '').slice(0, 60);
  // "Practiced today / yesterday / 5 days ago / 2 weeks ago / Oct 3": days before the report's end date, or null
  const dayN = t => { t = String(t || ''); let m; if (/\btoday\b/i.test(t)) return 0; if (/\byesterday\b/i.test(t)) return 1;
    if ((m = /(\d+)\s+days?\s+ago/i.exec(t))) return Number(m[1]); if ((m = /(\d+|a|one)\s+weeks?\s+ago/i.exec(t))) return 7 * (Number(m[1]) || 1); if ((m = /(\d+|a|one)\s+months?\s+ago/i.exec(t))) return 30 * (Number(m[1]) || 1);
    if ((m = /practiced\s+(?:on\s+)?([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2})(?:,?\s+(\d{4}))?/i.exec(t))) { const mo = MONTHS3.indexOf(m[1].toLowerCase()) + 1; if (mo) { const a = new Date(asOf + 'T12:00:00'); const y = m[3] ? Number(m[3]) : (mo > a.getMonth() + 1 ? a.getFullYear() - 1 : a.getFullYear()); const d = new Date(y, mo - 1, Number(m[2]), 12); const n = Math.round((a - d) / 864e5); if (n >= 0 && n < 400) return n; } }
    return null; };
  const HEAD = /^(.*?[A-Za-z\u00C0-\u024F].*?)\s+([\d,]+)\s+questions?\b\s*(.*)$/i;
  /* A skill row, read from the left and the right rather than by one strict pattern (Croix, 25 Oct 2026: "the time
     spent is extremely hit or miss"): the grade token starts it; from the right, the current score, then the start
     score if there is one, then the time (which may be absent on a row), then the questions; what is left between the
     code and those numbers is the name with the three-character skill ID at its end. */
  const TIME = /^(?:<\s*1\s*min|\d+\s*hr(?:\s*\d+\s*min)?|\d+\s*min)$/;
  const row = text => { const m = /^(Alg(?:ebra)?\s?[12]|\S+)\s*(\([A-Z]+\.?\d*\))?\s+(.*)$/.exec(text); if (!m || !QV_GRADE.test(m[1])) return null;
    const toks = m[3].split(' ').filter(Boolean); const nums = [];   /* peel integers off the right */
    while (toks.length && /^\d+$/.test(toks[toks.length - 1]) && nums.length < 2) nums.unshift(Number(toks.pop()));
    if (!nums.length) return null;
    let min = null; for (let w = 4; w >= 1; w--) { const t = toks.slice(-w).join(' '); if (toks.length >= w && TIME.test(t)) { min = parseMins(t); toks.splice(-w); break; } }
    let q = null; if (toks.length && /^[\d,]+$/.test(toks[toks.length - 1])) q = Number(toks.pop().replace(/,/g, ''));
    if (toks.length < 2) return null; const id = toks[toks.length - 1]; if (!/^[A-Z0-9]{3}$/.test(id) || /^\d+$/.test(id)) return null;
    return { g: (m[1] + (m[2] ? ' ' + m[2] : '')).trim(), name: toks.slice(0, -1).join(' ').trim(), id, q: q == null ? 0 : q, min, from: nums.length === 2 ? nums[0] : 0, to: nums[nums.length - 1] }; };
  /* A row's text from its pieces wherever they sit (audit, 25 Oct 2026, the likely cause of the "hit or miss" time):
     a long name or a "1 hr 23 min" wraps onto a second line inside its cell, and the cells beside it sit centred
     between the two. The pieces are grouped into columns by where they overlap left to right, each column read top
     line first, the columns left to right. */
  const lineUp = items => { const lines = []; items.slice().sort((a, b) => b.y - a.y || a.x - b.x).forEach(i => { const ln = lines.find(l => Math.abs(l.y - i.y) <= 3); if (ln) ln.items.push(i); else lines.push({ y: i.y, items: [i] }); }); lines.forEach(l => l.items.sort((a, b) => a.x - b.x)); return lines; };
  const cellText = items => { const cells = []; items.slice().sort((a, b) => a.x - b.x).forEach(i => { const r = i.x + Math.max(0, Number(i.w) || 0); const c = cells[cells.length - 1]; if (c && i.x < c.r - 0.5) { c.r = Math.max(c.r, r); c.items.push(i); } else cells.push({ r, items: [i] }); });
    return cells.map(c => lineUp(c.items).map(l => l.items.map(i => i.s).join(' ')).join(' ')).join(' ').replace(/\s+/g, ' ').trim(); };
  const students = []; const byName = {}; let cur = null, last = null, bad = 0;
  pages.forEach(raw => {
    const its = raw.map(i => ({ ...i, s: clean(i.s) })).filter(i => i.s); const taken = new Set(); const events = [];
    lineUp(its).forEach(ln => { const text = ln.items.map(i => i.s).join(' ');
      if (QV_GRADE.test(ln.items[0].s) && !/\bquestions?\b/i.test(text)) return;   // a skill row: read below
      const h = HEAD.exec(text); const sa = /See all\s+(\d+)\s+skills?/i.exec(text); const mp = /(\d+)\s+Mastered\b[^\d]*(\d+)\s+Proficient/i.exec(text);
      if (h && !sa && !mp) { events.push({ y: ln.y, kind: 'head', h }); ln.items.forEach(i => taken.add(i)); }
      else if (sa || mp) { events.push({ y: ln.y, kind: 'end', seeAll: sa ? Number(sa[1]) : null, mp }); ln.items.forEach(i => taken.add(i)); }
      else if (/^Page \d+ of \d+|www\.ixl\.com/i.test(text)) ln.items.forEach(i => taken.add(i)); });
    // each skill row is anchored on its grade cell; every other piece goes to the anchor nearest it, never across a
    // student's header or the end of a student's list
    const cands = its.filter(i => !taken.has(i) && QV_GRADE.test(i.s)); const gx = cands.length ? Math.min(...cands.map(i => i.x)) : 0;
    const rows = cands.filter(i => i.x <= gx + 20).map(a => ({ y: a.y, kind: 'row', items: [a] })); const anchors = new Set(rows.map(r => r.items[0]));
    const between = (a, b) => events.some(e => e.y < Math.max(a, b) - 1 && e.y > Math.min(a, b) + 1);
    its.forEach(i => { if (taken.has(i) || anchors.has(i)) return; let best = null; rows.forEach(r => { const d = Math.abs(r.y - i.y); if (d <= 14 && !between(r.y, i.y) && (!best || d < best.d)) best = { r, d }; }); if (best) best.r.items.push(i); });
    [...events, ...rows].sort((a, b) => b.y - a.y).forEach(e => {
      if (e.kind === 'head') { const name = clean(e.h[1]); const k = norm(name); const rest = e.h[3] || ''; const tm = /((?:\d+\s*hr\s*)?(?:<\s*1\s*min|\d+\s*min)|\d+\s*hr)/i.exec(rest);
        if (cur && norm(cur.name) === k) return;   // the same student's header again at the top of a page: the list goes on
        cur = byName[k] || null; if (cur) return;   // the same student further on: one record
        cur = byName[k] = { name, questions: Number(e.h[2].replace(/,/g, '')), minutes: tm ? parseMins(tm[1]) : 0, days: dayN(rest), mastered: 0, proficient: 0, seeAll: null, rows: [] }; students.push(cur); return; }
      if (e.kind === 'end') { const b = cur || last; if (b) { if (e.seeAll != null) b.seeAll = e.seeAll; if (e.mp) { b.mastered = Number(e.mp[1]); b.proficient = Number(e.mp[2]); } } if (cur) { last = cur; cur = null; } return; }
      const r = row(cellText(e.items)); if (!cur || !r) { bad++; return; } if (!cur.rows.some(x => x.id === r.id)) cur.rows.push(r); });
  });
  const short = students.filter(st => st.seeAll != null && st.rows.length < st.seeAll).length;
  return { asOf, range, course, students, bad, short, kind: 'quickview' };
}
function cleanPractice(o) { const out = {}; const n = (v, hi) => { const x = Math.round(Number(v)); return Number.isFinite(x) ? Math.max(0, Math.min(hi, x)) : 0; };
  const day = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v)) && !isNaN(new Date(v + 'T12:00:00')) ? String(v) : ''; const ID = /^[A-Z0-9]{2,6}$/; const str = (v, k) => typeof v === 'string' ? v.slice(0, k) : '';
  const names = {}; const nm = o && typeof o === 'object' ? o[QV_NAMES] : null; if (nm && typeof nm === 'object') Object.keys(nm).forEach(id => { const x = nm[id]; if (ID.test(id) && Array.isArray(x)) names[id] = [str(x[0], 100), str(x[1], 16)]; });
  const used = new Set();
  if (o && typeof o === 'object') for (const k of Object.keys(o)) { const v = o[k]; if (k === QV_NAMES || !SAFE_KEY(k) || !v || typeof v !== 'object') continue; const skills = {};
    Object.keys(v.skills && typeof v.skills === 'object' ? v.skills : {}).slice(0, 400).forEach(id => { const x = v.skills[id]; if (!ID.test(id) || !x || typeof x !== 'object') return; used.add(id);
      if (Array.isArray(x)) { skills[id] = [n(x[0], 1e6), x[1] == null ? null : n(x[1], 1e5), n(x[2], 100), n(x[3], 100)]; return; }
      skills[id] = [n(x.q, 1e6), x.min == null ? null : n(x.min, 1e5), n(x.from, 100), n(x.to, 100)];   // the first format (25 Oct 2026) kept the name on each student
      if (!names[id] && (x.name || x.g)) names[id] = [str(x.name, 100), str(x.g, 16)]; });
    out[k] = { asOf: day(v.asOf), questions: n(v.questions, 1e7), minutes: n(v.minutes, 1e6), last: day(v.last), mastered: n(v.mastered, 1e4), proficient: n(v.proficient, 1e4), skills }; }
  const keep = {}; Object.keys(names).filter(id => used.has(id)).forEach(id => keep[id] = names[id]); if (Object.keys(keep).length) out[QV_NAMES] = keep;
  return out; }
const practiceOf = (sec, ixlName) => { const p = (sec.practice || {})[norm(ixlName)]; return p && p.skills ? p : null; };
const pSkill = (sec, id, a) => { if (!a) return null; const k = sec.skills.findIndex(sk => sk.id === id); const nm = ((sec.practice || {})[QV_NAMES] || {})[id]; return { q: a[0], min: a[1], from: a[2], to: a[3], name: k >= 0 ? sec.skills[k].name : nm ? nm[0] : id, g: nm ? nm[1] : '', k: k >= 0 ? k : null }; };
const daysBetween = (a, b) => a && b ? Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5) : null;
// Not practiced for a week or more before the Quickview's own date (audit: counted from today, an old Quickview made everyone idle).
const practiceIdle = p => { const n = p && p.last ? daysBetween(p.last, p.asOf || p.last) : null; return n != null && n >= 7; };
function importQuickview(fx, file, collect) {
  if (!fx.students.length) { const t = `${file}: no student blocks in this Quickview`; if (collect) collect.fails.push(t); else toast(esc(t) + '.', true, 8000); return; }
  const secs = state.order.map(k => state.sections[k]).filter(s => s && !s.board && !s.placeholder && s.students.length);
  const swap = nm => nm.split(/\s+/).length === 2 ? nm.split(/\s+/).reverse().join(' ') : nm;
  let matched = 0; const unmatched = []; const touched = new Set();
  fx.students.forEach(st => {
    const keys = [norm(st.name), norm(swap(st.name))]; let hit = false;
    secs.forEach(s => { const found = s.students.find(n => keys.includes(norm(n))); if (!found) return; hit = true; touched.add(s.key);
      s.practice = s.practice || {}; const names = s.practice[QV_NAMES] = s.practice[QV_NAMES] || {}; const known = new Set(s.skills.map(sk => sk.id).filter(Boolean));
      const skills = {}; st.rows.forEach(r => { skills[r.id] = [r.q, r.min, r.from, r.to]; if (!known.has(r.id)) names[r.id] = [r.name, r.g]; });
      const last = st.days == null ? '' : (() => { const d = new Date(fx.asOf + 'T12:00:00'); d.setDate(d.getDate() - st.days); return localDayOf(d.toISOString()); })();
      s.practice[norm(found)] = { asOf: fx.asOf, questions: st.questions, minutes: st.minutes, last, mastered: st.mastered, proficient: st.proficient, skills }; });
    if (hit) matched++; else unmatched.push(st.name);
  });
  touched.forEach(k => { const s = state.sections[k]; s.practice = cleanPractice(s.practice); });   // the numbers clamped and the names kept once, as a load would
  save();
  const lost = fx.bad ? ` · ${plural(fx.bad, 'skill row')} could not be read` : fx.short ? ` · for ${plural(fx.short, 'student')}, the PDF lists fewer skills than its "See all" count` : '';
  toast(`IXL Quickview${fx.range ? ` (${esc(fx.range)})` : ''}: ${plural(matched, 'student')} matched by IXL name in ${plural(touched.size, 'class')}: questions, time and when they last practiced, by skill${unmatched.length ? ` · <b>${unmatched.length} not in your classes</b>: ${unmatched.slice(0, 3).map(n => esc(shown(n))).join('; ')}${unmatched.length > 3 ? '…' : ''}` : ''}${lost}.`, false, 10000);
  if (collect) collect.lines.push({ label: `IXL Quickview${fx.course ? ' · ' + fx.course : ''}`, text: `${plural(matched, 'student')} matched in ${plural(touched.size, 'class')}${unmatched.length ? ` · ${unmatched.length} not in your classes` : ''}${lost}` });
  else render();
}
// The practice a student has on an assigned skill (by its permanent ID), if the Quickview knew it.
function skillPractice(sec, ixlName, k) { const pr = practiceOf(sec, ixlName); const id = sec.skills[k] && sec.skills[k].id; return pr && id ? pSkill(sec, id, pr.skills[id]) : null; }
const minsWord = m => m == null ? '' : m < 1 ? '<1 min' : m >= 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : `${m} min`;
function practiceSection(sec, name) {
  const f = findStudent(sec, name); const ixlName = f.ixl != null ? sec.students[f.ixl] : null; const pr = ixlName ? practiceOf(sec, ixlName) : null; if (!pr) return '';
  const rows = Object.keys(pr.skills).map(id => ({ id, ...pSkill(sec, id, pr.skills[id]) })).sort((a, b) => (b.min || 0) - (a.min || 0) || b.q - a.q);
  const top = rows.slice(0, 12); const ago = pr.last ? ageDays(pr.last) : null;
  return `<section class="gsec" id="pPractice"><h3>IXL practice <small>this school year, as of ${esc(fmtDate(pr.asOf))}</small></h3>
    <div class="gcards"><div class="gcard"><small>Answered</small><b>${pr.questions.toLocaleString()}</b><span>questions</span></div><div class="gcard"><small>Time on IXL</small><b>${esc(minsWord(pr.minutes))}</b><span>${pr.mastered || pr.proficient ? `${pr.mastered} mastered · ${pr.proficient} proficient` : 'learning'}</span></div><div class="gcard ${practiceIdle(pr) ? 'warn' : ''}"><small>Last practiced</small><b>${pr.last ? esc(fmtDate(pr.last)) : '—'}</b><span>${ago == null ? 'not in the Quickview' : ago === 0 ? 'today' : ago === 1 ? 'yesterday' : plural(ago, 'day') + ' ago'}</span></div></div>
    ${top.length ? `<table class="ftab prac"><thead><tr><th>Skill</th><th class="num">Questions</th><th class="num">Time</th><th class="num">Score</th></tr></thead><tbody>${top.map(r => `<tr class="${r.k == null ? 'off' : ''}"><td>${esc(r.name)}${r.k == null ? ' <small>not in a unit</small>' : ''}</td><td class="num">${r.q}</td><td class="num">${esc(minsWord(r.min))}</td><td class="num">${r.from && r.from !== r.to ? `<small>${r.from} →</small> ` : ''}<b>${r.to}</b></td></tr>`).join('')}</tbody></table>${rows.length > top.length ? `<p class="ghint">and ${rows.length - top.length} more skills, less time on each</p>` : ''}` : '<p class="ghint">No skills practiced yet.</p>'}</section>`;
}

/* ---------- Family: contacts, the contact log, and signed reports ----------
   Croix (25 Oct 2026): "a space or a tab or something on the students page for parent contact information … email,
   phone number, relationship to student, contact log, notes about times I've had to contact that I can write in …
   to fortify my command center". Kept on the class like notes: sec.family[norm(name)] = { contacts: [{ id, name,
   rel, phone, email, note }], log: [{ id, at, how, who, text }] }. Teacher-only: hidden while names are hidden,
   never on Show student, never in a Board file (which lists its fields); carried by the backup, a full save and
   Sync. Whether a weekly report came back signed lives on that report's log entry (sec.reportLog[…].back). */
var HOWS = ['Call', 'Email', 'Focus message', 'Text', 'In person', 'Note home'];
var RELS = ['Mother', 'Father', 'Guardian', 'Grandparent', 'Stepmother', 'Stepfather', 'Other'];
var FAMILY_MAX = 20;   // contacts kept per student; Add contact goes away at the cap (audit: an eleventh was dropped without a word at the next load)
function cleanFamily(o) { const out = {}; const str = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : ''; const rid = () => Math.random().toString(36).slice(2, 10);
  if (o && typeof o === 'object') for (const k of Object.keys(o)) { const v = o[k]; if (!SAFE_KEY(k) || !v || typeof v !== 'object') continue;
    const contacts = (Array.isArray(v.contacts) ? v.contacts : []).map(c => c && typeof c === 'object' ? { id: str(c.id, 20) || rid(), name: str(c.name, 80), rel: str(c.rel, 40), phone: str(c.phone, 40), email: str(c.email, 120), note: str(c.note, 300) } : null).filter(c => c && (c.name || c.phone || c.email)).slice(0, FAMILY_MAX);
    const log = (Array.isArray(v.log) ? v.log : []).map(e => e && typeof e === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(String(e.at)) ? { id: str(e.id, 20) || rid(), at: String(e.at), how: HOWS.includes(e.how) ? e.how : 'Note home', who: str(e.who, 80), text: str(e.text, 2000) } : null).filter(e => e && (e.text || e.who)).slice(-300);
    if (contacts.length || log.length) out[k] = { contacts, log }; }
  return out; }
const familyOf = (sec, name) => { const f = (sec.family || {})[stuKey(sec, name)]; return f ? { contacts: f.contacts || [], log: f.log || [] } : { contacts: [], log: [] }; };
function setFamily(sec, name, f) { sec.family = sec.family || {}; const k = stuKey(sec, name); if (f.contacts.length || f.log.length) sec.family[k] = f; else delete sec.family[k]; }
const reportsOf = (sec, name) => ((sec.reportLog || {})[stuKey(sec, name)] || []);
function markReportBack(sec, name, date, back) { const l = reportsOf(sec, name); const e = l.find(x => x.date === date); if (!e) return; if (back) e.back = todayISO(); else delete e.back; }
function familySection(sec, name) {
  const H = state.settings.hideNames; const f = familyOf(sec, name); const reps = reportsOf(sec, name).slice(-6).reverse(); const n = f.contacts.length;
  if (H) return `<section class="gsec" id="pFamily"><h3>Family${n ? ` <small>${n}</small>` : ''}</h3><p class="ghint">Hidden while names are hidden.</p></section>`;
  const tel = v => `<a href="tel:${esc(v.replace(/[^\d+]/g, ''))}">${esc(v)}</a>`, mail = v => `<a href="mailto:${esc(v)}">${esc(v)}</a>`;
  const cards = f.contacts.map(c => `<div class="fcard" data-cid="${esc(c.id)}"><div><b>${esc(c.name || '(no name)')}</b>${c.rel ? ` <span class="rel">${esc(c.rel)}</span>` : ''}</div><div class="ways">${[c.phone ? tel(c.phone) : '', c.email ? mail(c.email) : ''].filter(Boolean).join(' · ') || '<span class="ghint">no phone or email yet</span>'}</div>${c.note ? `<div class="cnote">${esc(c.note)}</div>` : ''}<div class="cbtns"><button class="linkbtn" data-cedit="${esc(c.id)}">Edit</button><button class="linkbtn" data-cdel="${esc(c.id)}">Remove</button></div></div>`).join('');
  const who = f.contacts.map(c => c.name).filter(Boolean);
  const logRows = f.log.slice().reverse().map(e => `<li data-lid="${esc(e.id)}"><time>${esc(fmtDate(e.at))}</time><span class="how">${esc(e.how)}${e.who ? ` · ${esc(e.who)}` : ''}</span><p>${esc(e.text)}</p><button class="linkbtn" data-ldel="${esc(e.id)}" aria-label="Remove this entry">Remove</button></li>`).join('');
  const repRows = reps.map(e => `<li><label><input type="checkbox" data-back="${esc(e.date)}" ${e.back ? 'checked' : ''}> <time>${esc(fmtDate(e.date))}</time> <span>${e.grade != null ? e.grade + '%' : ''}${e.missing ? ` · ${e.missing} missing` : ''}</span> <small>${e.back ? `back signed ${esc(fmtDate(e.back))}` : 'not back yet'}</small></label></li>`).join('');
  return `<section class="gsec" id="pFamily"><h3>Family${n ? ` <small>${n}</small>` : ''}</h3>
    <div class="fcards">${cards || '<p class="ghint">No contacts yet.</p>'}</div>
    <div id="fformSlot"></div><button class="pill toggle small${n >= FAMILY_MAX ? ' hidden' : ''}" id="fAdd">Add contact</button>
    <h4 class="subh">Contact log${f.log.length ? ` <small>${f.log.length}</small>` : ''}</h4>
    <form class="lform" id="lform"><input type="date" name="at" value="${esc(todayISO())}" aria-label="Date"><select name="how" aria-label="How">${HOWS.map(h => `<option>${h}</option>`).join('')}</select><input name="who" list="whoList" placeholder="Who" value="${esc(who[0] || '')}" maxlength="80" aria-label="Who"><datalist id="whoList">${who.map(w => `<option value="${esc(w)}">`).join('')}</datalist><textarea name="text" rows="2" maxlength="2000" placeholder="What was said, what was agreed" aria-label="What was said"></textarea><button class="pill small" type="submit">Log it</button></form>
    ${logRows ? `<ul class="clog">${logRows}</ul>` : ''}
    <h4 class="subh">Weekly reports</h4>${repRows ? `<ul class="reps">${repRows}</ul>` : '<p class="ghint">None printed yet. Tick each one here when it comes back signed.</p>'}</section>`;
}
function wireFamily(sec, name) {
  const root = $('#pFamily'); if (!root) return; const f = familyOf(sec, name); const fa = $('#fAdd'); if (!fa) return;
  const showForm = c => { const slot = $('#fformSlot'); if (!slot || state.settings.hideNames) return; slot.innerHTML = familyFormHtml(c); $('#fAdd').classList.add('hidden'); const fm = slot.querySelector('form'); fm.querySelector('[name=name]').focus();
    fm.onsubmit = e => { e.preventDefault(); const d = Object.fromEntries(new FormData(fm).entries()); const id = fm.dataset.cid; const next = { ...familyOf(sec, name) }; const c = { id: id || Date.now().toString(36), name: String(d.name || '').trim(), rel: String(d.rel || '').trim(), phone: String(d.phone || '').trim(), email: String(d.email || '').trim(), note: String(d.note || '').trim() };
      if (!c.name && !c.phone && !c.email) { toast('A contact needs at least a name, a phone or an email.', false, 3000); return; }
      if (!id && next.contacts.length >= FAMILY_MAX) { toast(`${FAMILY_MAX} contacts is the most Tally keeps for one student.`, false, 3000); return; }
      next.contacts = id ? next.contacts.map(x => x.id === id ? c : x) : next.contacts.concat([c]); setFamily(sec, name, next); save(); render(); };
    fm.querySelector('[data-fcancel]').onclick = () => { slot.innerHTML = ''; $('#fAdd').classList.toggle('hidden', familyOf(sec, name).contacts.length >= FAMILY_MAX); }; };
  $('#fAdd').onclick = () => showForm({});
  root.querySelectorAll('[data-cedit]').forEach(b => b.onclick = () => showForm(f.contacts.find(c => c.id === b.dataset.cedit) || {}));
  root.querySelectorAll('[data-cdel]').forEach(b => b.onclick = async () => { if (!await ask('Remove this contact?')) return; const next = { ...familyOf(sec, name) }; next.contacts = next.contacts.filter(c => c.id !== b.dataset.cdel); setFamily(sec, name, next); save(); render(); });
  const lf = $('#lform'); if (lf) lf.onsubmit = e => { e.preventDefault(); const d = Object.fromEntries(new FormData(lf).entries()); const text = String(d.text || '').trim(); if (!text) { toast('Write what happened first.', false, 2500); lf.querySelector('[name=text]').focus(); return; }
    const next = { ...familyOf(sec, name) }; next.log = next.log.concat([{ id: Date.now().toString(36), at: /^\d{4}-\d{2}-\d{2}$/.test(d.at) ? d.at : todayISO(), how: HOWS.includes(d.how) ? d.how : 'Note home', who: String(d.who || '').trim(), text }]); setFamily(sec, name, next); save(); render(); };
  root.querySelectorAll('[data-ldel]').forEach(b => b.onclick = async () => { if (!await ask('Remove this log entry?')) return; const next = { ...familyOf(sec, name) }; next.log = next.log.filter(x => x.id !== b.dataset.ldel); setFamily(sec, name, next); save(); render(); });
  root.querySelectorAll('[data-back]').forEach(cb => cb.onchange = () => { markReportBack(sec, name, cb.dataset.back, cb.checked); save(); render(); });
}
function familyFormHtml(c = {}) { return `<form class="fform" data-cid="${esc(c.id || '')}"><input name="name" placeholder="Name" value="${esc(c.name || '')}" maxlength="80" aria-label="Name"><input name="rel" list="relList" placeholder="Relationship" value="${esc(c.rel || '')}" maxlength="40" aria-label="Relationship"><datalist id="relList">${RELS.map(r => `<option value="${r}">`).join('')}</datalist><input name="phone" type="tel" placeholder="Phone" value="${esc(c.phone || '')}" maxlength="40" aria-label="Phone"><input name="email" type="email" placeholder="Email" value="${esc(c.email || '')}" maxlength="120" aria-label="Email"><input name="note" placeholder="Note (best time to call, language, …)" value="${esc(c.note || '')}" maxlength="300" aria-label="Note"><div class="fbtns"><button class="pill small" type="submit">${c.id ? 'Save' : 'Add contact'}</button><button class="pill toggle small" type="button" data-fcancel>Cancel</button></div></form>`; }
// Class level (the Reports tab): who has the latest weekly report back, who doesn't, and how to reach home.
// Croix, marking a print (25 Oct 2026): "Week of", not the print date; no instructions, just the count; a way to
// clear the list; and the Home cell opens a card to add or edit the contact right there, or go to the student's page.
const weekOf = d => { const x = new Date(String(d).slice(0, 10) + 'T12:00:00'); if (isNaN(x)) return String(d || ''); const wd = x.getDay(); x.setDate(x.getDate() + (wd === 6 ? 2 : wd === 0 ? 1 : 1 - wd)); return localDayOf(x.toISOString()); };   // the school week's Monday; a weekend print belongs to the week ahead
/* Removing a print (Croix, 14 Nov 2026: "I printed off worksheets a few weeks ago as an experiment and Tally is still
   expecting and tracking for them to come back. Is there a way to delete that instance?" Clear only stopped the
   list counting them; the reports stayed on every student's page). A print is a day's reports for the class: Remove
   takes that day's report off every student of the class as if it had never been printed, with one undo. */
/* 15 Nov 2026 audit (RPT-01): a week's entry counts under every day it was printed (e.printed; an older entry is one print on its date), its back tick under the last print before the tick */
function printsOf(s) { const by = {}; Object.keys(s.reportLog || {}).forEach(k => (s.reportLog[k] || []).forEach(e => { const days = e.printed || [e.date]; const bd = e.back ? (days.filter(x => x <= e.back).pop() || days[0]) : null; days.forEach(day => { const d = by[day] || (by[day] = { date: day, n: 0, back: 0 }); d.n++; if (day === bd) d.back++; }); })); return Object.values(by).sort((a, b) => b.date.localeCompare(a.date)); }
function removePrint(s, date) { let n = 0; Object.keys(s.reportLog || {}).forEach(k => { const l = s.reportLog[k] || []; const keep = []; l.forEach(e => { const days = e.printed || [e.date]; if (!days.includes(date)) { keep.push(e); return; } n++; const rest = days.filter(x => x !== date); if (!rest.length) return; const e2 = { ...e, date: rest[rest.length - 1] }; if (rest.length > 1) e2.printed = rest; else delete e2.printed; keep.push(e2); }); if (keep.length) s.reportLog[k] = keep; else delete s.reportLog[k]; }); return n; }
function openRemovePrint(s) {
  const m = $('#modal'); const close = () => { m.classList.add('hidden'); m.innerHTML = ''; };
  const draw = () => { const prints = printsOf(s); m.classList.remove('hidden');
    m.innerHTML = `<div class="panel narrow"><header><h2>Remove a print · ${esc(s.label)}</h2><button id="mClose" aria-label="Close">×</button></header>
      <div class="body one"><p>Each line is one day's weekly reports for this class. Removing it takes that report off every student's page and off this list, as if it had never been printed.</p>
        ${prints.length ? `<table class="rettab rmprint"><tbody>${prints.map(x => `<tr><td><b>Printed ${esc(fmtDate(x.date))}</b><small> · week of ${esc(fmtDate(weekOf(x.date)))}</small></td><td>${plural(x.n, 'report')}${x.back ? ` · ${x.back} back signed` : ''}</td><td class="r"><button class="pill small toggle" data-rmprint="${esc(x.date)}">Remove</button></td></tr>`).join('')}</tbody></table>` : '<p class="ghint">No prints on record for this class.</p>'}
        <div class="rp-actions"><button class="pill" id="mCancel">Done</button></div></div></div>`;
    m._cancel = close; $('#mClose').onclick = close; $('#mCancel').onclick = close; m.onclick = e => { if (e.target === m) close(); };
    m.querySelectorAll('[data-rmprint]').forEach(b => b.onclick = async () => { const date = b.dataset.rmprint; const x = printsOf(s).find(y => y.date === date); if (!x) return;
      if (!await ask(`Remove the reports printed ${fmtDate(date)}? ${plural(x.n, 'report')}${x.back ? ` (${x.back} already marked back)` : ''} will come off the students' pages. Nothing else changes.`, 'Remove')) return;
      const snap = JSON.stringify(s.reportLog || {}); const n = removePrint(s, date); save(); retEditing = null; render(); draw();
      toast(`Removed the print of ${esc(fmtDate(date))} (${plural(n, 'report')}). <button class="tundo" id="rmUndo">Undo</button>`, false, 8000);
      const u = $('#rmUndo'); if (u) u.onclick = () => { s.reportLog = cleanReportLog(JSON.parse(snap)); save(); render(); if (!m.classList.contains('hidden')) draw(); toast('Put back', false, 1500); }; }); };
  draw();
}
/* The signed-reports list, a card on the class's Reports page (phase 4, 7 Nov 2026; before that a dialog behind ⋯). */
function returnsRows(s) {
  const gb = s.grades; if (!gb) return null;
  return gb.students.map(nm => { const l = reportsOf(s, nm); const last = l[l.length - 1] || null; return { nm, last, f: familyOf(s, nm) }; }).filter(r => r.last);
}
function returnsHtml(s, editing) {
  const head = (sub, extra) => `<div class="rphead"><h3>Reports out and back</h3><span class="meta">${sub}</span>${extra || ''}</div>`;
  const all = returnsRows(s);
  if (!all) return head('signed reports, this class') + `<p class="ghint">${Object.keys(s.reportLog || {}).length ? 'This class has no Focus gradebook right now. Import it to see who has a report out.' : 'No gradebook yet, so no reports have been printed for this class.'}</p>`;
  if (!all.length) return head('signed reports, this class') + '<p class="ghint">No weekly reports printed for this class yet. Each one you print is listed here until it comes back signed.</p>';
  const rows = all.filter(r => !r.last.cleared); const out = rows.filter(r => !r.last.back); const H = state.settings.hideNames;
  const weeks = [...new Set(rows.map(r => weekOf(r.last.date)))].sort();
  const home = r => { const c = r.f.contacts[0]; return H ? '' : c ? `${esc(c.name)}${c.rel ? ` (${esc(c.rel)})` : ''}${c.phone ? ` · ${esc(c.phone)}` : ''}${c.email ? ` · ${esc(c.email)}` : ''}${r.f.contacts.length > 1 ? ` <small>+${r.f.contacts.length - 1}</small>` : ''}` : '<span class="add">Add a contact</span>'; };
  const row = r => `<tr class="${r.last.back ? 'back' : ''}"><td><label><input type="checkbox" data-rback="${esc(r.nm)}" data-date="${esc(r.last.date)}" ${r.last.back ? 'checked' : ''}> ${esc(H ? mask(r.nm) : r.nm)}</label></td><td>${r.last.back ? `back ${esc(fmtDate(r.last.back))}` : `<b>${ageDays(r.last.date) ? plural(ageDays(r.last.date), 'day') + ' out' : 'printed today'}</b>`}</td><td class="who">${H ? '' : `<button class="linkbtn home" data-home="${esc(r.nm)}">${home(r)}</button>`}</td></tr>${editing === r.nm && !H ? `<tr class="qedit"><td colspan="3"><div class="qcard">${familyFormHtml(r.f.contacts[0] || {})}<button class="linkbtn" data-goto="${esc(r.nm)}">Open ${esc(niceName(r.nm).split(' ')[0])}'s page</button></div></td></tr>` : ''}`;
  return head(rows.length ? `week of ${weeks.map(w => esc(fmtDate(w))).join(', ')}` : 'signed reports, this class', rows.length ? `<span class="retOut ${out.length ? 'some' : ''}">${out.length ? `${plural(out.length, 'report')} still out` : 'all back'}</span>` : '')
    + (rows.length ? `<table class="rettab"><thead><tr><th>Back signed</th><th></th><th>Home</th></tr></thead><tbody>${out.map(row).join('')}${rows.filter(r => r.last.back).map(row).join('')}</tbody></table>` : '<p class="ghint">Cleared. The next weekly reports you print start a new list.</p>')
    + `<div class="rp-actions">${out.length && !H ? `<button class="pill pale" id="retCopy">Copy the still-out list</button>` : ''}${rows.length ? `<button class="pill toggle" id="retClear">Clear the list</button>` : ''}<button class="pill toggle" id="retRemove" title="Take a day's reports off every student, as if they had never been printed">Remove a print</button></div>`;
}
function wireReturns(s) {
  const m = $('#rpBack'); if (!m) return; const all = returnsRows(s) || []; const rows = all.filter(r => !r.last.cleared); const out = rows.filter(r => !r.last.back);
  const again = ed => { retEditing = ed || null; render(); };
  m.querySelectorAll('[data-rback]').forEach(cb => cb.onchange = () => { markReportBack(s, cb.dataset.rback, cb.dataset.date, cb.checked); save(); again(retEditing); });
  m.querySelectorAll('[data-home]').forEach(b => b.onclick = () => again(retEditing === b.dataset.home ? null : b.dataset.home));
  m.querySelectorAll('[data-goto]').forEach(b => b.onclick = () => { const nm = b.dataset.goto; retEditing = null; openProfile(s.key, nm); setTimeout(() => { const f = $('#pFamily'); if (f) f.scrollIntoView({ block: 'start' }); }, 60); });
  const fm = m.querySelector('.qedit form'); if (fm) { const nm = retEditing; fm.querySelector('[name=name]').focus();
    fm.onsubmit = e => { e.preventDefault(); const d = Object.fromEntries(new FormData(fm).entries()); const id = fm.dataset.cid; const next = { ...familyOf(s, nm) }; const c = { id: id || Date.now().toString(36), name: String(d.name || '').trim(), rel: String(d.rel || '').trim(), phone: String(d.phone || '').trim(), email: String(d.email || '').trim(), note: String(d.note || '').trim() };
      if (!c.name && !c.phone && !c.email) { toast('A contact needs at least a name, a phone or an email.', false, 3000); return; }
      next.contacts = id ? next.contacts.map(x => x.id === id ? c : x) : next.contacts.concat([c]); setFamily(s, nm, next); save(); again(null); };
    fm.querySelector('[data-fcancel]').onclick = () => again(null); }
  const clr = $('#retClear'); if (clr) clr.onclick = async () => { if (!await ask(`Clear this list? ${out.length ? `${plural(out.length, 'report')} still out will drop off it. ` : ''}Every report stays on its student's page.`, 'Clear')) return; rows.forEach(r => { r.last.cleared = true; }); save(); again(null); };
  const rm = $('#retRemove'); if (rm) rm.onclick = () => openRemovePrint(s);
  const cp = $('#retCopy'); if (cp) cp.onclick = async () => { const text = out.map(r => { const c = r.f.contacts[0]; return `${r.nm}\t${c ? [c.name, c.rel, c.phone, c.email].filter(Boolean).join(' · ') : ''}`; }).join('\n'); try { await navigator.clipboard.writeText(text); toast('Copied: one line per student, with the first contact.', false, 3000); } catch (e) { toast('Could not copy here.', true); } };
}
// All classes › Reports: one line per class, who still has a report out, and the way to that class's list.
function returnsAllHtml(classes) {
  const lines = classes.map(sec => { const all = returnsRows(sec); if (!all) return { sec, text: sec.grades ? '' : 'no gradebook' }; const rows = all.filter(r => !r.last.cleared); if (!rows.length) return { sec, text: all.length ? 'list cleared' : 'none printed yet' };
    const out = rows.filter(r => !r.last.back).length; const wk = [...new Set(rows.map(r => weekOf(r.last.date)))].sort().pop(); return { sec, week: wk, out, n: rows.length }; });
  const any = lines.some(l => l.n);
  return `<div class="rphead"><h3>Reports out and back</h3><span class="meta">signed reports, every class</span></div>` + (any
    ? `<table class="rettab retall"><thead><tr><th>Class</th><th>Week of</th><th>Back</th><th></th></tr></thead><tbody>${lines.map(l => `<tr><td><b>${esc(l.sec.label)}</b></td><td>${l.n ? esc(fmtDate(l.week)) : `<span class="ghint">${esc(l.text)}</span>`}</td><td>${l.n ? `<span class="retOut ${l.out ? 'some' : ''}">${l.out ? `${l.n - l.out} of ${l.n}` : `all ${l.n}`}</span>` : ''}</td><td class="r"><button class="linkbtn" data-retk="${esc(l.sec.key)}">${l.n ? 'Open ›' : 'Reports ›'}</button></td></tr>`).join('')}</tbody></table>`
    : '<p class="ghint">No weekly reports printed yet. Each class\'s Reports tab lists its own as they come back signed.</p>');
}
function wireReturnsAll() { document.querySelectorAll('#rpBack [data-retk]').forEach(b => b.onclick = () => { const s = state.sections[b.dataset.retk]; if (s) openPrintMenu(s, false); }); }

/* ---------- Retake eligibility ----------
   Croix's rule (19 Oct 2026): a student may retake an assessment only when they are completely caught up: nothing not
   handed in (NHI) in the open quarter, and every counted IXL skill in the unit the course is working in at goal.
   One function decides; every screen shows its answer. */
function retakeStatus(sec, name) {
  const f = findStudent(sec, name); const o = openSec(sec); const gb = o && o.grades && f.gi >= 0 ? o.grades : null;
  const missing = gb ? gb.assignments.filter(a => a.max > 0 && a.status && a.status[f.gi] === 'missing' && !gbUnitFor(sec, a)).map(a => a.name) : [];   // a 0-point (extra credit) column is never missing work (Croix's call, 15 Nov 2026 audit, WIF-03); a unit's IXL column is judged by the skills below, not by its Focus cell (one meaning of "missing" everywhere); an IXL column no unit claims has no skills to judge it by, so its cell counts (15 Nov 2026 audit, IXL-08)
  const cur = (state.settings.currentUnit || {})[sec.prep]; const units = unitsOf(sec); const unit = (cur && units.find(u => u.num === cur)) || units.filter(u => u.assigned).pop() || null;
  let short = [], need = 0, noIxl = f.ixl == null, nUnit = 0; const behind = [];
  const shortIn = u => { const t = sec.threshold; return activeFor(sec, u, f.ixl).filter(k => { const v = eff(sec, k, f.ixl); return v == null || v < t; }).map(k => ({ name: sec.skills[k].name, v: eff(sec, k, f.ixl) })); };
  // "Caught up on everything" means everything Focus grades (Croix, 24 Oct 2026: "if I haven't graded unit 4 IXLs yet,
  // it shouldn't be required to be finished before a retake"): a unit's IXL counts only while the open gradebook has an
  // IXL column for it and that cell isn't already at full credit. The unit being worked in is listed first.
  const checked = [];   // the units this check looked at, in gradebook order: the eligible line names these and no others (audit, 25 Oct 2026)
  if (!noIxl && gb) { const seen = new Set();
    gb.assignments.forEach(a => { if (!/\bixl\b/i.test(a.name) || aClosed(a, gb)) return; if (a.status && a.status[f.gi] === 'excused') return;   /* excused for this student: Focus does not grade it, so it is not owed (Croix's call, 15 Nov 2026 audit, WIF-07) */
      const u = gbUnitFor(sec, a); if (!u || seen.has(u.name) || unitClosed(sec, u)) return; seen.add(u.name); checked.push(u);
      // full credit in Focus, or IXL points enough for it that wait to be copied: the same answer before and after the copy (review, 3 Nov 2026)
      const full = a.max > 0 && ((a.status && a.status[f.gi] === 'score' && Number(a.values[f.gi]) >= a.max) || points(sec, u, f.ixl) >= a.max); if (full) return;
      const sh = shortIn(u); if (!sh.length) return;
      /* 15 Nov 2026 audit (WIF-02): the skills still needed to fill the column, not every skill below goal (Unit 1 has 23 skills, its column 15 points) */
      const nd = a.max > 0 ? Math.max(1, Math.min(sh.length, a.max - points(sec, u, f.ixl))) : sh.length;
      if (unit && u.name === unit.name) { short = sh; need = nd; } else behind.push({ unit: u, short: sh, need: nd, col: a.name }); }); }
  if (unit && !noIxl) nUnit = activeFor(sec, unit, f.ixl).length;
  const unitDone = !!(unit && !noIxl && nUnit && !shortIn(unit).length);   // every skill in the unit being worked in at goal, whether or not Focus grades it yet
  const ok = !missing.length && !noIxl && !short.length && !behind.length;
  return { ok, missing, short, need, unit, nUnit, noIxl, behind, checked, unitDone, hasGrades: !!(gb && gb.assignments.length) };
}
// "nothing missing and Unit 3 IXL at goal": the words for an eligible student, naming only the units that were checked.
function retakeOkWhy(r, forStudent) {
  const u = r.noIxl ? [] : (r.checked || []).slice().sort((a, b) => (a.num || 0) - (b.num || 0)).map(x => x.short); const and = a => a.length > 2 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a.join(' and ');
  const nums = u.map(x => (/^Unit (\S+)$/.exec(x) || [])[1]); const list = u.length > 1 && nums.every(Boolean) ? `Units ${and(nums)}` : and(u);   // "Units 2 and 3"
  return (forStudent ? 'nothing is missing' : 'nothing missing') + (list ? ` and ${list} IXL ${forStudent ? 'is ' : ''}at goal` : '');
}
// "2 missing · 3 IXL skills in Unit 3", or "" when eligible — the same words on every screen.
function retakeWhy(r, forStudent) {
  const parts = [];
  if (r.missing.length) parts.push(forStudent ? `turn in ${plural(r.missing.length, 'missing assignment')}` : `${r.missing.length} missing`);
  if (r.noIxl) parts.push(forStudent ? 'ask your teacher to check your IXL' : 'IXL not linked');
  else { const units = [...(r.short.length ? [{ unit: r.unit, short: r.short, need: r.need }] : []), ...(r.behind || [])];
    units.forEach(x => { const n = x.need || x.short.length; parts.push(forStudent ? `finish ${plural(n, 'IXL skill')} in ${x.unit.short}` : `${plural(n, 'IXL skill')} in ${x.unit.short}`); }); }
  return parts.join(forStudent ? ' and ' : ' · ');
}
const retakeChip = r => r.ok ? `<span class="rtag ok" title="Eligible: ${esc(retakeOkWhy(r))}">${ico('check', 'eligible')} retake</span>` : `<span class="rtag" title="To retake: ${esc(retakeWhy(r, true))}">${esc(retakeWhy(r))}</span>`;

/* ---------- Students directory ---------- */
let stuSort = 'class', stuClass = '', stuL30 = false;
function renderStudentsView() {
  rowCache = new Map();
  const H = state.settings.hideNames; const nm = d => esc(H ? mask(d) : niceName(d)); const q = norm(search);
  const secs = state.order.map(k => state.sections[k]).filter(s => !stuClass || s.key === stuClass);
  let rows = []; secs.forEach(s => classStudents(s).forEach(n => { if (!q || norm(n).includes(q) || norm(niceName(n)).includes(q)) { const r = studentSummary(s, n); r.retake = retakeStatus(s, n); r.l30 = isL30(s, n); rows.push(r); } }));
  const anyL30 = rows.some(r => r.l30); if (stuL30 && anyL30 && !H) rows = rows.filter(r => r.l30);   // the lower quartile is its own bucket on the school grade
  const g = r => r.grade && r.grade.rounded != null ? r.grade.rounded : 999;
  const sortNow = stuClass && stuSort === 'class' ? 'name' : stuSort;   // one class: "by class" is A–Z
  if (sortNow === 'grade') rows.sort((a, b) => g(a) - g(b) || a.name.localeCompare(b.name));
  else if (sortNow === 'missing') rows.sort((a, b) => b.missing - a.missing || g(a) - g(b));
  else if (sortNow === 'sliding') rows.sort((a, b) => (b.sliding ? 1 : 0) - (a.sliding ? 1 : 0) || (a.d ?? 0) - (b.d ?? 0) || g(a) - g(b));
  else if (sortNow === 'name') rows.sort((a, b) => norm(a.name).localeCompare(norm(b.name)));
  else if (sortNow === 'retake') rows.sort((a, b) => (b.retake.ok ? 1 : 0) - (a.retake.ok ? 1 : 0) || (a.retake.missing.length + a.retake.short.length) - (b.retake.missing.length + b.retake.short.length) || g(a) - g(b));
  const cq = liveQ(); const closedQs = [1, 2, 3, 4].filter(n => qClosed(n)); const mixedQ = secs.some(x => x.grades && liveQuarter(x) !== cq);   // one class already on Q2 while another is on Q1: the grade column says which per row
  $('#bar').innerHTML = `<span class="meta">${plural(rows.length, 'student')}${stuL30 && anyL30 && !H ? ' in the lowest 30%' : ''}${q ? ` matching “${esc(search)}”` : ''} · grades are ${esc(Q_NAMES[cq - 1])}${closedQs.length ? ` · ${closedQs.map(n => 'Q' + n).join(', ')} closed` : ''}</span><div class="spacer"></div>
    ${anyL30 && !H ? `<button class="pill toggle small ${stuL30 ? 'on' : ''}" id="stuL30" aria-pressed="${stuL30}" title="Only students the FAST report marks as the lowest 30%">L30</button>` : ''}<div class="seg small" role="group" aria-label="Sort">${[['class', 'By class'], ['name', 'A–Z'], ['grade', 'Lowest grade'], ['missing', 'Most missing'], ['sliding', 'Sliding'], ['retake', 'Retake']].filter(([k]) => k !== 'class' || !stuClass).map(([k, l]) => `<button data-sort="${k}" class="${sortNow === k ? 'on' : ''}" aria-pressed="${sortNow === k}">${l}</button>`).join('')}</div>`;
  $('#bar').classList.add('detail');
  let lastSec = null; let body = '';
  rows.forEach(r => {
    if (sortNow === 'class' && r.sec !== lastSec) { lastSec = r.sec; body += `<tr class="sgroup"><th colspan="9" style="--cc:${classColor(r.sec)}">${esc(r.sec.label)}</th></tr>`; }
    const o = openSec(r.sec); const qs = r.grade && r.f.gi >= 0 ? quickestPath(r.sec, o, r.f.gi, r.f.ixl) : null;
    const ix = r.ixl; const fin = r.finals.map(x => `<span class="qfin">Q${x.q} ${x.g}<small>${letterOf(x.g)}</small>${x.closed ? '' : ' <small>kept</small>'}</span>`).join('');
    body += `<tr data-open="${esc(r.sec.key)}" data-name="${esc(r.name)}" class="${r.sliding ? 'sliding' : ''}"><td><button class="nm nmbtn">${nm(r.name)}</button>${r.l30 && !H ? ' <span class="fflag l30 small">L30</span>' : ''}${r.sliding ? ' <span class="gtag">sliding</span>' : ''}</td>
      ${stuClass ? '' : `<td class="sCls"><span class="qdot" style="--cc:${classColor(r.sec)}"></span>${esc(r.sec.label)}</td>`}<td class="sGr">${r.grade ? gradeChip(r.grade) + (mixedQ ? ` <small>Q${liveQuarter(r.sec)}</small>` : '') : '<small>no grade yet</small>'}</td>
      <td class="${r.d < 0 ? 'down' : r.d > 0 ? 'up' : ''}" data-l="Since last import">${r.d == null ? '' : signedPts(r.d)}</td><td data-l="Missing">${r.missing || ''}</td>
      <td data-l="IXL">${ix && ix.pct != null ? `${Math.round(ix.pct)}% <small>${ix.done}/${ix.poss}</small>` : '<small>—</small>'}</td><td class="qcol">${quickestShort(qs)}</td><td>${r.retake.hasGrades ? retakeChip(r.retake) : ''}</td><td>${fin}</td></tr>`;
  });
  $('#gridwrap').innerHTML = `<div class="grades stuDir"><section class="gsec"><table class="checkTable gstu sdir"><thead><tr><th>Student</th>${stuClass ? '' : '<th>Class</th>'}<th>${mixedQ ? 'This quarter' : esc(Q_NAMES[cq - 1])}</th><th>Since last import</th><th>Missing</th><th>IXL at goal</th><th>Quickest to the next letter</th><th>Retake</th><th>Earlier quarters</th></tr></thead><tbody>${body || `<tr><td colspan="9" class="ghint">${q ? `No student matches “${esc(search)}”.` : 'No students yet: import a Focus gradebook or paste a roster.'}</td></tr>`}</tbody></table></section></div>`;
  $('#gridwrap').querySelectorAll('tr[data-open]').forEach(tr => tr.onclick = () => openProfile(tr.dataset.open, tr.dataset.name));
  $('#bar').querySelectorAll('[data-sort]').forEach(b => b.onclick = () => { stuSort = b.dataset.sort; render(); });
  const l3 = $('#stuL30'); if (l3) l3.onclick = () => { stuL30 = !stuL30; render(); };
}

/* ---------- One student's page ---------- */
let profileBack = null;
function openProfile(key, name, from) {
  if (!state.sections[key] || !name) return;
  const m = $('#modal'); if (!m.classList.contains('hidden')) { m.classList.add('hidden'); m.classList.remove('private'); m.innerHTML = ''; }
  profileBack = from || (view.mode === 'student' ? profileBack : { ...view, active: state.active });
  $('#toast').classList.remove('show');   // a lingering toast can carry other names
  state.active = key; view = { mode: 'student', unit: null, stu: { key, name } }; render();
}
function profileLeave() {
  const b = profileBack; profileBack = null;
  if (b && b.mode && b.mode !== 'student') { if (b.active && state.sections[b.active]) state.active = b.active; view = { mode: b.mode, unit: b.unit || null, sub: b.sub, q: b.q, ...(b.mode === 'tests' ? { code: b.code, test: b.test, xv: b.xv, hub: b.hub, watch: b.watch } : {}) }; }   // back to Tests where it was left: Tickets or Live, a class's or the rail's, the student still pulled up (18 Dec 2026)
  else view = { mode: 'students', unit: null };
  render();
}
// A tile's own trend: a small line (and optionally a dashed reference, e.g. the class average) scaled to its own range.
function tileSpark(vals, o) {
  o = o || {}; const all = [...vals, ...(o.ref || [])].filter(x => x != null); if (vals.filter(x => x != null).length < 2) return '';
  const W = 96, Hh = 26; const lo = Math.min(...all), hi = Math.max(...all); const X = (i, n) => 3 + i * (W - 6) / Math.max(1, n - 1), Y = x => Hh - 4 - (x - lo) / ((hi - lo) || 1) * (Hh - 8);
  const path = a => { let d = ''; a.forEach((x, i) => { if (x != null) d += (d ? 'L' : 'M') + X(i, a.length).toFixed(1) + ' ' + Y(x).toFixed(1) + ' '; }); return d; };
  const lastI = vals.map((x, i) => x != null ? i : -1).filter(i => i >= 0).pop();
  return `<svg class="tspark" viewBox="0 0 ${W} ${Hh}" width="${W}" height="${Hh}" role="img" aria-label="${esc(o.label || 'trend')}">${o.ref ? `<path class="ref" d="${path(o.ref)}"/>` : ''}<path d="${path(vals)}" style="stroke:${o.color || 'var(--teal)'}"/><circle cx="${X(lastI, vals.length).toFixed(1)}" cy="${Y(vals[lastI]).toFixed(1)}" r="2.6" style="fill:${o.color || 'var(--teal)'}"/></svg>`;
}
function renderProfile() {
  rowCache = new Map();
  const st = view.stu; const sec = state.sections[st.key]; if (!sec) { view = { mode: 'students', unit: null }; return render(); }
  const H = state.settings.hideNames; const name = st.name; const shownName = H ? mask(name) : niceName(name); const nm = d => esc(H ? mask(d) : niceName(d));
  const f = findStudent(sec, name); const sum = studentSummary(sec, name); const books = studentBooks(sec, name);
  const openB = books.find(b => !b.closed); const cq = liveQuarter(sec);
  const list = classStudents(sec); const at = nameAt(list, name);
  const backLabel = profileBack && profileBack.mode === 'grades' ? 'Grades' : profileBack && profileBack.mode === 'home' ? 'Overview' : profileBack && profileBack.mode === 'seating' ? 'Seating' : profileBack && profileBack.mode === 'tests' ? (profileBack.xv === 'live' ? 'Live' : profileBack.xv === 'tickets' ? 'Tickets' : 'Tests') : profileBack && (profileBack.mode === 'units' || profileBack.mode === 'unit') ? sec.label : 'Students';
  $('#bar').innerHTML = `<div class="crumb"><button id="back">‹ ${esc(backLabel)}</button><h2>${esc(shownName)}</h2></div><span class="meta"><span class="qdot" style="--cc:${classColor(sec)}"></span>${esc(sec.label)}${f.id && !H ? ` · ID ${esc(f.id)}` : ''}${at >= 0 ? ` · ${at + 1} of ${list.length}` : ''}</span><div class="spacer"></div>
    <span class="pnav"><button class="pill toggle" id="pPrev" ${at > 0 ? '' : 'disabled'} title="Previous student in this class">‹ Prev</button><button class="pill toggle" id="pNext" ${at >= 0 && at < list.length - 1 ? '' : 'disabled'} title="Next student in this class">Next ›</button></span>
    ${openB ? `<button class="pill toggle" id="pPrint" title="The weekly report: one printed page for the student and home">Weekly report</button>` : ''}${testHistory(sec, name).some(h => /FAST/i.test(h.test) && h.scale != null) ? `<button class="pill toggle" id="pFast" title="One printed page: FAST levels, this year's targets and a goal box">FAST report</button>` : ''}<button class="pill toggle" id="pConf" title="The school's parent conference form, filled in from Tally">Conference form</button>${openB ? `<button class="pill" id="pShow" title="Turn the screen toward the student: their grade and what-ifs, nothing else">Show student</button>` : ''}`;
  $('#bar').classList.add('detail');

  // headline tiles
  const r = sum.grade; const ix = sum.ixl;
  const assessNow = openB ? (() => { let e = 0, p = 0; openB.s.grades.assignments.filter(a => isAssess(openB.s, a)).forEach(a => { const c = cellOf(a, openB.i); if (c.st === 'score' || c.st === 'missing') { e += c.st === 'missing' ? 0 : (c.v || 0); p += a.max; } }); return p ? e / p * 100 : null; })() : null;
  const it = ixlTrend(sec, f.ixl); const itD = it && it.mine.filter(v => v != null).length >= 2 ? (() => { const v = it.mine.filter(x => x != null); return v[v.length - 1] - v[v.length - 2]; })() : null;
  // The two small trends live inside their tiles (a 6 px chart axis helps nobody): the line, and for IXL the class average as a number.
  const ghs = sec.gradeHistory || []; const missHist = ghs.map(h => { const j = h.students.indexOf(name); return j >= 0 ? h.missing[j] : null; });
  const clsNow = it && it.cls.length ? it.cls[it.cls.length - 1] : null;
  const tiles = `<div class="gcards">
    <div class="gcard big"><small>${esc(Q_NAMES[cq - 1])} grade</small>${r && r.rounded != null ? `<b>${r.rounded}%<em class="lt ${r.letter}">${r.letter}</em></b><span class="${sum.d < 0 ? 'down' : 'up'}">${sum.d != null ? `${signedPts(sum.d)} since the last import` : 'first import this quarter'}</span>` : `<b>—</b><span>${f.gi < 0 ? 'not in this class\'s Focus gradebook' : openB ? 'nothing graded yet (all excused or blank)' : 'no ' + esc(Q_NAMES[cq - 1]) + ' gradebook yet'}</span>`}</div>
    ${sum.finals.map(x => `<div class="gcard"><small>${esc(Q_NAMES[x.q - 1])} ${x.closed ? 'final' : '(kept)'}</small><b>${x.g}%<em class="lt ${letterOf(x.g)}">${letterOf(x.g)}</em></b><span>${x.closed ? 'closed · kept in Tally' : 'not closed yet · kept in Tally'}</span></div>`).join('')}
    <div class="gcard"><small>Missing now</small><b>${openB ? sum.missing : '—'}${openB ? tileSpark(missHist, { color: 'var(--bad)', label: 'missing assignments at each Focus import' }) : ''}</b><span>${openB ? (sum.dMissing > 0 ? `+${sum.dMissing} since the last import` : sum.missing ? 'not handed in (counts as 0)' : 'nothing missing') : ''}</span></div>
    <div class="gcard"><small>IXL at goal</small><b>${ix && ix.pct != null ? Math.round(ix.pct) + '%' : '—'}${it ? tileSpark(it.mine, { ref: it.cls, label: 'IXL skills at goal at each export, with the class average dashed' }) : ''}</b><span>${ix && ix.poss ? `${ix.done} of ${ix.poss} skills${ix.basisClosed ? ' (closed units)' : ''}${itD != null ? ` · ${itD >= 0 ? '+' : '−'}${Math.abs(itD)} since the last export` : ''}${clsNow != null && !ix.basisClosed ? ` · class average ${fmtN(Math.round(clsNow * 10) / 10)} skills` : ''}` : f.ixl == null ? (f.noAccount ? 'no IXL account' : 'not matched to an IXL account') : 'no units assigned'}</span></div>
    <div class="gcard"><small>Tests &amp; quizzes</small><b>${assessNow != null ? Math.round(assessNow) + '%' : '—'}</b><span>${assessNow != null ? 'IXL columns left out' : ''}</span></div>
    ${openB ? (() => { const rt = retakeStatus(sec, name); return `<div class="gcard ${rt.ok ? 'rtOk' : 'rtNo'}" id="pRetake"><small>Retake</small><b>${rt.ok ? `${ico('check', 'eligible')} Eligible` : 'Not yet'}</b><span>${rt.ok ? esc(retakeOkWhy(rt)) : esc(retakeWhy(rt))}</span>${sitInUse() ? '<button class="linkbtn" id="pTicket">Ticket</button>' : ''}</div>`; })() : ''}
  </div>`;

  // trends
  const gh = sec.gradeHistory || []; let trends = '';
  if (gh.length) {
    const labels = gh.map(h => fmtDate(h.date)); const marks = []; gh.forEach((h, i) => { if (i && snapQ(h) !== snapQ(gh[i - 1])) marks.push({ i, label: 'Q' + snapQ(h) }); });
    const mine = gh.map(h => { const j = h.students.indexOf(name); return j >= 0 ? h.grade[j] : null; }); const cls = gh.map(h => mean(h.grade));
    const gradeChart = mine.filter(v => v != null).length >= 2 ? chartLines(labels, [{ name: H ? mask(name) : firstName(name), values: mine, color: 'var(--teal)' }, { name: 'Class average', values: cls, color: '#8a93a6', ref: true }], { pct: true, min: (lo => lo >= 65 ? 60 : lo >= 25 ? 20 : 0)(Math.min(...mine.filter(v => v != null), ...cls.filter(v => v != null))), max: 100, h: 240, w: 760, marks, aria: 'grade by import against the class average' }) : '';
    const catNames = gradingFor(sec.prep).cats.map(c => c.name); const hc = gh.filter(h => h.cats);
    const catChart = hc.length >= 2 ? chartLines(hc.map(h => fmtDate(h.date)), catNames.map((c, k) => ({ name: c, values: hc.map(h => { const j = h.students.indexOf(name); return j >= 0 && h.cats[c] ? h.cats[c][j] : null; }), color: seriesColor(k) })).filter(sr => sr.values.some(v => v != null)), { pct: true, min: 0, max: 100, h: 220, w: 760, aria: 'category percent by import' }) : '';
    trends = `<section class="gsec"><h3>Grade over the year</h3>${gradeChart || `<p class="ghint">The line appears after a second Focus import (${plural(mine.filter(v => v != null).length, 'import')} so far).</p>`}
      ${catChart ? `<h4 class="subh">Each category</h4>${catChart}` : ''}</section>`;
  }

  // assessments across the year
  const assess = []; books.forEach(b => b.s.grades.assignments.filter(a => isAssess(b.s, a)).forEach(a => { const c = cellOf(a, b.i); if (c.st === 'blank' || c.st === 'unread') return; assess.push({ a, q: b.q, closed: b.closed, date: aDate(a, b.s.grades) || '', pct: c.st === 'missing' ? 0 : c.st === 'score' ? (c.v || 0) / a.max * 100 : null, c, avg: avgPct(a) }); }));
  assess.sort((x, y) => x.date.localeCompare(y.date) || x.a.name.localeCompare(y.a.name));
  const aMarks = []; assess.forEach((x, i) => { if (i && x.q !== assess[i - 1].q) aMarks.push({ i, label: 'Q' + x.q }); });
  const assessChart = assess.filter(x => x.pct != null).length >= 2 ? chartLines(assess.map(x => x.date ? fmtDate(x.date) : x.a.name.slice(0, 10)), [{ name: H ? mask(name) : firstName(name), values: assess.map(x => x.pct), color: 'var(--teal)' }, { name: 'Class average', values: assess.map(x => x.avg), color: '#8a93a6', ref: true }], { pct: true, min: 0, max: 100, h: 230, w: 760, marks: aMarks, aria: 'each assessment score against the class average' }) : '';
  const scoreTxt = (c, a) => c.st === 'missing' ? '<b class="nhi">NHI</b>' : c.st === 'excused' ? '<small>excused</small>' : c.st === 'score' ? `${fmtN(c.v)}/${a.max}` : '—';
  const assessSec = assess.length ? `<section class="gsec"><h3>Assessments across the year</h3>${assessChart}<table class="checkTable"><thead><tr><th>Assessment</th><th>Quarter</th><th>Due</th><th class="n">Score</th><th class="n">%</th><th class="n">Class avg</th><th class="n">vs class</th></tr></thead><tbody>
      ${assess.slice().reverse().map(x => `<tr class="${x.closed ? 'qold' : ''}"><td>${esc(x.a.name)}</td><td>Q${x.q}${x.closed ? ' <small>closed</small>' : ''}</td><td>${esc(x.a.due || '')}</td><td class="n">${scoreTxt(x.c, x.a)}</td><td class="n">${x.pct == null ? '' : Math.round(x.pct) + '%'}</td><td class="n">${pct1(x.avg)}</td><td class="n ${x.pct != null && x.avg != null ? (x.pct - x.avg < -5 ? 'down' : x.pct - x.avg > 5 ? 'up' : '') : ''}">${x.pct != null && x.avg != null ? signedPts(Math.round(x.pct - x.avg)) : ''}</td></tr>`).join('')}</tbody></table></section>` : '';

  // every assignment, per quarter
  const table = b => { const rows = b.s.grades.assignments.map(a => ({ a, c: cellOf(a, b.i), cat: catIn(b.s, a), avg: avgPct(a) })).sort((x, y) => dueKey(y.a.due).localeCompare(dueKey(x.a.due)) || x.a.name.localeCompare(y.a.name));
    const g = computeGrade(b.s, b.i);
    return `<div class="catline">${(b.s._cats || gradingFor(sec.prep).cats).map(c => { const x = g && g.cats[c.name]; return `<div class="catbar"><span>${esc(c.name)} <small>${c.w}%</small></span><div class="bar"><i style="width:${x && x.pct != null ? Math.max(0, Math.min(100, x.pct)) : 0}%;background:${gradeFill(x && x.pct)}"></i></div><b>${x && x.pct != null ? pct1(x.pct) : '—'}</b><small>${x && x.possible ? `${+x.earned.toFixed(1)} / ${x.possible} pts` : ''}</small></div>`; }).join('')}</div>
      <table class="checkTable sasg"><thead><tr><th>Assignment</th><th>Category</th><th>Due</th><th class="n">Score</th><th class="n">%</th><th class="n">Class avg</th></tr></thead><tbody>${rows.map(x => `<tr class="${x.c.st === 'missing' ? 'miss' : ''}"><td>${esc(x.a.name)}</td><td>${esc(x.cat)}</td><td>${esc(x.a.due || '')}</td><td class="n">${scoreTxt(x.c, x.a)}</td><td class="n">${x.c.st === 'score' && x.a.max ? Math.round(x.c.v / x.a.max * 100) + '%' : x.c.st === 'missing' ? '0%' : ''}</td><td class="n">${pct1(x.avg)}</td></tr>`).join('')}</tbody></table>`; };
  const asgSecs = books.slice().reverse().map(b => { const g = computeGrade(b.s, b.i); const miss = b.s.grades.assignments.filter(a => cellOf(a, b.i).st === 'missing').length;
    /* a closed quarter's grade is the kept Focus final, the grade of record; Tally's recount of the kept cells beside it when it differs (15 Nov 2026 audit, GRD-05 / CON-10) */
    const kf = b.final && sec.qArchive && sec.qArchive[b.q] && Array.isArray(sec.qArchive[b.q].final) ? sec.qArchive[b.q].final[b.i] : null; const rc = g && g.rounded != null ? g.rounded : null;
    /* "final" names only the kept Focus final; a closed quarter with none shows Tally's recount, labelled (round 2) */
    const hasKf = kf != null && isFinite(kf); const gTxt = hasKf ? `${Math.round(kf)}% ${letterOf(Math.round(kf))}${rc != null && rc !== Math.round(kf) ? ` · Tally's recount ${rc}% ${g.letter}` : ''}` : rc != null ? `${b.final ? "Tally's recount " : ''}${rc}% ${g.letter}` : '—';
    const head = `${esc(Q_NAMES[b.q - 1])}${b.closed ? (b.final ? (hasKf ? ' · final' : ' · closed') : ' · kept') : ''} · ${gTxt} · ${plural(b.s.grades.assignments.length, 'assignment')}${miss ? ` · ${miss} missing` : ''}`;
    return b.closed ? `<details class="gsec qbook"><summary><h3>${head}</h3><small>${b.final ? `closed ${esc(fmtDate((quarters().closed[b.q].at || '').slice(0, 10)))}: nothing here raises alerts` : 'kept when the next quarter\'s export arrived: close the quarter under Quarters'}</small></summary>${table(b)}</details>` : `<section class="gsec qbook"><h3>${head}</h3>${table(b)}</section>`; }).join('');

  // IXL by unit
  let ixlSec = '';
  if (ix && ix.units.length) {
    const unitRow = x => `<div class="iu ${x.closed ? 'closed' : ''}"><div class="iuh"><b>${esc(x.u.short)}</b> <span>${esc(x.u.title)}</span>${x.closed ? ` <span class="gtag muted">Q${x.q} · closed</span>` : x.u.current ? ' <span class="gtag">now</span>' : ''}<span class="iup">${x.p} / ${x.n}</span></div><div class="bar"><i style="width:${x.n ? x.p / x.n * 100 : 0}%"></i></div>
      ${x.below.length ? `<div class="iul"><span>Below goal (${sec.threshold}):</span> ${x.below.map(b => `${esc(b.name)} <small>${b.v}</small>`).join(' · ')}</div>` : ''}${x.notStarted.length ? (x.notStarted.length <= 4 ? `<div class="iul"><span>Not started:</span> ${esc(x.notStarted.join(' · '))}</div>` : `<details class="iul iumore"><summary><span>Not started:</span> ${plural(x.notStarted.length, 'skill')}</summary>${esc(x.notStarted.join(' · '))}</details>`) : ''}${!x.below.length && !x.notStarted.length ? `<div class="iul done">All ${x.n} skills at goal</div>` : ''}</div>`;
    const cl = ix.units.filter(x => x.closed);
    ixlSec = `<section class="gsec"><h3>IXL by unit <small>goal SmartScore ${sec.threshold} · export of ${esc(fmtDate(dataDate(sec)))}</small></h3>${ix.open.map(unitRow).join('') || '<p class="ghint">Every assigned unit is in a closed quarter.</p>'}
      ${cl.length ? `<details class="qunitsold"><summary>${plural(cl.length, 'unit')} from closed quarters: still tracked, no alerts</summary>${cl.map(unitRow).join('')}</details>` : ''}</section>`;
  } else if (f.ixl == null) ixlSec = `<section class="gsec"><h3>IXL</h3><p class="ghint">${f.noAccount ? 'No IXL account.' : 'Not matched to an IXL account in this class.'}</p></section>`;

  // what would move it (open quarter only)
  const qp = openB ? quickestPath(sec, openB.s, openB.i, f.ixl) : null;
  const wi = openB ? `${qp ? `<section class="gsec" id="pQuick">${quickestCard(qp)}</section>` : ''}<section class="gsec" id="pWhat"><h3>What would move the grade <small>${esc(Q_NAMES[openB.q - 1])}</small></h3>${whatIfMarkup(openB.s, openB.i, retakeStatus(sec, name))}</section>`
    : `<section class="gsec"><h3>What would move the grade</h3><p class="ghint">${anyClosed() ? `${esc(Q_NAMES[cq - 1])} has no gradebook yet: closed quarters don't change, so there's nothing to move until the first ${esc(Q_NAMES[cq - 1])} import.` : 'Import this class\'s Focus gradebook for grades and what-ifs.'}</p></section>`;

  $('#gridwrap').innerHTML = `<div class="grades profile"><div class="notice info pLive hidden" id="pLive" role="status"></div>${tiles}<div class="pcols"><div class="pmain">${trends}${assessSec}${asgSecs}</div><div class="pside">${wi}${ixlSec}${practiceSection(sec, name)}${testsSection(sec, name)}${sitProfileSection(sec, name)}${notesSection(sec, name)}${familySection(sec, name)}</div></div></div>`;
  if (openB) wireWhatIf($('#pWhat'), openB.s, openB.i);
  $('#back').onclick = profileLeave;
  const go = d => { const n = list[at + d]; if (n) { view.stu = { key: sec.key, name: n }; render(); } };
  $('#pPrev').onclick = () => go(-1); $('#pNext').onclick = () => go(1);
  const pp = $('#pPrint'); if (pp) pp.onclick = () => printStudentReports(sec, [f.gi], `${name}: report`);
  const pf = $('#pFast'); if (pf) pf.onclick = () => printFastReports(sec, [name], 'FAST report');
  const ps = $('#pShow'); if (ps) ps.onclick = () => openShow(sec, name);
  wireNotes(sec, name); wireFamily(sec, name); sitProfileWire(sec, name);   // tickets.js: the time setting, the student's tickets
  sitLiveLine(); { const pt = $('#pTicket'); if (pt) pt.onclick = () => sitMakeSheet(sec, 'student', { who: { sec: sec.key, n: name } }); }   // tickets.js, 18 Dec 2026: "Testing now" with Watch while they are at a test; a ticket from the Retake card
  const pc = $('#pConf'); if (pc) pc.onclick = () => openConference(sec, name);
}

/* ---------- Quickest way to the next letter ----------
   The fewest pieces of work that lift the grade one letter (F→D, D→C, C→B, B→A), chosen one at a time by what each adds.
   Missing work (NHI) and IXL come first: that is where struggling students' points are; only if those can't get there are
   retakes added (the last one at the lowest score that still works). An IXL step is one skill: one more point in that
   unit's Focus IXL column, and the page names which skills are closest to goal. */
const NEXT_UP = [[60, 'D'], [70, 'C'], [80, 'B'], [90, 'A']];
const ixlColOf = (a, i) => /\bixl\b/i.test(a.name) && a.max > 0 && a.status && (a.status[i] === 'score' || a.status[i] === 'missing');
const focusPts = (a, i) => a.status[i] === 'missing' ? 0 : (Number(a.values[i]) || 0);
/* IXL points Tally has that Focus doesn't yet (audit, 22 Oct 2026): per Focus IXL column, the student's points in that
   unit's IXL (a point a skill at goal, up to the column's points) when they are more than the Focus cell. The gap is the
   teacher's copy, not student work. One list for the plan, the report and the check before printing. */
function pendingCopies(sec, s, i, ixlIdx) {
  if (ixlIdx == null || !s || !s.grades) return [];
  return s.grades.assignments.filter(a => ixlColOf(a, i)).map(a => { const u = gbUnitFor(sec, a); const unit = u ? unitsOf(sec).find(x => x.name === u.name) : null; if (!unit) return null;
    const to = Math.min(a.max, points(sec, unit, ixlIdx)), from = focusPts(a, i); return to > from ? { a, from, to, unit: u } : null; }).filter(Boolean);   // a column Focus already has in full is no copy, whatever IXL has
}
// opt.fromCopies (the printed report, 3 Nov 2026): the IXL points waiting to be copied count as in Focus already, so the
// plan starts from the grade they make, aims at the letter above that, and lists no copy step: the report says once,
// above the plan, which points go in. The teacher's pages keep the copy as the plan's first step.
function quickestPath(sec, s, i, ixlIdx, opt) {
  /* each column's category, worked out once for this plan's many computeGrade calls (15 Nov 2026 audit, HLT-01: 85 % of the Students screen's time) */
  const cm = {}; if (s.grades) s.grades.assignments.forEach(a => { cm[a.name] = catIn(s, a); });
  const focus = computeGrade(s, i, null, cm); if (!focus || focus.rounded == null) return null;
  const gb = s.grades; const ixlCol = a => ixlColOf(a, i) && !!gbUnitFor(sec, a);   /* an IXL-named column no unit claims is plain work to turn in, as retakeStatus counts it (15 Nov 2026 audit, round 2) */
  // IXL as it really stands: Tally's points can be ahead of the Focus column (a copy), and no student is planned more
  // skills than their own list holds.
  const focusOf = a => focusPts(a, i);
  const ixlInfo = {};
  if (ixlIdx != null) gb.assignments.filter(ixlCol).forEach(a => { const u = gbUnitFor(sec, a); const unit = u ? unitsOf(sec).find(x => x.name === u.name) : null; if (!unit) return;
    const tp = points(sec, unit, ixlIdx), n = activeFor(sec, unit, ixlIdx).length; ixlInfo[a.name] = { tp, cap: Math.min(a.max, Math.max(n, focusOf(a))), unit: u }; });
  const copies = pendingCopies(sec, s, i, ixlIdx);
  const fromCopies = !!(opt && opt.fromCopies && copies.length);
  const base = fromCopies ? computeGrade(s, i, Object.fromEntries(copies.map(c => [c.a.name, c.to])), cm) : focus;
  const tgt = NEXT_UP.find(([t]) => base.rounded < t); if (!tgt) return { top: true, base, focus, copies };
  const [target, letter] = tgt;
  const copyTo = n => { const c = copies.find(x => x.a.name === n); return c ? c.to : null; };
  const nowOf = a => { const c = copyTo(a.name); return c != null ? c : focusOf(a); };
  const capOf = a => ixlInfo[a.name] ? ixlInfo[a.name].cap : a.max;
  // an NHI IXL column is missing work (Croix, 31 Oct 2026); with no IXL link Tally can't name its skills, so it is planned
  // whole, like any assignment to turn in
  const nhi = gb.assignments.filter(a => a.max > 0 && a.status && a.status[i] === 'missing' && (!ixlCol(a) || ixlIdx == null));
  const ixl = ixlIdx == null ? [] : gb.assignments.filter(a => ixlCol(a) && nowOf(a) < capOf(a));   // no IXL link: Tally can't name the skills, so it doesn't plan them (the retake line says "IXL not linked")
  const over = {}; copies.forEach(c => over[c.a.name] = c.to); const done = new Set(); const ixlPlus = {}; const g = () => computeGrade(s, i, over, cm).rounded;
  let cur = g(); let guard = 0;
  // phase 1: missing work and IXL skills, best gain first (ties go to missing work: one assignment, done)
  while (cur < target && guard++ < 400) {
    let best = null;
    nhi.forEach(a => { if (done.has(a.name)) return; over[a.name] = a.max; const v = computeGrade(s, i, over, cm).pct; delete over[a.name]; if (!best || v > best.v + 1e-9) best = { v, kind: 'nhi', a }; });
    ixl.forEach(a => { const at = nowOf(a) + (ixlPlus[a.name] || 0); if (at >= capOf(a)) return; const prev = over[a.name]; over[a.name] = at + 1; const v = computeGrade(s, i, over, cm).pct; if (prev == null) delete over[a.name]; else over[a.name] = prev; if (!best || v > best.v + 1e-9) best = { v, kind: 'ixl', a }; });
    if (!best) break;
    if (best.kind === 'nhi') { over[best.a.name] = best.a.max; done.add(best.a.name); }
    else { ixlPlus[best.a.name] = (ixlPlus[best.a.name] || 0) + 1; over[best.a.name] = nowOf(best.a) + ixlPlus[best.a.name]; }
    cur = g();
  }
  // prune: greedy can overshoot — drop any assignment, then any IXL skill, the plan still reaches the letter without
  if (cur >= target) {
    [...done].forEach(n => { const v = over[n]; delete over[n]; if (g() >= target) done.delete(n); else over[n] = v; });
    Object.keys(ixlPlus).forEach(n => { const a = gb.assignments.find(x => x.name === n); while (ixlPlus[n] > 0) { ixlPlus[n]--; if (ixlPlus[n]) over[n] = nowOf(a) + ixlPlus[n]; else if (copyTo(n) != null) over[n] = copyTo(n); else delete over[n]; if (g() < target) { ixlPlus[n]++; over[n] = nowOf(a) + ixlPlus[n]; break; } } if (!ixlPlus[n]) delete ixlPlus[n]; });
    cur = g();
  }
  // phase 2: retakes, only when missing work and IXL can't reach the letter. A retake is never a shortcut (Croix,
  // 21 Oct 2026: "A student cannot take a retake unless they are all caught up on everything"), so before any retake
  // the plan includes every missing assignment and every IXL skill the current unit still needs; if that alone
  // reaches the letter, no retake is listed at all.
  const retakes = []; let retakeBlocked = null; const needUnits = [];
  if (cur < target) {
    const rt = retakeStatus(sec, gb.students[i]);
    nhi.forEach(a => { over[a.name] = a.max; done.add(a.name); });
    if (rt.noIxl) retakeBlocked = 'IXL is not linked to this student in Tally, so retake readiness is unknown';
    else { const units = [...(rt.short.length && rt.unit ? [{ unit: rt.unit, short: rt.short, need: rt.need }] : []), ...(rt.behind || [])];
      units.forEach(x => { const col = gb.assignments.find(a => ixlCol(a) && (gbUnitFor(sec, a) || {}).name === x.unit.name);
        const need = col ? Math.min(x.short.length, capOf(col) - nowOf(col)) : 0;
        if (col && need > 0) { if (need > (ixlPlus[col.name] || 0)) { ixlPlus[col.name] = need; over[col.name] = nowOf(col) + need; } }
        else needUnits.push({ unit: x.unit, n: x.need || x.short.length, full: !!col }); });   /* the skills that fill the column, as retakeWhy says (WIF-02) */   // the unit's IXL isn't in Focus yet, or Focus already gives full credit: required, but no grade change
    }
    cur = g();
  }
  if (cur < target && !retakeBlocked) {
    const tests = gb.assignments.filter(a => isAssess(s, a) && a.status && a.status[i] === 'score' && (Number(a.values[i]) || 0) < a.max);
    while (cur < target) {
      let best = null; tests.forEach(a => { if (over[a.name] != null) return; over[a.name] = a.max; const v = computeGrade(s, i, over, cm).pct; delete over[a.name]; if (!best || v > best.v) best = { v, a }; });
      if (!best) break; over[best.a.name] = best.a.max; retakes.push(best.a); cur = g();
    }
    if (cur >= target && retakes.length) { const a = retakes[retakes.length - 1]; for (let p = Math.ceil((Number(a.values[i]) || 0) * 2) / 2; p <= a.max; p += 0.5) { over[a.name] = p; if (g() >= target) break; } cur = g(); }
  }
  // the IXL skills to do, closest to goal first, per Focus IXL column
  const ixlSteps = Object.keys(ixlPlus).map(name => { const a = gb.assignments.find(x => x.name === name); const u = gbUnitFor(sec, a); let skills = [];
    if (u && ixlIdx != null) { const t = sec.threshold; const unit = unitsOf(sec).find(x => x.name === u.name); if (unit) skills = activeFor(sec, unit, ixlIdx).map(k => ({ name: sec.skills[k].name, v: eff(sec, k, ixlIdx) })).filter(x => x.v == null || x.v < t).sort((x, y) => (y.v ?? -1) - (x.v ?? -1)).slice(0, ixlPlus[name]); }
    return { a, n: ixlPlus[name], unit: u, skills }; });
  const result = computeGrade(s, i, over, cm);
  // The order to do it in: what adds the most comes first (an IXL line is judged per skill, since each skill is a piece
  // of work), retakes last — and the grade after each line, so the list adds up to the result in front of whoever reads it.
  // (Croix, 7 Oct: the list was in gradebook order, so a +3 worksheet sat above a +7 one and read as the tool's first pick.)
  const pend = [...nhi.filter(a => done.has(a.name)).map(a => ({ kind: 'nhi', a, n: 1, to: a.max })), ...ixlSteps.map(x => ({ kind: 'ixl', a: x.a, n: x.n, to: nowOf(x.a) + x.n, unit: x.unit, skills: x.skills }))];
  const plan = []; const acc = {}; let at = base.pct;
  copies.forEach(c => { acc[c.a.name] = c.to; const r = computeGrade(s, i, acc, cm); at = r.pct; if (!fromCopies) plan.push({ kind: 'copy', a: c.a, n: 0, from: c.from, to: c.to, unit: c.unit, after: r.rounded }); });   // the teacher's copy comes first: it needs no student work (from copies, it is the starting point)
  while (pend.length) { let bi = 0, bv = -Infinity; pend.forEach((c, k) => { acc[c.a.name] = c.to; const v = (computeGrade(s, i, acc, cm).pct - at) / c.n; delete acc[c.a.name]; if (v > bv + 1e-9) { bv = v; bi = k; } });
    const c = pend.splice(bi, 1)[0]; acc[c.a.name] = c.to; const r = computeGrade(s, i, acc, cm); at = r.pct; plan.push({ ...c, after: r.rounded }); }
  retakes.forEach(a => { acc[a.name] = over[a.name]; plan.push({ kind: 'retake', a, n: 1, to: over[a.name], after: computeGrade(s, i, acc, cm).rounded }); });
  if (needUnits.length && retakes.length) { needUnits.forEach(nu => { const ri = plan.findIndex(x => x.kind === 'retake'); plan.splice(ri, 0, { kind: 'ixlreq', full: nu.full, a: { name: nu.unit.short + ' IXL', max: nu.n }, n: nu.n, unit: nu.unit, after: ri > 0 ? plan[ri - 1].after : base.rounded, skills: [] }); }); }
  return { base, focus, copies, target, letter, reached: result.rounded >= target, result, over, plan, retakeBlocked, nhi: plan.filter(x => x.kind === 'nhi').map(x => x.a), ixl: ixlSteps, retakes: retakes.map(a => ({ a, pts: over[a.name] })), steps: done.size + ixlSteps.reduce((x, y) => x + y.n, 0) + retakes.length + (needUnits.length && retakes.length ? needUnits.reduce((x, y) => x + y.n, 0) : 0) };
}
const anLetter = l => (/^[AF]/.test(l) ? 'an ' : 'a ') + l;
// One line for the Students list: "2 missing + 3 IXL skills → C".
function quickestShort(q) {
  if (!q) return ''; if (q.top) return '<small>has an A</small>';
  const parts = []; if (q.nhi.length) parts.push(q.nhi.length + ' missing'); const ix = q.plan.filter(x => x.kind === 'ixl' || x.kind === 'ixlreq').reduce((a, x) => a + x.n, 0); if (ix) parts.push(plural(ix, 'IXL skill')); if (q.retakes.length) parts.push(plural(q.retakes.length, 'retake')); if (q.plan.some(x => x.kind === 'copy')) parts.unshift('copy IXL');   // the same steps the student page lists (audit: the ixlreq step was left out)
  return q.reached ? `${parts.join(' + ')} → <b>${q.letter}</b>` : `<small>${q.letter} needs more than missing work, IXL and retakes</small>`;
}
// The plan as a list, for the teacher's page, the student's screen and the printed report.
function quickestList(q, forStudent) {
  if (!q || q.top) return '';
  const after = x => `<span class="qafter" title="The grade once this and everything above it is done">→ ${x.after}%</span>`;
  const items = q.plan.map(x => x.kind === 'nhi' ? `<li>${after(x)}<b>${/\bixl\b/i.test(x.a.name) ? `Do the ${esc(x.a.name)} skills` : `Turn in ${esc(x.a.name)}`}</b> <small>${x.a.max} pts${x.a.due ? ' · was due ' + esc(x.a.due) : ''}</small></li>`
    : x.kind === 'ixl' ? `<li>${after(x)}<b>Pass ${plural(x.n, 'more IXL skill')}${x.unit ? ' in ' + esc(x.unit.short) : ''}</b> <small>${esc(x.a.name)}</small>${x.skills.length ? `<div class="qsk">${x.skills.map(k => `${esc(k.name)} <small>${k.v == null ? 'not started' : 'at ' + k.v}</small>`).join(' · ')}</div>` : ''}</li>`
    : x.kind === 'copy' ? `<li>${after(x)}<b>${forStudent ? `Your ${esc(x.unit ? x.unit.short : x.a.name)} IXL goes into Focus` : `Copy ${esc(x.unit ? x.unit.short : x.a.name)} IXL into Focus`}</b> <small>${forStudent ? 'already earned' : `IXL has ${fmtN(x.to)}, Focus shows ${fmtN(x.from)}`}</small></li>`
    : x.kind === 'ixlreq' ? `<li><span class="qafter none" title="This step opens the retake; it adds no points until Focus has a column for it">no change</span><b>Finish ${plural(x.n, 'IXL skill')} in ${esc(x.unit.short)}</b> <small>${x.full ? `Focus already gives full credit for ${esc(x.unit.short)} IXL` : `${esc(x.unit.short)} IXL isn't in Focus yet`} · needed before a retake</small></li>`
    : `<li>${after(x)}<b>Retake ${esc(x.a.name)}</b> <small>score at least ${fmtN(x.to)} / ${x.a.max} · ${forStudent ? 'once everything above is done' : 'allowed once everything above is done'}</small></li>`);
  return `<ol class="qpath">${items.join('')}</ol>`;
}
function quickestCard(q, forStudent) {
  if (!q) return ''; if (q.top) return `<div class="qcard top"><b>${forStudent ? 'You have an A' : 'Already an A'}</b><span>${forStudent ? 'Keep turning everything in.' : 'Nothing to climb: the what-ifs below show what keeps it.'}</span></div>`;
  const head = forStudent ? `Your quickest way to ${anLetter(q.letter)}` : `Quickest way to ${anLetter(q.letter)}`;
  if (!q.reached) return `<div class="qcard"><b>${head}</b><span>Even with every missing assignment turned in, IXL finished${q.retakeBlocked ? '' : ' and every retake at full marks'}, the grade only reaches ${q.result.rounded}%. It will take the next assessments too.${!forStudent && q.retakeBlocked ? ` Retakes aren't planned: ${esc(q.retakeBlocked)}.` : ''}</span>${quickestList(q, forStudent)}</div>`;
  return `<div class="qcard"><div class="qhead"><b>${head}</b><span class="qres">${q.base.rounded}% → <b>${q.result.rounded}% ${q.result.letter}</b></span></div><span>${plural(q.steps, 'step')}${(n => n ? (forStudent ? ` · ${plural(n, 'line')} below ${n === 1 ? 'is' : 'are'} already earned` : ` for the student · ${n} ${n === 1 ? 'copy' : 'copies'} into Focus for you`) : '')(q.plan.filter(x => x.kind === 'copy').length)}${q.ixl.length ? ' · IXL counts once it\'s copied into Focus' : ''}</span>${quickestList(q, forStudent)}${forStudent ? '<button class="pill" id="shPlan">Show me on the sliders</button>' : ''}</div>`;
}

// The teacher's what-ifs: each missing assignment turned in, retakes, IXL columns, and the next assessment.
function nextSize(s) { const sizes = {}; s.grades.assignments.filter(a => isAssess(s, a) && a.max).forEach(a => sizes[a.max] = (sizes[a.max] || 0) + 1); return Number(Object.keys(sizes).sort((a, b) => sizes[b] - sizes[a] || b - a)[0] || 20); }
// A result reads "→ 69 D +5": the new grade, its letter, and the change from now ("no change" when it doesn't move).
const whatIfArrow = r => x => { if (!x || x.rounded == null) return ''; const d = x.rounded - r.rounded; return `<b class="arrow">→ ${x.rounded} <small>${x.letter}</small></b> <span class="delta ${d > 0 ? 'up' : d < 0 ? 'down' : 'flat'}">${d > 0 ? '+' + d : d < 0 ? '−' + Math.abs(d) : 'no change'}</span>`; };
function whatIfMarkup(s, i, rt) {
  const gb = s.grades; const r = computeGrade(s, i); if (!r) return ''; if (r.rounded == null) return '<p class="ghint">Nothing is graded for this student yet this quarter.</p>';
  const arrow = whatIfArrow(r);
  const missing = gb.assignments.filter(a => a.max > 0 && a.status && a.status[i] === 'missing'); const allIn = {};   /* not a 0-point column (WIF-03) */ missing.forEach(a => allIn[a.name] = a.max);
  const assess = gb.assignments.filter(a => catIn(s, a) === 'Assessments' && a.max > 0 && a.status && (a.status[i] === 'score' || a.status[i] === 'missing'));
  const ixlCols = assess.filter(a => /\bixl\b/i.test(a.name) && gbUnitFor(s, a) && (a.values[i] == null || a.values[i] < a.max));
  // A retake needs a first take: an assessment that was never handed in (NHI) is missing work, listed above, not here.
  const tests = assess.filter(a => !/\bixl\b/i.test(a.name) && a.status[i] === 'score' && a.values[i] != null && a.values[i] < a.max);
  const nx = nextSize(s);
  return `<div class="wnow">Now ${gradeChip(r)}</div>
    <h4 class="subh">If missing work were turned in${missing.length ? ` <small>${missing.length}</small>` : ''}</h4>
    ${missing.length ? `<table class="checkTable whatif"><tbody>${missing.map(a => `<tr><td><b>${esc(a.name)}</b><small>${esc(catIn(s, a))} · due ${esc(a.due || '?')}</small></td><td>turned in, ${a.max}/${a.max}</td><td>${arrow(computeGrade(s, i, { [a.name]: a.max }))}</td></tr>`).join('')}${missing.length > 1 ? `<tr class="total"><td><b>All ${missing.length} turned in</b></td><td>full credit</td><td>${arrow(computeGrade(s, i, allIn))}</td></tr>` : ''}</tbody></table>` : '<p class="ghint">Nothing missing.</p>'}
    ${tests.length ? `<h4 class="subh">If an assessment were retaken${rt ? ` <span class="rtag ${rt.ok ? 'ok' : ''}">${rt.ok ? ico('check', 'eligible') + ' eligible' : 'not yet: ' + esc(retakeWhy(rt))}</span>` : ''}</h4><table class="checkTable whatif"><thead><tr><th>Assessment</th><th>Now</th><th>70%</th><th>80%</th><th>90%</th><th>100%</th></tr></thead><tbody>${tests.map(a => `<tr><td><b>${esc(a.name)}</b></td><td>${fmtN(a.values[i])}/${a.max} <small>(${Math.round(a.values[i] / a.max * 100)}%)</small></td>${[70, 80, 90, 100].map(p => `<td>${a.values[i] >= a.max * p / 100 ? '<span class="ghint" title="already at or above this">—</span>' : (() => { const pts = Math.round(a.max * p / 100 * 2) / 2; return `<small class="pts">${fmtN(pts)}/${a.max}</small><br>${arrow(computeGrade(s, i, { [a.name]: pts }))}`; })()}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}
    ${ixlCols.length ? `<h4 class="subh">If IXL were finished</h4><table class="checkTable whatif"><tbody>${ixlCols.map(a => `<tr><td><b>${esc(a.name)}</b><small>now ${a.status[i] === 'missing' ? 'NHI' : fmtN(a.values[i]) + '/' + a.max}</small></td><td>every skill, ${a.max}/${a.max}</td><td>${arrow(computeGrade(s, i, { [a.name]: a.max }))}</td></tr>`).join('')}</tbody></table>` : ''}
    <h4 class="subh">If the next assessment scored…</h4>
    <div class="nextrow"><label>out of <input type="number" class="wiMax" value="${nx}" min="1" max="500" style="width:70px"></label><label>score <input type="range" class="wiPts" min="0" max="${nx}" step="0.5" value="${Math.round(nx * 0.8)}"> <b class="wiV">${Math.round(nx * 0.8)}</b> / <span class="wiMaxV">${nx}</span></label><span class="wiOut">${arrow(withNext(s, i, 'Assessments', nx, Math.round(nx * 0.8)))}</span></div>
    <p class="ghint wiNeed">${needText(s, i, nx)}</p>`;
}
function needText(s, i, mx) {
  const na = nextAssessment(s, i, mx); if (na.cur == null) return '';
  const parts = [na.can.map(x => `<b>${fmtN(x.n)}/${mx}</b> for ${x.w}`).join(' · '),
    na.cant.length ? (na.can.length ? `${na.cant.join(' or ')} would take more than one` : `no single assessment out of ${mx} reaches ${na.cant[na.cant.length - 1]}`) : '',
    na.keep ? `${na.keep.n === 0 ? 'even a 0' : `<b>${fmtN(na.keep.n)}/${mx}</b>`} keeps the ${na.keep.letter}` : ''].filter(Boolean);
  return parts.length ? 'Next assessment: ' + parts.join(' · ') + '.' : '';
}
function wireWhatIf(root, s, i) {
  if (!root) return; const mxI = root.querySelector('.wiMax'), sl = root.querySelector('.wiPts'); if (!mxI || !sl) return;
  const arrow = whatIfArrow(computeGrade(s, i));
  const upd = () => { const mx = Math.max(1, Number(mxI.value) || 1); sl.max = mx; const p = Math.min(mx, Number(sl.value)); root.querySelector('.wiV').textContent = fmtN(p); const mv = root.querySelector('.wiMaxV'); if (mv) mv.textContent = mx; root.querySelector('.wiOut').innerHTML = arrow(withNext(s, i, 'Assessments', mx, p)); root.querySelector('.wiNeed').innerHTML = needText(s, i, mx); };
  mxI.oninput = upd; sl.oninput = upd;
}

/* ---------- Show student: the what-ifs, turned toward the student ----------
   Full screen, one student, their own numbers only. Each change is a switch or a slider; the grade at the top follows.
   The teacher leaves by holding the exit button (a tap or Escape does nothing), so the rest of Tally stays out of reach. */
// A grade with overrides and, optionally, one more assignment (the next assessment).
function gradeWith(s, i, over, next) {
  if (!next) return computeGrade(s, i, over);
  const gb = s.grades; const n = gb.students.length; const values = new Array(n).fill(null), status = new Array(n).fill('blank'); values[i] = next.pts; status[i] = 'score';
  const x = { name: '\u0000next', max: next.max, values, status };
  return computeGrade({ ...s, grades: { ...gb, assignments: gb.assignments.concat([x]) }, _map: { ...(s._map || {}), '\u0000next': 'Assessments' } }, i, over);
}
function openShow(sec, name) {
  const s = openSec(sec); const i = s.grades ? gbIndex(s.grades, name, findStudent(sec, name).id) : -1; if (i < 0 || !s.grades.assignments.length) return;
  const gb = s.grades; const cats = gradingFor(sec.prep).cats; const base = computeGrade(s, i); if (!base || base.rounded == null) { toast('Nothing is graded for this student yet this quarter: there is nothing to show.', false); return; }
  const retake = gb.assignments.filter(a => isAssess(s, a) && a.status && a.status[i] === 'score' && a.values[i] < a.max);
  const ixlCols = gb.assignments.filter(a => catIn(s, a) === 'Assessments' && /\bixl\b/i.test(a.name) && gbUnitFor(sec, a) && a.max > 0 && a.status && (a.status[i] === 'score' || a.status[i] === 'missing') && (a.values[i] == null || a.values[i] < a.max));
  /* 15 Nov 2026 audit (WIF-05): for a student linked to IXL an NHI IXL column is its "Finish IXL" slider only, as quickestPath plans it */
  const linked = findStudent(sec, name).ixl != null; const missing = gb.assignments.filter(a => a.max > 0 && a.status && a.status[i] === 'missing' && !(linked && ixlCols.includes(a)));   /* not a 0-point column (WIF-03) */
  const nx = nextSize(s);
  const ownAvg = base.cats.Assessments && base.cats.Assessments.pct != null ? base.cats.Assessments.pct / 100 : 0.8; const nxStart = Math.min(nx, Math.round(nx * ownAvg * 2) / 2);   /* never above the test's points (WIF-06) */
  const plan = quickestPath(sec, s, i, findStudent(sec, name).ixl);
  const H = state.settings.hideNames; const who = H ? mask(name) : firstName(name);
  // state of every control: missing → { on, pts }, retake/ixl → pts, next → { on, max, pts }
  const st = { miss: {}, re: {}, ix: {}, next: { on: false, max: nx, pts: nxStart } };
  missing.forEach(a => st.miss[a.name] = { on: false, pts: a.max }); retake.forEach(a => st.re[a.name] = a.values[i]); ixlCols.forEach(a => st.ix[a.name] = a.status[i] === 'missing' ? 0 : a.values[i]);
  const row = (kind, a, now, lo) => `<div class="shRow" data-k="${kind}" data-n="${esc(a.name)}"><div class="shL"><b>${esc(a.name)}</b><small>${kind === 'miss' ? `not handed in · worth ${a.max} points` : `now ${fmtN(now)} / ${a.max}`}</small></div>
      ${kind === 'miss' ? `<label class="shSw"><input type="checkbox" class="shOn"><span>Turn it in</span></label>` : ''}
      <div class="shS ${kind === 'miss' ? 'off' : ''}"><input type="range" class="shPts" min="${lo}" max="${a.max}" step="0.5" value="${kind === 'miss' ? a.max : now}" aria-label="${esc(a.name)} score"><output>${fmtN(kind === 'miss' ? a.max : now)} / ${a.max}</output></div></div>`;
  const el = document.createElement('div'); el.id = 'show'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'What-ifs for ' + who);
  el.innerHTML = `<div class="shTop"><div><div class="shWho">${esc(who)}</div><div class="shSub">${esc(sec.label)} · ${esc(Q_NAMES[liveQuarter(sec) - 1])} · Focus of ${esc(fmtDate(localDayOf(gb.importedAt)))}</div></div>
      <div class="shTools"><button class="pill pale" id="shReset">Start over</button><button class="pill small exitPill" id="shExit" title="Teacher: press and hold to exit"><span class="ring"></span>Hold to exit</button></div>
      <div class="shGrade"><div class="shNow"><small>Your grade now</small><b>${base.rounded}<span>%</span></b><em class="lt ${base.letter}">${base.letter}</em></div>
        <div class="shArrow" aria-hidden="true">→</div>
        <div class="shIf"><small>If you do the things you picked</small><b id="shIfV">${base.rounded}<span>%</span></b><em class="lt ${base.letter}" id="shIfL">${base.letter}</em><div class="shDelta" id="shDelta">Pick something below</div></div></div></div>
    <div class="shBody">
      <div class="shQuick">${quickestCard(plan, true)}</div>
      <div class="shTry">
        ${missing.length ? `<section><h3>Turn in missing work</h3>${missing.map(a => row('miss', a, 0, 0)).join('')}</section>` : ''}
        ${retake.length ? (() => { const rt = retakeStatus(sec, name); return `<section><h3>Retake an assessment</h3>${rt.ok ? `<p class="shHint rtLine ok">${ico('check', 'eligible')} You can retake: ${esc(retakeOkWhy(rt, true))}.</p>` : `<p class="shHint rtLine">To retake: ${esc(retakeWhy(rt, true))}.</p>`}${retake.map(a => row('re', a, a.values[i], a.values[i])).join('')}</section>`; })() : ''}
        ${ixlCols.length ? `<section><h3>Finish IXL</h3>${ixlCols.map(a => row('ix', a, st.ix[a.name], st.ix[a.name])).join('')}</section>` : ''}
        <section><h3>Your next assessment</h3><div class="shRow" data-k="next"><div class="shL"><b>Next test or quiz</b><small>out of <input type="number" id="shNextMax" value="${nx}" min="1" max="200"> points</small></div><label class="shSw"><input type="checkbox" class="shOn" id="shNextOn"><span>Count it</span></label>
          <div class="shS off"><input type="range" class="shPts" id="shNextPts" min="0" max="${nx}" step="0.5" value="${st.next.pts}" aria-label="Next assessment score"><output>${st.next.pts} / ${nx}</output></div></div>
          <p class="shHint" id="shNeed"></p></section>
      </div>
      <div class="shCats" id="shCats"></div><p class="shHint shKey"><i></i>now</p>
    </div>`;
  document.body.appendChild(el); document.body.classList.add('showMode'); $('#toast').classList.remove('show');
  const catBars = (a, b) => cats.map(c => { const x = a.cats[c.name], y = b.cats[c.name]; const w = v => v == null ? 0 : Math.max(0, Math.min(100, v)); return `<div class="shCat"><span>${esc(c.name)} <small>counts ${c.w}%</small></span><div class="shBar"><i class="if" style="width:${w(y && y.pct)}%;background:${gradeFill(y && y.pct)}"></i><i class="now" style="left:calc(${w(x && x.pct)}% - 2px)" title="now ${x && x.pct != null ? Math.round(x.pct) + '%' : '—'}"></i></div><b>${y && y.pct != null ? Math.round(y.pct) + '%' : '—'}</b></div>`; }).join('');
  const recompute = () => {
    const over = {}; missing.forEach(a => { if (st.miss[a.name].on) over[a.name] = st.miss[a.name].pts; }); retake.forEach(a => { if (st.re[a.name] !== a.values[i]) over[a.name] = st.re[a.name]; }); ixlCols.forEach(a => { const now = a.status[i] === 'missing' ? 0 : a.values[i]; if (st.ix[a.name] !== now) over[a.name] = st.ix[a.name]; });
    const r = gradeWith(s, i, over, st.next.on ? { max: st.next.max, pts: st.next.pts } : null);
    $('#shIfV').innerHTML = `${r.rounded}<span>%</span>`; const L = $('#shIfL'); L.textContent = r.letter; L.className = 'lt ' + r.letter;
    const d = r.rounded - base.rounded; const picked = Object.keys(over).length + (st.next.on ? 1 : 0);
    $('#shDelta').innerHTML = !picked ? 'Pick something below' : d > 0 ? `<b>+${d}</b> points${r.letter !== base.letter ? `: that's ${/^[AF]/.test(r.letter) ? 'an' : 'a'} <b>${r.letter}</b>` : ''}` : d < 0 ? `<b>${d}</b> points` : 'no change yet';
    $('#shDelta').className = 'shDelta ' + (d > 0 ? 'up' : d < 0 ? 'down' : '');
    $('#shCats').innerHTML = catBars(base, r);
    const mx = st.next.max; const na = nextAssessment(s, i, mx);   // the same computed facts as the report: every letter above, a D included
    $('#shNeed').innerHTML = na.can.length ? 'On its own: ' + na.can.map(x => `<b>${fmtN(x.n)} of ${mx}</b> gets you ${x.w}`).join(' · ') + '.' : !na.cant.length ? 'You have an A: keep it up.' : `One test alone can't get you to ${na.cant[na.cant.length - 1]} from here${missing.length ? ': turning in the missing work is the biggest help' : ''}.`;
  };
  el.querySelectorAll('.shRow').forEach(rw => { const k = rw.dataset.k, nm = rw.dataset.n; const rg = rw.querySelector('.shPts'), on = rw.querySelector('.shOn'), out = rw.querySelector('output'), box = rw.querySelector('.shS');
    const mxOf = () => k === 'next' ? st.next.max : Number(rg.max);
    rg.oninput = () => { const v = Number(rg.value); out.textContent = `${fmtN(v)} / ${mxOf()}`; if (k === 'miss') st.miss[nm].pts = v; else if (k === 're') st.re[nm] = v; else if (k === 'ix') st.ix[nm] = v; else st.next.pts = v; recompute(); };
    if (on) on.onchange = () => { box.classList.toggle('off', !on.checked); if (k === 'miss') st.miss[nm].on = on.checked; else st.next.on = on.checked; recompute(); }; });
  const nm = $('#shNextMax'); nm.oninput = () => { const v = Math.max(1, Math.min(200, Number(nm.value) || 1)); st.next.max = v; const rg = $('#shNextPts'); rg.max = v; if (st.next.pts > v) { st.next.pts = v; rg.value = v; } rg.nextElementSibling.textContent = `${fmtN(st.next.pts)} / ${v}`; recompute(); };
  $('#shReset').onclick = () => { document.body.removeChild(el); document.body.classList.remove('showMode'); openShow(sec, name); };
  let hold; const start = e => { e.preventDefault(); $('#shExit').classList.add('holding'); hold = setTimeout(closeShow, 1500); };
  const stop = () => { clearTimeout(hold); const b = $('#shExit'); if (b) b.classList.remove('holding'); };
  const b = $('#shExit'); b.onpointerdown = start; b.onpointerup = stop; b.onpointerleave = stop; b.onpointercancel = stop;
  b.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) start(e); }; b.onkeyup = stop;
  const sp = $('#shPlan'); if (sp && plan && plan.reached) sp.onclick = () => {   // set every switch and slider to the plan
    el.querySelectorAll('.shRow').forEach(rw => { const k = rw.dataset.k, nm = rw.dataset.n; const rg = rw.querySelector('.shPts'), on = rw.querySelector('.shOn'), out = rw.querySelector('output'), box = rw.querySelector('.shS');
      if (k === 'miss') { const yes = plan.nhi.some(a => a.name === nm); on.checked = yes; box.classList.toggle('off', !yes); st.miss[nm] = { on: yes, pts: Number(rg.max) }; rg.value = rg.max; out.textContent = `${fmtN(Number(rg.max))} / ${rg.max}`; }
      else if (k === 'ix' || k === 're') { const v = plan.over[nm] != null ? plan.over[nm] : Number(rg.defaultValue); (k === 'ix' ? st.ix : st.re)[nm] = v; rg.value = v; out.textContent = `${fmtN(v)} / ${rg.max}`; }   /* a row the plan does not use goes back to now (15 Nov 2026 audit, WIF-04) */
      else if (k === 'next') { st.next.on = false; on.checked = false; box.classList.add('off'); } });
    recompute(); const t = el.querySelector('.shGrade'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  recompute(); el.tabIndex = -1; el.focus({ preventScroll: true });
}
function closeShow() { const el = $('#show'); if (el) el.remove(); document.body.classList.remove('showMode'); render(); }
// Escape, Tab out of the screen, or a stray key must not reach the teacher's Tally underneath.
document.addEventListener('keydown', e => { const el = $('#show'); if (!el) return; if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); return; }
  if (e.key === 'Tab') { const items = [...el.querySelectorAll('button,input')].filter(x => !x.disabled && x.offsetParent !== null); if (!items.length) return; const k = items.indexOf(document.activeElement); if (e.shiftKey && k <= 0) { e.preventDefault(); items[items.length - 1].focus(); } else if (!e.shiftKey && (k === -1 || k === items.length - 1)) { e.preventDefault(); items[0].focus(); } } }, true);

const STU_CSS = `
.qcard{display:flex;flex-direction:column;gap:6px}.qcard .qhead{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:baseline}.qcard>b,.qcard .qhead>b{font-size:var(--t-l);color:var(--navy)}.qcard>span{color:var(--ink-soft);font-size:var(--t-s)}.qres{font-size:var(--t-l)}.qres b{color:var(--teal)}
.qpath{margin:4px 0 2px;padding-left:22px;display:flex;flex-direction:column;gap:6px}.qpath li small{color:var(--ink-soft)}.qafter{float:right;margin-left:14px;font-weight:var(--w-heavy);color:var(--navy);white-space:nowrap}.qafter.none{color:var(--ink-soft);font-weight:var(--w-med);font-size:var(--t-s)}.qsk{font-size:var(--t-s);margin-top:2px}.qsk small{color:var(--bad);font-weight:var(--w-bold)}
#pQuick{border-left:5px solid var(--teal)}.qcol{font-size:var(--t-s);white-space:nowrap}.qcol b{color:var(--teal)}
.shQuick .qcard{background:var(--white);border-radius:var(--r);box-shadow:var(--shadow-1);padding:16px 22px;border-left:6px solid var(--teal)}.shQuick .qcard>b,.shQuick .qhead>b{font-size:clamp(20px,2.4vw,28px)}.shQuick .qpath{font-size:17px}.shQuick #shPlan{align-self:flex-start;margin-top:6px}
.qdot{display:inline-block;width:10px;height:10px;border-radius:50%;background:var(--cc);margin-right:6px;vertical-align:baseline}
.sdir tr[data-open]{cursor:pointer}.sdir tr[data-open]:hover td{background:var(--paleturq)}.sdir tr.sgroup th{text-align:left;padding:14px 8px 6px;font-size:var(--t-s);color:var(--navy);border-bottom:3px solid var(--cc)}
.qfin{display:inline-flex;gap:2px;align-items:baseline;font-weight:var(--w-black);font-size:var(--t-s);padding:1px 8px;border-radius:var(--r-pill);background:var(--grid);margin-right:4px}.qfin small{font-size:10px}
.profile .gcards{margin-bottom:14px}.gcard b em.lt,.shGrade em.lt{font-style:normal;font-size:.55em;margin-left:6px;padding:2px 8px;border-radius:var(--r-pill);background:var(--paleturq);vertical-align:middle}
.gcard b em.lt.A,.shGrade em.lt.A,em.lt.A{background:var(--g-a-wash)}.gcard b em.lt.B,.shGrade em.lt.B,em.lt.B{background:var(--g-b-wash)}.gcard b em.lt.C,.shGrade em.lt.C,em.lt.C{background:var(--g-c-wash)}.gcard b em.lt.D,.shGrade em.lt.D,em.lt.D{background:var(--g-d-wash)}.gcard b em.lt.F,.shGrade em.lt.F,em.lt.F{background:var(--g-f-wash);color:var(--bad)}.gcard.big b{font-size:34px}
.pcols{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:16px;align-items:start}.pmain,.pside{display:flex;flex-direction:column;gap:16px;min-width:0}
/* one column: the plan and the what-ifs come first, then the trends, then the long lists */
@media (max-width:1100px){.pcols{display:flex;flex-direction:column;align-items:stretch}.pmain,.pside{display:contents}.pcols #pQuick{order:-3}.pcols #pWhat{order:-2}}
.profile .gcards{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr))}@media (max-width:900px){.profile .gcards{grid-template-columns:1fr 1fr}}.profile .gcard b{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.profile .gcard b em.lt{margin-left:0}
.tspark{margin-left:auto;flex:none}.tspark path{fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.tspark path.ref{stroke:#8a93a6;stroke-width:1.5;stroke-dasharray:3 3}
.pnav{display:inline-flex;gap:6px;white-space:nowrap}
.iumore summary{cursor:pointer;list-style:none}.iumore summary::-webkit-details-marker{display:none}.iumore summary::after{content:": show";color:var(--teal);font-weight:var(--w-bold)}.iumore[open] summary::after{content:": hide"}.iumore[open] summary{margin-bottom:2px}
.checkTable.whatif td:first-child small{display:block;font-weight:var(--w-reg);color:var(--ink-soft)}.checkTable.whatif td:nth-child(2){white-space:nowrap}.checkTable.whatif td:last-child{white-space:nowrap;text-align:right}.checkTable.whatif thead+tbody td:last-child,.checkTable.whatif thead+tbody td{text-align:left;white-space:normal}
.subh{margin:14px 0 4px;font-size:var(--t-xs);letter-spacing:.08em;text-transform:uppercase;color:var(--ink-soft)}.subh small{color:var(--teal)}
.gsec h3 small{font-weight:var(--w-reg);letter-spacing:0;text-transform:none;color:var(--ink-soft);margin-left:6px}
.catline{display:flex;flex-direction:column;gap:4px;margin:4px 0 10px}.catline .catbar{display:grid;grid-template-columns:150px 1fr 54px 110px;gap:10px;align-items:center;font-size:var(--t-s)}.catline .catbar small{color:var(--ink-soft)}
.catline .bar,.iu .bar{height:10px;border-radius:var(--r-pill);background:var(--grid);overflow:hidden}.catline .bar i,.iu .bar i{display:block;height:100%;background:var(--teal);border-radius:var(--r-pill);box-shadow:inset 0 0 0 1px rgba(22,33,58,.2)}
.sasg tr.miss td{background:#fdeeea}.nhi{color:var(--bad)}.qold td{color:var(--ink-soft)}
details.qbook>summary{cursor:pointer;list-style:none;display:flex;flex-wrap:wrap;gap:4px 12px;align-items:baseline}details.qbook>summary::-webkit-details-marker{display:none}details.qbook>summary h3{margin:0}details.qbook>summary h3::before{content:"";display:inline-block;width:7px;height:7px;border:solid var(--teal);border-width:0 2px 2px 0;transform:rotate(-45deg);margin:0 10px 2px 2px}details.qbook[open]>summary h3::before{transform:rotate(45deg);margin-bottom:4px}details.qbook>summary small{color:var(--ink-soft)}
.iu{padding:8px 0;border-bottom:1px solid var(--grid)}.iu:last-child{border-bottom:none}.iuh{display:flex;gap:6px;align-items:baseline;flex-wrap:wrap;margin-bottom:4px}.iuh span{color:var(--ink-soft);font-size:var(--t-s)}.iup{margin-left:auto;font-weight:var(--w-black);color:var(--navy)!important;font-size:var(--t-l)!important}
.iul{font-size:var(--t-s);margin-top:3px}.iul span{font-weight:var(--w-bold)}.iul small{color:var(--bad);font-weight:var(--w-bold)}.iul.done{font-style:italic;color:var(--teal)}.iu.closed{opacity:.75}
.gtag.muted{background:var(--grid);color:var(--ink-soft)}.qunitsold summary{cursor:pointer;font-size:var(--t-s);color:var(--ink-soft);padding:8px 0}
.wnow{font-size:var(--t-s);display:flex;gap:8px;align-items:center;color:var(--ink-soft)}
.gempty{max-width:620px;margin:40px auto;background:var(--white);border:1px solid var(--grid);border-radius:var(--r);box-shadow:var(--shadow-1);padding:24px}.gempty h3{margin:0 0 8px}
.qseg{margin:0 6px}.quarters .qdates{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:4px}.quarters .qdates label{display:flex;flex-direction:column;gap:3px;padding:8px;border:2px solid var(--grid);border-radius:var(--r-m);font-size:var(--t-s)}
.quarters .qdates label.now{border-color:var(--teal)}.quarters .qdates label.closed{background:var(--grid)}.quarters .qdates small{color:var(--ink-soft)}.quarters h3{margin:14px 0 6px}
.quarters .qlead{font-size:var(--t-l);margin:0 0 10px}.quarters .qkeep{margin:10px 0 4px}.quarters .qkeep td{padding:8px 10px}.quarters .qkeep td:last-child{color:var(--ink-soft);text-align:right;white-space:nowrap}
.qmore{border-top:1px solid var(--grid);margin-top:10px}.qmore summary{cursor:pointer;padding:12px 0;min-height:var(--h-touch);box-sizing:border-box;display:flex;gap:10px;align-items:center;justify-content:space-between;list-style:none;font-weight:var(--w-bold)}.qmore summary::-webkit-details-marker{display:none}.qmore summary u{color:var(--teal);font-weight:var(--w-heavy);white-space:nowrap}.qmore summary b{font-weight:var(--w-black)}.qmore[open]>summary u{visibility:hidden}.qmore#qDates summary,.qmore#qEarly>summary{color:var(--teal);justify-content:flex-start}.qmore#qEarly>summary small{color:var(--ink-soft);font-weight:var(--w-reg);margin-left:6px}.qmore#qEarly[open]>summary{margin-bottom:4px}.quarters>.qdates{margin-bottom:2px}.qmore .field>label{color:var(--ink-soft)}.qmore+.rp-actions{margin-top:14px}
#modal .tdates .tdnext{margin:12px 0 10px}.tdates .tdhead,.tdates .tdrow{display:grid;grid-template-columns:96px minmax(0,1fr) 150px 150px var(--h-touch);gap:6px;align-items:center}
.tdates .tdhead{font-size:var(--t-xs);font-weight:var(--w-black);letter-spacing:.08em;text-transform:uppercase;color:var(--ink-soft);padding:0 0 4px 12px}.tdates .tdrow{padding:3px 0 3px 8px;border-left:4px solid transparent}
.tdates .tdrow.next{border-left-color:var(--teal)}.tdates .tdrow.past input{color:var(--ink-soft)}.tdates .tdrow.bad [data-f=from]{border-color:var(--bad)}
.tdates .tdrow input{font:inherit;font-size:var(--t-s);color:var(--navy);border:2px solid var(--grid);border-radius:var(--r-m);padding:6px 8px;background:var(--white);min-width:0;width:100%;box-sizing:border-box;min-height:var(--h-m)}
.tdates .tdrow input:focus-visible{outline:3px solid var(--turq);outline-offset:1px}.tdates .tdd{display:block;min-width:0}.tdates .tdd small{display:none}
.tdates .tdx{background:none;border:none;font-size:22px;line-height:1;color:var(--ink-soft);width:var(--h-touch);height:var(--h-touch);border-radius:var(--r-pill);cursor:pointer}.tdates .tdx:hover{background:var(--sand);color:var(--bad)}
@media (max-width:640px){.tdates .tdhead{display:none}.tdates .tdrow{grid-template-columns:repeat(6,minmax(0,1fr));grid-template-areas:"u u t t t x" "f f f l l l";padding:8px 0 10px 8px;border-bottom:1px solid var(--grid)}
  .tdates .tdrow [data-f=unit]{grid-area:u}.tdates .tdrow [data-f=title]{grid-area:t}.tdates .tdrow .tdd:nth-of-type(1){grid-area:f}.tdates .tdrow .tdd:nth-of-type(2){grid-area:l}.tdates .tdrow .tdx{grid-area:x;justify-self:end}.tdates .tdd small{display:block;font-size:var(--t-xs);color:var(--ink-soft);margin:0 0 2px}}
.qunits{display:flex;flex-wrap:wrap;gap:6px 14px;padding:6px 0}.qunits label{display:flex;gap:6px;align-items:center;font-size:var(--t-s)}.qunits label.dim{color:var(--ink-soft)}.qunits small{color:var(--teal)}
.linkbtn{background:none;border:none;padding:0;color:var(--teal);font:inherit;font-weight:var(--w-bold);text-decoration:underline;cursor:pointer}
.qtag{display:inline-block;font-size:var(--t-xs);padding:0 6px;border-radius:var(--r-pill);background:var(--grid);color:var(--ink-soft);font-weight:var(--w-black)}
th.unit.qclosed .uh{opacity:.7}
body.showMode #top,body.showMode #app,body.showMode #empty,body.showMode #toast{display:none!important}
#show{position:fixed;inset:0;z-index:60;background:var(--cream,#F6F5F0);overflow:auto;padding:24px clamp(16px,4vw,56px) 60px;color:var(--navy)}
#show .shTop{display:grid;grid-template-columns:1fr auto;align-items:start;gap:8px 16px;position:sticky;top:-24px;z-index:3;background:var(--cream,#F6F5F0);padding:12px 0 10px;max-width:1100px;margin:0 auto;box-shadow:0 12px 12px -12px rgba(22,33,58,.18)}#show .shTop .shGrade{grid-column:1 / -1}.shWho{font-size:clamp(30px,4vw,46px);font-weight:var(--w-black);line-height:1.05}.shSub{color:var(--ink-soft);font-size:var(--t-s);margin-top:4px}
.shTools{display:flex;gap:8px;align-items:center}#shExit{position:relative;overflow:hidden;touch-action:none;-webkit-user-select:none;user-select:none}#shExit .ring{position:absolute;left:0;top:0;bottom:0;width:0;background:var(--sand);opacity:.6}#shExit.holding .ring{width:100%;transition:width 1.5s linear}
.shBody{max-width:1100px;margin:18px auto 0;display:flex;flex-direction:column;gap:18px}
.shGrade{display:flex;align-items:center;gap:clamp(12px,3vw,36px);flex-wrap:wrap;background:var(--white);border-radius:var(--r);box-shadow:var(--shadow-1);padding:10px 22px}.shNow,.shIf{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.shNow small,.shIf small{flex-basis:100%}
.shGrade small{display:block;font-size:var(--t-xs);letter-spacing:.1em;text-transform:uppercase;color:var(--teal);font-weight:var(--w-black)}.shGrade b{font-size:clamp(36px,5vw,52px);font-weight:var(--w-black);line-height:1;min-width:2.2ch;text-align:right}.shGrade b span{font-size:.45em}.shGrade em.lt{font-size:clamp(18px,2.2vw,24px);font-weight:var(--w-black);margin-left:0}
.shArrow{font-size:clamp(28px,3.6vw,40px);color:var(--teal);font-weight:var(--w-black)}.shIf>b{color:var(--teal)}.shDelta{font-size:var(--t-l);color:var(--ink-soft);white-space:nowrap}.shGrade .shDelta b{font-size:inherit;line-height:inherit}.shDelta.up{color:var(--teal)}.shDelta.down{color:var(--bad)}
.shCats{display:flex;flex-direction:column;gap:8px;background:var(--white);border-radius:var(--r);box-shadow:var(--shadow-1);padding:14px 22px}.shCat{display:grid;grid-template-columns:200px 1fr 60px;gap:12px;align-items:center;font-size:16px}.shCat small{color:var(--ink-soft)}
.shBar{position:relative;height:16px;border-radius:var(--r-pill);background:var(--grid);overflow:hidden}.shBar i{position:absolute;top:0;bottom:0}.shBar i.if{left:0;background:var(--teal);border-radius:var(--r-pill);box-shadow:inset 0 0 0 1px rgba(22,33,58,.2)}.shBar i.now{width:4px;background:var(--navy);border-radius:var(--r-xs);z-index:1}
.shTry{display:grid;grid-template-columns:repeat(auto-fit,minmax(420px,1fr));gap:16px}.shTry section{background:var(--white);border-radius:var(--r);box-shadow:var(--shadow-1);padding:14px 20px}.shTry h3{margin:0 0 8px;font-size:var(--t-xs);letter-spacing:.1em;text-transform:uppercase;color:var(--teal)}
.shRow{display:grid;grid-template-columns:1fr auto;gap:6px 14px;align-items:center;padding:10px 0;border-bottom:1px solid var(--grid)}.shRow:last-child{border-bottom:none}.shL b{display:block;font-size:16px}.shL small{color:var(--ink-soft)}.shL input{width:64px;font:inherit}
.shS{grid-column:1/-1;display:flex;gap:12px;align-items:center}.shS.off{display:none}.shS input{flex:1;min-height:var(--h-m);accent-color:var(--teal)}.shS output{font-weight:var(--w-black);min-width:78px;text-align:right}
.shSw{display:flex;gap:8px;align-items:center;font-weight:var(--w-bold);cursor:pointer;min-height:var(--h-touch)}.shSw input{width:24px;height:24px;accent-color:var(--teal)}.shHint{color:var(--ink-soft);font-size:var(--t-s);margin:4px 0}.shHint.rtLine{font-weight:var(--w-bold);color:var(--navy)}.shHint.rtLine.ok{color:var(--teal)}.shKey{text-align:right}.shKey i{display:inline-block;width:4px;height:14px;background:var(--navy);border-radius:var(--r-xs);vertical-align:-2px;margin-right:6px}
@media (max-width:700px){.shTry{grid-template-columns:1fr}.shCat{grid-template-columns:120px 1fr 50px}.catline .catbar{grid-template-columns:110px 1fr 48px}.catline .catbar small:last-child{display:none}}
@media print{#show{display:none}}
`;
document.head.appendChild(Object.assign(document.createElement('style'), { textContent: STU_CSS }));
