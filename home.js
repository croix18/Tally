/* ---------- home.js — the Overview: one card per class, what needs attention, and the teacher charts ----------
   Spliced into app.js's closure. view.mode === 'home' renders here instead of the grid. */
function gradeSummary(sec0) {
  if (!sec0.grades) return null;
  // Only the open quarter counts here: a closed quarter's missing work and grades don't raise anything.
  const sec = openSec(sec0);
  const lastQ = [4, 3, 2, 1].find(n => qClosed(n) && sec0.qArchive && sec0.qArchive[n]); const qFinal = lastQ ? { q: lastQ, avg: mean(sec0.qArchive[lastQ].final) } : null;
  if (!sec.grades.assignments.length) return { waiting: true, q: currentQuarter(), qFinal, avg: null, prevAvg: null, prevDate: null, letters: { A: 0, B: 0, C: 0, D: 0, F: 0 }, missing: 0, missingStudents: 0, sliding: 0, fit: null, date: localDayOf(sec0.grades.importedAt) };
  const gs = gradeAll(sec); const prev = prevGradeSnap(sec); const letters = { A: 0, B: 0, C: 0, D: 0, F: 0 }; gs.forEach(r => { if (r && r.letter) letters[r.letter]++; });
  const avg = classAverage(sec); const pv = prev ? prev.grade.filter(v => v != null) : []; const prevAvg = pv.length ? pv.reduce((a, b) => a + b, 0) / pv.length : null;
  const prevIdx = prev ? new Map(prev.students.map((n, i) => [n, i])) : null; let sliding = 0, missingStudents = 0;
  sec.grades.students.forEach((name, i) => { const r = gs[i]; const miss = sec.grades.assignments.filter(a => a.status && a.status[i] === 'missing').length; if (miss) missingStudents++;
    if (prevIdx && prevIdx.has(name)) { const j = prevIdx.get(name); const d = r && r.rounded != null && prev.grade[j] != null ? r.rounded - prev.grade[j] : null; if ((d != null && d <= -3) || miss > (prev.missing[j] || 0)) sliding++; } });
  const ruled = prev ? null : gradeRulesChanged(sec);   // an earlier import graded under other settings: nothing to compare (15 Nov 2026 audit, GRD-04)
  return { avg, prevAvg, prevDate: prev ? prev.date : null, ruledDate: ruled ? ruled.date : null, letters, missing: sec.grades.assignments.reduce((a, x) => a + x.missing, 0), missingStudents, sliding, fit: sec === sec0 ? fitCategories(sec) : null, date: localDayOf(sec.grades.importedAt), qFinal };
}
// Reminders dismissed by hand: key → the day (the newest 100 kept).
function cleanDismissed(d) { const out = {}; if (d && typeof d === 'object' && !Array.isArray(d)) Object.keys(d).filter(k => SAFE_KEY(k) && k.length <= 200 && typeof d[k] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d[k])).sort((a, b) => d[b].localeCompare(d[a])).slice(0, 100).forEach(k => out[k] = d[k]); return out; }
// A short fingerprint of a text (the students a dismissed reminder was about), so no name is kept in the key.
const hashStr = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
// Everything a class could need a look at, one line each, in priority order.
function attentionItems(sec) {
  if (attCache.has(sec.key)) return attCache.get(sec.key);
  // Each item: `text` (one line, the Overview's), and for the class's own inbox `detail` (the fuller sentence, names when
  // they show) and `act` (the button that fixes it: roster, import, gbroster). The same list everywhere (7 Nov 2026).
  const out = []; attCache.set(sec.key, out); const rows = buildRows(sec); const rs = rosterState(sec); const H = state.settings.hideNames;
  const names = arr => H || !arr.length ? '' : ': ' + arr.join('; ');
  if (sec.pool && sec.awaitingPool) out.push({ level: 'warn', text: `waiting for the ${sec.prep === 'acc' ? 'accelerated' : 'on-level'} IXL export`, go: 'import', shared: true, act: 'import', detail: `This class was made from its Focus gradebook; import the course-wide IXL Score Grid and its ${plural(parseRosterText(sec.roster).length, 'student')} will be matched from it.` });
  if (sec.placeholder) out.push({ level: 'warn', text: 'IXL export has no student names', go: 'grid', detail: 'This export had no student names in its header row, so Copy is disabled. Re-export from IXL with names included.' });
  else if (sec.allBlank) out.push({ level: 'warn', text: 'the IXL export has no scores in it', go: 'grid', detail: 'Every cell is empty. If IXL shows scores for this class, the file may be in a format Tally doesn\'t recognize; try the .csv export.' });
  if (!rs.hasText && !rs.count && !sec.skipRoster && !(sec.pool && sec.awaitingPool)) out.push({ level: 'warn', text: 'no roster yet', go: 'grid', act: 'roster', detail: sec.pool ? 'Import this period\'s Focus gradebook or paste the roster; Tally picks the class out of the course-wide IXL export by name.' : 'Rows are in IXL order, which is probably not Focus order. Paste the roster from Focus and the rows follow it.' });
  else if (!rs.count && sec.skipRoster && !sec.pool) out.push({ level: 'info', text: 'no roster: rows are sorted by last name', go: 'grid', act: 'roster', detail: 'Copy includes names so you can check the order.' });
  const ro = rows.filter(r => r.status === 'rosterOnly'), am = rows.filter(r => r.status === 'ambiguous'), io = rows.filter(r => r.status === 'ixlOnly');
  if ((ro.length || am.length || io.length) && !(sec.pool && sec.awaitingPool)) out.push({ level: 'warn', text: [ro.length ? `${ro.length} on the roster not in IXL` : '', am.length ? `${am.length} with two IXL matches` : '', io.length ? `${io.length} in IXL not on the roster` : ''].filter(Boolean).join(' · '), go: 'grid',
    detail: `${ro.length ? `On the roster but not in IXL${names(ro.map(r => r.display))}. ` : ''}${am.length ? `Two IXL matches${names(am.map(r => r.display))}. ` : ''}${io.length ? `In IXL but not on the roster${names(io.map(r => r.display))}: left out of copies; tap their flag, then re-paste the roster for a new student or skip one who left. ` : ''}Tap a flag on the grid to fix it. Blank rows are copied for roster students missing from IXL so the column stays aligned.` });
  if (rs.hasText && !rs.count) out.push({ level: 'warn', text: 'the pasted roster couldn\'t be read', go: 'settings', act: 'roster', detail: 'No names were found in it. Rows are in IXL order, which is probably not Focus order.' });
  const loose = rows.filter(r => r.tier === 'loose'); if (loose.length) out.push({ level: 'info', text: `${plural(loose.length, 'name')} matched loosely (a nickname or an extra name)`, go: 'grid', detail: `${H ? '' : loose.map(r => r.display + ' → ' + r.ixlName).join('; ') + '. '}Check once; tap the name on the grid to change it.` });
  /* IXL practice from the Quickview: who hasn't practiced in a week, by name up to three, and one student's line opens
     their page. Nothing in Tally fixes it, so it can be dismissed; it comes back when a newer Quickview finds someone
     idle (Croix, 25 Oct 2026: "I can't make these notifications go away"; the line named no one and led to the grid). */
  { const idle = sec.students.filter(n => practiceIdle(practiceOf(sec, n))); const asOf = sec.students.map(n => (practiceOf(sec, n) || {}).asOf).filter(Boolean).sort().pop();
    const dkey = idle.length ? `practice|${sec.key}|${asOf}|${hashStr(idle.map(norm).sort().join('|'))}` : '';
    if (idle.length && !(state.dismissed || {})[dkey]) {
      const H = state.settings.hideNames; const ws = idle.map(n => { const k = sec.students.indexOf(n); const r = rows.find(x => x.ixl === k && x.status !== 'ixlOnly'); const d = r ? r.display : ixlDisplay(n); return { d, says: H ? mask(d) : niceName(d) }; });
      const names = ws.length > 3 ? '' : ws.length === 1 ? ws[0].says : ws.slice(0, -1).map(w => w.says).join(', ') + ' and ' + ws[ws.length - 1].says;
      const one = idle.length === 1 ? practiceOf(sec, idle[0]) : null;
      out.push({ level: 'info', text: one ? `${names} has not practiced IXL since ${fmtDate(one.last)} (Quickview of ${fmtDate(asOf)})` : `${names || plural(idle.length, 'student')} have not practiced IXL in a week or more (Quickview of ${fmtDate(asOf)})`, go: one ? 'student' : 'grid', stu: one ? ws[0].d : null, dkey }); } }
  if (sec.grades) { const checks = reconcile(sec); const off = checks.filter(c => c.counts.differ + c.counts.missing > 0 || !c.maxOK); if (off.length) out.push({ detail: 'Tap the unit\'s Focus badge on the grid to see who.', level: 'warn', text: 'Focus doesn\'t match Tally: ' + off.map(c => `${c.unit.short}: ${!c.maxOK ? 'points differ' : plural(c.counts.differ + c.counts.missing, 'student')}`).join(', '), go: 'grid', shared: off.every(c => !c.maxOK) });
    const stale = off.length ? [] : checks.filter(c => c.counts.stale > 0); if (stale.length) out.push({ level: 'info', text: 'moved up since you copied: ' + stale.map(c => `${c.unit.short}: ${plural(c.counts.stale, 'student')}`).join(' · ') + ': copy again', go: 'grid' });
    const fit = hasOpenGrades(sec) && openSec(sec) === sec ? fitCategories(sec) : null; const disN = fit ? Object.values(fit.disagree || {}).filter(Boolean).length : 0;
    if (disN) out.push({ level: 'warn', text: `${disN} ${disN === 1 ? 'category' : 'categories'} you set ${disN === 1 ? 'disagrees' : 'disagree'} with Focus's grades`, go: 'grades', shared: true });
    else if (fit) { const off = gradeOff(sec); if (off.length && !(state.dismissed || {})[gradeDiffKey(sec, off)]) out.push({ level: 'warn', text: `Tally's grade differs from Focus's for ${plural(off.length, 'student')}`, detail: 'Open Grades and choose See why: it names each student and what would explain it.', go: 'grades' }); }
    if (fit) { const gq = gbQuestions(sec); if (gq.open) out.push({ level: 'warn', text: `The gradebook has ${gq.open === 1 ? 'one thing' : gq.open + ' things'} only you can decide`, detail: 'Open Grades and choose Decide: a text grade or a column with no points that the export doesn\'t explain. Left out of grades until then.', go: 'grades' }); }
    if (hasOpenGrades(sec)) { const g = gradingFor(sec.prep); const odd = g.cats.some(c => c.name === 'Assessments') ? openSec(sec).grades.assignments.filter(a => g.how[a.name] === 'user' && looksLikeTest(a.name) && g.map[a.name] !== 'Assessments') : [];
      if (odd.length) out.push({ level: 'info', text: odd.length === 1 ? `"${odd[0].name}" is in ${g.map[odd[0].name]}, not Assessments` : `${odd.length} tests or quizzes are not in Assessments`, go: 'grades', shared: true }); } if (!sec.grades.overall && hasOpenGrades(sec)) { const n = catGuesses(sec).length; if (n) out.push({ level: 'info', text: `check ${n === 1 ? '1 category' : n + ' categories'}: the gradebook has no Grade column`, go: 'grades', shared: true }); } }   // only while a guess is unchecked (Croix, 25 Oct 2026: it stayed after he set them)
  // No "Working in" unit (it is set by the first import, so this is a plan that has numbered units but lost its pick): nothing counts until one is chosen.
  if (!sec.placeholder && sec.students.length && !(state.settings.currentUnit || {})[sec.prep] && sec.skills.some(sk => /^Unit\s+\d+/i.test(sk.unit))) out.push({ level: 'info', text: 'pick the unit you\'re working in: no unit counts until you do', go: 'grid', shared: true });
  const rvg = rosterVsGradebook(sec); if (rvg) out.push({ level: 'info', text: `gradebook list differs from the roster (${rvg.added.length} new, ${rvg.gone.length} gone)`, go: 'grid', act: 'gbroster', detail: `${rvg.added.length ? `In the gradebook but not on the roster${names(rvg.added)}. ` : ''}${rvg.gone.length ? `On the roster but not in the gradebook${names(rvg.gone)}.` : ''}` });
  const od = overdue(sec); if (od) out.push({ level: 'info', text: `IXL export is ${plural(od, 'day')} old`, go: 'import', shared: true, act: 'import', detail: `${fmtDate(dataDate(sec))}. You asked to be reminded after ${state.settings.remindDays} days: export a fresh copy and import it.` });
  const gd = sec.grades ? localDayOf(sec.grades.exportedAt || sec.grades.importedAt) : '';   /* 15 Nov 2026 audit (RPT-03): Focus is dated by the file, as the print check does */
  if (sec.grades && state.settings.remindDays && ageDays(gd) > state.settings.remindDays) out.push({ level: 'info', text: `Focus gradebook is ${plural(ageDays(gd), 'day')} old`, go: 'import', shared: true, act: 'import', detail: `${fmtDate(gd)}. Export a fresh gradebook and import it.` });
  if (rs.count && sec.rosterAt && sec.date && localDayOf(sec.rosterAt) < sec.date && (Date.now() - new Date(sec.rosterAt)) > 21 * 86400000) out.push({ level: 'info', text: `roster pasted ${fmtDate(localDayOf(sec.rosterAt))}, older than this export`, go: 'settings', act: 'roster', detail: 'If anyone enrolled or left since, re-paste it before you copy.' });
  if (!sec.grades && !sec.awaitingPool) out.push({ level: 'info', text: 'no Focus gradebook yet', go: 'import', shared: true, act: 'import' });
  return out;
}
// One line per cause: the same line from several classes is said once ("Every class", "Accelerated", or the periods), warnings first.
function attentionGroups(secs) {
  const groups = []; secs.forEach(s => attentionItems(s).forEach(a => { const k = a.level + '|' + a.go + '|' + a.text; let g = groups.find(x => x.k === k); if (!g) groups.push(g = { k, level: a.level, go: a.go, text: a.text, shared: !!a.shared, secs: [], stu: a.stu || null, dkeys: [] }); g.secs.push(s); if (a.dkey) g.dkeys.push(a.dkey); }));
  const short = s => String(s.label).split(' · ')[0];
  groups.forEach(g => { const n = g.secs.length; const prep = ['acc', 'on'].find(p => { const all = secs.filter(s => s.prep === p); return all.length > 1 && all.length === n && g.secs.every(s => s.prep === p); });
    g.who = n === 1 ? g.secs[0].label : n === secs.length ? 'Every class' : prep ? (prep === 'acc' ? 'Accelerated' : 'On-level') : g.secs.map(short).join(', ');
    g.each = !g.shared && n > 1 ? g.secs.map(s => ({ key: s.key, label: short(s), color: classColor(s) })) : null; });   // a class's own problem (its roster) keeps a way into each class
  return [...groups.filter(g => g.level === 'warn'), ...groups.filter(g => g.level !== 'warn')];
}
// How many things to fix the Overview lists: one line per cause across classes, a quarter past its end, a full browser.
function fixCount(secs) { return attentionGroups(secs).filter(g => g.level === 'warn').length + (quarterDue() ? 1 : 0) + (storageUse().pct >= 80 ? 1 : 0) + (fastWaiting().length ? 1 : 0); }   // FAST rows matched to nobody (10 Dec 2026)
function renderHome() {
  const qd = quarterDue(); const cq = currentQuarter();
  const secs = state.order.map(k => state.sections[k]);
  /* 15 Nov 2026 audit (TIM-08): the header names the quarter of the grades under it when every class with grades is in the same one */
  const gq = new Set(secs.filter(s => s.grades && !s.board && !s.placeholder).map(liveQuarter)); const metaQ = gq.size === 1 ? [...gq][0] : cq; const race = leaderboardData(); const byKey = new Map(race.map(r => [r.key, r]));
  const H = state.settings.hideNames;
  const card = s => { const r = byKey.get(s.key); const g = gradeSummary(s); const att = attentionItems(s); const warn = att.filter(a => a.level === 'warn').length;
    const checks = s.grades ? reconcile(s) : []; const off = checks.filter(c => c.counts.differ + c.counts.missing > 0 || !c.maxOK).length; const staleN = off ? 0 : checks.reduce((n, c) => n + (c.counts.stale || 0), 0);
    const og = s.grades ? openSec(s).grades : null; const ixlCols = og ? og.assignments.filter(a => gbUnitFor(s, a)) : [];   // the open quarter's columns: a closed unit is not "not counted" (audit)
    const waiting = !!(g && g.waiting);   // the quarter was closed and the new one has no gradebook yet: say that, not zeros
    const focusChip = waiting ? '' : !s.grades ? '<span class="hchip muted">no gradebook</span>' : !checks.length ? (ixlCols.length ? `<span class="hchip muted" title="Focus has an IXL column for a unit Tally isn't counting (a review unit, or past Working in)">Focus IXL ${esc(ixlCols.map(a => gbUnitFor(s, a).short).join(', '))} not counted</span>` : '<span class="hchip muted">no IXL columns in Focus</span>') : off ? `<span class="hchip warn">Focus: ${off} unit${off === 1 ? '' : 's'} off</span>` : staleN ? `<span class="hchip stale">Focus: ${staleN} up since copy</span>` : `<span class="hchip ok">Focus ${ico('check', 'matches')}</span>`;
    // The calm Overview shows the class, its four numbers and what needs a look. The lines under them (counts, goal,
    // change since last time) are Details view only; a line stays when it is the reason a number is missing.
    const D = state.settings.details; const sub = (text, reason) => text && (D || reason) ? `<span>${text}</span>` : '';
    return `<article class="hcardW" style="--cc:${classColor(s)}"><button class="hcard ${warn ? 'warn' : ''}" data-go="${esc(s.key)}" aria-label="Open ${esc(s.label)}">
      <div class="hhead"><b>${esc(s.label)}</b>${D ? `<small>${plural(s.students.length, 'student')} · goal ${s.threshold}${s.date ? ' · IXL ' + esc(fmtDate(s.date)) : ''}</small>` : ''}</div>
      <div class="hnums">
        <div><small>IXL work at goal${r && r.assignedUnits.length ? ' · ' + esc(unitSpan(r.assignedUnits)) : ''}</small><b>${r ? Math.round(r.completion * 100) + '%' : '—'}</b>${sub(r && r.gain != null ? `${r.gain >= 0 ? '+' : '−'}${Math.abs(r.gain).toFixed(1)} skills/student since ${esc(fmtDate(r.prevDate))}` : r && r.thrChanged ? 'goal changed' : r && r.basisChanged ? 'skills counted changed' : r ? 'first import' : s.placeholder ? 'no names in the IXL export' : s.students.length ? 'no students counted' : 'no IXL export yet', !r)}</div>
        ${waiting ? `<div><small>Focus${g.qFinal && g.qFinal.avg != null ? ` · Q${g.qFinal.q} final` : ''}</small><b>${g.qFinal && g.qFinal.avg != null ? Math.round(g.qFinal.avg) + '%' : '—'}</b>${sub([1, 2, 3, 4].every(qClosed) ? 'every quarter is closed' : `Q${g.q} gradebook not in yet`, true)}</div>` : `
        <div><small>Focus average${anyClosed() ? ' · Q' + liveQuarter(s) : ''}</small><b>${g && g.avg != null ? Math.round(g.avg) + '%' : '—'}</b>${sub(g && g.prevAvg != null ? `${Math.round(g.avg) - Math.round(g.prevAvg) >= 0 ? '+' : '−'}${Math.abs(Math.round(g.avg) - Math.round(g.prevAvg))} since ${esc(fmtDate(g.prevDate))}` : g && g.ruledDate ? `grading settings changed since ${esc(fmtDate(g.ruledDate))}` : g ? (g.qFinal && g.qFinal.avg != null ? `Q${g.qFinal.q} final ${Math.round(g.qFinal.avg)}%` : 'first gradebook') : '', false)}</div>
        <div><small>Missing work</small><b>${g ? g.missing : '—'}</b>${sub(g ? plural(g.missingStudents, 'student') : '', false)}</div>
        <div title="Students whose grade is down 3 points or more, or who have more missing work, since the last gradebook"><small>Sliding</small><b>${g && g.prevDate ? g.sliding : '—'}</b>${sub(g && g.prevDate ? 'since ' + esc(fmtDate(g.prevDate)) : g && g.ruledDate ? 'grading settings changed since ' + esc(fmtDate(g.ruledDate)) : 'needs 2 gradebooks', !(g && g.prevDate))}</div>`}
      </div>
      <div class="hchips">${focusChip}${g && !waiting ? `<span class="hchip letters">${['A', 'B', 'C', 'D', 'F'].map(l => `<i class="${l}">${l}<em>${g.letters[l]}</em></i>`).join('')}</span>` : ''}</div>
    </button><button class="hchip act hdigest" data-digest="${esc(s.key)}">What changed ›</button></article>`; };
  // What to do comes first, but not at the cost of the cards: things to fix are listed; things to know (an old export,
  // a backup due) share one line that opens — so the list is two or three rows and the class cards stay on the first screen.
  const groups = attentionGroups(secs); const day = iso => localDay(iso);
  const dis = g => g.dkeys && g.dkeys.length ? `<button class="hdis" data-dismiss="${esc(g.dkeys.join(' '))}" title="Dismiss until a newer Quickview" aria-label="Dismiss: ${esc(g.text)}">${ico('x', 'Dismiss')}</button>` : '';
  const row = g => g.each ? `<li class="${g.level} each${dis(g) ? ' dis' : ''}"><div><i></i><span>${esc(g.text.charAt(0).toUpperCase() + g.text.slice(1))}:</span>${g.each.map(c => `<button class="hgo" data-go="${esc(c.key)}" data-where="${g.go}" style="--cc:${c.color}">${esc(c.label)}</button>`).join('')}</div>${dis(g)}</li>`
    : `<li class="${g.level}${dis(g) ? ' dis' : ''}"><button data-go="${esc(g.secs[0].key)}" data-where="${g.go}"${g.stu ? ` data-stu="${esc(g.stu)}"` : ''}><i></i><span><b>${esc(g.who)}</b>: ${esc(g.text)}</span><em>›</em></button>${dis(g)}</li>`;
  const qdLine = qd ? `<li class="warn"><button id="qdGo"><i></i><span><b>${esc(Q_NAMES[qd - 1])}</b> ended ${esc(fmtDate(quarters().ends[qd - 1]))}: close it so its missing work and Focus checks stop coming up</span><em>›</em></button></li>` : '';
  const ce = closedEarly(); const ceLine = ce ? `<div class="notice qce"><span>${ico('warn')}</span><span><b>${esc(Q_NAMES[ce - 1])} was closed early</b> on ${esc(fmtDate(localDayOf(quarters().closed[ce].at)))}. It runs until ${esc(fmtDate(quarters().ends[ce - 1]))}, so its missing work isn't showing on student pages or conference forms.</span><button class="pill small" id="ceReopen">Reopen ${esc(Q_NAMES[ce - 1])}</button></div>` : '';
  const lb = state.lastBackup; const bkDue = backupBehind();
  const bkLine = bkDue ? `<li class="info"><button id="hBackup" title="Download a Full save: everything in Tally. Keep it in your school Drive"><i></i><span><b>Full save</b>: ${storageFragile ? 'work on this page is in no Full save yet' : lb ? `new imports since the last one (${esc(ageDays(day(lb)) === 0 ? 'earlier today' : fmtDate(day(lb)))})` : 'nothing has been saved from this browser yet'}</span><em>Save</em></button></li>` : '';
  const su = storageUse(); const stLine = su.pct >= 80 ? `<li class="warn"><button id="hStore"><i></i><span><b>This browser's storage is ${su.pct}% full</b>: ${su.other > su.tally ? `other saved pages hold most of it (${su.mb(su.other)} MB; Tally ${su.mb(su.tally)} MB). Make a Full save first` : 'make a Full save, then remove an old class or gradebook in Settings'}</span><em>›</em></button></li>` : '';
  const warns = groups.filter(g => g.level === 'warn'), notes = groups.filter(g => g.level !== 'warn');
  /* 10 Dec 2026: FAST rows that matched nobody, counted (never named: the line shows under Hide names too) */
  const fwN = fastWaiting().length; const fwLine = fwN ? `<li class="warn"><button id="hFast"><i></i><span><b>FAST</b>: ${fwN === 1 ? '1 result is' : fwN + ' results are'} not matched to a student</span><em>›</em></button></li>` : '';
  const noteN = notes.length + (bkLine ? 1 : 0); const noteRows = notes.map(row).join('') + bkLine;
  const fix = stLine + qdLine + fwLine + warns.map(row).join(''); const fixN = (stLine ? 1 : 0) + (qdLine ? 1 : 0) + (fwLine ? 1 : 0) + warns.length;
  // One line that opens (Croix, 5 Oct: "a whole collapsible thing with a notification when I need to look at it"): closed, it is
  // a name and a count — red when something needs fixing, plain when there are only reminders (an old export, a backup due).
  // It stays as he left it while Tally is open, and starts open in Details view.
  const attList = fix || noteN ? `<details class="hneeds ${fixN ? 'warn' : ''}" id="hAtt" ${state.settings.details || homeAttOpen ? 'open' : ''}><summary><b>${fixN ? 'Needs attention' : 'Reminders'}</b><span class="hcount" aria-label="${fixN ? plural(fixN, 'thing') + ' to fix' : plural(noteN, 'reminder')}">${fixN || noteN}</span></summary><ul class="hatt">${fix}${noteRows}</ul></details>` : '';
  // charts
  const withHist = secs.filter(s => (s.gradeHistory || []).length); const dates = [...new Set(withHist.flatMap(s => s.gradeHistory.map(h => h.date)))].sort();
  const avgLines = dates.length >= 2 ? chartLines(dates.map(fmtDate), withHist.map(s => ({ name: s.label, color: classColor(s), values: dates.map(d => { const h = s.gradeHistory.filter(h => h.date === d).pop(); if (!h) return null; const v = h.grade.filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }) })), { pct: true, min: 40, max: 100, h: 260, w: 900, labelW: 200, aria: 'Focus class average by import' }) : `<p class="ghint">Class averages over time appear after a second gradebook import${dates.length === 1 ? ' (one so far: ' + esc(fmtDate(dates[0])) + ')' : ''}.</p>`;
  const ixlBars = race.length ? chartBars(race.map(r => ({ label: r.label, value: r.completion * 100, color: classColor(state.sections[r.key]), hint: `${r.done} of ${r.possible} skill-points` })), { pct: true, max: 100, labelW: 180, aria: 'IXL assigned work at goal by class' }) : '';
  const missLines = dates.length >= 2 ? chartLines(dates.map(fmtDate), withHist.map(s => ({ name: s.label, color: classColor(s), values: dates.map(d => { const h = s.gradeHistory.filter(h => h.date === d).pop(); return h ? h.missing.reduce((a, b) => a + b, 0) : null; }) })), { min: 0, h: 260, w: 900, labelW: 200, aria: 'missing assignments by import' }) : '';
  const lettersRows = secs.filter(s => s.grades).map(s => ({ s, g: gradeSummary(s) })).filter(x => !x.g.waiting).map(x => ({ label: x.s.label, parts: x.g.letters }));
  const lettersChart = lettersRows.length ? chartStacked(lettersRows, ['A', 'B', 'C', 'D', 'F'], { colors: LETTER_COLORS, dark: LETTER_DARK, labelW: 180, aria: 'letter grades by class' }) : '';
  const asOf = asOfLine(secs.map(s => s.date));   /* 15 Nov 2026 audit, round 2: both ends when the classes' IXL exports are from different days (as the Board does) */
  const withGb = secs.filter(s => s.grades).length, waitN = anyClosed() ? secs.filter(s => s.grades && !hasOpenGrades(s)).length : 0;
  $('#bar').innerHTML = `<span class="meta">${asOf ? 'IXL ' + esc(asOf) + ' · ' : ''}${esc(Q_NAMES[metaQ - 1])}${waitN ? (waitN === withGb ? ' · no gradebooks yet' : ` · ${waitN} of ${withGb} gradebooks still to come`) : ''}${lb && !bkLine ? ` · saved ${esc(ageDays(day(lb)) === 0 ? 'today' : fmtDate(day(lb)))}` : ''}</span><div class="spacer"></div><button class="pill ${qd ? '' : 'toggle'}" id="homeQuarters" title="Quarter dates; close a quarter so its work stops raising alerts">${qd ? `Close ${esc(Q_NAMES[qd - 1])}` : 'Quarters'}</button>`;
  $('#bar').classList.remove('detail');
  const li0 = state.lastImport; const curU = state.settings.currentUnit || {};
  const li = li0 ? { ...li0, lines: li0.lines.filter(l => !l.wi || String(curU[l.wi.split(':')[0]]) === l.wi.split(':')[1]) } : null;   // a "Working in set to…" line retires once the teacher picks another unit
  const liAge = li ? ageDays(day(li.at)) : null; const nFiles = li ? li.lines.filter(l => !l.wi).length : 0;
  // The import's result is one line that opens (it stays until the next import); it starts open only when a file couldn't be read.
  const importLine = li && (li.lines.length || li.fails.length) ? `<details class="himport ${li.fails.length ? 'warn' : ''}" ${li.fails.length ? 'open' : ''}><summary><b>${nFiles || li.fails.length ? 'Last import' : 'Note'}</b> <small>${liAge === 0 ? 'today' : liAge === 1 ? 'yesterday' : esc(fmtDate(day(li.at)))}, ${esc(fmtTime(li.at))}${nFiles || li.fails.length ? ` · ${plural(nFiles, 'file')}${li.fails.length ? ` · <span class="bad">${li.fails.length} couldn't be read</span>` : ': all read'}` : ''}${li.lines.some(l => l.wi) ? ' · Working in was set for you' : ''}</small><button class="linkbtn" id="liHide" title="Remove this until the next import">Dismiss</button></summary>
    <ul>${li.lines.map(l => `<li><b>${esc(l.label)}</b>: ${esc(l.text)}</li>`).join('')}${li.fails.map(f => `<li class="bad"><b>Couldn't read</b>: ${esc(f)}</li>`).join('')}${li.skipped ? `<li class="muted">${plural(li.skipped, 'file')} skipped</li>` : ''}</ul></details>` : '';
  $('#gridwrap').innerHTML = `<div class="home">
    ${ceLine}
    ${importLine}
    ${attList}
    <div class="hcards">${secs.map(card).join('')}</div>
    <div class="gtwo">
      <section class="gsec"><h3>IXL work at goal by class</h3>${ixlBars || '<p class="ghint">Import an IXL export.</p>'}</section>
      <section class="gsec"><h3>Letter grades by class</h3>${lettersChart || `<p class="ghint">${waitN ? `Appears with the first ${esc(Q_NAMES[cq - 1])} gradebook.` : 'Import a Focus gradebook.'}</p>`}</section>
    </div>
    <section class="gsec"><h3>Focus class average by import</h3>${avgLines}</section>
    <section class="gsec"><h3>Missing assignments by import</h3>${missLines || '<p class="ghint">Appears after a second gradebook import.</p>'}</section>
  </div>`;
  const hs = $('#hStore'); if (hs) hs.onclick = () => openSettings(undefined, 'files');
  const hn = $('#hAtt'); if (hn) hn.ontoggle = () => { if (hn.isConnected && !state.settings.details) homeAttOpen = hn.open; };   /* Details view opens it without that counting as his choice */
  const hb = $('#hBackup'); if (hb) hb.onclick = () => saveFull();
  const hf = $('#hFast'); if (hf) hf.onclick = () => openFastWaiting();
  const lh = $('#liHide'); if (lh) lh.onclick = e => { e.preventDefault(); state.lastImport = null; save(); render(); };
  const hq = $('#homeQuarters'); if (hq) hq.onclick = openQuarters; const qg = $('#qdGo'); if (qg) qg.onclick = openQuarters;
  const cr = $('#ceReopen'); if (cr) cr.onclick = () => { const n = closedEarly(); if (!n) return; reopenQuarter(n); save(); render(); toast(`<b>${esc(Q_NAMES[n - 1])} is open again.</b> Its missing work and Focus checks are back.`, false, 5000); };
  $('#gridwrap').querySelectorAll('[data-dismiss]').forEach(b => b.onclick = e => { e.stopPropagation(); const ks = b.dataset.dismiss.split(' ').filter(Boolean); const day = todayISO();
    state.dismissed = state.dismissed || {}; ks.forEach(k => state.dismissed[k] = day); save(); render();
    toast('Dismissed until a newer Quickview. <button class="tundo" id="disUndo">Undo</button>', false, 5000); const u = $('#disUndo'); if (u) u.onclick = () => { ks.forEach(k => delete state.dismissed[k]); save(); render(); toast('Back on the list.', false, 1500); }; });
  $('#gridwrap').querySelectorAll('[data-digest]').forEach(b => b.onclick = e => { e.stopPropagation(); openDigest(state.sections[b.dataset.digest]); });
  $('#gridwrap').querySelectorAll('[data-go]').forEach(b => b.onclick = e => { e.stopPropagation(); const where = b.dataset.where || 'grid';
    if (where === 'student' && b.dataset.stu) { openProfile(b.dataset.go, b.dataset.stu); return; }
    state.active = b.dataset.go;
    if (where === 'import') { $('#file').click(); return; }
    view = where === 'grades' && state.sections[state.active].grades ? { mode: 'grades', unit: null } : { mode: 'units', unit: null }; save(); render(); if (where === 'settings') openSettings(); });
}

/* ---------- What changed — the weekly digest for one class ----------
   Reads the two histories a class already keeps: IXL snapshots (per-student skills at goal by import date) and
   gradebook snapshots (per-student grade and missing count by import date). Teacher-only; names honour the Names toggle. */
function digestFor(sec) {
  const H = state.settings.hideNames; const nm = d => H ? mask(d) : d; const disp = n => nm(ixlDisplay(n));
  const out = { sec, ixl: null, focus: null };
  const hist = sec.history || []; const cur = hist[hist.length - 1]; const prev = hist.filter(h => h.date < (cur ? cur.date : '')).pop();
  const mv = movement(sec, cur, prev, true);   // open units only: a closed quarter's IXL doesn't make the digest
  if (mv && !mv.reason) {
    /* 15 Nov 2026 audit (IXL-12): the counted class, as the Race measures it (a skipped or not-on-roster account is out); "New in IXL" still lists every new account */
    const counted = new Set(population(sec).map(x => x.key)); const keys = Object.keys(cur.per).filter(k => counted.has(k)); const deltas = keys.map(k => ({ key: k, name: k.replace(/#\d+$/, ''), d: mv.deltas[k] ? mv.deltas[k].d : 0, now: mv.deltas[k] ? mv.deltas[k].now : cur.per[k], had: !!mv.deltas[k] }));
    const measured = deltas.filter(x => x.had); const up = measured.filter(x => x.d > 0), down = measured.filter(x => x.d < 0);
    const total = measured.reduce((a, x) => a + x.d, 0);
    const newNames = Object.keys(cur.per).filter(k => prev.per[k] == null).map(k => k.replace(/#\d+$/, '')), gone = Object.keys(prev.per).filter(k => cur.per[k] == null).map(k => k.replace(/#\d+$/, ''));
    // units that became complete for everyone counted (no student below the unit's total) between the two dates can't be read from snapshots; use the grid now
    const units = unitsOf(sec).filter(u => u.assigned && u.total && !unitClosed(sec, u)); const pop = population(sec);
    const unitDone = units.map(u => ({ u, done: pop.filter(x => points(sec, u, x.i) >= totalFor(sec, u, x.i)).length })).filter(x => x.done === pop.length && pop.length).map(x => x.u.short);
    out.ixl = { from: prev.date, to: cur.date, total, perStudent: measured.length ? total / measured.length : 0, up: up.length, measured: measured.length, movers: up.sort((a, b) => b.d - a.d).slice(0, 5).map(x => ({ name: disp(x.name), d: x.d, now: x.now })),
      down: down.sort((a, b) => a.d - b.d).slice(0, 5).map(x => ({ name: disp(x.name), d: x.d })), stuck: measured.filter(x => x.d === 0 && x.now === 0).length, newNames: newNames.map(disp), gone: gone.map(disp), unitDone };
  } else if (mv) out.ixl = { thrChanged: mv.reason === 'thr', basisChanged: mv.reason === 'basis', from: prev.date, to: cur.date };
  const gh = sec.gradeHistory || []; const gc0 = gh[gh.length - 1]; const gc = gc0 && !qClosed(snapQ(gc0)) ? gc0 : null;   // a closed quarter has nothing to report
  const gp0 = gc ? gh.filter(h => h.date < gc.date && snapQ(h) === snapQ(gc)).pop() : null; const gp = gp0 && snapsComparable(gp0, gc) ? gp0 : null; if (gp0 && !gp) out.focusRuled = gp0.date;   // a new quarter starts fresh: nothing "slid" across the break; nor across a change of weights, categories or text-grade rules (15 Nov 2026 audit, GRD-04)
  if (gc && gp) {
    const idxP = new Map(gp.students.map((n, i) => [n, i])); const rows = gc.students.map((n, i) => { const j = idxP.get(n); return { name: n, g: gc.grade[i], m: gc.missing[i], pg: j == null ? null : gp.grade[j], pm: j == null ? null : gp.missing[j] }; });
    const both = rows.filter(r => r.pg != null && r.g != null); const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
    const slid = both.filter(r => r.g - r.pg <= -3).sort((a, b) => (a.g - a.pg) - (b.g - b.pg)); const rose = both.filter(r => r.g - r.pg >= 3).sort((a, b) => (b.g - b.pg) - (a.g - a.pg));
    const letterDown = both.filter(r => letterOf(r.g) !== letterOf(r.pg) && r.g < r.pg), letterUp = both.filter(r => letterOf(r.g) !== letterOf(r.pg) && r.g > r.pg);
    const newMissing = rows.filter(r => r.pm != null && r.m > r.pm), cleared = rows.filter(r => r.pm != null && r.m < r.pm);
    const prevA = new Set(gp.assignments.map(a => a.name)); const newAsg = gc.assignments.filter(a => !prevA.has(a.name));
    out.focus = { from: gp.date, to: gc.date, avg: avg(gc.grade.filter(v => v != null)), prevAvg: avg(gp.grade.filter(v => v != null)), slid: slid.slice(0, 6).map(r => ({ name: nm(r.name), d: r.g - r.pg, g: r.g })), rose: rose.slice(0, 6).map(r => ({ name: nm(r.name), d: r.g - r.pg, g: r.g })),
      letterDown: letterDown.map(r => ({ name: nm(r.name), from: letterOf(r.pg), to: letterOf(r.g) })), letterUp: letterUp.map(r => ({ name: nm(r.name), from: letterOf(r.pg), to: letterOf(r.g) })),
      newMissing: newMissing.map(r => ({ name: nm(r.name), n: r.m - r.pm })), cleared: cleared.map(r => ({ name: nm(r.name), n: r.pm - r.m })), missingNow: gc.missing.reduce((a, b) => a + b, 0), missingThen: gp.missing.reduce((a, b) => a + b, 0),
      newAsg: newAsg.map(a => ({ name: a.name, avg: a.avg, missing: a.missing, max: a.max })) };
  }
  return out;
}
function digestMarkup(d) {
  const sec = d.sec; const sgn = v => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(Math.round(v * 10) / 10);
  const names = (arr, f) => arr.length ? arr.map(f).join(' · ') : '';   // names carry their own commas (LAST, FIRST), so items are separated by a dot
  let ixl = '';
  if (!d.ixl) ixl = `<p class="ghint">IXL: needs two imports on different days.</p>`;
  else if (d.ixl.thrChanged) ixl = `<p class="ghint">IXL: the goal changed between ${esc(fmtDate(d.ixl.from))} and ${esc(fmtDate(d.ixl.to))}, so movement isn't comparable this week.</p>`;
  else if (d.ixl.basisChanged) ixl = `<p class="ghint">IXL: the skills counted changed between ${esc(fmtDate(d.ixl.from))} and ${esc(fmtDate(d.ixl.to))}, so movement isn't comparable this week.</p>`;
  else { const x = d.ixl; ixl = `<div class="dgrid">
      <div class="dstat"><b>${sgn(x.total)}</b><small>skills at goal since ${esc(fmtDate(x.from))}</small></div>
      <div class="dstat"><b>${x.measured ? Math.round(x.up / x.measured * 100) : 0}%</b><small>of the class moved up (${x.up} of ${x.measured})</small></div>
      <div class="dstat"><b>${sgn(x.perStudent)}</b><small>skills per student</small></div>
      <div class="dstat"><b>${x.stuck}</b><small>still at zero</small></div></div>
    ${x.movers.length ? `<p><b>Biggest movers:</b> ${names(x.movers, m => `${esc(m.name)} <span class="dup">+${m.d}</span>`)}</p>` : ''}
    ${x.down.length ? `<p><b>Dropped</b> (SmartScores fell below goal): ${names(x.down, m => `${esc(m.name)} <span class="ddown">${m.d}</span>`)}</p>` : ''}
    ${x.unitDone.length ? `<p><b>Units everyone has finished:</b> ${esc(x.unitDone.join(', '))}</p>` : ''}
    ${x.newNames.length ? `<p><b>New in IXL:</b> ${esc(x.newNames.join(' · '))}</p>` : ''}${x.gone.length ? `<p><b>No longer in IXL:</b> ${esc(x.gone.join(' · '))}</p>` : ''}`; }
  let focus = '';
  if (!d.focus) focus = d.focusRuled ? `<p class="ghint">Focus: the grading settings (weights, categories or how a text grade counts) changed since the import of ${esc(fmtDate(d.focusRuled))}, so this week's grades can't be compared with it.</p>` : `<p class="ghint">Focus: needs two gradebook imports on different days.</p>`;
  else { const f = d.focus; focus = `<div class="dgrid">
      <div class="dstat"><b>${f.avg != null ? Math.round(f.avg) + '%' : '—'}</b><small>class average${f.prevAvg != null ? ` (${sgn(Math.round(f.avg) - Math.round(f.prevAvg))} since ${esc(fmtDate(f.from))})` : ''}</small></div>
      <div class="dstat"><b>${f.missingNow}</b><small>missing assignments (${sgn(f.missingNow - f.missingThen)})</small></div>
      <div class="dstat"><b>${f.slid.length}</b><small>slid 3+ points</small></div>
      <div class="dstat"><b>${f.rose.length}</b><small>rose 3+ points</small></div></div>
    ${f.slid.length ? `<p><b>Sliding:</b> ${names(f.slid, r => `${esc(r.name)} <span class="ddown">${r.d}</span> → ${r.g}`)}</p>` : ''}
    ${f.letterDown.length ? `<p><b>Dropped a letter:</b> ${names(f.letterDown, r => `${esc(r.name)} ${r.from}→${r.to}`)}</p>` : ''}
    ${f.rose.length ? `<p><b>Climbing:</b> ${names(f.rose, r => `${esc(r.name)} <span class="dup">+${r.d}</span> → ${r.g}`)}</p>` : ''}
    ${f.letterUp.length ? `<p><b>Up a letter:</b> ${names(f.letterUp, r => `${esc(r.name)} ${r.from}→${r.to}`)}</p>` : ''}
    ${f.newMissing.length ? `<p><b>Newly missing work:</b> ${names(f.newMissing, r => `${esc(r.name)} (+${r.n})`)}</p>` : ''}
    ${f.cleared.length ? `<p><b>Turned work in:</b> ${names(f.cleared, r => `${esc(r.name)} (${r.n})`)}</p>` : ''}
    ${f.newAsg.length ? `<p><b>New assignments:</b> ${names(f.newAsg, a => `${esc(a.name)}${a.avg != null ? ` (avg ${Math.round(a.avg)}%${a.missing ? ', ' + a.missing + ' missing' : ''})` : ''}`)}</p>` : ''}`; }
  return `<section class="dsec"><h3>IXL</h3>${ixl}</section><section class="dsec"><h3>Focus</h3>${focus}</section>`;
}
function openDigest(sec) {
  const d = digestFor(sec); const m = $('#modal'); m.classList.remove('hidden'); m.classList.add('private'); $('#toast').classList.remove('show');
  const span = d.ixl && d.ixl.from ? `${fmtDate(d.ixl.from)} → ${fmtDate(d.ixl.to)}` : d.focus ? `${fmtDate(d.focus.from)} → ${fmtDate(d.focus.to)}` : 'first week';
  m.innerHTML = `<div class="panel"><header><h2>What changed · ${esc(sec.label)} <span class="hsub">${esc(span)}</span></h2><button id="mClose" aria-label="Close">×</button></header>
    <div class="body one digest">${digestMarkup(d)}<div class="rp-actions"><button class="pill" id="dgPrint">Print</button><button class="pill pale" id="mCancel">Close</button></div></div></div>`;
  const close = () => { m.classList.add('hidden'); m.classList.remove('private'); m.innerHTML = ''; };
  m._cancel = close; $('#mClose').onclick = close; $('#mCancel').onclick = close; m.onclick = e => { if (e.target === m) close(); };
  $('#dgPrint').onclick = () => { openPrint(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>What changed: ${esc(sec.label)}</title><style>${printFontCss()}</style><style>body{font-family:'DM Sans',Arial,Helvetica,sans-serif;margin:28px;color:#000;font-size:11pt}h1{font-size:16pt;margin:0 0 2px}h3{font-size:11pt;margin:16px 0 4px;border-bottom:1px solid #999}.dgrid{display:flex;gap:18px;flex-wrap:wrap;margin:6px 0}.dstat b{font-size:18pt;display:block}.dstat small{font-size:9pt;color:#444}p{margin:4px 0}.dup,.ddown{font-weight:bold}.ghint{color:#555}</style></head><body><h1>What changed · ${esc(sec.label)}</h1><div style="font-size:9.5pt;color:#333">${esc(span)} · printed ${new Date().toLocaleDateString()}</div>${digestMarkup(d)}</body></html>`, `What-changed_${sec.label.replace(/[^\w-]+/g, '_')}.html`, true); };
}
