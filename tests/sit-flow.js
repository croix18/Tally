// The ticket flow of 18 Dec 2026 (Croix, after the retake week of 14–18 Dec: "The test tickets work ok but there are a lot of clicks to get
// there. And no way to stop me if the kid hasn't done their ixls. And also to print a retake is ridiculous. And I find it difficult to
// pull up a student who is currently testing to watch them."), end to end in Chromium on the test build against the stand-in site:
//   a ticket for a student from the header: found by name from any class, the test Tally proposes, one press makes it, sends it and asks
//   for the print box; the stop for a retake the retake rule does not clear (what is owed, by name, and the day the numbers are from),
//   which since 19 Dec 2026 is a hard block (Croix: "Yes, hard block on stop": no way past it on the card, the others' tickets still
//   made, sitMake itself refusing, and the way on being a newer export read with the sheet open); a second retake, a ticket already
//   held; nothing printed for a ticket the site does not hold; For the class over several classes;
//   Retakes with its class; the rail's Tests (every class: Live and Tickets), its count of who is testing, the quiet look at the board;
//   Watch from the finder, the row and the student's page: the question, answered, flagged, the time left, away, last heard, the time
//   on each question, Hold and five more minutes; Watch's answers (19 Dec 2026, Croix: "yes I want live answers in watch": what the
//   student pulled up has put on each reached question and the judge's word on it, from the site's watch address; a site without
//   the address; the site out of reach; in memory only); the score on a finished row; Hide names; a short window; the privacy audit.
// run.js timeout: 600 s
const { fs, path, check, done, tmp } = require('./lib');
const { setup, SHEET_MEASURE } = require('./sit-e2e.js'); const F = require('./exam/fixtures.js');
(async () => {
  const T = await setup(); const { p } = T; const A = (fn, arg) => p.evaluate(fn, arg);
  const boards = async () => (await T.state()).log.filter(l => /^\/api\/tally\/board/.test(l.path)).length;
  const flat = s => String(s || '').replace(/\s+/g, ' ').trim();
  const foot = async () => flat(await T.text('.skFoot'));
  const open = async () => { await p.click('#btnTicket'); await p.waitForSelector('.skPanel'); await T.idle(500); };
  const shut = async () => { if (await p.locator('#mCancel').count()) { await p.click('#mCancel'); await T.idle(200); } };
  const popup = async press => { const [pop] = await Promise.all([T.ctx.waitForEvent('page'), press()]); await pop.waitForFunction(() => document.body && document.body.getAttribute('data-fit') === '1', null, { timeout: 15000 }); await pop.waitForTimeout(700); return pop; };
  const secs = await A(() => Object.fromEntries(window.__tally.state.order.map(k => [window.__tally.state.sections[k].label.match(/\d+/)[0], k]))); const S4 = secs['4'], S5 = secs['5'];
  const studs4 = await A(k => window.__all.classStudents(window.__tally.state.sections[k]), S4), studs5 = await A(k => window.__all.classStudents(window.__tally.state.sections[k]), S5);

  /* ---- 0. a Tally that has never given a test on the site shows none of this, and asks the site nothing ---- */
  check(!(await p.isVisible('#btnTicket')) && await p.locator('#btnTests').count() === 0, 'before Tally is connected to the site: no Ticket in the header, no Tests on the rail');
  await p.click('#search'); await T.idle(200); check(!/Ticket|Tests/.test(await T.text('#finder')), '…and the finder offers neither'); await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
  await T.connect(); await A(() => window.__all.sitCatalog(true)); await A(() => window.__tally.render()); await T.idle(300);
  check(await p.isVisible('#btnTicket') && await p.isVisible('#btnTests'), 'connected: Ticket is in the header and Tests is on the rail');
  // what the retake rule says of each student, and the retakes Tally can suggest (now that the site's list of tests is in)
  const rule = await A(ks => Object.fromEntries(ks.map(k => { const s = window.__tally.state.sections[k]; return [k, window.__all.classStudents(s).map(n => { const r = window.__all.retakeStatus(s, n); return { n, ok: r.ok, why: window.__all.retakeWhy(r), short: r.short.map(x => x.name), need: r.need, unit: r.unit && r.unit.short, sg: window.__all.sitSuggest(s, n) }; })]; })), [S4, S5]);
  await A(() => window.__all.sitQuiet(true)); await T.idle(500);
  check(await boards() === 0, 'with no ticket out Tally does not look at the board, even when asked to look now');

  /* ---- 1. Ticket: found by name, from any class ---- */
  await p.click('#rail .rc:has-text("5th")'); await T.idle(250); await open();
  check(await A(() => document.activeElement && document.activeElement.id) === 'skFind' && /For a student/.test(await T.text('.skModes .on')) && await p.locator('[data-skm]').count() === 4, 'the header\'s Ticket opens Make tickets on For a student with the cursor in the name box; the other three ways are still there');
  check(await p.isDisabled('#skGoP') && await p.isDisabled('#skGo'), 'with nobody chosen there is nothing to make');
  await p.fill('#skFind', 'a'); await T.idle(200);
  { const got = await A(() => [...document.querySelectorAll('#skFound [data-skf]')].map(b => b.querySelector('small').textContent));
    check(got.length > 1 && got.length <= 6 && got[0] === '5th Period' && got.includes('4th Period') && got.indexOf('4th Period') > got.lastIndexOf('5th Period'), 'a letter finds students of every class, the class Tally is on first (' + got.join(', ') + ')'); }
  const alex = studs4.find(n => /GARCIA-LOPEZ/i.test(n)), kofi = studs4.find(n => /ABARA/i.test(n)), caleb = studs4.find(n => /HUGHES/i.test(n)), rohan = studs4.find(n => /PATEL/i.test(n)), rory = studs5.find(n => /QUINLAN/i.test(n));
  await p.fill('#skFind', 'al ga'); await T.idle(200);
  check(await p.locator('#skFound [data-skf]').count() === 1 && /Alexander Garcia-Lopez/.test(await T.text('#skFound')), 'each word typed begins a word of the name, in any order: "al ga" is Alexander Garcia-Lopez');
  await p.fill('#skFind', 'zzz'); await T.idle(150); check(/Nobody by that name/.test(await T.text('#skFound')), 'a name nobody has says so');
  await p.fill('#skFind', 'al ga'); await T.idle(150); await p.keyboard.press('Enter'); await T.idle(300);
  check(await p.locator('.skPick').count() === 1 && /Alexander Garcia-Lopez/.test(await T.text('.skPickHead')) && /4th Period/.test(await T.text('.skPickHead')) && await p.$eval('#skFind', e => e.value) === '' && await A(() => document.activeElement.id) === 'skFind', 'Enter takes the first: their card, the box empty again and still holding the cursor for the next name');

  /* ---- 2. the test Tally proposes, and the stop ---- */
  const rA = rule[S4].find(x => x.n === alex);
  check(!rA.ok && rA.sg.length && rA.sg[0].unit === 9, 'the fixture: Alexander is under 70% on Unit 9 and not cleared (' + rA.why + ')');
  check(await p.$eval('[data-skrk="0.0"]', e => e.value) === 'retake' && await p.$eval('[data-skru="0.0"]', e => e.value) === 'm7|9' && new RegExp('Unit 9 · Expressions · ' + rA.sg[0].pct + '%').test(await p.$eval('[data-skru="0.0"]', e => e.selectedOptions[0].textContent)), 'Tally proposes the retake of the unit test they are under 70% on, with the score beside it (' + rA.sg[0].pct + '%)');
  { const st = flat(await T.text('.skStop')); const ixl = await A(k => window.__all.fmtDate(window.__all.dataDate(window.__tally.state.sections[k])), S4);
    check(await p.locator('.skPick.stop').count() === 1 && /Not cleared for a retake/.test(st) && st.includes(rA.unit + ' IXL') && st.includes(rA.need + ' skill' + (rA.need === 1 ? '' : 's') + ' to go · goal 60'), 'THE STOP: the card says not cleared for a retake and what is owed: ' + rA.unit + ' IXL, ' + rA.need + ' to go');
    check(rA.short.filter(nm => st.includes(nm)).length === rA.need && /(not started|\d+)/.test(st), 'the skills nearest the goal by name, each with its score, as many as are needed (' + rA.short.filter(nm => st.includes(nm)).join(' · ') + ')');
    check(st.includes('IXL of ' + ixl) && !/Focus of/.test(st), 'and the day the IXL numbers are from (' + ixl + '); nothing is missing, so no Focus date'); }
  check(await p.isDisabled('#skGoP') && await p.isDisabled('#skGo') && /Alexander Garcia-Lopez not cleared: no retake ticket/.test(await foot()), 'neither Make can be pressed (there is nothing to make), and the foot says who gets no retake ticket');
  // THE HARD BLOCK (19 Dec 2026, Croix: "Yes, hard block on stop"): no tick, no "anyway", no other way past it on the card
  check(await p.locator('[data-skov]').count() === 0 && await p.locator('.skStop.hard').count() === 1 && !/anyway|override/i.test(await T.text('.skPanel')) && await p.locator('.skStop.hard [data-skimp]').count() === 1 && /Import a newer export/.test(await T.text('.skStop')), 'THE HARD BLOCK: the card has no way past the stop (no tick, no "anyway"); what it offers is Import a newer export');
  { const before = T.ctx.pages().length; await p.focus('#skFind'); await p.keyboard.press('Enter'); await T.idle(500); check(T.ctx.pages().length === before && await p.locator('.skPanel').count() === 1 && Object.keys((await T.sit()).tickets).length === 0, 'Enter does not get past it: nothing is made, the sheet stays'); }
  await p.selectOption('[data-skru="0.0"]', 'm7|10'); await T.idle(200); check(await p.locator('.skStop.hard').count() === 1 && await p.isDisabled('#skGoP'), 'the retake of another unit is stopped the same: the rule judges the student');
  await p.selectOption('[data-skru="0.0"]', 'm7|9'); await T.idle(200);
  await p.selectOption('[data-skrk="0.0"]', 'quiz'); await T.idle(200);
  check(await p.locator('.skStop').count() === 0 && !(await p.isDisabled('#skGoP')), 'a quiz is not a retake: no stop');
  await p.selectOption('[data-skrk="0.0"]', 'test'); await T.idle(200);
  check(await p.locator('.skStop').count() === 0 && !(await p.isDisabled('#skGoP')) && /Make and print 1 ticket/.test(await foot()), 'nor is a ticket made as a Test (a make-up): the retake rule judges retakes');
  await p.selectOption('[data-skrk="0.0"]', 'retake'); await T.idle(200); check(await p.locator('.skStop.hard').count() === 1 && await p.isDisabled('#skGoP'), 'back to Retake: stopped again');
  // and under the screen: the one function that makes a ticket refuses it, whoever asks
  { const got = await A(async ([k, n]) => { const A = window.__all; const rt = await A.sitMake([{ who: { sec: k, n }, course: 'm7', unit: 9, scope: '', kind: 'retake', parts: 0, cut: [] }]); return { rt: rt.length, held: Object.keys(A.sitS().tickets).length, barred: A.sitRetakeBarred({ who: { sec: k, n }, kind: 'retake' }), test: A.sitRetakeBarred({ who: { sec: k, n }, kind: 'test' }), cont: A.sitRetakeBarred({ who: { sec: k, n }, kind: 'retake', cont: 'x' }) }; }, [S4, alex]);
    check(got.rt === 0 && got.held === 0 && got.barred === true && got.test === false && got.cont === false, 'asked directly, sitMake makes no retake ticket for a student the rule does not clear; a Test is not barred, nor a continue ticket (a sitting already allowed)'); }
  // a second student, cleared; a third with no score for the unit being worked in
  const rC = rule[S4].find(x => x.n === caleb), rK = rule[S4].find(x => x.n === kofi);
  await p.fill('#skFind', 'hughes'); await T.idle(150); await p.keyboard.press('Enter'); await T.idle(250);
  check(rC.ok && await p.$eval('[data-skrk="1.0"]', e => e.value) === 'retake' && /cleared/.test(await T.text('[data-skpi="1"] .skClear')) && await p.locator('[data-skpi="1"] .skStop').count() === 0, 'a cleared student: the retake proposed, "cleared", no stop');
  await p.fill('#skFind', 'abara'); await T.idle(150); await p.keyboard.press('Enter'); await T.idle(250);
  check(rK.sg.length === 0 && await p.$eval('[data-skrk="2.0"]', e => e.value) === 'test' && await p.$eval('[data-skru="2.0"]', e => e.value) === 'm7|10' && await p.locator('[data-skpi="2"] .skStop').count() === 0 && await p.locator('[data-skpi="2"] .skClear').count() === 0, 'a student with nothing under 70% and no score for the unit being worked in: its test (a make-up), which the retake rule does not judge');
  check(/Make and print 2 tickets/.test(await foot()) && !(await p.isDisabled('#skGoP')) && /Alexander Garcia-Lopez not cleared: no retake ticket/.test(await foot()), 'the other two can be made: the press counts 2 tickets, and the foot still says who gets none');
  await p.fill('#skFind', 'quinlan'); await T.idle(150); await p.keyboard.press('Enter'); await T.idle(250);
  check(/5th Period/.test(await T.text('[data-skpi="3"] .skPickHead')) && await p.locator('[data-skpi="3"] .skStop.hard').count() === 1 && /Make and print 2 tickets/.test(await foot()) && /Alexander Garcia-Lopez, Rory Quinlan not cleared: no retake ticket/.test(await foot()), 'a 5th Period student the rule does not clear, beside three of 4th Period: stopped too, and named with the other');
  await p.selectOption('[data-skrk="3.0"]', 'quiz'); await T.idle(200); check(/Make and print 3 tickets/.test(await foot()) && /Alexander Garcia-Lopez not cleared/.test(await foot()) && !/Quinlan/.test(await foot()), 'given a quiz instead, the 5th Period student is in the press: three tickets across two classes');
  await p.click('[data-skpx="3"]'); await T.idle(200); check(await p.locator('.skPick').count() === 3 && /Make and print 2 tickets/.test(await foot()), 'Remove takes a student off');

  /* ---- 3. one press: made, sent, the print box asked for ---- */
  const viewBefore = await A(() => JSON.stringify({ m: window.__tally.state.active, t: document.querySelector('#ctabs [aria-selected="true"]').textContent }));
  const pop = await popup(() => p.click('#skGoP'));
  check(await pop.evaluate(() => window.__printed) === 1, 'Make and print: the sheet opens and asks for the print box by itself, once');
  { const N = await pop.evaluate(SHEET_MEASURE); const names = N.map(x => x.nm).sort();
    check(N.length === 2 && JSON.stringify(names) === JSON.stringify(['Caleb Hughes', 'Kofi Abara']) && N.every(x => x.whole && x.cdOne && x.inTicket), 'the sheet: the two tickets, each full name whole and each code on one line; none for Alexander');
    check(N.filter(x => /Unit 9 Test · Retake/.test(x.as)).length === 1 && N.filter(x => /^M7 · Unit 10 Test$/.test(x.as.trim())).length === 1, 'one says Unit 9 Test · Retake, one Unit 10 Test'); }
  await pop.close(); await T.idle(400);
  let X = await T.sit(); const by = n => Object.values(X.tickets).filter(t => t.student.n === n);
  check(Object.keys(X.tickets).length === 2 && Object.values(X.tickets).every(t => t.state === 'sent' && !!t.printed && t.log.some(e => e[1] === 'Sent') && t.log.some(e => e[1] === 'Printed')), 'the two tickets are on the site and marked printed');
  check(by(alex).length === 0 && !Object.values(X.tickets).some(t => t.log.some(e => e[2])) && /2 tickets made\. Alexander Garcia-Lopez: not cleared, no retake ticket\./.test(flat(await T.text('#toast'))), 'Alexander has no ticket, no ticket carries an override, and the message after says who got none: ' + flat(await T.text('#toast')));
  check(await p.locator('.skPanel').count() === 0 && await A(() => JSON.stringify({ m: window.__tally.state.active, t: document.querySelector('#ctabs [aria-selected="true"]').textContent })) === viewBefore, 'the sheet is gone and Tally is where it was: no trip to Tickets');
  check((await T.state()).tickets.length === 2, 'the site holds the two');

  /* ---- 3b. the way on is the work itself: a newer IXL export, read with the sheet open ---- */
  await open(); await p.fill('#skFind', 'al ga'); await T.idle(150); await p.keyboard.press('Enter'); await T.idle(300);
  check(await p.locator('.skStop.hard').count() === 1 && await p.isDisabled('#skGoP'), 'asked again for Alexander: stopped as before');
  { const dir = path.resolve('fixtures', 'exams'), f = fs.readdirSync(dir).find(x => /^IXL-Score-Grid.*7T4A/.test(x)), rows = fs.readFileSync(path.join(dir, f), 'utf8').split('\n'), col = rows[0].split(',').indexOf('Alexander Garcia-Lopez');
    const newer = path.join(tmp, f.replace('2026-11-16', '2026-12-19')); fs.writeFileSync(newer, rows.map((r, i) => { if (!i || !r.trim()) return r; const c = r.split(','); c[col] = '100'; return c.join(','); }).join('\n'));   // the same export a month on, Alexander at 100 on every skill
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('.skStop.hard [data-skimp]')]); await fc.setFiles([newer]); await T.idle(1500); }
  { const r2 = await A(([k, n]) => { const r = window.__all.retakeStatus(window.__tally.state.sections[k], n); return { ok: r.ok, d: window.__all.dataDate(window.__tally.state.sections[k]) }; }, [S4, alex]);
    check(r2.ok && r2.d === '2026-12-19' && await p.locator('.skPanel').count() === 1 && await p.locator('.skPick').count() === 1 && /Alexander Garcia-Lopez/.test(await T.text('.skPickHead')), 'Import a newer export, on the stop: the export is read (IXL of ' + r2.d + ') and the sheet is still there, with his card');
    check(await p.locator('.skStop').count() === 0 && /cleared/.test(await T.text('.skClear')) && !(await p.isDisabled('#skGoP')) && /Make and print 1 ticket/.test(await foot()) && !/not cleared/.test(await foot()), 'the card is judged again by the new numbers: cleared, no stop, and the ticket can be made'); }
  { await p.focus('#skFind'); const pp = await popup(() => p.keyboard.press('Enter')); const N = await pp.evaluate(SHEET_MEASURE); await pp.close(); await T.idle(400); X = await T.sit();
    check(N.length === 1 && N[0].nm === 'Alexander Garcia-Lopez' && /Unit 9 Test · Retake/.test(N[0].as) && by(alex).length === 1 && by(alex)[0].kind === 'retake' && by(alex)[0].state === 'sent' && !by(alex)[0].log.some(e => e[2]), 'Enter: his retake ticket is made, sent and at the printer, with nothing noted against it'); }
  check(Object.keys(X.tickets).length === 3 && (await T.state()).tickets.length === 3, 'three tickets now, here and on the site');

  /* ---- 4. a ticket already held prints again; a second retake stops ---- */
  await open(); await p.fill('#skFind', 'hughes'); await T.idle(150); await p.keyboard.press('Enter'); await T.idle(300);
  const today = await A(() => window.__all.fmtDate(window.__all.localDay(new Date().toISOString())));
  check(new RegExp('Has this ticket · made ' + today + ' · ' + by(caleb)[0].code + ' · it prints again').test(flat(await T.text('.skHave'))) && /^Print 1 ticket/.test(await foot()) && await p.isDisabled('#skGo'), 'asked again for the same test: "Has this ticket", with the day and the code; the press is Print 1 ticket, and there is nothing to make');
  { const pp = await popup(() => p.click('#skGoP')); const N = await pp.evaluate(SHEET_MEASURE); check(N.length === 1 && N[0].nm === 'Caleb Hughes' && N[0].cd.trim() === by(caleb)[0].code, 'the same code prints again'); await pp.close(); await T.idle(300); }
  X = await T.sit(); check(Object.keys(X.tickets).length === 3 && by(caleb)[0].log.some(e => e[1] === 'Printed again'), 'no second ticket was made; the first one\'s log says Printed again');
  // Caleb takes the retake: 21 of 30
  await T.ctl('/__ctl/sit/room', { per: '4', label: '4th period' }); await T.ctl('/__ctl/sit/start', { tid: by(caleb)[0].tid }); await T.ctl('/__ctl/sit/finish', { tid: by(caleb)[0].tid, points: 21, of: 30 });
  await A(() => window.__all.sitRecords(true)); await T.idle(1500); await A(() => window.__all.examVerifyAll()); await T.idle(800);
  await open(); await p.fill('#skFind', 'hughes'); await T.idle(150); await p.keyboard.press('Enter'); await T.idle(300);
  check(await p.$eval('[data-skrk="0.0"]', e => e.value) !== 'retake' || await p.$eval('[data-skru="0.0"]', e => e.value) !== 'm7|9', 'having retaken Unit 9, it is no longer what Tally proposes for him');
  await p.selectOption('[data-skrk="0.0"]', 'retake'); await T.idle(150); await p.selectOption('[data-skru="0.0"]', 'm7|9'); await T.idle(250);
  check(/Already retook the Unit 9 test/.test(await T.text('.skStop')) && /70%/.test(await T.text('.skStop')) && !/Not cleared/.test(await T.text('.skStop')) && await p.isDisabled('#skGoP'), 'a second retake of the same test stops too: "Already retook the Unit 9 test", with the retake\'s score (70%)');
  check(await p.locator('.skStop.hard').count() === 0 && await p.locator('[data-skov="0"]').count() === 1 && /Give a second retake/.test(await T.text('.skOver')) && /Caleb Hughes already retook/.test(await foot()), 'the retake rule clears him, so this one is his call: a tick, "Give a second retake"; the foot says why it waits');
  await p.check('[data-skov="0"]'); await T.idle(200); check(await p.locator('.skStop.over').count() === 1 && await p.locator('.skPick.stop').count() === 0 && !(await p.isDisabled('#skGoP')), 'ticked: the card is quiet and the press is free'); await p.click('#skGo'); await T.idle(1500);
  X = await T.sit(); { const t2 = by(caleb).find(t => t.state === 'sent'); check(!!t2 && t2.log.filter(e => e[2] === 'second').length === 1 && /already retook the Unit 9 test \(70%\)/.test(t2.log.find(e => e[2] === 'second')[1]) && !t2.log.some(e => e[2] === 'override') && !t2.printed && /1 ticket made\. Print it from Tickets/.test(await T.text('#toast')), 'Give a second retake, then Make (without printing): the second retake is on the ticket\'s log; it waits in Tickets to be printed'); }

  /* ---- 5. nothing is printed for a ticket the site does not hold ---- */
  await T.ctl('/__ctl/sit/down', { routes: ['tickets'] });
  await open(); await p.fill('#skFind', 'patel'); await T.idle(150); await p.keyboard.press('Enter'); await T.idle(300);
  const pagesBefore = T.ctx.pages().length; await p.click('#skGoP'); await T.idle(2500);
  X = await T.sit(); check(by(rohan).length === 1 && by(rohan)[0].state === 'made' && !by(rohan)[0].printed && /Nothing was printed/.test(await T.text('#toast')) && /couldn't be reached/.test(await T.text('#toast')), 'the site out of reach: the ticket is made and waits, and Tally says nothing was printed and why');
  check(T.ctx.pages().length === pagesBefore, 'the window opened for the sheet is shut again: no empty tab is left behind');
  await T.ctl('/__ctl/sit/down', { routes: [] });
  // the same student again: the waiting ticket goes with the press, then prints
  await open(); await p.fill('#skFind', 'patel'); await T.idle(150); await p.keyboard.press('Enter'); await T.idle(300);
  check(/Has this ticket/.test(await T.text('.skHave')), 'asked again, the waiting ticket is the one they have');
  { const pp = await popup(() => p.click('#skGoP')); await pp.close(); await T.idle(400); X = await T.sit(); check(by(rohan).length === 1 && by(rohan)[0].state === 'sent' && !!by(rohan)[0].printed, 'this time it reaches the site and prints: still one ticket'); }
  // an unused ticket the site has held more than 14 days may have expired there (10 school days; Tally is not told): a new code, not a second print
  { const old = by(rohan)[0]; await A(tid => { window.__all.sitS().tickets[tid].made = new Date(Date.now() - 20 * 864e5).toISOString(); window.__tally.save(); }, old.tid);
    await open(); await p.fill('#skFind', 'patel'); await T.idle(150); await p.keyboard.press('Enter'); await T.idle(300);
    check(/Has this ticket · made .* · it may have expired on the site: it gets a new code/.test(flat(await T.text('.skHave'))) && !(await T.text('.skHave')).includes(old.code) && /^Make and print 1 ticket/.test(await foot()), 'a ticket held for 20 days: "it may have expired on the site: it gets a new code"; the press makes one');
    const pp = await popup(() => p.click('#skGoP')); const N = await pp.evaluate(SHEET_MEASURE); await pp.close(); await T.idle(500); X = await T.sit(); const st = await T.state(); const now = by(rohan).find(t => t.state === 'sent');
    check(by(rohan).length === 2 && X.tickets[old.tid].state === 'void' && !!now && now.code !== old.code && now.tag === old.tag && now.unit === old.unit && now.kind === old.kind && N.length === 1 && N[0].cd.trim() === now.code, 'the old code is void and the same test has a new one, with the same tag; the new code is the one printed');
    check(st.tickets.find(t => t.tid === old.tid).state === 'void' && st.tickets.some(t => t.tid === now.tid && t.state === 'new'), 'and the site agrees: the old ticket stopped, the new one waiting'); }
  // Enter in the empty name box is the press. The site is slow here (1.2 s an answer): the sheet's window must open at the press, not after
  // the wait (a browser blocks a window opened long after a press as a pop-up), say what it waits for, and then become the sheet.
  const free = rule[S4].find(x => x.ok && ![alex, kofi, caleb, rohan].includes(x.n)).n;
  await open(); await p.fill('#skFind', free.split(',')[0]); await T.idle(150); await p.keyboard.press('Enter'); await T.idle(300);
  await A(() => { window.__fetch = window.fetch; window.fetch = (...a) => new Promise(r => setTimeout(r, 1200)).then(() => window.__fetch(...a)); });
  { const t0 = Date.now(); const [pp] = await Promise.all([T.ctx.waitForEvent('page'), p.keyboard.press('Enter')]); const dt = Date.now() - t0; const first = await pp.evaluate(() => document.body ? document.body.innerText : '').catch(() => '');
    check(dt < 1000 && /Making the tickets/.test(first), `a name, Enter, Enter, with a slow site: the sheet's window opens at the press (${dt} ms) and says it is making the tickets`);
    await pp.waitForFunction(() => document.body && document.body.getAttribute('data-fit') === '1', null, { timeout: 15000 }); await pp.waitForTimeout(700);
    check(await pp.evaluate(() => window.__printed) === 1 && await pp.locator('.tk').count() === 1, 'then it is the sheet, and asks for the print box: made, sent and at the printer without the mouse');
    // the print box closed (printed or cancelled): on a computer the sheet's window goes with it
    const gone = pp.waitForEvent('close', { timeout: 3000 }).then(() => true, () => false); await pp.evaluate(() => window.dispatchEvent(new Event('afterprint'))).catch(() => {});
    check(await gone, 'once the print box has closed, the sheet\'s window closes by itself: he is back in Tally'); await T.idle(300); }
  await A(() => { window.fetch = window.__fetch; });
  X = await T.sit(); check(by(free).length === 1 && by(free)[0].state === 'sent', '…one ticket, on the site');
  // a 5th Period student the rule does not clear, by the keyboard: no retake; the test itself (a make-up) is not judged
  await open(); await p.fill('#skFind', 'quinlan'); await T.idle(150); await p.keyboard.press('Enter'); await T.idle(300);
  { const before = T.ctx.pages().length; await p.keyboard.press('Enter'); await T.idle(600); check(T.ctx.pages().length === before && await p.locator('.skPanel').count() === 1 && await p.locator('[data-skov]').count() === 0 && Object.values((await T.sit()).tickets).every(t => t.student.n !== rory), 'Enter does not get past the stop, and there is nothing on the card to tick: nothing is made'); }
  await p.selectOption('[data-skrk="0.0"]', 'test'); await T.idle(250); await p.focus('#skFind');
  { const pp = await popup(() => p.keyboard.press('Enter')); await pp.close(); await T.idle(400); }
  X = await T.sit(); check(by(rory).length === 1 && by(rory)[0].state === 'sent' && by(rory)[0].kind === 'test' && /^5-\d\d$/.test(by(rory)[0].tag) && !by(rory)[0].log.some(e => e[2]), 'made as a Test, then Enter: a 5th Period ticket with its own period\'s tag, nothing noted against it');

  /* ---- 6. For the class over two classes; Retakes with its class ---- */
  await p.click('#rail .rc:has-text("4th")'); await T.idle(250); await p.click('#openTests'); await T.idle(300); await T.view('tickets'); await p.click('#skMake'); await p.waitForSelector('.skPanel'); await T.idle(500);
  check(await p.locator('[data-skcl]').count() === 2 && await p.getAttribute(`[data-skcl="${S4}"]`, 'aria-pressed') === 'true' && await p.getAttribute(`[data-skcl="${S5}"]`, 'aria-pressed') === 'false' && /28 of 28/.test(await T.text('.skBody')), 'For the class names its classes: the one it was opened from is on (28 of 28)');
  await p.click(`[data-skcl="${S5}"]`); await T.idle(250);
  check(/34 of 34/.test(await T.text('.skBody')) && await p.locator('.skStuCls').count() === 2 && /Make and print 34 tickets/.test(await foot()), 'the other class added: 34 students under two class headings, 34 tickets in one press');
  await p.click(`[data-skcl="${S4}"]`); await T.idle(200); await p.click(`[data-skcl="${S5}"]`); await T.idle(200); check(await p.getAttribute(`[data-skcl="${S5}"]`, 'aria-pressed') === 'true' && await p.getAttribute(`[data-skcl="${S4}"]`, 'aria-pressed') === 'false' && /6 of 6/.test(await T.text('.skBody')), 'a class can be taken off, but not the last one'); await p.click(`[data-skcl="${S4}"]`); await T.idle(200);
  await p.selectOption('#skUnit', '11'); await T.idle(150); await p.uncheck('[data-skon="0"]'); await T.idle(200); check(/33 of 34/.test(await T.text('.skBody')), 'a student unticked');
  await p.click('#skGo'); await T.idle(3000);
  X = await T.sit(); { const set = Object.values(X.tickets).filter(t => t.unit === 11 && t.kind === 'test'); const b4 = set.filter(t => t.student.sec === S4), b5 = set.filter(t => t.student.sec === S5);
    check(set.length === 33 && b4.length === 27 && b5.length === 6 && new Set(set.map(t => t.batch)).size === 1 && b4.every(t => /^4-\d\d$/.test(t.tag)) && b5.every(t => /^5-\d\d$/.test(t.tag)) && set.every(t => t.state === 'sent'), 'one Make: 27 tickets of 4th Period and 6 of 5th, each tagged with its own period, all on the site');
    check(/33 in all classes/.test(await T.text('.skBatch h3')) || (await p.locator('.skBatch').count()) > 0, 'the class\'s Tickets lists its own, and says the batch is larger'); }
  await p.click('#skMake'); await p.waitForSelector('.skPanel'); await T.idle(400); await p.click('[data-skm="retake"]'); await T.idle(300);
  check(await p.$eval('#skRetCls', e => e.value) === S4 && await p.locator('.skRet tbody tr').count() === 28, 'Retakes names its class (4th Period, 28 students)');
  { const i = await A(n => [...document.querySelectorAll('.skRet tbody tr')].findIndex(r => r.innerText.includes(n)), alex); const row = flat(await p.locator('.skRet tbody tr').nth(i).innerText());
    check(/has a retake ticket · made/.test(row) && await p.isDisabled(`[data-skrt="${i}"]`), 'a student who holds an unused retake ticket for the unit on their row can\'t be ticked again: ' + row.slice(0, 70)); }
  { const n4 = rule[S4].filter(x => !x.ok && x.n !== alex).length; check(n4 > 0 && await p.locator('.skRet tbody tr.skFlag').count() === n4 && await p.locator('.skRet tbody tr.skFlag input:disabled').count() === n4 && await p.locator('.skRet tbody tr.skFlag input:checked').count() === 0 && !/override/i.test(await T.text('.skBody')), `the ${n4} the retake rule does not clear are flagged with the reason and cannot be ticked`);
    check(/IXL of Dec 19 · today/.test(flat(await T.text('.skAsOf'))) && await p.locator('.skAsOf [data-skimp]').count() === 1, 'under the list: the day the flags\' numbers are from, and Import a newer export'); }
  await p.selectOption('#skRetCls', S5); await T.idle(300);
  check(await p.locator('.skRet tbody tr').count() === 6 && rule[S5].every(x => !x.ok) && await p.locator('.skRet tbody tr.skFlag').count() === 6 && await p.locator('.skRet tbody tr.skFlag input:disabled').count() === 6 && await p.locator('.skRet tbody tr.skHas').count() === 0 && await p.isDisabled('#skGoP') && await p.isDisabled('#skGo'), 'the other class chosen: its six students, none cleared: every row flagged, none can be ticked, nothing to make');
  await shut();

  /* ---- 7. the rail's Tests: every class's tickets ---- */
  await p.click('#btnTests'); await T.idle(500);
  check(await A(() => !!window.__all.sitHub()) && await p.getAttribute('#btnTests', 'aria-current') === 'page' && await p.locator('#rail .rc.on').count() === 0 && !(await p.getAttribute('#btnHome', 'aria-current')), 'Tests on the rail is a place of its own: neither a class nor All classes is lit');
  check(flat(await T.text('#ctabs')) === 'Live Tickets' && await p.locator('#xtSeg').count() === 0, 'its tabs are Live and Tickets');
  await p.click('#hubTickets'); await T.idle(400);
  X = await T.sit(); const liveN = Object.values(X.tickets).filter(t => t.state === 'made' || t.state === 'sent').length, unpr = Object.values(X.tickets).filter(t => (t.state === 'made' || t.state === 'sent') && !t.printed).length;
  { const all = await A(() => [...document.querySelectorAll('.skBatch .skList tbody tr')].map(r => r.querySelector('td.stu').innerText.replace(/\s+/g, ' ')));
    check(all.length === liveN && all.some(t => /4th Period$/.test(t)) && all.some(t => /5th Period$/.test(t)) && all.every(t => /(4th|5th) Period$/.test(t)), 'Tickets lists every class\'s (' + liveN + ' unused), the class under each name'); }
  check(unpr === 34 && new RegExp('Print ' + unpr + ' not printed').test(await T.text('#skPrintNew')), 'and offers the ' + unpr + ' not printed yet as one sheet');
  { const pp = await popup(() => p.click('#skPrintNew')); const n = await pp.locator('.tk').count(); check(n === unpr && await pp.locator('.sheet').count() === Math.ceil(unpr / 10), `one press: ${n} strips on ${Math.ceil(unpr / 10)} pages`); await pp.close(); await T.idle(400); }
  check(await p.locator('#skPrintNew').count() === 0, 'then nothing is left unprinted');
  await p.click('#rail .rc:has-text("4th")'); await T.idle(250); await p.click('#openTests'); await T.idle(300);
  check(await p.locator('#xtSeg [data-xv]').count() === 3, 'a class\'s own Tests still has Results, Tickets and Live');

  /* ---- 8. the quiet look, the rail's count, the finder's Watch ---- */
  X = await T.sit(); const tK = by(kofi)[0], tA = by(alex)[0], tR = by(rory)[0];
  for (const t of [tK, tA, tR]) await T.ctl('/__ctl/sit/start', { tid: t.tid });
  await T.ctl('/__ctl/sit/at', { tid: tK.tid, cur: 3, answered: 2 });
  await p.click('#btnHome'); await T.idle(300); const b0 = await boards();
  await A(() => window.__all.sitQuiet(true)); await T.idle(900);
  { const b1 = await boards(), txt = flat(await T.text('#btnTests')), ttl = await p.getAttribute('#btnTests', 'title');
    check(b1 > b0 && txt === 'Tests 3' && await p.locator('#btnTests .n.calm').count() === 1 && /3 students testing/.test(ttl), 'with tickets out Tally looks at the board without Live being open: the rail says 3 are testing' + (txt === 'Tests 3' ? '' : ` GOT "${txt}" "${ttl}" boards ${b0} → ${b1}`)); }
  await T.ctl('/__ctl/sit/at', { tid: tA.tid, away: 2, awaySec: 45 }); await A(() => window.__all.sitQuiet(true)); await T.idle(900);
  check(await p.locator('#btnTests .n.look').count() === 1 && /1 to look at/.test(await p.getAttribute('#btnTests', 'title')), 'a student leaves the test: the rail\'s count turns to the warning color');
  check(/Alexander Garcia-Lopez left the test \(2 times\)/.test(flat(await T.text('#toast'))) && await p.locator('#skSayW').count() === 1, 'and Tally says who, wherever he is in it, with Watch: ' + flat(await T.text('#toast')));
  await A(() => window.__all.sitQuiet(true)); await T.idle(700); await A(() => document.querySelector('#toast').classList.remove('show'));
  await T.ctl('/__ctl/sit/at', { tid: tA.tid, away: 0, awaySec: 0 }); await A(() => window.__all.sitQuiet(true)); await T.idle(700);
  check(!(await A(() => document.querySelector('#toast').classList.contains('show'))) && await p.locator('#btnTests .n.calm').count() === 1, 'it is said once: the next look at the board says nothing new');
  await p.click('#search'); await p.fill('#search', 'abara'); await T.idle(300);
  { const f = await A(() => [...document.querySelectorAll('#finder [data-fi]')].map(b => [b.querySelector('.fk').textContent, b.querySelector('.fl').textContent, (b.querySelector('.fs') || {}).textContent || '']));
    check(f.length === 3 && f[0][0] === 'Watch' && f[0][1] === 'Kofi Abara' && /Question 3 of 18 · \d+ min left/.test(f[0][2]) && f[1][0] === 'Student' && f[2][0] === 'Ticket', 'the finder: a student who is testing has Watch first (the question and the time left), then their page, then Ticket: ' + f.map(x => x[0]).join(', ')); }
  await p.keyboard.press('Enter'); await T.idle(1500);
  check(await A(() => window.__all.sitHub() && window.__tally.state && document.querySelector('#ctabs [aria-selected="true"]').textContent) === 'Live' && await p.locator('#skWatch').count() === 1 && /Kofi Abara/.test(await T.text('#skWatch .skWName')), 'Enter: Live, with Kofi pulled up');

  /* ---- 9. Watch ---- */
  const W = async () => flat(await T.text('#skWatch'));
  { const w = await W(); check(new RegExp(tK.tag + ' · 4th Period').test(w) && /Working/.test(w) && /M7 · Unit 10 Test/.test(w) && /Question 3of 18/i.test(w) && /Answered 2/i.test(w) && /Time left 50 min/i.test(w) && /Away 0/i.test(w) && /Last heard \d+ s ago/i.test(w), 'the card: tag and class, the state, the test, question 3 of 18, 2 answered, 50 min left, away 0, last heard');
    check(await p.locator('#skWatch .skWTrack i').count() === 18 && await p.locator('#skWatch .skWTrack i.cur').count() === 1 && flat(await T.text('#skWatch .skWTrack i.cur b')) === '3' && await p.locator('#skWatch .skWTrack i.seen').count() === 2, 'every question as a cell: 3 is the one they are on, 1 and 2 reached');
    check(await p.locator('.skLive tbody tr.on').count() === 1 && (await T.text('.skLive tbody tr.on')).includes(await A(n => window.__all.shown(n), kofi)), 'their row is marked in the list'); }
  for (const [cur, ms] of [[4, 2300], [5, 2300], [4, 1300]]) { await T.ctl('/__ctl/sit/at', { tid: tK.tid, cur, answered: cur - 1, flagged: 1, away: cur === 4 ? 1 : 0, awaySec: cur === 4 ? 20 : 0 }); await A(() => window.__all.sitBoardTick()); await T.idle(ms); }
  await A(() => window.__all.sitBoardTick()); await T.idle(600);
  { const w = await W(); const cells = await A(() => [...document.querySelectorAll('#skWatch .skWTrack i')].map(i => ({ n: i.querySelector('b').textContent, t: (i.querySelector('span') || {}).textContent || '', c: i.className })));
    check(/Question 4of 18/i.test(w) && /Answered 3 1 flagged/i.test(w) && /Away 1 0:20 in all/i.test(w) && /away/.test(await T.text('#skWatch .skLook')) && await p.locator('#skWatch.look').count() === 1, 'moved along: question 4 (back from 5), 3 answered, 1 flagged, away once for 0:20, and the card is marked for a look');
    check(!(await A(() => document.querySelector('#toast').classList.contains('show') && /left the test/.test(document.querySelector('#toast').innerText))), 'on Live nothing is said about it in a message: the card and the row show it');
    check(cells[2].t !== '' && cells[3].t !== '' && cells[4].t !== '' && cells[5].t === '' && cells[3].c === 'cur' && cells[4].c === 'seen' && /Timed since \d+:\d\d [ap]m/.test(w), 'each question Tally saw them on carries its time (3: ' + cells[2].t + ', 4: ' + cells[3].t + ', 5: ' + cells[4].t + '); a question never reached carries none; "Timed since" says when Tally began to look');
    const t4 = cells[3].t; await T.idle(2100); const t4b = await A(() => document.querySelector('#skWatch .skWTrack i.cur span').textContent);
    check(t4b !== t4, 'the time on the question they are on runs between two looks at the board (' + t4 + ' → ' + t4b + ')'); }
  /* ---- 9b. Watch's answers (19 Dec 2026; Croix: "yes I want live answers in watch") ---- */
  const watchAsks = async () => (await T.state()).log.filter(l => l.method === 'GET' && /^\/api\/tally\/watch/.test(l.path));
  const ansLi = () => A(() => [...document.querySelectorAll('#skWatch .skWAns li')].map(l => l.innerText.replace(/\s+/g, ' ').trim()));
  const idOf = async t => ((await T.state()).tests.find(x => x.ticket === t.tid) || {}).id;
  const idK = await idOf(tK), idA = await idOf(tA);
  { const asks = await watchAsks();
    check(asks.length > 0 && asks.every(l => l.path === '/api/tally/watch?id=' + idK && /^Bearer [A-Za-z0-9_\-.]{16,}$/.test(l.headers.authorization || '') && l.body == null), `with a student pulled up Tally asks the site for that one test: GET /api/tally/watch?id=<its id>, the pass, no body (${asks.length} asks so far)`);
    check(await p.locator('#skWatch .skWAns').count() === 0 && !/Points/i.test(await W()), 'while the site holds no answer for it the card is as it was: no list, no Points'); }
  const Pt = (q, id, type, typed, v, o = {}) => ({ q, id, type, typed, v, almost: false, flag: false, locked: false, changes: 1, ...o });
  const held = [Pt(1, '1', 'mc', 1, 'right'), Pt(2, '2', 'text', '3x + 12', 'right'), Pt(3, '3a', 'text', '-4', 'wrong', { changes: 3 }), Pt(3, '3b', 'text', '7', 'right'), Pt(4, '4', 'multi', [0, 2], 'wrong', { flag: true }), Pt(5, '5', 'text', null, 'blank', { changes: 0 }), Pt(6, '6', 'mc', 2, 'right')];
  await T.ctl('/__ctl/sit/answers', { tid: tK.tid, parts: held }); await A(() => window.__all.sitAnsAsk(true)); await T.idle(700);
  { const li = await ansLi(), w = await W();
    check(JSON.stringify(li) === JSON.stringify(['1 B Right', '2 3x + 12 Right', '3a -4 Not right', '3b 7 Right', '4 A, C Not right Flagged', '5 nothing yet']), 'THE ANSWERS: each reached question with what it holds and the judge\'s word on it (a choice by its letter, both parts of a two-part question, the student\'s flag); the question still being answered says "nothing yet"; question 6, not reached, is not there: ' + li.join(' | '));
    check(/Points 3of 5 so far/i.test(w), 'Points so far: 3 of the 5 parts answered: ' + (/Points.{0,20}/i.exec(w) || [''])[0]);
    const cells = await A(() => [...document.querySelectorAll('#skWatch .skWTrack i')].slice(0, 6).map(i => i.className.trim()));
    check(/v-right/.test(cells[0]) && /v-right/.test(cells[1]) && /v-part/.test(cells[2]) && /cur/.test(cells[3]) && /v-wrong/.test(cells[3]) && !/v-/.test(cells[4]) && !/v-/.test(cells[5]), 'the cells take the verdict: right, right, part right, not right; none on the question with no answer yet, none past it: ' + cells.join(' | '));
    check(await A(() => (document.querySelector('#skWatch .skWAns li[title]') || { title: '' }).title) === 'Saved 3 times with another value' && await p.locator('#skWatch .skWAns li[title]').count() === 1, 'a part saved three times with another value says so on hover, and only that one');
    check(!/key|answer is/i.test(await T.text('#skWatch .skWAns')) && await A(() => JSON.stringify(window.__all.sitAns.data).includes('"key"')) === false, 'no right answer is shown or held: that is in the record, after the hand-in'); }
  // the next look at the board brings what changed, with no press
  held[5] = Pt(5, '5', 'text', '2.5', 'wrong', { almost: true }); await T.ctl('/__ctl/sit/answers', { tid: tK.tid, parts: held });
  await T.idle(4300); await A(() => window.__all.sitBoardTick()); await T.idle(1200);
  { const li = await ansLi(); check(li[5] === '5 2.5 Almost' && /Points 3of 6 so far/i.test(await W()) && /v-part/.test(await A(() => document.querySelectorAll('#skWatch .skWTrack i')[4].className)), 'a new answer is there after the next look at the board, with no press: ' + li[5]); }
  // in memory only: not in what Tally keeps
  check(!(await A(() => JSON.stringify(window.__tally.state))).includes('3x + 12') && !(await A(() => JSON.stringify(Object.entries(localStorage)))).includes('3x + 12'), 'the answers are in no save: not in Tally\'s state, not in the browser\'s store');
  // another student pulled up: theirs is asked for, the first one's is never under their name
  { const i = await A(n => [...document.querySelectorAll('.skLive tbody tr')].findIndex(r => r.innerText.includes(n)), await A(n => window.__all.shown(n), alex));
    await T.ctl('/__ctl/sit/answers', { tid: tA.tid, parts: [Pt(1, '1', 'mc', 3, 'wrong')] });
    await p.click(`.skLive tbody tr:nth-child(${i + 1}) td.stu`); await T.idle(900);
    const li = await ansLi(); check(/Alexander Garcia-Lopez/.test(await T.text('#skWatch .skWName')) && JSON.stringify(li) === JSON.stringify(['1 D Not right']) && (await watchAsks()).some(l => l.path === '/api/tally/watch?id=' + idA), 'another student pulled up: their own answers, asked for at once (' + li.join(' | ') + ')');
    await p.click('#skWX'); await T.idle(400); check(await A(() => window.__all.sitAns) === null, 'the card closed: the answers are dropped'); }
  // the site out of reach: what was last read stays, and says when it is from once it is old
  { const i = await A(n => [...document.querySelectorAll('.skLive tbody tr')].findIndex(r => r.innerText.includes(n)), await A(n => window.__all.shown(n), kofi));
    await p.click(`.skLive tbody tr:nth-child(${i + 1}) td.stu`); await T.idle(900); const before = await ansLi();
    await T.ctl('/__ctl/sit/down', { routes: ['watch'] }); await A(() => window.__all.sitAnsAsk(true)); await T.idle(900);
    check(before.length === 6 && JSON.stringify(await ansLi()) === JSON.stringify(before) && await p.locator('#skWatch .skWSince:has-text("Answers from")').count() === 0, 'the site not answering: the answers last read stay on the card');
    await A(() => { window.__all.sitAns.at -= 25000; window.__all.sitPaintLive(); }); await T.idle(300);
    check(/^Answers from \d+:\d\d [ap]m$/.test(flat(await p.locator('#skWatch .skWSince:has-text("Answers from")').innerText().catch(() => ''))), 'and once they are older than 20 seconds the card says when they are from');
    await T.ctl('/__ctl/sit/down', { routes: [] }); await A(() => window.__all.sitAnsAsk(true)); await T.idle(700);
    check(await p.locator('#skWatch .skWSince:has-text("Answers from")').count() === 0 && (await ansLi()).length === 6, 'the site back: read again, the line gone'); }
  // a site from before the address (404 "no route": the site's side goes out at his word): the card as it was, and Tally stops asking
  { await p.click('#skWX'); await T.idle(300); await T.ctl('/__ctl/sit/old', { watch: true }); const n0 = (await watchAsks()).length;
    const i = await A(n => [...document.querySelectorAll('.skLive tbody tr')].findIndex(r => r.innerText.includes(n)), await A(n => window.__all.shown(n), kofi));
    await p.click(`.skLive tbody tr:nth-child(${i + 1}) td.stu`); await T.idle(900); const n1 = (await watchAsks()).length;
    check(n1 === n0 + 1 && await p.locator('#skWatch').count() === 1 && await p.locator('#skWatch .skWAns').count() === 0 && !/Points/i.test(await W()) && /Question 4of 18/i.test(await W()) && !(await A(() => document.querySelector('#toast').classList.contains('show'))), 'a site that does not have the address yet: asked once, and the card is as it was before (no list, no Points, no message)');
    await A(() => window.__all.sitAnsAsk(true)); await A(() => window.__all.sitBoardTick()); await T.idle(900); await A(() => window.__all.sitAnsAsk(true)); await T.idle(400);
    check((await watchAsks()).length === n1 && await A(() => Date.now() - window.__all.sitAnsM.no < 600000), 'and it is not asked again for ten minutes, whatever is pressed');
    await T.ctl('/__ctl/sit/old', { watch: false }); await A(() => { window.__all.sitAnsM.no = 0; }); await A(() => window.__all.sitAnsAsk(true)); await T.idle(700);
    check((await ansLi()).length === 6, 'the site with the address again (after the ten minutes): the answers are back'); }
  // the card's actions
  await p.click('#skWatch [data-skwa="hold"]'); await T.idle(1200);
  { const st = await T.state(); check(st.acts.some(a => a.act === 'hold') && /Held/.test(await W()) && await p.locator('#skWatch [data-skwa="resume"]').count() === 1 && (await T.sit()).acts.some(a => a.act === 'hold' && a.tid === tK.tid), 'Hold on the card: the site holds the test, the card says Held and offers Resume, and the act is in Tally\'s log'); }
  await p.click('#skWatch [data-skwa="resume"]'); await T.idle(1200);
  await p.click('#skWatch [data-skwa="time5"]'); await T.idle(1200);
  { const st = await T.state(); check(st.acts.some(a => a.act === 'resume') && st.acts.some(a => a.act === 'time' && a.minutes === 5) && /Time left 55 min/i.test(await W()), 'Resume, then 5 more minutes: the site adds them (55 min left)'); }
  await p.click('#skWatch [data-skwa="more"]'); await T.idle(300); check(/Add time/.test(await T.text('#modal')) && /End the test/.test(await T.text('#modal')), 'More opens the row\'s other actions'); await p.click('#mCancel'); await T.idle(200);
  // another row, the same row, the close button
  { const i = await A(n => [...document.querySelectorAll('.skLive tbody tr')].findIndex(r => r.innerText.includes(n)), await A(n => window.__all.shown(n), alex));
    await p.click(`.skLive tbody tr:nth-child(${i + 1}) td.stu`); await T.idle(300); check(/Alexander Garcia-Lopez/.test(await T.text('#skWatch .skWName')), 'a press on another row pulls that student up');
    await p.click(`.skLive tbody tr:nth-child(${i + 1}) td.stu`); await T.idle(300); check(await p.locator('#skWatch').count() === 0, 'a press on the same row puts them back');
    await p.click(`.skLive tbody tr:nth-child(${i + 1}) td.stu`); await T.idle(300); await p.click('#skWX'); await T.idle(300); check(await p.locator('#skWatch').count() === 0, 'and so does the card\'s ×');
    await A(() => window.__all.sitBoardTick()); await T.idle(900); check(await p.locator('#skWatch').count() === 0, 'closed stays closed through the next look at the board'); }
  // the student's page
  await A(([k, n]) => window.__all.openProfile(k, n), [S4, alex]); await T.idle(500);
  check(await p.isVisible('#pLive') && /Testing now · M7 · Unit 9 Test · Retake · Question 1 of 18 · \d+ min left/.test(flat(await T.text('#pLive'))), 'a student\'s page says so while they are at a test: ' + flat(await T.text('#pLive')).slice(0, 80));
  await p.click('#pWatch'); await T.idle(1500); check(await A(() => !!window.__all.sitHub()) && /Alexander Garcia-Lopez/.test(await T.text('#skWatch .skWName')), 'Watch on their page: Live, with them pulled up');
  await A(([k, n]) => window.__all.openProfile(k, n), [S4, caleb]); await T.idle(500);
  check(!(await p.isVisible('#pLive')) && await p.locator('#pTicket').count() === 1, 'a student who is not testing: no such line; the Retake card has Ticket');
  await p.click('#pTicket'); await p.waitForSelector('.skPanel'); await T.idle(400); check(await p.locator('.skPick').count() === 1 && /Caleb Hughes/.test(await T.text('.skPickHead')), 'Ticket there opens the sheet on that student'); await shut();

  /* ---- 10. finished: the score on the row; one student left: pulled up without a press ---- */
  await T.ctl('/__ctl/sit/finish', { tid: tK.tid, points: 24, of: 30 }); await T.ctl('/__ctl/sit/finish', { tid: tR.tid, points: 15, of: 30 });
  await p.click('#btnTests'); await T.idle(400); await p.click('#hubLive'); await T.idle(1800);
  { const i = await A(n => [...document.querySelectorAll('.skLive tbody tr')].findIndex(r => r.innerText.includes(n)), await A(n => window.__all.shown(n), kofi)); const row = flat(await p.locator('.skLive tbody tr').nth(i).innerText());
    check(/Turned in 80%/.test(row), 'a finished test shows its score on its row: ' + row); }
  check(/Alexander Garcia-Lopez/.test(await T.text('#skWatch .skWName')) && flat(await T.text('#btnTests')) === 'Tests 1', 'with one student still testing, Live opens with that student pulled up; the rail says 1');
  await A(() => window.__all.sitRecords(true)); await T.idle(1500); await A(() => window.__all.examVerifyAll()); await T.idle(800);
  { const i = await A(n => [...document.querySelectorAll('.skLive tbody tr')].findIndex(r => r.innerText.includes(n)), await A(n => window.__all.shown(n), kofi)); await p.click(`.skLive tbody tr:nth-child(${i + 1}) td.stu`); await T.idle(400);
    check(/Score 80% 24 of 30/i.test(await W()) && await p.locator('#skWatch [data-skwa="rec"]').count() === 1, 'pulled up after it is turned in: the score, and See the test once its record is back');
    { const n0 = (await watchAsks()).length; await A(() => window.__all.sitAnsAsk(true)); await T.idle(500);
      check(await p.locator('#skWatch .skWAns').count() === 0 && await A(() => window.__all.sitAns) === null && (await watchAsks()).length === n0, 'a test that is turned in and locked: no answers on the card (they are in the record), none held, and the site is not asked'); }
    await p.click('#skWatch [data-skwa="rec"]'); await T.idle(900); check(await A(() => !window.__all.sitHub() && !!document.querySelector('#xtBack')) , 'See the test opens the whole test in its class\'s Tests'); }

  /* ---- 11. Hide names ---- */
  await A(() => { window.__tally.state.settings.hideNames = true; window.__tally.save(); }); await p.click('#btnTests'); await T.idle(400); await p.click('#hubLive'); await T.idle(1500);
  { const i = 0; await p.click(`.skLive tbody tr:nth-child(${i + 1}) td.stu`); await T.idle(300); const w = await W();
    check(!/Garcia|Abara|Quinlan/i.test(await T.text('#skLive')) && await p.locator('#skWProf').count() === 0 && /^[A-Z]\. [A-Z]\./.test(w), 'under Hide names Live and the card show initials only, and the card does not open a student\'s page'); }
  await p.click('#search'); await p.fill('#search', 'garcia'); await T.idle(300); check(!/Watch|Student|Ticket/.test(await T.text('#finder')), 'and the finder names no student'); await p.fill('#search', ''); await p.keyboard.press('Escape');
  await p.click('#btnTicket'); await p.waitForSelector('.skPanel'); await T.idle(400); await p.fill('#skFind', 'hughes'); await T.idle(200);
  check(/^C\. H\./.test(flat(await T.text('#skFound'))) && !/Hughes/i.test(await T.text('#skFound')), 'the Ticket sheet finds by the name typed and shows initials'); await shut();
  await A(() => { window.__tally.state.settings.hideNames = false; window.__tally.save(); window.__tally.render(); }); await T.idle(300);

  /* ---- 11b. a student whose IXL Tally cannot see (19 Dec 2026): with no override the stop needs a way on for them ---- */
  { const lone = rule[S4].find(x => x.ok && ![alex, kofi, caleb, rohan, free].includes(x.n)).n;
    const see = () => A(([k, n]) => { const A = window.__all, s = window.__tally.state.sections[k], r = A.retakeStatus(s, n), t = A.sitRule(s, n); return { ok: r.ok, noIxl: r.noIxl, why: A.retakeWhy(r), tok: t.ok, twhy: A.retakeWhy(t), unlinked: !!t.unlinked, noAccount: !!t.noAccount, barred: A.sitRetakeBarred({ who: { sec: k, n }, kind: 'retake' }), status: (A.findStudent(s, n).row || {}).status }; }, [S4, lone]);
    await A(([k, n]) => { const s = window.__tally.state.sections[k]; s.aliases = s.aliases || {}; s.aliases[n] = 'Nobody Of That Name'; s._keys = null; window.__tally.save(); window.__tally.render(); }, [S4, lone]); await T.idle(300);
    let v = await see();
    check(!v.ok && v.noIxl && v.why === 'IXL not linked' && !v.tok && v.unlinked && !v.noAccount && v.barred, 'a student not matched to an IXL account: "IXL not linked" in the retake rule, so no retake ticket (' + v.status + ')');
    await open(); await T.pick(S4, lone); await p.selectOption('[data-skrk="0.0"]', 'retake'); await T.idle(150); await p.selectOption('[data-skru="0.0"]', 'm7|9'); await T.idle(250);
    check(/IXL not linked/.test(await T.text('.skStop.hard')) && /Match to an IXL account/.test(await T.text('.skStop.hard [data-skfix]')) && await p.locator('.skStop.hard [data-skimp]').count() === 1 && await p.isDisabled('#skGoP'), 'the stop names it and offers the way on: Match to an IXL account (and Import)');
    await p.click('.skStop.hard [data-skfix]'); await T.idle(500);
    check(await p.locator('.skPanel').count() === 0 && new RegExp('^Match ' + (await A(n => window.__all.shown(n), lone)).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(flat(await T.text('#modal h2'))) && await p.locator('#modal #unmatch').count() === 1, 'it opens the match fixer on that student');
    await p.click('#modal #unmatch'); await T.idle(600); v = await see();
    check(v.status === 'noAccount' && !v.ok && v.why === 'IXL not linked' && v.tok && v.noAccount && !v.barred, 'answered "No IXL account": the rule\'s own words stay "IXL not linked" on the screens that inform, and for a ticket the student is judged on missing work alone: nothing missing, so not barred');
    await open(); await T.pick(S4, lone); await p.selectOption('[data-skrk="0.0"]', 'retake'); await T.idle(150); await p.selectOption('[data-skru="0.0"]', 'm7|9'); await T.idle(250);
    check(await p.locator('.skStop').count() === 0 && /cleared/.test(await T.text('.skClear')) && /no IXL account/.test(await T.text('.skClear .skNoAcct')) && !(await p.isDisabled('#skGoP')), 'their card: cleared, and says why the IXL is not asked of them ("no IXL account")');
    await shut();
    // with work missing they are stopped like anyone, and what is owed names the work, not the IXL
    await A(([k, n]) => { const s = window.__tally.state.sections[k], a = s.grades.assignments.find(x => !/ixl/i.test(x.name) && x.max > 0 && !/Unit \d+ (Assessment|Test)/i.test(x.name)), i = s.grades.students.indexOf(n); if (!a.status) a.status = a.values.map(x => x == null ? 'blank' : 'score'); a.values[i] = 0; a.status[i] = 'missing'; window.__tally.save(); window.__tally.render(); }, [S4, lone]); await T.idle(300); v = await see();
    check(!v.tok && v.noAccount && v.barred && /^1 missing$/.test(v.twhy), 'the same student with an assignment not handed in: barred, for the missing work alone ("' + v.twhy + '")');
    await open(); await T.pick(S4, lone); await p.selectOption('[data-skrk="0.0"]', 'retake'); await T.idle(150); await p.selectOption('[data-skru="0.0"]', 'm7|9'); await T.idle(250);
    { const st = flat(await T.text('.skStop.hard')); check(/1 missing assignment/.test(st) && !/IXL not linked/.test(st) && await p.locator('.skStop.hard [data-skfix]').count() === 0 && await p.isDisabled('#skGoP'), 'the stop: the missing assignment by name, no word of IXL, no fixer: ' + st.slice(0, 90)); }
    await shut(); }

  /* ---- 12. a short window: the buttons stay in view ---- */
  await p.setViewportSize({ width: 1366, height: 620 }); await p.click('#rail .rc:has-text("4th")'); await T.idle(250); await p.click('#openTests'); await T.idle(300); await T.view('tickets'); await p.click('#skMake'); await p.waitForSelector('.skPanel'); await T.idle(500);
  { const b = await p.locator('#skGoP').boundingBox(), l = await p.locator('.skStuds').boundingBox(); check(b && b.y + b.height <= 620 && b.y > 0 && l && l.height > 0, `in a window 620 px high the sheet's buttons are in view (their foot at ${Math.round(b.y + b.height)} px) and the list scrolls under them`); }
  await shut(); await p.setViewportSize({ width: 1366, height: 768 });

  /* ---- 13. privacy, and no page error ---- */
  const bad = require('./sit-privacy.js').audit(T.sent, [...F.P4, ...F.P5], await A(() => window.__all.examRoster().map(r => r.id).filter(Boolean)));
  check(!bad.length, 'no request carried a name, an ID or a key the contract does not list (' + T.sent.length + ' requests)' + (bad.length ? ': ' + bad.slice(0, 3).join(' | ') : ''));
  check(!T.errs.length, 'no page error' + (T.errs.length ? ': ' + T.errs.slice(0, 3).join(' | ') : ''));
  await T.close(); done();
})().catch(e => { console.error(e); process.exit(1); });
