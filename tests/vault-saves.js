// run.js timeout: 420 s
// Full saves only (19 Dec 2026, afternoon). Croix, shown the passphrase: "do I have to remember and type that code every time I
// use tally? Or can I print it out, store it somewhere safe if I need to use it. Or can I auth with my phone ? Remembering
// passwords is not one of my strong suits". To the offer of a mode where Tally opens with no typing and every Full save is
// locked, with a printed sheet, he said "Yes please do so." This suite: the default mode (plain storage, no lock card); its
// saves locked and opening here with no question and elsewhere with the passphrase; what another file sees of the kept key
// (and, on record, that it sees the names: the limit of this mode); the key deleted (never a plain save); a lost passphrase;
// the two modes switched both ways (with a second tab); the mode a save carries; the sheet; an older build over this mode.
// Made-up data: the scrubbed fixture class, a time setting, a key pair and a sealed record of a made-up student.
const { chromium, fs, path, exe, check, done, tmp, APP, pick, more } = require('./lib');
const { pathToFileURL } = require('url'); const { execSync } = require('child_process');
const PASS = 'heron maple tundra puffin cobalt ember', PASS2 = 'lagoon walrus ember finch delta marsh', PREV = '444fbdf';
(async () => {
  const b = await chromium.launch({ executablePath: exe }); const errs = [];
  const newCtx = () => b.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true });
  const got = [];
  const open = async (ctx, url) => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push((url ? 'old: ' : '') + e.message)); p.on('dialog', d => d.accept());
    p.on('download', async d => { const f = path.join(tmp, 'dl-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6) + '-' + d.suggestedFilename()); await d.saveAs(f); got.push({ name: d.suggestedFilename(), file: f, text: fs.readFileSync(f, 'utf8') }); });
    await p.goto(url || 'file://' + path.resolve(APP)); await p.waitForTimeout(700); return p; };
  const nextDl = async (fn, ms = 4000) => { const n = got.length; await fn(); const t0 = Date.now(); while (got.length === n && Date.now() - t0 < ms) await new Promise(r => setTimeout(r, 100)); return got.length > n ? got[got.length - 1] : null; };
  const covered = p => p.evaluate(() => !document.querySelector('#vaultLock').classList.contains('hidden'));
  const unlock = async (p, pass) => { await p.fill('#vaultPass', pass); await p.click('#vaultGo'); await p.waitForFunction(() => document.querySelector('#vaultLock').classList.contains('hidden') || /not the passphrase/.test(document.querySelector('#vaultMsg').textContent), null, { timeout: 20000 }); await p.waitForTimeout(700); };
  const settings = async p => { if (!(await p.$('#vaultBox'))) { await more(p, '#btnSettings'); await p.waitForTimeout(300); } await seeTab(p, '#vaultBox'); await p.waitForTimeout(150); };
  // another file in another folder: every localStorage key and every IndexedDB database it can open, a CryptoKey described as what it is
  const dir = path.join(tmp, 'elsewhere', 'deeper'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'spy.html'), `<!doctype html><meta charset="utf-8"><title>spy</title><script>
const desc = v => (typeof CryptoKey !== 'undefined' && v instanceof CryptoKey) ? { CryptoKey: { type: v.type, extractable: v.extractable, algorithm: v.algorithm && v.algorithm.name, usages: v.usages } } : Array.isArray(v) ? v.map(desc) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, desc(x)])) : v;
window.dump = async () => { const out = { ls: {}, idb: {} }; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); out.ls[k] = localStorage.getItem(k); }
  for (const d of (indexedDB.databases ? await indexedDB.databases() : [])) await new Promise(res => { const q = indexedDB.open(d.name); q.onerror = () => res(); q.onsuccess = () => { const db = q.result, names = [...db.objectStoreNames], o = {}; out.idb[d.name] = o; if (!names.length) { db.close(); return res(); }
    const tx = db.transaction(names, 'readonly'); names.forEach(n => { const a = tx.objectStore(n).getAll(); a.onsuccess = () => { o[n] = desc(a.result); }; }); tx.oncomplete = () => { db.close(); res(); }; }; });
  return JSON.stringify(out); };
window.dropKeys = () => new Promise(r => { const q = indexedDB.deleteDatabase('tally-keys'); q.onsuccess = q.onerror = q.onblocked = () => r(); });
</script>`);
  const SPY = pathToFileURL(path.join(dir, 'spy.html')).href;
  const spyIn = async ctx => { const q = await ctx.newPage(); await q.goto(SPY); return q; };
  // ---- the class, a time setting, a key pair, a sealed record
  const ctx = await newCtx(); let p = await open(ctx);
  const ixl = fs.readdirSync('fixtures').find(f => f.startsWith('ixl_7T1A_scrubbed'));
  await p.setInputFiles('#file', [path.resolve('fixtures', ixl)]); await p.waitForTimeout(500);
  await p.fill('#rpText', fs.readFileSync('fixtures/focus_roster_scrubbed.txt', 'utf8')); await p.click('#rpSave'); await p.waitForTimeout(300);
  await p.setInputFiles('#file', [path.resolve('fixtures/focus_gradebook_scrubbed.csv')]); await p.waitForTimeout(500); await pick(p); await p.waitForTimeout(600);
  const made = await p.evaluate(async () => { const T = window.__tally, A = window.__all, S = window.ExamSeal; const sec = T.state.order[0], s = T.state.sections[sec];
    A.sitSetMult(sec, s.students[2], 150); const kp = await S.makeTallyKey(); T.state.exam.pairs.push(JSON.stringify({ priv: kp.priv, pub: kp.pub, made: new Date().toISOString() }));
    const site = await S.makeSiteKey(); const code = S.newCode(); const locked = await S.seal({ v: 1, code, student: 'Quillfeather, Avery', course: 'a7', unit: 3, points: 41, of: 50 }, site.priv, kp.pub); T.save();
    return { sec, label: s.label, names: s.students.slice(0, 6), d: kp.priv.d, t: s.students[2], pairs: JSON.stringify(T.state.exam.pairs), sitePub: site.pub, code, locked, n: T.state.order.length }; });
  const bad = t => made.names.filter(n => t.includes(n)).concat(/"d\\?":/.test(t) ? ['"d":'] : [], t.includes(made.d) ? ['d'] : [], t.includes(made.t) ? ['time setting'] : []);
  // ---- 1 and 8: set with the default; the sheet
  await settings(p); await p.click('#vaultNew'); await p.waitForTimeout(150);
  const form = await p.evaluate(() => ({ modes: [...document.querySelectorAll('#vpMode [data-mode]')].map(b => b.textContent + (b.classList.contains('on') ? ' (on)' : '')), line: document.querySelector('#vpModeLine').textContent }));
  check(form.modes[0] === 'Full saves only (on)' && form.modes[1] === 'Full saves and this browser' && /opens without it/.test(form.line), 'the form offers the two modes, Full saves only first and chosen: ' + form.modes.join(' · '));
  await p.click('#vpSuggest'); const sug = await p.evaluate(() => document.querySelector('#vp1').value); check(sug.split(' ').length === 6, 'Suggest gives six words (about 48 bits): ' + sug);
  await p.fill('#vp1', PASS); await p.fill('#vp2', PASS); await p.click('#vpSave'); await p.waitForFunction(() => /Print the passphrase sheet/.test(document.querySelector('#vaultBox').textContent), null, { timeout: 15000 });
  const offer = await p.textContent('#vaultBox'); check(/don't save it as a PDF or a file/.test(offer) && /only time it can print it/.test(offer), 'set: the sheet is offered at once, with the one line about paper: "' + offer.replace(/\s+/g, ' ').slice(0, 160) + '"');
  await p.evaluate(() => { window.__sheet = null; new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.id === 'passSheet') { try { window.__sheet = n.contentDocument.documentElement.outerHTML; } catch (e) { window.__sheet = 'unreadable'; } } }))).observe(document.body, { childList: true }); });
  await p.click('#vpSheet'); await p.waitForTimeout(500);
  const sheet = await p.evaluate(() => window.__sheet || ''); const today = await p.evaluate(() => new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }));
  check(sheet.includes('>' + PASS + '<') && sheet.includes('Set on ' + today) && /Courier/.test(sheet) && /away from the laptop, and not in Drive/.test(sheet) && /every Tally Full save made from that day/.test(sheet), 'the sheet: the passphrase large in a typeface that keeps l, I, 1, O, 0 apart, the date it was set, what it opens, where to keep it');
  check(!bad(sheet).length && !sheet.includes(made.label) && !/salt|check|"ct"/.test(sheet), 'the sheet holds no student, no class and no key');
  check(!(await p.evaluate(() => [...document.querySelectorAll('iframe')].some(f => f.src && !/^about:/.test(f.src)))), 'it prints from a frame of the page: no pop-up, no file');
  await p.click('#vpDone'); await p.waitForTimeout(300);
  const after = await p.evaluate(pass => { const h = document.documentElement.outerHTML.replace(/<script[\s\S]*?<\/script>/g, ''); return { inDom: h.includes(pass) || [...document.querySelectorAll('input')].some(i => i.value.includes(pass)), frame: !!document.querySelector('#passSheet'), box: document.querySelector('#vaultBox').textContent, ls: Object.values(localStorage).some(v => v.includes(pass)) }; }, PASS);
  const q = await spyIn(ctx); let d = await q.evaluate(() => window.dump());
  check(!after.inDom && !after.frame && !after.ls && !d.includes(PASS) && !d.includes(PASS.split(' ').slice(0, 3).join(' ')) && /Full saves are locked\./.test(after.box) && !(await p.$('#vpSheet')), 'Done: nothing of the passphrase is left in the page or in any storage, and the sheet is not offered again: "' + after.box.replace(/\s+/g, ' ') + '"');
  await p.reload(); await p.waitForTimeout(800);
  const st1 = await p.evaluate(() => ({ covered: !document.querySelector('#vaultLock').classList.contains('hidden'), plain: !!JSON.parse(localStorage.getItem('tally.v1')).sections, vault: localStorage.getItem('tally.v1.vault'), mode: window.__tally.vault.mode, key: window.__tally.vault.savesKey }));
  check(!st1.covered && st1.plain && st1.vault == null && st1.mode === 'saves' && st1.key, '1: a reload opens Tally with no question; tally.v1 is the plain state; no locked copy in localStorage; the mode is Full saves only, its key at hand');
  await settings(p); check(/Full saves are locked\. Tally opens without it here\./.test(await p.textContent('#vaultBox')) && !(await p.$('#vpSheet')), '8: Settings later: no sheet to print (the passphrase is not kept)');
  // ---- 3: the kept key, seen from another file
  d = await q.evaluate(() => window.dump()); const dj = JSON.parse(d); const ring = dj.idb['tally-keys'] && dj.idb['tally-keys'].k && dj.idb['tally-keys'].k[0];
  const ck = ring && ring.keys && ring.keys[0] && ring.keys[0].key && ring.keys[0].key.CryptoKey;
  check(ck && ck.extractable === false && ck.algorithm === 'AES-GCM' && ck.type === 'secret' && !d.includes(PASS) && !d.includes(PASS.split(' ')[0] + ' ' + PASS.split(' ')[1]), '3: another file finds the key database: one CryptoKey, not extractable (no bytes of it to read), its salt, count and check; no passphrase: ' + JSON.stringify(ck));
  const raw = await q.evaluate(() => new Promise(res => { const r = indexedDB.open('tally-keys'); r.onsuccess = () => { const tx = r.result.transaction('k'); const g = tx.objectStore('k').get('ring'); g.onsuccess = async () => { const k = g.result.keys[0].key; let out = 'none'; try { out = 'exported: ' + JSON.stringify(await crypto.subtle.exportKey('jwk', k)); } catch (e) { out = 'export refused: ' + e.name; } r.result.close(); res(out); }; }; }));
  check(/export refused/.test(raw), '3: …and it cannot export it either: ' + raw);
  check(made.names.every(n => dj.ls['tally.v1'].includes(n)), '3: the limit, on record: in this mode another file DOES read the names in tally.v1 (only Full saves are locked)');
  // ---- 2: Full saves locked; here with no question; in a fresh browser with the passphrase
  await settings(p); const f1 = await nextDl(() => p.click('#exportFull')); const j1 = JSON.parse(f1.text);
  check(j1.locked && j1.full.locked && j1.full.mode === 'saves' && !j1.state && !bad(f1.text).length && /locked/.test(await p.textContent('#toast')), '2: a Full save is locked (mode saves, nothing readable), and the message says locked: "' + (await p.textContent('#toast')) + '"');
  const fa = await nextDl(() => p.evaluate(() => window.__tally.saveFull('auto'))); const ja = JSON.parse(fa.text);
  check(ja.locked && ja.full.how === 'auto' && !bad(fa.text).length, '2: an automatic Full save is locked too');
  await p.evaluate(() => { window.__tally.state.settings.teacherName = 'Changed after'; window.__tally.save(); });
  await p.click('#btnHome'); await p.waitForTimeout(200); await p.setInputFiles('#file', [f1.file]); await p.waitForTimeout(1500);
  check(!(await covered(p)) && (await p.evaluate(() => window.__tally.state.settings.teacherName)) !== 'Changed after' && (await p.evaluate(() => window.__tally.vault.mode)) === 'saves', '2: opened here: no question (the kept key), and still Full saves only');
  const c2 = await newCtx(); const r = await open(c2); await r.setInputFiles('#file', [f1.file]); await r.waitForTimeout(600);
  check(await covered(r), '2: in a fresh browser the passphrase is asked'); await unlock(r, PASS); await r.waitForTimeout(800);
  const rs = await r.evaluate(sec => { const T = window.__tally; return { n: T.state.order.length, pairs: JSON.stringify(T.state.exam.pairs), time: window.__all.sitMultOf(sec, T.state.sections[sec].students[2]), mode: T.vault.mode, toast: document.querySelector('#toast').textContent }; }, made.sec);
  const rec = await r.evaluate(async ([locked, sitePub, code]) => { const ps = window.__tally.state.exam.pairs; const pr = JSON.parse(ps[ps.length - 1]).priv; try { const x = await window.ExamSeal.open(locked, pr, sitePub, { code }); return x.student + ' ' + x.points; } catch (e) { return 'refused ' + e.why; } }, [made.locked, made.sitePub, made.code]);
  check(rs.n === made.n && rs.pairs === made.pairs && rs.time === 150 && rec === 'Quillfeather, Avery 41', '2: everything is back, and a sealed record opens: ' + rec);
  check(rs.mode === 'saves' && /Full saves from this browser are locked with the same passphrase/.test(rs.toast), '2: that browser is in Full saves only too, said in one line');
  await r.reload(); await r.waitForTimeout(800); check(!(await covered(r)) && (await r.evaluate(() => window.__tally.state.order.length)) === made.n, '2: …no lock card after a reload there');
  const f2 = await nextDl(() => r.evaluate(() => window.__tally.saveFull())); check(JSON.parse(f2.text).locked && !bad(f2.text).length, '2: …and its own Full saves are locked');
  await c2.close();
  // ---- 4: the key database deleted by another file
  await q.evaluate(() => window.dropKeys()); await p.waitForTimeout(200);
  let dl = await nextDl(async () => { await p.click('#btnHome'); await p.keyboard.press('Control+s'); await p.waitForTimeout(800); }, 1200);
  check(!dl && await covered(p) && /Full saves are locked/.test(await p.textContent('#vaultLock')), '4: the key deleted: Ctrl+S makes no plain file; it asks for the passphrase: "' + (await p.textContent('#vaultLock')).replace(/\s+/g, ' ').slice(0, 90) + '"');
  await p.click('#vaultCancel'); await p.waitForTimeout(300); check(/Nothing was saved/.test(await p.textContent('#toast')) && !(await covered(p)), '4: Cancel: nothing saved, and said');
  dl = await nextDl(async () => { await p.keyboard.press('Control+s'); await p.waitForTimeout(500); await unlock(p, PASS2); }, 1500);
  check(!dl && await covered(p), '4: a wrong passphrase: refused, no file');
  dl = await nextDl(async () => { await unlock(p, PASS); }, 5000);
  check(dl && JSON.parse(dl.text).locked && !bad(dl.text).length && (await p.evaluate(() => window.__tally.vault.savesKey)), '4: with the passphrase the save is locked again, and the key is kept again');
  await q.evaluate(() => window.dropKeys()); await p.waitForTimeout(200);
  dl = await nextDl(() => p.evaluate(() => window.__tally.saveFull('auto')), 2000);
  check(!dl && /Autosave is waiting/.test(await p.textContent('#toast')), '4: the automatic save with the key gone writes nothing: "' + (await p.textContent('#toast')).slice(0, 80) + '"');
  await settings(p); check(/lost the key/.test(await p.textContent('#vaultBox')), '4: Settings says the key is lost');
  await p.click('#vaultKey'); await p.fill('#vpCur', PASS); await p.click('#vpSave'); await p.waitForFunction(() => window.__tally.vault.savesKey, null, { timeout: 15000 });
  check(/Full saves are locked\./.test(await p.textContent('#vaultBox')), '4: Type the passphrase: the key is kept again');
  // ---- 5: a lost passphrase: a new one without the old
  await p.click('#vaultNewPass'); await p.fill('#vp1', PASS2); await p.fill('#vp2', PASS2); await p.click('#vpSave'); await p.waitForFunction(() => /Print the passphrase sheet/.test(document.querySelector('#vaultBox').textContent), null, { timeout: 15000 });
  check(/elsewhere they need the passphrase they were made with/.test(await p.textContent('#toast')) && (await p.evaluate(() => window.__tally.vault.ring)) === 2, '5: a new passphrase without the old one, said in one line; the old key stays in the ring (2 kept)');
  check(await p.$('#vpSheet') !== null, '8: the sheet is offered at a change too'); await p.click('#vpDone');
  await p.click('#btnHome'); await p.waitForTimeout(200); await p.setInputFiles('#file', [f1.file]); await p.waitForTimeout(1500);
  check(!(await covered(p)) && (await p.evaluate(() => window.__tally.state.order.length)) === made.n, '5: a save made before still opens here with no question');
  const f3 = await nextDl(() => p.evaluate(() => window.__tally.saveFull()));
  const c3 = await newCtx(); const r3 = await open(c3); await r3.setInputFiles('#file', [f1.file]); await r3.waitForTimeout(600); await unlock(r3, PASS2);
  check(await covered(r3), '5: elsewhere, the old save does not open with the new passphrase…'); await unlock(r3, PASS); check(!(await covered(r3)), '…only with the old one');
  await r3.setInputFiles('#file', [f3.file]); await r3.waitForTimeout(600); await unlock(r3, PASS2); check(!(await covered(r3)) && (await r3.evaluate(() => window.__tally.state.order.length)) === made.n, '5: a save made after opens elsewhere with the new one');
  await c3.close();
  // ---- 6: Full saves only → both (proven first)
  await settings(p); await p.click('#vaultToAll'); await p.fill('#vpCur', PASS); await p.click('#vpSave'); await p.waitForTimeout(1500);
  check(/not the passphrase/.test(await p.textContent('#vpMsg')) && (await p.evaluate(() => window.__tally.vault.mode)) === 'saves' && !(await p.evaluate(() => localStorage.getItem('tally.v1.vault'))), '6: to the strict mode needs the passphrase in use: a wrong one (the old) is refused, nothing changed');
  await p.fill('#vpCur', PASS2); await p.click('#vpSave'); await p.waitForFunction(() => window.__tally.vault.mode === 'all', null, { timeout: 15000 }); await p.evaluate(() => window.__tally.vault.flush()); await p.waitForTimeout(300);
  d = await q.evaluate(() => window.dump());
  check(!JSON.parse(d).idb['tally-keys'] && !bad(d).length, '6: Full saves and this browser: the key database is gone and another file reads nothing (' + Object.keys(JSON.parse(d).idb).join(', ') + ')');
  await p.reload(); await p.waitForTimeout(600); check(await covered(p), '6: the lock card at the next start'); await unlock(p, PASS2);
  const fs7 = await nextDl(() => p.evaluate(() => window.__tally.saveFull()));
  check(JSON.parse(fs7.text).full.mode === 'all', '7: a save made in the strict mode carries its mode');
  // both → Full saves only, with a second tab unlocked
  const p2 = await open(ctx); await unlock(p2, PASS2); check(!(await covered(p2)) && (await p2.evaluate(() => window.__tally.vault.key)), '6: a second tab, unlocked');
  const plantedState = JSON.stringify({ settings: {}, sections: { 'period-9': { key: 'period-9', label: 'Planted', prep: 'on', students: ['Mallorie Evesdropper'], skills: [], scores: [] } }, order: ['period-9'] });
  await q.evaluate(t => { localStorage.removeItem('tally.v1.vault'); localStorage.setItem('tally.v1', t); }, plantedState); await p2.waitForTimeout(2000);
  check(await p2.evaluate(() => window.__tally.vault.on && !window.__tally.state.sections['period-9']) && (await p.evaluate(() => window.__tally.vault.on)), '6: a planted plain state with no note turns neither tab plain');
  await settings(p); await p.click('#vaultToSaves'); await p.fill('#vpCur', PASS); await p.click('#vpSave'); await p.waitForTimeout(1500);
  check(/not the current passphrase/.test(await p.textContent('#vpMsg')) && (await p.evaluate(() => window.__tally.vault.mode)) === 'all', '6: leaving the strict mode needs the current passphrase: a wrong one changes nothing');
  await p.fill('#vpCur', PASS2); await p.click('#vpSave'); await p.waitForFunction(() => window.__tally.vault.mode === 'saves', null, { timeout: 15000 }); await p2.waitForTimeout(2500);
  const s2 = await p2.evaluate(() => ({ on: window.__tally.vault.on, mode: window.__tally.vault.mode, key: window.__tally.vault.savesKey, n: window.__tally.state.order.length, toast: document.querySelector('#toast').textContent }));
  check(!s2.on && s2.mode === 'saves' && s2.key && s2.n === made.n && /lock Full saves only/.test(s2.toast), '6: the other tab follows on the note: Full saves only, its classes intact: "' + s2.toast.slice(0, 90) + '"');
  d = await q.evaluate(() => window.dump()); check(!JSON.parse(d).ls['tally.v1.vault'] && JSON.parse(JSON.parse(d).ls['tally.v1']).sections && !!JSON.parse(d).idb['tally-keys'], '6: plain storage again, the key kept');
  await p2.reload(); await p2.waitForTimeout(700); check(!(await covered(p2)), '6: no lock card in either tab after a reload'); await p2.close();
  // ---- 7: a strict save opened in a Tally with no passphrase locks that browser
  const c5 = await newCtx(); const r5 = await open(c5); await r5.setInputFiles('#file', [fs7.file]); await r5.waitForTimeout(600); await unlock(r5, PASS2); await r5.waitForTimeout(500);
  check((await r5.evaluate(() => window.__tally.vault.mode)) === 'all', '7: a strict-mode save opened in a Tally with no passphrase locks that browser'); await r5.evaluate(() => window.__tally.vault.flush());
  await r5.reload(); await r5.waitForTimeout(600); check(await covered(r5), '7: …the lock card at its next start (a Full-saves-only save did not: 2)'); await c5.close();
  // ---- 9: the build before the passphrase over a Full-saves-only Tally
  let oldHtml = ''; try { oldHtml = execSync(`git show ${PREV}:Tally.html`, { maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch (e) {}
  if (oldHtml && !/TallyVault/.test(oldHtml)) {
    const od = path.join(tmp, 'Downloads'); fs.mkdirSync(od, { recursive: true }); const OLD = path.join(od, 'Tally (3).html'); fs.writeFileSync(OLD, oldHtml);
    await p.close(); const O = await open(ctx, pathToFileURL(OLD).href); await O.waitForTimeout(500);
    const ot = await O.evaluate(() => ({ cls: document.querySelectorAll('[data-k]').length, toast: document.querySelector('#toast').textContent }));
    check(ot.cls > 0 && !/couldn't read/.test(ot.toast), '9: the older build opens the plain state as it always did (its own Full saves are not locked: see NOTES)');
    await O.click('#btnHide').catch(() => {}); await O.waitForTimeout(500); await O.click('#btnHide').catch(() => {}); await O.waitForTimeout(500);
    const lost = await O.evaluate(() => !JSON.parse(localStorage.getItem('tally.v1')).settings.saveLock); check(lost, '9: saving, it drops the mode\'s mark from the state (a setting it doesn\'t know)');
    await O.close(); p = await open(ctx); await p.waitForTimeout(1200);
    const back = await p.evaluate(() => ({ mark: !!window.__tally.state.settings.saveLock, mode: window.__tally.vault.mode, toast: document.querySelector('#toast').textContent, stored: !!JSON.parse(localStorage.getItem('tally.v1')).settings.saveLock }));
    check(back.mark && back.stored && back.mode === 'saves' && /lost that mark/.test(back.toast) && /The mark is back/.test(back.toast), '9: the new build puts the mark back from the key database and says so: "' + back.toast.slice(0, 100) + '…"');
    const f9 = await nextDl(() => p.evaluate(() => window.__tally.saveFull())); check(JSON.parse(f9.text).locked, '9: …and its Full saves are locked');
  } else console.log('(9 skipped: ' + PREV + ' not in this clone)');
  // Clear all Tally data removes the kept key too
  await settings(p); await p.click('#wipe'); await p.waitForTimeout(2500);
  d = await q.evaluate(() => window.dump()); check(!JSON.parse(d).idb['tally-keys'] && (await p.evaluate(() => window.__tally.vault.mode)) === null, 'Clear all Tally data removes the key database too (' + Object.keys(JSON.parse(d).idb).join(', ') + ')');
  check(errs.filter(e => !/^old: /.test(e)).length === 0, 'no errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); done();
})();
