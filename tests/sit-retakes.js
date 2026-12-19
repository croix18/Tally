// Retakes by score (12 Dec 2026; Croix, 4:59 pm: "Can I get an option for tally to auto create all the tickets for all the students that
// scored a certain grade on a test like everyone who flunked a ticket I can auto generate a report and tickets."), end to end in Chromium
// on the test build against the stand-in site: a synthetic two-period on-level course (4th and 5th Period, the Tests fixtures), Unit 9's
// Focus scores set per student, above and below the cutoff. The column reader (Tally's own: a unit test, never corrections, a re-test,
// a review, a pre-test, a quiz or two units' test); the students under the cutoff, each with what stands: a live retake ticket made
// earlier ("made Dec 8", can't be ticked), retook with the retake's score ("retook · 72%"), retook with no record yet ("retook"),
// cleared, not cleared and why; ticked by default only when cleared and not retook; THE HARD BLOCK (19 Dec 2026, Croix: "Yes, hard
// block on stop"): a row the retake rule does not clear cannot be ticked, and no ticket is made for it (the override of 11 Dec is
// gone; a ticket made by it before still says so); a second retake, ticked by hand, chipped and logged once; Tick all / Untick
// all; the report as it stands before Make and after (every status, the totals, no codes, no time
// settings, every name whole, a class never split across pages unless it alone is longer than one); the ticket sheet; a second run
// after a retake ticket is used; the privacy audit over every request.
// PNGs: $RETAKE_SHEET_PNG (the sheet) and $RETAKE_REPORT_PNG (the report's page), else the suite's temp folder.
// run.js timeout: 600 s
const { fs, path, check, done, tmp } = require('./lib');
const { setup, SHEET_MEASURE } = require('./sit-e2e.js'); const F = require('./exam/fixtures.js');
const SHOTS = process.env.SHOTS || tmp;
(async () => {
  const T = await setup({ dpr: 2 }); const { p } = T; const A = (fn, arg) => p.evaluate(fn, arg);
  await T.connect();
  const secs = await A(() => Object.fromEntries(window.__tally.state.order.map(k => [window.__tally.state.sections[k].label.match(/\d+/)[0], k]))); const S4 = secs['4'], S5 = secs['5'];
  // who the retake rule clears, in each class, in Focus order
  const st = await A(ks => ks.map(k => { const s = window.__tally.state.sections[k]; return s.grades.students.map(n => { const r = window.__all.retakeStatus(s, n); return { sec: k, n, ok: r.ok, why: window.__all.retakeWhy(r) }; }); }), [S4, S5]);
  const c4 = st[0].filter(x => x.ok), f4 = st[0].filter(x => !x.ok), s5 = st[1];
  check(c4.length >= 8 && f4.length >= 6 && s5.length >= 6 && s5.every(x => !x.ok), `4th Period has students the rule clears (${c4.length}) and students it does not (${f4.length}); 5th Period's it does not clear (${s5.length})`);
  /* Unit 9's scores (out of 30): under 60%, between 60 and 70, above; no score; not handed in; excused */
  const plan = new Map(); const put = (x, v) => plan.set(x.sec + '\u0001' + x.n, v);
  put(c4[0], 9); put(c4[1], 16.5); put(c4[2], 20); put(c4[3], 'excused'); put(c4[4], 15); put(c4[5], 13); put(c4[6], 14); c4.slice(7).forEach(x => put(x, 27));
  put(f4[0], 12); put(f4[1], 17.5); put(f4[2], 19); put(f4[3], 'blank'); put(f4[4], 'nhi'); f4.slice(5).forEach(x => put(x, 26));
  put(s5[0], 12); put(s5[1], 25); put(s5[2], 'blank'); put(s5[3], 'blank'); put(s5[4], 17); put(s5[5], 22);
  await A(([ks, pl]) => { const T = window.__tally, P = new Map(pl); ks.forEach(k => { const s = T.state.sections[k]; const a = s.grades.assignments.find(x => /Unit 9 Assessment/.test(x.name)); if (!a.status) a.status = a.values.map(v => v == null ? 'blank' : 'score');
    s.grades.students.forEach((n, i) => { const v = P.get(k + '\u0001' + n); if (v === 'blank') { a.values[i] = null; a.status[i] = 'blank'; } else if (v === 'nhi') { a.values[i] = 0; a.status[i] = 'missing'; } else if (v === 'excused') { a.values[i] = null; a.status[i] = 'excused'; } else { a.values[i] = v; a.status[i] = 'score'; } }); }); T.save(); T.render(); }, [[S4, S5], [...plan]]);
  const reasonNow = await A(xs => xs.map(x => window.__all.retakeWhy(window.__all.retakeStatus(window.__tally.state.sections[x.sec], x.n))), [...st[0], ...st[1]].map(x => ({ sec: x.sec, n: x.n })));
  const why = new Map([...st[0], ...st[1]].map((x, i) => [x.n, reasonNow[i]]));
  check([...st[0], ...st[1]].every(x => !!why.get(x.n) === !x.ok), 'the scores set change nobody\'s retake rule');

  /* ---- the column reader: Tally's own (grades.js), for the score and for the suggestions alike ---- */
  const CANDS = [['Unit 9 Test Corrections', false], ['Unit 9 Re-test', false], ['Unit 9 Test Review', false], ['Unit 9 Pre-Test', false], ['Unit 9 Exam', true], ['Unit 9 Assessment', true], ['Unit 9 Test', true], ['Units 8-9 Test', false], ['Unit 9 Vocabulary Quiz', false]];
  await A(() => window.__all.sitCatalog(true)); check(await A(() => window.__all.sitUnits('m7').some(u => u.unit === 9)), 'the site\'s list of tests is in: Unit 9 among them');
  const RD = await A(([k, n, cands]) => { const W = window.__all, s = window.__tally.state.sections[k]; const a = s.grades.assignments.find(x => x.name === 'Unit 9 Assessment'); const was = a.name;
    const out = cands.map(([nm]) => { a.name = nm; const sc = W.sitUnitScore(s, n, 'm7', 9); const sg = W.sitSuggest(s, n).find(g => g.unit === 9); return { sc: sc && { pct: Math.round(sc.pct * 10) / 10, from: sc.from }, sg: sg ? sg.pct : null }; });
    a.name = was;
    // two Unit 9 test columns: the one most of the class has a score in
    const i = s.grades.students.indexOf(n), b = JSON.parse(JSON.stringify(a)); b.name = 'Unit 9 Test'; b.values = b.values.map(() => null); b.status = b.status.map(() => 'blank'); b.values[i] = 29; b.status[i] = 'score';
    s.grades.assignments.push(b); const two = W.sitUnitScore(s, n, 'm7', 9); s.grades.assignments.pop();
    return { out, two: two && Math.round(two.pct) }; }, [S4, f4[0].n, CANDS]);
  CANDS.forEach(([nm, yes], i) => { const r = RD.out[i];
    check(yes ? !!r.sc && r.sc.from === 'focus' && r.sc.pct === 40 && r.sg === 40 : !r.sc && r.sg == null, `the column reader, "${nm}": ${yes ? 'the unit test (40% in Focus, and suggested)' : 'not the unit test (no score, not suggested)'}` + (((!!r.sc && r.sc.pct === 40) === yes && (r.sg === 40) === yes) ? '' : ' GOT ' + JSON.stringify(r))); });
  check(RD.two === 40, 'two Unit 9 test columns: the one most of the class has a score in (40%, not the lone 29 of 30)');

  /* ---- what stands before the sheet opens ---- */
  // A retake ticket from before (made while the rule cleared the student, or by the override that ended on 19 Dec 2026): sitMake makes
  // none for a student the rule does not clear, so it is made as a test and set to a retake before it is sent.
  const mk = (x, kind) => A(async ([k, n, kind]) => { const m = await window.__all.sitMake([{ who: { sec: k, n }, course: 'm7', unit: 9, scope: '', kind: kind === 'retake' ? 'test' : kind, parts: 0, cut: [] }]); m[0].kind = kind; window.__tally.save(); await window.__all.sitSend(m); return m[0].tid; }, [x.sec, x.n, kind]);
  // the only score of one 5th Period student is a record from the site: a Unit 9 test ticket, taken, 10 of 30
  const t5 = await mk(s5[2], 'test'); await T.ctl('/__ctl/sit/start', { tid: t5 }); await T.ctl('/__ctl/sit/finish', { tid: t5, points: 10, of: 30 });
  // retook, the record back: 72% (cleared) and 65% (not cleared)
  const r1 = await mk(c4[1], 'retake'); await T.ctl('/__ctl/sit/start', { tid: r1 }); await T.ctl('/__ctl/sit/finish', { tid: r1, points: 21.6, of: 30 });
  const r2 = await mk(f4[1], 'retake'); await T.ctl('/__ctl/sit/start', { tid: r2 }); await T.ctl('/__ctl/sit/finish', { tid: r2, points: 19.5, of: 30 });
  // retook, no record yet (started: the board says so)
  const r3 = await mk(c4[6], 'retake'); await T.ctl('/__ctl/sit/start', { tid: r3 });
  const r4 = await mk(s5[0], 'retake'); await T.ctl('/__ctl/sit/start', { tid: r4 });
  // a live retake ticket, made on Dec 8
  const r0 = await mk(c4[0], 'retake'); await A(tid => { const t = window.__all.sitS().tickets[tid]; t.made = '2026-12-08T17:00:00.000Z'; t.log.push(['2026-12-08T17:00:00.000Z', 'Override: retake given though the retake rule did not clear it (1 missing)', 'override']); window.__tally.save(); }, r0);   // and it was an override then: its log still says so
  await A(() => window.__all.sitRecords(true)); await T.idle(1500); await A(() => window.__all.examVerifyAll()); await T.idle(800); await A(() => window.__all.sitBoardPeek(true)); await T.idle(500);
  { const R0 = await A(([xs]) => xs.map(x => { const r = window.__all.sitRetakeOf(x.sec, x.n, 'm7', 9); return { live: !!r.live, retook: r.retook, pct: r.rscore ? Math.round(r.rscore.pct * 10) / 10 : null }; }), [[c4[0], c4[1], f4[1], c4[6], s5[0]].map(x => ({ sec: x.sec, n: x.n }))]);
    check(R0[0].live && !R0[0].retook && R0[1].retook && R0[1].pct === 72 && !R0[1].live && R0[2].retook && R0[2].pct === 65 && R0[3].retook && R0[3].pct == null && R0[4].retook && R0[4].pct == null,
      'before the sheet: a live retake ticket; two retakes back from the site (72%, 65%); two started with no record yet'); }
  check(await A(n => Object.values(window.__all.examS().recs).some(e => e.who && e.who.n === n && e.sum && e.sum.unit === 9 && e.sum.points === 10), s5[2].n), 'a 5th Period student\'s Unit 9 test came back from the site (10 of 30) and is on them');
  const dec8 = await A(() => window.__all.fmtDate('2026-12-08')), today = await A(() => window.__all.fmtDate(window.__all.localDay(new Date().toISOString())));

  /* ---- the sheet ---- */
  await T.toTests('4th'); await T.view('tickets'); await p.click('#skMake'); await p.waitForSelector('.skPanel'); await T.idle(700);
  check(/Retakes by score/.test(await T.text('.skModes')), 'Make tickets has a fourth way: Retakes by score');
  await p.click('[data-skm="score"]'); await T.idle(400);
  check(await p.$eval('#skSU', e => e.value) === '9' && await p.$eval('#skCut', e => e.value) === '60' && /M7/.test(await T.text('.skPanel [data-sksc].on')), 'it opens on M7, the unit test with the newest Focus column (Unit 9), under 60% the first time');
  const rowsNow = () => A(() => [...document.querySelectorAll('.skScore tbody tr')].map(r => r.classList.contains('skCls') ? { cls: r.innerText.trim() } : { n: r.querySelector('.stu').innerText.trim(), sc: r.querySelector('.skSc').innerText.replace(/\s+/g, ' ').trim(), on: r.querySelector('input').checked, dis: r.querySelector('input').disabled,
    why: [...r.cells[3].querySelectorAll('.rtag')].map(x => x.innerText.replace(/\s+/g, ' ').trim()).join(' | '), chips: [...r.cells[3].querySelectorAll('.xtChip')].map(x => x.innerText.trim()) }));
  const pctOf = v => v / 30 * 100; const under = cut => [...st[0], ...st[1]].filter(x => { const v = plan.get(x.sec + '\u0001' + x.n); return (typeof v === 'number' && pctOf(v) < cut) || (x.n === s5[2].n && pctOf(10) < cut); });
  // Tally's order: class, then the plain name (norm), as every list of names in Tally
  const order = await A(xs => xs.map(x => [x.sec, x.n, window.__all.norm(x.n)]), [...st[0], ...st[1]].map(x => ({ sec: x.sec, n: x.n })));
  const nk = new Map(order.map(([sec, n, k]) => [sec + '\u0001' + n, k])); const sortKey = x => (x.sec === S4 ? '0' : '1') + nk.get(x.sec + '\u0001' + x.n);
  let R = await rowsNow(); let stu = R.filter(r => r.n);
  const exp60 = under(60).sort((a, b) => sortKey(a) < sortKey(b) ? -1 : sortKey(a) > sortKey(b) ? 1 : 0);
  check(exp60.length === 10 && JSON.stringify(stu.map(r => r.n)) === JSON.stringify(exp60.map(x => x.n)), `every student of both classes under 60%, by class then name (${stu.length}): ` + stu.map(r => r.n).join('; '));
  { const hs = R.filter(r => r.cls).map(r => r.cls.replace(/\s+/g, ' ')), n4 = exp60.filter(x => x.sec === S4).length, n5 = exp60.filter(x => x.sec === S5).length;
    check(hs.length === 2 && new RegExp('^4th Period ' + n4 + ' students', 'i').test(hs[0]) && new RegExp('^5th Period ' + n5 + ' students', 'i').test(hs[1]), 'grouped under each class, with the count: ' + hs.join(' / ')); }
  check(!stu.some(r => [f4[3].n, f4[4].n, s5[3].n, c4[3].n].includes(r.n)), 'no score, not handed in, excused: not listed');
  check(!stu.some(r => [c4[2].n, f4[2].n, s5[5].n].includes(r.n)), '60% and over: not listed');
  const rowOf = n => stu.find(r => r.n === n);
  check(/^30%/.test(rowOf(c4[0].n).sc) && /^40%/.test(rowOf(f4[0].n).sc) && /^55%/.test(rowOf(c4[1].n).sc) && /^58\.3%/.test(rowOf(f4[1].n).sc) && /^43\.3%/.test(rowOf(c4[5].n).sc), 'each with the score: ' + [c4[0], f4[0], c4[1], f4[1], c4[5]].map(x => rowOf(x.n).sc).join(', '));
  check(/^33\.3%.*from the site/.test(rowOf(s5[2].n).sc), 'a score from the site where Focus has none: ' + rowOf(s5[2].n).sc);
  check(rowOf(c4[0].n).dis && !rowOf(c4[0].n).on && rowOf(c4[0].n).why === 'has a retake ticket · made ' + dec8, 'a live retake ticket made earlier: "' + rowOf(c4[0].n).why + '", not ticked, can\'t be ticked');
  check(rowOf(c4[1].n).why === 'retook · 72%' && !rowOf(c4[1].n).on && !rowOf(c4[1].n).dis, 'retook, the retake\'s score from its record: "' + rowOf(c4[1].n).why + '", unticked, can be ticked');
  check(rowOf(c4[6].n).why === 'retook' && !rowOf(c4[6].n).on && !rowOf(c4[6].n).dis, 'retook, no record yet: "retook", unticked');
  check(rowOf(f4[1].n).why === 'retook · 65% | ' + why.get(f4[1].n) && rowOf(s5[0].n).why === 'retook | ' + why.get(s5[0].n) && !rowOf(f4[1].n).on && !rowOf(s5[0].n).on, 'retook and not cleared: both said (' + rowOf(f4[1].n).why + ' / ' + rowOf(s5[0].n).why + ')');
  const okMap = new Map([...st[0], ...st[1]].map(x => [x.n, x.ok])), retook = [c4[1].n, c4[6].n, f4[1].n, s5[0].n];
  check(stu.every(r => r.on === (okMap.get(r.n) && !retook.includes(r.n) && r.n !== c4[0].n)) && stu.filter(r => r.on).length === 2, 'ticked: only those the retake rule clears who have not retaken it (' + stu.filter(r => r.on).map(r => r.n).join(', ') + ')');
  check(stu.filter(r => !okMap.get(r.n) && !retook.includes(r.n)).every(r => r.why === why.get(r.n) && !!r.why), 'each one it does not clear says why in a few words: ' + rowOf(f4[0].n).why);
  check(stu.filter(r => okMap.get(r.n) && !retook.includes(r.n) && r.n !== c4[0].n).every(r => r.why === 'cleared') && stu.every(r => !r.chips.length), 'the rest: cleared; no chips yet');
  // the cutoff: one tap 70, typed 50, back to 60
  await p.click('[data-skcv="70"]'); await T.idle(300); R = await rowsNow();
  check(R.filter(r => r.n).length === under(70).length && R.some(r => r.n === c4[2].n) && R.some(r => r.n === f4[2].n), 'one tap: under 70% (' + R.filter(r => r.n).length + ')');
  await p.fill('#skCut', '50'); await p.dispatchEvent('#skCut', 'change'); await T.idle(300); R = await rowsNow();
  check(R.filter(r => r.n).length === under(50).length, 'typed: under 50% (' + R.filter(r => r.n).length + ')');
  await p.click('[data-skcv="60"]'); await T.idle(300);
  // Tick all ("everyone who flunked and hasn't retaken"), Untick all
  const tick = async (n, on = true) => { const i = await A(n => [...document.querySelectorAll('.skScore tbody tr:not(.skCls)')].findIndex(r => r.querySelector('.stu').innerText.trim() === n), n); const sel = `.skScore tbody tr:not(.skCls) >> nth=${i} >> input`; if (on) await p.check(sel); else await p.uncheck(sel); await T.idle(250); };
  stu = (await rowsNow()).filter(r => r.n);
  const group = exp60.filter(x => x.n !== c4[0].n && !retook.includes(x.n) && okMap.get(x.n)).map(x => x.n);   // under the cutoff, cleared, no live ticket, not retaken
  const flagged = exp60.filter(x => !okMap.get(x.n)).map(x => x.n);   // the retake rule does not clear them (two of them retook as well)
  // THE HARD BLOCK (19 Dec 2026, Croix: "Yes, hard block on stop"): a flagged row cannot be ticked at all, and there is no override
  check(flagged.length === 5 && stu.filter(r => flagged.includes(r.n)).every(r => r.dis && !r.on && !r.chips.length) && !/override|anyway/i.test(await T.text('.skPanel')), 'THE HARD BLOCK: the ' + flagged.length + ' the retake rule does not clear cannot be ticked, and nothing on the sheet says override or anyway');
  { const i = await A(n => [...document.querySelectorAll('.skScore tbody tr:not(.skCls)')].findIndex(r => r.querySelector('.stu').innerText.trim() === n), f4[0].n); const was = await T.text('#skGo');
    await A(i => { const b = [...document.querySelectorAll('.skScore tbody tr:not(.skCls)')][i].querySelector('input'); b.disabled = false; b.click(); }, i); await T.idle(300); const r = (await rowsNow()).filter(r => r.n).find(r => r.n === f4[0].n);
    check(r.dis && !r.on && await T.text('#skGo') === was, 'even with its box forced open and pressed, a flagged row does not stay ticked and nothing more would be made'); }
  { const g = await A(() => { const t = document.querySelector('.skScore'), h = t.querySelector('tr.skCls th'); return { t: t.getBoundingClientRect().width, h: h.getBoundingClientRect().width, first: t.querySelector('tbody tr:not(.skCls) td').getBoundingClientRect().width }; });
    check(g.h >= g.t - 2 && g.first < 60, `a class's heading runs the width of the list and the tick column is narrow (heading ${Math.round(g.h)} of ${Math.round(g.t)} px, ticks ${Math.round(g.first)} px)`); }
  check(/IXL of .* · Focus of /.test(await T.text('.skAsOf')) && await p.locator('.skAsOf [data-skimp]').count() === 1, 'under the list: the day the flags\' numbers are from, and Import a newer export: ' + (await T.text('.skAsOf')).replace(/\s+/g, ' ').trim());
  check(group.length === 2 && await T.text('#skTickAll') === 'Untick all', 'above the list: with every cleared student who has not retaken it ticked already, it reads Untick all');
  await tick(c4[4].n, false); check(await T.text('#skTickAll') === 'Tick all', 'one of them unticked: it reads Tick all');
  await p.click('#skTickAll'); await T.idle(300); stu = (await rowsNow()).filter(r => r.n);
  check(stu.every(r => r.on === group.includes(r.n)) && rowOf(c4[0].n).dis && new RegExp('Make ' + group.length + ' retake tickets').test(await T.text('#skGo')), 'Tick all ticks everyone under the cutoff the rule clears, with no live ticket, who has not retaken it (' + group.length + '); the flagged, the ' + retook.length + ' who retook and the live ticket\'s holder stay unticked');
  check(stu.every(r => !r.chips.length), 'no chip comes from Tick all: no second retake, and there is no override');
  check(await T.text('#skTickAll') === 'Untick all', 'all of those ticked, it reads Untick all');
  // one who retook, ticked by hand, is a second retake, and Tick all leaves them as they are
  await tick(c4[6].n); check(JSON.stringify((await rowsNow()).find(r => r.n === c4[6].n).chips) === '["Second retake"]' && await T.text('#skTickAll') === 'Untick all', 'one who retook can still be ticked by hand: Second retake');
  await tick(c4[4].n, false); check(await T.text('#skTickAll') === 'Tick all', 'one of the others unticked: it reads Tick all again');
  await p.click('#skTickAll'); await T.idle(300); stu = (await rowsNow()).filter(r => r.n);
  check(stu.every(r => r.on === (group.includes(r.n) || r.n === c4[6].n)) && await T.text('#skTickAll') === 'Untick all', 'Tick all again: the others ticked; the one ticked by hand still ticked, the rest who retook still not');
  await p.click('#skTickAll'); await T.idle(300); stu = (await rowsNow()).filter(r => r.n);
  check(stu.every(r => !r.on) && await T.text('#skTickAll') === 'Tick all' && await p.$eval('#skGo', b => b.disabled) && /Make 0 retake tickets/.test(await T.text('#skGo')), 'Untick all unticks everyone, the one ticked by hand too: nothing to make, and it reads Tick all');
  check(await p.locator('#skPR').count() === 1 && !await p.$eval('#skPR', b => b.disabled), 'Print report is there with nothing to make');
  // the ticks: two cleared ones, one of whom retook (ticked by hand: a second retake)
  for (const x of [c4[5], c4[6]]) await tick(x.n);
  stu = (await rowsNow()).filter(r => r.n);
  check(JSON.stringify(rowOf(c4[5].n).chips) === '[]' && JSON.stringify(rowOf(c4[6].n).chips) === '["Second retake"]' && rowOf(f4[0].n).dis && !rowOf(f4[0].n).on && rowOf(f4[1].n).dis && !rowOf(f4[1].n).on,
    'ticked: one who retook shows Second retake; the flagged ones stay as they are, one who retook among them');
  const ticked = [c4[5], c4[6]];
  check(new RegExp('Make ' + ticked.length + ' retake tickets').test(await T.text('#skGo')) && !await p.$eval('#skGo', b => b.disabled), 'one press makes a retake ticket for each ticked student (' + ticked.length + '), Print report beside it');
  { await p.setViewportSize({ width: 1366, height: 1500 }); await T.idle(300); const panel = await p.$('.skPanel'); const out = process.env.RETAKE_SHEET_PNG || path.join(SHOTS, 'retake-sheet.png'); fs.mkdirSync(path.dirname(out), { recursive: true });
    const whole = await A(() => { const b = document.querySelector('.skBody'); return b.scrollHeight <= b.clientHeight + 1; }); await panel.screenshot({ path: out }); await p.setViewportSize({ width: 1366, height: 768 }); await T.idle(200);
    check(whole && fs.statSync(out).size > 20000, 'the sheet saved at 2x, every row in view: ' + out); }

  /* ---- the report ---- */
  const full = new Map(await A(xs => xs.map(x => [x.n, window.__all.sitFullName(x.sec, x.n)]), [...st[0], ...st[1]].map(x => ({ sec: x.sec, n: x.n }))));
  const report = async () => { const [rp] = await Promise.all([T.ctx.waitForEvent('page'), p.click('#skPR')]); await rp.waitForLoadState('load'); await rp.waitForFunction(() => document.body.getAttribute('data-fit') === '1'); await rp.emulateMedia({ media: 'print' }); await rp.waitForTimeout(300);
    const RP = await rp.evaluate(() => ({ text: document.body.innerText, h1: document.querySelector('h1').innerText, meta: document.querySelector('.meta').innerText, tot: document.querySelector('.tot').innerText, font: getComputedStyle(document.body).fontFamily,
      classes: [...document.querySelectorAll('.cls')].map(c => ({ h: c.querySelector('h2').innerText.replace(/\s+/g, ' '), head: [...c.querySelectorAll('th')].map(t => t.innerText.trim().toLowerCase()).join('|'),
        rows: [...c.querySelectorAll('tbody tr')].map(r => ({ nm: r.querySelector('.nm').innerText, sc: r.querySelector('.sc').innerText, st: r.querySelector('.st').innerText.replace(/\s+/g, ' ').trim(), whole: [...r.cells].every(td => td.scrollWidth <= td.clientWidth + 1 && td.scrollHeight <= td.clientHeight + 1) })) })) }));
    return { rp, RP }; };
  const X0 = await T.sit();
  const statusCheck = async (RP, want, totals, when) => {
    const got = new Map(RP.classes.flatMap(c => c.rows.map(r => [r.nm, r.st])));
    check(RP.classes.length === 2 && /4th Period/.test(RP.classes[0].h) && /\b7 students under 60%/.test(RP.classes[0].h) && /5th Period/.test(RP.classes[1].h) && /\b3 students under 60%/.test(RP.classes[1].h) && RP.classes.every(c => c.head === 'name|score|status'),
      when + ': per class, everyone under the cutoff in it counted; Name | Score | Status: ' + RP.classes.map(c => c.h).join(' / '));
    check(JSON.stringify(RP.classes.map(c => c.rows.map(r => r.nm))) === JSON.stringify([exp60.filter(x => x.sec === S4).map(x => full.get(x.n)), exp60.filter(x => x.sec === S5).map(x => full.get(x.n))]), when + ': by name, each by their full name');
    const bad = [...want].filter(([n, w]) => got.get(full.get(n)) !== w);
    check(!bad.length && got.size === want.size, when + ': each status: ' + (bad.length ? 'WRONG ' + bad.map(([n, w]) => full.get(n) + ' "' + got.get(full.get(n)) + '" not "' + w + '"').join('; ') : [...new Set(want.values())].map(w => w.replace(/: .*/, ': …')).join(' / ')));
    check(RP.tot === totals, when + ': the totals: ' + RP.tot);
    check(RP.classes.flatMap(c => c.rows).every(r => /^\d+(\.\d)?%$/.test(r.sc)), when + ': each with the score');
    const codes = Object.values((await T.sit()).tickets).map(t => t.code);
    check(!codes.some(c => RP.text.includes(c)) && !/[a-z]+-[a-z]+-\d\d/.test(RP.text) && !/time and a half|double|standard|accommodat|extra time|minutes|\b1\.5\b|×/i.test(RP.text), when + ': no ticket code, no time setting, no accommodation anywhere in it');
    check(RP.classes.flatMap(c => c.rows).every(r => r.whole) && /DM Sans/.test(RP.font), when + ': every name whole; in the app\'s type');
  };
  const W = (x, w) => [x.n, w], nc = x => 'Not cleared: ' + why.get(x.n);
  { const { rp, RP } = await report();
    check(/Retakes · M7 · Unit 9 Test/.test(RP.h1) && /Scored under 60%/.test(RP.meta) && new RegExp(new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })).test(RP.meta), 'the report: the test, the cutoff, the date (' + RP.meta + ')');
    await statusCheck(RP, new Map([W(c4[0], 'Retake ticket · override'), W(c4[1], 'Retook · 72%'), W(c4[4], 'Cleared · no ticket'), W(c4[5], 'Cleared · no ticket'), W(c4[6], 'Retook'), W(f4[0], nc(f4[0])), W(f4[1], 'Retook · 65%'), W(s5[0], 'Retook'), W(s5[2], nc(s5[2])), W(s5[4], nc(s5[4]))]),
      '10 under 60% · 1 retake ticket · 4 retook · 3 not cleared · 2 cleared, no ticket · 1 override', 'Before Make, as it stands (the ticked with no ticket yet: as they are; a ticket made by the old override still says so)');
    await rp.close(); }
  check(JSON.stringify(Object.keys(X0.tickets).sort()) === JSON.stringify(Object.keys((await T.sit()).tickets).sort()), 'printing the report made no ticket');
  const before = Object.keys((await T.sit()).tickets);
  await p.click('#skGo'); await T.idle(2500);
  // no stop stands between the list and Make (19 Dec 2026): what could be ticked is cleared, or a second retake ticked by hand
  check(await p.locator('.skHalt').count() === 0 && await p.locator('#skHaltAll').count() === 0 && !/anyway/i.test(await T.text('.skPanel')), 'Make goes straight through: nothing on the list waits for a second yes');
  let X = await T.sit(); const made = Object.values(X.tickets).filter(t => !before.includes(t.tid)); const madeOf = x => made.find(t => t.student.n === x.n);
  check(made.length === ticked.length && made.every(t => t.kind === 'retake' && t.course === 'm7' && t.unit === 9 && !t.scope && !t.parts) && JSON.stringify(made.map(t => t.student.n).sort()) === JSON.stringify(ticked.map(x => x.n).sort()), 'a retake ticket each for exactly the ticked students: Unit 9, kind retake');
  check(made.every(t => t.state === 'sent' && /^[45]-\d\d$/.test(t.tag) && t.mult === 100), 'sent to the site, each with a tag as now and the student\'s time setting');
  const logs = t => ({ ov: t.log.filter(e => e[2] === 'override'), sr: t.log.filter(e => e[2] === 'second') });
  check(made.every(t => !logs(t).ov.length) && !logs(madeOf(c4[5])).sr.length && !Object.values(X.tickets).some(t => !before.includes(t.tid) && flagged.includes(t.student.n)), 'no new ticket carries an override, the cleared one\'s logs nothing, and no flagged student has a new ticket');
  check(logs(madeOf(c4[6])).sr.length === 1 && logs(madeOf(c4[6])).sr[0][1] === 'Second retake: already retook the Unit 9 test' && !logs(madeOf(c4[6])).ov.length, 'a second retake is logged on its ticket, once: "' + logs(madeOf(c4[6])).sr[0][1] + '"');
  check(!made.some(t => t.student.n === c4[0].n) && Object.values(X.tickets).filter(t => t.student.n === c4[0].n && t.kind === 'retake' && t.unit === 9).length === 1, 'no second ticket for the student who held one');
  check(/2 retake tickets made/.test(await T.text('.skDone')) && /1 already had one/.test(await T.text('.skDone')) && await p.locator('#skPT').count() === 1 && await p.locator('#skPR').count() === 1 && /^Done$/.test((await T.text('#mCancel')).trim()), 'then: Print tickets, Print report, Done');
  { const { rp, RP } = await report();
    await statusCheck(RP, new Map([W(c4[0], 'Retake ticket · override'), W(c4[1], 'Retook · 72%'), W(c4[4], 'Cleared · no ticket'), W(c4[5], 'Retake ticket'), W(c4[6], 'Retake ticket · second retake'), W(f4[0], nc(f4[0])), W(f4[1], 'Retook · 65%'), W(s5[0], 'Retook'), W(s5[2], nc(s5[2])), W(s5[4], nc(s5[4]))]),
      '10 under 60% · 3 retake tickets · 3 retook · 3 not cleared · 1 cleared, no ticket · 1 override · 1 second retake', 'After Make');
    const pdf = await rp.pdf({ format: 'Letter', preferCSSPageSize: true }).catch(e => null); { const n = pdf ? (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length : 0; check(n === 1, 'one Letter page (' + (pdf ? n : 'no PDF') + ')'); }
    { const html = await rp.content(); const c2 = await T.browser.newContext({ viewport: { width: 816, height: 1056 }, deviceScaleFactor: 2 }); const pp = await c2.newPage(); await pp.setContent(html); await pp.emulateMedia({ media: 'print' }); await pp.addStyleTag({ content: 'body{padding:.6in!important}' }); await pp.waitForTimeout(300);
      const out = process.env.RETAKE_REPORT_PNG || path.join(SHOTS, 'retake-report.png'); fs.mkdirSync(path.dirname(out), { recursive: true }); await pp.screenshot({ path: out, clip: { x: 0, y: 0, width: 816, height: 1056 } }); const png = fs.readFileSync(out);
      check(png.readUInt32BE(16) === 1632 && png.readUInt32BE(20) === 2112, 'the report page saved at 2x (1632 × 2112): ' + out); await c2.close(); }
    await rp.close(); }

  /* ---- a long report: a class never split across a page break unless it alone is longer than a page ---- */
  const longReport = async (n4, n5) => {
    const html = await A(([k4, k5, n4, n5]) => { const L = ['Abbott', 'Barlow', 'Calder', 'Dunmore', 'Ellery', 'Fairbank', 'Garrick', 'Hollins', 'Ingram', 'Jessop', 'Kendrick', 'Lowell', 'Marsh', 'Norwood', 'Oakes', 'Prescott', 'Quayle', 'Rowntree', 'Sutter', 'Thorne', 'Upton', 'Vance', 'Wexley', 'Yardley', 'Zeller'], G = ['Avery', 'Blair', 'Corin', 'Darcy', 'Emery', 'Flynn', 'Greer', 'Harlow'];
      const rows = (k, n, o) => Array.from({ length: n }, (_, i) => ({ sec: k, n: `${L[(i + o) % L.length]}, ${G[Math.floor((i + o) / L.length) % G.length]}`, score: { pct: 30 + (i * 7) % 29, points: 9, of: 30 }, st: { k: 'cleared', w: 'Cleared · no ticket' } }));
      return window.__all.sitReportHtml({ course: 'm7', unit: 9, cutoff: 60, at: new Date().toISOString(), rows: [...rows(k4, n4, 0), ...rows(k5, n5, n4)] }); }, [S4, S5, n4, n5]);
    const pg = await T.ctx.newPage(); await pg.setContent(html); await pg.waitForFunction(() => document.body.getAttribute('data-fit') === '1'); await pg.emulateMedia({ media: 'print' }); await pg.waitForTimeout(300);
    const cls = await pg.evaluate(() => [...document.querySelectorAll('.cls')].map(c => ({ h: c.getBoundingClientRect().height, long: c.classList.contains('long'), names: [...c.querySelectorAll('td.nm')].map(td => td.innerText.trim()) })));
    const pdf = await pg.pdf({ format: 'Letter', preferCSSPageSize: true }); await pg.close();
    const pages = await A(async b64 => { const u8 = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); return (await window.__tally.pdfTextPages(u8.buffer)).map(pg => pg.map(i => i.s).join(' ').replace(/\s+/g, ' ')); }, pdf.toString('base64'));
    return cls.map(c => ({ ...c, on: pages.map((t, i) => c.names.some(nm => t.includes(nm)) ? i + 1 : 0).filter(Boolean), all: c.names.every(nm => pages.some(t => t.includes(nm))) })).concat([{ pages: pages.length }]);
  };
  { const L = await longReport(22, 26); const [a, b, n] = [L[0], L[1], L[2].pages];   // 22 + 26 rows run past one page; the second class fits on one
    check(n === 2 && a.all && b.all && b.h < 940 && !a.long && !b.long && JSON.stringify(a.on) === '[1]' && JSON.stringify(b.on) === '[2]', `two classes past one page: each whole on its own page (${a.names.length} rows on page ${a.on}, ${b.names.length} on page ${b.on}; ${n} pages)`); }
  { const L = await longReport(70, 8); const [a, b, n] = [L[0], L[1], L[2].pages];   // a class longer than a page splits; the next stays whole
    check(a.h > 940 && a.long && a.all && a.on[0] === 1 && a.on.length >= 2 && !b.long && b.all && b.on.length === 1, `a class longer than a page starts under the heading and runs on (pages ${a.on.join(', ')}); the next one whole (page ${b.on})`); }

  /* ---- the tickets ---- */
  const [tp] = await Promise.all([T.ctx.waitForEvent('page'), p.click('#skPT')]); await tp.waitForLoadState('load'); await tp.waitForFunction(() => document.body.getAttribute('data-fit') === '1'); await tp.emulateMedia({ media: 'print' });
  const N = await tp.evaluate(SHEET_MEASURE);
  check(N.length === ticked.length && JSON.stringify(N.map(x => x.nm).sort()) === JSON.stringify(ticked.map(x => full.get(x.n)).sort()), 'Print tickets: the new retake tickets, a student each, by full name');
  check(N.every(x => x.whole && x.cdOne && x.inTicket && x.inPage && /Unit 9 Test · Retake/.test(x.as)), 'every name whole, the code on one line, nothing clipped; each says Retake');
  await tp.close();

  /* ---- a second run, after one of those tickets is used: retook, with the record's score ---- */
  await p.click('#mCancel'); await T.idle(400);
  const u5 = madeOf(c4[5]).tid; await T.ctl('/__ctl/sit/start', { tid: u5 }); await T.ctl('/__ctl/sit/finish', { tid: u5, points: 22.5, of: 30 });
  await A(() => window.__all.sitRecords(true)); await T.idle(1500); await A(() => window.__all.examVerifyAll()); await T.idle(800);
  check((await T.sit()).tickets[u5].state === 'used', 'the retake ticket was used: its record is back (75%)');
  await p.click('#skMake'); await p.waitForSelector('.skPanel'); await T.idle(500); await p.click('[data-skm="score"]'); await T.idle(300);
  check(await p.$eval('#skCut', e => e.value) === '60', 'opened again, it starts at the cutoff he last used');
  stu = (await rowsNow()).filter(r => r.n);
  check(rowOf(c4[5].n).why === 'retook · 75%' && !rowOf(c4[5].n).on && !rowOf(c4[5].n).dis && !rowOf(c4[5].n).chips.length, 'the one who used it: "retook · 75%", unticked, can be ticked');
  check((r => !!r && r.dis && !r.on && r.why === 'has a retake ticket · made ' + today)(rowOf(c4[6].n)) && (r => !!r && r.dis && !r.on && r.why === why.get(f4[0].n))(rowOf(f4[0].n)) && (r => !!r && r.dis && !r.on && r.why === 'retook · 65% | ' + why.get(f4[1].n))(rowOf(f4[1].n)),
    'the other one given a ticket a moment ago: "has a retake ticket · made ' + today + '", can\'t be ticked; the flagged ones are as they were: no ticket was made for them');
  await p.click('[data-skcv="70"]'); await T.idle(300); stu = (await rowsNow()).filter(r => r.n);
  const band = stu.filter(r => r.on).map(r => r.n);
  check(band.length === 2 && band.includes(c4[2].n) && band.includes(c4[4].n), 'at 70%: ticked, the cleared ones with no ticket who have not retaken it (the one left unticked last time, the one in the 60-70% band): ' + band.join(', '));
  await tick(c4[5].n); stu = (await rowsNow()).filter(r => r.n);
  check(JSON.stringify(rowOf(c4[5].n).chips) === '["Second retake"]', 'ticked: Second retake');
  const before2 = Object.keys((await T.sit()).tickets); await p.click('#skGo'); await T.idle(2500); X = await T.sit(); const made2 = Object.values(X.tickets).filter(t => !before2.includes(t.tid));
  check(await p.locator('.skHalt').count() === 0, 'again straight through');
  const m5 = made2.find(t => t.student.n === c4[5].n);
  check(made2.length === 3 && m5 && made2.some(t => t.student.n === c4[2].n) && made2.some(t => t.student.n === c4[4].n), 'one press: a ticket each for the three ticked, none for anyone holding one');
  check(m5 && logs(m5).sr.length === 1 && logs(m5).sr[0][1] === 'Second retake: already retook the Unit 9 test (75%)' && !logs(m5).ov.length && !logs(made2.find(t => t.student.n === c4[2].n)).sr.length, 'its log says "second retake" once, with the retake\'s score: "' + (m5 ? logs(m5).sr.map(e => e[1]).join(' / ') : '') + '"');
  await p.click('#mCancel'); await T.idle(300); await p.click('#skMake'); await p.waitForSelector('.skPanel'); await T.idle(400); await p.click('[data-skm="score"]'); await T.idle(300);
  check(await p.$eval('#skCut', e => e.value) === '70', 'and the next time it starts at 70');
  await p.click('#mCancel'); await T.idle(200);

  /* ---- privacy ---- */
  const bad = require('./sit-privacy.js').audit(T.sent, [...F.P4, ...F.P5], await A(() => window.__all.examRoster().map(r => r.id).filter(Boolean)));
  check(!bad.length, 'no request carried a name, an ID or a key the contract does not list (' + T.sent.length + ' requests)' + (bad.length ? ': ' + bad.slice(0, 3).join(' | ') : ''));
  check(!T.errs.length, 'no page errors: ' + T.errs.join(' | '));
  await T.close(); done();
})().catch(e => { console.error(e); process.exit(1); });
