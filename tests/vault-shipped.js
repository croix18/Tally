// run.js timeout: 420 s
// The passphrase, tried against the file he runs (19 Dec 2026). Croix asked "How secure is the whole setup? And what would need
// to be done to fortify it?", and to "A passphrase that truly encrypts Tally's storage and Full saves" he said "Yes". The other
// vault suites drive the test build; this one drives the SHIPPED Tally.html (no test hooks) the way another file on his disk
// would meet it, and reads the results from outside: a page in another folder that dumps every key of the storage the two
// share, and vault.js under Node opening what is stored with the passphrase. Written by the review of that day, apart from the
// build, so the two do not vouch for each other. What it tries: nothing readable at rest; the lock card shows nothing and a wrong
// passphrase changes nothing; with Tally open, the locked copy removed and a plain state planted (the downgrade), storage
// cleared, a locked copy made with another passphrase planted, a planted class, key pair, site key and record: never a plain
// write, never a reload, nothing planted in the state; a Full save locked; the build from before the passphrase over the locked
// store; the locked save in a fresh browser, and handed to the old build. Made-up data only (the scrubbed fixture class).
// Then the same for "Full saves only", the mode added that evening (its own block, below).
const { chromium, fs, path, exe, check, done, tmp, pick } = require('./lib');
const { pathToFileURL } = require('url'); const { execSync } = require('child_process');
const V = require('../vault.js');
const PASS = 'granite sparrow velvet canyon ember', NEAR = 'granite sparrow velvet canyon embers', PREV = '444fbdf';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const SHIP = pathToFileURL(path.resolve('Tally.html')).href, TEST = pathToFileURL(path.resolve('Tally.test.html')).href;
  const else_ = path.join(tmp, 'elsewhere'), dl = path.join(tmp, 'got'); fs.mkdirSync(else_, { recursive: true }); fs.mkdirSync(dl, { recursive: true });
  // another local file, another folder: everything it can read of the storage files opened from the disk share
  fs.writeFileSync(path.join(else_, 'spy.html'), `<!doctype html><meta charset="utf-8"><title>spy</title><script>(async () => { const out = { ls: {}, ss: {}, idb: {} };
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); out.ls[k] = localStorage.getItem(k); } } catch (e) { out.lsErr = String(e); }
  try { for (let i = 0; i < sessionStorage.length; i++) { const k = sessionStorage.key(i); out.ss[k] = sessionStorage.getItem(k); } } catch (e) {}
  try { const dbs = indexedDB.databases ? await indexedDB.databases() : []; for (const d of dbs) { out.idb[d.name] = {}; await new Promise(res => { const rq = indexedDB.open(d.name); rq.onerror = () => res(); rq.onsuccess = () => { const db = rq.result, names = [...db.objectStoreNames]; if (!names.length) { db.close(); return res(); }
    const tx = db.transaction(names, 'readonly'); let left = names.length; for (const n of names) { const all = tx.objectStore(n).getAll(), keys = tx.objectStore(n).getAllKeys(); all.onsuccess = () => { keys.onsuccess = () => { try { out.idb[d.name][n] = JSON.stringify({ keys: keys.result, values: all.result }); } catch (e) { out.idb[d.name][n] = 'unserializable'; } if (!--left) { db.close(); res(); } }; }; all.onerror = () => { if (!--left) { db.close(); res(); } }; } }; }); } } catch (e) { out.idbErr = String(e); }
  window.__dump = out; })();</script>`);
  const SPY = pathToFileURL(path.join(else_, 'spy.html')).href;
  let oldHtml = ''; try { oldHtml = execSync(`git show ${PREV}:Tally.html`, { maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch (e) {}
  const haveOld = !!oldHtml && !/TallyVault/.test(oldHtml); let OLD = null; if (haveOld) { const d = path.join(tmp, 'Downloads'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'Tally (3).html'), oldHtml); OLD = pathToFileURL(path.join(d, 'Tally (3).html')).href; }
  const b = await chromium.launch({ executablePath: exe });
  // ---- the seed: a plain state made in the test build (the scrubbed class, a time setting, a made-up key pair)
  const ctx0 = await b.newContext(); const p0 = await ctx0.newPage(); p0.on('dialog', d => d.accept());
  await p0.goto(TEST); await p0.waitForFunction(() => window.__tally, null, { timeout: 30000 });
  const ixl = fs.readdirSync('fixtures').find(f => f.startsWith('ixl_7T1A_scrubbed')), GB = path.resolve('fixtures/focus_gradebook_scrubbed.csv');
  await p0.setInputFiles('#file', [path.resolve('fixtures', ixl)]); await p0.waitForTimeout(600);
  await p0.fill('#rpText', fs.readFileSync('fixtures/focus_roster_scrubbed.txt', 'utf8')); await p0.click('#rpSave'); await p0.waitForTimeout(400);
  await p0.setInputFiles('#file', [GB]); await p0.waitForTimeout(600); await pick(p0); await p0.waitForTimeout(700);
  const made = await p0.evaluate(async () => { const T = window.__tally, A = window.__all, S = window.ExamSeal; const sec = T.state.order[0], s = T.state.sections[sec]; const n = s.students[2];
    A.sitSetMult(sec, n, 150); const kp = await S.makeTallyKey(); T.state.exam.pairs.push(JSON.stringify({ priv: kp.priv, pub: kp.pub, made: new Date().toISOString() })); T.save();
    return { names: s.students.slice(0, 8).concat(s.grades.students.slice(0, 4)), d: kp.priv.d, classes: T.state.order.length, label: s.label }; });
  const plainText = await p0.evaluate(() => localStorage.getItem('tally.v1')); await ctx0.close();
  check(plainText && made.names.every(n => plainText.includes(n)) && plainText.includes(made.d), `the seed: a plain state with ${made.names.length} names and a private key readable in it (what the review found)`);
  const leaks = t => [...new Set(made.names.filter(n => t.includes(n)).map(() => 'a name').concat(t.includes(made.d) ? ['the private key'] : [], /"d\\?":/.test(t) ? ['"d":'] : [], /"students"|"assignments"|"sections"/.test(t) ? ['the state'] : []))];
  const toks = [...new Set(made.names.flatMap(n => n.split(/[ ,]+/)).filter(t => t.length >= 4).map(t => t.toLowerCase()))].concat(made.label ? [made.label.toLowerCase()] : []);
  const shows = t => toks.filter(k => t.toLowerCase().includes(k)).length;

  const ctx = await b.newContext({ acceptDownloads: true, viewport: { width: 1366, height: 768 } }); const errs = [], files = [];
  const watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('download', async d => { const f = path.join(dl, Date.now() + '-' + d.suggestedFilename()); try { await d.saveAs(f); files.push(f); } catch (e) {} }); };
  const spy = await ctx.newPage(); await spy.goto(SPY); await spy.evaluate(t => localStorage.setItem('tally.v1', t), plainText);
  const dump = async () => { const s = await ctx.newPage(); await s.goto(SPY + '?' + Date.now()); await s.waitForFunction(() => window.__dump, null, { timeout: 10000 }); const d = await s.evaluate(() => JSON.stringify(window.__dump)); await s.close(); return d; };
  const get = k => spy.evaluate(k => localStorage.getItem(k), k);
  const openVault = async () => { const env = await get('tally.v1.vault'); if (!env) return { err: 'no locked copy' }; try { return JSON.parse((await V.openWith(PASS, env, 'store')).text); } catch (e) { return { err: e.why || String(e) }; } };
  const whole = st => !st.err && st.order.length === made.classes && JSON.stringify(st).includes(made.d) && made.names.every(n => JSON.stringify(st).includes(n));
  const shipped = async () => { const p = await ctx.newPage(); p.on('dialog', d => d.accept()); watch(p); await p.goto(SHIP); await p.waitForTimeout(1500); return p; };
  const unlock = async (p, pass) => { await p.waitForSelector('#vaultPass', { timeout: 15000 }); await p.fill('#vaultPass', pass); await p.click('#vaultGo'); await p.waitForFunction(() => document.querySelector('#vaultLock').classList.contains('hidden') || /not the passphrase|cannot/.test((document.querySelector('#vaultMsg') || {}).textContent || ''), null, { timeout: 30000 }); await p.waitForTimeout(500); };
  const covered = p => p.evaluate(() => !document.querySelector('#vaultLock').classList.contains('hidden'));
  const note = async () => !/^\s*\{/.test(await get('tally.v1') || '{');

  let p = await shipped();
  check(await p.evaluate(() => typeof window.__tally === 'undefined' && typeof window.__all === 'undefined'), 'the shipped build has no test hooks: everything below is done as he would, and read from outside');
  check(shows(await p.evaluate(() => document.body.innerText)) > 0, 'the shipped build opens the plain state');
  await p.click('#btnSettings'); await p.waitForTimeout(500);
  const tab = await p.evaluate(() => { const s = document.querySelector('#vaultBox') && document.querySelector('#vaultBox').closest('section.stab'); return s && s.dataset.stab; });
  await p.click(`#stabs [data-stab="${tab}"]`); await p.waitForTimeout(300);
  await p.click('#vaultNew'); await p.waitForTimeout(200); await p.click('#vpMode [data-mode="all"]'); await p.waitForTimeout(100); await p.fill('#vp1', PASS); await p.fill('#vp2', PASS); await p.click('#vpSave');
  await p.waitForFunction(() => localStorage.getItem('tally.v1.vault') && !/^\s*\{/.test(localStorage.getItem('tally.v1') || ''), null, { timeout: 30000 }); await p.waitForTimeout(1000);
  // ---- at rest
  let d = await dump(); check(leaks(d).length === 0, 'the passphrase set in Settings: a page in another folder reads no name, no key and no state (' + (leaks(d).join(', ') || 'nothing') + '; it sees ' + Object.keys(JSON.parse(d).ls).join(', ') + ')');
  const env1 = JSON.parse(await get('tally.v1.vault'));
  check(env1.kdf.alg === 'PBKDF2-SHA-256' && env1.kdf.iter === 600000 && Buffer.from(env1.kdf.salt, 'base64').length === 16 && env1.enc.alg === 'AES-256-GCM' && Buffer.from(env1.enc.iv, 'base64').length === 12, 'what is stored says how it was locked: PBKDF2-SHA-256, 600,000 rounds, a 16-byte salt, AES-256-GCM, a 12-byte iv');
  let st = await openVault(); check(whole(st), 'Node opens the stored text with the passphrase: the class, every name and the key are inside');
  const bad1 = await V.openWith(NEAR, JSON.stringify(env1), 'store').then(() => 'opened', e => e.why);
  const bad2 = await V.openWith(PASS, JSON.stringify({ ...env1, ct: env1.ct.slice(0, 40) + (env1.ct[40] === 'A' ? 'B' : 'A') + env1.ct.slice(41) }), 'store').then(() => 'opened', e => e.why);
  const bad3 = await V.openWith(PASS, JSON.stringify({ ...env1, ctx: 'full' }), 'full').then(() => 'opened', e => e.why);
  check(bad1 === 'key' && bad2 === 'key' && bad3 === 'key', `a passphrase one letter off, one changed character of the stored text, and the stored text passed off as a file: all refused (${bad1}, ${bad2}, ${bad3})`);
  // ---- the lock card
  await p.reload(); await p.waitForSelector('#vaultPass', { timeout: 15000 }); await p.waitForTimeout(300);
  const cardText = await p.evaluate(() => document.body.innerText + ' ' + document.title + ' ' + [...document.querySelectorAll('body *:not(script)')].map(e => (e.getAttribute && e.getAttribute('title') || '') + (e.value || '')).join(' '));
  check(!made.names.some(n => cardText.includes(n)) && shows(cardText) === 0, 'at the lock card the page shows no student and no class');
  const before = await dump(); await unlock(p, NEAR); const msg = await p.textContent('#vaultMsg'); const after = await dump();
  check(/not the passphrase/.test(msg) && before === after && await covered(p), `a wrong passphrase: "${msg}", still locked, storage byte for byte what it was`);
  await unlock(p, PASS); check(!(await covered(p)) && shows(await p.evaluate(() => document.body.innerText)) > 0, 'the passphrase opens it: the class is back');
  // ---- with Tally open: the locked copy removed and a plain state planted (the downgrade)
  await p.evaluate(() => { window.__mark = 'alive'; });
  const planted = JSON.stringify({ settings: {}, sections: { evil: { label: 'Planted Period', students: ['Mallory, Eve'], skills: [], scores: {} } }, order: ['evil'], active: 'evil', pendingCfg: {}, pools: {}, exam: { v: 2, pairs: ['{"priv":{"kty":"EC","d":"PLANTED"},"pub":"TALLY1.PLANTED"}'], sites: [{ key: 'PLANTEDSITE' }], recs: { ZZZZ99999999: { v: 2, points: 50, of: 50 } } } });
  const none = st => !st.err && !/Planted|PLANTED|ZZZZ99999999|Mallory/.test(JSON.stringify(st));
  await spy.evaluate(t => { localStorage.removeItem('tally.v1.vault'); localStorage.setItem('tally.v1', t); }, planted);
  let worst = []; for (let i = 0; i < 8; i++) { await sleep(300); worst = worst.concat(leaks(await dump())); }
  st = await openVault();
  check(worst.length === 0, 'the locked copy removed and a plain state planted under an open Tally: in 2.4 s no dump holds a name, the key or the state (' + ([...new Set(worst)].join(', ') || 'nothing') + ')');
  check(whole(st) && none(st), 'the tab put its own locked copy back: the class and the key inside, nothing of what was planted');
  check(await p.evaluate(() => window.__mark) === 'alive' && !(await covered(p)) && await note(), 'the tab did not reload and is not covered; tally.v1 holds the note again');
  check(/Something other than Tally changed/.test(await p.evaluate(() => (document.querySelector('#toast') || {}).textContent || '')), 'and it says that something other than Tally changed its locked data');
  await p.setInputFiles('#file', [GB]); await p.waitForTimeout(900); await pick(p); await p.waitForTimeout(1500);
  d = await dump(); check(leaks(d).length === 0 && whole(await openVault()), 'a gradebook imported after that is saved locked as well');
  // ---- storage cleared; a locked copy made with another passphrase; a planted state beside an intact copy
  await spy.evaluate(() => localStorage.clear()); worst = []; for (let i = 0; i < 6; i++) { await sleep(300); worst = worst.concat(leaks(await dump())); }
  st = await openVault(); check(worst.length === 0 && whole(st) && await p.evaluate(() => window.__mark) === 'alive', 'storage cleared under an open Tally: no reload, the locked copy back with the class, nothing readable');
  const k2 = await V.makeKey('somebody elses passphrase'); await spy.evaluate(t => localStorage.setItem('tally.v1.vault', t), JSON.stringify(await V.lock(k2, 'store', planted))); await sleep(2500);
  st = await openVault(); check(whole(st) && none(st) && !(await covered(p)) && await p.evaluate(() => window.__mark) === 'alive', 'a locked copy made with another passphrase planted: the tab is not covered, did not reload, and its own copy is back');
  for (let i = 0; i < 3; i++) { await spy.evaluate(t => localStorage.setItem('tally.v1', t), planted.replace('Planted Period', 'Planted Period ' + i)); await sleep(1800); }
  st = await openVault(); check(whole(st) && none(st) && await note(), 'a class, a key pair, a site key and a record planted three times beside an intact copy: none is in the state, and the note is back');
  await sleep(1500); const found = files.filter(f => /tally-found-/.test(f)); const ft = found.length ? fs.readFileSync(found[found.length - 1], 'utf8') : '';
  check(found.length === 1 && !/Mallory|Planted/.test(ft) && /"locked"/.test(ft), `what was found went into one locked file this page load (${found.length}), with nothing readable in it`);
  // ---- a Full save
  await p.keyboard.press('Control+s'); await sleep(2500);
  const full = files.filter(f => /tally-full-/.test(f)).pop(); const fullT = full ? fs.readFileSync(full, 'utf8') : '';
  check(!!full && leaks(fullT).length === 0 && /"locked"/.test(fullT), 'a Full save made now (Ctrl+S) is locked: no name, no key, no state readable in the file');
  const opened = full ? await V.openWith(PASS, JSON.stringify(JSON.parse(fullT).locked), 'full').then(r => JSON.parse(r.text), e => ({ err: e.why })) : { err: 'no file' };
  check(!opened.err && opened.state && whole(opened.state), 'Node opens the Full save with the passphrase: the class, every name and the key are inside');
  await p.close();
  // ---- the build from before the passphrase, over the locked store
  if (!haveOld) console.log('SKIP the build before the passphrase (' + PREV + ') is not in this clone: the two old-build parts are not run');
  else {
    const vaultBefore = await get('tally.v1.vault');
    const po = await ctx.newPage(); po.on('dialog', d => d.accept()); watch(po); await po.goto(OLD); await po.waitForTimeout(2500);
    check(/couldn.t read/i.test(await po.evaluate(() => document.body.innerText)), 'the older Tally.html, opened over the locked store, says it could not read what was saved');
    await po.setInputFiles('#file', [path.resolve('fixtures', ixl)]); await po.waitForTimeout(1200);
    if (await po.$('#rpText')) { await po.fill('#rpText', 'Oldbuild, Olive\nOldbuild, Oscar'); await po.click('#rpSave'); await po.waitForTimeout(600); }
    await po.waitForTimeout(1200); const left = await get('tally.v1') || '';
    check(await get('tally.v1.vault') === vaultBefore && /^\s*\{/.test(left), 'made to save a class of its own (it wrote ' + left.length + ' characters of plain state): the locked copy is byte for byte what it was');
    await po.close();
    p = await shipped(); await unlock(p, PASS); await sleep(2500);
    st = await openVault(); check(whole(st) && !/Oldbuild/.test(JSON.stringify(st)), 'the new build unlocks afterwards: its class, every name and the key intact, nothing the old build saved taken in');
    check(await note() && leaks(await dump()).length === 0, 'and the plain text the old build left is gone from storage');
    await p.close();
  }
  await ctx.close();
  // ---- the locked Full save in a fresh browser, and handed to the old build
  const ctx2 = await b.newContext({ acceptDownloads: true, viewport: { width: 1366, height: 768 } }); const q = await ctx2.newPage(); q.on('dialog', d => d.accept()); q.on('pageerror', e => errs.push(e.message)); await q.goto(SHIP); await q.waitForTimeout(1200);
  await q.setInputFiles('#file', [full]); await q.waitForSelector('#vaultPass', { timeout: 15000 }); await q.fill('#vaultPass', PASS); await q.click('#vaultGo'); await q.waitForTimeout(4000);
  const ls9 = await q.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) o[localStorage.key(i)] = localStorage.getItem(localStorage.key(i)); return o; });
  const st9 = ls9['tally.v1.vault'] ? await V.openWith(PASS, ls9['tally.v1.vault'], 'store').then(r => JSON.parse(r.text), e => ({ err: e.why })) : { err: 'no locked copy' };
  check(shows(await q.evaluate(() => document.body.innerText)) > 0 && whole(st9) && leaks(JSON.stringify(ls9)).length === 0, 'a fresh browser opens the locked Full save with the passphrase: the class is back, and that browser stores it locked, nothing readable');
  await ctx2.close();
  if (haveOld) { const ctx3 = await b.newContext({ acceptDownloads: true }); const s3 = await ctx3.newPage(); await s3.goto(SPY); await s3.evaluate(t => localStorage.setItem('tally.v1', t), plainText);
    const o3 = await ctx3.newPage(); o3.on('dialog', d => d.accept()); await o3.goto(OLD); await o3.waitForTimeout(1500); await o3.setInputFiles('#file', [full]); await o3.waitForTimeout(2500);
    const after3 = await s3.evaluate(() => localStorage.getItem('tally.v1')) || '';
    check(made.names.every(n => after3.includes(n)) && JSON.parse(after3).order.length === made.classes && /not a Tally file/.test(await o3.evaluate(() => (document.querySelector('#toast') || {}).textContent || '')), 'the older Tally.html, handed the locked Full save, says it is not a Tally file and keeps its own data');
    await ctx3.close(); }
  // ---- Full saves only (Croix, 19 Dec 2026, of typing it at each open: "Remembering passwords is not one of my strong suits";
  // offered the mode that locks the saves and not the browser, with a sheet to print: "Yes please do so."). The shipped build again,
  // read from outside. What this mode promises: no lock card, every Full save locked, the key kept here and not copyable, the
  // passphrase never kept, never a plain save by accident. What it does not: the browser's storage stays readable (said below).
  { const PASS2 = 'cedar lantern orbit thimble walnut quarry';
    const cS = await b.newContext({ acceptDownloads: true, viewport: { width: 1366, height: 768 } }); const got = [];
    const watchS = p => { p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); p.on('download', async d => { const f = path.join(dl, 's-' + Date.now() + '-' + d.suggestedFilename()); try { await d.saveAs(f); got.push(f); } catch (e) {} }); };
    const spyS = await cS.newPage(); await spyS.goto(SPY); await spyS.evaluate(t => localStorage.setItem('tally.v1', t), plainText);
    const dumpS = async () => { const s = await cS.newPage(); await s.goto(SPY + '?' + Date.now()); await s.waitForFunction(() => window.__dump, null, { timeout: 10000 }); const d = await s.evaluate(() => JSON.stringify(window.__dump)); await s.close(); return d; };
    const openS = async c => { const p = await (c || cS).newPage(); watchS(p); await p.goto(SHIP); await p.waitForTimeout(1500); return p; };
    const toBox = async p => { await p.click('#btnSettings'); await p.waitForTimeout(500); const tab = await p.evaluate(() => document.querySelector('#vaultBox').closest('section.stab').dataset.stab); await p.click(`#stabs [data-stab="${tab}"]`); await p.waitForTimeout(300); };
    const fullOf = () => got.filter(f => /tally-full-/.test(f));
    const save = async p => { const n = fullOf().length; await p.keyboard.press('Control+s'); await sleep(2500); return fullOf().length > n ? fullOf().pop() : null; };
    const opens = async (f, pass) => V.openWith(pass, JSON.stringify(JSON.parse(fs.readFileSync(f, 'utf8')).locked), 'full').then(r => JSON.parse(r.text), e => ({ err: e.why || String(e) }));
    let p = await openS(); await toBox(p); await p.click('#vaultNew'); await p.waitForTimeout(200);
    check(await p.evaluate(() => document.querySelector('#vpMode [data-mode="saves"]').classList.contains('on')), 'Set a passphrase offers the two, and "Full saves only" is the one chosen');
    await p.click('#vpSuggest'); await p.waitForTimeout(200); const sug = await p.evaluate(() => ({ v: document.querySelector('#vp1').value, m: document.querySelector('#vpMsg').textContent }));
    check(sug.v.split(' ').length === 6 && sug.m.includes(sug.v), 'Suggest draws six words and shows all six under the fields, where a field alone would hide the last: "' + sug.m.slice(0, 60) + '…"');
    await p.fill('#vp1', PASS); await p.fill('#vp2', PASS); await p.click('#vpSave'); await p.waitForSelector('#vpSheet', { timeout: 30000 }); await p.waitForTimeout(300);
    // the sheet
    await p.click('#vpSheet'); await p.waitForSelector('#passSheet', { state: 'attached', timeout: 5000 }); await p.waitForTimeout(400);
    const sheetText = await p.evaluate(() => { const f = document.querySelector('#passSheet'); return f && f.contentDocument ? f.contentDocument.body.innerText : ''; });
    check(sheetText.includes(PASS) && /Nobody can recover it/.test(sheetText) && shows(sheetText) === 0 && !made.names.some(n => sheetText.includes(n)) && !sheetText.includes(made.d), 'Print the sheet: one page holding the passphrase and that nobody can recover it; no student, no class, no key on it');
    await p.click('#vpDone'); await p.waitForTimeout(400);
    const pageAll = await p.evaluate(() => document.documentElement.innerText + ' ' + [...document.querySelectorAll('input,textarea')].map(e => e.value).join(' ') + ' ' + [...document.querySelectorAll('iframe')].map(f => { try { return f.contentDocument.body.innerText; } catch (e) { return ''; } }).join(' '));
    let d = await dumpS();
    check(!pageAll.includes(PASS) && !d.includes(PASS) && !(await p.$('#passSheet')), 'after Done the passphrase is nowhere in the page and nowhere in storage, and the sheet is gone');
    // what another file sees of this mode
    const lsS = JSON.parse(d).ls;
    check(/^\s*\{/.test(lsS['tally.v1'] || '') && !lsS['tally.v1.vault'] && made.names.every(n => (lsS['tally.v1'] || '').includes(n)), 'the stated limit of this mode: the browser\'s storage is plain, so another file still reads the names there');
    const key = await spyS.evaluate(async () => { const db = await new Promise(r => { const q = indexedDB.open('tally-keys'); q.onsuccess = () => r(q.result); q.onerror = () => r(null); }); if (!db || !db.objectStoreNames.contains('k')) return { none: true };
      const rec = await new Promise(r => { const g = db.transaction('k').objectStore('k').get('ring'); g.onsuccess = () => r(g.result); g.onerror = () => r(null); }); db.close(); const k = rec && rec.keys && rec.keys[0] && rec.keys[0].key; if (!k) return { none: true };
      const out = { type: Object.prototype.toString.call(k), extractable: k.extractable, alg: k.algorithm && k.algorithm.name, usages: (k.usages || []).join(','), fields: Object.keys(rec).join(','), n: rec.keys.length };
      for (const f of ['raw', 'jwk']) { try { await crypto.subtle.exportKey(f, k); out[f] = 'EXPORTED'; } catch (e) { out[f] = e.name; } } try { await crypto.subtle.wrapKey('raw', k, k, { name: 'AES-GCM', iv: new Uint8Array(12) }); out.wrap = 'WRAPPED'; } catch (e) { out.wrap = e.name; } return out; });
    check(!key.none && key.type === '[object CryptoKey]' && key.extractable === false && key.alg === 'AES-GCM' && key.raw !== 'EXPORTED' && key.jwk !== 'EXPORTED' && key.wrap !== 'WRAPPED', 'the key kept on the browser, taken out of its database by another file: a CryptoKey that refuses to be copied out (raw: ' + key.raw + ', jwk: ' + key.jwk + ', wrap: ' + key.wrap + '); the record holds ' + key.fields);
    await p.reload(); await p.waitForTimeout(1800);
    check(!(await covered(p)) && shows(await p.evaluate(() => document.body.innerText)) > 0, 'Tally opens again with no lock card and nothing to type');
    const f1 = await save(p); const t1 = f1 ? fs.readFileSync(f1, 'utf8') : '';
    check(!!f1 && leaks(t1).length === 0 && JSON.parse(t1).full.locked === true && JSON.parse(t1).full.mode === 'saves', 'a Full save (Ctrl+S) is locked: no name, no key, no state readable in the file');
    let st = f1 ? await opens(f1, PASS) : { err: 'no file' }; check(!st.err && st.state && whole(st.state) && (await opens(f1, NEAR)).err === 'key', 'Node opens that file with the passphrase, and not with one a letter off');
    check(/locked/.test(await p.evaluate(() => (document.querySelector('#toast') || {}).textContent || '')), 'and Tally says the save is locked');
    // the key database deleted by another file: never a plain save by accident
    await p.close(); await spyS.evaluate(() => new Promise(r => { const q = indexedDB.deleteDatabase('tally-keys'); q.onsuccess = q.onerror = q.onblocked = () => r(); })); await sleep(300);
    p = await openS(); const n0 = got.length; await p.keyboard.press('Control+s'); await sleep(2500);
    const asked = await p.evaluate(() => { const v = document.querySelector('#vaultLock'); return !!v && !v.classList.contains('hidden') && !!document.querySelector('#vaultPass'); });
    check(asked && got.length === n0, 'the key database deleted from outside: Ctrl+S writes no file, plain or otherwise, and asks for the passphrase');
    await p.fill('#vaultPass', NEAR); await p.click('#vaultGo'); await p.waitForFunction(() => /not the passphrase/.test((document.querySelector('#vaultMsg') || {}).textContent || ''), null, { timeout: 30000 });
    check(got.length === n0, 'a wrong passphrase there: refused, still no file');
    await p.fill('#vaultPass', PASS); await p.click('#vaultGo'); await sleep(4000);
    const f2 = fullOf().length && fullOf()[fullOf().length - 1] !== f1 ? fullOf().pop() : null; const t2 = f2 ? fs.readFileSync(f2, 'utf8') : '';
    check(!!f2 && leaks(t2).length === 0 && !(await opens(f2, PASS)).err, 'the passphrase typed: the save goes out, locked, and the key is kept again');
    check(got.every(f => leaks(fs.readFileSync(f, 'utf8')).length === 0), 'no file this browser wrote in this mode holds anything readable (' + got.length + ' files)');
    // a new passphrase without the old one
    await toBox(p); await p.click('#vaultNewPass'); await p.waitForTimeout(200); await p.fill('#vp1', PASS2); await p.fill('#vp2', PASS2); await p.click('#vpSave'); await p.waitForSelector('#vpDone', { timeout: 30000 }); await p.click('#vpDone'); await p.waitForTimeout(400);
    const f3 = await save(p);
    check(!!f3 && !(await opens(f3, PASS2)).err && (await opens(f3, PASS)).err === 'key' && !(await opens(f2, PASS)).err, 'a new passphrase set without the old one: the next save opens with the new one only, and the save made before still opens with the old one');
    // Check the sheet: what he types against the key this browser really locks with
    const checkSheet = async (pg, pass) => { await pg.click('#vaultSheetChk'); await pg.waitForTimeout(200); await pg.fill('#vpCur', pass); await pg.click('#vpSave');
      await pg.waitForFunction(() => /not the passphrase in use/.test((document.querySelector('#vpMsg') || {}).textContent || '') || /That is the passphrase in use/.test((document.querySelector('#toast') || {}).textContent || ''), null, { timeout: 30000 });
      const r = await pg.evaluate(() => ({ msg: (document.querySelector('#vpMsg') || {}).textContent || '', toast: (document.querySelector('#toast') || {}).textContent || '' })); const c = await pg.$('#vpCancel'); if (c) await c.click(); await pg.waitForTimeout(200); return r; };
    const old = await checkSheet(p, PASS), cur = await checkSheet(p, PASS2);
    check(/not the passphrase in use/.test(old.msg) && /That is the passphrase in use/.test(cur.toast), 'Check the sheet: the passphrase from before the new one is told apart ("' + old.msg + '"), the one in use is confirmed');
    // the limit of this mode, on record: a file on the disk can put a key of its own in the ring; the saves then say locked and open
    // with nobody's sheet. Nothing here is a secret from that file, so only what he types can tell: Check the sheet does.
    await spyS.addScriptTag({ path: path.resolve('vault.js') });
    await spyS.evaluate(async () => { const k = await TallyVault.makeKey('a passphrase that is not his'), check = await TallyVault.lock(k, 'check', 'tally');
      const db = await new Promise(r => { const q = indexedDB.open('tally-keys'); q.onsuccess = () => r(q.result); }); await new Promise(r => { const tx = db.transaction('k', 'readwrite'); tx.objectStore('k').put({ on: true, cur: k.salt, iter: k.iter, check, keys: [{ key: k.key, salt: k.salt, iter: k.iter, at: Date.now() }] }, 'ring'); tx.oncomplete = () => { db.close(); r(); }; });
      const st = JSON.parse(localStorage.getItem('tally.v1')); st.settings.saveLock = { salt: k.salt, iter: k.iter, check }; localStorage.setItem('tally.v1', JSON.stringify(st)); });
    await p.reload(); await p.waitForTimeout(1800); await toBox(p);
    const boxNow = (await p.textContent('#vaultBox')).replace(/\s+/g, ' '); const f5 = await save(p); await toBox(p); const swapped = await checkSheet(p, PASS2);
    check(/Full saves are locked/.test(boxNow) && !!f5 && (await opens(f5, PASS2)).err === 'key' && /not the passphrase in use/.test(swapped.msg), 'the limit on record: a key planted in the ring from outside goes unseen by Tally (the box still reads locked, the next save opens with no sheet of his), and Check the sheet is what tells him');
    await p.close(); await cS.close();
    // a fresh browser, the saves-only file
    const cF = await b.newContext({ acceptDownloads: true, viewport: { width: 1366, height: 768 } }); const q = await openS(cF);
    await q.setInputFiles('#file', [f1]); await q.waitForSelector('#vaultPass', { timeout: 15000 }); await q.fill('#vaultPass', PASS); await q.click('#vaultGo'); await q.waitForTimeout(4000);
    const lsF = await q.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) o[localStorage.key(i)] = localStorage.getItem(localStorage.key(i)); return o; });
    const dbs = await q.evaluate(async () => (indexedDB.databases ? (await indexedDB.databases()).map(x => x.name) : []));
    check(shows(await q.evaluate(() => document.body.innerText)) > 0 && !lsF['tally.v1.vault'] && /^\s*\{/.test(lsF['tally.v1'] || '') && dbs.includes('tally-keys'), 'a fresh browser opens that save with the passphrase and is in the same mode: its data back, no locked copy, the key kept');
    await q.reload(); await q.waitForTimeout(1800); const g0 = got.length; await q.keyboard.press('Control+s'); await sleep(2500); const f4 = got.length > g0 ? got[got.length - 1] : null;
    check(!(await covered(q)) && !!f4 && leaks(fs.readFileSync(f4, 'utf8')).length === 0 && !(await opens(f4, PASS)).err, 'and there too Tally opens with no lock card and its own Full save is locked with that passphrase');
    await cF.close(); }
  check(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); done();
})().catch(e => { console.log('FAIL the suite threw: ' + (e && e.stack || e).toString().slice(0, 500)); process.exit(1); });
