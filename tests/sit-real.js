// Tickets against the REAL site engine (12 Dec 2026): the site repo's sit.js under `wrangler dev` (workerd, its Durable Object, the
// real bundles), with Tally's test build in Chromium as the only client of the Tally addresses. It proves the stand-in
// (tests/exam/sit.js) and the real engine agree where Tally depends on them: the pass, the catalog's layout, the tickets body
// (whole and in parts), the board, a row action, the record of a test a student really took (v: 2, placed by its ticket), void,
// the engine off; and it runs the privacy audit over every request. Never deploys; its own port and store.
// 19 Dec 2026: Watch's answers against the engine's own watch address (GET /api/tally/watch?id=), judged by the unit's real judge.
// A site repo whose sit.js does not have the address yet (main, until Croix publishes it) is run the other way: the address is
// 404 "no route", and Tally's card is as it was before, with nothing said.
// It needs the site repo and wrangler, so it runs only when asked:
//   SIT_REAL=1 SITE_REPO=/home/claude/mrshaffer-site WRANGLER=/home/claude/wr/node_modules/.bin/wrangler node tests/sit-real.js
// run.js timeout: 600 s
const { chromium, fs, path, exe, check, done, pick, APP } = require('./lib');
const os = require('os'), { spawn } = require('child_process'); const { pathToFileURL } = require('url');
const ROOT = process.env.SITE_REPO || '/home/claude/mrshaffer-site', WR = process.env.WRANGLER || '/home/claude/wr/node_modules/.bin/wrangler';
if (!process.env.SIT_REAL || !fs.existsSync(path.join(ROOT, 'sit.js')) || !fs.existsSync(WR)) { console.log('SKIP the real site engine runs only with SIT_REAL=1, the site repo (SITE_REPO) and wrangler (WRANGLER)'); process.exit(0); }
const F = require('./exam/fixtures.js'); const FX = n => path.resolve('fixtures', 'exams', n);
const HASWATCH = /tally\\\/watch/.test(fs.readFileSync(path.join(ROOT, 'sit.js'), 'utf8'));   // whether this site's engine has the watch address
(async () => {
  const PASS = 'dev-' + Math.random().toString(36).slice(2), PORT = 9800 + Math.floor(Math.random() * 150), BASE = 'http://127.0.0.1:' + PORT;
  const store = fs.mkdtempSync(path.join(os.tmpdir(), 'tally-sit-real-'));
  const wr = spawn(WR, ['dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'TEACHER_PASS:' + PASS, '--persist-to', store], { cwd: ROOT, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
  let out = ''; wr.stdout.on('data', d => { out += d; }); wr.stderr.on('data', d => { out += d; }); const stop = () => { try { wr.kill('SIGTERM'); } catch (e) {} }; process.on('exit', stop);
  for (let i = 0; i < 300 && !/Ready on/.test(out); i++) await new Promise(r => setTimeout(r, 500));
  if (!/Ready on/.test(out)) { console.log('FAIL wrangler dev did not start: ' + out.slice(-600)); stop(); process.exit(1); }
  const call = async (method, p, body, h = {}) => { const r = await fetch(BASE + p, { method, headers: { 'content-type': 'application/json', ...h }, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' }); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {} return { status: r.status, j, t }; };
  const lg = await fetch(BASE + '/teacher/login', { method: 'POST', body: new URLSearchParams({ password: PASS, to: '/teacher/' }), redirect: 'manual' }); const COOKIE = (lg.headers.get('set-cookie') || '').split(';')[0];
  const T = (m, p, b) => call(m, p, b, { Cookie: COOKIE, Origin: BASE }); const S = (m, p, b, h) => call(m, p, b, { Origin: BASE, ...(h || {}) });
  check(/^teacher=/.test(COOKIE), 'wrangler dev runs the site; the teacher is signed in');
  const { fromSample } = await import(pathToFileURL(path.join(ROOT, 'tools', 'test_sit.mjs')).href); const { UNITS } = await import(pathToFileURL(path.join(ROOT, 'exam_units.js')).href);

  const browser = await chromium.launch({ executablePath: exe }); const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } }); const p = await ctx.newPage(); const errs = [], sent = [];
  const watched = []; p.on('response', async r => { if (/\/api\/tally\/watch/.test(r.url()) && r.request().method() === 'GET') { let j = null; try { j = await r.json(); } catch (e) {} watched.push({ status: r.status(), j, text: j ? JSON.stringify(j) : '' }); } });
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); ctx.on('request', q => { if (!/^(file|data|blob|about):/.test(q.url())) sent.push({ url: q.url(), method: q.method(), headers: q.headers(), body: q.postData() }); });
  await p.goto('file://' + path.resolve(APP)); await p.waitForTimeout(400);
  await p.setInputFiles('#file', fs.readdirSync(FX('')).filter(f => /^IXL-Score-Grid/.test(f)).map(FX)); await p.waitForTimeout(900);
  for (const f of ['focus_gradebook_p4.csv', 'focus_gradebook_p5.csv']) { await p.setInputFiles('#file', [FX(f)]); await p.waitForTimeout(700); await pick(p); await p.waitForTimeout(300); const a = await p.$('#askApply'); if (a) { await a.click(); await p.waitForTimeout(200); } }
  await p.evaluate(url => { window.__all.examS().site = url; window.__tally.save(); }, BASE);
  const A = (fn, arg) => p.evaluate(fn, arg); const idle = ms => p.waitForTimeout(ms || 400); const text = sel => p.evaluate(s => (document.querySelector(s) || {}).innerText || '', sel);
  const secs = await A(() => Object.fromEntries(window.__tally.state.order.map(k => [window.__tally.state.sections[k].label.match(/\d+/)[0], k]))); const S4 = secs['4'], S5 = secs['5'];
  // the pairing, as Croix does it: Tally makes its key, the cockpit gets it, Tally opens the trial, the cockpit takes the four words
  await p.click(`#rail .rc:has-text("4th")`); await idle(250); await p.click('#openTests'); await idle(350);
  await p.click('#xtMake'); await p.waitForSelector('#xtKey', { timeout: 8000 }); const pub = (await text('#xtKey')).trim();
  await T('PUT', '/teacher/api/test/config', { tally: pub }); const tr = await T('POST', '/teacher/api/test/trial', {});
  await p.fill('#xtTrialIn', tr.j.code); await p.click('#xtTrialGo'); await p.waitForSelector('.xtWords', { timeout: 8000 });
  const words = await A(() => [...document.querySelectorAll('.xtWords span')].map(s => s.textContent).join(' '));
  check((await T('POST', '/teacher/api/test/trial/confirm', { code: tr.j.code, words })).j.proven === true, 'the real cockpit takes Tally\'s four words: the pairing is proven');
  // the engine off: Tally says so
  await p.click('#xtSeg [data-xv="tickets"]'); await idle(500);
  const off = await A(async () => { const r = await window.__all.sitGetPass(true); return [r, window.__all.sitPassErr]; });
  check(off[0] === null && off[1] === 'off', 'with the engine off the real pass address answers off, and Tally reads it as off');
  check((await T('PUT', '/teacher/api/sit/cfg', { on: true })).j.on === true, 'the engine turned on');
  // forms for the unit
  const up = await T('PUT', '/teacher/api/sit/forms', { course: 'm7', unit: 10, forms: [fromSample(UNITS, 'm7/10', 0), fromSample(UNITS, 'm7/10', 1)] });
  check(up.status === 200 && up.j.added === 2, 'two forms for M7 Unit 10 uploaded (from the unit\'s own sample)');
  // the pass and the real catalog, through Tally
  const cat = await A(async () => { const c = await window.__all.sitCatalog(true); return c && c.data.courses; });
  check(cat && cat.m7 && cat.m7.some(u => u.unit === 10 && u.sections.length >= 2), 'Tally opens the real pass and reads the real catalog (' + (cat ? Object.keys(cat).map(k => k + ' ' + cat[k].length + ' units').join(', ') : 'none') + ')');
  const u10 = cat.m7.find(u => u.unit === 10);
  // by class, whole, through the sheet; 5th Period in two parts
  await p.click('#skMake'); await p.waitForSelector('.skPanel'); await idle(900); await p.selectOption('#skUnit', '10'); await idle(200); await p.click('#skGo'); await idle(3000);
  let X = await A(() => JSON.parse(JSON.stringify(window.__all.sitS())));
  const t4 = Object.values(X.tickets).filter(t => t.student.sec === S4);
  check(t4.length === 28 && t4.every(t => t.state === 'sent'), 'the real engine takes 4th Period\'s 28 tickets (' + t4.filter(t => t.state === 'sent').length + ' sent)');
  await p.click(`#rail .rc:has-text("5th")`); await idle(250); await p.click('#openTests'); await idle(300); await p.click('#xtSeg [data-xv="tickets"]'); await idle(400);
  await p.click('#skMake'); await p.waitForSelector('.skPanel'); await idle(700); await p.selectOption('#skUnit', '10'); await idle(200); await p.click('[data-skp="2"]'); await idle(200); await p.click('#skGo'); await idle(3000);
  X = await A(() => JSON.parse(JSON.stringify(window.__all.sitS()))); const t5 = Object.values(X.tickets).filter(t => t.student.sec === S5);
  check(t5.length === 12 && t5.every(t => t.state === 'sent'), 'and 5th Period\'s 12 part tickets: the cut, after, tag rules agree (' + t5.filter(t => t.state === 'sent').length + ' sent' + (t5.find(t => t.bad) ? ', refused: ' + t5.find(t => t.bad).bad : '') + ')');
  // a room for 4th period; Live shows the waiting tickets with names
  const now = Date.now(); const rm = await T('POST', '/teacher/api/sit/room', { label: '4th period', per: '4', ends: now + 50 * 60e3, base: 3000 });
  if (rm.status !== 200) { check(false, 'a room could not start (after 4:15 pm school time none can): ' + rm.t); }
  else {
    await p.click(`#rail .rc:has-text("4th")`); await idle(250); await p.click('#openTests'); await idle(300); await p.click('#xtSeg [data-xv="live"]'); await idle(2500);
    const lv = await text('.skLive'); const first = await A(k => window.__all.sitName(window.__all.sitStudent(Object.values(window.__all.sitS().tickets).find(t => t.student.sec === k))), S4);
    check(lv.includes(first) && /Not started/.test(lv), 'Live reads the real board: the waiting tickets with their students\' names');
    // a student takes the test with their ticket
    const tA = t4[0]; const dev = require('crypto').randomUUID().replace(/-/g, ''), body = { room: rm.j.room.code, ticket: tA.code, dev };
    const ck = await S('POST', '/api/sit/check', body); check(ck.status === 200 && ck.j.kind === 'test', 'the printed code opens the test on the site (check)');
    const st = await S('POST', '/api/sit/start', body); const id = st.j.test, AU = { Authorization: 'Bearer ' + st.j.token };
    const smp = JSON.parse(fs.readFileSync(path.join(ROOT, 'exam', 'm7', 'unit-10', 'bundle', 'sample.json'), 'utf8')), answers = {}; let k = 1;
    for (let g = 0; g < 200; g++) { const nx = await S('POST', `/api/sit/${id}/next`, { answers, flags: {}, n: k++ }, AU); if (nx.status === 409 && nx.j.error === 'answer') { for (const q of nx.j.parts) answers[q] = smp.answers[q]; continue; } if (nx.status === 409 && nx.j.error === 'end') break; if (nx.status === 429) { k--; await new Promise(r => setTimeout(r, 1100)); continue; } if (nx.status !== 200) break; if (nx.j.state.front === 3) break; }
    await idle(5500);
    const nmA = await A(t => window.__all.sitName(window.__all.sitStudent(window.__all.sitTicket(t))), tA.tid);
    const i = await A(n => [...document.querySelectorAll('.skLive tbody tr')].findIndex(r => r.innerText.includes(n) && /Working/.test(r.innerText)), nmA);
    check(i >= 0, 'the student\'s test shows Working on their row');
    // Watch's answers (19 Dec 2026): the student pulled up, and what the real engine says they have put so far
    { if (!(await p.locator('#skWatch').count())) await p.click(`.skLive tbody tr:nth-child(${i + 1}) td.stu`);   // the one student testing is pulled up without a press
      await idle(2000); check(await p.locator('#skWatch').count() === 1 && (await text('#skWatch .skWName')).length > 0, 'the student is pulled up on Live');
      const li = () => A(() => [...document.querySelectorAll('#skWatch .skWAns li')].map(l => l.innerText.replace(/\s+/g, ' ').trim())); const card = async () => (await text('#skWatch')).replace(/\s+/g, ' ');
      if (!HASWATCH) {
        check(watched.length >= 1 && watched.every(x => x.status === 404 && x.j && x.j.error === 'no route'), `this site's engine has no watch address: it answers 404 "no route" (${watched.length} ask${watched.length === 1 ? '' : 's'})`);
        const n0 = watched.length; await idle(11000);
        check(await p.locator('#skWatch').count() === 1 && (await li()).length === 0 && !/Points/i.test(await card()) && /Question 3of/i.test(await card()) && watched.length === n0 && !(await A(() => document.querySelector('#toast').classList.contains('show'))), 'and Tally\'s card is as it was before: the question, no answers, no Points, no message; two more looks at the board do not ask again');
      } else {
        const last = watched[watched.length - 1], parts = last && last.j && last.j.parts || [], done = parts.filter(x => x.q < 3), cur = parts.filter(x => x.q === 3);
        check(watched.length >= 1 && last.status === 200 && JSON.stringify(Object.keys(last.j)) === '["id","status","now","seen","saves","lock","front","total","cur","answered","right","parts"]' && last.j.id === id && last.j.front === 3 && parts.length > 0 && parts.every(x => JSON.stringify(Object.keys(x)) === '["q","id","type","typed","v","almost","flag","locked","changes"]'), 'the real engine answers Tally\'s watch in the contract\'s shape: ' + (last ? last.text.slice(0, 160) : 'no answer'));
        check(done.length >= 2 && done.every(x => x.typed !== null && x.v === 'right') && cur.length >= 1 && cur.every(x => x.typed === null && x.v === 'blank') && !watched.some(x => /"key"|"keyText"|"priv"|"tag"|"tid"/.test(x.text)) && !watched.some(x => x.text.includes(tA.tid) || x.text.includes(tA.tag)), 'questions 1 and 2 with the answers the student gave, judged right by the unit\'s own judge; question 3 blank; no key and nothing naming the ticket in any answer');
        const l1 = await li();
        check(l1.length === parts.length && l1.slice(0, done.length).every(x => / Right$/.test(x)) && l1.slice(done.length).every(x => /nothing yet$/.test(x)) && new RegExp('Points ' + done.length + 'of ' + done.length + ' so far', 'i').test(await card()), 'Tally shows them: ' + l1.join(' | '));
        // the student changes question 2 to something wrong: the next look at the board says so
        const other = v => typeof v === 'number' ? (v + 1) % 4 : typeof v === 'string' ? v + '9' : Array.isArray(v) ? (typeof v[0] === 'number' ? [(v[0] + 1) % 4] : v.map(x => String(x) + '9')) : { c: '1', closed: false, dir: 'l' };
        const k2 = Object.keys(answers).find(q => /^2[a-z]*$/.test(q)), wrong = { ...answers, [k2]: other(answers[k2]) };
        const sv = await S('PUT', `/api/sit/${id}/save`, { answers: wrong, flags: { '2': true }, n: k++ }, AU); await idle(7000);
        const l2 = await li(), i2 = done.findIndex(x => x.q === 2);
        check(sv.status === 200 && !/ Right( Flagged)?$/.test(l2[i2]) && /(Not right|Almost|Can't read)( Flagged)?$/.test(l2[i2]) && / Flagged$/.test(l2[i2]) && new RegExp('Points ' + (done.length - 1) + 'of ' + done.length + ' so far', 'i').test(await card()), 'a changed answer and the student\'s flag are on the card after the next look, with no press: ' + l2[i2]);
        await S('PUT', `/api/sit/${id}/save`, { answers, flags: {}, n: k++ }, AU);   // back as it was, for the rest of the sitting
      }
      await p.click('#skWX'); await idle(300); }
    await p.click(`.skLive tbody tr:nth-child(${i + 1}) [data-a="hold"]`); await idle(1500);
    let bd = await T('GET', '/teacher/api/sit/board'); check((bd.j.rows.find(r => r.id === id) || {}).status === 'held', 'Hold from Tally holds it on the real site');
    const i2 = await A(n => [...document.querySelectorAll('.skLive tbody tr')].findIndex(r => r.innerText.includes(n)), nmA); await p.click(`.skLive tbody tr:nth-child(${i2 + 1}) [data-a="resume"]`); await idle(1500);
    bd = await T('GET', '/teacher/api/sit/board'); check((bd.j.rows.find(r => r.id === id) || {}).status === 'open', 'and Resume resumes it');
    for (let g = 0; g < 200; g++) { const nx = await S('POST', `/api/sit/${id}/next`, { answers, flags: {}, n: k++ }, AU); if (nx.status === 409 && nx.j.error === 'answer') { for (const q of nx.j.parts) answers[q] = smp.answers[q]; continue; } if (nx.status === 409 && nx.j.error === 'end') break; if (nx.status === 429) { k--; await new Promise(r => setTimeout(r, 1100)); continue; } if (nx.status !== 200) break; }
    Object.assign(answers, smp.answers);
    const fin = await S('POST', `/api/sit/${id}/finish`, { answers, flags: {}, log: { v: 1, away: [] } }, AU); check(fin.status === 200 && fin.j.state.over === 'finished', 'the student hands in');
    await A(() => window.__all.sitRecords(true)); await idle(2500);
    const placed = await A(() => Object.entries(window.__all.examS().recs).filter(([c, e]) => e.who && e.who.how === 'ticket').map(([c, e]) => ({ c, n: e.who.n, sum: e.sum })));
    check(placed.length === 1 && placed[0].n === tA.student.n && placed[0].sum.v === 2 && placed[0].sum.ticket === tA.tid, 'Tally fetches the real v: 2 record, opens it with its key and puts it on the ticket\'s student');
    await A(() => window.__all.examVerifyAll()); await idle(1500);
    check(await A(c => window.__all.xtVer.get(c), placed[0] && placed[0].c) === 'ok', 'checked with the site\'s signature in this session');
    X = await A(() => JSON.parse(JSON.stringify(window.__all.sitS()))); check(X.tickets[tA.tid].state === 'used', 'its ticket reads Used');
    check((await S('POST', '/api/sit/check', body)).status === 403, 'the code is spent on the site');
    // a test kept (Keep, then End, from Tally's Live), learned by Tickets, continued with a continue ticket the real engine takes
    const tB = t4[2]; const bodyB = { room: rm.j.room.code, ticket: tB.code, dev: require('crypto').randomUUID().replace(/-/g, '') };
    const stB = await S('POST', '/api/sit/start', bodyB); const idB = stB.j.test, AB = { Authorization: 'Bearer ' + stB.j.token }; const ansB = {}; let kb = 1;
    for (let g = 0; g < 40; g++) { const nx = await S('POST', `/api/sit/${idB}/next`, { answers: ansB, flags: {}, n: kb++ }, AB); if (nx.status === 409 && nx.j.error === 'answer') { for (const q of nx.j.parts) ansB[q] = smp.answers[q]; continue; } if (nx.status === 429) { kb--; await new Promise(r => setTimeout(r, 1100)); continue; } if (nx.status !== 200 || nx.j.state.front >= 3) break; }
    await idle(5500); const nmB = await A(t => window.__all.sitName(window.__all.sitStudent(window.__all.sitTicket(t))), tB.tid);
    const more = async a => { const j = await A(n => [...document.querySelectorAll('.skLive tbody tr')].findIndex(r => r.innerText.includes(n)), nmB); await p.click(`.skLive tbody tr:nth-child(${j + 1}) [data-skmore]`); await idle(250); await p.click(`#modal [data-a="${a}"]`); await idle(300); const y = await p.$('#askYes'); if (y) await y.click(); await idle(1500); };
    await more('keep'); await more('end');
    bd = await T('GET', '/teacher/api/sit/board'); const kr = bd.j.rows.find(r => r.id === idB);
    check(kr && kr.status === 'kept' && kr.keep, 'Keep, then End, from Tally: the real site keeps the test');
    await p.click('#xtSeg [data-xv="tickets"]'); await A(() => { window.__all.sitPeek.at = 0; }); await p.click('#xtSeg [data-xv="results"]'); await idle(300); await p.click('#xtSeg [data-xv="tickets"]'); await idle(2500);
    check(/Continue anyway/.test(await text('.skKept')), 'Tickets learns the kept test from the real board (Live not needed) and offers a continue ticket as an override (standard time)');
    await p.click('[data-skcont]'); await idle(400); { const y = await p.$('#askYes'); if (y) await y.click(); } await idle(2500);
    X = await A(() => JSON.parse(JSON.stringify(window.__all.sitS()))); const cB = Object.values(X.tickets).find(t => t.cont === idB);
    check(cB && cB.state === 'sent' && cB.tag === tB.tag && !cB.bad, 'the real engine takes the continue ticket (same tag, cont = the kept test)' + (cB && cB.bad ? ': ' + cB.bad : ''));
    const ckB = await S('POST', '/api/sit/check', { room: rm.j.room.code, ticket: cB.code, dev: bodyB.dev });
    check(ckB.status === 200 && typeof ckB.j.minutes === 'number' && ckB.j.minutes > 0, 'its code opens the kept test with the minutes left (' + (ckB.j && ckB.j.minutes) + ')');
    // void from Tally
    const tV = t4[1]; await A(t => window.__all.sitVoid([window.__all.sitTicket(t)]), tV.tid); await idle(800);
    const vck = await S('POST', '/api/sit/check', { room: rm.j.room.code, ticket: tV.code, dev });
    check(vck.status === 403 && vck.j.error === 'used', 'Void from Tally stops the code on the real site (403 used)');
  }
  // off again: Tally says so
  await T('PUT', '/teacher/api/sit/cfg', { on: false }); 
  const offR = await A(async () => { await window.__all.sitGetPass(true); return window.__all.sitPassErr; }); check(offR === 'off', 'turned off again: Tally reads off');
  const bad = require('./sit-privacy.js').audit(sent, F.P4.concat(F.P5), await A(() => window.__all.examRoster().map(r => r.id).filter(Boolean)));
  if (HASWATCH) check(sent.some(x => /\/api\/tally\/watch\?id=[0-9a-f]{16}$/.test(x.url)) && !sent.some(x => /\/api\/tally\/watch/.test(x.url) && x.method !== 'OPTIONS' && (x.method !== 'GET' || x.body)), 'the watch was asked by GET with the test\'s id alone');
  check(sent.filter(x => /\/api\/tally\//.test(x.url)).length > 10 && !bad.length, 'every request Tally sent the real site is free of names, IDs and keys the contract does not list' + (bad.length ? ': ' + bad.slice(0, 3).join(' | ') : ''));
  check(!errs.length, 'no page errors: ' + errs.join(' | '));
  await browser.close(); stop(); try { fs.rmSync(store, { recursive: true, force: true }); } catch (e) {} done();
})().catch(e => { console.error(e); process.exit(1); });
