/* ---------- Grades: the Focus course grade, category fitting, what-ifs, history, and the Grades screens ----------
   See GRADES_SPEC.md. Everything here reads sec.grades (the current Focus gradebook) and state.grading[prep]
   (category weights + assignment→category map). Pure functions first, screens after. */

const DEFAULT_CATS = [{ name: 'Assessments', w: 70 }, { name: 'Classwork', w: 25 }, { name: 'Participation', w: 5 }];
const LETTERS = [[90, 'A'], [80, 'B'], [70, 'C'], [60, 'D'], [0, 'F']];
const letterOf = pct => pct == null ? '' : (LETTERS.find(([lo]) => pct >= lo) || LETTERS[LETTERS.length - 1])[1];

function gradingFor(prep) {
  state.grading = state.grading || {};
  let g = state.grading[prep];
  if (!g || !Array.isArray(g.cats) || !g.cats.length) g = state.grading[prep] = { cats: DEFAULT_CATS.map(c => ({ ...c })), map: {}, how: {} };
  g.map = g.map && typeof g.map === 'object' && !Array.isArray(g.map) ? g.map : {}; g.how = g.how && typeof g.how === 'object' && !Array.isArray(g.how) ? g.how : {};
  g.cats = g.cats.filter(c => c && typeof c.name === 'string' && Number.isFinite(+c.w)).map(c => ({ name: c.name, w: +c.w })); if (!g.cats.length) g.cats = DEFAULT_CATS.map(c => ({ ...c }));
  const plain = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {}; g.codes = plain(g.codes); g.ec = plain(g.ec);   // how Focus counts a text grade ("LATE": 'zero' | 'out'); whether a column with no points is extra credit
  return g;
}
// Name-based guess. Croix's categories: whiteboard/participation → Participation; tests, quizzes, IXL, notebook checks,
// vocabulary → Assessments (the Focus fit proved IXL and notebook checks sit there); everything else → Classwork.
function catGuess(name, cats) {
  const has = n => cats.find(c => c.name.toLowerCase() === n.toLowerCase());
  const n = String(name || '');
  if (/\b(whiteboard|participation|bell ?work|bellringer|warm[- ]?up|exit ticket)\b/i.test(n) && has('Participation')) return 'Participation';
  if (/\b(test|exam|assessment|benchmark|quiz|ixl|notebook|vocab(ulary)?|project|fsa|fast)\b/i.test(n) && has('Assessments')) return 'Assessments';
  return (has('Classwork') || cats[0]).name;
}
// A category the export itself states (a category row above the header) is taken as given when it names one of ours.
function catFromFile(a, cats) { const c = a && a.categoryFromFile && a.category ? cats.find(x => x.name.toLowerCase() === String(a.category).trim().toLowerCase()) : null; return c ? c.name : null; }
function catOf(prep, name, a) { const g = gradingFor(prep); return g.map[name] || catFromFile(a, g.cats) || catGuess(name, g.cats); }
// The category an assignment had in the class as seen: a closed quarter keeps the map it was closed with.
const catIn = (s, a) => (s._map && s._map[a.name]) || catOf(s.prep, a.name, a);
// Where an assignment's category stands: 'fit' (proved by Focus's Grade column), 'user' (set by hand), 'ok' (Tally's
// guess, checked by the teacher: unlike 'user' it stays free, so a later export with a Grade column can still prove or
// move it), 'file' (the export's own category row) or 'guess' (from the name, not looked at yet).
const catHow = (g, a) => g.how[a.name] || (g.map[a.name] ? 'user' : catFromFile(a, g.cats) ? 'file' : 'guess');
// The open quarter's assignments whose category is still an unchecked guess: the only ones that need the teacher's eye
// when the export has no Grade column (Croix, 25 Oct 2026: the reminder stayed after he had set them).
function catGuesses(sec) { const og = openSec(sec); if (!og || !og.grades) return []; const g = gradingFor(sec.prep); return og.grades.assignments.filter(a => catHow(g, a) === 'guess'); }
// "These are right": each unchecked guess is kept at the category it has now, as checked.
function catCheck(prep, list) { const g = gradingFor(prep); list.forEach(a => { if (catHow(g, a) !== 'guess') return; g.map[a.name] = catOf(prep, a.name, a); g.how[a.name] = 'ok'; }); }

const isExtraCredit = (sec, g, a) => a.max === 0 || (a.max == null && !!(sec._ec && Object.prototype.hasOwnProperty.call(sec._ec, a.name) ? sec._ec[a.name] : g.ec && g.ec[a.name]));
// The course grade for student i. `over` optionally replaces cells: { [assignmentName]: points } (null = leave out).
// NHI counts as 0 over the full possible; excused/blank cells are left out; empty categories re-weight the rest.
function computeGrade(sec, i, over, mapOverride) {
  const gb = sec.grades; if (!gb) return null;
  const g = gradingFor(sec.prep); const cats = Object.create(null); (sec._cats || g.cats).forEach(c => cats[c.name] = { earned: 0, possible: 0, w: c.w, n: 0 });   // a kept quarter keeps its own weights; no prototype: a category named "constructor" or "toString" must not find Object.prototype's (outside review, 29 Nov 2026)
  gb.assignments.forEach(a => {
    // Focus: an assignment worth 0 points is extra credit: its points add to the category and nothing is added to the
    // possible (Focus's own help page for teachers; until 14 Nov 2026 Tally dropped these columns). A column whose
    // export shows no points at all is only counted that way once the teacher says so (g.ec), never by guessing.
    const ec = isExtraCredit(sec, g, a);
    if (!ec && !(a.max > 0)) return;
    const cat = (mapOverride && mapOverride[a.name]) || (sec._map && sec._map[a.name]) || catOf(sec.prep, a.name, a); const c = cats[cat] || (cats[cat] = { earned: 0, possible: 0, w: 0, n: 0 });
    let v = a.values[i], stt = a.status ? a.status[i] : (v == null ? 'blank' : 'score');
    if (over && Object.prototype.hasOwnProperty.call(over, a.name)) { v = over[a.name]; stt = v == null ? 'excused' : 'score'; }
    if (ec) { if (stt === 'score' && Number(v) > 0) c.earned += Number(v); return; }
    if (stt === 'excused' || stt === 'blank' || stt === 'unread') return;
    c.earned += stt === 'missing' ? 0 : Number(v) || 0; c.possible += a.max; c.n++;
  });
  let tw = 0, tot = 0; for (const k in cats) { const c = cats[k]; if (c.possible > 0) { c.pct = c.earned / c.possible * 100; tw += c.w; tot += c.w * c.pct; } else c.pct = null; }
  const pct = tw ? tot / tw : null;
  return { pct, rounded: roundPct(pct), letter: letterOf(roundPct(pct)), cats };
}
// Focus rounds the grade half up (a 37.5 shows as 38 — seen in a real export). So does Tally, with a hair of slack so a
// grade that is 59.5 in decimal arithmetic but 59.49999… in floating point still rounds the way Focus shows it.
const roundPct = p => p == null ? null : Math.round(p + 1e-9);
const gradeAll = (sec, mapOverride) => sec.grades ? sec.grades.students.map((_, i) => computeGrade(sec, i, null, mapOverride)) : [];

const fitCache = new Map();
// Fit assignment categories to the Focus "Grade" column. Coordinate descent from the current map/guesses; then, at
// zero error, each assignment is "determined" only if every alternative category breaks the fit.
function fitCategories(sec, opts) {
  const lock = !(opts && opts.ignoreUser);
  const gb = sec.grades; const g = gradingFor(sec.prep); const names = g.cats.map(c => c.name);
  if (!gb || !gb.overall || names.length < 2) return null;
  const idx = gb.students.map((_, i) => i).filter(i => gb.overall[i] != null);
  if (idx.length < 3) return null;
  // The fit ran on every render, once per class on the Overview (review, 14 Nov 2026: half a second a screen with six
  // full classes). Its answer depends only on what is in this key, so it is kept until any of that changes.
  const ck = JSON.stringify([lock, sec.prep, gb.overall, gb.assignments.map(a => [a.name, a.max, a.values, a.status || 0, a.category || '', a.categoryFromFile ? 1 : 0]), g.cats, g.map, g.how, g.ec, sec._cats || 0, sec._map || 0]);
  const kept = fitCache.get(ck); if (kept) return kept;
  const err = map => idx.reduce((e, i) => { const r = computeGrade(sec, i, null, map); return e + (r && r.rounded != null ? Math.abs(r.rounded - gb.overall[i]) : 1); }, 0);   // no grade where Focus has one is an error, as in gradeDiff (15 Nov 2026 audit)
  // Coordinate descent can stall in a local minimum (two categories wrong at once), so it runs from two starting
  // points — the stored map and pure name guesses — and keeps the better result. User-set assignments stay put when locked.
  const descend = start => {
    const map = { ...start }; let best = err(map), changed = true, rounds = 0;
    while (changed && rounds++ < 12) {
      changed = false;
      for (const a of gb.assignments) {
        if (lock && g.how[a.name] === 'user') continue;
        const cur = map[a.name]; let bestC = cur, bestE = best;
        for (const c of names) { if (c === cur) continue; map[a.name] = c; const e = err(map); if (e < bestE) { bestE = e; bestC = c; } }
        map[a.name] = bestC; if (bestC !== cur) { best = bestE; changed = true; }
      }
    }
    return { map, best };
  };
  const stored = {}, guessed = {};
  gb.assignments.forEach(a => { stored[a.name] = catOf(sec.prep, a.name, a); guessed[a.name] = lock && g.how[a.name] === 'user' && g.map[a.name] ? g.map[a.name] : (catFromFile(a, g.cats) || catGuess(a.name, g.cats)); });
  const r1 = descend(stored), r2 = descend(guessed); let { map, best } = r2.best < r1.best ? r2 : r1;
  // 15 Nov 2026 audit (GRD-01): coordinate descent takes the first move that helps and can step past the one that fixes
  // everything; a week of several wrong guesses needs two moves at once. So, when the error is still above 0, a steepest
  // descent (each round the single best move over every assignment and category, or the best PAIR of moves when that does better: a pair is tried in the first three rounds that a single move doesn't finish)
  // runs from the stored map, the result and the guesses. It works on plain arrays (a trial touches only the students
  // with a cell in the moved columns), only when the arrays reproduce the error first, and its answer is checked with the
  // real error before it is kept.
  const steep = start => {
    const W = sec._cats || g.cats, K = names.length, wt = names.map(n => { const c = W.find(x => x.name === n); return c ? c.w : 0; }); const A = gb.assignments, S = idx.length;
    const m = A.map(a => names.indexOf(start[a.name])); if (m.some(c => c < 0)) return null;
    const cell = A.map(a => { const ec = isExtraCredit(sec, g, a); if (!ec && !(a.max > 0)) return null; return idx.map(i => { const v = a.values[i], st = a.status ? a.status[i] : (v == null ? 'blank' : 'score');
      if (ec) return st === 'score' && Number(v) > 0 ? [Number(v), 0] : null; if (st === 'excused' || st === 'blank' || st === 'unread') return null; return [st === 'missing' ? 0 : Number(v) || 0, a.max]; }); });
    const E = new Float64Array(S * K), P = new Float64Array(S * K), e = new Float64Array(K), p = new Float64Array(K), eb = new Float64Array(S);
    const one = s => { let tw = 0, t = 0; for (let c = 0; c < K; c++) if (p[c] > 0) { tw += wt[c]; t += wt[c] * (e[c] / p[c] * 100); } const r = tw ? roundPct(t / tw) : null; return r == null ? 1 : Math.abs(r - gb.overall[idx[s]]); };
    const row = s => { for (let c = 0; c < K; c++) { e[c] = E[s * K + c]; p[c] = P[s * K + c]; } };
    const total = () => { E.fill(0); P.fill(0); A.forEach((a, j) => { const cl = cell[j]; if (cl) for (let s = 0; s < S; s++) if (cl[s]) { E[s * K + m[j]] += cl[s][0]; P[s * K + m[j]] += cl[s][1]; } }); let t = 0; for (let s = 0; s < S; s++) { row(s); eb[s] = one(s); t += eb[s]; } return t; };
    const mv = A.map((a, j) => j).filter(j => cell[j] && cell[j].some(Boolean) && !(lock && g.how[A[j].name] === 'user'));
    const put = (x, from, to) => { e[from] -= x[0]; p[from] -= x[1]; e[to] += x[0]; p[to] += x[1]; };
    const toMap = () => { const out = {}; A.forEach((a, j) => out[a.name] = names[m[j]]); return out; };
    let cur = total(); if (cur !== err(start)) return null;   // the arrays don't reproduce computeGrade here: leave it to the descents
    // up to seven columns that are still unchecked guesses (a week of new work): every combination of their categories
    const gs = mv.filter(j => { const h = g.how[A[j].name]; return !h || h === 'guess'; });
    // Done incrementally (review, round 2: rebuilding every sum for each of K^7 combinations took 15 s at six categories):
    // the guessed columns are taken out of the sums once, each is added to a category on the way down and taken out on the
    // way back, and a combination that looks better is confirmed with a full recount before it is kept.
    if (cur > 0 && gs.length && gs.length <= 7) { let bestM = m.slice(), bestE = cur;
      const mov = (j, c, sg) => { const cl = cell[j]; for (let s = 0; s < S; s++) if (cl[s]) { E[s * K + c] += sg * cl[s][0]; P[s * K + c] += sg * cl[s][1]; } };
      const keepM = gs.map(j => m[j]); gs.forEach(j => mov(j, m[j], -1));
      const rec = k => { if (bestE === 0) return; if (k === gs.length) { let t = 0; for (let s = 0; s < S && t < bestE; s++) { row(s); t += one(s); }
          if (t < bestE) { const sE = E.slice(), sP = P.slice(); const tt = total(); E.set(sE); P.set(sP); if (tt < bestE) { bestE = tt; bestM = m.slice(); } } return; }
        const j = gs[k]; for (let c = 0; c < K; c++) { m[j] = c; mov(j, c, 1); rec(k + 1); mov(j, c, -1); } };
      rec(0); gs.forEach((j, x) => m[j] = keepM[x]); bestM.forEach((c, j) => m[j] = c); cur = total(); }
    for (let round = 0, pairRounds = 0; cur > 0 && round < A.length + 12; round++) { let bd = 0, bm = null;
      for (const ja of mv) { const la = cell[ja]; for (let ca = 0; ca < K; ca++) { if (ca === m[ja]) continue; let d = 0; for (let s = 0; s < S; s++) { if (!la[s]) continue; row(s); put(la[s], m[ja], ca); d += one(s) - eb[s]; } if (d < bd) { bd = d; bm = [ja, ca]; } } }
      if (cur + bd > 0 && pairRounds++ < 3) for (let x = 0; x < mv.length; x++) for (let y = x + 1; y < mv.length; y++) { const ja = mv[x], jb = mv[y], la = cell[ja], lb = cell[jb];
        for (let ca = 0; ca < K; ca++) { if (ca === m[ja]) continue; for (let cb = 0; cb < K; cb++) { if (cb === m[jb]) continue;
          let d = 0; for (let s = 0; s < S; s++) { if (!la[s] && !lb[s]) continue; row(s); if (la[s]) put(la[s], m[ja], ca); if (lb[s]) put(lb[s], m[jb], cb); d += one(s) - eb[s]; }
          if (d < bd) { bd = d; bm = [ja, ca, jb, cb]; } } } }
      if (!bm) break; m[bm[0]] = bm[1]; if (bm.length > 2) m[bm[2]] = bm[3]; cur = total(); }
    const out = toMap(); return { map: out, best: err(out) };
  };
  if (best > 0) for (const st of [stored, map, guessed]) { if (best === 0) break; const r = steep(st); if (r && r.best < best) ({ map, best } = r); }
  const determined = {};
  if (best === 0) gb.assignments.forEach(a => { const cur = map[a.name]; determined[a.name] = names.every(c => { if (c === cur) return true; map[a.name] = c; const bad = err(map) > 0; map[a.name] = cur; return bad; }); });
  // a category you set by hand "disagrees" with Focus when letting everything float reproduces the Grade column better and lands it elsewhere
  const disagree = {}; let focusMap = null;
  if (lock && gb.assignments.some(a => g.how[a.name] === 'user')) { const free = fitCategories(sec, { ignoreUser: true }); focusMap = free && free.err < best ? free.map : null; gb.assignments.forEach(a => { if (g.how[a.name] === 'user') disagree[a.name] = !!free && free.err < best && free.map[a.name] !== map[a.name]; }); }
  const out = { map, err: best, exact: best === 0, determined, disagree, focusMap, n: idx.length };
  if (fitCache.size >= 24) fitCache.delete(fitCache.keys().next().value); fitCache.set(ck, out); return out;
}
// Apply a fit after import: proved assignments are stored as `fit`; new ones the fit can't prove are returned so the
// import can ask. Returns { ask: [names], proved: n, guessed: n }.
function applyCategories(sec) {
  const gb = sec.grades; if (!gb) return { ask: [], proved: 0, guessed: 0 };
  const g = gradingFor(sec.prep); const fit = fitCategories(sec); const ask = []; let proved = 0, guessed = 0;
  gb.assignments.forEach(a => {
    if (g.how[a.name] === 'user') return;
    if (fit && fit.exact && fit.determined[a.name]) { g.map[a.name] = fit.map[a.name]; g.how[a.name] = 'fit'; proved++; return; }
    const fromFile = catFromFile(a, g.cats);
    if (fromFile && g.how[a.name] !== 'fit') { g.map[a.name] = fromFile; g.how[a.name] = 'file'; return; }
    if (!g.map[a.name]) { g.map[a.name] = fit && fit.exact && fit.map[a.name] ? fit.map[a.name] : catGuess(a.name, g.cats); g.how[a.name] = 'guess'; guessed++; ask.push(a.name); }   /* 15 Nov 2026 audit (GRD-06): where more than one category fits, one that fits, not the name guess */
    else if (g.how[a.name] === 'guess') guessed++;
  });
  return { ask, proved, guessed, fit };
}

// Categories are course-wide. Every change keeps one step of undo and re-grades every class of the course.
const catSnap = prep => { const g = gradingFor(prep); return JSON.stringify({ map: g.map, how: g.how }); };
function catRefresh(prep) { state.order.map(k => state.sections[k]).filter(s => s.prep === prep && s.grades).forEach(s => gradeSnapshot(s)); }
function catRestore(prep, snap) { const g = gradingFor(prep); const b = JSON.parse(snap); g.map = b.map; g.how = b.how; catRefresh(prep); }
// "Let Tally decide": forget a hand-set category and fit it again from the Focus Grade column (the name decides where
// Focus can't tell). Croix, 23 Oct: a few stray taps had locked IXL and tests into the wrong categories.
function catLetTally(prep, names) { const g = gradingFor(prep); names.forEach(n => { delete g.map[n]; delete g.how[n]; }); state.order.map(k => state.sections[k]).filter(s => s.prep === prep && s.grades).forEach(s => applyCategories(s)); catRefresh(prep); }
const looksLikeTest = n => /\b(test|exam|assessment|quiz|benchmark)\b/i.test(String(n || ''));
function catUndoToast(prep, snap, html) { toast(`${html} <button class="tundo" id="catUndo">Undo</button>`, false, 6000); const u = $('#catUndo'); if (u) u.onclick = () => { catRestore(prep, snap); save(); render(); toast('Undone', false, 1500); }; }
const courseWord = prep => prep === 'acc' ? 'accelerated' : 'on-level';

/* ---------- Focus's Grade column behind its own scores (10 Dec 2026) ----------
   Croix: "when I update the focus grades, upload a new copy of the gradebook, and it says those that I updated are
   off. But they are never off. It fixes itself eventually but it almost always does that." The message was "Tally's
   grade differs from Focus's", "but the grades are not different." Focus can write an export in which a student's new
   scores sit beside the Grade from before they were entered: Tally worked the grade out from the scores, compared it
   with that older Grade and raised an alert about exactly the students he had just updated. A later export, with the
   column caught up, cleared it.
   Proved, never guessed. The column is behind for a student when all of this holds:
   - the gradebook this file replaces (same class, same quarter) has the student, and a counted cell changed since;
   - the Grade in this file is exactly the grade Tally works out from the student's scores in that earlier gradebook;
   - the scores in this file make another grade.
   Such a Grade leaves the column (gb.overall[i] = null), so the fit, the alert, "See why" and a kept quarter's final
   all go by the scores; what the column showed is kept in gb.behind = { row: { focus, since } } and said, quietly, in
   the import line and under Categories. It lasts one export: the next file is judged against this one's scores, so a
   Grade that still doesn't follow them is a difference like any other. The one exception is a file with nothing new
   for Focus's column (the same export dropped twice, or exported again before Focus caught up): the column stays behind
   while it shows the very number already proved old, for a day (BEHIND_MS) from the first proof. */
const BEHIND_MS = 24 * 3600000;
const gbCellOf = (a, i) => a ? (a.status ? a.status[i] : (a.values[i] == null ? 'blank' : 'score')) + '|' + (a.values[i] == null ? '' : Number(a.values[i])) + '|' + (a.max == null ? '' : a.max) : 'blank||';
// Did anything about this student's row change between two gradebooks (a cell's score or status, a column's points, a column added or gone)?
function gbRowChanged(prev, j, gb, i) {
  const pa = new Map(prev.assignments.map(a => [a.name, a])), na = new Map(gb.assignments.map(a => [a.name, a]));
  for (const [n, a] of na) { const b = pa.get(n); if (b ? gbCellOf(a, i) !== gbCellOf(b, j) : !/^blank\|/.test(gbCellOf(a, i))) return true; }
  for (const [n, b] of pa) if (!na.has(n) && !/^blank\|/.test(gbCellOf(b, j))) return true;
  return false;
}
// Step 1, before the categories are fitted: every Grade that may be behind leaves the column, so the fit reads only Grades that follow their scores.
function behindCandidates(sec, prev, at) {
  const gb = sec.grades; if (!prev || !gb || !Array.isArray(gb.overall) || !Array.isArray(prev.assignments) || !prev.assignments.length || !Array.isArray(prev.students)) return null;
  const rowOf = gbRowMatcher(prev); const was = { ...sec, grades: { ...prev, overall: null }, _map: null, _cats: null }; const cand = {}; const kept = prev.behind && typeof prev.behind === 'object' ? prev.behind : {};
  gb.students.forEach((n, i) => { const f = gb.overall[i]; if (f == null) return; const j = rowOf(n, (gb.ids || [])[i]); if (j == null) return;
    const k = kept[j]; if (k && k.focus === f && new Date(at) - new Date(k.since) <= BEHIND_MS) { cand[i] = { focus: f, since: k.since }; return; }   // the column still shows the very number already proved old (the same export again, or another one before Focus caught up)
    if (!gbRowChanged(prev, j, gb, i)) return; const r = computeGrade(was, j); if (r && r.rounded === f) cand[i] = { focus: f, since: at }; });
  if (!Object.keys(cand).length) return null;
  gb.overall = gb.overall.slice(); Object.keys(cand).forEach(i => { gb.overall[i] = null; }); return cand;
}
// Step 2, with the categories fitted on everyone else: a student whose scores in this file make the very grade the column shows was not behind
// (the change didn't move the grade) and goes back into the column. Returns how many stay behind and whether anyone went back.
function settleBehind(sec, cand) {
  const gb = sec.grades; const behind = {}; let back = 0;
  Object.keys(cand).forEach(i => { const r = computeGrade(sec, +i); if (r && r.rounded === cand[i].focus) { gb.overall[i] = cand[i].focus; back++; } else behind[i] = cand[i]; });
  if (Object.keys(behind).length) gb.behind = behind; else delete gb.behind;
  return { n: Object.keys(behind).length, back };
}
// The students whose Grade is behind in the gradebook a class is showing: [{ i, name, focus, tally }], in Focus order.
function gradeBehind(sec) { const gb = sec && sec.grades; if (!gb || !gb.behind) return []; return Object.keys(gb.behind).map(Number).filter(i => i >= 0 && i < gb.students.length && (!gb.overall || gb.overall[i] == null)).sort((a, b) => a - b).map(i => { const r = computeGrade(sec, i); return { i, name: gb.students[i], focus: gb.behind[i].focus, tally: r ? r.rounded : null }; }); }
// A stored gradebook's record of it, read back (migrate): rows that exist, a number and a time each.
function cleanBehind(gb) { const b = gb && gb.behind; if (!b || typeof b !== 'object' || Array.isArray(b)) { if (gb) delete gb.behind; return; } const out = {}; const n = Array.isArray(gb.students) ? gb.students.length : 0;
  Object.keys(b).forEach(k => { const v = b[k]; if (/^\d+$/.test(k) && +k < n && v && typeof v.focus === 'number' && isFinite(v.focus) && typeof v.since === 'string' && !isNaN(new Date(v.since))) out[+k] = { focus: v.focus, since: v.since.slice(0, 30) }; });
  if (Object.keys(out).length) gb.behind = out; else delete gb.behind; }

/* ---------- what-ifs ---------- */
// Minimum points out of `max` on a NEW assignment in `cat` to reach `target` percent (rounded), or null if impossible.
// `over` (optional) replaces cells first, as in computeGrade: the report starts from the grade with the IXL points in.
function neededOn(sec, i, cat, max, target, over) {
  const g = gradingFor(sec.prep); const base = computeGrade(sec, i, over); if (!base) return null;
  const c = base.cats[cat] || { earned: 0, possible: 0, w: (g.cats.find(x => x.name === cat) || {}).w || 0 };
  const grade = pts => { let tw = 0, tot = 0; for (const k in base.cats) { const x = base.cats[k]; const e = k === cat ? x.earned + pts : x.earned, p = k === cat ? x.possible + max : x.possible; if (p > 0) { tw += x.w; tot += x.w * e / p * 100; } } if (!(cat in base.cats) && c.w) { tw += c.w; tot += c.w * pts / max * 100; } return tw ? tot / tw : null; };
  if (roundPct(grade(max)) < target) return null;
  // Scores are entered in half points, so walk the half-point grid (0 first — a student already above the line needs nothing).
  for (let pts = 0; pts <= max; pts += 0.5) if (roundPct(grade(pts)) >= target) return pts;
  return max;
}
// Grade after a new assignment in `cat` worth `max` scored `pts`.
function withNext(sec, i, cat, max, pts) {
  const base = computeGrade(sec, i); if (!base) return null; const g = gradingFor(sec.prep);
  let tw = 0, tot = 0, seen = false;
  for (const k in base.cats) { const x = base.cats[k]; const e = k === cat ? x.earned + pts : x.earned, p = k === cat ? x.possible + max : x.possible; if (k === cat) seen = true; if (p > 0) { tw += x.w; tot += x.w * e / p * 100; } }
  if (!seen) { const w = (g.cats.find(x => x.name === cat) || {}).w || 0; tw += w; tot += w * pts / max * 100; }
  const pct = tw ? tot / tw : null; return { pct, rounded: roundPct(pct), letter: letterOf(roundPct(pct)) };
}

/* ---------- history ---------- */
// What a gradebook snapshot measures: with nothing closed, the whole gradebook; otherwise its open part, or — in the gap
// before the next quarter's first export — the latest quarter it holds. Each snapshot records its quarter (q).
function snapBasis(sec) {
  const gb = sec.grades; if (!anyClosed()) return { s: sec, q: gbQuarter(gb) };
  const o = openSec(sec); if (o.grades.assignments.length) return { s: o, q: liveQuarter(sec) };
  const qn = gbQuarter(gb); const sub = gb.assignments.filter(a => aQuarter(a, gb) === qn);
  return { s: sub.length === gb.assignments.length ? sec : { ...sec, grades: { ...gb, assignments: sub, overall: null } }, q: qn };
}
const snapQ = h => h.q || quarterOf(h.date);
// A snapshot's class average, or null when nothing in it was graded yet (15 Nov 2026 audit, HLT-05: an all-empty import read as 0).
const snapAverage = h => { const v = (h && Array.isArray(h.grade) ? h.grade : []).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
// 15 Nov 2026 audit (GRD-04): what a snapshot's grades depend on besides the scores: the weights, the rule for each text
// grade in the gradebook, and each assignment's category (and whether it is extra credit). Two snapshots are compared only
// when these agree for what they share (a new column every week is not a change of rules). A snapshot saved before
// this has no rules: it is taken as comparable.
const snapRules = s => { const g = gradingFor(s.prep), gb = s.grades, codes = {};
  // only a column with a counted cell (a score or an NHI; for extra credit, any points) carries a category into the comparison:
  // a column made ahead in Focus with nothing in it yet changes no grade, whatever Tally later learns its category is (review, round 2)
  const counted = a => isExtraCredit(s, g, a) ? a.values.some((v, i) => (a.status ? a.status[i] === 'score' : v != null) && Number(v) > 0) : a.max > 0 && a.values.some((v, i) => { const t = a.status ? a.status[i] : (v == null ? 'blank' : 'score'); return t === 'score' || t === 'missing'; }); gb.assignments.forEach(a => { if (a.codes) Object.keys(a.codes).forEach(k => { const t = a.codes[k]; if (!isNumText(t)) codes[codeKey(t)] = g.codes[codeKey(t)] || ''; }); });
  return { w: (s._cats || g.cats).map(c => [c.name, c.w]), codes, cat: Object.fromEntries(gb.assignments.filter(a => counted(a)).map(a => [a.name, catIn(s, a) + (isExtraCredit(s, g, a) ? '|ec' : '')])) }; };
const snapsComparable = (a, b) => { const ok = r => r && typeof r === 'object' && Array.isArray(r.w) && r.codes && typeof r.codes === 'object' && r.cat && typeof r.cat === 'object'; const x = a && a.rules, y = b && b.rules; if (!ok(x) || !ok(y)) return true;
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k); if (JSON.stringify(x.w) !== JSON.stringify(y.w)) return false;
  return Object.keys(x.codes).every(k => !has(y.codes, k) || x.codes[k] === y.codes[k]) && Object.keys(x.cat).every(k => !has(y.cat, k) || x.cat[k] === y.cat[k]); };
function gradeSnapshot(sec) {
  if (!sec.grades) return;
  const { s, q } = snapBasis(sec); const gb = s.grades;
  const date = localDayOf(gb.importedAt || new Date().toISOString());
  const grades = gradeAll(s); const cn = gradingFor(sec.prep).cats.map(c => c.name);
  const snap = { date, at: gb.importedAt, file: gb.file, q, rules: snapRules(s), students: gb.students.slice(), grade: grades.map(r => r && r.rounded), missing: gb.students.map((_, i) => gb.assignments.filter(a => (a.status ? a.status[i] : null) === 'missing').length),
    cats: Object.fromEntries(cn.map(c => [c, grades.map(r => r && r.cats[c] && r.cats[c].pct != null ? Math.round(r.cats[c].pct * 10) / 10 : null)])),
    assignments: gb.assignments.map(a => { const v = a.values.filter(x => x != null); return { name: a.name, max: a.max, due: a.due, avg: v.length && a.max ? v.reduce((x, y) => x + y, 0) / v.length / a.max * 100 : null, n: v.length, missing: a.missing }; }) };   // n: how many scores the average is of (the board shows it only for 5 or more)
  // one snapshot per import day AND quarter: the last Q1 export and the first Q2 export can land on the same day
  sec.gradeHistory = (sec.gradeHistory || []).filter(h => !(h.date === date && snapQ(h) === q)); sec.gradeHistory.push(snap); sec.gradeHistory.sort((a, b) => a.date.localeCompare(b.date) || snapQ(a) - snapQ(b));
  if (sec.gradeHistory.length > 60) sec.gradeHistory = sec.gradeHistory.slice(-60);
}
// The previous import of the SAME quarter: a fresh quarter's first gradebook has nothing to slide from.
const prevGradeSnapAny = sec => { if (sec._closed) return null; const h = sec.gradeHistory || []; const cur = sec.grades ? localDayOf(sec.grades.importedAt || '') : null; const q = sec.grades ? snapBasis(sec).q : null; return h.filter(x => x.date < cur && snapQ(x) === q).pop() || null; };
// The one gate for "since the last import": null when the grading settings changed since then (see snapRules).
const prevGradeSnap = sec => { const p = prevGradeSnapAny(sec); return p && sec.grades && snapsComparable(p, { rules: snapRules(snapBasis(sec).s) }) ? p : null; };
const gradeRulesChanged = sec => { const p = prevGradeSnapAny(sec); return p && !prevGradeSnap(sec) ? p : null; };   // the earlier import that can't be compared, or null

/* ---------- analysis ---------- */
function pearson(xs, ys) { const n = xs.length; if (n < 3) return null; const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n; let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; } return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null; }
/* ---------- IXL beside its own unit's assessments (hardened 13 Nov 2026) ----------
   Croix: "harden that engine. Make sure the ixl units match the assessment units." Until now the scatter set ALL the
   assigned IXL beside ALL the assessments, whatever unit each belonged to (on-level's Unit 1 Assessment sat beside
   IXL that starts at Unit 2; a Q2 gradebook's tests sat beside Q1's IXL), and a test not handed in counted as a 0.
   Now a student's dot is built from matched units only: the unit assessment named for a unit and that same unit's
   IXL, each student's own skill list. Only tests
   the student has a score on count, and only the units of those tests count on the IXL side. */
// The unit numbers an assignment's name carries: "Unit 3 Assessment" → [3]; "Units 3-4 Test", "Unit 3 & 4 Quiz" →
// [3, 4]; a lesson number ("3.02 Quiz") → [3]; [] when the name says no unit. Dates ("9/21") are never unit numbers.
function asgUnitNums(name) {
  const s = String(name || '');
  const m = s.match(/\bunits?\s*(\d{1,2})(?![\d.])((?:\s*(?:,\s*and|[-–—&,+\/]|and|to|through)\s*(?:units?\s*)?\d{1,2}(?![\d\/.]))*)/i);
  if (m) {
    const first = +m[1]; const rest = (m[2].match(/\d+/g) || []).map(Number);
    if (rest.length === 1 && /[-–—]|to|through/i.test(m[2]) && rest[0] > first && rest[0] - first <= 6) { const o = []; for (let k = first; k <= rest[0]; k++) o.push(k); return o; }
    return [...new Set([first, ...rest])];
  }
  const l = s.match(/(?:^|[^\d.\/])(\d{1,2})\.\d{1,2}(?![\d\/])/);
  return l ? [+l[1]] : [];
}
// The unit assessment itself: named for its unit(s) and called an assessment, test or exam; not a quiz, a vocabulary or
// notebook check, a retake or a practice.
const isUnitAssessment = n => { const s = String(n || ''); return /\bunits?\s*\d/i.test(s) && /\b(assessment|test|exam)\b/i.test(s) && !/\b(quiz|vocab\w*|notebook|practice|review|corrections?|re-?(take|test|do|assess\w*))\b/i.test(s); };
const isPretest = n => /\bpre[- ]?(test|assess\w*|quiz|exam)\b/i.test(String(n || ''));
function ixlTestPairs(sec) {
  const out = { pts: [], units: [], left: [], unmatched: 0, noScore: 0 }; const gb = sec.grades; if (!gb) return out;
  const g = gradingFor(sec.prep); const hasA = (sec._cats || g.cats).some(c => c.name === 'Assessments');
  const byNum = new Map(); unitsOf(sec).forEach(u => { if (u.num > 0 && u.assigned && u.total > 0 && !byNum.has(u.num)) byNum.set(u.num, u); });
  // 14 Nov 2026 (Croix): "It should use the unit assessments only for that specific chart. The Unit assessments to the
  // unit ixls." So the test side is the unit assessment itself ("Unit 3 Assessment", "Unit 3 Test", "Units 3-4 Exam"):
  // no vocabulary quizzes, notebook checks, other quizzes, retakes or pretests, and nothing placed by date.
  const tests = [];
  gb.assignments.forEach(a => {
    if (!(a.max > 0) || /\bixl\b/i.test(a.name) || a.category === 'IXL' || gbUnitFor(sec, a)) return;
    if (hasA ? catIn(sec, a) !== 'Assessments' : !looksLikeTest(a.name)) return;
    if (isPretest(a.name)) { out.left.push({ name: a.name, why: 'a pretest' }); return; }
    if (!isUnitAssessment(a.name)) { out.left.push({ name: a.name, why: /\b(corrections?|re-?(take|test|do|assess\w*))\b/i.test(a.name) ? 'a retake or corrections' : 'not a unit assessment' }); return; }
    const nums = asgUnitNums(a.name); const live = nums.filter(n => byNum.has(n));
    if (!live.length) { out.left.push({ name: a.name, why: `no assigned IXL for Unit ${nums.join(', ')}` }); return; }
    tests.push({ a, nums: live, how: 'name' });
  });
  const rows = gbRows(sec);
  gb.students.forEach((name, i) => {
    const r = rows[i]; if (!r || r.ixl == null) { out.unmatched++; return; }
    let e = 0, p = 0; const nums = new Set();
    tests.forEach(x => { const v = x.a.values[i]; const scored = x.a.status ? x.a.status[i] === 'score' : v != null; if (!scored || v == null || !Number.isFinite(Number(v))) return; e += Number(v); p += x.a.max; x.nums.forEach(n => nums.add(n)); });
    if (!p) { out.noScore++; return; }
    let done = 0, poss = 0; nums.forEach(n => { const u = byNum.get(n); poss += activeFor(sec, u, r.ixl).length; done += points(sec, u, r.ixl); });
    if (!poss) { out.noScore++; return; }
    out.pts.push({ name, i, ixl: done / poss * 100, tests: e / p * 100, units: [...nums].sort((a, b) => a - b) });
  });
  out.units = [...byNum.values()].sort((a, b) => a.num - b.num).map(u => ({ num: u.num, short: u.short, tests: tests.filter(x => x.nums.includes(u.num)).map(x => ({ name: x.a.name, how: x.how })) })).filter(u => u.tests.length);
  return out;
}
// Per gradebook student: IXL assigned work at goal (%) over every assigned unit (the Students table's "IXL at goal").
function ixlVsTests(sec) {
  const gb = sec.grades; if (!gb) return [];
  const rows = gbRows(sec); const units = unitsOf(sec).filter(u => u.assigned); const t = sec.threshold; const g = gradingFor(sec.prep);
  const tests = gb.assignments.filter(a => catIn(sec, a) === 'Assessments' && !/\bixl\b/i.test(a.name) && a.max > 0);
  return gb.students.map((name, i) => {
    const r = rows[i]; let ixl = null;
    if (r && r.ixl != null) ixl = ixlFor(sec, r.ixl).pct;   // the Students screen's own figure (open-quarter units): the two screens used to disagree once a quarter closed (review, 14 Nov 2026)
    let e = 0, p = 0; tests.forEach(a => { const s = a.status ? a.status[i] : null; if (s === 'score' || s === 'missing') { e += s === 'missing' ? 0 : (a.values[i] || 0); p += a.max; } });
    return { name, i, ixl, tests: p ? e / p * 100 : null };
  });
}
function classAverage(sec, mapOverride, dropName) {
  const gb = sec.grades; if (!gb) return null;
  let over = null; if (dropName) { over = {}; over[dropName] = null; }
  // Mean of the ROUNDED grades — the number Focus shows in its Average row, and the one every screen and the digest use.
  const gs = gb.students.map((_, i) => computeGrade(sec, i, over, mapOverride)).map(r => r && r.rounded).filter(v => v != null);
  return gs.length ? gs.reduce((a, b) => a + b, 0) / gs.length : null;
}

/* ---------- what the gradebook leaves to the teacher: text grades and columns with no points (14 Nov 2026) ----------
   The review found Tally guessing where the export doesn't say: "Late" as a zero, "Inc" as excused, a column with no
   points silently out of the grade. Focus's custom grades are set by the district (each one either leaves the grade out
   or scores it zero), so a guess is wrong for somebody. Now the cell is left out until Croix says, once per course,
   how Focus counts it; where the export has Focus's Grade column, each choice shows whether it reproduces it. */
const codeKey = t => String(t).trim().toUpperCase();
const isNumText = t => /^-?\d+(\.\d+)?\s*(%|\/|-|$)/.test(String(t).trim());   // an out-of-range score kept for the teacher to see, not a text grade
// Set each text cell's status from the course's rules: 'zero' counts like an NHI, 'out' like an excused mark, no rule = unread (left out).
function applyCodes(gb, prep) {
  if (!gb || !Array.isArray(gb.assignments)) return; const rules = gradingFor(prep).codes;
  gb.assignments.forEach(a => { if (!a.codes || !a.status) return;
    Object.keys(a.codes).forEach(k => { const i = Number(k), t = a.codes[k]; if (isNumText(t) || !(i < a.status.length)) return; const r = rules[codeKey(t)]; a.status[i] = r === 'zero' ? 'missing' : r === 'out' ? 'excused' : 'unread'; a.values[i] = null; });
    a.missing = a.status.filter(t => t === 'missing').length; });
}
function gbQuestions(sec) {
  const out = { codes: [], noPoints: [], range: [], open: 0, decided: 0 }; const gb = sec.grades; if (!gb) return out;
  const g = gradingFor(sec.prep); const idx = gb.overall ? gb.students.map((_, i) => i).filter(i => gb.overall[i] != null) : [];
  const E = (overFor, s2) => idx.length < 3 ? null : idx.reduce((e, i) => { const r = computeGrade(s2 || sec, i, overFor ? overFor(i) : null); return e + (r && r.rounded != null ? Math.abs(r.rounded - gb.overall[i]) : 1); }, 0);   // as gradeDiff: no grade where Focus has one is an error
  const by = new Map();
  gb.assignments.forEach(a => { if (!a.codes) return; Object.keys(a.codes).forEach(k => { const t = a.codes[k], i = Number(k);
    if (isNumText(t)) { out.range.push({ name: a.name, max: a.max, text: t, i }); return; }
    const c = codeKey(t); if (!by.has(c)) by.set(c, { code: c, show: t, n: 0, where: [], cells: [] }); const o = by.get(c); o.n++; if (!o.where.includes(a.name)) o.where.push(a.name); o.cells.push({ a: a.name, i }); }); });
  by.forEach(o => { o.rule = g.codes[o.code] || null; const mk = val => i => { const ov = {}; o.cells.forEach(c => { if (c.i === i) ov[c.a] = val; }); return ov; }; o.zeroErr = E(mk(0)); o.outErr = E(mk(null)); out.codes.push(o); });
  gb.assignments.forEach(a => { if (a.max != null) return; const n = a.values.filter(v => v != null).length; if (!n) return; const d = g.ec[a.name];
    out.noPoints.push({ name: a.name, n, rule: d === true ? 'ec' : d === false ? 'no' : null, ecErr: E(null, { ...sec, _ec: { [a.name]: true } }), noErr: E(null, { ...sec, _ec: { [a.name]: false } }) }); });
  const all = [...out.codes, ...out.noPoints]; out.open = all.filter(x => !x.rule).length; out.decided = all.length - out.open;
  return out;
}
// One step of undo for anything that changes how a course is graded, and the re-grade of every class of the course.
const gradingSnap = prep => { const g = gradingFor(prep); return JSON.stringify({ cats: g.cats, map: g.map, how: g.how, codes: g.codes, ec: g.ec }); };
function regradeCourse(prep) { state.order.map(k => state.sections[k]).filter(x => x && x.prep === prep && x.grades).forEach(x => { applyCodes(x.grades, prep); applyCategories(x); gradeSnapshot(x); }); }
function gradingRestore(prep, snap) { const g = gradingFor(prep), b = JSON.parse(snap); g.cats = b.cats; g.map = b.map; g.how = b.how; g.codes = b.codes; g.ec = b.ec; regradeCourse(prep); }
function gradingUndoToast(prep, snap, html) { toast(`${html} <button class="tundo" id="gdUndo">Undo</button>`, false, 8000); const u = $('#gdUndo'); if (u) u.onclick = () => { gradingRestore(prep, snap); save(); render(); toast('Undone', false, 1500); }; }
function openGbQuestions(s0) {
  const g = gradingFor(s0.prep); const H = state.settings.hideNames; const course = courseWord(s0.prep);
  const draw = () => {
    const q = gbQuestions(s0); const m = $('#modal'); m.classList.remove('hidden');
    const proof = (mine, other) => mine == null || other == null || !(mine < other) ? '' : `<small class="gqproof">${mine === 0 ? 'Focus\'s grades match this way' : 'Closer to Focus\'s grades'}</small>`;
    const row = (title, sub, btns) => `<div class="gqrow"><div><b>${title}</b><small>${sub}</small></div><div class="gqbtns">${btns}</div></div>`;
    const btn = (attr, on, label, pr) => `<span class="gqopt"><button class="chip${on ? ' on' : ''}" ${attr} aria-pressed="${on ? 'true' : 'false'}">${label}</button>${pr}</span>`;
    m.innerHTML = `<div class="panel"><header><h2>How Focus counts these · ${esc(course)}</h2><button id="mClose" aria-label="Close">×</button></header>
      <div class="body one gqBody"><p>The export doesn't say how Focus counts these, and Tally no longer guesses. Until you choose, they are left out of the grade. A choice applies to every ${esc(course)} class and every later import.</p>
        ${q.codes.map(o => row(`“${esc(o.show)}”`, `${plural(o.n, 'cell')} · ${esc(o.where.slice(0, 3).join(', '))}${o.where.length > 3 ? ` and ${o.where.length - 3} more` : ''}`,
          btn(`data-code="${esc(o.code)}" data-rule="zero"`, o.rule === 'zero', 'Counts as a zero', proof(o.zeroErr, o.outErr)) + btn(`data-code="${esc(o.code)}" data-rule="out"`, o.rule === 'out', 'Left out of the grade', proof(o.outErr, o.zeroErr)))).join('')}
        ${q.noPoints.map(o => row(esc(o.name), `no points possible in the export · ${plural(o.n, 'score')}. In Focus an assignment with no points is extra credit.`,
          btn(`data-ec="${esc(o.name)}" data-rule="ec"`, o.rule === 'ec', 'Extra credit', proof(o.ecErr, o.noErr)) + btn(`data-ec="${esc(o.name)}" data-rule="no"`, o.rule === 'no', 'Not in the grade', proof(o.noErr, o.ecErr)))).join('')}
        ${q.range.length ? `<p class="ghint gqrange"><b>Out of range, left out:</b> ${q.range.slice(0, 6).map(r => `“${esc(r.text)}” for ${esc(H ? mask(s0.grades.students[r.i]) : s0.grades.students[r.i])} on ${esc(r.name)}${r.max > 0 ? ` (${fmtN(r.max)} points)` : ''}`).join('; ')}${q.range.length > 6 ? `; and ${q.range.length - 6} more` : ''}. Correct ${q.range.length === 1 ? 'it' : 'them'} in Focus and export again.</p>` : ''}
        ${!q.codes.length && !q.noPoints.length && !q.range.length ? '<p class="ghint">Nothing in this gradebook needs a decision.</p>' : ''}
        <div class="rp-actions"><button class="pill" id="mCancel">Done</button></div></div></div>`;
    const close = () => { m.classList.add('hidden'); m.innerHTML = ''; render(); };
    m._cancel = close; $('#mClose').onclick = close; $('#mCancel').onclick = close; m.onclick = e => { if (e.target === m) close(); };
    // draw() replaces the dialog, so the chip just pressed is gone: focus goes back to its twin (same code or column, same rule:
    // dataset values compared, no selector built from the outside string) and the list keeps its scroll (outside review, 29 Nov 2026)
    const set = (b, fn) => { const snap = gradingSnap(s0.prep); const key = b.dataset.code != null ? 'code' : 'ec', val = b.dataset[key], rule = b.dataset.rule, top = (m.querySelector('.panel .body') || {}).scrollTop || 0;
      fn(); regradeCourse(s0.prep); save(); draw();
      const bd = m.querySelector('.panel .body'); if (bd) bd.scrollTop = top; const twin = [...m.querySelectorAll('[data-' + key + ']')].find(x => x.dataset[key] === val && x.dataset.rule === rule); if (twin) twin.focus({ preventScroll: true });
      gradingUndoToast(s0.prep, snap, 'Saved for every ' + esc(course) + ' class.'); };
    m.querySelectorAll('[data-code]').forEach(b => b.onclick = () => set(b, () => { if (g.codes[b.dataset.code] === b.dataset.rule) delete g.codes[b.dataset.code]; else g.codes[b.dataset.code] = b.dataset.rule; }));
    m.querySelectorAll('[data-ec]').forEach(b => b.onclick = () => set(b, () => { const v = b.dataset.rule === 'ec'; if (g.ec[b.dataset.ec] === v) delete g.ec[b.dataset.ec]; else g.ec[b.dataset.ec] = v; }));
  };
  draw();
}

/* ---------- where Tally's grade and Focus's differ, student by student (13 Nov 2026; rebuilt 14 Nov) ----------
   Croix: "I'm still getting the error about the mismatch of grades and it links me to the categories page which I
   can't do anything to rectify the situation, even though I have no idea what the situation is." The notice names who
   differs and by how much; "See why" looks for a cause.
   14 Nov, after the hostile review: the first build named, for each student, ANY single cell whose removal landed on
   Focus's number and said it as fact ("the NHI on X isn't counted in Focus"). With Focus off by a random point every
   student got one to nine such lines, all false. The rules now:
   - a class-wide cause is only reported when it reproduces EVERY student's grade exactly, and each has a one-click fix
     where the fix is Tally's to make (categories, a text grade's rule, extra credit, weights, weights + one category);
   - a per-student line is only arithmetic ("would match if"), only when exactly one cell does it, never for a gap of
     one point, and never when a third of the class or more is off (that is class-wide, not one score);
   - what is simply true is always said: a cell Tally couldn't read, a grade sitting on the rounding line. */
const gradeOff = sec => { const gb = sec.grades; if (!gb || !gb.overall) return []; return gb.students.map((_, i) => i).filter(i => gb.overall[i] != null).map(i => { const r = computeGrade(sec, i); return { i, tally: r ? r.rounded : null, focus: gb.overall[i] }; }).filter(x => x.tally !== x.focus); };   // the grade every screen shows (the stored categories), whatever the fit says
// One key per set of differences: "stop flagging these" holds until a student or a number in it changes.
const gradeDiffKey = (sec, off) => `gradediff|${sec.key}|${hashStr(off.map(x => `${sec.grades.students[x.i]}:${x.tally}:${x.focus}`).join('|'))}`;
const gradeDiffCache = new Map();
function gradeDiff(sec, fit) {
  const gb = sec.grades; const offNow = gradeOff(sec); if (!offNow.length || !fit) return null;
  const g = gradingFor(sec.prep); const map = {}; gb.assignments.forEach(a => map[a.name] = catIn(sec, a));   // the categories in use
  const sig = [sec.key, gb.importedAt, gb.assignments.length, hashStr(JSON.stringify([g.cats, map, fit.map, g.codes, g.ec])), gradeDiffKey(sec, offNow)].join('/');
  const hit = gradeDiffCache.get(sig); if (hit) return hit;
  const idx = gb.students.map((_, i) => i).filter(i => gb.overall[i] != null); const n = idx.length;
  const counted = a => a.max > 0 || isExtraCredit(sec, g, a); const asg = gb.assignments.filter(counted);
  const stOf = (a, i) => a.status ? a.status[i] : (a.values[i] == null ? 'blank' : 'score');
  const grade = (i, over, s2, m2) => { const r = computeGrade(s2 || sec, i, over || null, m2 || map); return r ? r.rounded : null; };
  const errOne = (overFor, s2, m2) => idx.reduce((e, i) => { const v = grade(i, overFor ? overFor(i) : null, s2, m2); return e + (v == null ? 1 : Math.abs(v - gb.overall[i])); }, 0);
  // 15 Nov 2026 audit (GRD-02): a cause is said only when it reproduces every grade with the categories it names: with
  // the categories in use, or with the fit's, and then the moved assignments are named and the move is offered.
  const fitMoved = gb.assignments.filter(a => fit.map[a.name] && fit.map[a.name] !== map[a.name]);
  // Only the moves the sentence needs: never the column it says isn't counted, and each move kept only if the grades stop
  // matching without it. A category set this way is "proved" only where the fit proved it (review, round 2).
  const standing = nm => fit.exact && fit.determined && fit.determined[nm] ? 'fit' : 'ok';
  const mapWith = list => { const m = { ...map }; list.forEach(a => m[a.name] = fit.map[a.name]); return m; };
  const cause = (overFor, when, withMove, tail, skip) => { if (errOne(overFor, null, map) === 0) return { html: `Every grade matches when ${when}. ${tail}`, fix: null };
    let mv = fitMoved.filter(a => a.name !== skip); if (!mv.length || errOne(overFor, null, mapWith(mv)) !== 0) return null;
    for (const a of mv.slice()) { const rest = mv.filter(x => x !== a); if (rest.length && errOne(overFor, null, mapWith(rest)) === 0) mv = rest; }
    const words = `${mv.slice(0, 3).map(a => `<b>${esc(a.name)}</b> in ${esc(fit.map[a.name])}`).join(', ')}${mv.length > 3 ? ` and ${mv.length - 3} more` : ''}`;
    return { html: `Every grade matches with ${words} and ${withMove}. ${tail}`, fix: { label: `Use ${mv.length === 1 ? 'this category' : 'these categories'}`, run: () => mv.forEach(a => { g.map[a.name] = fit.map[a.name]; g.how[a.name] = standing(a.name); }) } }; };
  const empty = st => st === 'blank' || st === 'excused' || st === 'unread';
  const many = offNow.length > Math.max(3, n / 3);
  const whole = [];   // { html, fix: { label, run } | null }: each one reproduces every grade
  // (a) the fit already reproduces Focus: the categories in use are what differ
  if (fit.exact) { const moved = gb.assignments.filter(a => fit.map[a.name] && fit.map[a.name] !== map[a.name]);
    if (moved.length && errOne(null, null, fit.map) === 0) whole.push({ html: `Every grade matches with ${moved.slice(0, 4).map(a => `<b>${esc(a.name)}</b> in ${esc(fit.map[a.name])} (Tally has ${esc(map[a.name])})`).join(', ')}${moved.length > 4 ? ` and ${moved.length - 4} more` : ''}.`, fix: { label: `Use ${moved.length === 1 ? 'this category' : 'these categories'}`, run: () => moved.forEach(a => { g.map[a.name] = fit.map[a.name]; g.how[a.name] = 'fit'; }) } }); }
  if (!whole.length && offNow.length >= 2) {
    // (b) a text grade Focus counts the other way; (c) a column with no points that is extra credit
    const q = gbQuestions(sec);
    q.codes.forEach(o => { const cur = o.rule; [['zero', o.zeroErr, 'a zero'], ['out', o.outErr, 'left out of the grade']].forEach(([rule, e, words]) => { if (rule !== cur && e === 0) whole.push({ html: `Every grade matches when <b>“${esc(o.show)}”</b> (${plural(o.n, 'cell')}) is ${words}.`, fix: { label: `Count “${esc(o.show)}” that way`, run: () => { g.codes[o.code] = rule; } } }); }); });
    q.noPoints.forEach(o => { if (o.rule !== 'ec' && o.ecErr === 0) whole.push({ html: `Every grade matches when <b>${esc(o.name)}</b> (no points in the export) is extra credit.`, fix: { label: 'Count it as extra credit', run: () => { g.ec[o.name] = true; } } }); });
  }
  if (!whole.length && offNow.length >= 2) {
    // (d) one assignment Focus treats differently: nothing for Tally to change, so it is named and left to him
    asg.forEach(a => { const nm = `<b>${esc(a.name)}</b>`; let c = cause(() => ({ [a.name]: null }), `${nm} isn't counted`, `${nm} not counted`, 'In Focus it may be set not to count toward the grade, or its scores may not be posted yet.', a.name);
      if (!c && a.max > 0 && idx.some(i => empty(stOf(a, i)))) c = cause(i => empty(stOf(a, i)) ? { [a.name]: 0 } : null, `the empty cells on ${nm} count as zeros`, `the empty cells on ${nm} counted as zeros`, 'Focus is counting them against those students; Tally leaves an empty cell out.');
      if (!c && a.max > 0 && idx.some(i => stOf(a, i) === 'missing')) c = cause(i => stOf(a, i) === 'missing' ? { [a.name]: null } : null, `the NHIs on ${nm} aren't counted`, `the NHIs on ${nm} not counted`, 'Focus isn\'t holding them against those students yet; Tally counts an NHI as a 0.');
      if (c) whole.push({ ...c, d: true });
    });
    if (!whole.length) {
      const c = cause(i => { const o = {}; asg.forEach(a => { if (a.max > 0 && stOf(a, i) === 'blank') o[a.name] = 0; }); return o; }, '<b>every blank cell counts as a zero</b>', '<b>every blank cell counted as a zero</b>', 'Focus is counting blanks against students; Tally leaves a blank out.')
        || cause(i => { const o = {}; asg.forEach(a => { if (stOf(a, i) === 'missing') o[a.name] = null; }); return o; }, '<b>no NHI is counted</b>', '<b>no NHI counted</b>', 'Focus is leaving work not handed in out of the grade; Tally counts an NHI as a 0.');
      if (c) whole.push({ ...c, d: true });
    }
  }
  // (e) other weights (whole fives), alone or with ONE assignment in another category. Done on plain arrays (a quarter
  // of a million trials at 35 students × 60 assignments would be seconds through computeGrade); skipped unless the
  // arrays reproduce computeGrade for every student first.
  if (whole.every(w => w.d) && offNow.length >= 2 && g.cats.length >= 2 && g.cats.length <= 4) {   /* 15 Nov 2026 audit (GRD-03): a cause about single columns doesn't hide a weights or category fix */
    const cats = g.cats, K = cats.length, cI = nm => cats.findIndex(c => c.name === nm);
    const cells = idx.map(i => { const row = []; gb.assignments.forEach((a, j) => { if (!counted(a)) return; const st = stOf(a, i), v = a.values[i];
      if (!(a.max > 0)) { if (st === 'score' && Number(v) > 0) row.push(j, Number(v), 0); return; }
      if (empty(st)) return; row.push(j, st === 'missing' ? 0 : Number(v) || 0, a.max); }); return row; });
    const E = new Float64Array(K), P = new Float64Array(K);
    const fast = (row, m, w) => { E.fill(0); P.fill(0); for (let x = 0; x < row.length; x += 3) { const c = m[row[x]]; E[c] += row[x + 1]; P[c] += row[x + 2]; } let tw = 0, tot = 0; for (let c = 0; c < K; c++) if (P[c] > 0) { tw += w[c]; tot += w[c] * E[c] / P[c] * 100; } return tw ? roundPct(tot / tw) : null; };
    const want = idx.map(i => gb.overall[i]); const order = idx.map((_, k) => k).sort((a, b) => (grade(idx[b]) !== want[b]) - (grade(idx[a]) !== want[a]));   // the students who differ first: a wrong trial fails at once
    const ok = (m, w) => { for (const k of order) if (fast(cells[k], m, w) !== want[k]) return false; return true; };
    const baseW = cats.map(c => c.w); const bases = [map, fit.map].map(mm => gb.assignments.map(a => cI(mm[a.name] || map[a.name])));
    const sound = bases.every(m => m.every(c => c >= 0)) && idx.every((i, k) => fast(cells[k], bases[0], baseW) === grade(i));
    if (sound) {
      const combos = []; const rec = (k, left, acc) => { if (k === K - 1) { combos.push([...acc, left]); return; } for (let w = 0; w <= left; w += 5) rec(k + 1, left - w, [...acc, w]); }; rec(0, 100, []);
      const used = new Set(); cells.forEach(r => { for (let x = 0; x < r.length; x += 3) used.add(r[x]); });
      // every setup that reproduces every grade is kept: when there is more than one, the export can't tell them apart, and saying so is the honest answer
      const sols = new Map(); const take = (ws, m) => { const k = ws.join() + '|' + m.join(); if (sols.has(k)) return; const mv = bases[0].reduce((a, c, j) => a + (used.has(j) && m[j] !== c ? 1 : 0), 0); sols.set(k, { ws, m: m.slice(), d: ws.reduce((a, w, x) => a + Math.abs(w - baseW[x]), 0) + 15 * mv }); };
      combos.forEach(ws => { const same = ws.every((w, k) => w === baseW[k]); if (sols.size > 24) return;   /* 15 Nov 2026 audit (GRD-03): Tally's own weights are tried too, with one assignment moved */
        for (const b of bases) { if (!same && ok(b, ws)) { take(ws, b); continue; }
          for (const j of used) { const cur = b[j]; for (let c = 0; c < K; c++) { if (c === cur) continue; b[j] = c; if (ok(b, ws)) take(ws, b); } b[j] = cur; } } });
      const isOwn = sol => sol.ws.every((w, k) => w === baseW[k]); const list = [...sols.values()].sort((x, y) => isOwn(y) - isOwn(x) || x.d - y.d);   /* Tally's own weights first: they are what Focus is set to unless he says otherwise */
      const start = whole.length; list.slice(0, 3).forEach(sol => { const moved = gb.assignments.map((a, j) => ({ a, j, to: cats[sol.m[j]].name })).filter(x => used.has(x.j) && x.to !== map[x.a.name]);
        if (isOwn(sol)) {   /* Tally's own weights: only the categories move */ whole.push({ weights: sol.ws, alts: list.length, own: true, html: `Every grade matches with ${moved.slice(0, 3).map(x => `<b>${esc(x.a.name)}</b> in ${esc(x.to)} (Tally has ${esc(map[x.a.name])})`).join(', ')}${moved.length > 3 ? ` and ${moved.length - 3} more` : ''}.`,
          fix: { label: `Use ${moved.length === 1 ? 'this category' : 'these categories'}`, run: () => { moved.forEach(x => { g.map[x.a.name] = x.to; g.how[x.a.name] = 'ok'; }); } } }); return; }
        whole.push({ weights: sol.ws, alts: list.length, html: `Every grade matches with weights of ${cats.map((c, k) => `${esc(c.name)} ${sol.ws[k]}%`).join(' · ')}${moved.length ? ` and ${moved.slice(0, 3).map(x => `<b>${esc(x.a.name)}</b> in ${esc(x.to)}`).join(', ')}${moved.length > 3 ? ` and ${moved.length - 3} more` : ''}` : ''}.`,
          fix: { label: moved.length ? 'Use these weights and categories' : 'Use these weights', run: () => { gradingFor(sec.prep).cats.forEach((c, k) => c.w = sol.ws[k]); moved.forEach(x => { g.map[x.a.name] = x.to; g.how[x.a.name] = 'fit'; }); } } }); });
      const firstOther = whole.findIndex((w, k) => k >= start && !w.own);
      if (list.length === 1) { if (!whole[whole.length - 1].own) whole[whole.length - 1].html = whole[whole.length - 1].html.replace(/\.$/, '') + ` (Tally has ${cats.map(c => `${esc(c.name.slice(0, 1))} ${c.w}`).join(' · ')}). If that is how Focus is set, use it.`; }
      else if (list.length) whole.splice(firstOther >= 0 ? firstOther : whole.length, 0, { html: `${list.length > 24 ? 'Many setups' : list.length + ' setups'} of weights${list.some(x => x.m.some((c, j) => used.has(j) && c !== bases[0][j])) ? ' and categories' : ''} reproduce every grade (Tally has ${cats.map(c => `${esc(c.name.slice(0, 1))} ${c.w}`).join(' · ')}). The export can't tell them apart: look at the weights in Focus and use the one that matches${list.length > 3 ? ' (the three closest to Tally\'s are shown)' : ''}.`, fix: null, note: true });
    }
  }
  whole.sort((x, y) => !!y.own - !!x.own);   // Tally's own weights with a category moved is the simplest cause: it leads
  // student by student
  const off = offNow.map(x => {
    const i = x.i, focus = x.focus; const r = computeGrade(sec, i, null, map); const facts = [], flips = [], drops = [];
    const gap = x.tally == null ? 99 : Math.abs(x.tally - focus);
    asg.forEach(a => { const st = stOf(a, i), nm = `<b>${esc(a.name)}</b>`; const code = a.codes && a.codes[i] != null ? a.codes[i] : '';
      if (st === 'unread') facts.push(`Tally ${isNumText(code) ? 'left out' : "couldn't read"} ${code ? `“${esc(code)}”` : 'a cell'} on ${nm}${a.max > 0 && grade(i, { [a.name]: 0 }) === focus ? ' (as a 0 the grade matches)' : ''}`);
      else if (!(a.max > 0)) { if (st === 'score' && grade(i, { [a.name]: null }) === focus) drops.push(`the ${fmtN(a.values[i])} extra credit on ${nm} weren't counted`); }
      else if (st === 'blank' && grade(i, { [a.name]: 0 }) === focus) flips.push(`the blank on ${nm} counted as a 0`);
      else if (st === 'excused' && grade(i, { [a.name]: 0 }) === focus) flips.push(`the excused mark on ${nm} counted as a 0`);
      else if (st === 'missing' && grade(i, { [a.name]: null }) === focus) flips.push(`the NHI on ${nm} wasn't counted`);
      else if (st === 'score' && a.values[i] != null && grade(i, { [a.name]: null }) === focus) drops.push(`the ${fmtN(a.values[i])} out of ${fmtN(a.max)} on ${nm} weren't counted`);
    });
    if (r && r.pct != null && gap === 1 && Math.abs(r.pct - Math.floor(r.pct) - 0.5) < 0.02) facts.push(`Tally's ${r.pct.toFixed(2)}% sits on the rounding line`);
    // arithmetic, not a finding: only when one cell alone does it, the gap is more than a rounding point, and the class isn't off as a whole
    let would = '';
    if (!many && !whole.length && gap >= 2) { if (flips.length === 1) would = flips[0]; else if (!flips.length && drops.length === 1 && gap >= 3) would = drops[0]; }
    return { i, name: gb.students[i], tally: x.tally, focus, facts, would, cats: r ? Object.keys(r.cats).filter(k => r.cats[k].pct != null).map(k => `${k} ${(Math.round(r.cats[k].pct * 10 + 1e-9) / 10).toFixed(1)}%`)   /* half up with the engine's slack (15 Nov 2026 audit, HLT-03) */ : [] };
  }).sort((a, b) => Math.abs((b.tally ?? 0) - b.focus) - Math.abs((a.tally ?? 0) - a.focus) || a.name.localeCompare(b.name));
  const out = { n, off, whole, many, key: gradeDiffKey(sec, offNow) };
  if (gradeDiffCache.size > 40) gradeDiffCache.clear(); gradeDiffCache.set(sig, out); return out;
}
function openGradeDiff(s0, gd) {
  const H = state.settings.hideNames; const nm = d => esc(H ? mask(d) : d); const k = gd.off.length; const course = courseWord(s0.prep);
  const quiet = !!(state.dismissed || {})[gd.key];
  const lead = gd.whole.slice(0, 4).map((w, j) => `<div class="notice info gdwhole"><span>${ico('info')}</span><span>${w.html}</span>${w.fix ? `<button class="pill small" data-gdfix="${j}">${w.fix.label}</button>` : ''}</div>`).join('');
  const rowWhy = o => { const bits = [...o.facts.map(f => f + '.'), o.would ? `Would match if ${o.would}. That is arithmetic, not proof: check that cell in Focus.` : ''].filter(Boolean);
    return bits.length ? bits.join(' ') : gd.whole.length ? 'Covered by the note above.' : gd.many ? 'Part of a class-wide difference: no single score would be a fair guess.' : 'No single score explains it.'; };
  const m = $('#modal'); m.classList.remove('hidden');
  m.innerHTML = `<div class="panel"><header><h2>Where Tally and Focus differ · ${esc(s0.label)}</h2><button id="mClose" aria-label="Close">×</button></header>
    <div class="body one gdiffBody"><p>Tally works each grade out from the scores in the Focus export. The same file carries Focus's own Grade column. They agree for <b>${gd.n - k} of ${gd.n}</b> students; for ${k === 1 ? 'this one' : `these ${k}`} they don't.</p>
      ${lead}
      <table class="checkTable gdtab"><thead><tr><th>Student</th><th>Tally</th><th>Focus</th><th>What Tally can say</th></tr></thead><tbody>
      ${gd.off.map(o => `<tr><td><button class="nm nmbtn" data-gdstu="${o.i}">${nm(o.name)}</button></td><td>${o.tally == null ? '—' : o.tally + '%'}</td><td>${o.focus}%</td><td>${rowWhy(o)}${o.cats.length ? `<small class="gdcats">Tally's categories: ${esc(o.cats.join(' · '))}</small>` : ''}</td></tr>`).join('')}</tbody></table>
      <p class="ghint"><b>What to do.</b> ${gd.whole.length ? 'The note at the top reproduces every grade: if it describes how Focus is set, use it.' : gd.many ? `With ${k} of ${gd.n} off, the cause is something that applies to the whole class, and it isn't one Tally can test from the export: an assignment or category setting in Focus, or a Grade column that hasn't caught up with the scores. Open one of these students in Focus and compare its category averages with Tally's: the category that differs is where to look.` : `Open the student's grade in Focus and compare its category averages with Tally's: the category that differs holds the score. Categories and weights apply to every ${esc(course)} class, so with ${gd.n - k} students matching they are not the cause.`}</p>
      <p class="ghint">Until the two agree, Tally's screens, what-ifs and reports use Tally's figure for ${k === 1 ? 'this student' : 'these students'}.</p>
      <div class="rp-actions">${quiet ? '<button class="pill pale" id="gdFlag">Flag these again</button>' : `<button class="pill pale" id="gdQuiet" title="Takes this off Needs attention until a student or a number in it changes">Stop flagging ${k === 1 ? 'this' : `these ${k}`}</button>`}<button class="pill" id="mCancel">Done</button></div></div></div>`;
  const close = () => { m.classList.add('hidden'); m.innerHTML = ''; };
  m._cancel = close; $('#mClose').onclick = close; $('#mCancel').onclick = close; m.onclick = e => { if (e.target === m) close(); };
  m.querySelectorAll('[data-gdstu]').forEach(b => b.onclick = () => { close(); openProfile(s0.key, s0.grades.students[Number(b.dataset.gdstu)]); });
  // every fix is one step of undo that puts back weights, categories, text-grade rules and extra credit together
  m.querySelectorAll('[data-gdfix]').forEach(b => b.onclick = () => { const w = gd.whole[Number(b.dataset.gdfix)]; const snap = gradingSnap(s0.prep); w.fix.run(); regradeCourse(s0.prep); save(); close(); render(); gradingUndoToast(s0.prep, snap, `Changed for every ${esc(course)} class.`); });
  const q = $('#gdQuiet'); if (q) q.onclick = () => { state.dismissed = state.dismissed || {}; state.dismissed[gd.key] = todayISO(); save(); close(); render(); toast('Off Needs attention until one of these grades changes. The Grades screen still shows it.', false, 5000); };
  const f = $('#gdFlag'); if (f) f.onclick = () => { delete state.dismissed[gd.key]; save(); close(); render(); };
}

/* ---------- screens ---------- */
const pct1 = v => v == null ? '—' : roundPct(v) + '%';   // half up with the engine's slack, as the course grade (15 Nov 2026 audit, HLT-06)
const signedPts = d => d == null ? '' : (d > 0 ? '+' : d < 0 ? '−' : '±') + Math.abs(d);
const gradeChip = r => r && r.rounded != null ? `<span class="gchip ${r.letter}">${r.rounded}<small>${r.letter}</small></span>` : '<span class="gchip">—</span>';
const dueKey = d => { const m = String(d || '').match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/); return m ? `${(m[3] || '').padStart(4, '0')}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}` : ''; };

function sparkline(vals, w, h) {
  const v = vals.filter(x => x != null); if (v.length < 2) return '';
  const lo = Math.min(...v, 50), hi = Math.max(...v, 100); const X = i => 4 + i * (w - 8) / (vals.length - 1), Y = x => h - 4 - (x - lo) / (hi - lo || 1) * (h - 8);
  let d = '', last = null; vals.forEach((x, i) => { if (x == null) return; d += (d ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(x).toFixed(1) + ' '; last = [X(i), Y(x)]; });
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><path d="${d}"/><circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="3"/></svg>`;
}
function scatterSVG(pts, w, h, color) {
  // extra credit can put a test average over 100%: the axis goes up to meet it rather than drawing above the chart
  const top = Math.max(100, ...pts.map(p => Math.ceil(p.tests / 10) * 10));
  const X = x => 40 + Math.max(0, Math.min(100, x)) / 100 * (w - 56), Y = y => h - 36 - Math.max(0, Math.min(top, y)) / top * (h - 48);
  // a guard, not the fix of a live bug (outside review, 29 Nov 2026): the one caller passes classColor()'s fixed palette, but only a hex color reaches the style attribute
  let s = `<svg class="scatter" viewBox="0 0 ${w} ${h}"${color && /^#[0-9a-f]{3,8}$/i.test(color) ? ` style="--cc:${color}"` : ''} role="group" aria-label="IXL at goal against the same units' assessment average, one dot per student: choose a dot for the name">`;
  [0, 50, 100].forEach(v => { s += `<line x1="${X(v)}" y1="${Y(0)}" x2="${X(v)}" y2="${Y(top)}" class="gl"/><text x="${X(v)}" y="${h - 20}" text-anchor="middle" class="tl">${v}%</text>`; });
  [0, top / 2, top].forEach(v => { s += `<line x1="${X(0)}" y1="${Y(v)}" x2="${X(100)}" y2="${Y(v)}" class="gl"/><text x="${X(0) - 6}" y="${Y(v) + 4}" text-anchor="end" class="tl">${Math.round(v)}</text>`; });
  s += `<text x="${(X(0) + X(100)) / 2}" y="${h - 4}" text-anchor="middle" class="al">IXL at goal, matched units</text><text transform="translate(10 ${(Y(0) + Y(top)) / 2}) rotate(-90)" text-anchor="middle" class="al">unit assessment score</text>`;
  // dots that would sit on top of each other share one dot (it carries their count), so every student can be reached
  const NEAR = 9; const spots = [];
  pts.slice().sort((a, b) => a.ixl - b.ixl || a.tests - b.tests).forEach(p => { const x = X(p.ixl), y = Y(p.tests); const c = spots.find(c => Math.hypot(c.x - x, c.y - y) < NEAR);
    if (c) { c.ps.push(p); c.x = c.ps.reduce((a, q) => a + X(q.ixl), 0) / c.ps.length; c.y = c.ps.reduce((a, q) => a + Y(q.tests), 0) / c.ps.length; } else spots.push({ x, y, ps: [p] }); });
  const list = spots.sort((a, b) => b.ps.length - a.ps.length).map(c => ({ ps: c.ps, cx: c.x.toFixed(1), cy: c.y.toFixed(1), ids: c.ps.map(p => p.i).join(','),
    tip: c.ps.map(p => `${p.label}: IXL ${Math.round(p.ixl)}% · assessments ${Math.round(p.tests)}%`).join('; ') }));
  // the finger-sized halos go under every dot, so a dot is never hidden behind its neighbour's halo
  list.forEach(d => { s += `<circle cx="${d.cx}" cy="${d.cy}" r="12" class="hit" data-pt="${d.ids}" aria-hidden="true"/>`; });
  list.forEach(d => { const n = d.ps.length; s += `<g class="ptg" tabindex="0" role="button" data-pt="${d.ids}" aria-label="${esc(d.tip)}"><title>${esc(d.tip)}</title><circle cx="${d.cx}" cy="${d.cy}" r="${n > 1 ? 7.5 : 6}" class="pt"/>${n > 1 ? `<text x="${d.cx}" y="${(Number(d.cy) + 3.2).toFixed(1)}" text-anchor="middle" class="pn">${n}</text>` : ''}</g>`; });
  return s + '</svg>';
}
// A dot on the scatter opens a small card: the student (or students) it stands for, each a way into their page.
function wireScatter(wrap, pts, open) {
  const sc = wrap.querySelector('.scwrap'); if (!sc) return; const pop = sc.querySelector('.scpop'); const byI = new Map(pts.map(p => [p.i, p]));
  const shut = () => { pop.hidden = true; pop.dataset.pt = ''; sc.querySelectorAll('.ptg.on').forEach(x => x.classList.remove('on')); };
  const show = el => {
    const ids = el.dataset.pt; const ps = ids.split(',').map(Number).map(i => byI.get(i)).filter(Boolean); if (!ps.length) return;
    const was = !pop.hidden && pop.dataset.pt === ids; shut(); if (was) return;
    const g = sc.querySelector(`.ptg[data-pt="${ids}"]`); if (g) g.classList.add('on');
    pop.innerHTML = ps.map(p => `<div class="scone"><button class="linkbtn" data-open="${p.i}" title="Open this student's page">${esc(p.label)}</button><small>IXL ${Math.round(p.ixl)}% at goal · assessments ${Math.round(p.tests)}% · Unit${p.units.length === 1 ? '' : 's'} ${p.units.join(', ')}</small></div>`).join('');
    pop.dataset.pt = ids; pop.hidden = false;
    const dot = (g || el).querySelector('.pt') || el; const d = dot.getBoundingClientRect(), b = sc.getBoundingClientRect(); const half = pop.offsetWidth / 2;
    pop.style.left = (b.width - half - 2 < half + 2 ? b.width / 2 : Math.max(half + 2, Math.min(b.width - half - 2, d.left + d.width / 2 - b.left))) + 'px';   // a card wider than the chart is centered: the lower bound used to win and push it off the right edge (outside review, 29 Nov 2026)
    const above = d.top - b.top - pop.offsetHeight - 8; pop.style.top = (above >= -40 ? above : d.bottom - b.top + 8) + 'px';
  };
  sc.onclick = e => { const o = e.target.closest('[data-open]'); if (o) { const p = byI.get(Number(o.dataset.open)); if (p) open(p); return; } const d = e.target.closest('[data-pt]'); if (d && !d.classList.contains('scpop')) show(d); else if (!e.target.closest('.scpop')) shut(); };
  sc.onkeydown = e => { const g = e.target.closest && e.target.closest('.ptg'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); show(g); } else if (e.key === 'Escape' && !pop.hidden) { e.stopPropagation(); shut(); } };
  if (!wireScatter.outside) { wireScatter.outside = true; document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.scwrap')) return; document.querySelectorAll('.scwrap .scpop').forEach(x => { x.hidden = true; x.dataset.pt = ''; }); document.querySelectorAll('.scwrap .ptg.on').forEach(x => x.classList.remove('on')); }); }
}

// Which quarter the Grades screen shows: view.q when the class has it, else the newest it has.
// The class as the Grades screen shows quarter n: its kept copy, or the open gradebook.
const gradesView = (s0, n) => { const k = qSec(s0, n); return k && k._arch ? k : openSec(s0); };
function gradesQuarter(s0) { const qs = classQuarters(s0); return view.q && (qs.includes(view.q) || view.q === currentQuarter()) ? view.q : (qs.length ? qs[qs.length - 1] : currentQuarter()); }
// The class bar's "Grades" button hands over to this; renderGrid defers to it when view.mode === 'grades'.
function renderGradesBar(s0) {
  const n = gradesQuarter(s0); const s = gradesView(s0, n); const gb = s.grades; const prev = prevGradeSnap(s);
  const qs = classQuarters(s0); const cur = currentQuarter(); if (!qs.includes(cur)) qs.push(cur);
  const seg = qs.length > 1 || anyClosed() ? `<div class="seg small qseg" role="group" aria-label="Quarter">${qs.map(q => `<button data-gq="${q}" class="${q === n ? 'on' : ''}" aria-pressed="${q === n}">Q${q}${qClosed(q) ? ' · final' : ''}</button>`).join('')}</div>` : '';
  return `${seg}<span class="meta">${s._closed ? `${esc(Q_NAMES[n - 1])} · closed ${esc(fmtDate(localDayOf(quarters().closed[n].at)))} · ` : s._arch ? `${esc(Q_NAMES[n - 1])} · kept, not closed yet · ` : ''}${gb && gb.assignments.length ? `Focus gradebook of ${esc(fmtDate(localDayOf(gb.importedAt)))} · ${plural(gb.assignments.length, 'assignment')} · ${plural(gb.students.length, 'student')}${prev ? ` · previous import ${esc(fmtDate(prev.date))}` : ''}` : `no ${esc(Q_NAMES[n - 1])} gradebook yet`}</span>
      <div class="spacer"></div>
      <button class="pill toggle" id="gradesWeights" title="Category weights: ${gradingFor(s0.prep).cats.map(c => `${esc(c.name)} ${c.w}%`).join(', ')}">Weights <small>${gradingFor(s0.prep).cats.map(c => `${esc(c.name.slice(0, 1))} ${c.w}`).join(' · ')}</small></button>
      ${s._arch ? '' : '<button class="pill toggle" id="gradesCats" title="Check or move assignment categories">Categories</button>'}
      <button class="pill toggle" id="gradesQuarters" title="Quarter dates; close a quarter">Quarters</button>`;
}
function renderGrades(s0) {
  const n = gradesQuarter(s0); const s = gradesView(s0, n); const closedQ = !!(s && s._arch);   // a kept copy is read-only
  if (!s || !s.grades || !s.grades.assignments.length) {
    const qs = classQuarters(s0).filter(qClosed);
    $('#gridwrap').innerHTML = `<div class="grades"><div class="gempty"><h3>${esc(Q_NAMES[n - 1])} hasn't started in Tally yet</h3><p>${qs.length ? `${qs.map(q => Q_NAMES[q - 1]).join(' and ')} ${qs.length === 1 ? 'is' : 'are'} closed and kept. ` : ''}Import this class's first ${esc(Q_NAMES[n - 1])} gradebook from Focus and its grades, trends and what-ifs start here.</p>
      <div class="rp-actions">${qs.map(q => `<button class="pill pale" data-gq="${q}">Open ${esc(Q_NAMES[q - 1])} (final)</button>`).join('')}<button class="pill" id="gImport">Import</button></div></div></div>`;
    $('#gridwrap').querySelectorAll('[data-gq]').forEach(b => b.onclick = () => { view.q = Number(b.dataset.gq); render(); });
    const gi = $('#gImport'); if (gi) gi.onclick = () => $('#file').click();
    return;
  }
  const gb = s.grades; const g = gradingFor(s.prep); const H = state.settings.hideNames; const nm = d => esc(H ? mask(d) : d);
  // 15 Nov 2026 audit (GRD-05): a kept quarter has one final per student, Focus's own Grade column as kept (GRADES_SPEC
  // section 7). Each row and the final class average show it; Tally's recount of the kept cells is shown beside it only
  // where the two differ. A student with no kept final shows the recount, as before.
  const recount = gradeAll(s); const kept = closedQ && s0.qArchive && s0.qArchive[n] && Array.isArray(s0.qArchive[n].final) ? s0.qArchive[n].final : [];
  const grades = recount.map((r, i) => r && kept[i] != null ? { ...r, rounded: kept[i], letter: letterOf(kept[i]), recount: r.rounded } : r); const prev = prevGradeSnap(s); const ruled = prev ? null : gradeRulesChanged(s); const fit = s === s0 ? fitCategories(s) : null;
  const letters = { A: 0, B: 0, C: 0, D: 0, F: 0 }; grades.forEach(r => { if (r && r.letter) letters[r.letter]++; });
  const avgRe = classAverage(s); const shownG = grades.map(r => r && r.rounded).filter(v => v != null); const avg = closedQ ? (shownG.length ? shownG.reduce((a, b) => a + b, 0) / shownG.length : null) : avgRe; const prevAvg = prev ? snapAverage(prev) : null;
  const missingTotal = gb.assignments.reduce((a, x) => a + x.missing, 0);
  // per-student rows
  const prevIdx = prev ? new Map(prev.students.map((n, i) => [n, i])) : null;
  const rows = gb.students.map((name, i) => {
    const r = grades[i]; const pi = prevIdx && prevIdx.has(name) ? prevIdx.get(name) : null;
    const pg = pi != null ? prev.grade[pi] : null, pm = pi != null ? prev.missing[pi] : null;
    const missing = gb.assignments.filter(a => a.status && a.status[i] === 'missing');
    let weakest = null; for (const k in r.cats) { const c = r.cats[k]; if (c.pct != null && (weakest == null || c.pct < r.cats[weakest].pct)) weakest = k; }
    const d = r.rounded != null && pg != null ? r.rounded - pg : null;
    const sliding = (d != null && d <= -3) || (pm != null && missing.length > pm);
    return { name, i, r, d, missing: missing.length, dMissing: pm != null ? missing.length - pm : null, weakest, sliding };
  });
  const ixl = ixlVsTests(s); const ixlBy = new Map(ixl.map(x => [x.i, x]));
  rows.sort((a, b) => (b.sliding - a.sliding) || ((a.r.rounded ?? 101) - (b.r.rounded ?? 101)) || a.name.localeCompare(b.name));
  const sliding = rows.filter(r => r.sliding).length;
  // assignments
  const asg = gb.assignments.map(a => { const v = a.values.filter(x => x != null); const cat = catIn(s, a); const how = catHow(g, a);
    return { a, cat, how, avg: v.length && a.max ? v.reduce((x, y) => x + y, 0) / v.length / a.max * 100 : null, cost: (() => { /* 15 Nov 2026 audit (HLT-04): with nothing left to average there is no cost; a cost that rounds to 0 prints 0.0, never -0.0 */ const without = avgRe != null ? classAverage(s, null, a.name) : null; return without != null ? avgRe - without : null; })(), disagree: fit && fit.disagree && fit.disagree[a.name] }; })
    .sort((x, y) => dueKey(y.a.due).localeCompare(dueKey(x.a.due)) || x.a.name.localeCompare(y.a.name));
  const catRows = (s._cats || g.cats).map(c => { const list = asg.filter(x => x.cat === c.name); const gs = grades.map(r => r.cats[c.name] && r.cats[c.name].pct).filter(v => v != null); return { c, n: list.length, avg: gs.length ? gs.reduce((a, b) => a + b, 0) / gs.length : null }; });
  const pair = ixlTestPairs(s); const pts = pair.pts.map(x => ({ ...x, label: H ? mask(x.name) : x.name })); const rr = pts.length >= 8 ? pearson(pts.map(x => x.ixl), pts.map(x => x.tests)) : null;
  // what the dots are made of, said under the chart: which tests sit beside which unit's IXL, and what was left out and why
  const leftBy = {}; pair.left.forEach(x => (leftBy[x.why] = leftBy[x.why] || []).push(x.name));
  const pairWords = `${pair.units.length ? `<p class="ghint scmatch"><b>Matched by unit:</b> ${pair.units.map(u => `${esc(u.short)} IXL with ${u.tests.map(t => esc(t.name)).join(', ')}`).join(' · ')}. A unit counts for the students with a score on its assessment.</p>` : ''}${pair.left.length || pair.unmatched || pair.noScore ? `<p class="ghint scleft"><b>Left out:</b> ${[...Object.keys(leftBy).map(w => `${leftBy[w].map(esc).join(', ')} (${esc(w)})`), pair.unmatched ? `${plural(pair.unmatched, 'student')} not matched to IXL` : '', pair.noScore ? `${plural(pair.noScore, 'student')} with no score on these yet` : ''].filter(Boolean).join(' · ')}.</p>` : ''}`;
  // No direction claim below |r| = 0.3, and a small class is a hint, not a finding.
  const rWord = rr == null ? '' : (Math.abs(rr) < 0.3 ? 'no clear relationship between IXL work and assessment scores here' : (Math.abs(rr) < 0.5 ? 'a weak tendency for ' : Math.abs(rr) < 0.7 ? 'a moderate tendency for ' : 'a strong tendency for ') + (rr > 0 ? 'students doing more IXL to score higher on assessments' : 'students doing more IXL to score lower on assessments')) + (pts.length < 20 ? ` (${pts.length} students: treat as a hint, not proof)` : '');
  const gd = fit && !closedQ && !s._partial ? gradeDiff(s, fit) : null;
  const gq = closedQ || s !== s0 ? null : gbQuestions(s0);
  // 10 Dec 2026: students whose Grade in this export was still the one from before their newest scores (gradeBehind): said once, here, not as an alert
  const bh = closedQ ? [] : gradeBehind(s); const behindLine = bh.length ? `<p class="ghint gbehind">Focus's Grade column was behind the scores for ${plural(bh.length, 'student')} in this export: ${bh.slice(0, 4).map(o => `${nm(o.name)} (it showed ${o.focus}; the scores make ${o.tally == null ? '—' : o.tally})`).join(', ')}${bh.length > 4 ? ` and ${bh.length - 4} more` : ''}. Tally goes by the scores.</p>` : '';
  const guessN = closedQ ? 0 : catGuesses(s0).length;   // unchecked guesses (the banner shows them only for an export with no Grade column)
  const hist = (s.gradeHistory || []).filter(h => snapQ(h) === n); const trend = hist.length >= 2 ? hist.map(snapAverage) : null;
  const unverified = closedQ && s._closed ? `<div class="notice soft"><span>${ico('check')}</span><span><b>${esc(Q_NAMES[n - 1])} is closed.</b> This is the copy Tally kept on ${esc(fmtDate(localDayOf(quarters().closed[n].at)))}: every score and the final grades. Nothing here raises an alert.</span></div>` : closedQ ? `<div class="notice info"><span>${ico('info')}</span><span><b>${esc(Q_NAMES[n - 1])} isn't closed yet.</b> A newer export started the next quarter, so Tally kept this copy of ${esc(Q_NAMES[n - 1])} before it was replaced. Close it under <b>Quarters</b> when grades are final.</span></div>` : s._partial ? '' : !gb.overall ? (guessN ? `<div class="notice info catcheck"><span>${ico('info')}</span><span><b>${guessN === 1 ? '1 category is Tally\'s guess' : `${guessN} categories are Tally's guesses`}</b> from ${guessN === 1 ? 'its name' : 'their names'}: this export has no Grade column to check ${guessN === 1 ? 'it' : 'them'} against. Change any that are wrong under <b>Assignments</b>.</span><button class="pill small" id="catKeep">${guessN === 1 ? 'It\'s right' : 'These are right'}</button></div>` : '') : (gd ? `<div class="notice${(state.dismissed || {})[gd.key] ? ' soft' : ''} gdiff"><span>${ico((state.dismissed || {})[gd.key] ? 'info' : 'warn')}</span><span><b>Tally's grade differs from Focus's for ${gd.off.length} of ${gd.n} students</b>: ${gd.off.slice(0, 3).map(o => `${nm(o.name)} (Tally ${o.tally == null ? '—' : o.tally}, Focus ${o.focus})`).join(', ')}${gd.off.length > 3 ? ` and ${gd.off.length - 3} more` : ''}. ${gq && gq.open ? 'Decide the open items first: they are left out of the grade, and that may be the whole difference.' : gd.whole.length ? 'Tally found a setting that reproduces every grade.' : gd.many ? 'That many points to something class-wide; Tally tested what it can and none of it reproduces Focus.' : `The other ${gd.n - gd.off.length} match exactly, so it comes down to single scores, not categories or weights.`}</span><button class="pill small" id="gdWhy">See why</button></div>` : '');
  const cell = (v, cls) => `<td class="${cls || ''}">${v}</td>`;
  // Fixing a category mistake: Focus's own grades say which rows are wrong, so the fix is one button, and anything set by
  // hand goes back to Tally in one more. A kept quarter is read-only; it says how to change it.
  const course = courseWord(s0.prep); const userSet = closedQ ? [] : asg.filter(x => x.how === 'user').map(x => x.a.name); const dis = closedQ || !fit ? [] : asg.filter(x => x.disagree).map(x => x.a.name);
  const catWord = k => k === 1 ? 'category' : 'categories';
  const catBar = closedQ ? `<p class="ghint">To change a category in ${esc(Q_NAMES[n - 1])}, reopen it under <b>Quarters</b>, change it, then close it again.</p>`
    : `${dis.length && fit.focusMap ? `<div class="notice info catfix"><span>${ico('info')}</span><span><b>Focus's grades disagree with ${dis.length === 1 ? 'a category' : dis.length + ' categories'} you set:</b> ${dis.slice(0, 3).map(esc).join(', ')}${dis.length > 3 ? ` and ${dis.length - 3} more` : ''}.</span><button class="pill small" id="catUseFocus">Use Focus's ${catWord(dis.length)}</button></div>` : ''}${userSet.length ? `<p class="ghint catline">You set ${userSet.length} ${catWord(userSet.length)} by hand. Changes apply to every ${course} class. <button class="linkbtn inl" id="catAllBack">Let Tally decide all ${userSet.length}</button></p>` : `<p class="ghint catline">A change here applies to every ${course} class.</p>`}`;
  // text grades and no-point columns the export leaves open: asked once, per course ("Decide"); quiet once answered
  const gqNotice = !gq || !(gq.open || gq.decided || gq.range.length) ? '' : gq.open ? `<div class="notice gbq"><span>${ico('warn')}</span><span><b>${gq.open === 1 ? 'One thing' : gq.open + ' things'} in this gradebook ${gq.open === 1 ? 'needs' : 'need'} a decision</b>: ${[...gq.codes.filter(o => !o.rule).map(o => `“${esc(o.show)}” (${plural(o.n, 'cell')})`), ...gq.noPoints.filter(o => !o.rule).map(o => `${esc(o.name)} has no points`)].slice(0, 4).join(', ')}. The export doesn't say how Focus counts ${gq.open === 1 ? 'it' : 'them'}, so ${gq.open === 1 ? 'it is' : 'they are'} left out of the grade until you say.</span><button class="pill small" id="gqDecide">Decide</button></div>`
    : `<div class="notice soft gbq"><span>${ico('info')}</span><span>${[...gq.codes.map(o => `“${esc(o.show)}” ${o.rule === 'zero' ? 'counts as a zero' : 'is left out'}`), ...gq.noPoints.map(o => `${esc(o.name)} ${o.rule === 'ec' ? 'is extra credit' : 'is not in the grade'}`), gq.range.length ? `${plural(gq.range.length, 'score')} out of range ${gq.range.length === 1 ? 'is' : 'are'} left out` : ''].filter(Boolean).slice(0, 4).join(' · ')}.</span><button class="pill small pale" id="gqDecide">${gq.codes.length || gq.noPoints.length ? 'Change' : 'See'}</button></div>`;
  const html = `<div class="grades">
    ${gqNotice}${unverified}
    <div class="gcards">
      <div class="gcard"><small>${closedQ ? 'Final class average' : 'Class average'}</small><b>${pct1(avg)}</b>${closedQ ? `<span>${esc(Q_NAMES[n - 1])}, as closed</span>` : prevAvg != null && avg != null ? `<span class="${Math.round(avg) - Math.round(prevAvg) < 0 ? 'down' : 'up'}">${signedPts(Math.round(avg) - Math.round(prevAvg))} since ${esc(fmtDate(prev.date))}</span>` : ruled ? `<span>grading settings changed since ${esc(fmtDate(ruled.date))}</span>` : prev ? `<span>${prevAvg == null && avg == null ? 'nothing graded yet' : prevAvg == null ? `nothing was graded on ${esc(fmtDate(prev.date))}` : 'nothing is graded in this import yet'}</span>` : '<span>first import</span>'}</div>
      <div class="gcard"><small>Letters</small><b class="letters">${['A', 'B', 'C', 'D', 'F'].map(l => `<i class="${l}">${l}<em>${letters[l]}</em></i>`).join('')}</b></div>
      <div class="gcard"><small>${closedQ ? 'Missing at close' : 'Missing work'}</small><b>${missingTotal}</b><span>${plural(rows.filter(r => r.missing).length, 'student')} with something missing</span></div>
      ${closedQ ? '' : `<div class="gcard" title="Students whose grade is down 3 points or more, or who have more missing work, since the last gradebook"><small>Sliding</small><b>${ruled ? '—' : sliding}</b><span>${prev ? 'since ' + esc(fmtDate(prev.date)) : ruled ? `grading settings changed since ${esc(fmtDate(ruled.date))}: nothing to compare` : 'needs a second import'}</span></div>`}
      ${trend ? `<div class="gcard"><small>Class average by import</small>${sparkline(trend, 160, 44)}<span>${hist.map(h => esc(fmtDate(h.date))).join(' → ')}</span></div>` : ''}
    </div>
    <div class="gtwo">
      <section class="gsec"><h3>Categories</h3><table class="checkTable"><thead><tr><th>Category</th><th>Weight</th><th>Assignments</th><th title="The mean of the students' grades in this category, as the course grade counts them: work not handed in (NHI) counts as 0">Class avg</th></tr></thead><tbody>
        ${catRows.map(x => `<tr><td>${esc(x.c.name)}</td><td>${x.c.w}%</td><td>${x.n}</td><td>${pct1(x.avg)}</td></tr>`).join('')}</tbody></table>
        ${fit && fit.exact && !gradeOff(s).length ? `<p class="ghint"><b>Matches the Focus Grade column for all ${fit.n} students.</b></p>` : ''}${behindLine}</section>
      <section class="gsec"><h3>IXL vs assessments</h3>${pts.length >= 8 && rr != null ? `<div class="scwrap">${scatterSVG(pts, 420, 260, classColor(s0))}<div class="scpop" role="status" hidden></div></div><p class="ghint">${plural(pts.length, 'student')} with both · r = ${rr.toFixed(2)}: ${rWord}. Choose a dot to see who it is.</p>` : `<p class="ghint">${!pair.units.length ? 'No unit assessment in this gradebook belongs to a unit with assigned IXL yet, so there is nothing to set side by side.' : pts.length >= 8 ? 'The scores are all the same on one side, so there is nothing to compare yet.' : `Needs at least 8 students matched to IXL with a score on a matched unit assessment (${pts.length} so far).`}</p>`}${pairWords}</section>
    </div>
    <section class="gsec" id="gAsg"><h3>Assignments</h3>${catBar}<table class="checkTable gasg"><thead><tr><th>Assignment</th><th>Category</th><th>Due</th><th>Points</th><th title="Average of the scores turned in: work not handed in is left out here (it counts as 0 in the grade)">Avg (turned in)</th><th>Missing</th><th>Excused</th><th title="Class average now minus the class average without this assignment: negative means it pulls grades down">Effect</th></tr></thead><tbody>
      ${asg.map(x => `<tr class="${x.disagree ? 'differ' : ''}"><td>${esc(x.a.name)}</td><td><select data-cat="${esc(x.a.name)}" ${closedQ ? 'disabled' : ''}>${g.cats.map(c => `<option ${c.name === x.cat ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select> <small class="catsrc src-${x.how}${x.disagree ? ' off' : ''}">${x.how === 'fit' ? `<span title="Proved by the Focus Grade column">${ico('check', 'confirmed')}</span>` : x.how === 'user' ? 'Set by you' : x.how === 'ok' ? 'Checked by you' : x.how === 'file' ? 'From the file' : 'Tally\'s guess'}${x.disagree ? ' · Focus disagrees' : ''}</small>${x.how === 'user' && !closedQ ? ` <button class="linkbtn inl" data-back="${esc(x.a.name)}" title="Forget your choice; Focus's grades decide">Let Tally decide</button>` : ''}</td><td>${esc(x.a.due || '')}</td><td>${x.a.max != null ? esc(fmtN(x.a.max)) : '—'}</td><td>${pct1(x.avg)}</td><td>${x.a.missing || ''}</td><td>${x.a.excused || ''}</td><td>${x.cost == null ? '' : (c => (c === 0 ? '' : x.cost > 0 ? '+' : '−') + c.toFixed(1))(Math.round(Math.abs(x.cost) * 10 + 1e-9) / 10)}</td></tr>`).join('')}</tbody></table></section>
    <section class="gsec"><h3>Students</h3><table class="checkTable gstu"><thead><tr><th>Student</th><th>Grade</th><th>Since ${prev ? esc(fmtDate(prev.date)) : 'last import'}</th><th>Missing</th><th>Weakest category</th><th>IXL at goal</th></tr></thead><tbody>
      ${rows.map(x => { const ix = ixlBy.get(x.i); return `<tr class="${x.sliding ? 'sliding' : ''}" data-stu="${x.i}"><td><button class="nm nmbtn">${nm(x.name)}</button>${x.sliding ? ' <span class="gtag">sliding</span>' : ''}</td><td>${gradeChip(x.r)}${x.r && x.r.recount != null && x.r.recount !== x.r.rounded ? ` <small class="grecount" title="Tally's recount of the kept scores; the grade beside it is Focus's final as kept">Tally's recount ${x.r.recount}</small>` : ''}</td><td class="${x.d != null && x.d < 0 ? 'down' : x.d > 0 ? 'up' : ''}">${x.d == null ? '' : signedPts(x.d)}</td><td>${x.missing || ''}${x.dMissing > 0 ? ` <small>(+${x.dMissing})</small>` : ''}</td><td>${x.weakest ? `${esc(x.weakest)} <small>${pct1(x.r.cats[x.weakest].pct)}</small>` : ''}</td><td>${ix && ix.ixl != null ? pct1(ix.ixl) : '<small>not matched</small>'}</td></tr>`; }).join('')}</tbody></table></section>
  </div>`;
  const wrap = $('#gridwrap'); wrap.innerHTML = html;
  wireScatter(wrap, pts, p => openProfile(s0.key, gb.students[p.i]));
  { const why = $('#gdWhy'); if (why && gd) why.onclick = () => openGradeDiff(s0, gd); const dq = $('#gqDecide'); if (dq) dq.onclick = () => openGbQuestions(s0); }
  wrap.querySelectorAll('[data-cat]').forEach(sel => sel.onchange = () => { if (closedQ) return; const snap = catSnap(s0.prep); const nm0 = sel.dataset.cat; g.map[nm0] = sel.value; g.how[nm0] = 'user'; catRefresh(s0.prep); save(); render();
    catUndoToast(s0.prep, snap, `<b>${esc(nm0)}</b> is ${esc(sel.value)} in every ${course} class.`); });
  wrap.querySelectorAll('[data-back]').forEach(b => b.onclick = () => { const snap = catSnap(s0.prep); const nm0 = b.dataset.back; catLetTally(s0.prep, [nm0]); save(); render(); catUndoToast(s0.prep, snap, `<b>${esc(nm0)}</b> is back to Tally: ${esc(gradingFor(s0.prep).map[nm0] || '')}.`); });
  const ab = $('#catAllBack'); if (ab) ab.onclick = () => { const snap = catSnap(s0.prep); catLetTally(s0.prep, userSet); save(); render(); catUndoToast(s0.prep, snap, `${userSet.length} ${catWord(userSet.length)} back to Tally.${fitCategories(s0) && fitCategories(s0).exact ? ' Grades match Focus.' : ''}`); };
  const ck = $('#catKeep'); if (ck) ck.onclick = () => { const snap = catSnap(s0.prep); const list = catGuesses(s0); catCheck(s0.prep, list); catRefresh(s0.prep); save(); render(); catUndoToast(s0.prep, snap, `${list.length === 1 ? `<b>${esc(list[0].name)}</b> stays ${esc(gradingFor(s0.prep).map[list[0].name])}` : `${list.length} categories stay as they are`} in every ${course} class.`); };
  const uf = $('#catUseFocus'); if (uf) uf.onclick = () => { const snap = catSnap(s0.prep); dis.forEach(nm0 => { g.map[nm0] = fit.focusMap[nm0]; g.how[nm0] = 'fit'; }); catRefresh(s0.prep); save(); render(); catUndoToast(s0.prep, snap, `Using Focus's ${catWord(dis.length)} for ${dis.length === 1 ? esc(dis[0]) : dis.length + ' assignments'}.`); };
  wrap.querySelectorAll('[data-stu]').forEach(tr => tr.onclick = () => openProfile(s0.key, gb.students[Number(tr.dataset.stu)]));
}

// The old one-student card became the student's page (students.js); callers keep this name.
function openStudentCard(s, i) { if (s.grades && s.grades.students[i] != null) openProfile(s.key, s.grades.students[i]); }

/* ---------- Student report: one page per student — the Focus grade, what would move it, and the IXL still owed ----------
   Printed from the student card (one student) or the class More menu (everyone, or only students who owe something).
   Always full names: this page is for the student and the people at home. */
const REPORT_CSS = `@page{margin:.45in .45in .45in 1in}   /* a left margin for a three-hole punch (Croix, 25 Oct 2026) */
*{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font-family:'DM Sans',Arial,Helvetica,sans-serif;color:#000;background:#fff;margin:0;font-size:9.5pt;line-height:1.3}
.rep{padding:18px 24px 24px;break-after:page;page-break-after:always}.rep:last-child{break-after:auto;page-break-after:auto}@media print{.rep{padding:0}}
h1{font-size:17pt;margin:0;font-weight:900}h2{font-size:9.5pt;font-weight:900;margin:10px 0 3px;border-bottom:1.5px solid #000;padding-bottom:2px;text-transform:uppercase;letter-spacing:.06em}h2 .hs{text-transform:none;letter-spacing:0;font-weight:normal;color:#333}
.head{display:flex;justify-content:space-between;gap:16px;align-items:flex-start}.meta{font-size:9pt;color:#333;margin:2px 0 8px}
.since{border:1.5px solid #000;border-radius:6px;padding:2px 10px;font-size:9pt;display:flex;flex-wrap:wrap;gap:2px 16px;align-items:baseline;margin:6px 0 0}.since small{color:#555;font-weight:normal}.since .stale{color:#B8321F}.since .up{color:#0F766E;font-weight:bold}.since .down{color:#B8321F;font-weight:bold}.since .same{color:#555}
.top{display:flex;gap:18px;align-items:flex-start}.gradeBox{flex:0 0 330px;min-width:0}.wk .tcol{flex:1;min-width:0;display:flex;flex-direction:column}.wk .tcol .board{flex:none}.wk .tcol .panel.next{margin-top:6px}.wk .tcol .panel.next .ntrow{display:flex;align-items:baseline;gap:12px;flex-wrap:nowrap}.wk .tcol .panel.next .ntd{white-space:nowrap}.wk .tcol .panel.wi{margin-top:6px}.wk .panel.next .wiu{margin:4px 0 0;padding-top:4px;border-top:1px solid #ddd}.wk .wiu{margin:0;font-size:9.5pt}.wk .wiu .wil{font-size:7.5pt;text-transform:uppercase;letter-spacing:.06em;font-weight:900;margin-right:4px}.wk .wiu .wis{font-size:8.5pt;color:#333;font-weight:bold;margin-left:6px;white-space:nowrap}.wk .tcol .panel.next .ntd{margin:0}.wk .tcol .panel.next .ntu{margin:0}.big{font-size:30pt;font-weight:900;line-height:1;margin:2px 0 4px;white-space:nowrap}.big small{font-size:14pt;margin-left:6px}
.board{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;flex:1}.board>div{border:1px solid #bbb;border-radius:6px;padding:4px 8px}.board small{display:block;font-size:7.5pt;text-transform:uppercase;letter-spacing:.06em;color:#333}.board b{font-size:14pt;font-weight:900;line-height:1.1}.board span{display:block;font-size:8pt;color:#444}.board .ok b{color:#0F766E}.board .no b{color:#B8321F}
table{border-collapse:collapse;width:100%}td,th{padding:1.5px 6px;text-align:left;vertical-align:top;border-bottom:1px solid #ddd;font-size:9pt}td small{color:#444}th{font-size:8.5pt;text-transform:uppercase;letter-spacing:.05em;color:#333}
.r{text-align:right;white-space:nowrap}.nhi{font-weight:bold}.cats{display:flex;flex-direction:column;gap:2px;margin-top:3px}.catbar{display:grid;grid-template-columns:150px 1fr 34px;align-items:center;gap:7px;font-size:8.5pt}.catbar small{color:#444}.catbar .cbar{height:8px;border:1px solid #000;border-radius:4px;overflow:hidden;background:#fff;display:block}.catbar .cbar i{display:block;height:100%;background:#000}.catbar .pc{text-align:right;font-weight:800}.gline{margin:1px 0 0;font-size:9pt;line-height:1.3}.two{display:grid;grid-template-columns:1fr 1fr;gap:0 20px}
.u{margin:2px 0 3px}.uh{font-size:9.5pt;display:flex;align-items:center;gap:8px;background:#f0f0f0;padding:1.5px 6px;border-radius:4px}.uh>span:first-child{flex:1}.uh em{font-style:normal;font-size:7.5pt;font-weight:900;letter-spacing:.06em;border:1px solid #000;border-radius:8px;padding:0 5px;margin-left:4px}.uh .pb{width:90px;height:8px;border:1px solid #000;border-radius:4px;overflow:hidden;background:#fff;display:flex}.uh .pb i{display:block;height:100%}.uh .pb i.at{background:#000}.uh .pb i.st{background:repeating-linear-gradient(135deg,#777 0 2px,#fff 2px 4px)}.sks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0 12px;margin:2px 0 3px 2px}.sk{break-inside:avoid;display:flex;align-items:baseline;gap:4px;font-size:8.5pt;line-height:1.15;padding:.5px 0}.wk .panel.ixl .pbody{padding:3px 8px 4px}.sk .nm{flex:1;min-width:0}.sk b{white-space:nowrap;font-size:8.5pt}.sk b.zero{font-weight:normal;color:#444}.sk .box{width:10px;height:10px;margin-right:2px;vertical-align:-1px}.wk .panel.ixl{break-inside:auto}.wk .panel.ixl .u{break-inside:avoid}.wk .panel.ixl .u.long{break-inside:auto}.wk .panel.ixl .uh{break-after:avoid}
.keyline{font-size:7.5pt;color:#444;text-align:right;margin:0;text-transform:none;letter-spacing:0;font-weight:normal}.prac{font-size:9pt;margin:3px 0 0;padding:4px 6px;background:#eee;border-radius:4px}.prac em{font-style:normal;font-weight:900;border:1px solid #000;border-radius:8px;padding:0 5px;font-size:7.5pt}.sk .pt{color:#444;white-space:nowrap}.key{display:inline-block;width:12px;height:8px;border:1px solid #000;border-radius:2px;vertical-align:-1px;margin:0 2px 0 8px}.key.at{background:#000}.key.st{background:repeating-linear-gradient(135deg,#777 0 2px,#fff 2px 4px)}.key.no{background:#fff}.uh b{font-weight:bold;min-width:42px;text-align:right}.l{margin:1px 0 0 12px;font-size:9pt;color:#333}.l span{font-weight:bold;color:#000}.l .done{font-style:italic;font-weight:normal}.meta small{color:#555}
.lead{margin:4px 0}.keep{margin:4px 0;font-weight:bold}.steps{width:100%;border-collapse:collapse;margin:0 0 2px}.steps th{font-size:7.5pt;text-transform:uppercase;letter-spacing:.06em;color:#333;text-align:left;padding:1px 4px 2px;border-bottom:1px solid #999;font-weight:bold}.steps td{padding:2.5px 4px;border-bottom:1px solid #ddd;font-size:10pt;vertical-align:baseline}.steps td.bx{width:16px;padding-right:0}.steps td.r,.steps th.r{text-align:right;white-space:nowrap}.steps td.r b{font-size:10.5pt}.steps td small{color:#444;font-size:8.5pt}.tot{display:flex;justify-content:space-between;gap:10px;padding:2px 4px 0;font-size:9.5pt}.tot b{white-space:nowrap}.words p{margin:0 0 5px;font-size:9.5pt;line-height:1.35}.words p:last-child{margin-bottom:0}.wordsOn{font-size:7.5pt;color:#444;border-top:1px solid #999;padding-top:3px;margin:6px 0 0}.missT th{font-size:7.5pt;text-transform:uppercase;letter-spacing:.06em;color:#333;text-align:left;padding:1px 6px 2px;border-bottom:1px solid #999;font-weight:bold}.missT th.r{text-align:right}.missT td.bx{width:16px;padding-right:0}.note{margin:5px 6px 0;font-size:8.5pt;color:#333}.todo{list-style:none;margin:2px 0 4px;padding:0;counter-reset:st}.todo li{display:flex;align-items:baseline;gap:8px;padding:3px 0;border-bottom:1px solid #ddd;font-size:10pt}.todo .st{flex:1}.todo .aft{font-weight:900;white-space:nowrap}.todo li::before{counter-increment:st;content:counter(st) ".";width:14px;color:#333}
.box{display:inline-block;width:12px;height:12px;border:1.5px solid #000;border-radius:2px;vertical-align:-2px;margin-right:4px;flex:none}
.tests{margin:3px 0 6px}.rt{margin:4px 0 2px}
.pledge{margin-top:10px;border:1.5px solid #000;border-radius:6px;padding:8px 10px;display:grid;grid-template-columns:1.4fr 1fr;gap:6px 16px;font-size:9.5pt}.pl b{display:block;margin-bottom:2px}.pl i{display:block;border-bottom:1px solid #000;height:15px}.sig{grid-column:1/-1;display:flex;gap:18px;margin-top:6px;font-size:9pt}.sig span{display:flex;align-items:flex-end;gap:6px;flex:1;white-space:nowrap}.sig span::after{content:'';flex:1;border-bottom:1px solid #000;min-width:40px}.sig span:last-child{flex:.6}
.foot{font-size:7.5pt;color:#444;margin-top:8px;border-top:1px solid #999;padding-top:5px}
.wk .head{align-items:flex-start;gap:14px}.wk .title{flex:none}.wk .course{font-size:9pt;font-weight:bold;margin-bottom:3px}.wk .badge{background:#fff;color:#000;border:2px solid #000;font-weight:900;font-size:12pt;letter-spacing:.04em;text-transform:uppercase;padding:5px 12px;border-radius:5px;white-space:nowrap}.wk .who{flex:1;min-width:0}.wk .who h1{font-size:16pt;line-height:1.1}.wk .meta{margin:2px 0 0}
.wk .top{margin:6px 0 2px}.wk .board{grid-template-columns:repeat(3,1fr)}.wk .board>div{background:#eee;border:1px solid #777;border-radius:5px}
.wk .howl{margin:6px -8px -6px;padding:5px 8px 6px;border-top:1px solid #aaa;background:#f2f2f2}.wk .howl p{margin:2px 0}.wk .howl .ticks{display:flex;flex-wrap:wrap;gap:3px 18px;font-size:9pt;margin-top:5px}.wk .howl .ticks>span{display:inline-flex;align-items:center;gap:5px}.wk .howl .box{margin:0}
.wk [data-newpage]{break-before:page;page-break-before:always}.wk .panel.miss td{padding:2.5px 6px;font-size:9.5pt}.wk .panel.miss .box{margin-right:4px}
.wk .panel{border:1.5px solid #000;border-radius:6px;overflow:hidden;margin:6px 0 0;break-inside:avoid}.wk .ph{background:#e8e8e8;color:#000;border-bottom:1px solid #999;font-weight:900;font-size:9.5pt;text-transform:uppercase;letter-spacing:.06em;padding:3px 8px}.wk .panel.ixl>.ph{display:flex;justify-content:space-between;align-items:baseline;gap:8px}.wk .ph .hs{text-transform:none;letter-spacing:0;font-weight:normal;color:#333;font-size:8.5pt}.wk .panel.main{border-width:2.5px}.wk .panel.main .ph{background:#d9d9d9;border-bottom-color:#000}.wk .pbody{padding:3px 8px 5px}.wk .pbody>p:first-child,.wk .pbody>.lead:first-child{margin-top:2px}
.wk .two{gap:0 8px;align-items:start}.wk .two>.panel{margin-top:6px}.wk .col .panel:first-child{margin-top:6px}.wk .rt{margin:4px -8px -5px;padding:3px 8px;background:#eee;border-top:1px solid #aaa}.wk .todo{margin:2px 0 6px}
.wk .pledge{margin-top:6px;border:1.5px solid #000;border-radius:6px;padding:6px 10px 7px;display:block;break-inside:avoid;page-break-inside:avoid}.wk .pledge>b{display:inline-block;margin-bottom:1px}.wk .lines{display:block}.wk .lines .pl{display:flex;align-items:flex-end;gap:8px;height:20px}.wk .lines .pl>span:first-child{flex:none;font-size:9pt;padding-bottom:2px}.wk .lines .pl i{flex:1;display:block;border-bottom:1px solid #000;height:20px}.wk .lines .pl i.short{flex:0 0 1.4in}.wk .lines .where{flex:none;display:flex;gap:4px 10px;align-items:center;font-size:9pt;padding:0 0 2px 10px}.wk .lines .where>span{display:inline-flex;align-items:center;gap:4px}.wk .lines .where .box{margin:0}.wk .pledge>b+small{color:#333;font-size:8.5pt}.wk .lastplan{display:flex;align-items:center;gap:5px;margin-top:4px;padding-top:3px;border-top:1px dashed #bbb;font-size:9.5pt}.wk .lastplan b{margin-right:8px}.wk .lastplan .box{margin:0 2px 0 6px}
.wk .sigs .talk{margin:0 0 1px;font-size:9pt;border-top:1px solid #999;padding-top:4px}.wk .start{margin:3px 0 4px;font-size:9pt;padding:3px 8px 4px;background:#f2f2f2;border:1px solid #bbb;border-left:3px solid #000;border-radius:4px}.wk .start>b{display:block;font-size:8pt;text-transform:uppercase;letter-spacing:.06em;margin-bottom:2px}.wk .start .si{display:flex;align-items:baseline;gap:6px;padding:1px 0}.wk .start em{font-style:normal;font-weight:900;font-size:7.5pt;background:#000;color:#fff;border-radius:3px;padding:0 5px;white-space:nowrap;flex:none}.wk .start small{color:#444}.wk .sigs{padding-top:4px;break-inside:avoid;page-break-inside:avoid}.wk .sigs .sr{display:flex;gap:28px}.wk .sigs .sr+.sr{margin-top:6px}.wk .sigs .f{flex:1;min-width:0}.wk .sigs .f.d{flex:0 0 1.7in}.wk .sigs i{display:block;height:28px;border-bottom:1px solid #000}.wk .sigs small{display:block;font-size:8.5pt;color:#333;margin-top:2px}
.wk .panel.next .ntd{font-size:12pt;font-weight:900;margin:2px 0 0}.wk .panel.next .ntu{margin:1px 0 1px}
.wk .gl{display:flex;align-items:center;gap:8px}.wk .withixl{margin:0 0 3px;font-size:8pt;line-height:1.2;max-width:100px}.wk .withixl b{white-space:nowrap}.sk .sid{font-size:7.5pt;color:#555;letter-spacing:.03em;white-space:nowrap}.wk .panel.miss tr.done td{color:#333}.wk .panel.miss tr.done td:first-child{padding-left:25px}
.wk .tq{margin:0 0 1px}.wk .tq td{padding:1.5px 0;font-size:9pt;border-bottom:1px solid #ddd;vertical-align:baseline}.wk .tq tr:last-child td{border-bottom:none}.wk .tq td.sc,.wk .tq td.pc{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.wk .tq td.sc{padding-left:10px}.wk .tq td.pc{width:3.4em}
.teach .ret{margin-top:10px}.teach .ret th{font-size:8pt;padding:3px 6px;border-bottom:1.5px solid #000}.teach .ret td{padding:4px 6px;font-size:9.5pt;border-bottom:1px solid #bbb;height:20px}.teach .ret td.c,.teach .ret th.c{text-align:center;width:70px}.teach .ret td:nth-child(2){white-space:nowrap}.teach .ret td.w{min-width:80px}.teach .ret td:last-child{width:120px}.teach .ret .box{margin:0;width:13px;height:13px}\n.bar{position:fixed;bottom:14px;right:14px;z-index:10;padding:6px;background:#fff;border-radius:8px;box-shadow:0 1px 8px rgba(0,0,0,.25);display:flex;align-items:center;gap:10px}.bar button{font:inherit;padding:8px 18px}.bar .hint{font-size:9pt;color:#333;padding-left:6px}@media print{.bar{display:none}}`;
// What one next assessment of `mx` points can do for student i — only what is computed: for each letter above the
// current grade (a D counts), the score that reaches it or the fact that none does; and the score that keeps the
// current letter. The report, the student page and Show student all word their sentence from this.
function nextAssessment(s, i, mx, over) {
  const r = computeGrade(s, i, over); const cur = r && r.rounded != null ? r.rounded : null; if (cur == null) return { cur: null, can: [], cant: [], keep: null };
  const reach = [[90, 'an A'], [80, 'a B'], [70, 'a C'], [60, 'a D']].filter(([t]) => cur < t).map(([t, w]) => ({ w, n: neededOn(s, i, 'Assessments', mx, t, over) }));
  const floor = cur >= 90 ? 90 : cur >= 80 ? 80 : cur >= 70 ? 70 : cur >= 60 ? 60 : null; const kn = floor == null ? null : neededOn(s, i, 'Assessments', mx, floor, over);
  return { cur, can: reach.filter(x => x.n != null), cant: reach.filter(x => x.n == null).map(x => x.w), keep: kn == null ? null : { n: kn, letter: floor === 90 ? 'A' : floor === 80 ? 'B' : floor === 70 ? 'C' : 'D' } };
}
/* What a student still owes: one count everywhere on the report and its log (review of 3 Nov 2026: the tile, "Still
   missing" and the retake line counted three ways). Every assignment Focus marks NHI, except an IXL column whose skills
   are all at goal in IXL: that one is done, and its points wait for the teacher to copy them into Focus. */
function owedWork(s0, s, i, ixlIdx) {
  const missing = s.grades.assignments.filter(a => a.max > 0 && a.status && a.status[i] === 'missing');   /* 15 Nov 2026 audit, round 2: a 0-point (extra credit) column is never missing work */
  const own = a => { if (ixlIdx == null || !/\bixl\b/i.test(a.name) || !(a.max > 0)) return null; const u = gbUnitFor(s0, a); const unit = u ? unitsOf(s0).find(x => x.name === u.name) : null; return unit ? { unit, n: totalFor(s0, unit, ixlIdx) } : null; };
  const done = a => { const o = own(a); return !!o && o.n > 0 && points(s0, o.unit, ixlIdx) >= Math.min(a.max, o.n); };   /* 15 Nov 2026 audit (RPT-07): a student whose own list is shorter than the column is done when every skill on it is at goal */
  const none = a => { const o = own(a); return !!o && o.n === 0; };   /* round 2 (RPT-07): every skill of the unit skipped for the student: the column is neither owed nor earned, as retakeStatus has it */
  return { owed: missing.filter(a => !done(a) && !none(a)), earned: missing.filter(done) };
}
const andList = xs => xs.length > 2 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs.join(' and ');
const letterOfPct = n => n == null ? '' : n >= 90 ? 'A' : n >= 80 ? 'B' : n >= 70 ? 'C' : n >= 60 ? 'D' : 'F';
function studentReportSection(s0, i, ixlRow) {
  const s = openSec(s0);   // a closed quarter's work can't move the grade any more, so the report is about the open one
  const gb = s.grades; const g = gradingFor(s.prep); const name = gb.students[i]; const r0 = computeGrade(s, i); const r = r0 && r0.rounded != null ? r0 : null;   // nothing graded yet → no grade line, no targets
  const ixlIdx = ixlRow && ixlRow.ixl != null ? ixlRow.ixl : null; const isIxl = a => /\bixl\b/i.test(a.name);
  const teacher = state.settings.teacherName || 'your math teacher';
  /* One baseline (review of 3 Nov 2026; Croix: "Fix all ten"). IXL points Tally has that Focus doesn't yet go in at the
     next grade update, so every number on the page that looks ahead (the plan, what would move the grade, the next
     assessment, a retake, each missing assignment) starts from the grade they make. The big grade stays Focus's; the
     line under it and the first line of "Do this week" say which points go in. (Before, "Turn in the quiz" read → 86%
     in the plan and → 82% in the table beside it.) */
  const copies = r ? pendingCopies(s0, s, i, ixlIdx) : []; const pend = {}; copies.forEach(c => pend[c.a.name] = c.to);
  const gw = over => computeGrade(s, i, { ...pend, ...(over || {}) });
  const b0 = r && copies.length ? gw() : r;   // the grade every projection starts from
  const withIxl = !!(r && copies.length && b0.rounded !== r.rounded);
  const { owed, earned } = owedWork(s0, s, i, ixlIdx);
  const missWork = owed.filter(a => !isIxl(a)), missIxl = owed.filter(isIxl); const allIn = {}; missWork.forEach(a => allIn[a.name] = a.max);
  const owedPts = owed.reduce((n, a) => n + Math.max(0, (a.max || 0) - (pend[a.name] || 0)), 0);   // a column part done in IXL waits for the rest only
  const madeUp = a => looksLikeTest(a.name);   // a quiz or test not taken is made up, not turned in
  const unitNumOf = a => { const u = gbUnitFor(s0, a); const unit = u ? unitsOf(s0).find(x => x.name === u.name) : null; return unit ? unit.num : 999; };
  /* 15 Nov 2026 audit (RPT-08): what finishing the student's own IXL list puts in a column, never more (the cap quickestPath uses) */
  const ixlCap = a => { const u = gbUnitFor(s0, a); const unit = u ? unitsOf(s0).find(x => x.name === u.name) : null; return unit ? Math.min(a.max, Math.max(totalFor(s0, unit, ixlIdx), focusPts(a, i))) : null; };
  const ixlCols = gb.assignments.filter(a => ixlColOf(a, i) && (a.name in pend ? pend[a.name] : focusPts(a, i)) < a.max).sort((a, b) => unitNumOf(a) - unitNumOf(b));
  const sizes = {}; gb.assignments.filter(a => catOf(s.prep, a.name) === 'Assessments' && !isIxl(a) && a.max).forEach(a => sizes[a.max] = (sizes[a.max] || 0) + 1);
  const nextMax = Number(Object.keys(sizes).sort((a, b) => sizes[b] - sizes[a] || b - a)[0] || 20);
  const na = nextAssessment(s, i, nextMax, pend);
  const nextLine = [na.can.map(x => `${x.n}/${nextMax} for ${x.w}`).join(' · '),
    na.cant.length ? (na.can.length ? `${na.cant.join(' or ')} would take more than one assessment` : `one assessment alone won't reach ${na.cant[na.cant.length - 1]}`) : '',
    na.keep ? `${na.keep.n === 0 ? 'even a 0' : na.keep.n + '/' + nextMax} keeps the ${na.keep.letter}` : ''].filter(Boolean).join(' · ');
  // (the next test's sentence left the IXL box on 7 Nov 2026: the Next test box carries the date and unit, nothing more)
  const arrow = x => x && x.rounded != null ? `→ ${x.rounded}% ${x.letter}` : '';
  const arrow2 = x => x && x.rounded != null ? `${x.rounded}% ${x.letter}` : '';
  const verbAll = xs => xs.every(madeUp) ? 'made up' : xs.some(madeUp) ? 'done' : 'turned in';
  const rt = r ? retakeStatus(s0, name) : null;
  const tests = gb.assignments.filter(a => catIn(s, a) === 'Assessments' && !isIxl(a) && a.max > 0 && a.status && (a.status[i] === 'score' || a.status[i] === 'missing'));
  const retakeable = () => tests.filter(a => a.status[i] === 'score' && a.values[i] < a.max).map(a => ({ a, g: gw({ [a.name]: a.max }) })).filter(x => x.g && x.g.rounded != null && b0 && x.g.rounded > b0.rounded).sort((x, y) => y.g.rounded - x.g.rounded);
  const better = rt && rt.ok ? retakeable() : [];
  const names = xs => { const n = xs.map(a => esc(a.name)); return n.length > 3 ? `${n.slice(0, 2).join(', ')} and ${n.length - 2} more` : andList(n); };
  // ---- since the last report: what moved (the log is written when a report prints) ----
  // A report is the week's (logReport keeps one per school week), so a reprint in the same week moves from the same
  // report the first print did: last week's. A report from an earlier quarter is not the one to move from.
  const thisWeek = weekOf(localDay(new Date().toISOString())); const q = liveQuarter(s0); const log = ((s0.reportLog || {})[stuKey(s0, name)] || []).filter(e => weekOf(e.date) < thisWeek && (e.q == null || e.q === q)); const last = log[log.length - 1] || null;
  const gbAt = gb.exportedAt || gb.importedAt || '';   // when Focus wrote the file (its date on disk), else when it came into Tally
  const ixlNow = ixlIdx != null ? unitsOf(s).filter(u => u.assigned && u.total && !unitClosed(s, u)).reduce((n, u) => n + points(s, u, ixlIdx), 0) : null;
  const since = '';   // the "Since the last report" strip (grade, missing, IXL skills since the last print) went at Croix's word, 7 Nov 2026; the log it read stays for the weekly list and the signed-reports ticks
  // ---- this week's checklist: the quickest path's steps, each a box to tick ----
  const qp = r ? quickestPath(s0, s, i, ixlIdx, { fromCopies: true }) : null;
  const stepText = x => x.kind === 'nhi' ? `${isIxl(x.a) ? `Do the <b>${esc(x.a.name)}</b> skills` : `${madeUp(x.a) ? 'Make up' : 'Turn in'} <b>${esc(x.a.name)}</b>`} <small>${x.a.max} pts${x.a.due ? ' · was due ' + esc(x.a.due) : ''}</small>`
    : x.kind === 'ixl' ? `Pass <b>${plural(x.n, 'more IXL skill')}${x.unit ? ' in ' + esc(x.unit.short) : ''}</b>${x.skills.length ? ` <small>${esc(x.skills.slice(0, 2).map(k => k.name).join(' · '))}${x.skills.length > 2 ? ` and ${x.skills.length - 2} more` : ''}</small>` : ''}`
    : x.kind === 'ixlreq' ? `Finish <b>${plural(x.n, 'IXL skill')} in ${esc(x.unit.short)}</b> <small>needed before a retake</small>`
    : (() => { const full = computeGrade(s, i, { ...qp.over, [x.a.name]: x.a.max }); return `Retake <b>${esc(x.a.name)}</b> <small>score at least ${fmtN(x.to)} / ${x.a.max}${x.first ? '' : ', once everything above is done'}${full && full.rounded != null && full.rounded > x.after ? ` · a full score: ${full.rounded}% ${full.letter}` : ''}</small>`; })();
  /* The redesign of 7 Nov 2026 (Croix: "I want them perfect and easy to understand and read"; the canvas "Tally weekly
     report redesign"): each step's grade sits under a column called "Grade after", the letter is written the first time
     a step crosses into a new one (53, 58, 63 D), and every fact is on the page once: the grade sentence under the big
     grade, three plain facts beside it, the steps with their two totals, the lists on the back. */
  const letterAfter = (() => { let prev = b0 ? b0.letter : null; return (pct, letter, always) => { const show = always || letter !== prev; prev = letter; return `${pct}%${show && letter ? ` ${letter}` : ''}`; }; })();
  const steps = qp && !qp.top ? qp.plan.filter(x => x.kind !== 'copy').map((x, k) => `<tr><td class="bx"><span class="box"></span></td><td>${stepText({ ...x, first: k === 0 })}</td><td class="r">${x.kind === 'ixlreq' ? '' : `<b>${letterAfter(x.after, letterOfPct(x.after), false)}</b>`}</td></tr>`) : [];
  // The points waiting to be copied, said once, first: the teacher's step, not a box for the student (audit, 24 Oct). A
  // column part done in IXL says so (review, 3 Nov 2026: "Your Unit 3 IXL points go into Focus" read as finished at 1 of 17).
  const copyLine = '';   // said once, under the big grade (gradeLine), not again in Do this week
  const copyPts = copies.reduce((n, c) => n + Math.max(0, c.to - focusPts(c.a, i)), 0);
  const first = niceName(name).split(' ')[0];
  // (a sentence under the grade said which IXL points were waiting for Focus; Croix had it removed on 7 Nov 2026: the Do this week hint carries the baseline instead)
  /* With no step for the student, say only what is true (audit, 25 Oct 2026). An IXL column Focus marks NHI is a missing
     assignment too (Croix, 31 Oct 2026: "If ixl is missing, they have a missing assignment"), unless every skill in it
     is done in IXL: then only the copy is left, and the page says so. */
  const asmts = gb.assignments.filter(a => catIn(s, a) === 'Assessments' && a.max > 0 && a.status && (a.status[i] === 'score' || a.status[i] === 'missing'));
  /* 15 Nov 2026 audit (RPT-02): "every assessment at full marks" is said of the Assessments list the page shows (IXL columns included), and never over an empty one */
  const allFull = asmts.length > 0 && asmts.every(a => a.status[i] === 'score' && Number(a.values[i]) >= a.max);
  const stillMissing = () => { const all = [...missWork, ...missIxl]; const tIn = missWork.filter(a => !madeUp(a)), mUp = missWork.filter(madeUp);
    const one = [tIn, mUp, missIxl].filter(x => x.length).length === 1;
    const todo = andList([tIn.length ? (one ? `turn ${tIn.length === 1 ? 'it' : 'them'} in` : `turn in ${tIn.length === 1 ? esc(tIn[0].name) : 'the work'}`) : '',
      mUp.length ? (one ? `make ${mUp.length === 1 ? 'it' : 'them'} up` : `make up ${mUp.length === 1 ? esc(mUp[0].name) : 'the quizzes and tests'}`) : '',
      missIxl.length ? `do the ${missIxl.length === 1 ? esc(missIxl[0].name) : 'IXL'} skills` : ''].filter(Boolean));
    const list = all.map(a => `<b>${esc(a.name)}</b>`);
    return `Still missing: ${list.length > 3 ? `${list.slice(0, 3).join(', ')} and ${list.length - 3} more` : andList(list)}. ${todo.charAt(0).toUpperCase() + todo.slice(1)} this week.`; };
  const steady = () => owed.length ? `<p class="keep">${stillMissing()}${ixlStill()}</p>`
    : better.length ? `<p class="keep">Nothing missing.${ixlStill()}</p>`
    : `<p class="keep">Nothing missing${allFull ? ' and every assessment at full marks' : ''}: keep going.${ixlStill()}</p>`;
  /* The quarter's IXL (Croix, 8 Nov 2026: "All of the missing ixl for the quarter should be shown and they can't go back
     to a previous quarter to make stuff up"): every unit of the open quarter, whether Focus has a column for it yet or
     not, and never a unit from a quarter the class has moved past (unitClosed). The same units as the tile and the back. */
  const units = unitsOf(s).filter(u => u.assigned && u.total && !unitClosed(s, u));
  const owedIn = u => ixlIdx == null ? 0 : activeFor(s, u, ixlIdx).filter(k => { const v = eff(s, k, ixlIdx); return v == null || v < s.threshold; }).length;
  const ixlUnitsOwed = units.filter(u => owedIn(u) > 0); const ixlSkillsOwed = ixlUnitsOwed.reduce((n, u) => n + owedIn(u), 0);
  const unitList = us => { const nums = us.map(u => (/^Unit (\S+)$/.exec(u.short) || [])[1]); return us.length > 1 && nums.every(Boolean) ? `Units ${andList(nums)}` : andList(us.map(u => esc(u.short))); };
  const ixlStill = () => ixlSkillsOwed ? ` ${plural(ixlSkillsOwed, 'IXL skill')} in ${unitList(ixlUnitsOwed)} ${ixlSkillsOwed === 1 ? 'is' : 'are'} still below goal; ${ixlSkillsOwed === 1 ? 'it is' : 'they are'} listed on the back.` : '';
  const keepLine = `<b>Keep every assignment in on time${ixlIdx != null && units.length ? ' and this quarter\'s IXL at goal' : ''}.</b>${ixlStill()}`;
  /* The two totals under the steps (the old "What would move the grade" rows): every missing assignment in; then that
     and every IXL skill of the quarter at goal, all of the quarter's units named (Croix, 8 Nov 2026: "what's with the …
     And IXL in Unit 1 and 2"). Its grade counts the IXL columns Focus has today. When finishing the IXL would not move
     the grade past the missing work alone (no Focus column for those units yet, or the columns already full), no grade
     is claimed: the line names the skills still below goal instead. */
  const totalsHtml = () => {
    const rows = [];
    const workWord = missWork.length === 1 ? `${esc(missWork[0].name)} ${madeUp(missWork[0]) ? 'made up' : 'turned in'}` : missIxl.length ? `Every missing assignment but ${missIxl.length === 1 ? esc(missIxl[0].name) : 'the IXL'} ${verbAll(missWork)}` : `${missWork.length === 2 ? 'Both' : `All ${missWork.length}`} missing assignments ${verbAll(missWork)}`;
    const g1 = missWork.length ? gw(allIn) : null; const base = g1 && g1.rounded != null ? g1 : b0;   // the grade with every missing assignment in
    // counted as the tile counts: with an IXL column owed too, the row is every missing assignment but that one
    if (missWork.length > 1 || (missWork.length === 1 && steps.length > 1)) rows.push(`<div class="tot"><span>${workWord}</span><b>→ ${arrow2(g1)}</b></div>`);
    if (ixlSkillsOwed) { const both = { ...allIn }; ixlCols.forEach(a => { const c = ixlCap(a); if (c != null) both[a.name] = c; }); const g2 = gw(both);
      const what = `this quarter's IXL finished (${plural(ixlSkillsOwed, 'skill')} in ${unitList(ixlUnitsOwed)})`;
      const lead = missWork.length ? `${missWork.length === 1 ? esc(missWork[0].name) : missWork.length === 2 ? 'Both' : `All ${missWork.length}`} ${missWork.length === 1 ? (madeUp(missWork[0]) ? 'made up' : 'turned in') : verbAll(missWork)} and ${what}` : what.charAt(0).toUpperCase() + what.slice(1);
      rows.push(g2 && g2.rounded != null && base && g2.rounded !== base.rounded ? `<div class="tot"><span>${lead}</span><b>→ ${arrow2(g2)}</b></div>` : `<div class="tot"><span>${ixlStill().trim()}</span></div>`); }
    return rows.join(''); };
  const doThis = !r ? '' : qp && qp.top ? `<p class="keep">${owed.length ? stillMissing() + ixlStill() : keepLine}</p>`
    : steps.length ? `${qp.reached ? '' : `<p class="lead">Missing work, IXL and retakes reach ${qp.result.rounded}%: the next assessments are needed too.</p>`}<table class="steps"><thead><tr><th></th><th>Step</th><th class="r">Grade after</th></tr></thead><tbody>${steps.join('')}</tbody></table>${totalsHtml()}`
    : steady();
  // ---- IXL by unit (the names a student can act on; the rest are counted) ----
  const t = s.threshold; let ixl = '', startHere = '', ixlOwedN = 0;
  const sid = k => s.skills[k].id ? ` <small class="sid">${esc(s.skills[k].id)}</small>` : '';   // IXL's skill ID: two skills can share a name (review, 3 Nov 2026)
  if (ixlIdx != null) {
    /* Every skill still owed, by unit, each with the student's SmartScore in parentheses, 0 when not begun (Croix,
       24 Oct 2026: "list them all out more neatly and put what the student currently has on it in parentheses …
       If a student has zero put zero next to each one … you are not limited to one page per student"). The unit's
       bar shows at goal / started / not started at a glance; the list is in IXL's order, two columns, and may run
       onto a second page. Skills at goal are not listed: they are not owed. */
    const per = units.map(u => { const own = activeFor(s, u, ixlIdx); const p = points(s, u, ixlIdx); const n = own.length || 1;
      const owedSk = own.filter(k => { const v = eff(s, k, ixlIdx); return v == null || v < t; }); const started = owedSk.filter(k => eff(s, k, ixlIdx) != null); ixlOwedN += owedSk.length;
      const atPct = Math.round(p / n * 100), stPct = Math.round(started.length / n * 100);
      const ordered = [...owedSk.filter(k => eff(s, k, ixlIdx) != null).sort((a, b) => eff(s, b, ixlIdx) - eff(s, a, ixlIdx)), ...owedSk.filter(k => eff(s, k, ixlIdx) == null)];   // started skills first, closest to goal at the top; then the rest in IXL's order
      return `<div class="u${owedSk.length > 14 ? ' long' : ''}"><div class="uh"><span><b>${esc(u.short)}</b> ${esc(u.title)}${u.current ? ' <em>now</em>' : ''}</span><span class="pb"><i class="at" style="width:${atPct}%"></i><i class="st" style="width:${stPct}%"></i></span><b>${p} / ${own.length}</b></div>
        ${owedSk.length ? `<div class="sks" data-items>${ordered.map(k => { const v = eff(s, k, ixlIdx); return `<div class="sk"><span class="box"></span><span class="nm"><span>${esc(s.skills[k].name)}${sid(k)}</span></span> <b class="${v == null ? 'zero' : ''}">(${v == null ? 0 : v})</b></div>`; }).join('')}</div>` : `<div class="l"><span class="done">All ${own.length} skills at goal</span></div>`}</div>`; }).join('');
    // "Start here": the three started skills closest to goal, across the open units (31 Oct 2026: a first step a student
    // can finish, instead of a page of equal boxes), and only when one is within 15 of goal (review, 3 Nov 2026: "23
    // from goal" is no head start). The list below keeps IXL's order.
    const near = units.flatMap(u => activeFor(s, u, ixlIdx).map(k => ({ k, u, v: eff(s, k, ixlIdx) }))).filter(x => x.v > 0 && x.v < t && t - x.v <= 15).sort((a, b) => b.v - a.v).slice(0, 3);   // a score of 0 is no head start
    startHere = near.length ? `<div class="start" data-keep><b>Start here: closest to goal</b>${near.map(x => `<div class="si"><em>${t - x.v} from goal</em><span>${esc(s.skills[x.k].name)} <small>${esc(x.u.short)}${s.skills[x.k].id ? ' · ' + esc(s.skills[x.k].id) : ''} · at ${x.v}</small></span></div>`).join('')}</div>` : '';
    const ids = units.some(u => activeFor(s, u, ixlIdx).some(k => s.skills[k].id && (eff(s, k, ixlIdx) == null || eff(s, k, ixlIdx) < t)));
    ixl = `<div class="panel ixl"><div class="ph"><span>IXL still owed <span class="hs">goal: SmartScore ${t} · (your score now)</span></span><span class="keyline">unit bar: <i class="key at"></i> at goal <i class="key st"></i> started</span></div><div class="pbody" data-items>${startHere}${per || '<p>No units assigned yet.</p>'}</div></div>`;
  } else if (s.students.length) ixl = `<div class="panel"><div class="ph">IXL still owed</div><div class="pbody"><p>${ixlRow && ixlRow.status === 'noAccount' ? 'No IXL account.' : `Your IXL skills aren't on this report. Ask ${esc(teacher)} which ones are still owed.`}</p></div></div>`;   // words for the family, not Tally's (review, 3 Nov 2026: "IXL is not linked")
  // ---- tests and quizzes so far: one row each, the score and its percent in columns (Croix, 25 Oct 2026: "make the
  // test assessment box more organized"; it was one run-on line). Focus's order, newest first; not handed in: NHI, 0%.
  /* The Assessments category item by item (Croix, 8 Nov 2026: "why does it say 80% overall but at the top it says ... 60%
     of assessments"). In Focus the IXL columns sit in Assessments with the tests and quizzes; the list showed only tests
     and quizzes, so its figure (80%) was not the category's (60%). Every graded item of the category is listed now, IXL
     included, and the figure in the header is the bar's. */
  const asmtPct = r && r.cats.Assessments && r.cats.Assessments.pct != null ? Math.round(r.cats.Assessments.pct) : null;
  const testsTable = asmts.length ? `<table class="tq"><tbody>${asmts.map(a => { const nhi = a.status[i] === 'missing';
    return `<tr><td>${esc(a.name)}</td><td class="sc">${nhi ? '<b>not handed in</b>' : `${fmtN(a.values[i])}/${fmtN(a.max)}`}</td><td class="pc">${nhi ? '0%' : `${Math.round(a.values[i] / a.max * 100)}%`}</td></tr>`; }).join('')}</tbody></table>` : '<p class="tests">None graded yet.</p>';
  // ---- what would move the grade ----
  // The missing work in one line: each assignment is listed on the back. An IXL column is finished, not turned in: it has
  // its own row (audit: an NHI IXL column was listed twice). The next assessment takes the table's full width (review,
  // 3 Nov 2026: it wrapped into a column a few words wide).
  // (an "IXL and the grade" box with a sentence per IXL column lasted a day; Croix had it removed on 8 Nov 2026: the totals under the steps and the back carry the IXL)
  /* A student with every assessment at full marks has nothing to retake, so the tile says "None needed" rather than
     "Not yet" over IXL still owed (31 Oct 2026: a review Croix passed on; "Not yet" read as a warning to students who
     needed no retake). The IXL owed still shows in its own tile and on the back. */
  const noRetake = !!rt && !tests.some(a => a.status[i] === 'score' && Number(a.values[i]) < a.max);
  /* What a retake waits for, by name (review, 3 Nov 2026: "turn in 2 missing assignments" beside a tile of 4): the work
     to turn in or make up, the IXL skills by unit, and for a student Tally can't see in IXL, a word with the teacher.
     The tile has the short form, without a count that could disagree with the tile beside it. */
  const rtUnits = rt && !rt.noIxl ? [...(rt.short.length && rt.unit ? [{ unit: rt.unit, short: rt.short }] : []), ...(rt.behind || [])] : [];
  const rtWork = rt ? rt.missing.map(n => gb.assignments.find(a => a.name === n)).filter(Boolean) : [];
  const ixlNeed = rtUnits.map((x, k) => `${k ? x.short.length : plural(x.short.length, 'IXL skill')} in ${esc(x.unit.short)}`).join(' and ');   // "15 IXL skills in Unit 2 and 20 in Unit 1"
  const rtNeed = rt && !rt.ok ? (() => { const verb = rtWork.every(madeUp) ? 'make up' : rtWork.some(madeUp) ? 'turn in or make up' : 'turn in';
    const work = rtWork.length > 2 && !missIxl.length ? [`${verb} all ${rtWork.length} missing assignments`]   // the tile's count, when the tile counts the same work
      : [rtWork.some(a => !madeUp(a)) ? `turn in ${names(rtWork.filter(a => !madeUp(a)))}` : '', rtWork.some(madeUp) ? `make up ${names(rtWork.filter(madeUp))}` : ''];
    const parts = [...work, ixlNeed ? `finish ${ixlNeed}` : '', rt.noIxl ? (ixlRow && ixlRow.status === 'noAccount' ? `ask ${esc(teacher)} about IXL` : `ask ${esc(teacher)} to check your IXL`) : ''].filter(Boolean);
    return parts.length > 1 && parts.some(p => / and /.test(p)) ? `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}` : andList(parts); })() : '';
  const rtShort = rt && !rt.ok ? (rt.noIxl && !rtWork.length ? `ask ${esc(teacher)} about IXL first` : `${andList([rtWork.length ? 'missing work' : '', rtUnits.length ? 'IXL' : '', rt.noIxl ? 'IXL' : ''].filter(Boolean))} ${rtWork.length && (rtUnits.length || rt.noIxl) ? 'come' : 'comes'} first`) : '';
  // Tiles in the family's words (review, 3 Nov 2026: "assigned units", "not linked"): the units by name, and a done IXL
  // column that Focus still shows NHI is named, so a 0 here beside an NHI in Focus makes sense.
  const unitWords = (() => { const sh = units.map(u => u.short); const nums = sh.map(x => (/^Unit (\S+)$/.exec(x) || [])[1]); return sh.length > 1 && nums.every(Boolean) ? `Units ${andList(nums)}` : andList(sh); })();
  const scoreboard = `<div class="board">
      <div><small>Missing work</small><b>${owed.length ? owed.length : 'None'}</b>${!owed.length && earned.length ? `<span>${earned.length === 1 ? esc(earned[0].name) : plural(earned.length, 'IXL assignment')} done, not in Focus yet</span>` : ''}</div>
      <div><small>IXL at goal</small><b>${ixlNow != null ? `${ixlNow} / ${units.reduce((n, u) => n + activeFor(s, u, ixlIdx).length, 0)}` : '—'}</b>${ixlNow == null ? `<span>${ixlRow && ixlRow.status === 'noAccount' ? 'no IXL account' : 'not on this report'}</span>` : ''}</div>
      <div class="${rt ? (noRetake ? 'ok' : rt.ok ? 'ok' : 'no') : ''}"><small>Retake a test?</small><b>${rt ? (noRetake ? 'None' : rt.ok ? 'Eligible' : 'Not yet') : '—'}</b></div></div>`;   // label and number (Croix struck the lines under them, 7 Nov 2026); a word only where the number alone would mislead
  /* The page is a form (Croix, 24 Oct 2026, with a mock-up: "see how much the borders and boxes complement the data
     and make it easier to understand"): a title block, grey cards, each section a boxed panel with a header bar, and
     the plan as a box of its own. The header bars are light grey (Croix, 25 Oct 2026: "the bars are dark. We can reduce
     or eliminate the darkness"). */
  const panel = (title, body, cls, attrs) => `<div class="panel ${cls || ''}"${attrs || ''}><div class="ph">${title}</div><div class="pbody">${body}</div></div>`;
  /* Retakes, inside "Do this week" (25 Oct 2026: the separate "Retake this week" box said the same thing as the plan,
     with a different number). Croix's notice stays: eligible students come to HOWL on Wednesday or Thursday and tell
     the teacher they would be with; the days now carry their dates, there is a way to ask for another time, and the
     score to aim for comes first, a full score second. Retakes may be taken more than once, and a 79.5 is an 80, a B
     (Croix, 25 Oct 2026), so a retake is offered while it can still raise the grade. */
  const retakeStep = qp && !qp.top ? qp.plan.find(x => x.kind === 'retake') : null;
  // "Do this week" is the panel's title alone (Croix, 8 Nov 2026: "Get rid of the text after do this week").
  const nextUp = b0 ? NEXT_UP.find(([tt]) => b0.rounded < tt) : null;
  const aimFor = a => { let at = null; if (nextUp) for (let v = Math.ceil((Number(a.values[i]) || 0) * 2) / 2; v <= a.max; v += 0.5) { const gg = gw({ [a.name]: v }); if (gg && gg.rounded >= nextUp[0]) { at = { v, g: gg }; break; } } return { at, full: gw({ [a.name]: a.max }) }; };
  const extra = !retakeStep && better.length ? (() => { const a = better[0].a; const m = aimFor(a); const more = better.slice(1).map(x => x.a);   // the others by name (review, 3 Nov 2026: "1 more assessment" said not which)
    return `<p class="lead">Retake <b>${esc(a.name)}</b>: ${m.at ? `${fmtN(m.at.v)}/${a.max} or better takes your grade to <b>${m.at.g.rounded}% ${m.at.g.letter}</b>; a full score, ${m.full.rounded}% ${m.full.letter}` : `a full score takes your grade to <b>${m.full.rounded}% ${m.full.letter}</b>`}.${more.length ? ` <small>${names(more)} can be retaken too.</small>` : ''}</p>`; })() : '';
  const howlDays = (() => { const mon = new Date(weekOf(localDay(new Date().toISOString())) + 'T12:00:00'); const now = new Date(); now.setHours(12, 0, 0, 0); if (mon.getTime() + 2 * 864e5 < now.getTime()) mon.setDate(mon.getDate() + 7);   // Wednesday gone: next week's
    /* 15 Nov 2026 audit (RPT-09): the first week whose Wednesday and Thursday are both school days (NO_SCHOOL), so a break week is skipped */
    for (let n = 0; n < 8 && ![2, 3].every(d => schoolDay(localDayOf(new Date(mon.getTime() + d * 864e5).toISOString()))); n++) mon.setDate(mon.getDate() + 7);
    if (![2, 3].every(d => schoolDay(localDayOf(new Date(mon.getTime() + d * 864e5).toISOString())))) return null;   /* round 2 (RPT-09): past the last day of school (or no school week found): the notice names no dates */
    return [2, 3].map(d => new Date(mon.getTime() + d * 864e5).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })); })();
  const howl = rt && rt.ok && (retakeStep || better.length) ? `<div class="howl"><p><b>Retakes:</b> you are eligible (${esc(retakeOkWhy(rt))}). Come to ${esc(teacher)}'s room during HOWL on ${howlDays ? `<b>${esc(howlDays[0])}</b> or <b>${esc(howlDays[1])}</b>` : 'a Wednesday or Thursday'}. Tell the teacher whose HOWL you would be in that you are with ${esc(teacher)}, in person or by Focus message. Need another time? Tell ${esc(teacher)}.</p>
      <p class="ticks"><span><span class="box"></span> I told my HOWL teacher</span><span><span class="box"></span> I plan to come Wednesday</span><span><span class="box"></span> I plan to come Thursday</span><span><span class="box"></span> I need another time</span></p></div>` : '';   // the boxes look ahead (Croix, 7 Nov 2026: "I plan to come Wednesday ... like in the future"); only an eligible student's report carries them
  const rtLine = rt && rt.ok && !howl && !noRetake ? `<p class="rt"><b>Retakes:</b> eligible: ${esc(retakeOkWhy(rt))}.</p>` : '';   // "not yet" is the tile's word; its sentence went at Croix's word (7 Nov 2026)
  // ---- tests and quizzes: the overall figure in the header, each one listed ----
  // ---- the back: every missing assignment, then the IXL still owed (Croix, 25 Oct 2026: "move missing assignments and
  // ixls on the back page"). Each assignment has a box and what turning it in does, the biggest first. An IXL column
  // says where its skills are: listed below, in IXL, or done and waiting for Focus (review, 3 Nov 2026: "do the IXL
  // skills, listed below" sat over an empty list). ----
  const listed = a => { const u = gbUnitFor(s0, a); return !!u && units.some(x => x.name === u.name); };
  const ixlTodo = a => ixlIdx == null || !listed(a) ? 'do the skills in IXL' : pend[a.name] ? `${fmtN(pend[a.name])} of ${fmtN(a.max)} points so far: the rest are below` : 'do the skills listed below';
  const frontNames = qp && !qp.top ? qp.plan.filter(x => x.kind === 'nhi' && !isIxl(x.a)).map(x => x.a.name) : [];
  const missRows = owed.map(a => ({ a, isIxl: isIxl(a), res: isIxl(a) ? null : gw({ [a.name]: a.max }) })).sort((x, y) => (y.res ? y.res.pct : -1) - (x.res ? x.res.pct : -1));
  missRows.sort((x, y) => { const fx = frontNames.indexOf(x.a.name), fy = frontNames.indexOf(y.a.name); return (fx < 0 ? 99 : fx) - (fy < 0 ? 99 : fy); });   // the front's steps first, in their order, then the rest by what they do
  const cum = {}; const cumLetter = (() => { let prev = b0 ? b0.letter : null; return g2 => { const show = g2.letter !== prev; prev = g2.letter; return `${g2.rounded}%${show ? ' ' + g2.letter : ''}`; }; })();
  const cumRows = missRows.map(m => { if (m.isIxl) return { ...m, cell: ixlTodo(m.a) }; cum[m.a.name] = m.a.max; const g2 = gw({ ...cum }); return { ...m, cell: g2 && g2.rounded != null ? `<b>${cumLetter(g2)}</b>` : '' }; });
  const onFront = frontNames.filter(n => missRows.some(m => m.a.name === n)).length;
  const doneRows = earned.map(a => `<tr class="done"><td><b>${esc(a.name)}</b> <small>${pend[a.name] != null && pend[a.name] < a.max ? `${fmtN(pend[a.name])} of ${a.max} pts` : `${a.max} pts`}</small></td><td class="r">done in IXL, not in Focus yet</td></tr>`).join('');
  const missPanel = panel(`Missing assignments${owed.length ? ` <span class="hs">${plural(owed.length, 'assignment')} · ${plural(owedPts, 'point')}</span>` : ''}`,
    owed.length ? `<table class="missT"><thead><tr><th></th><th>Assignment</th><th>Was due</th><th class="r">Grade after, in this order</th></tr></thead><tbody data-items>${cumRows.map(m => `<tr><td class="bx"><span class="box"></span></td><td><b>${esc(m.a.name)}</b> <small>${plural(m.a.max, 'point')}${madeUp(m.a) ? ' · make it up' : ''}</small></td><td>${m.a.due ? esc(m.a.due) : ''}</td><td class="r">${m.cell}</td></tr>`).join('')}${doneRows}</tbody></table>`
    : earned.length ? `<p>Nothing to turn in.</p><table><tbody>${doneRows}</tbody></table>` : '<p>None. Every assignment is turned in.</p>', 'miss', ' data-newpage');
  // ---- the plan box: "This week I will" on full lines; the last plan's check only when there was a report before ----
  const lastPlan = '';   // the last plan's done / partly / not yet row went at Croix's word (8 Nov 2026)
  // the plan box points only at what the page has (review, 3 Nov 2026: "Start here" was named on reports without one)
  const pickFrom = startHere ? 'pick a step from "Do this week" or "Start here" on the back' : owed.length || ixlOwedN ? 'pick a step from "Do this week" or the lists on the back' : 'pick a step from "Do this week"';
  /* ---- the next test, under the tests and quizzes (Croix, 25 Oct 2026: "use the space on the front to add in a test
     reminder of when the next scheduled test is"): the course's next test from Settings → Course → Test dates, its
     day and its unit. A name left blank in the dates takes the IXL unit's. (The line on the unit's IXL that sat under
     it went the same day, at his word.) ---- */
  const nt = nextTest(s0.prep, todayISO()); const ntNums = nt ? testUnitNums(nt.unit) : [];
  const ntTitle = nt ? nt.title || (ntNums.length === 1 ? (unitsOf(s).find(u => u.num === ntNums[0]) || {}).title || '' : '') : '';
  /* The unit the course is working in and its standards (Croix, 8 Nov 2026: "put in what unit and standards we are
     currently working in"): the unit's IXL skills mapped to Florida B.E.S.T. benchmark codes through BENCHMARKS. */
  const wiU = unitsOf(s).find(u => u.current);
  const wiCodes = wiU ? [...new Set(wiU.idx.flatMap(k => (BENCHMARKS.skills[(s.skills[k] || {}).id] || [])))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) : [];
  const wiLine = wiU ? `<p class="wiu"><span class="wil">Working in</span> <b>${esc(wiU.short)}</b> ${esc(wiU.title)}${wiCodes.length ? ` <span class="wis">${wiCodes.map(esc).join(' · ')}</span>` : ''}</p>` : '';   // one line inside the Next test box (Croix, 8 Nov 2026: "it doesn't need a separate box")
  const workingPanel = '';
  const nextPanel = nt ? panel('Next test', `<div class="ntrow"><p class="ntd">${esc(testDays(nt))}</p><p class="ntu"><b>${esc(nt.unit)}</b>${ntTitle ? ` ${esc(ntTitle)}` : ''}</p></div>${wiLine}`, 'next') : wiLine ? panel('Working in', wiLine.replace('<span class="wil">Working in</span> ', ''), 'wi') : '';
  /* The signatures: two lines each, no box, at the foot of the front (Croix, 25 Oct 2026: "take the signatures out of
     the box, move it to the bottom, and give more space"). data-bottom: the print layout sets it at the bottom of the
     report's first page. */
  const sigs = `<div class="sigs" data-bottom><p class="talk"><b>Talk about it together:</b> what is going well in math, and what is the first step this week? Questions? Message ${esc(teacher)} in Focus.</p>${[['Student signature', 'Date'], ['Parent or guardian signature', 'Date']].map(([a, d]) => `<div class="sr"><div class="f"><i></i><small>${a}</small></div><div class="f d"><i></i><small>${d}</small></div></div>`).join('')}</div>`;
  return `<section class="rep wk"><div class="head"><div class="title"><div class="course">${esc(s.label)} · ${esc(Q_NAMES[liveQuarter(s0) - 1])}</div><div class="badge">Weekly progress report</div></div><div class="who"><h1>${esc(name)}</h1><div class="meta">${esc(new Date().toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }))} <small>· Focus as of ${esc(fmtDate(localDayOf(gbAt)))}${ixlIdx != null && dataDate(s) ? ` · IXL as of ${esc(fmtDate(dataDate(s)))}` : ''}</small></div></div></div>${since}
    <div class="top"><div class="gradeBox"><div class="gl"><div class="big">${r ? `${r.rounded}%<small>${r.letter}</small>` : '—'}</div></div>${r ? '' : `<p>${anyClosed() && !gb.assignments.length ? `No ${esc(Q_NAMES[currentQuarter() - 1])} grades in Tally yet.` : 'Nothing graded yet this quarter.'}</p>`}
      <div class="cats">${g.cats.map((c, k) => { const x = r && r.cats[c.name]; const pct = x && x.pct != null ? Math.round(x.pct) : null; return `<div class="catbar" title="${x && x.possible ? `${+x.earned.toFixed(1)} of ${x.possible} points` : ''}"><span>${esc(c.name)} <small>${c.w}%${k === 0 ? ' of the grade' : ''}</small></span><span class="cbar"><i style="width:${pct == null ? 0 : Math.max(0, Math.min(100, pct))}%"></i></span><span class="pc">${pct == null ? '—' : pct + '%'}</span></div>`; }).join('')}</div></div><div class="tcol">${scoreboard}${workingPanel}${nextPanel}</div></div>
    ${panel('Do this week', `${doThis}${extra}${howl}${rtLine}`, 'main')}
    ${panel(`Assessments${asmtPct != null ? ` <span class="hs">${asmtPct}%${asmts.some(a => a.status[i] === 'missing') ? ' · not handed in counts as 0' : ''}</span>` : ''}`, testsTable)}
    <div class="pledge"><b>My plan this week</b> <small>${pickFrom}</small><div class="lines"><div class="pl"><span>My goal</span><i></i></div><div class="pl"><span>My first step</span><i></i></div><div class="pl"><span>I will have it done by</span><i></i></div></div>${lastPlan}</div>
    ${sigs}
    ${missPanel}
    ${ixl}
</section>`;
}
// A report that prints is remembered, so the next one can say what moved (grade, missing work, IXL skills).
function logReport(s0, i, ixlRow) {
  const s = openSec(s0); const gb = s.grades; if (!gb) return; const name = gb.students[i]; const r = computeGrade(s, i);
  const units = unitsOf(s).filter(u => u.assigned && u.total && !unitClosed(s, u)); const ixl = ixlRow && ixlRow.ixl != null ? units.reduce((n, u) => n + points(s, u, ixlRow.ixl), 0) : null;
  const gbAt = gb.exportedAt || gb.importedAt || '';
  const entry = { date: localDay(new Date().toISOString()), q: liveQuarter(s0), gb: localDayOf(gb.importedAt) || '', ...(gbAt ? { gbAt } : {}), ix: dataDate(s) || '', grade: r && r.rounded != null ? r.rounded : null, missing: owedWork(s0, s, i, ixlRow && ixlRow.ixl != null ? ixlRow.ixl : null).owed.length, ixl };   // the report's own count of missing work
  // One entry per school week: a reprint or a second look the same week replaces that week's entry and keeps its
  // "back, signed" tick (audit, 25 Oct 2026: reopening a report wiped the tick). A cleared list is not carried over:
  // a report printed after Clear starts the new list.
  s0.reportLog = s0.reportLog || {}; const k = stuKey(s0, name); const wk = weekOf(entry.date); const old = s0.reportLog[k] || [];
  const same = old.filter(e => weekOf(e.date) === wk); const back = same.map(e => e.back).filter(Boolean).pop(); if (back) entry.back = back;
  /* 15 Nov 2026 audit (RPT-01): the entry keeps every day it was printed, so Remove a print of a reprint leaves the week's earlier print */
  const days = [...new Set([...same.flatMap(e => e.printed || [e.date]), entry.date])].sort(); if (days.length > 1) entry.printed = days;
  const list = old.filter(e => weekOf(e.date) !== wk); list.push(entry); list.sort((a, b) => a.date.localeCompare(b.date)); s0.reportLog[k] = list.slice(-12);
}
/* Two-sided printing (Croix, 25 Oct 2026: "I do print 2 sided"). Chrome ignores `break-before: right`, so a print page
   lays itself out when it opens: each report's blocks go into page-sized boxes (a long IXL list or checklist splits
   between rows, its header carried over and marked "continued"), and a report that ends on a front gets a blank back,
   so the next student starts on a new sheet and no sheet goes home with two students on it. What is laid out is what
   prints: every box is shorter than the printable page. Backs mirror the margin, so the punch holes stay clear on both
   sides. One-sided printing (the box in Print unticked) lays out the same pages, with no blank backs and the punch
   margin on the left of every page: the signatures sit at the foot of the front either way (25 Oct 2026). */
const PAGE_H = 940;   // px: a Letter page less its .45in top and bottom margins is 969.6 px tall; the rest is slack
const duplexOn = () => state.settings.duplex !== false;
const PAGED_CSS = `@page{size:letter;margin:.45in .45in .45in 1in}
body.paged{margin:0!important}.paged [data-newpage]{break-before:auto!important;page-break-before:auto!important}.paged>section{padding:0!important;margin:0!important;break-after:auto!important;page-break-after:auto!important}
.paged .page{box-sizing:content-box;width:676.8px;height:${PAGE_H}px;overflow:hidden;position:relative}
.panel.ixl.cont>.ph .hs,.panel.ixl.cont .keyline{display:none}.panel.ixl.cont>.ph:after{content:" (continued)";text-transform:none;letter-spacing:0;font-weight:normal}.u.cont>.uh>span:first-child:after{content:" (continued)";font-weight:normal;color:#444}
@media screen{body.paged{background:#d6d6d6;padding:10px 0 70px}.paged .page{background:#fff;margin:14px auto;padding:.45in .45in calc(.45in + ${(969.6 - PAGE_H).toFixed(1)}px) 1in;box-shadow:0 1px 5px rgba(0,0,0,.3)}.paged .page.blank:before{content:"Back of the sheet: blank";position:absolute;top:46%;left:0;right:0;text-align:center;color:#aaa;font-size:10pt}}
.paged .page.blank:after{content:"This side is left blank so the next page starts on a new sheet.";position:absolute;bottom:0;left:0;right:0;text-align:center;color:#999;font-size:7pt}
@media print{.paged .page{break-after:page;page-break-after:always}.paged .page.last{break-after:auto;page-break-after:auto}}
.paged:not([data-paged])>section{visibility:hidden}@media screen{.paged:not([data-paged]):before{content:"Laying out the pages…";position:fixed;top:40%;left:0;right:0;text-align:center;font-size:12pt;color:#555}}`;
const DUPLEX_CSS = `@page :left{margin:.45in 1in .45in .45in}@media screen{.duplex .page.back{padding-left:.45in;padding-right:1in}}`;   // the back's mirrored punch margin
const PAGER_JS = `(function(){
var B=document.body,doPrint=window.print.bind(window),ready=null;
window.print=function(){var go=function(){doPrint()};(ready||Promise.resolve()).then(go,go)};   /* Print waits for the layout */
function mk(c){var d=document.createElement('div');d.className=c;return d}
function over(p){return p.scrollHeight>p.clientHeight+1}
function box(e){return e.nodeType!==1?null:e.hasAttribute('data-items')?e:e.querySelector('[data-items]')}
function items(c){return [].filter.call(c.children,function(x){return !x.hasAttribute('data-keep')})}
function split(el,parent,page){var c=box(el);if(!c||!items(c).length)return null;
var cp=el.cloneNode(true),cc=box(cp);items(cc).forEach(function(x){cc.removeChild(x)});
parent.appendChild(cp);if(over(page)){parent.removeChild(cp);return null}
var n=0;while(items(c).length){var it=items(c)[0],nx=it.nextSibling;cc.appendChild(it);if(!over(page)){n++;continue}
cc.removeChild(it);c.insertBefore(it,nx);if(box(it)){var r=split(it,cc,page);if(r){n++;if(!r.rest)c.removeChild(it)}}break}
if(!n){parent.removeChild(cp);return null}
if(items(c).length){[].slice.call(c.children).forEach(function(x){if(x.hasAttribute('data-keep'))c.removeChild(x)});el.classList.add('cont');return {rest:el}}return {rest:null}}   /* 15 Nov 2026 audit (RPT-06): a [data-keep] block (Start here) prints with the first part only, not again on each continued page */
/* [data-bottom] (the signatures) sits at the foot of the section's first page: its height is kept free there while
   the rest is laid out, then it goes in last and is pushed down to the bottom edge. [data-newpage] starts the back: a
   new page, unless the front has already run onto one. */
function layout(sec){var bl=[].slice.call(sec.children),pages=[],p,bot=null;bl.forEach(function(b){sec.removeChild(b)});
bl=bl.filter(function(b){if(!bot&&b.hasAttribute('data-bottom')){bot=b;return false}return true});
function next(){p=mk('page');sec.appendChild(p);pages.push(p)}next();var first=p;
if(bot){first.appendChild(bot);var bh=Math.ceil(bot.getBoundingClientRect().height);first.removeChild(bot);first.style.height=Math.max(0,${PAGE_H}-bh)+'px'}
bl.forEach(function(b){if(b.hasAttribute('data-newpage')&&p.children.length&&pages.length<2)next();var rest=b,g=0;while(rest&&g++<500){p.appendChild(rest);if(!over(p)){rest=null;break}
p.removeChild(rest);var r=split(rest,p,p);if(r){rest=r.rest;if(rest)next();continue}
if(!p.children.length){p.appendChild(rest);rest=null;break}next()}});
if(bot){first.style.height='';first.appendChild(bot);if(over(first)){first.removeChild(bot);if(pages.length<2)next();pages[1].insertBefore(bot,pages[1].firstChild)}
else{var gap=Math.floor(first.getBoundingClientRect().top+(parseFloat(getComputedStyle(first).paddingTop)||0)+${PAGE_H}-bot.getBoundingClientRect().bottom)-2;
if(gap>0){bot.style.position='relative';bot.style.top=gap+'px';if(over(first)){bot.style.position='';bot.style.top=''}}}}
return pages}
function run(){if(B.getAttribute('data-paged'))return;
var secs=[].slice.call(document.querySelectorAll('body>section')),keep=secs.map(function(s){return s.cloneNode(true)}),dup=B.classList.contains('duplex');
try{secs.forEach(function(s,i){var pg=layout(s);if(dup&&pg.length%2&&i<secs.length-1)s.appendChild(mk('page blank'))});
var all=document.querySelectorAll('.page');[].forEach.call(all,function(x,k){if(dup&&k%2)x.classList.add('back')});if(all.length)all[all.length-1].classList.add('last')}
catch(e){secs.forEach(function(s,i){s.parentNode.replaceChild(keep[i],s)});B.classList.remove('paged','duplex');var h=document.querySelector('.bar .hint');if(h)h.textContent=/class/.test(h.textContent)?'Print one-sided so no sheet holds two classes.':'Print one-sided so no sheet holds two students.';if(window.console)console.error(e)}   /* the browser's own page breaks, rather than a half-laid page */
B.setAttribute('data-paged','1')}
ready=window.__paged=(document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve()).then(run,run);
})();`;
// The report window's Print button, with the one thing to set in the print dialog for a batch: two-sided when the
// pages were laid out for it, one-sided otherwise (two-sided would put the next student on the back of a sheet).
const printBar = (n, what = 'student') => `<div class="bar">${n > 1 ? `<span class="hint">${duplexOn() ? `Print two-sided: each ${what} starts on a new sheet.` : `Print one-sided so no sheet holds two ${what === 'class' ? 'classes' : 'students'}.`}</span>` : ''}<button onclick="window.print()">Print</button></div>`;
// A whole print page: its styles, the Print bar and the layout script; two-sided adds the blank backs and mirrored margins.
function printDoc(title, css, body, n, what) {
  const dup = duplexOn();
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${printFontCss()}</style><style>${css}${PAGED_CSS}${dup ? DUPLEX_CSS : ''}</style></head><body class="paged${dup ? ' duplex' : ''}">${printBar(n, what)}${body}<script>${PAGER_JS}<\/script></body></html>`;
}
// One student's section, or a plain line in its place: one student's odd data never blanks the whole batch.
function safeSection(make, name, failed) { try { return make(); } catch (e) { console.error(e); failed.push(name); return `<section class="rep"><h1>${esc(name)}</h1><p>Tally could not make this report.</p></section>`; } }
function printStudentReports(s, indices, title) { printWeekly([{ s, indices }], title); }
/* A batch is one or more classes, each its students then its "Reports out and back" page (Croix, 25 Oct 2026: "a way
   to print all classes in one go"). Every class's exports are checked before printing. */
function printWeekly(groups, title) {
  groups = groups.filter(g => g.s && g.s.grades && g.indices.length); const n = groups.reduce((a, g) => a + g.indices.length, 0); if (!n) return;
  const failed = [], made = [];
  const body = groups.map(g => { const rows = gbRows(g.s);
    return g.indices.map(i => { const k = failed.length; const h = safeSection(() => studentReportSection(g.s, i, rows[i]), g.s.grades.students[i], failed); if (failed.length === k) made.push([g.s, i, rows[i]]); return h; }).join('')
      + (n > 1 ? safeSection(() => returnChecklist(g.s, g.indices), 'Reports out and back', failed) : ''); }).join('');
  const html = printDoc(title, REPORT_CSS, body, n);
  const go = () => { made.forEach(([s, i, row]) => logReport(s, i, row)); save(); openPrint(html, (n === 1 ? 'Student-report' : title.replace(/[^\w-]+/g, '_')) + '.html', n === 1); if (view.mode === 'reports') render();   // the Reports page's signed-reports list shows the print at once   // one student's report: a file name without the name; the log is written only for a report that opens
    if (failed.length) toast(`${plural(failed.length, 'report')} could not be made: ${failed.slice(0, 3).map(x => esc(shown(x))).join('; ')}${failed.length > 3 ? '…' : ''}.`, true, 6000); };
  const old = groups.length === 1 ? staleExports(groups[0].s, groups[0].indices) : staleAcross(groups);
  const why = [...old, ...(state.settings.hideNames ? [`names are hidden, but the ${n === 1 ? 'report opens with the student\'s full name and grades' : 'reports open with every student\'s full name and grades'} on screen`] : [])];   // projected: say so first (audit)
  const lines = [why.length ? `${why.join('; ')}.${old.length ? ' A weekly report wants today\'s numbers.' : ''}` : '', ...reportGaps(groups)].filter(Boolean);
  if (lines.length) { ask(`Before printing: ${lines.join(' ')} Print anyway?`, 'Print anyway').then(ok => { if (ok) go(); }); return; }
  go();
}
/* Two gaps worth fixing before printing (review of 3 Nov 2026), said after the exports: students whose IXL points Focus
   doesn't have yet (their reports count them as going in at the next grade update), and students not matched to an IXL
   account (their reports can't list IXL skills; "No IXL account" on the roster is an answer, not a gap). */
function reportGaps(groups) {
  const behind = [], unlinked = [];
  groups.forEach(g => { const rows = gbRows(g.s); const o = openSec(g.s);
    g.indices.forEach(i => { const row = rows[i], nm = g.s.grades.students[i];
      if (row && row.ixl != null) { const r = computeGrade(o, i); if (r && r.rounded != null && pendingCopies(g.s, o, i, row.ixl).length) behind.push(nm); }
      else if (g.s.students.length && !(row && row.status === 'noAccount')) unlinked.push(nm); }); });
  const who = xs => { const nm = xs.map(x => state.settings.hideNames ? mask(x) : niceName(x)); return nm.length > 3 ? `${nm.slice(0, 3).join(', ')} and ${nm.length - 3} more` : andList(nm); };
  return [behind.length ? (behind.length === 1 ? `${who(behind)}'s IXL points aren't all in Focus yet, so the report counts them as going in at the next grade update.` : `${behind.length} students' IXL points aren't all in Focus yet (${who(behind)}), so their reports count them as going in at the next grade update.`) : '',
    unlinked.length ? (unlinked.length === 1 ? `${who(unlinked)} isn't matched to an IXL account, so the report can't list IXL skills.` : `${unlinked.length} students aren't matched to an IXL account (${who(unlinked)}), so their reports can't list IXL skills.`) : ''].filter(Boolean);
}
// Several classes' old exports, said once each: "the IXL export is from Oct 20, 5 days ago (every class)".
function staleAcross(groups) {
  const by = new Map(); groups.forEach(g => staleExports(g.s, g.indices).forEach(m => { if (!by.has(m)) by.set(m, []); by.get(m).push(g.s.label); }));
  return [...by].map(([m, labels]) => `${m} (${labels.length === groups.length ? 'every class' : labels.join(', ')})`);
}
/* Croix (24 Oct 2026): "remind me to update if it's been too long before generating the weekly report", then "tighter.
   Like Monday morning print should have a Monday morning grade and ixl updates": a weekly report wants today's Focus
   gradebook and today's IXL export, so anything older is named before printing. */
function staleExports(s0, indices) {
  const s = openSec(s0); const gb = s.grades; const out = [];
  const when = d => { const n = ageDays(d); return n === 1 ? 'yesterday' : `${fmtDate(d)}, ${plural(n, 'day')} ago`; };
  const gbDay = localDayOf(gb.exportedAt || gb.importedAt) || '', ixDay = dataDate(s) || '';   // the day Focus wrote the file: Friday's export imported on Monday is Friday's numbers
  if (gbDay && ageDays(gbDay) > 0) out.push(`the Focus gradebook in Tally is from ${when(gbDay)}`);
  if (s.students.length && ixDay && ageDays(ixDay) > 0) out.push(`the IXL export is from ${when(ixDay)}`);
  return out;
}
// The last page of a batch: the teacher's list for holding students to getting the report signed and back (Croix,
// 24 Oct 2026: "a checklist or something as a separate page at the end of the print so that I can hold them
// responsible for getting their progress report signed by parent and turned back in to me").
function returnChecklist(s0, indices) {
  const s = openSec(s0); const gb = s.grades; const today = new Date().toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }); const ix = gbRows(s0);
  const rows = indices.map((i, n) => { const r = computeGrade(s, i); const miss = owedWork(s0, s, i, ix[i] && ix[i].ixl != null ? ix[i].ixl : null).owed.length;   // the count each report shows
    return `<tr><td class="r">${n + 1}</td><td>${esc(gb.students[i])}</td><td class="r">${r && r.rounded != null ? `${r.rounded}% ${r.letter}` : '—'}</td><td class="r">${miss || ''}</td><td class="c"><span class="box"></span></td><td class="c"><span class="box"></span></td><td class="w"></td><td class="w"></td></tr>`; }).join('');
  return `<section class="rep wk teach"><div class="head"><div class="title"><div class="course">${esc(s.label)} · ${esc(Q_NAMES[liveQuarter(s0) - 1])}</div><div class="badge">Reports out and back</div></div><div class="who"><h1>${plural(indices.length, 'report')} handed out ${esc(today)}</h1><div class="meta">Tick when each report goes home and again when it comes back signed. Keep this page.</div></div></div>
    <table class="ret"><thead><tr><th></th><th>Student</th><th class="r">Grade</th><th class="r">Missing</th><th class="c">Handed out</th><th class="c">Back, signed</th><th>Date back</th><th>Note</th></tr></thead><tbody data-items>${rows}</tbody></table></section>`;
}
function printStudentCard(s, i) { printStudentReports(s, [i], `${s.grades.students[i]}: report`); }
/* Everything a class prints, in one place (Croix, 24 Oct 2026: batches "by class … as well as by class average, so if
   I only wanted to print reports for my c, d, and f students"; then "take a critical look at the way to pull up
   reports"): the Print button on the class bar opens it. One page per student (pick who, then weekly or FAST), and
   the IXL still-owed slips and lists. The student page prints one student's report on its own. Croix, 25 Oct 2026:
   "I do print 2 sided. I'd also like a way to print all classes in one go": the menu covers this class or every
   class (each class's reports, then its checklist), and remembers two-sided printing (on unless he unticks it). */
var reportWho = { mode: 'all', letters: ['C', 'D', 'F'], scope: 'class' };
const printClasses = () => state.order.map(k => state.sections[k]).filter(x => x && !x.board && !x.placeholder);
/* Phase 4 of the navigation redesign (7 Nov 2026): Reports is a tab of the class, and of All classes, not a dialog. The
   page holds what the Print dialog offered, the signed-reports list beside it, and the saved pages. openPrintMenu and
   openReturns keep their names: every button that opened the dialogs now opens the page. `all`: true lands on All
   classes › Reports; false on this class's, printing this class; undefined keeps the scope last used. */
function openPrintMenu(s, all) {
  const many = printClasses().length > 1; if (!many) reportWho.scope = 'class'; else if (all != null) reportWho.scope = all ? 'all' : 'class';
  if (s && state.sections[s.key]) state.active = s.key;
  view = { mode: 'reports', unit: null, all: !!all && many }; noticesOpen = false; render();
}
var retEditing = null;   // the Reports page's signed-reports table: the student whose home contact is being edited in place
function openReturns(s, editing) {
  const gb = s.grades; if (!gb) { toast(Object.keys(s.reportLog || {}).length ? 'This class has no Focus gradebook right now. Import it to see who has a report out.' : 'No gradebook yet, so no reports have been printed for this class.', true); return; }
  retEditing = editing || null; openPrintMenu(s, false);
}
function renderReportsPage() {
  const s = state.sections[state.active]; const classes = printClasses(); const many = classes.length > 1;
  const allPage = !!view.all && many; if (!many) reportWho.scope = 'class'; if (allPage) reportWho.scope = 'all';
  const allMode = reportWho.scope === 'all'; const secs = allMode ? classes : [s];
  const open = sec => unitsOf(sec).filter(u => u.assigned && u.total && !unitClosed(sec, u));
  const info = secs.map(sec => { const gb = sec.grades; if (!gb || !hasOpenGrades(sec)) return { sec, have: false };
    const rows = gbRows(sec); const og = openSec(sec); const us = open(sec);
    return { sec, have: true, n: gb.students.length,
      owes: gb.students.map((_, i) => owedWork(sec, og, i, rows[i] && rows[i].ixl != null ? rows[i].ixl : null).owed.length > 0 || !!(rows[i] && rows[i].ixl != null && us.some(u => points(sec, u, rows[i].ixl) < totalFor(sec, u, rows[i].ixl)))),   // missing work as the reports count it
      letterOf: gb.students.map((_, i) => { const r = computeGrade(og, i); return r && r.rounded != null ? r.letter : '—'; }),
      hasFast: gb.students.map(nm => testHistory(sec, nm).some(h => /FAST/i.test(h.test) && h.scale != null)) }; });
  const graded = info.filter(x => x.have); const sum = f => graded.reduce((n, x) => n + f(x), 0);
  const LETTERS = ['A', 'B', 'C', 'D', 'F', '—'];
  const pick = x => x.letterOf.map((_, i) => i).filter(i => reportWho.mode === 'all' || (reportWho.mode === 'owes' ? x.owes[i] : reportWho.letters.includes(x.letterOf[i])));
  const q = Q_NAMES[currentQuarter() - 1];
  const scope = many && !allPage ? `<div class="seg rpScope" id="rpScope" role="group" aria-label="Print for"><button data-scope="class" aria-pressed="${!allMode}">${esc(s.label)}</button><button data-scope="all" aria-pressed="${allMode}">All classes <small>${classes.length}</small></button></div>` : '';
  const perStudent = graded.length ? `<div class="field"><div class="seg" id="rpWho" role="group" aria-label="Which students"><button data-who="all" aria-pressed="${reportWho.mode === 'all'}">Everyone <small>${sum(x => x.n)}</small></button><button data-who="owes" aria-pressed="${reportWho.mode === 'owes'}">Owe work <small>${sum(x => x.owes.filter(Boolean).length)}</small></button><button data-who="letters" aria-pressed="${reportWho.mode === 'letters'}">By grade</button></div>
      <div class="rpLetters ${reportWho.mode === 'letters' ? '' : 'hidden'}">${LETTERS.map(L => `<button class="chip ${reportWho.letters.includes(L) ? 'on' : ''}" data-letter="${L}" aria-pressed="${reportWho.letters.includes(L)}">${L === '—' ? 'No grade yet' : L} <small>${sum(x => x.letterOf.filter(y => y === L).length)}</small></button>`).join('')}</div></div>
      <div class="rp-actions col"><button class="pill" id="rpWeekly">Weekly report <small></small></button><button class="pill pale" id="rpFast">FAST report <small></small></button></div>${allMode && graded.length < secs.length ? `<p class="ghint">${plural(secs.length - graded.length, 'class')} without ${esc(q)} grades in Tally ${secs.length - graded.length === 1 ? 'is' : 'are'} left out.</p>` : ''}`
    : `<p class="ghint">${allMode ? `No class has ${esc(q)} grades in Tally yet.` : s.grades ? `No ${esc(q)} grades in Tally yet: weekly and FAST reports start with the first ${esc(q)} gradebook.` : 'Import this class\'s Focus gradebook first: the weekly and FAST reports need the grade.'}</p>`;
  const owedSecs = secs.filter(x => x.students && x.students.length);
  const owed = owedSecs.length ? `<div class="rp-actions col">
        <button class="pill pale" data-owed="slips">Slips to hand out <small>one page per student · full names</small></button>
        <button class="pill pale" data-owed="initials">${allMode ? 'A list per class' : 'One list'}, initials <small>safe to post or project</small></button>
        <button class="pill pale" data-owed="names">${allMode ? 'A list per class' : 'One list'}, full names <small>for you or a co-teacher</small></button></div>` : `<p class="ghint">${allMode ? 'No IXL exports yet.' : 'No IXL export for this class yet.'}</p>`;
  const wrap = $('#gridwrap');
  wrap.innerHTML = `<div class="rpage">
    <section class="gsec rpPrint" id="rpPrint" aria-labelledby="rpTitle"><div class="rphead"><h3 id="rpTitle">Print · ${allMode ? 'All classes' : esc(s.label)}</h3>${scope}</div>
      <h4 class="subh">One report per student</h4>${perStudent}
      <h4 class="subh">IXL still owed</h4>${owed}
      <label class="rpDuplex"><input type="checkbox" id="rpDuplex" ${duplexOn() ? 'checked' : ''}> Two-sided printing</label></section>
    <section class="gsec rpBack" id="rpBack">${allPage ? returnsAllHtml(classes) : returnsHtml(s, retEditing)}</section>
    <section class="gsec rpMore" id="rpMore"><h3>Also</h3><div class="rp-actions col">${allPage ? '' : '<button class="pill pale" id="rpDigest">What changed this week <small>grades, missing work and IXL since the previous import</small></button>'}<button class="pill pale" id="rpBoard">Board save <small>what the Race and Data Lab draw, no names</small></button><button class="pill pale" id="rpRace">Save the Race page</button><button class="pill pale" id="rpLab">Save the Data Lab page</button></div></section>
  </div>`;
  const root = $('#rpPrint');
  root.querySelectorAll('[data-scope]').forEach(b => b.onclick = () => { if (reportWho.scope === b.dataset.scope) return; reportWho.scope = b.dataset.scope; render(); });
  $('#rpDuplex').onchange = e => { state.settings.duplex = e.target.checked; save(); };
  root.querySelectorAll('[data-owed]').forEach(b => b.onclick = () => printStillOwed(owedSecs, b.dataset.owed));
  const dg = $('#rpDigest'); if (dg) dg.onclick = () => openDigest(s); $('#rpBoard').onclick = () => saveBoardFile(); $('#rpRace').onclick = () => downloadLeaderboard('race'); $('#rpLab').onclick = () => downloadLeaderboard('lab');
  if (allPage) wireReturnsAll(); else wireReturns(s);
  if (!graded.length) return;
  const where = allMode ? 'All classes' : s.label;
  const refresh = () => { const n = sum(x => pick(x).length), f = sum(x => pick(x).filter(i => x.hasFast[i]).length);
    $('#rpWho').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.who === reportWho.mode))); $('.rpLetters').classList.toggle('hidden', reportWho.mode !== 'letters');
    root.querySelectorAll('[data-letter]').forEach(b => { const on = reportWho.letters.includes(b.dataset.letter); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    $('#rpWeekly').disabled = !n; $('#rpWeekly small').textContent = `${plural(n, 'student')}${allMode ? `, ${plural(graded.filter(x => pick(x).length).length, 'class')}` : ''} · grade, this week's steps, missing work and IXL, pledge`; $('#rpFast').disabled = !f; $('#rpFast small').textContent = f ? `${plural(f, 'student')}${f < n ? ' with FAST results' : ''} · levels, targets, goal box` : 'no FAST results among them'; };
  $('#rpWho').querySelectorAll('button').forEach(b => b.onclick = () => { reportWho.mode = b.dataset.who; refresh(); });
  root.querySelectorAll('[data-letter]').forEach(b => b.onclick = () => { const L = b.dataset.letter; reportWho.letters = reportWho.letters.includes(L) ? reportWho.letters.filter(x => x !== L) : [...reportWho.letters, L]; refresh(); });
  const whoWord = () => reportWho.mode === 'all' ? '' : reportWho.mode === 'owes' ? ' (owe work)' : ` (${reportWho.letters.map(L => L === '—' ? 'no grade yet' : L).join(', ')})`;
  $('#rpWeekly').onclick = () => { const groups = graded.map(x => ({ s: x.sec, indices: pick(x) })); printWeekly(groups, `Student reports: ${where}${whoWord()}`); };
  $('#rpFast').onclick = () => { const groups = graded.map(x => ({ sec: x.sec, names: pick(x).filter(i => x.hasFast[i]).map(i => x.sec.grades.students[i]) })); printFast(groups, `FAST reports: ${where}${whoWord()}`); };
  refresh();
}
const openStudentReports = openPrintMenu;

// Asked at import for new assignments the Focus fit couldn't prove. One dropdown per assignment, already on Tally's
// guess; only a row you change becomes yours (locked); the rest are checked ('ok'), still free for a later Focus export
// to prove. "Decide later" leaves them unchecked. Round 7 (Croix, 23 Oct): rows of pills took stray taps, and Apply
// locked every row at once.
function askCategories(sec, names, fit) {
  const g = gradingFor(sec.prep); const course = courseWord(sec.prep);
  return new Promise(resolve => {
    const m = $('#modal'); m.classList.remove('hidden');
    const why = fit && fit.exact ? 'Focus\'s grades proved every other assignment. These fit more than one category without changing anyone\'s grade.' : sec.grades.overall ? 'Tally couldn\'t prove these from the Focus Grade column, so it guessed from the names.' : 'This export has no Grade column, so these are guesses from the names.';
    m.innerHTML = `<div class="panel narrow"><header><h2>Check ${names.length === 1 ? 'this category' : `${names.length} categories`}</h2><button id="mClose" aria-label="Close">×</button></header>
      <div class="body one"><p>${why} Change only the ones that are wrong.</p>
        <table class="checkTable askcat"><tbody>${names.map((n, k) => `<tr data-row="${k}"><td>${esc(n)}</td><td><select data-ask="${k}" aria-label="Category for ${esc(n)}">${g.cats.map(c => `<option ${g.map[n] === c.name ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table>
        <p class="ghint" id="askSum">Every ${esc(course)} class uses these.</p>
        <div class="rp-actions"><button class="pill" id="askApply">Save</button><button class="pill pale" id="mCancel">Decide later</button></div></div></div>`;
    const done = () => { m.classList.add('hidden'); m.innerHTML = ''; resolve(); };
    m._cancel = done; $('#mClose').onclick = done; $('#mCancel').onclick = done; m.onclick = e => { if (e.target === m) done(); };
    const changed = () => [...m.querySelectorAll('[data-ask]')].filter(sel => sel.value !== g.map[names[Number(sel.dataset.ask)]]);
    const mark = () => { m.querySelectorAll('[data-row]').forEach(tr => tr.classList.remove('changed')); const ch = changed(); ch.forEach(sel => sel.closest('tr').classList.add('changed'));
      $('#askSum').textContent = ch.length ? `${ch.length} changed. Saving changes ${ch.length === 1 ? 'it' : 'them'} in every ${course} class.` : `Every ${course} class uses these.`; $('#askApply').textContent = ch.length ? `Save ${ch.length} ${ch.length === 1 ? 'change' : 'changes'}` : 'Looks right'; };
    m.querySelectorAll('[data-ask]').forEach(sel => sel.onchange = mark); mark();
    $('#askApply').onclick = () => { const ch = new Set(changed().map(sel => { const n = names[Number(sel.dataset.ask)]; g.map[n] = sel.value; g.how[n] = 'user'; return n; }));
      names.forEach(n => { if (!ch.has(n) && g.map[n] && (!g.how[n] || g.how[n] === 'guess')) g.how[n] = 'ok'; }); done(); };
  });
}

// Category weights editor (from the Grades bar).
function openWeights(sec) {
  const g = gradingFor(sec.prep);
  const m = $('#modal'); m.classList.remove('hidden');
  m.innerHTML = `<div class="panel narrow"><header><h2>Category weights · ${sec.prep === 'acc' ? 'accelerated' : 'on-level'}</h2><button id="mClose" aria-label="Close">×</button></header>
    <div class="body one"><p>As set in Focus. Applies to every ${sec.prep === 'acc' ? 'accelerated' : 'on-level'} class.</p>
      ${g.cats.map((c, k) => `<div class="field row2"><label>${esc(c.name)}</label><input type="number" data-w="${k}" value="${c.w}" min="0" max="100" style="width:90px"> <span>%</span></div>`).join('')}
      <p class="ghint" id="wsum"></p>
      <div class="rp-actions"><button class="pill" id="wSave">Save</button><button class="pill pale" id="mCancel">Cancel</button></div></div></div>`;
  const close = () => { m.classList.add('hidden'); m.innerHTML = ''; };
  m._cancel = close; $('#mClose').onclick = close; $('#mCancel').onclick = close; m.onclick = e => { if (e.target === m) close(); };
  const sum = () => { const t = [...m.querySelectorAll('[data-w]')].reduce((a, el) => a + (Number(el.value) || 0), 0); $('#wsum').textContent = t === 100 ? 'Adds up to 100.' : `Adds up to ${t}: Focus weights normally total 100.`; };
  m.querySelectorAll('[data-w]').forEach(el => el.oninput = sum); sum();
  $('#wSave').onclick = () => { m.querySelectorAll('[data-w]').forEach(el => { g.cats[Number(el.dataset.w)].w = Math.max(0, Number(el.value) || 0); }); state.order.map(k => state.sections[k]).filter(x => x.prep === sec.prep && x.grades).forEach(gradeSnapshot); save(); close(); render(); };
}
