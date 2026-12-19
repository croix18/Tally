// The passphrase and older copies of Tally (19 Dec 2026; R7 and R8 of the brief for Croix's "Yes" to the passphrase). He keeps
// old downloads ("Tally (3).html"). This boots the REAL build from before the passphrase (commit 444fbdf, the last main before
// it) over a locked store: it must say it could not read the data, never touch the locked copy, and what it saves meanwhile
// is never taken into the new build (review F2, 19 Dec 2026: unlocked storage is not trusted) but set aside, locked, as a file. It also opens a locked Full save in the
// old build: refused, the data there left alone. And an old build saving in another tab while the new one is open.
// Made-up data only (the scrubbed fixtures).
const { chromium, fs, path, exe, check, done, tmp, APP, pick } = require('./lib');
const { pathToFileURL } = require('url'); const { execSync } = require('child_process');
const PASS = 'heron maple tundra puffin cobalt', PREV = '444fbdf';
(async () => {
  let oldHtml = ''; try { oldHtml = execSync(`git show ${PREV}:Tally.html`, { maxBuffer: 64 << 20 }).toString(); } catch (e) {}
  if (!oldHtml || /TallyVault/.test(oldHtml)) { console.log('SKIP the build before the passphrase (' + PREV + ') is not in this clone'); return; }
  const oldDir = path.join(tmp, 'Downloads'); fs.mkdirSync(oldDir, { recursive: true }); const OLD = path.join(oldDir, 'Tally (3).html'); fs.writeFileSync(OLD, oldHtml);
  const b = await chromium.launch({ executablePath: exe }); const errs = [], downloads = [];
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true });
  const open = async (file, c) => { const p = await (c || ctx).newPage(); p.on('pageerror', e => errs.push(path.basename(file) + ': ' + e.message)); p.on('dialog', d => d.accept());
    p.on('download', async d => { const f = path.join(tmp, 'dl-' + Date.now() + '-' + d.suggestedFilename()); await d.saveAs(f); downloads.push({ name: d.suggestedFilename(), file: f, page: path.basename(file) }); });
    await p.goto(pathToFileURL(path.resolve(file)).href); await p.waitForTimeout(800); return p; };
  const ls = p => p.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
  const unlock = async (p, pass) => { await p.fill('#vaultPass', pass); await p.click('#vaultGo'); await p.waitForFunction(() => document.querySelector('#vaultLock').classList.contains('hidden') || /not the passphrase/.test(document.querySelector('#vaultMsg').textContent), null, { timeout: 20000 }); await p.waitForTimeout(800); };
  const newClass = async (p, gb, per, prep) => { await p.setInputFiles('#file', [path.resolve('fixtures', gb)]); await p.waitForTimeout(700); await pick(p, '[data-sec="__new__"]'); await p.waitForTimeout(250); await p.click(`#ncPeriod [data-p="${per}"]`); await p.click(`#ncPrep [data-prep="${prep}"]`); await p.click('#ncMake'); await p.waitForTimeout(900); };
  // the new build, locked, with a class, a time setting and a key pair
  let N = await open(APP);
  const ixl = fs.readdirSync('fixtures').find(f => f.startsWith('ixl_7T1A_scrubbed')), acc = fs.readdirSync('fixtures').find(f => f.startsWith('course_acc')), on = fs.readdirSync('fixtures').find(f => f.startsWith('course_on'));
  await N.setInputFiles('#file', [path.resolve('fixtures', ixl)]); await N.waitForTimeout(500);
  await N.fill('#rpText', fs.readFileSync('fixtures/focus_roster_scrubbed.txt', 'utf8')); await N.click('#rpSave'); await N.waitForTimeout(300);
  const made = await N.evaluate(async () => { const T = window.__tally, A = window.__all; const sec = T.state.order[0], s = T.state.sections[sec]; A.sitSetMult(sec, s.students[1], 200); const kp = await window.ExamSeal.makeTallyKey(); T.state.exam.pairs.push(JSON.stringify({ priv: kp.priv, pub: kp.pub, made: new Date().toISOString() })); T.save();
    return { sec, label: s.label, names: s.students.slice(0, 6), pairs: JSON.stringify(T.state.exam.pairs), d: kp.priv.d, n1: s.students[1] }; });
  await N.evaluate(p => window.__tally.vault.set(p, 'all'), PASS); await N.evaluate(() => window.__tally.vault.flush());
  const [fdl] = await Promise.all([N.waitForEvent('download'), N.evaluate(() => window.__tally.saveFull())]); const LOCKED = path.join(tmp, 'tally-full-locked.json'); await fdl.saveAs(LOCKED);
  const NOTE = await N.evaluate(() => window.__tally.vault.NOTE); const V0 = (await ls(N))['tally.v1.vault']; await N.close(); downloads.length = 0;
  const bad = t => made.names.filter(n => t.includes(n)).concat(t.includes(made.d) ? ['private key'] : []);
  // ---- the old build over the locked store
  let O = await open(OLD); await O.waitForTimeout(600);
  const said = await O.evaluate(() => document.querySelector('#toast').textContent);
  check(/couldn't read what this browser had saved, so it started empty/.test(said), 'the old build says it could not read the data (it does not open an empty Tally without a word): "' + said.slice(0, 110) + '…"');
  const dl0 = downloads.find(d => /^tally-unreadable-/.test(d.name));
  check(dl0 && fs.readFileSync(dl0.file, 'utf8') === NOTE, 'what it downloads as "unreadable" is the note itself, which tells him what to do: "' + NOTE.slice(0, 80) + '…"');
  let st = await ls(O); check(st['tally.v1.vault'] === V0 && st['tally.v1'] === NOTE && !bad(JSON.stringify(st)).length, 'the old build has not touched the locked copy, and has exposed nothing');
  // it is used: a class imported there, saved in plain text
  await O.setInputFiles('#file', [path.resolve('fixtures', acc), path.resolve('fixtures', on)]); await O.waitForTimeout(1200);
  await newClass(O, 'focus_gradebook_pool_p1.csv', '1', 'acc');
  st = await ls(O); const oldState = JSON.parse(st['tally.v1']);
  check(oldState.sections && oldState.sections['period-1'] && st['tally.v1.vault'] === V0, 'the old build saves a class it imported (period 1) in tally.v1; the locked copy is still byte for byte the same');
  // the old build opens a locked Full save: refused, nothing loaded over what it has
  const before = st['tally.v1']; await O.setInputFiles('#file', [LOCKED]); await O.waitForTimeout(1500);
  st = await ls(O); const t1 = await O.evaluate(() => document.querySelector('#toast').textContent);
  const secsOf = t => { const j = JSON.parse(t); return JSON.stringify([j.order, j.sections]); };
  check(secsOf(st['tally.v1']) === secsOf(before) && st['tally.v1.vault'] === V0 && /not a Tally file/.test(t1) && (await O.evaluate(() => document.querySelectorAll('[data-k="period-1"]').length)) > 0, 'BREAK-IN 5b: the old build opening a locked Full save refuses it ("' + t1.slice(0, 70) + '") and keeps what it has');
  const E = await b.newContext({ acceptDownloads: true }); const OE = await open(OLD, E); await OE.setInputFiles('#file', [LOCKED]); await OE.waitForTimeout(1200);
  const te = await OE.evaluate(() => ({ toast: document.querySelector('#toast').textContent, v1: localStorage.getItem('tally.v1') }));
  check(/not a Tally file/.test(te.toast) && (te.v1 == null || !JSON.parse(te.v1).order.length), '…and an empty old build: refused too, nothing loaded, no empty state saved over anything');
  await E.close(); await O.close(); downloads.length = 0;
  // ---- the new build again: unlock, and what the old one saved comes in
  N = await open(APP); check(!(await N.isHidden('#vaultLock')), 'the new build opens on its lock card');
  await unlock(N, PASS); await N.evaluate(() => window.__tally.vault.flush()); await N.waitForTimeout(500);
  const got = await N.evaluate(([sec, n1]) => { const T = window.__tally; return { order: T.state.order.slice(), pairs: JSON.stringify(T.state.exam.pairs), time: window.__all.sitMultOf(sec, n1), toast: document.querySelector('#toast').textContent, p1: !!(T.state.sections['period-1'] && T.state.sections['period-1'].students.length && T.state.sections['period-1'].grades) }; }, [made.sec, made.n1]);
  check(got.order.includes(made.sec) && !got.order.includes('period-1') && !got.p1, 'BREAK-IN 5a (F2): every class of the locked copy is there, and the class the old build saved unlocked is NOT taken in (' + got.order.join(', ') + ')');
  check(got.pairs === made.pairs && got.time === 200, '…the key pairs and the time setting intact');
  check(/Unlocked Tally data was found in this browser \(1 class\)/.test(got.toast) && /It was not added/.test(got.toast) && /kept, locked, as tally-found-/.test(got.toast), 'it says plainly what it found, and that it was not added: "' + got.toast + '"');
  const fd = downloads.find(d => /^tally-found-/.test(d.name)); const fdt = fd ? fs.readFileSync(fd.file, 'utf8') : '';
  check(fd && JSON.parse(fdt).locked && !JSON.parse(fdt).state && !bad(fdt).length && !/period-1"|students/.test(fdt), 'what the old build saved is downloaded, locked (its work is not lost: the file opens as a Full save; nothing readable)');
  st = await ls(N); check(st['tally.v1'] === NOTE && !bad(JSON.stringify(st)).length && !JSON.stringify(st).includes('"period-1"'), 'tally.v1 holds the note again; nothing is left in plain text');
  // the found copy opens (with the passphrase made in this session: no question) and is the old build's Tally
  // an old build that made a Tests key and changed a class the locked copy also has: the key joins, the class says so
  const forged = JSON.parse(JSON.stringify(oldState)); forged.sections[made.sec] = { ...forged.sections['period-1'], key: made.sec, label: 'Changed elsewhere' }; forged.order = [...forged.order, made.sec];
  const kp2 = await N.evaluate(async () => { const kp = await window.ExamSeal.makeTallyKey(); return JSON.stringify({ priv: kp.priv, pub: kp.pub, made: new Date().toISOString() }); });
  forged.exam = { ...(forged.exam || {}), pairs: [kp2] };
  await N.evaluate(t => localStorage.setItem('tally.v1', t), JSON.stringify(forged)); downloads.length = 0;
  await N.reload(); await N.waitForTimeout(500); await unlock(N, PASS); await N.evaluate(() => window.__tally.vault.flush());
  const g2 = await N.evaluate(sec => { const T = window.__tally; return { pairs: T.state.exam.pairs.slice(), label: T.state.sections[sec].label, toast: document.querySelector('#toast').textContent }; }, made.sec);
  check(g2.pairs.length === JSON.parse(made.pairs).length && !g2.pairs.includes(kp2) && JSON.parse(made.pairs).every(x => g2.pairs.includes(x)), 'a Tests key found unlocked is not taken in; the keys here are as they were');
  check(g2.label === made.label && /It was not added/.test(g2.toast), 'a class both have: the locked copy as it was, and the message says what was found was not added: "' + g2.toast.slice(0, 160) + '…"');
  // ---- live: an old build opened in another tab while the new one is open and unlocked
  await N.reload(); await N.waitForTimeout(500); await unlock(N, PASS);   // a new page load: the found copy goes out once a page load
  downloads.length = 0; const O2 = await open(OLD); await O2.waitForTimeout(500);
  await O2.setInputFiles('#file', [path.resolve('fixtures', on)]); await O2.waitForTimeout(1000);
  await newClass(O2, 'focus_gradebook_pool_p2.csv', '2', 'on');
  await N.waitForTimeout(2500); await N.evaluate(() => window.__tally.vault.flush());
  const live = await N.evaluate(() => ({ order: window.__tally.state.order.slice(), toast: document.querySelector('#toast').textContent, v1: localStorage.getItem('tally.v1') }));
  check(!live.order.includes('period-2') && /It was not added/.test(live.toast) && live.v1 === NOTE, 'an old build saving in another tab: its class is not taken in, the note goes back, and it is said: "' + live.toast.slice(0, 120) + '…"');
  await O2.close();
  check(errs.filter(e => !/Tally \(3\)/.test(e)).length === 0, 'no errors in the new build' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); done();
})();
