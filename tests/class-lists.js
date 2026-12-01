// Class lists (1 Dec 2026): every class's names, first names only or first and last, to copy or to download for
// Deckhand. Croix: "can you have tally kick out both a roster with both first names only as well as a first and last
// name if I need it. Let me toggle." The toggle and that it is kept; the names (Focus order, the Seating "Shown as" name,
// casing by the existing helper, no middle names, the collision rule); the Deckhand file's exact shape in both modes;
// Copy and Copy all; a class with no period number; Hide names; the empty state; never from the Board or Show student.
// Every name here is invented.
const { chromium, fs, path, exe, check, done, tmp, pick, APP, fullSave } = require('./lib');
const ixlCsv = names => ['Unit,,Skill name,Permanent Skill ID,' + names.join(','), 'Unit 1 Stuff,Lesson 1.1 A,Skill one,2E5,' + names.map((_, i) => 50 + i).join(','), 'Unit 1 Stuff,Lesson 1.1 A,Skill two,7E3,' + names.map((_, i) => 90 - i).join(',')].join('\n');
const file = (per, acc, names) => { const f = path.join(tmp, `IXL-Score-Grid_2026-11-30_This-School-Year_1205050-7T${per}A-M_J-${acc ? 'ACC' : 'GR7'}_Math-Nation-FL-B.E.S.T.-${acc ? 'Accelerated-' : ''}7th-Grade_Math.csv`); fs.writeFileSync(f, ixlCsv(names)); return f; };
// Period 1: a Focus roster (LAST, FIRST MIDDLE, all caps) in Focus order, with every case the rule has to get right
const ROSTER1 = ['MARTINEZ, BEN ALLEN', 'STONE, AVA MARIE', 'MILLER, BEN', 'ROGERS, BEN', "O'BRIEN, CAL", 'ORTIZ, CAL', 'MCDONALD, DANA LYNN', 'DE LA CRUZ, ELI', 'SMITH-JONES, FAYE', 'MILL, GUS', 'MILLER, GUS', 'MOSS, HAL', 'MOSS, HAL', 'VANCE, IVY', 'WREN, JUNE'];
const FIRST1 = ['Ben Ma.', 'Avie', 'Ben Mi.', 'Ben R.', "Cal O'B.", 'Cal Or.', 'Dana', 'Eli', 'Faye', 'Gus Mill', 'Gus Mille.', 'Hal Moss', 'Hal Moss', 'Ivy the Great', 'Maximiliana-Josefina Alexandrovna Wolfes'];
const FULL1 = ['Ben Martinez', 'Avie Stone', 'Ben Miller', 'Ben Rogers', "Cal O'Brien", 'Cal Ortiz', 'Dana McDonald', 'Eli De La Cruz', 'Faye Smith-Jones', 'Gus Mill', 'Gus Miller', 'Hal Moss', 'Hal Moss', 'Ivy the Great Vance', 'Maximiliana-Josefina Alexandrovna Wolfes'];
(async () => {
  const b = await chromium.launch({ executablePath: exe }); const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true }); await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + path.resolve(APP));

  // ---------- empty: no classes yet ----------
  await p.evaluate(() => window.__all.openClassLists()); await p.waitForTimeout(200);
  check(/No class lists yet\. Drop a Focus gradebook on Tally, or paste a roster in a class's Settings, first\./.test(await p.textContent('#modal')) && await p.locator('#clSave').count() === 0, 'no classes: one calm line, nothing to copy or download');
  await p.keyboard.press('Escape'); await p.waitForTimeout(150);

  // ---------- three classes: Period 1 with a Focus roster, Period 2 from IXL alone, and one renamed with no period ----------
  await p.setInputFiles('#file', [file(1, true, ['Ben Martinez', 'Ava Stone', 'Ben Miller', 'Ben Rogers', "Cal O'Brien", 'Cal Ortiz', 'Dana McDonald', 'Eli De La Cruz', 'Faye Smith-Jones', 'Gus Mill', 'Gus Miller', 'Ivy Vance', 'June Wren']), file(2, false, ['Jo Quinn', 'Kai Lee', 'Jo Park']), file(3, false, ['Lu Hart', 'Mo Diaz'])]); await p.waitForTimeout(1200);
  const keys = await p.evaluate(() => window.__tally.state.order.slice()); const K1 = keys.find(k => /7T1A/.test(k)), K2 = keys.find(k => /7T2A/.test(k)), K3 = keys.find(k => /7T3A/.test(k));
  check(!!(K1 && K2 && K3), 'three classes from three IXL exports: ' + keys.join(', '));
  await p.evaluate(({ K1, K3, R }) => { const T = window.__tally; const s = T.state.sections[K1]; s.roster = R.join('\n'); s.rosterAt = new Date().toISOString(); s.skipRoster = false;
    s.seatInfo = s.seatInfo || {}; s.seatInfo['STONE, AVA MARIE'] = { nick: 'Avie' }; s.seatInfo['VANCE, IVY'] = { nick: 'Ivy, the\nGreat' }; s.seatInfo['WREN, JUNE'] = { nick: 'Maximiliana-Josefina Alexandrovna Wolfeschlegel' };
    const t = T.state.sections[K3]; t.label = 'Team Wolf'; delete t.period; T.save(); T.render(); }, { K1, K3, R: ROSTER1 });
  await p.click(`[data-k="${K1}"]`); await p.waitForTimeout(300);

  // ---------- where it lives ----------
  await p.click('#actBtn'); await p.waitForTimeout(150); check(/Class lists…/.test(await p.textContent('#mClassLists')), "the class's Actions menu has Class lists…");
  await p.click('#mClassLists'); await p.waitForTimeout(250); check(await p.isVisible('.clPanel') && /Class lists/.test(await p.textContent('#modal header h2')), 'it opens the Class lists dialog');
  const grab = () => p.evaluate(() => [...document.querySelectorAll('.clCard')].map(c => ({ label: c.getAttribute('aria-label'), n: c.querySelector('.clHead small').textContent, names: [...c.querySelectorAll('.clNames li')].map(li => li.textContent) })));
  let cards = await grab();
  check(cards.length === 3 && /^1st Period/.test(cards[0].label) && /^2nd Period/.test(cards[1].label) && cards[2].label === 'Team Wolf', 'one block per class, in period order, the class with no period last: ' + cards.map(c => c.label).join(' | '));
  check(cards[0].n === '15 students' && cards[1].n === '3 students', 'each block says how many students: ' + cards.map(c => c.n).join(', '));
  check(await p.getAttribute('#clMode [data-clm="first"]', 'aria-pressed') === 'true', 'First names is the default');
  check(JSON.stringify(cards[0].names) === JSON.stringify(FIRST1), 'first names, in Focus order: one first name each, a last initial only where two share one (Ben Ma. / Ben Mi. / Ben R.), past an apostrophe (Cal O\'B. / Cal Or.), the whole last name when one starts the other (Gus Mill / Gus Mille.) or they are the same (Hal Moss twice), the Seating "Shown as" name, no comma or line break, 40 characters at most: ' + JSON.stringify(cards[0].names));
  check(JSON.stringify(cards[1].names) === JSON.stringify(['Kai', 'Jo P.', 'Jo Q.']), 'a class with no roster lists its IXL names (by last name) and the same rule: ' + JSON.stringify(cards[1].names));
  check(/Not in the Deckhand file: Team Wolf \(no period number in its name\)\./.test(await p.textContent('#clNote')), 'the class with no period number is left out of the file, and one quiet line says so: ' + await p.textContent('#clNote'));

  // ---------- the toggle: every name, at once, and kept ----------
  await p.click('#clMode [data-clm="full"]'); await p.waitForTimeout(200); cards = await grab();
  check(JSON.stringify(cards[0].names) === JSON.stringify(FULL1), 'First and last: "First Last", no middle name, no comma, cased by the helper (McDonald, O\'Brien, De La Cruz, Smith-Jones): ' + JSON.stringify(cards[0].names));
  check(JSON.stringify(cards[1].names) === JSON.stringify(['Kai Lee', 'Jo Park', 'Jo Quinn']) && await p.getAttribute('#clMode [data-clm="full"]', 'aria-pressed') === 'true', 'every block follows the toggle');
  const same = await p.evaluate(K1 => { const T = window.__tally, A = window.__all; const s = T.state.sections[K1]; const c = A.classLists('full').find(x => x.key === K1); return A.classStudents(s).every((d, i) => (s.seatInfo || {})[d] ? true : c.names[i] === T.niceName(d)); }, K1);
  check(same, 'a name with no "Shown as" reads exactly as the student page shows it (niceName)');
  check(await p.evaluate(() => document.activeElement && document.activeElement.dataset.clm) === 'full', 'the focus stays on the toggle after it redraws');
  await p.keyboard.press('Escape'); await p.reload(); await p.waitForTimeout(800);
  check(await p.evaluate(() => window.__tally.state.settings.classLists) === 'full', 'the choice survives a reload');
  const fs1 = await fullSave(p); check(fs1.json.state.settings.classLists === 'full', 'and rides the Full save with the other settings');
  check(!('classLists' in (await p.evaluate(() => window.__tally.boardFile().state.settings))), 'the Board save does not carry it (no names there)');
  await p.evaluate(() => { const T = window.__tally; T.state.settings.classLists = 'bogus'; T.save(); }); await p.reload(); await p.waitForTimeout(700);
  check(await p.evaluate(() => window.__tally.state.settings.classLists) === 'first', 'a value Tally does not know reads as First names');
  await p.evaluate(() => { const T = window.__tally; T.state.settings.classLists = 'full'; T.save(); }); await p.reload(); await p.waitForTimeout(700);

  // ---------- Settings → Files, and the finder ----------
  await p.click('#btnSettings'); await p.waitForTimeout(300); await p.click('#stabs [data-stab="files"]'); await p.waitForTimeout(150);
  check(await p.evaluate(() => [...document.querySelectorAll('[data-stab="files"] h3')].some(h => h.textContent === 'Class lists')) && await p.isVisible('#exportLists'), 'Settings → Files has its own Class lists heading');
  check(!/save/i.test(await p.textContent('#exportLists')), 'and it is not presented as a save');
  await p.click('#exportLists'); await p.waitForTimeout(250); check(await p.isVisible('.clPanel') && await p.getAttribute('#clMode [data-clm="full"]', 'aria-pressed') === 'true', 'it opens the dialog, on the kept choice');
  await p.keyboard.press('Escape'); await p.waitForTimeout(150); await p.click('#mCancel'); await p.waitForTimeout(250);
  await p.click('#search'); await p.keyboard.type('class lists'); await p.waitForTimeout(250);
  check(/Class lists/.test(await p.textContent('#finder')), 'the search box finds it'); await p.keyboard.press('Enter'); await p.waitForTimeout(250);
  check(await p.isVisible('.clPanel'), 'and Enter opens it'); await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  await p.click('#btnHome'); await p.waitForTimeout(250); await p.click('#actBtn'); await p.waitForTimeout(150); check(await p.isVisible('#mClassLists'), "All classes' Actions menu has it too"); await p.keyboard.press('Escape');

  // ---------- the Deckhand file, both modes ----------
  const download = async mode => {
    await p.evaluate(() => window.__all.openClassLists()); await p.waitForTimeout(200);
    if (await p.getAttribute(`#clMode [data-clm="${mode}"]`, 'aria-pressed') !== 'true') { await p.click(`#clMode [data-clm="${mode}"]`); await p.waitForTimeout(150); }
    const shown = (await grab()).filter(c => c.label !== 'Team Wolf');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#clSave')]); const f = path.join(tmp, 'cl-' + mode + '.json'); await dl.saveAs(f);
    await p.keyboard.press('Escape'); await p.waitForTimeout(100); return { name: dl.suggestedFilename(), text: fs.readFileSync(f, 'utf8'), shown };
  };
  const now = new Date(); const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  for (const [mode, fname, tag] of [['first', 'Tally class lists (first names).json', 'first'], ['full', 'Tally class lists (first and last).json', 'full']]) {
    const d = await download(mode); let j = null; try { j = JSON.parse(d.text); } catch (e) {}
    check(d.name === fname, `${mode}: the file is named "${fname}": ${d.name}`);
    check(!!j && JSON.stringify(Object.keys(j)) === JSON.stringify(['tool', 'kind', 'v', 'made', 'names', 'classes']) && j.tool === 'Tally' && j.kind === 'class-lists' && j.v === 1 && j.made === today && j.names === tag && Array.isArray(j.classes), `${mode}: it parses, with exactly tool, kind, v, made (today, local), names "${tag}", classes`);
    check(!!j && j.classes.length === 2 && j.classes.every(c => JSON.stringify(Object.keys(c)) === JSON.stringify(['period', 'label', 'names']) && Number.isInteger(c.period) && c.period >= 1 && c.period <= 99 && typeof c.label === 'string' && Array.isArray(c.names) && c.names.every(n => typeof n === 'string')), `${mode}: each class is exactly period (an integer), label, names (strings)`);
    check(!!j && JSON.stringify(j.classes.map(c => c.period)) === '[1,2]' && /^1st Period · Accelerated$/.test(j.classes[0].label) && !j.classes.some(c => c.label === 'Team Wolf'), `${mode}: periods 1 and 2 in order, the label as Tally shows it, no Team Wolf: ` + (j ? j.classes.map(c => c.period + ' ' + c.label).join(' | ') : ''));
    check(!!j && JSON.stringify(j.classes.map(c => c.names)) === JSON.stringify(d.shown.map(c => c.names)) && j.classes.every(c => c.names.every(n => !/[,\r\n]/.test(n) && n.length <= 40 && n === n.trim())), `${mode}: the names are the ones the dialog shows, none with a comma or a line break, none over 40 characters`);
  }

  // ---------- Copy and Copy all ----------
  await p.evaluate(() => window.__all.openClassLists()); await p.waitForTimeout(200); await p.click('#clMode [data-clm="first"]'); await p.waitForTimeout(150);
  await p.click('[data-clcopy="0"]'); await p.waitForTimeout(250); let clip = await p.evaluate(() => navigator.clipboard.readText());
  check(clip === FIRST1.join('\n'), 'Copy puts the class on the clipboard, one name per line: ' + JSON.stringify(clip.split('\n').slice(0, 4)));
  check(/copied: 15 names, one per line/.test(await p.textContent('#toast')), 'and says so: ' + await p.textContent('#toast'));
  await p.click('#clCopyAll'); await p.waitForTimeout(250); clip = await p.evaluate(() => navigator.clipboard.readText());
  check(clip === ['Period 1\n' + FIRST1.join('\n'), 'Period 2\nKai\nJo P.\nJo Q.', 'Team Wolf\nMo\nLu'].join('\n\n'), 'Copy all: a "Period N" line, its names, a blank line between classes: ' + JSON.stringify(clip.slice(-60)));
  await p.keyboard.press('Escape'); await p.waitForTimeout(150);

  // ---------- Hide names ----------
  await p.click('#btnHide'); await p.waitForTimeout(200); check(await p.evaluate(() => window.__tally.state.settings.hideNames), 'names hidden');
  await p.evaluate(() => window.__all.openClassLists()); await p.waitForTimeout(200);
  const html = await p.evaluate(() => document.getElementById('modal').innerHTML);
  const leaks = ['Martinez', 'Avie', 'Rogers', "O'Brien", 'Ortiz', 'McDonald', 'De La Cruz', 'Smith-Jones', 'Moss', 'Ivy', 'Maximiliana', 'Quinn', 'Park', 'Kai', 'Ben', 'Hart', 'Diaz', 'B. M.'].filter(n => html.includes(n));
  check(leaks.length === 0 && /Names are hidden\. Turn on Show names to see, copy or download the class lists\./.test(await p.textContent('#modal')) && await p.locator('.clNames').count() === 0, 'with names hidden the dialog draws no name and no initials, not even in its markup, and says how to show them' + (leaks.length ? ': ' + leaks.join(', ') : ''));
  check(await p.isDisabled('#clSave') && await p.isDisabled('#clCopyAll') && (await p.$$eval('[data-clcopy]', bs => bs.every(x => x.disabled))) && await p.locator('.clCard').count() === 3, 'Copy, Copy all and Download are off; each class still shows its label and count');
  await p.click('#clMode [data-clm="full"]'); await p.waitForTimeout(150); check(!/Martinez|Ben/.test(await p.evaluate(() => document.getElementById('modal').innerHTML)), 'the toggle still works and still draws no name');
  await p.keyboard.press('Escape'); await p.click('#btnHide'); await p.waitForTimeout(200);

  // ---------- never from a student-facing screen ----------
  await p.click('#btnLb'); await p.waitForTimeout(400);
  check(await p.evaluate(() => document.body.classList.contains('lbMode')), 'on the Board');
  const covered = await p.evaluate(() => ['#actBtn', '#btnSettings', '#search'].map(sel => { const el = document.querySelector(sel); if (!el) return true; const r = el.getBoundingClientRect(); if (!r.width || !r.height) return true; const at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !at || !el.contains(at); }));
  check(covered.every(Boolean), 'the Board covers the Actions menu, Settings and the search box: none can be pressed ' + JSON.stringify(covered));
  await p.keyboard.press('Control+k'); await p.waitForTimeout(150); await p.keyboard.type('class lists'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  await p.evaluate(() => window.__all.openClassLists()); await p.waitForTimeout(150);
  check(await p.evaluate(() => document.getElementById('modal').classList.contains('hidden')), 'nothing opens it from the Board, not even a direct call');
  // ---------- from a Focus gradebook: LAST, FIRST MIDDLE in capitals ----------
  const q = await ctx.newPage(); q.on('pageerror', e => errs.push(e.message)); q.on('dialog', d => d.accept()); await q.goto('file://' + path.resolve(APP)); await q.evaluate(() => { localStorage.clear(); }); await q.reload(); await q.waitForTimeout(400);
  const acc = fs.readdirSync('fixtures').find(f => f.startsWith('course_acc')), on = fs.readdirSync('fixtures').find(f => f.startsWith('course_on'));
  await q.setInputFiles('#file', [path.resolve('fixtures', acc), path.resolve('fixtures', on)]); await q.waitForTimeout(800);
  for (const [f, per, pr] of [['focus_gradebook_pool_p1.csv', '1', 'acc'], ['focus_gradebook_pool_p2.csv', '2', 'on']]) { await q.setInputFiles('#file', [path.resolve('fixtures', f)]); await q.waitForTimeout(600); await pick(q, '[data-sec="__new__"]'); await q.waitForTimeout(200); await q.click(`#ncPeriod [data-p="${per}"]`); await q.click(`#ncPrep [data-prep="${pr}"]`); await q.click('#ncMake'); await q.waitForTimeout(700); }
  const gb = await q.evaluate(() => { const T = window.__tally, A = window.__all; const F = A.classLists('first'), L = A.classLists('full'); return ['period-1', 'period-2'].map(k => { const s = T.state.sections[k]; const first = F.find(c => c.key === k).names, full = L.find(c => c.key === k).names; return { n: A.classStudents(s).length, gbn: s.grades ? s.grades.students.length : -1, first, full, nice: A.classStudents(s).map(d => T.niceName(d.replace(/\s*\((ID …\w+|\d+)\)$/, ''))) }; }); });
  check(gb.every(c => c.n > 10 && c.first.length === c.n && c.full.length === c.n), 'a class made from a Focus gradebook lists every one of its students: ' + gb.map(c => c.first.length + ' of ' + c.n + ' (gradebook ' + c.gbn + ')').join(', '));
  check(gb.every(c => c.full.every(n => /^[A-Z]/.test(n) && n !== n.toUpperCase() && !/,/.test(n) && n.split(' ').length >= 2)), 'Focus capitals come out cased, "First Last", no comma: ' + gb[0].full.slice(0, 3).join(' | '));
  check(gb.every(c => JSON.stringify(c.full) === JSON.stringify(c.nice)), 'exactly the names the student page shows');
  check(gb.every(c => c.first.every((n, i) => n === c.full[i].split(' ')[0] || n.startsWith(c.full[i].split(' ')[0] + ' '))), 'and First names is each one\'s first name (with a last initial only when two share it)');
  const shown = await q.evaluate(() => { const A = window.__all, T = window.__tally; const s = T.state.sections['period-1']; A.openShow(s, s.grades.students[0]); const on = document.body.classList.contains('showMode'); A.openClassLists(); const hid = document.getElementById('modal').classList.contains('hidden'); A.closeShow(); return { on, hid }; });
  check(shown.on && shown.hid, 'nor from a student\'s Show page: ' + JSON.stringify(shown));
  const board = await q.evaluate(() => { const T = window.__tally; const m = document.getElementById('modal'); T.state.board = { saved: new Date().toISOString() }; window.__all.openClassLists(); const hid = m.classList.contains('hidden'); delete T.state.board; window.__all.openClassLists(); const opens = !m.classList.contains('hidden'); return { hid, opens }; });
  check(board.hid && board.opens, 'nor in a Tally that holds only a Board save (the same call opens it once that is gone): ' + JSON.stringify(board));
  await q.close();

  check(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); done();
})();
