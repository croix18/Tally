// Tickets, end to end in Chromium (12 Dec 2026): the test build from file://, talking to the stand-in for the site's ticket
// addresses (tests/exam/site.js + tests/exam/sit.js) over real HTTP on 127.0.0.1 (the test build's CSP allows it), so every
// request is a real cross-origin request with its preflight. Synthetic classes only: 4th Period (28) and 5th Period (6), the
// Tests fixtures. Every request the page sends is kept and handed to the privacy check at the end (tests/sit-privacy.js does
// the same over its own flows). Screenshots go to $SHOTS (default: the suite's temp folder).
// run.js timeout: 600 s
const { chromium, fs, path, exe, check, done, tmp, pick, APP } = require('./lib');
const SITE = require('./exam/site.js'); const F = require('./exam/fixtures.js'); const http = require('http');
const SHOTS = process.env.SHOTS || tmp; fs.mkdirSync(SHOTS, { recursive: true });
const FX = n => path.resolve('fixtures', 'exams', n);
const ctl = (site, p, body) => new Promise((res, rej) => { const d = JSON.stringify(body || {}); const r = http.request(site.url + p, { method: 'POST', headers: { 'Content-Type': 'application/json' } }, x => { let t = ''; x.on('data', c => t += c); x.on('end', () => { try { res(JSON.parse(t)); } catch (e) { rej(e); } }); }); r.on('error', rej); r.end(d); });
module.exports.setup = setup;
// a printed sheet, measured in the page: each ticket's name (whole: nothing hidden sideways or below; how many lines; its size), the
// code on one line, every line inside the ticket, the ticket inside its page
const SHEET_MEASURE = () => [...document.querySelectorAll('.tk')].map(t => { const nm = t.querySelector('.nm'), cd = t.querySelector('.cd'), r = t.getBoundingClientRect(), sh = t.closest('.sheet').getBoundingClientRect();
  const nmF = parseFloat(getComputedStyle(nm).fontSize), h = nm.getBoundingClientRect().height, cdF = parseFloat(getComputedStyle(cd).fontSize);
  const nb = nm.querySelector('.nb');
  return { nm: nm.innerText.replace(/\s+/g, ' ').trim(), nmF, lines: Math.round(h / (nmF * 1.2)), lastWhole: !nb || nb.getClientRects().length === 1, whole: nm.scrollWidth <= nm.clientWidth + 1 && nm.scrollHeight <= nm.clientHeight + 1 && !/…|\.\.\./.test(nm.innerText),
    cd: cd.innerText, cdF, cdOne: cd.scrollWidth <= cd.clientWidth + 1 && cd.getBoundingClientRect().height <= cdF * 1.4 + 1, inTicket: t.scrollHeight <= t.clientHeight + 1 && [...t.children].every(c => c.getBoundingClientRect().bottom <= r.bottom - parseFloat(getComputedStyle(t).paddingBottom) + 1),
    inPage: r.left >= sh.left - 0.5 && r.right <= sh.right + 0.5 && r.top >= sh.top - 0.5 && r.bottom <= sh.bottom + 0.5, tag: t.querySelector('.tag').innerText, as: t.querySelector('.as').innerText, url: t.querySelector('.url').innerText }; });
module.exports.SHEET_MEASURE = SHEET_MEASURE;
// 6th Period, synthetic: first names that several share, last names a letter apart, twins told apart by a middle initial, twins with
// none (the tag tells them apart), and the longest realistic names, hyphenated and two-part
const P6 = [['RODRIGUEZ, BOBBY JAMES', 'Bobby J. Rodriguez'], ['RODRIGUES, BOBBY', 'Bobby Rodrigues'], ['RODRIGUEZ, BOBBY LEE', 'Bobby L. Rodriguez'], ['RODRIQUEZ, ROBERTO', 'Roberto Rodriquez'],
  ['FERNÁNDEZ-CASTELLANOS, MARÍA GUADALUPE', 'María Fernández-Castellanos'], ['VAN DER BERG-WHITTINGTON, ALEXANDRIA', 'Alexandria Van Der Berg-Whittington'], ['MONTGOMERY-FITZGERALD, MAXIMILIAN ALEXANDER', 'Maximilian Montgomery-Fitzgerald'],
  ['OKONKWO-ABERNATHY, JACQUELINE', 'Jacqueline Okonkwo-Abernathy'], ['SMITH, JORDAN', 'Jordan Smith'], ['SMITH, JORDAN ELIZABETH', 'Jordan E. Smith'], ['SMYTH, JORDAN', 'Jordan Smyth'], ['SMITH, JORDYN', 'Jordyn Smith'],
  ['NGUYEN, ANH', 'Anh Nguyen'], ['NGUYEN, ANH', 'Anh Nguyen']];
function gradebookP6() { const hdr = (n, pts, a, d) => `"${n}\n \n\n \n ${pts} Points\n \n \n\n \n Assigned ${a}\n Due ${d}"`;
  return ['"Student ID","Local ID","Student","Grade",' + [hdr('Unit 9 Assessment', 30, '11/03', '11/04'), hdr('10.1 Worksheet', 10, '11/06', '11/07')].join(','),
    ...P6.map(([d], i) => `"${3333300600 + i}","","${d}","81% B","24.0 - 80 % - A","9.0 - 90 % - A"`)].join('\n') + '\n'; }
async function setup(o = {}) {
  const site = await SITE.start(); const browser = await chromium.launch({ executablePath: exe }); const errs = [], sent = [];
  const ctx = await browser.newContext({ viewport: o.vp || { width: 1366, height: 768 }, deviceScaleFactor: o.dpr || 1, acceptDownloads: true });
  // The print box: a ticket sheet asks for it by itself (18 Dec 2026). Headless Chromium cannot show one, and a page that has called
  // print() can no longer be saved as a PDF here, so every page of the suite counts the asks instead (window.__printed).
  await ctx.addInitScript(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  ctx.on('request', q => { if (!/^(file|data|blob|about):/.test(q.url())) sent.push({ url: q.url(), method: q.method(), headers: q.headers(), body: q.postData() }); });
  await p.goto('file://' + path.resolve(APP)); await p.waitForTimeout(400);
  await p.setInputFiles('#file', fs.readdirSync(FX('')).filter(f => /^IXL-Score-Grid/.test(f)).map(FX)); await p.waitForTimeout(900);
  for (const f of ['focus_gradebook_p4.csv', 'focus_gradebook_p5.csv']) { await p.setInputFiles('#file', [FX(f)]); await p.waitForTimeout(700); await pick(p); await p.waitForTimeout(300); const a = await p.$('#askApply'); if (a) { await a.click(); await p.waitForTimeout(200); } }
  await p.evaluate(url => { window.__all.examS().site = url; window.__tally.save(); }, site.url);
  const T = { site, browser, ctx, p, errs, sent, ctl: (q, b) => ctl(site, q, b) };
  T.toTests = async per => { await p.click(`#rail .rc:has-text("${per}")`); await p.waitForTimeout(250); await p.click('#openTests'); await p.waitForTimeout(350); };
  T.text = sel => p.evaluate(s => (document.querySelector(s) || {}).innerText || '', sel);
  T.yes = async () => { const y = await p.waitForSelector('#askYes', { timeout: 1200 }).catch(() => null); if (y) await y.click(); await p.waitForTimeout(250); };   // the browser's own confirm is accepted by the dialog handler
  T.connect = async () => { await T.toTests('4th'); await p.click('#xtMake'); await p.waitForSelector('#xtKey', { timeout: 8000 }); const pub = (await T.text('#xtKey')).trim();
    const tr = await T.ctl('/__ctl/tally', { pub }); await p.fill('#xtTrialIn', tr.code); await p.click('#xtTrialGo'); await p.waitForSelector('.xtWords', { timeout: 8000 });
    await T.ctl('/__ctl/sit/prove'); const l = await p.$('#xtLater'); if (l) await l.click(); await p.waitForTimeout(200); return pub; };
  T.view = async xv => { await p.click(`#xtSeg [data-xv="${xv}"]`); await p.waitForTimeout(400); };
  // For a student is found by name (18 Dec 2026): type the last name as Focus has it, take the one whose class and name match
  T.pick = async (sec, n) => { await p.fill('#skFind', n.split(',')[0]); await p.waitForTimeout(150); const i = await p.evaluate(([sec, n]) => { const A = window.__all, want = A.sitMasked() ? A.mask(n) : A.sitFullName(window.__tally.state.sections[sec], n), cls = A.labShort(window.__tally.state.sections[sec].label); return [...document.querySelectorAll('#skFound [data-skf]')].findIndex(b => b.querySelector('b').textContent === want && b.querySelector('small').textContent === cls); }, [sec, n]); if (i < 0) throw new Error('not found in the sheet: ' + n); await p.click(`#skFound [data-skf="${i}"]`); await p.waitForTimeout(200); };
  T.sit = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__all.sitS())));
  T.state = () => T.ctl('/__ctl/sit/state');
  T.shot = async name => { await p.waitForTimeout(150); await p.screenshot({ path: path.join(SHOTS, name + '.png') }); };
  T.idle = async (ms = 400) => { await p.waitForTimeout(ms); };
  T.close = async () => { await browser.close(); await site.close(); };
  return T;
}
if (require.main === module) (async () => {
  const T = await setup(); const { p } = T; const A = (fn, arg) => p.evaluate(fn, arg);
  const pub = await T.connect();
  check(await A(() => window.__all.sitConnected()), 'connected to the stand-in site: Tally\'s key pasted, the trial opened, the pairing proven');
  const secs = await A(() => Object.fromEntries(window.__tally.state.order.map(k => [window.__tally.state.sections[k].label.match(/\d+/)[0], k])));
  const S4 = secs['4'], S5 = secs['5'];

  /* ---- 1. the time setting, on the student's page (teacher only) ---- */
  const P4 = F.P4, P5 = F.P5; const ALEX = P4.find(n => /^Garcia-Lopez/.test(n)).toUpperCase(), HANNAH = P4.find(n => /^Fischer/.test(n)).toUpperCase();
  const studs4 = await A(k => window.__all.classStudents(window.__tally.state.sections[k]), S4); const studs5 = await A(k => window.__all.classStudents(window.__tally.state.sections[k]), S5);
  const nameIn = (list, re) => list.find(n => re.test(n));
  const alex = nameIn(studs4, /GARCIA-LOPEZ/i), hannah = nameIn(studs4, /FISCHER/i), rohan = nameIn(studs4, /PATEL/i), rory = nameIn(studs5, /QUINLAN/i);
  await A(([k, n]) => window.__all.openProfile(k, n), [S4, alex]); await T.idle(500);
  check(await p.locator('#pSit #pSitTime [data-mult]').count() === 3 && /Standard\s*Time and a half\s*Double/.test(await T.text('#pSitTime')), 'the student\'s page has the time setting: Standard, Time and a half, Double');
  await p.click('#pSitTime [data-mult="150"]'); await T.idle(300);
  check(await A(([k, n]) => window.__all.sitMultOf(k, n), [S4, alex]) === 150 && await p.locator('#pSitTime [data-mult="150"].on').count() === 1, 'Time and a half is kept for the student, shown chosen');
  await T.shot('t02-profile-time');
  await A(([k, n]) => window.__all.openProfile(k, n), [S4, hannah]); await T.idle(400); await p.click('#pSitTime [data-mult="200"]'); await T.idle(300);
  check(await A(([k, n]) => window.__all.sitMultOf(k, n), [S4, hannah]) === 200, 'Double for another');
  await A(() => { window.__tally.state.settings.hideNames = true; window.__tally.render(); }); await T.idle(300);
  check(await p.locator('#pSitTime').count() === 0, 'under Hide names the time setting is not on the page');
  await A(() => { window.__tally.state.settings.hideNames = false; window.__tally.render(); }); await T.idle(200);
  await A(([k, n]) => window.__all.openShow(window.__tally.state.sections[k], n), [S4, hannah]); await T.idle(400);
  check(!/Double|Time and a half|Standard|Ticket/i.test(await T.text('#show')), 'Show student shows no time setting and no ticket');
  await A(() => window.__all.closeShow()); await T.idle(200);

  /* ---- 2. by class: 4th Period, Unit 10 test, whole ---- */
  await T.toTests('4th'); await T.view('tickets');
  await p.click('#skMake'); await p.waitForSelector('.skPanel'); await T.idle(900);
  check(/Unit 10 · Equations and Inequalities/.test(await T.text('#skUnit')) && await p.locator('#skUnit option').count() === 3, 'the sheet offers the units the site publishes (its catalog)');
  check(/Make 28 tickets/.test(await T.text('#skGo')), 'by class: one ticket for each of the 28 on the roster');
  check(/Time and a half/.test(await T.text('.skStuds')) && /Double/.test(await T.text('.skStuds')), 'the roster in the sheet shows who has extra time (his screen only)');
  await p.selectOption('#skUnit', '10'); await T.idle(200); await T.shot('t03-make-class');
  await p.click('#skGo'); await T.idle(2500);
  let X = await T.sit(); let mine = Object.values(X.tickets).filter(t => t.student.sec === S4);
  check(mine.length === 28 && mine.every(t => t.course === 'm7' && t.unit === 10 && t.kind === 'test' && !t.parts), '28 tickets made, each for the Unit 10 test');
  check(new Set(mine.map(t => t.code)).size === 28 && mine.every(t => /^[a-z]+-[a-z]+-[2-9]{2}$/.test(t.code)), 'each has its own code, two words and two digits, each 2-9');
  const sorted4 = studs4.slice().sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  const nums4 = mine.map(t => +((/^4-(\d\d)$/.exec(t.tag) || [])[1] || 0)); const byAlpha = sorted4.map(n => +mine.find(t => t.student.n === n).tag.slice(2));
  check(mine.every(t => t.per === '4') && nums4.every(n => n >= 10 && n <= 99) && new Set(nums4).size === 28, 'tags are the period and a random number 10-99, all 28 different (review H1)');
  check(byAlpha.some((n, i) => i && n < byAlpha[i - 1]) && byAlpha.filter((n, i) => n === i + 1).length < 4, 'and not the roster\'s order (' + mine.slice(0, 4).map(t => t.tag).join(', ') + ' …)');
  check(mine.find(t => t.student.n === alex).mult === 150 && mine.find(t => t.student.n === hannah).mult === 200 && mine.filter(t => t.mult === 100).length === 26, 'each ticket pins the student\'s time setting');
  check(mine.every(t => t.state === 'sent'), 'every ticket is sent: the site said so');
  let st = await T.state(); check(mine.every(t => st.tickets.some(x => x.tid === t.tid && x.mult === t.mult && x.tag === t.tag)), 'the site holds them by tid, tag and time setting');
  const tidOk = await A(async ts => { const o = []; for (const t of ts) o.push(await window.ExamCore.sitTid(t.code) === t.tid); return o.every(Boolean); }, mine);
  check(tidOk, 'each tid is the SHA-256 of "sit-ticket|" + its code, first 16 hex');
  await T.shot('t04-tickets-class');
  check(/Unit 10 Test/i.test(await T.text('.skBatch h3')) && await p.locator('.skList tbody tr').count() === 28, 'Tickets lists the batch, one row a student');

  /* ---- 3. parts: 5th Period, Unit 10 in two parts, the break moved ---- */
  await T.toTests('5th'); await T.view('tickets'); await p.click('#skMake'); await p.waitForSelector('.skPanel'); await T.idle(700);
  await p.selectOption('#skUnit', '10'); await T.idle(200); await p.click('[data-skp="2"]'); await T.idle(200);
  const prop = await A(() => [...document.querySelectorAll('.skParts > div')].map(d => d.innerText.replace(/\s+/g, ' ')));
  check(/Part 1 18 points/.test(prop[0]) && /Part 2 22 points/.test(prop[1]) && await p.$eval('[data-skcut="0"]', e => e.value) === '2', 'two parts proposed at the section break nearest the middle by points (18 + 22 of 40): ' + prop.join(' / '));
  await p.selectOption('[data-skcut="0"]', '3'); await T.idle(200);
  check(/Part 1 30 points/.test((await T.text('.skParts')).replace(/\s+/g, ' ')), 'the break can be moved (Part 1 now 30 points)');
  check(/Make 12 tickets/.test(await T.text('#skGo')), 'a ticket a part: 12 for 6 students');
  await T.shot('t05-make-parts'); await p.click('#skGo'); await T.idle(2500);
  X = await T.sit(); const parts5 = Object.values(X.tickets).filter(t => t.student.sec === S5 && t.parts === 2);
  const p1 = parts5.filter(t => t.part === 1), p2 = parts5.filter(t => t.part === 2);
  check(p1.length === 6 && p2.length === 6 && parts5.every(t => JSON.stringify(t.cut) === '[3]'), 'six Part 1 and six Part 2 tickets, cut before section 3');
  check(p2.every(t => p1.find(q => q.tid === t.after).tag === t.tag) && new Set(p1.map(t => t.tag)).size === 6, 'each Part 2 keeps its Part 1\'s tag; the six students\' tags all differ');
  check(p2.every(t => p1.some(q => q.tid === t.after && q.student.n === t.student.n)) && p1.every(t => t.after === null), 'Part 2\'s ticket carries after = the same student\'s Part 1 tid');
  check(parts5.every(t => t.state === 'sent'), 'the site took every part');

  /* ---- 4. by student: three retakes for one student; one pulled from another class ---- */
  await T.toTests('4th'); await T.view('tickets'); await p.click('#skMake'); await p.waitForSelector('.skPanel'); await T.idle(700);
  await p.click('[data-skm="student"]'); await T.idle(200);
  await T.pick(S4, rohan);
  check(/Has this ticket/.test(await T.text('.skPick')) && /Print 1 ticket/.test(await T.text('#skGoP')) && await p.isDisabled('#skGo'), 'a student who holds an unused ticket for the test Tally proposes (the class\'s Unit 10 test) is offered that one again, not a second code');
  await p.selectOption('[data-skrk="0.0"]', 'retake'); await T.idle(150); await p.selectOption('[data-skru="0.0"]', 'm7|9'); await T.idle(150);
  await p.click('[data-skpadd="0"]'); await T.idle(100); await p.click('[data-skpadd="0"]'); await T.idle(100);
  await p.selectOption('[data-skru="0.1"]', 'm7|10'); await T.idle(150); await p.selectOption('[data-skru="0.2"]', 'm7|11'); await T.idle(150);
  check(/Make 3 tickets/.test(await T.text('#skGo')) && /Make and print 3 tickets/.test(await T.text('#skGoP')), 'three assessments for one student: three tickets');
  await T.shot('t06-make-student'); await p.click('#skGo'); await T.idle(2000);
  X = await T.sit(); const ro = Object.values(X.tickets).filter(t => t.student.n === rohan && t.kind === 'retake');
  check(new Set(ro.map(t => t.tag)).size === 3 && ro.every(t => !mine.some(m => m.tag === t.tag)), 'each with its own tag, none of the tags the 28 live tickets of 4th Period hold');
  check(ro.length === 3 && new Set(ro.map(t => t.unit)).size === 3 && new Set(ro.map(t => t.code)).size === 3 && ro.every(t => t.state === 'sent'), 'Rohan has three retake tickets, Units 9, 10 and 11, each its own code, all on the site');
  await p.click('#skMake'); await p.waitForSelector('.skPanel'); await T.idle(500); await p.click('[data-skm="student"]'); await T.idle(150);
  await T.pick(S5, rory); await p.selectOption('[data-skrk="0.0"]', 'quiz'); await T.idle(150); await p.click('#skGo'); await T.idle(1800);
  X = await T.sit(); const rq = Object.values(X.tickets).find(t => t.student.n === rory && t.kind === 'quiz');
  check(!!rq && rq.student.sec === S5 && /^5-\d\d$/.test(rq.tag) && rq.state === 'sent', 'a 5th Period student given a ticket from 4th Period\'s page: their own class and tag (' + (rq && rq.tag) + ')');
  check(!(await T.text('.skList')).includes(rq.code), 'it is listed with 5th Period, not 4th');

  /* ---- 5. from the retake list: everyone, flagged; a flagged student cannot be ticked (the hard block, 19 Dec 2026) ---- */
  await p.click('#skMake'); await p.waitForSelector('.skPanel'); await T.idle(600); await p.click('[data-skm="retake"]'); await T.idle(300);
  const rrows = await p.locator('.skRet tbody tr').count(), flagged = await p.locator('.skRet tbody tr.skFlag').count();
  check(rrows === 28, 'the retake list shows everyone in the class (' + rrows + ')');
  check(flagged > 0 && flagged < 28, `those the retake rule doesn't clear are flagged with the reason (${flagged} of 28): ` + (await T.text('.skRet tr.skFlag .rtag')).slice(0, 60));
  const sugg = await A(([k]) => window.__all.classStudents(window.__tally.state.sections[k]).map(n => [n, window.__all.sitSuggest(window.__tally.state.sections[k], n)]).filter(x => x[1].length), [S4]);
  check(sugg.length > 0 && sugg.every(x => x[1].every(g => g.pct < 70 && g.unit === 9)), `suggested where Tally can tell: Unit 9 (a Focus score under 70%, a unit the site publishes) for ${sugg.length} students`);
  const fi = await A(() => [...document.querySelectorAll('.skRet tbody tr')].findIndex(r => r.classList.contains('skFlag')));
  const fname = sorted4[fi];
  // THE HARD BLOCK (Croix, 19 Dec 2026: "Yes, hard block on stop"; until then a flagged row could be ticked, "Override", and passed at Make)
  check(await p.isDisabled(`[data-skrt="${fi}"]`) && await p.locator('.skRet tbody tr.skFlag input:disabled').count() === flagged && await p.locator('.skRet tbody tr.skFlag input:checked').count() === 0 && await p.locator('.skRet .xtChip').count() === 0 && !/override|anyway/i.test(await T.text('.skPanel')),
    'THE HARD BLOCK: a student the retake rule does not clear cannot be ticked, and nothing on the sheet says override or anyway');
  check(/^Flagged: not cleared by your retake rule\.$/.test((await T.text('.skBody .ghint')).trim()) && /IXL of /.test(await T.text('.skAsOf')) && await p.locator('.skAsOf [data-skimp]').count() === 1, 'the list says what a flag is, the day its numbers are from, and offers Import a newer export');
  { await A(i => { const b = document.querySelector(`[data-skrt="${i}"]`); b.disabled = false; b.click(); }, fi); await T.idle(250);
    check(await p.isDisabled(`[data-skrt="${fi}"]`) && !(await p.isChecked(`[data-skrt="${fi}"]`)) && await p.isDisabled('#skGo'), 'even with its box forced open and pressed, the row does not stay ticked and there is nothing to make'); }
  const ci = await A(() => [...document.querySelectorAll('.skRet tbody tr')].findIndex(r => !r.classList.contains('skFlag') && !r.classList.contains('skHas')));
  const cname = sorted4[ci]; await p.check(`[data-skrt="${ci}"]`); await T.idle(200);
  check(await p.locator('.skRet .xtChip').count() === 0 && /Make 1 ticket/.test(await T.text('#skGo')), 'a cleared student ticked: one ticket to make, nothing marked on the row');
  await T.shot('t07-retakes'); await p.click('#skGo'); await T.idle(1800);
  X = await T.sit(); const rt = Object.values(X.tickets).find(t => t.student.n === cname && t.kind === 'retake' && t.state === 'sent' && !mine.some(m => m.tid === t.tid) && t.batch !== (ro[0] || {}).batch);
  check(!!rt && !rt.log.some(e => e[2]) && await p.locator('.skHalt').count() === 0 && await p.locator('.skPanel').count() === 0, 'Make makes the retake ticket at once (no stop in between), and nothing is noted against it');
  check(!Object.values(X.tickets).some(t => t.student.n === fname && t.kind === 'retake'), 'the flagged student has no retake ticket');
  // a ticket made by the override before the hard block keeps what its log says, and the student's page still lists it
  await A(tid => { const t = window.__all.sitS().tickets[tid]; t.log.push([new Date().toISOString(), 'Override: retake given though the retake rule did not clear it (2 IXL skills in Unit 10)', 'override']); window.__tally.save(); }, rt.tid);
  await A(([k, n]) => window.__all.openProfile(k, n), [S4, cname]); await T.idle(400);
  check(/Overrides[\s\S]*retake given/i.test(await T.text('#pSit')), 'a ticket made by the override before 19 Dec still shows on the student\'s page under Overrides');
  await T.toTests('4th'); await T.view('tickets');

  /* ---- 6. print: ten to a Letter page, measured ---- */
  const batch4 = mine[0].batch; await T.shot('dbg-before-print');
  const [pop] = await Promise.all([T.ctx.waitForEvent('page'), p.click(`[data-skpb="${batch4}"]`)]);
  await pop.waitForLoadState('load'); await pop.waitForFunction(() => document.body.getAttribute('data-fit') === '1', null, { timeout: 8000 }); await pop.emulateMedia({ media: 'print' });
  const M = await pop.evaluate(() => { const px = v => Math.round(v); const sh = [...document.querySelectorAll('.sheet')];
    return { sheets: sh.map(s => { const r = s.getBoundingClientRect(); return { w: px(r.width), h: px(r.height), n: s.querySelectorAll('.tk').length }; }),
      tks: [...document.querySelectorAll('.tk')].map(t => { const r = t.getBoundingClientRect(), s = t.closest('.sheet').getBoundingClientRect(), cs = getComputedStyle(t); const one = e => e.scrollWidth <= e.clientWidth + 1 && Math.round(e.getBoundingClientRect().height) <= Math.ceil(parseFloat(getComputedStyle(e).fontSize) * 1.4) + 1;
        return { inside: r.left >= s.left - 0.5 && r.right <= s.right + 0.5 && r.top >= s.top - 0.5 && r.bottom <= s.bottom + 0.5, w: r.width, h: r.height, br: cs.borderRightStyle, bb: cs.borderBottomStyle, l: t.classList.contains('l'), a: t.classList.contains('a'), fit: [...t.querySelectorAll('.nm,.as,.cd,.url,.tag')].every(one), over: [...t.children].every(c => c.getBoundingClientRect().bottom <= r.bottom + 0.5), cd: parseFloat(getComputedStyle(t.querySelector('.cd')).fontSize), text: t.innerText }; }),
      font: getComputedStyle(document.body).fontFamily, other: document.querySelectorAll('.sheet > :not(.tk)').length }; });
  check(M.sheets.length === 3 && M.sheets.map(x => x.n).join(',') === '10,10,8' && M.sheets.every(x => x.w === 816 && x.h === 1056), 'the 4th Period batch prints on three Letter pages (8.5 × 11 in): 10, 10, 8 tickets');
  check(M.tks.every(t => t.inside && t.w > 380 && t.w < 395 && t.h > 196 && t.h < 206), 'each ticket is about 4 in by 2 in, inside its page (' + Math.round(M.tks[0].w) + ' × ' + Math.round(M.tks[0].h) + ' px)');
  check(M.tks.every(t => t.fit && t.over), 'no line wrapped or clipped on any ticket');
  check(M.tks.every((t, i) => (t.br === 'dotted') === ((i % 10) % 2 === 0) && (t.bb === 'dotted') === ((i % 10) < 8)), 'dotted cut lines only between tickets: one down the middle, four across');
  check(M.other === 0 && /DM Sans/.test(M.font), 'nothing else on the page; in the app\'s type (DM Sans)');
  check(M.tks.every(t => /mrshaffer\.org\/test|127\.0\.0\.1:\d+\/test/.test(t.text) && !/Time and a half|Double|Standard|good for|expires/i.test(t.text)), 'each says where to go; no time setting, no expiry');
  const firstT = M.tks[0].text.split('\n').map(x => x.trim()).filter(Boolean);
  check(firstT[0] === 'Kofi Abara' && firstT[1] === mine.find(t => t.student.n === sorted4[0]).tag && firstT[2] === 'M7 · Unit 10 Test' && /^[a-z]+-[a-z]+-[2-9]{2}$/.test(firstT[3]), 'a ticket reads: the full name, tag, assessment, code (' + firstT.join(' | ') + ')');
  await pop.screenshot({ path: path.join(SHOTS, 't08-print.png'), fullPage: false }); await pop.close();
  X = await T.sit(); check(Object.values(X.tickets).filter(t => t.batch === batch4).every(t => !!t.printed), 'printing marks those tickets printed');
  // the longest name and code the lists can make, on one page with others
  const longest = await A(() => { const E = window.ExamCore; const w1 = E.WORDS1.slice().sort((a, b) => b.length - a.length)[0], w2 = E.WORDS2.slice().sort((a, b) => b.length - a.length)[0]; return w1 + '-' + w2 + '-88'; });
  const html = await A(([k, code]) => { const A = window.__all; const base = Object.values(A.sitS().tickets).filter(t => t.student.sec === k).slice(0, 9);
    const long = { ...base[0], code, student: { sec: k, n: 'WOLFESCHLEGELSTEINHAUSEN-BERGERDORFF, MAXIMILIANA-JOSEPHINE' }, tag: '4-99', kind: 'retake', parts: 3, part: 3, scope: '' }; return A.sitSheetHtml(base.concat([long])); }, [S4, longest]);
  const pg = await T.ctx.newPage(); await pg.setContent(html); await pg.waitForFunction(() => document.body.getAttribute('data-fit') === '1'); await pg.emulateMedia({ media: 'print' });
  const L = await pg.evaluate(SHEET_MEASURE);
  const lt = L.find(x => /Maximiliana/.test(x.nm));
  check(L.length === 10 && L.every(x => x.whole && x.cdOne && x.inTicket) && lt && lt.nm === 'Maximiliana-Josephine Wolfeschlegelsteinhausen-Bergerdorff' && lt.nmF === 16 && lt.lines >= 2 && lt.cd === longest, `a name too long for one line at 16 px wraps rather than shrinking further or being cut; the longest code stays on one line (name ${lt && lt.nmF} px on ${lt && lt.lines} lines, code ${lt && lt.cdF} px: "${longest}")`);
  const tight = await pg.evaluate(() => [...document.querySelectorAll('.tk .nm,.tk .as,.tk .cd')].every(e => { const f = parseFloat(getComputedStyle(e).fontSize), base = { nm: 28, as: 19, cd: 44 }[e.classList[0]]; if (e.classList.contains('wrap')) return f === 16; if (f >= base) return true; e.style.fontSize = (f + 0.5) + 'px'; const over = e.scrollWidth > e.clientWidth + 0.5; e.style.fontSize = f + 'px'; return over; }));
  check(tight, 'every line is at its full size, or only as much smaller as it needs to fit (half a pixel more would not); a wrapped name is at the 16 px floor');
  const pdf = await pg.pdf({ format: 'Letter', printBackground: true, preferCSSPageSize: true }).catch(e => null);
  { const n = pdf ? (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length : 0; check(n === 1, 'as a PDF it is one Letter page (' + (pdf ? n : 'no PDF made') + ')'); }
  await pg.screenshot({ path: path.join(SHOTS, 't09-print-longest.png') }); await pg.close();

  /* ---- 6a. full names (Croix, 12 Dec, 3:37 pm: "I need the students full name on the ticket. I have several with the same name and similar
     last names."): a synthetic 6th Period of shared first names, near last names, twins, and the longest realistic names ---- */
  const gb6 = path.join(tmp, 'focus_gradebook_p6.csv'); fs.writeFileSync(gb6, gradebookP6());
  await p.setInputFiles('#file', [gb6]); await T.idle(700); await pick(p, '[data-sec="__new__"]'); await T.idle(250);
  await p.click('#ncPeriod [data-p="6"]'); await p.click('#ncPrep [data-prep="on"]'); await p.click('#ncMake'); await T.idle(900); if (await p.locator('#askSave').count()) { await p.click('#askSave'); await T.idle(300); } if (await p.locator('#askApply').count()) { await p.click('#askApply'); await T.idle(300); }
  const S6 = await A(() => window.__tally.state.order.find(k => /6/.test(window.__tally.state.sections[k].label)));
  const studs6 = await A(k => window.__all.classStudents(window.__tally.state.sections[k]), S6);
  check(!!S6 && studs6.length === P6.length, '6th Period, synthetic, imported: ' + studs6.length + ' students');
  await T.toTests('6th'); await T.view('tickets'); await p.click('#skMake'); await p.waitForSelector('.skPanel'); await T.idle(700); await p.selectOption('#skUnit', '10'); await T.idle(200); await p.click('#skGo'); await T.idle(2500);
  X = await T.sit(); const t6 = Object.values(X.tickets).filter(t => t.student.sec === S6); const b6 = t6[0].batch;
  check(t6.length === P6.length && t6.every(t => /^6-\d\d$/.test(t.tag)), 'a ticket each, tags 6-NN');
  const [pop6] = await Promise.all([T.ctx.waitForEvent('page'), p.click(`[data-skpb="${b6}"]`)]);
  await pop6.waitForLoadState('load'); await pop6.waitForFunction(() => document.body.getAttribute('data-fit') === '1', null, { timeout: 8000 }); await pop6.emulateMedia({ media: 'print' });
  const N6 = await pop6.evaluate(SHEET_MEASURE);
  const want6 = P6.map(x => x[1]).sort(), got6 = N6.map(x => x.nm).sort();
  check(N6.length === P6.length && JSON.stringify(got6) === JSON.stringify(want6), 'every ticket prints the student\'s full name, first and the whole last name: ' + N6.map(x => x.nm).join(' · '));
  check(N6.filter(x => /Rodrigu[ez]s?|Rodriquez/.test(x.nm)).length === 4 && N6.some(x => x.nm === 'Bobby J. Rodriguez') && N6.some(x => x.nm === 'Bobby L. Rodriguez') && N6.some(x => x.nm === 'Jordan E. Smith') && N6.filter(x => x.nm === 'Jordan Smith').length === 1,
    'two students who would print the same full name are told apart by the middle initial (Bobby J. / Bobby L. Rodriguez, Jordan E. Smith beside Jordan Smith); Bobby Rodrigues and Roberto Rodriquez print as they are');
  { const tw = N6.filter(x => x.nm === 'Anh Nguyen'); check(tw.length === 2 && tw[0].tag !== tw[1].tag, 'twins with no middle name print the same name, with different tags (' + tw.map(x => x.tag).join(', ') + ')'); }
  check(N6.every(x => x.whole), 'no name is cut, shortened or ellipsized');
  check(N6.every(x => x.nmF >= 16 && (x.lines === 1 || x.nmF === 16)), 'each name keeps the largest size that fits on one line, down to 16 px, and wraps only at 16 px (' + N6.map(x => x.nmF + 'px' + (x.lines > 1 ? '×' + x.lines : '')).join(', ') + ')');
  check(N6.some(x => x.lines > 1) && N6.filter(x => x.lines > 1).every(x => x.lines <= 2 && x.lastWhole), 'the longest wraps to a second line, no more, between the first name and the whole last name: ' + N6.filter(x => x.lines > 1).map(x => x.nm).join(', '));
  check(N6.every(x => x.cdOne && x.cdF >= 30 && x.inTicket && x.inPage), 'the code stays on one line, large; nothing is clipped inside the 4 by 2 inch ticket; every ticket inside its page');
  check(N6.every(x => x.as === 'M7 · Unit 10 Test' && /\/test$/.test(x.url) && /^6-\d\d$/.test(x.tag)), 'the tag, the test, the address unchanged');
  // one printed page at 2x, as it prints (print media, white page)
  { const html6 = await pop6.content(); const c2 = await T.browser.newContext({ viewport: { width: 816, height: 1056 }, deviceScaleFactor: 2 }); const pp = await c2.newPage(); await pp.setContent(html6); await pp.waitForFunction(() => document.body.getAttribute('data-fit') === '1'); await pp.emulateMedia({ media: 'print' });
    const out = process.env.TICKET_PNG || path.join(SHOTS, 'ticket-sheet-fullnames.png'); fs.mkdirSync(path.dirname(out), { recursive: true });
    await pp.evaluate(() => document.querySelectorAll('.url').forEach(e => { e.textContent = 'mrshaffer.org/test'; }));   // the address as the shipped Tally prints it (this run's site is the stand-in on 127.0.0.1)
    if (process.env.TICKET_PNG2) { const b2 = await pp.evaluate(() => { const r = document.querySelectorAll('.sheet')[1].getBoundingClientRect(); return { x: r.left, y: r.top + window.scrollY, width: r.width, height: r.height }; }); await pp.screenshot({ path: process.env.TICKET_PNG2, clip: b2, fullPage: true }); }
    const box = await pp.evaluate(() => { const r = document.querySelector('.sheet').getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; });
    await pp.screenshot({ path: out, clip: box }); const png = fs.readFileSync(out); check(png.readUInt32BE(16) === 1632 && png.readUInt32BE(20) === 2112, 'one printed page saved at 2x (1632 × 2112): ' + out); await c2.close(); }
  await pop6.close(); await T.toTests('4th'); await T.view('tickets');

  /* ---- 6b. tickets off on the site: every /api/tally/ address 404 {error: 'off'} ---- */
  await T.ctl('/__ctl/sit/off', { off: true }); await A(async () => { await window.__all.sitGetPass(true); });
  await p.click('#skMake'); await p.waitForSelector('.skPanel'); await T.idle(500); await p.click('[data-skm="student"]'); await T.idle(100); await T.pick(S4, rohan); await p.selectOption('[data-skrk="0.0"]', 'check'); await T.idle(150); await p.click('#skGo'); await T.idle(1500);
  check(/Tickets are off on the site/.test(await T.text('#toast')), 'with tickets off on the site Tally says so plainly: ' + (await T.text('#toast')).slice(0, 90));
  X = await T.sit(); const offT = Object.values(X.tickets).find(t => t.student.n === rohan && t.kind === 'check');
  check(offT && offT.state === 'made' && !offT.out, 'and the ticket stays made (not counted as gone out)');
  await T.ctl('/__ctl/sit/off', { off: false }); await p.click('#skSend'); await T.idle(1800);
  X = await T.sit(); check(X.tickets[offT.tid].state === 'sent', 'turned on again, Send puts it on the site');

  /* ---- 7. send: dup and bad; the tickets file with no connection ---- */
  await T.ctl('/__ctl/sit/down', { routes: ['pass'] }); await A(() => { window.__all.sitPass = null; });
  await A(() => { const A = window.__all; return A.sitS(); });
  await p.evaluate(() => { window.__sitPassReset = true; });
  // a pass in memory is dropped by asking for a forced one (the route is down): the tickets wait as made
  await A(async () => { await window.__all.sitGetPass(true); });
  await p.click('#skMake'); await p.waitForSelector('.skPanel'); await T.idle(500); await p.click('[data-skm="student"]'); await T.idle(100);
  await T.pick(S4, alex); await p.selectOption('[data-skrk="0.0"]', 'quiz'); await T.idle(150); await p.click('[data-skpadd="0"]'); await T.idle(100); await p.selectOption('[data-skrk="0.1"]', 'check'); await T.idle(150); await p.selectOption('[data-skru="0.1"]', 'm7|9'); await T.idle(100); await p.click('#skGo'); await T.idle(1500);
  X = await T.sit(); const wait = Object.values(X.tickets).filter(t => t.state === 'made' && t.student.n === alex);
  check(wait.length === 2 && wait.every(t => !t.out), 'with no pass the tickets wait as made: ' + wait.length);
  check(/2 tickets not on the site yet/.test(await T.text('.skWait')), 'Tickets says so, with Send and Save a tickets file');
  await T.shot('t10-waiting');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#skFile')]); const ff = path.join(tmp, 'tickets.json'); await dl.saveAs(ff); const tf = JSON.parse(fs.readFileSync(ff, 'utf8'));
  check(Object.keys(tf).join() === 'batch,tickets' && tf.tickets.length === 2 && tf.tickets.every(t => Object.keys(t).join() === require('./exam/sit.js').KEYS.join()), 'the tickets file is the same body as the request: batch and the 13 keys a ticket, nothing else');
  X = await T.sit(); check(Object.values(X.tickets).filter(t => t.student.n === alex && t.state === 'made').every(t => !!t.out), 'and the tickets still wait as made (marked as gone out in a file)');
  // dup: the site already holds one of them (the cockpit took the file) and one never seen with a code another Tally made
  await T.ctl('/__ctl/sit/down', { routes: [] });
  await T.ctl('/__ctl/sit/preload', { tids: [wait[0].tid] });
  await p.click('#skSend'); await T.idle(2000);
  X = await T.sit(); check(X.tickets[wait[0].tid].state === 'sent' && X.tickets[wait[1].tid].state === 'sent', 'a ticket that went out in a file and comes back "dup" is the site\'s already: sent, not changed');
  // a true dup: made here, never out, its code already on the site (two copies of Tally); one printed
  await T.ctl('/__ctl/sit/down', { routes: ['pass'] }); await A(async () => { await window.__all.sitGetPass(true); });
  await p.click('#skMake'); await p.waitForSelector('.skPanel'); await T.idle(400); await p.click('[data-skm="student"]'); await T.idle(100); await T.pick(S4, hannah); await p.selectOption('[data-skrk="0.0"]', 'quiz'); await T.idle(150); await p.click('#skGo'); await T.idle(1200);
  X = await T.sit(); const hd = Object.values(X.tickets).find(t => t.student.n === hannah && t.state === 'made');
  const [pop2] = await Promise.all([T.ctx.waitForEvent('page'), p.click(`[data-skprint="${hd.tid}"]`)]); await pop2.close();
  await T.ctl('/__ctl/sit/down', { routes: [] }); await T.ctl('/__ctl/sit/preload', { tids: [hd.tid] });
  await p.click('#skSend'); await T.idle(2500);
  X = await T.sit(); const hd2 = Object.values(X.tickets).find(t => t.student.n === hannah && t.unit === hd.unit && t.kind === hd.kind && t.tid !== hd.tid && t.made >= hd.made);
  check(X.tickets[hd.tid].state === 'void' && !!hd2 && hd2.state === 'sent' && hd2.code !== hd.code, 'dup: the site already had that code, so it gets a new one and goes again');
  check(/Print again/.test(await T.text('#toast')) && (await T.text('#toast')).includes('(' + hd.tag + ')'), 'he is told which printed strip changed: ' + (await T.text('#toast')).slice(0, 120));
  // bad: the site refuses a ticket (a first part it has never had) and says why
  await A(async k => { const A = window.__all; const s = window.__tally.state.sections[k]; const n = window.__all.classStudents(s)[0]; const m = await A.sitMake([{ who: { sec: k, n }, course: 'm7', unit: 10, scope: '', kind: 'test', parts: 0, cut: [] }]); m[0].after = 'abcdefabcdef0123'; A.save(); }, S4);
  await T.toTests('4th'); await T.view('tickets'); await p.click('#skSend'); await T.idle(2000);
  X = await T.sit(); const bd = Object.values(X.tickets).find(t => t.after === 'abcdefabcdef0123');
  check(bd.state === 'made' && /first part is not a ticket the site has/.test(bd.bad), 'bad: the refused ticket stays made, with the reason in plain words: ' + bd.bad);
  check(/refused/i.test(await T.text('.skWait')) && /first part is not a ticket the site has/.test(await T.text('#gridwrap')), 'Tickets shows which and why');
  await T.shot('t11-refused');
  await A(t => window.__all.sitVoid([window.__all.sitTicket(t)], 'test'), bd.tid); await T.idle(300);

  /* ---- 8. void and new code ---- */
  const v1 = mine[5]; await p.click(`[data-skvoid="${v1.tid}"]`); await T.yes(); await T.idle(1200);
  st = await T.state(); X = await T.sit();
  check(X.tickets[v1.tid].state === 'void' && st.tickets.find(t => t.tid === v1.tid).state === 'void' && !X.tickets[v1.tid].unvoided, 'Void stops the code in Tally and on the site');
  const r1 = mine[6]; const [pop3] = await Promise.all([T.ctx.waitForEvent('page'), (async () => { await p.click(`[data-sknew="${r1.tid}"]`); await T.yes(); })()]); await pop3.close(); await T.idle(1500);
  st = await T.state(); X = await T.sit(); const r1n = Object.values(X.tickets).find(t => t.student.n === r1.student.n && t.batch === r1.batch && t.tid !== r1.tid);
  check(X.tickets[r1.tid].state === 'void' && st.tickets.find(t => t.tid === r1.tid).state === 'void' && r1n && r1n.state === 'sent' && st.tickets.some(t => t.tid === r1n.tid) && r1n.tag === r1.tag, 'New code: the same student and assessment with a new code on the site; the old one void there; printed at once');
  // a Part 1 given a new code: its Part 2 follows (it names Part 1)
  const q1 = p1[0], q2 = p2.find(t => t.after === q1.tid);
  await A(async t => { await window.__all.sitReprint(window.__all.sitTicket(t)); }, q1.tid); await T.idle(500);
  X = await T.sit(); const q1n = Object.values(X.tickets).find(t => t.student.n === q1.student.n && t.part === 1 && t.state === 'sent' && t.tid !== q1.tid); const q2n = Object.values(X.tickets).find(t => t.student.n === q1.student.n && t.part === 2 && t.state === 'sent');
  check(!!q1n && !!q2n && q2n.after === q1n.tid && X.tickets[q2.tid].state === 'void', 'a new Part 1 brings a new Part 2 that waits on it; the old Part 2 is void');
  st = await T.state(); check(st.tickets.find(t => t.tid === q2.tid).state === 'void' && st.tickets.find(t => t.tid === q2n.tid).after === q1n.tid, 'and the site agrees');

  /* ---- 9. the live view and every row action ---- */
  await T.ctl('/__ctl/sit/room', { per: '4', label: '4th period', base: 3000 });
  X = await T.sit(); const live4 = Object.values(X.tickets).filter(t => t.student.sec === S4 && t.batch === batch4 && t.state === 'sent');
  const tA = live4.find(t => t.student.n === alex), tH = Object.values(X.tickets).find(t => t.student.n === hannah && t.batch === batch4), tP = live4.find(t => t.mult === 100 && t.student.n !== rohan), tQ = live4.filter(t => t.mult === 100 && t !== tP)[0];
  for (const t of [tA, tH, tP, tQ]) await T.ctl('/__ctl/sit/start', { tid: t.tid, used: t === tP ? 3060 : 0 });
  await T.ctl('/__ctl/sit/preload', { tids: ['0123456789abcdef'], per: '4', tag: 'Z-42' });   // a tag no Tally ticket can have
  await T.view('live'); await T.idle(1500);
  const lt1 = await T.text('.skLive');
  check(lt1.includes(alex.split(', ')[1].split(' ')[0].toUpperCase()) || lt1.includes(alex), 'Live shows each test with the student\'s name');
  check(/Working/.test(lt1) && /Not started/.test(lt1) && /of 18/.test(lt1) && /\d+ min/.test(lt1), 'with the question they are on, the time left and the state');
  check(!/time and a half|double/i.test(lt1), 'no row says who has extra time (review H1: a mirrored screen); the minutes stay as they are');
  { const ia = await A(t => { const n = window.__all.sitName(window.__all.sitStudent(window.__all.sitTicket(t))); return [...document.querySelectorAll('.skLive tbody tr')].findIndex(r => r.innerText.includes(n)); }, tA.tid);
    await p.click(`.skLive tbody tr:nth-child(${ia + 1}) [data-skmore]`); await T.idle(250); const mh = await T.text('#modal .body p'); await p.click('#mCancel'); await T.idle(150);
    check(/Time and a half/.test(mh), 'it shows in the row\'s More sheet: ' + mh); }
  check(/out of time/.test(lt1), 'what needs a look (a student at zero time)');
  const boardReqs0 = T.sent.filter(x => /\/api\/tally\/board$/.test(x.url)).length; await T.idle(5600); const boardReqs1 = T.sent.filter(x => /\/api\/tally\/board$/.test(x.url)).length;
  check(boardReqs1 - boardReqs0 >= 1 && boardReqs1 - boardReqs0 <= 2, 'the board is asked every 5 s while Live is open (' + (boardReqs1 - boardReqs0) + ' in 5.6 s)');
  await T.shot('t12-live');
  const rowOf = async who => A(n => [...document.querySelectorAll('.skLive tbody tr')].findIndex(r => r.innerText.includes(n)), who);
  const act = async (who, a, minutes) => { const i = await rowOf(who); const b = await p.$(`.skLive tbody tr:nth-child(${i + 1}) [data-a="${a}"]`); if (b) { await b.click(); } else { await p.click(`.skLive tbody tr:nth-child(${i + 1}) [data-skmore]`); await T.idle(200); await p.click(`#modal [data-a="${a}"]`); if (a === 'time') { await p.fill('#skMinsIn', String(minutes)); await p.click('#skMinsGo'); } } await T.idle(250); if (await p.$('#askYes')) await T.yes(); await T.idle(900); };
  const nmP = (await A(t => window.__all.sitName(window.__all.sitStudent(window.__all.sitTicket(t))), tP.tid)), nmA = await A(t => window.__all.sitName(window.__all.sitStudent(window.__all.sitTicket(t))), tA.tid), nmQ = await A(t => window.__all.sitName(window.__all.sitStudent(window.__all.sitTicket(t))), tQ.tid);
  await act(nmP, 'hold'); await act(nmP, 'resume'); await act(nmP, 'time', 7); await act(nmP, 'move'); await act(nmQ, 'keep'); await act(nmQ, 'unkeep'); await act(nmQ, 'keep'); await act(nmQ, 'end'); await act(nmA, 'end');
  st = await T.state(); X = await T.sit();
  const want = ['hold', 'resume', 'time', 'move', 'keep', 'unkeep', 'keep', 'end', 'end'];
  check(JSON.stringify(st.acts.map(a => a.act)) === JSON.stringify(want) && st.acts.find(a => a.act === 'time').minutes === 7, 'hold, resume, add time (7 min), move, keep, unkeep, end: each reached the site');
  check(JSON.stringify(X.acts.map(a => a.act)) === JSON.stringify(want) && X.acts.every(a => /^\d{4}-\d\d-\d\dT/.test(a.at) && a.tid), 'and each is logged in Tally with its time and ticket');
  const sQ = st.tests.find(x => x.ticket === tQ.tid), sA = st.tests.find(x => x.ticket === tA.tid);
  check(sQ.status === 'kept' && sA.status === 'kept', 'ended: the one marked Keep and the one with time and a half and time left are kept');
  await T.idle(5200);
  check(/Kept/.test(await T.text('.skLive')), 'the board shows them Kept');
  await act(nmQ, 'final'); st = await T.state(); check(st.tests.find(x => x.ticket === tQ.tid).status === 'finished' && st.acts.slice(-1)[0].act === 'final', 'Make final: the kept test is graded as it stands');
  const lt2 = await T.text('.skLive'); check(/Z-42/.test(lt2), 'a row whose ticket Tally does not know is shown by its tag');
  // keep it again for the continue tickets below
  await T.view('tickets'); await T.idle(300);
  const bq0 = T.sent.filter(x => /\/api\/tally\/board$/.test(x.url)).length; await T.idle(6000);
  check(T.sent.filter(x => /\/api\/tally\/board$/.test(x.url)).length === bq0, 'leaving Live stops the board requests');

  /* ---- 10. kept tests and continue tickets ---- */
  await T.ctl('/__ctl/sit/start', { tid: live4.filter(t => t.mult === 100 && ![tP, tQ].includes(t))[1].tid });
  const tK = live4.filter(t => t.mult === 100 && ![tP, tQ].includes(t))[1]; await T.ctl('/__ctl/sit/keep', { tid: tK.tid, used: 600 });
  // Live is not opened: Tickets itself looks at the board once (kept tests stay on it until final: the site's decision 26)
  await T.view('results'); await A(() => { window.__all.sitPeek.at = 0; }); await T.view('tickets'); await T.idle(1800);
  const kt = await T.text('.skKept');
  check(await A(t => Object.values(window.__all.sitS().kept).some(k => k.tid === t), tK.tid), 'a test kept while Live was closed is learned when Tickets opens (one look at the board)');
  check(/Make continue ticket/.test(kt) && /Continue anyway/.test(kt), 'Kept tests are listed with what is left; time and a half gets Make continue ticket, a standard one only Continue anyway');
  await T.shot('t13-kept');
  X = await T.sit(); const keptA = Object.values(X.kept).find(k => k.tid === tA.tid), keptK = Object.values(X.kept).find(k => k.tid === tK.tid);
  await p.click(`[data-skcont="${keptA.id}"]`); await T.idle(1800);
  X = await T.sit(); const cA = Object.values(X.tickets).find(t => t.cont === keptA.id);
  check(!!cA && cA.student.n === alex && cA.mult === 150 && cA.tag === tA.tag && cA.state === 'sent' && !cA.log.some(e => e[2] === 'override'), 'the continue ticket names the kept test (cont), same student and time setting, on the site, no override');
  await p.click(`[data-skcont="${keptK.id}"]`); await T.yes(); await T.idle(1800);
  X = await T.sit(); const cK = Object.values(X.tickets).find(t => t.cont === keptK.id);
  check(!!cK && cK.log.some(e => e[2] === 'override' && /continue ticket/.test(e[1])), 'for a student with no extra time it is an override, logged');
  st = await T.state(); check(st.tickets.some(t => t.tid === cK.tid && t.cont === keptK.id), 'the site took it (it holds the kept test)');

  /* ---- 11. records back, placed by their ticket ---- */
  // the two parts of 5th Period's first student, Rohan's three retakes' first, and the continued test
  X = await T.sit(); const q1s = q1n, q2s = q2n;
  await T.ctl('/__ctl/sit/start', { tid: q1s.tid }); await T.ctl('/__ctl/sit/finish', { tid: q1s.tid, points: 15, of: 30 });
  await T.ctl('/__ctl/sit/start', { tid: q2s.tid }); await T.ctl('/__ctl/sit/finish', { tid: q2s.tid, points: 8, of: 10, unreached: 2, ended: 'teacher' });
  const others5 = p1.filter(t => t.student.n !== q1.student.n).slice(0, 2); for (const t of others5) { await T.ctl('/__ctl/sit/start', { tid: t.tid }); await T.ctl('/__ctl/sit/finish', { tid: t.tid, points: 20, of: 30, ...(t === others5[1] ? { ended: 'bell', unreached: 1 } : {}) }); }
  for (const t of [tP]) await T.ctl('/__ctl/sit/finish', { tid: t.tid, points: 30, of: 40 });
  await A(() => window.__all.sitRecords(true)); await T.idle(2500);
  const recQ = T.sent.filter(x => /\/api\/tally\/records/.test(x.url));
  check(recQ.length >= 2 && recQ.every(x => /records\?since=\d+$/.test(x.url)), 'records are asked for by time only (?since=), in pages: ' + recQ.length + ' requests');
  await T.toTests('5th'); await T.view('results'); await T.idle(2500);
  const res5 = await T.text('#gridwrap');
  const q1nm = await A(n => window.__tally.state.settings.hideNames ? n : n, q1.student.n);
  check(/Part 1 15\/30/.test(res5) && /Part 2 8\/10/.test(res5), 'the two parts show side by side on the student\'s row: ' + (res5.match(/Part 1 \d+\/\d+[\s\S]{0,20}Part 2 \d+\/\d+/) || [''])[0].replace(/\s+/g, ' '));
  const rowTxt = await A(n => { const r = [...document.querySelectorAll('.xtList tbody tr')].find(x => x.innerText.includes(n)); return r ? r.innerText : ''; }, q1.student.n);
  check(/23\s*\/\s*40/.test(rowTxt.replace(/\s+/g, ' ')), 'and add up: 23 / 40 (' + rowTxt.replace(/\s+/g, ' ').slice(0, 80) + ')');
  check(/ticket/.test(rowTxt), 'placed by the ticket (no Google Form, no typed name)');
  check(/1 part to come/.test(res5), 'a student with only Part 1 so far shows the part to come');
  check(!/Two tests|two tests/i.test(await T.text('.xtFlags')), 'two parts are not "two tests"');
  { const fx = await T.text('.xtFlags'); check(/kept at the bell, then made final/.test(fx) && /1 question never reached earns nothing/.test(fx), 'a test kept at the bell and made final says so'); }
  { const fx = await T.text('.xtFlags'); check(/ended before they handed it in/.test(fx) && /2 questions never reached earn nothing/.test(fx) && /can.t be reopened/.test(fx) && !/in the cockpit/.test(fx), 'Things to look at, for a ticket test you ended: what applies (it stands, or a retake ticket), never "open it again in the cockpit" (review L4)'); }
  await T.shot('t14-results-parts');
  await p.click('#xtCopy'); await T.idle(800); check(/2 students with a part still to come left blank/.test(await T.text('#toast')) && /1 with a score/.test(await T.text('#toast')), 'Copy scores gives the whole of a test in parts, and leaves blank a student with a part still to come: ' + (await T.text('#toast')).slice(0, 140));
  const placed = await A(() => Object.values(window.__all.examS().recs).filter(e => e.who && e.who.how === 'ticket').length);
  check(placed === 5, 'every record of a ticket test is placed on its student by the ticket inside it (' + placed + ')');
  X = await T.sit(); check(X.tickets[q1s.tid].state === 'used' && X.tickets[q2s.tid].state === 'used', 'their tickets read Used');
  // a record locked minutes after its finish (SIT_NOTES 18): its finish is older than the newest Tally holds
  const late = p2.filter(t => t.student.n !== q1.student.n)[2]; await T.ctl('/__ctl/sit/start', { tid: late.tid }); await T.ctl('/__ctl/sit/finish', { tid: late.tid, points: 9, of: 10 }); await T.ctl('/__ctl/sit/late', { minutes: 10 });
  await A(() => window.__all.sitRecords(true)); await T.idle(2000);
  st = await T.state(); const newest = Math.max(...st.records.map(r => r.finished).filter(f => f !== Math.min(...st.records.map(x => x.finished))));
  check(await A(() => Object.values(window.__all.examS().recs).filter(e => e.who && e.who.how === 'ticket').length) === 6, 'a record locked after a later one finished is still fetched: Tally asks again from 15 minutes before the newest finish it holds');
  // a continued test's record is named by its last sitting's ticket; one Tally never made still places by the first sitting's
  { st = await T.state(); X = await T.sit(); const tF = Object.values(X.tickets).find(t => t.student.sec === S4 && t.state === 'sent' && st.tickets.some(x => x.tid === t.tid && x.state === 'new'));
    await T.ctl('/__ctl/sit/start', { tid: tF.tid }); const fr = await T.ctl('/__ctl/sit/finish', { tid: tF.tid, points: 12, of: 30, foreign: true }); await A(() => window.__all.sitRecords(true)); await T.idle(2000);
    check(!!fr.code && await A(([n, c]) => { const e = window.__all.examS().recs[c]; return !!e && !!e.who && e.who.how === 'ticket' && e.who.n === n && !window.__all.sitTicket(e.sum.ticket); }, [tF.student.n, fr.code]), 'a record named by a ticket Tally never made is placed by its first sitting\'s ticket'); }
  await T.ctl('/__ctl/sit/close'); await T.view('live'); await T.idle(1500);
  check(!T.errs.length && (await p.locator('.skLive tbody tr').count()) > 0, 'after the 4:15 close the board\'s locked rows come without tag and tid, and Live still draws');
  await T.view('results');

  /* ---- 12. a Full save carries tickets and time settings; a Board save carries neither ---- */
  const [dlf] = await Promise.all([p.waitForEvent('download'), A(() => window.__all.saveFull())]); const fp = path.join(tmp, 'full.json'); await dlf.saveAs(fp); const full = JSON.parse(fs.readFileSync(fp, 'utf8'));
  X = await T.sit();
  check(full.state.sit && Object.keys(full.state.sit.tickets).length === Object.keys(X.tickets).length && Object.keys(full.state.sit.time).length === 2, 'the Full save carries every ticket and both time settings');
  const board = await A(() => JSON.stringify(window.__all.boardFile()));
  check(!/"sit"/.test(board) && !Object.values(X.tickets).some(t => board.includes(t.code) || board.includes(t.tid)) && !/"mult"/.test(board), 'the Board save carries no ticket, no code and no time setting');
  const ctx2 = await T.browser.newContext({ acceptDownloads: true }); const p2x = await ctx2.newPage(); const e2 = []; p2x.on('pageerror', e => e2.push(e.message));
  await p2x.goto('file://' + path.resolve(APP)); await p2x.waitForTimeout(400); await p2x.setInputFiles('#file', fp); await p2x.waitForTimeout(800);
  const back = await p2x.evaluate(() => ({ n: Object.keys(window.__all.sitS().tickets).length, t: window.__all.sitS().time }));
  check(back.n === Object.keys(X.tickets).length && Object.values(back.t).sort().join() === '150,200' && !e2.length, 'opened in another browser, the Full save brings them back: ' + back.n + ' tickets, the time settings');
  await ctx2.close();

  /* ---- 13. every request this suite's Tally sent: the privacy check ---- */
  const audit = require('./sit-privacy.js').audit;
  const names = [...P4, ...P5, ...P6.map(x => x[0])]; const ids = await A(() => window.__all.examRoster().map(r => r.id).filter(Boolean));
  const bad = audit(T.sent, names, ids); if (bad.some(b => /referer/.test(b))) console.log('referers:', [...new Set(T.sent.filter(x => x.headers.referer).map(x => x.headers.referer))]);
  const tallyReqs = T.sent.filter(x => /\/api\/tally\//.test(x.url));
  check(tallyReqs.length > 40 && ['pass', 'catalog', 'tickets', 'void', 'board', 'row', 'records'].every(r => tallyReqs.some(x => new URL(x.url).pathname === '/api/tally/' + r)), `the check covers every address Tally calls (${tallyReqs.length} requests to /api/tally/)`);
  check(!bad.length, 'no request carried a name, part of one, a student ID or a key the contract does not list' + (bad.length ? ': ' + bad.slice(0, 3).join(' | ') : ''));
  check(tallyReqs.every(x => !x.headers.cookie && !x.headers.referer) && tallyReqs.filter(x => x.method !== 'OPTIONS' && !/\/pass$/.test(x.url)).every(x => /^Bearer /.test(x.headers.authorization || '')), 'no cookie, no referrer; every call but the pass carries the pass');
  st = await T.state(); check(st.passMade === 4, 'the pass is kept for its 18 hours: the site made ' + st.passMade + ' in this whole run, the first and one after each of the three times this suite took it away');
  check(!T.errs.length, 'no page errors: ' + T.errs.join(' | '));
  await T.close(); done();
})().catch(e => { console.error(e); process.exit(1); });
