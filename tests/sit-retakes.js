// Retakes by score (12 Dec 2026; Croix, 4:59 pm: "Can I get an option for tally to auto create all the tickets for all the students that
// scored a certain grade on a test like everyone who flunked a ticket I can auto generate a report and tickets."), end to end in Chromium
// on the test build against the stand-in site: a synthetic two-period on-level course (4th and 5th Period, the Tests fixtures), Unit 9's
// Focus scores set per student, above and below the cutoff; a student under it the retake rule does not clear (unticked, then
// overridden and logged); one who already holds a live retake ticket (skipped); one with no score (not listed), one not handed in (not
// listed), one whose only score is a record from the site (listed); the report and the ticket sheet printed and measured.
// PNGs: $RETAKE_SHEET_PNG (the sheet) and $RETAKE_REPORT_PNG (the report's page), else the suite's temp folder.
// run.js timeout: 400 s
const { fs, path, check, done, tmp } = require('./lib');
const { setup, SHEET_MEASURE } = require('./sit-e2e.js'); const F = require('./exam/fixtures.js');
const SHOTS = process.env.SHOTS || tmp;
(async () => {
  const T = await setup({ dpr: 2 }); const { p } = T; const A = (fn, arg) => p.evaluate(fn, arg);
  await T.connect();
  const secs = await A(() => Object.fromEntries(window.__tally.state.order.map(k => [window.__tally.state.sections[k].label.match(/\d+/)[0], k]))); const S4 = secs['4'], S5 = secs['5'];
  // who the retake rule clears, in each class, in Focus order
  const st = await A(ks => ks.map(k => { const s = window.__tally.state.sections[k]; return s.grades.students.map(n => ({ sec: k, n, ok: window.__all.retakeStatus(s, n).ok })); }), [S4, S5]);
  const c4 = st[0].filter(x => x.ok), f4 = st[0].filter(x => !x.ok), s5 = st[1];
  check(c4.length >= 4 && f4.length >= 5, `4th Period has students the rule clears (${c4.length}) and students it does not (${f4.length})`);
  /* Unit 9's scores (out of 30): under 60%, between 60 and 70, above; no score; not handed in; excused */
  const plan = new Map(); const put = (x, v) => plan.set(x.sec + '\u0001' + x.n, v);
  put(c4[0], 9); put(c4[1], 16.5); put(c4[2], 20); put(c4[3], 'excused'); c4.slice(4).forEach(x => put(x, 27));
  put(f4[0], 12); put(f4[1], 17.5); put(f4[2], 19); put(f4[3], 'blank'); put(f4[4], 'nhi'); f4.slice(5).forEach(x => put(x, 26));
  put(s5[0], 12); put(s5[1], 25); put(s5[2], 'blank'); put(s5[3], 'blank'); put(s5[4], 17); put(s5[5], 22);
  await A(([ks, pl]) => { const T = window.__tally, P = new Map(pl); ks.forEach(k => { const s = T.state.sections[k]; const a = s.grades.assignments.find(x => /Unit 9 Assessment/.test(x.name)); if (!a.status) a.status = a.values.map(v => v == null ? 'blank' : 'score');
    s.grades.students.forEach((n, i) => { const v = P.get(k + '\u0001' + n); if (v === 'blank') { a.values[i] = null; a.status[i] = 'blank'; } else if (v === 'nhi') { a.values[i] = 0; a.status[i] = 'missing'; } else if (v === 'excused') { a.values[i] = null; a.status[i] = 'excused'; } else { a.values[i] = v; a.status[i] = 'score'; } }); }); T.save(); T.render(); }, [[S4, S5], [...plan]]);
  // the only score of one 5th Period student is a record from the site: a Unit 9 test ticket, taken, 10 of 30
  const rec5 = await A(async ([k, n]) => { const m = await window.__all.sitMake([{ who: { sec: k, n }, course: 'm7', unit: 9, scope: '', kind: 'test', parts: 0, cut: [] }]); await window.__all.sitSend(m); return m[0].tid; }, [s5[2].sec, s5[2].n]);
  await T.ctl('/__ctl/sit/start', { tid: rec5 }); await T.ctl('/__ctl/sit/finish', { tid: rec5, points: 10, of: 30 });
  await A(() => window.__all.sitRecords(true)); await T.idle(1500); await A(() => window.__all.examVerifyAll()); await T.idle(800);
  check(await A(n => Object.values(window.__all.examS().recs).some(e => e.who && e.who.n === n && e.sum && e.sum.unit === 9 && e.sum.points === 10), s5[2].n), 'a 5th Period student\'s Unit 9 test came back from the site (10 of 30) and is on them');
  // one who already holds a live, unused retake ticket for Unit 9
  const pre = await A(async ([k, n]) => { const m = await window.__all.sitMake([{ who: { sec: k, n }, course: 'm7', unit: 9, scope: '', kind: 'retake', parts: 0, cut: [] }]); await window.__all.sitSend(m); return m[0].tid; }, [c4[0].sec, c4[0].n]);

  /* ---- the sheet ---- */
  await T.toTests('4th'); await T.view('tickets'); await p.click('#skMake'); await p.waitForSelector('.skPanel'); await T.idle(700);
  check(/Retakes by score/.test(await T.text('.skModes')), 'Make tickets has a fourth way: Retakes by score');
  await p.click('[data-skm="score"]'); await T.idle(400);
  check(await p.$eval('#skSU', e => e.value) === '9' && await p.$eval('#skCut', e => e.value) === '60' && /M7/.test(await T.text('.skPanel [data-sksc].on')), 'it opens on M7, the unit test with the newest Focus column (Unit 9), under 60% the first time');
  const rowsNow = () => A(() => [...document.querySelectorAll('.skScore tbody tr')].map(r => r.classList.contains('skCls') ? { cls: r.innerText.trim() } : { n: r.querySelector('.stu').innerText.trim(), sc: r.querySelector('.skSc').innerText.replace(/\s+/g, ' ').trim(), on: r.querySelector('input').checked, dis: r.querySelector('input').disabled, why: r.cells[3].innerText.trim() }));
  const pctOf = v => v / 30 * 100; const under = cut => [...st[0], ...st[1]].filter(x => { const v = plan.get(x.sec + '\u0001' + x.n); return (typeof v === 'number' && pctOf(v) < cut) || (x.n === s5[2].n && pctOf(10) < cut); });
  // Tally's order: class, then the plain name (norm), as every list of names in Tally
  const order = await A(xs => xs.map(x => [x.sec, x.n, window.__all.norm(x.n)]), [...st[0], ...st[1]].map(x => ({ sec: x.sec, n: x.n })));
  const nk = new Map(order.map(([sec, n, k]) => [sec + '\u0001' + n, k])); const sortKey = x => (x.sec === S4 ? '0' : '1') + nk.get(x.sec + '\u0001' + x.n);
  let R = await rowsNow(); let stu = R.filter(r => r.n);
  const exp60 = under(60).sort((a, b) => sortKey(a) < sortKey(b) ? -1 : sortKey(a) > sortKey(b) ? 1 : 0);
  check(JSON.stringify(stu.map(r => r.n)) === JSON.stringify(exp60.map(x => x.n)), `every student of both classes under 60%, by class then name (${stu.length}): ` + stu.map(r => r.n).join('; '));
  { const hs = R.filter(r => r.cls).map(r => r.cls.replace(/\s+/g, ' ')), n4 = exp60.filter(x => x.sec === S4).length, n5 = exp60.filter(x => x.sec === S5).length;
    check(hs.length === 2 && new RegExp('^4th Period ' + n4 + ' students', 'i').test(hs[0]) && new RegExp('^5th Period ' + n5 + ' students', 'i').test(hs[1]), 'grouped under each class, with the count: ' + hs.join(' / ')); }
  check(!stu.some(r => [f4[3].n, f4[4].n, s5[3].n, c4[3].n].includes(r.n)), 'no score, not handed in, excused: not listed');
  check(!stu.some(r => [c4[2].n, f4[2].n, s5[5].n].includes(r.n)), '60% and over: not listed');
  const rowOf = n => stu.find(r => r.n === n);
  check(/^30%/.test(rowOf(c4[0].n).sc) && /^40%/.test(rowOf(f4[0].n).sc) && /^55%/.test(rowOf(c4[1].n).sc) && /^58\.3%/.test(rowOf(f4[1].n).sc), 'each with the score: ' + [c4[0], f4[0], c4[1], f4[1]].map(x => rowOf(x.n).sc).join(', '));
  check(/^33\.3%.*from the site/.test(rowOf(s5[2].n).sc), 'a score from the site where Focus has none: ' + rowOf(s5[2].n).sc);
  const okMap = new Map([...st[0], ...st[1]].map(x => [x.n, x.ok]));
  check(stu.filter(r => r.n !== c4[0].n).every(r => r.on === okMap.get(r.n)), 'those the retake rule clears are ticked; those it does not are not');
  check(stu.filter(r => !okMap.get(r.n)).every(r => r.why && !/cleared|has a retake/.test(r.why)), 'each one it does not clear says why in a few words: ' + rowOf(f4[0].n).why);
  check(rowOf(c4[0].n).dis && !rowOf(c4[0].n).on && /has a retake ticket/.test(rowOf(c4[0].n).why), 'a student who already holds a live retake ticket for it is shown so, not ticked, and can\'t be ticked');
  // the cutoff: one tap 70, typed 50, back to 60
  await p.click('[data-skcv="70"]'); await T.idle(300); R = await rowsNow();
  check(R.filter(r => r.n).length === under(70).length && R.some(r => r.n === c4[2].n) && R.some(r => r.n === f4[2].n), 'one tap: under 70% (' + R.filter(r => r.n).length + ')');
  await p.fill('#skCut', '50'); await p.dispatchEvent('#skCut', 'change'); await T.idle(300); R = await rowsNow();
  check(R.filter(r => r.n).length === under(50).length, 'typed: under 50% (' + R.filter(r => r.n).length + ')');
  await p.click('[data-skcv="60"]'); await T.idle(300);
  // an override: a student under it whom the rule does not clear
  const iF = await A(n => [...document.querySelectorAll('.skScore tbody tr:not(.skCls)')].findIndex(r => r.querySelector('.stu').innerText.trim() === n), f4[0].n);
  await p.check(`.skScore tbody tr:not(.skCls) >> nth=${iF} >> input`); await T.idle(300);
  check(/Override/.test(await A(n => [...document.querySelectorAll('.skScore tbody tr:not(.skCls)')].find(r => r.querySelector('.stu').innerText.trim() === n).innerText, f4[0].n)), 'ticking one the rule does not clear marks it Override');
  const ticked = exp60.filter(x => x.n !== c4[0].n && (x.ok || x.n === f4[0].n));
  check(new RegExp('Make ' + ticked.length + ' retake tickets').test(await T.text('#skGo')), 'one press makes a retake ticket for each ticked student (' + ticked.length + ')');
  { const panel = await p.$('.skPanel'); const out = process.env.RETAKE_SHEET_PNG || path.join(SHOTS, 'retake-sheet.png'); fs.mkdirSync(path.dirname(out), { recursive: true }); await panel.screenshot({ path: out }); check(fs.statSync(out).size > 20000, 'the sheet saved at 2x: ' + out); }
  const before = Object.keys((await T.sit()).tickets);
  await p.click('#skGo'); await T.idle(2500);
  let X = await T.sit(); const made = Object.values(X.tickets).filter(t => !before.includes(t.tid));
  check(made.length === ticked.length && made.every(t => t.kind === 'retake' && t.course === 'm7' && t.unit === 9 && !t.scope && !t.parts) && JSON.stringify(made.map(t => t.student.n).sort()) === JSON.stringify(ticked.map(x => x.n).sort()), 'a retake ticket each for exactly the ticked students: Unit 9, kind retake');
  check(made.every(t => t.state === 'sent' && /^[45]-\d\d$/.test(t.tag) && t.mult === 100), 'sent to the site, each with a tag as now and the student\'s time setting');
  check(made.find(t => t.student.n === f4[0].n).log.some(e => e[2] === 'override' && /did not clear/.test(e[1])) && made.filter(t => t.log.some(e => e[2] === 'override')).length === 1, 'the override is logged on that ticket, and only there');
  check(!made.some(t => t.student.n === c4[0].n) && Object.values(X.tickets).filter(t => t.student.n === c4[0].n && t.kind === 'retake' && t.unit === 9).length === 1, 'no second ticket for the student who held one');
  check(/retake tickets? made/.test(await T.text('.skDone')) && await p.locator('#skPT').count() === 1 && await p.locator('#skPR').count() === 1, 'then: Print tickets and Print report');

  /* ---- the report ---- */
  const [rp] = await Promise.all([T.ctx.waitForEvent('page'), p.click('#skPR')]); await rp.waitForLoadState('load'); await rp.emulateMedia({ media: 'print' }); await rp.waitForTimeout(300);
  const RP = await rp.evaluate(() => ({ text: document.body.innerText, h1: document.querySelector('h1').innerText, meta: document.querySelector('.meta').innerText, font: getComputedStyle(document.body).fontFamily,
    classes: [...document.querySelectorAll('.cls')].map(c => ({ h: c.querySelector('h2').innerText.replace(/\s+/g, ' '), rows: [...c.querySelectorAll('tr')].map(r => ({ nm: r.querySelector('.nm').innerText, sc: r.querySelector('.sc').innerText, ov: r.querySelector('.ov').innerText, whole: [...r.cells].every(td => td.scrollWidth <= td.clientWidth + 1 && td.scrollHeight <= td.clientHeight + 1) })) })) }));
  const full = await A(xs => xs.map(x => window.__all.sitFullName(x.sec, x.n)), exp60.map(x => ({ sec: x.sec, n: x.n })));
  const repNames = RP.classes.flatMap(c => c.rows.map(r => r.nm));
  check(/Retakes · M7 · Unit 9 Test/.test(RP.h1) && /Scored under 60%/.test(RP.meta) && new RegExp(new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })).test(RP.meta), 'the report: the test, the cutoff, the date (' + RP.meta + ')');
  const retaking = exp60.filter(x => ticked.includes(x) || x.n === c4[0].n), rc = [S4, S5].filter(k => retaking.some(x => x.sec === k));
  check(RP.classes.length === rc.length && RP.classes.every((c, i) => new RegExp((rc[i] === S4 ? '4th' : '5th') + ' Period').test(c.h) && new RegExp('\\b' + retaking.filter(x => x.sec === rc[i]).length + ' students?').test(c.h)), 'each class that has someone retaking, with its count: ' + RP.classes.map(c => c.h).join(' / '));
  check(JSON.stringify(repNames.slice().sort()) === JSON.stringify(full.filter((f, i) => retaking.includes(exp60[i])).sort()), 'every student retaking, by their full name (the ones ticked and the one who held a ticket): ' + repNames.join(', '));
  check(RP.classes.flatMap(c => c.rows).every(r => /^\d+(\.\d)?%$/.test(r.sc)), 'each with the score');
  check(RP.classes.flatMap(c => c.rows).filter(r => r.ov === 'override').length === 1 && RP.classes[0].rows.find(r => r.ov === 'override').nm === (await A(x => window.__all.sitFullName(x.sec, x.n), { sec: f4[0].sec, n: f4[0].n })), '"override" where he overrode the rule, and only there');
  X = await T.sit(); const codes = Object.values(X.tickets).map(t => t.code);
  check(!codes.some(c => RP.text.includes(c)) && !/[a-z]+-[a-z]+-\d\d/.test(RP.text) && !/time and a half|double|standard|accommodat|extra time|minutes/i.test(RP.text), 'no ticket code, no time setting, no accommodation anywhere in it');
  check(RP.classes.flatMap(c => c.rows).every(r => r.whole) && /DM Sans/.test(RP.font), 'every name whole; in the app\'s type');
  const pdf = await rp.pdf({ format: 'Letter', preferCSSPageSize: true }).catch(e => null); { const n = pdf ? (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length : 0; check(n === 1, 'one Letter page (' + (pdf ? n : 'no PDF') + ')'); }
  { const html = await rp.content(); const c2 = await T.browser.newContext({ viewport: { width: 816, height: 1056 }, deviceScaleFactor: 2 }); const pp = await c2.newPage(); await pp.setContent(html); await pp.emulateMedia({ media: 'print' }); await pp.addStyleTag({ content: 'body{padding:.6in!important}' }); await pp.waitForTimeout(300);
    const out = process.env.RETAKE_REPORT_PNG || path.join(SHOTS, 'retake-report.png'); fs.mkdirSync(path.dirname(out), { recursive: true }); await pp.screenshot({ path: out, clip: { x: 0, y: 0, width: 816, height: 1056 } }); const png = fs.readFileSync(out);
    check(png.readUInt32BE(16) === 1632 && png.readUInt32BE(20) === 2112, 'the report page saved at 2x (1632 × 2112): ' + out); await c2.close(); }
  await rp.close();

  /* ---- the tickets ---- */
  const [tp] = await Promise.all([T.ctx.waitForEvent('page'), p.click('#skPT')]); await tp.waitForLoadState('load'); await tp.waitForFunction(() => document.body.getAttribute('data-fit') === '1'); await tp.emulateMedia({ media: 'print' });
  const N = await tp.evaluate(SHEET_MEASURE);
  check(N.length === ticked.length && JSON.stringify(N.map(x => x.nm).sort()) === JSON.stringify(full.filter((f, i) => ticked.includes(exp60[i])).sort()), 'Print tickets: the new retake tickets, a student each, by full name');
  check(N.every(x => x.whole && x.cdOne && x.inTicket && x.inPage && /Unit 9 Test · Retake/.test(x.as)), 'every name whole, the code on one line, nothing clipped; each says Retake');
  await tp.close();

  /* ---- the cutoff he used is kept; no duplicates the second time ---- */
  await p.click('#mCancel'); await T.idle(400); await p.click('#skMake'); await p.waitForSelector('.skPanel'); await T.idle(500); await p.click('[data-skm="score"]'); await T.idle(300);
  check(await p.$eval('#skCut', e => e.value) === '60', 'opened again, it starts at the cutoff he last used');
  await p.click('[data-skcv="70"]'); await T.idle(300); R = (await rowsNow()).filter(r => r.n);
  check(ticked.every(x => { const r = R.find(y => y.n === x.n); return r && r.dis && /has a retake ticket/.test(r.why); }), 'every student given a ticket a moment ago now shows "has a retake ticket", unticked');
  const band = R.filter(r => r.on).map(r => r.n);
  check(band.length >= 1 && band.every(n => [c4[2].n, s5[5].n].includes(n) || under(70).some(x => x.n === n && x.ok)), 'only the 60-70% band is ticked: ' + band.join(', '));
  const before2 = Object.keys((await T.sit()).tickets); await p.click('#skGo'); await T.idle(2000); X = await T.sit();
  check(Object.values(X.tickets).filter(t => !before2.includes(t.tid)).length === band.length, 'one press: a ticket each for them, none twice');
  await p.click('#mCancel'); await T.idle(300); await p.click('#skMake'); await p.waitForSelector('.skPanel'); await T.idle(400); await p.click('[data-skm="score"]'); await T.idle(300);
  check(await p.$eval('#skCut', e => e.value) === '70', 'and the next time it starts at 70');
  await p.click('#mCancel'); await T.idle(200);

  /* ---- privacy ---- */
  const bad = require('./sit-privacy.js').audit(T.sent, [...F.P4, ...F.P5], await A(() => window.__all.examRoster().map(r => r.id).filter(Boolean)));
  check(!bad.length, 'no request carried a name, an ID or a key the contract does not list' + (bad.length ? ': ' + bad.slice(0, 3).join(' | ') : ''));
  check(!T.errs.length, 'no page errors: ' + T.errs.join(' | '));
  await T.close(); done();
})().catch(e => { console.error(e); process.exit(1); });
