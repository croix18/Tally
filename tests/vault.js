// The passphrase (19 Dec 2026). Croix asked "How secure is the whole setup? And what would need to be done to fortify it?",
// and to "A passphrase that truly encrypts Tally's storage and Full saves. You'd type it each time, and a forgotten one can't
// be recovered" he said "Yes". This suite: plain mode untouched; setting it (the warning on the form, Suggest); nothing
// readable at rest, checked from another HTML file in another folder (as the review did); the lock card before anything is
// read; a wrong passphrase refused with the store unchanged byte for byte; a change then a reload at once; locked Full saves
// (made, opened here without a question, opened in a fresh browser with the passphrase: everything back, the key opens a
// record); a plain Tally that opens a locked save is locked with it; Remove; Erase (Settings and the lock card); the Guide.
// Made-up data: the scrubbed fixture class, a time setting, a key pair and a sealed record of a made-up student.
const { chromium, fs, path, exe, check, done, tmp, APP, pick, more } = require('./lib');
const PASS = 'heron maple tundra puffin cobalt', PASS2 = 'lagoon walrus ember finch delta'; let downloadsSeen = 0;
(async () => {
  const b = await chromium.launch({ executablePath: exe });
  const errs = [];
  const open = async (ctx, file) => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); await p.goto('file://' + path.resolve(file || APP)); await p.waitForTimeout(600); return p; };
  const ls = p => p.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
  const unlock = async (p, pass) => { await p.fill('#vaultPass', pass); await p.click('#vaultGo'); await p.waitForFunction(() => document.querySelector('#vaultLock').classList.contains('hidden') || /not the passphrase|cannot/.test(document.querySelector('#vaultMsg') ? document.querySelector('#vaultMsg').textContent : ''), null, { timeout: 20000 }); await p.waitForTimeout(400); };
  const settings = async p => { await more(p, '#btnSettings'); await p.waitForTimeout(300); await seeTab(p, '#vaultBox'); };
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true });
  let p = await open(ctx);
  // ---- R1: no passphrase, plain as before
  const ixl = fs.readdirSync('fixtures').find(f => f.startsWith('ixl_7T1A_scrubbed'));
  await p.setInputFiles('#file', [path.resolve('fixtures', ixl)]); await p.waitForTimeout(500);
  await p.fill('#rpText', fs.readFileSync('fixtures/focus_roster_scrubbed.txt', 'utf8')); await p.click('#rpSave'); await p.waitForTimeout(300);
  await p.setInputFiles('#file', [path.resolve('fixtures/focus_gradebook_scrubbed.csv')]); await p.waitForTimeout(500); await pick(p); await p.waitForTimeout(600);
  // a time setting, a Tests key pair, a site key and a sealed record of a made-up student
  const made = await p.evaluate(async () => { const T = window.__tally, A = window.__all, S = window.ExamSeal; const sec = T.state.order[0], s = T.state.sections[sec]; const n = s.students[2];
    A.sitSetMult(sec, n, 150); const kp = await S.makeTallyKey(); T.state.exam.pairs.push(JSON.stringify({ priv: kp.priv, pub: kp.pub, made: new Date().toISOString() }));
    const site = await S.makeSiteKey(); const code = S.newCode(); const locked = await S.seal({ v: 1, code, student: 'Quillfeather, Avery', course: 'a7', unit: 3, points: 41, of: 50 }, site.priv, kp.pub); T.save();
    return { sec, names: s.students.slice(0, 6).concat(s.grades.students.slice(0, 4)), timeStudent: n, d: kp.priv.d, pairs: JSON.stringify(T.state.exam.pairs), sitePub: site.pub, code, locked, classes: T.state.order.length, grade: JSON.stringify(s.grades.assignments[0].values.slice(0, 8)) }; });
  const plain = await ls(p);
  check(plain['tally.v1'] && JSON.parse(plain['tally.v1']).sections && !plain['tally.v1.vault'] && !(await p.evaluate(() => window.__tally.vault.on)), 'with no passphrase tally.v1 is the plain state, as before, and there is no locked copy');
  check(made.names.every(n => plain['tally.v1'].includes(n)) && plain['tally.v1'].includes(made.d), 'before: every name and the private key are readable in tally.v1 (what the review found)');
  await settings(p);
  check(/Off\./.test(await p.textContent('#vaultBox')) && await p.locator('#vaultNew').count() === 1, 'Settings › Files: the passphrase is beside the PIN, Off, with Set a passphrase');
  // ---- R2: setting it
  await p.click('#vaultNew'); await p.waitForTimeout(150); await p.click('#vpMode [data-mode="all"]'); await p.waitForTimeout(100);   // this suite: the strict mode (Full saves and this browser)
  const warn = await p.textContent('#vaultBox .vaultWarn');
  check(/Nobody can recover a forgotten passphrase: not you, not Tally, not anyone\./.test(warn) && await p.isVisible('#vaultBox .vaultWarn'), 'the form says plainly, beside the button, that a forgotten passphrase can\'t be recovered by anyone: "' + warn.trim().slice(0, 70) + '…"');
  await p.fill('#vp1', 'too short'); await p.fill('#vp2', 'too short'); await p.click('#vpSave'); await p.waitForTimeout(150);
  check(/12 characters or more/.test(await p.textContent('#vpMsg')) && !(await p.evaluate(() => localStorage.getItem('tally.v1.vault'))), 'under 12 characters: refused, nothing changed');
  await p.fill('#vp1', PASS); await p.fill('#vp2', PASS + 'x'); await p.click('#vpSave'); await p.waitForTimeout(150);
  check(/don't match/.test(await p.textContent('#vpMsg')) && !(await p.evaluate(() => localStorage.getItem('tally.v1.vault'))), 'typed twice, and the two must match');
  await p.click('#vpSuggest'); await p.waitForTimeout(100);
  const sug = await p.evaluate(() => [document.querySelector('#vp1').value, document.querySelector('#vp2').value, document.querySelector('#vp1').type]);
  check(sug[0] === sug[1] && sug[0].split(' ').length === 6 && sug[2] === 'text' && /Six words/.test(await p.textContent('#vpMsg')), 'Suggest fills both with six random words, shown so they can be written down: "' + sug[0] + '"');
  await p.fill('#vp1', PASS); await p.fill('#vp2', PASS); await p.click('#vpSave');
  await p.waitForFunction(() => window.__tally.vault.on && !window.__tally.vault.pending, null, { timeout: 15000 }); await p.waitForTimeout(300);
  await p.click('#vpDone'); await p.waitForTimeout(100);   // the sheet's offer (vault-saves.js checks it)
  check(/Passphrase is on\./.test(await p.textContent('#vaultBox')) && /locked with your passphrase/.test(await p.textContent('#toast')), 'set: the box says it is on, and a message says what it locks: ' + (await p.textContent('#toast')).slice(0, 90));
  // ---- R3: nothing readable at rest
  const at = await ls(p); const NOTE = await p.evaluate(() => window.__tally.vault.NOTE);
  check(at['tally.v1'] === NOTE && at['tally.v1.vault'] && JSON.parse(at['tally.v1.vault']).ct && !at['tally.v1.broken'], 'tally.v1 holds only the note for an older Tally; the state is in tally.v1.vault, locked');
  const bad = t => made.names.filter(n => t.includes(n)).concat(/"d\\?":/.test(t) ? ['"d":'] : [], t.includes(made.d) ? ['private d'] : [], t.includes(made.timeStudent) ? ['time setting'] : [], t.includes(made.grade) ? ['grades'] : [], /"assignments"|"students"|"sit"/.test(t) ? ['state JSON'] : []);
  check(Object.values(at).every(v => !bad(v).length), 'in this page\'s own view of storage: no name, grade, time setting or private key anywhere (' + Object.keys(at).join(', ') + ')');
  // break-in 1: another HTML file, in another folder, opened in the same browser
  const dir = path.join(tmp, 'elsewhere', 'deeper'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'dump.html'), `<!doctype html><meta charset="utf-8"><title>dump</title><script>
(async () => { const out = { ls: {}, idb: {} }; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); out.ls[k] = localStorage.getItem(k); }
  const dbs = indexedDB.databases ? await indexedDB.databases() : [];
  for (const d of dbs) await new Promise(res => { const q = indexedDB.open(d.name); q.onerror = () => res(); q.onsuccess = () => { const db = q.result, names = [...db.objectStoreNames], o = {}; out.idb[d.name] = o; if (!names.length) { db.close(); return res(); }
    const tx = db.transaction(names, 'readonly'); names.forEach(n => { const st = tx.objectStore(n), a = st.getAll(), k = st.getAllKeys(); tx.addEventListener('complete', () => { o[n] = { keys: k.result, values: a.result }; }); }); tx.oncomplete = () => setTimeout(() => { db.close(); res(); }, 0); }; });
  window.DUMP = JSON.stringify(out); document.title = 'done'; })();
</script>`);
  await p.evaluate(async ([code, locked]) => { await window.__all.xdbOpen(); await window.__all.xdbPut({ [code]: locked }); }, [made.code, made.locked]);
  const q = await ctx.newPage(); await q.goto('file://' + path.join(dir, 'dump.html')); await q.waitForFunction(() => document.title === 'done'); const dump = JSON.parse(await q.evaluate(() => window.DUMP)); await q.close();
  const all = JSON.stringify(dump); const found = bad(all);
  check(Object.keys(dump.ls).length >= 2 && dump.ls['tally.v1.vault'] === at['tally.v1.vault'], 'the other page can read every key, as the review showed (' + Object.keys(dump.ls).join(', ') + ')');
  check(!found.length, 'BREAK-IN 1: everything it can read, localStorage and every IndexedDB database (' + Object.keys(dump.idb).join(', ') + '), holds no student name, grade, time setting or private key ("d":)' + (found.length ? ': FOUND ' + found.join(', ') : ''));
  check(JSON.stringify(dump.idb).includes(made.locked.slice(0, 40)) && !all.includes('Quillfeather'), '…the IndexedDB holds the site\'s sealed text, which only the locked private key opens (the made-up student\'s name is not in it)');
  // ---- R4: a locked store at boot
  await p.reload(); await p.waitForTimeout(700);
  const boot = await p.evaluate(names => ({ allk: Object.keys(window).filter(k => /tally|__all/i.test(k)), card: !document.querySelector('#vaultLock').classList.contains('hidden'), text: document.querySelector('#vaultLock').innerText, tally: typeof window.__tally, all: typeof window.__all, html: names.filter(n => document.documentElement.outerHTML.replace(/<script[\s\S]*?<\/script>/g, '').includes(n) || document.body.innerText.includes(n)), body: document.body.innerText.length, inert: [...document.body.children].filter(e => e.id !== 'vaultLock' && e.tagName !== 'SCRIPT').every(e => e.inert) }), made.names);
  check(boot.card && /Tally is locked/.test(boot.text) && boot.inert, 'a reload opens on the lock card, everything else inert: "' + boot.text.replace(/\s+/g, ' ') + '"');
  check(boot.tally === 'undefined' && boot.all === 'undefined' && !boot.html.length, 'before it opens nothing of the data is in the page or in window (no window.__tally, no name in the DOM)' + JSON.stringify([boot.tally, boot.all, boot.html, boot.allk]));
  const before = JSON.stringify(await ls(p));
  // break-in 2: a wrong passphrase
  await unlock(p, 'heron maple tundra puffin cobalr');
  check(/That is not the passphrase\./.test(await p.textContent('#vaultMsg')) && !(await p.isHidden('#vaultLock')) === true, 'BREAK-IN 2: a wrong passphrase is refused, with no hint');
  await unlock(p, ''); await unlock(p, PASS.toUpperCase());
  check(JSON.stringify(await ls(p)) === before && (await p.evaluate(() => typeof window.__tally)) === 'undefined', '…the store is unchanged byte for byte, and Tally stays shut (a wrong one costs only the time; no count, no wait)');
  await unlock(p, '  ' + PASS + ' ');
  const after = await p.evaluate(sec => { const T = window.__tally; return { classes: T.state.order.length, pairs: JSON.stringify(T.state.exam.pairs), time: window.__all.sitMultOf(sec, T.state.sections[sec].students[2]), on: T.vault.on, names: T.state.sections[sec].students.slice(0, 6) }; }, made.sec);
  check(after.on && after.classes === made.classes && after.pairs === made.pairs && after.time === 150, 'the passphrase opens it: every class, the time setting and the key pairs as they were');
  // ---- R5: a change, then a reload at once
  await p.click('#btnHome'); await p.waitForTimeout(300); await settings(p);
  const priv0 = await p.evaluate(() => window.__tally.state.settings.privacy);
  const tgt = priv0 === 2 ? '1' : '2'; let prompted = 0;
  p.removeAllListeners('dialog'); p.on('dialog', async d => { if (d.type() === 'beforeunload') { prompted++; await d.dismiss(); } else await d.accept(); });
  await p.click(`#privacy [data-priv="${tgt}"]`); const wasPending = await p.evaluate(() => window.__tally.vault.pending);
  await p.reload({ timeout: 4000 }).catch(() => {}); await p.waitForTimeout(500);
  if (await p.evaluate(() => typeof window.__tally !== 'undefined' && window.__tally.vault.pending !== undefined)) { await p.waitForFunction(() => !window.__tally.vault.pending); await p.reload(); await p.waitForTimeout(600); }
  await unlock(p, PASS);
  check((await p.evaluate(() => window.__tally.state.settings.privacy)) === Number(tgt), `a change, then a reload at once: after the passphrase the change is there (a write was ${wasPending ? 'still on its way at the click' : 'already done'}; leave-page prompts: ${prompted})`);
  p.removeAllListeners('dialog'); p.on('dialog', d => d.accept());
  // many changes in a row: the newest wins
  await p.evaluate(async () => { const T = window.__tally; for (let i = 0; i < 25; i++) { T.state.settings.teacherName = 'Mx. Test ' + i; T.save(); } await T.vault.flush(); });
  await p.reload(); await p.waitForTimeout(500); await unlock(p, PASS);
  check((await p.evaluate(() => window.__tally.state.settings.teacherName)) === 'Mx. Test 24', 'twenty-five saves in a row: the newest is what is kept');
  // leaving while a write is on its way asks first
  const held = await p.evaluate(() => { const T = window.__tally; T.state.settings.teacherName = 'Mx. Held'; T.save(); const ev = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(ev); return ev.defaultPrevented; });
  check(held, 'a save still being locked holds the page: leaving asks first (beforeunload)');
  await p.evaluate(() => window.__tally.vault.flush());
  // a failed write is said as before
  const fail = await p.evaluate(async () => { const T = window.__tally; const orig = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'tally.v1.vault') { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; } return orig.call(this, k, v); };
    T.state.settings.teacherName = 'Mx. Full'; T.save(); await T.vault.flush(); Storage.prototype.setItem = orig; return { toast: document.querySelector('#toast').textContent, dirty: T.vault.dirty }; });
  check(/storage is full/.test(fail.toast) && fail.dirty, 'a locked write the browser refuses (full) is said, as a plain one is: ' + fail.toast.slice(0, 60));
  await p.evaluate(async () => { window.__tally.save(); await window.__tally.vault.flush(); });
  // ---- R8: Full saves
  const fullSaveFile = async (pg, sel) => { const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click(sel)]); const f = path.join(tmp, 'save-' + Date.now() + '-' + dl.suggestedFilename()); await dl.saveAs(f); return f; };
  await settings(p); const fsave = await fullSaveFile(p, '#exportFull'); const ftext = fs.readFileSync(fsave, 'utf8'); const fj = JSON.parse(ftext);
  check(/^tally-full-/.test(path.basename(fsave).replace(/^save-\d+-/, '')) && fj.tally === 4 && fj.full && fj.full.locked === true && fj.locked && fj.locked.ctx === 'full' && fj.locked.kdf.iter === 600000 && fj.locked.kdf.salt === JSON.parse(at['tally.v1.vault']).kdf.salt && !fj.state, 'a Full save is locked: {tally, full: {…, locked}, locked}, no state; the same salt as the storage, the count carried');
  check(!bad(ftext).length, 'the Full save file holds no name, grade, time setting or private key');
  const [adl] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => window.__tally.saveFull('auto'))]); const af = path.join(tmp, 'auto.json'); await adl.saveAs(af); const auto = fs.readFileSync(af, 'utf8');
  const aj = JSON.parse(auto); check(aj.locked && aj.full.how === 'auto' && !aj.state && !bad(auto).length, 'an automatic Full save is locked too');
  // opened here: made with this passphrase, so no question
  await p.evaluate(() => { window.__tally.state.settings.teacherName = 'Mx. Changed After'; window.__tally.save(); });
  await p.click('#btnHome'); await p.waitForTimeout(200); await p.setInputFiles('#file', [fsave]); await p.waitForTimeout(1200);
  check(await p.isHidden('#vaultLock') && (await p.evaluate(() => window.__tally.state.settings.teacherName)) !== 'Mx. Changed After' && (await p.evaluate(() => window.__tally.state.order.length)) === made.classes, 'opened in this Tally (same passphrase): it opens without a question, as a plain one does');
  // a plain Full save opens in a locked Tally as before, and storage stays locked
  const plainSave = path.join(tmp, 'plain-full.json'); fs.writeFileSync(plainSave, JSON.stringify({ tally: 4, full: { saved: new Date().toISOString(), classes: 1, how: 'manual' }, state: JSON.parse(plain['tally.v1']) }));
  await p.setInputFiles('#file', [plainSave]); await p.waitForTimeout(1200); await p.evaluate(() => window.__tally.vault.flush());
  const pl = await ls(p); check(pl['tally.v1'] === NOTE && !bad(JSON.stringify(pl)).length && await p.evaluate(() => window.__tally.vault.on) && (await p.evaluate(() => window.__tally.state.order.length)) === 1, 'a plain Full save opens as it always did, and what it brings is stored locked');
  await p.setInputFiles('#file', [fsave]); await p.waitForTimeout(1200);
  // break-in 6: the locked Full save in a fresh browser
  const ctx2 = await b.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true }); const r = await open(ctx2);
  check(!(await r.evaluate(() => localStorage.length)) || !(await r.evaluate(() => localStorage.getItem('tally.v1.vault'))), 'a fresh browser: nothing stored');
  await r.setInputFiles('#file', [fsave]); await r.waitForTimeout(600);
  const fc = await r.evaluate(() => ({ shown: !document.querySelector('#vaultLock').classList.contains('hidden'), text: document.querySelector('#vaultLock').innerText }));
  check(fc.shown && /is locked/.test(fc.text) && /Open the save/.test(fc.text) && /Cancel/.test(fc.text), 'a locked save in a Tally without the passphrase asks for it: "' + fc.text.replace(/\s+/g, ' ') + '"');
  await unlock(r, PASS2); check(/That is not the passphrase\./.test(await r.textContent('#vaultMsg')), 'the wrong passphrase: refused');
  await r.click('#vaultCancel'); await r.waitForTimeout(300); check(await r.isHidden('#vaultLock') && (await r.evaluate(() => window.__tally.state.order.length)) === 0 && !(await r.evaluate(() => window.__tally.vault.on)), 'Cancel: nothing opened, nothing changed');
  await r.setInputFiles('#file', [fsave]); await r.waitForTimeout(500); await unlock(r, PASS); await r.waitForTimeout(800); await r.evaluate(() => window.__tally.vault.flush());
  const rs = await r.evaluate(sec => { const T = window.__tally; return { classes: T.state.order.length, pairs: JSON.stringify(T.state.exam.pairs), time: window.__all.sitMultOf(sec, T.state.sections[sec].students[2]), names: T.state.sections[sec].students.slice(0, 6), on: T.vault.on, toast: document.querySelector('#toast').textContent }; }, made.sec);
  check(rs.classes === made.classes && rs.pairs === made.pairs && rs.time === 150 && JSON.stringify(rs.names) === JSON.stringify(after.names), 'BREAK-IN 6: with the passphrase the fresh browser has everything back: every class, the names, the time setting, the key pairs');
  const rec = await r.evaluate(async ([locked, sitePub, code]) => { const pr = JSON.parse(window.__tally.state.exam.pairs[window.__tally.state.exam.pairs.length - 1]).priv; try { const x = await window.ExamSeal.open(locked, pr, sitePub, { code }); return x.student + ' ' + x.points; } catch (e) { return 'refused: ' + e.why; } }, [made.locked, made.sitePub, made.code]);
  check(rec === 'Quillfeather, Avery 41', '…and the restored key still opens a record sealed to it: ' + rec);
  const rls = await ls(r); check(rs.on && /now locked with the same passphrase/.test(rs.toast) && rls['tally.v1'] === NOTE && rls['tally.v1.vault'] && !bad(JSON.stringify(rls)).length, 'a Tally with no passphrase that opens a locked save is locked with it, and says so in one line: "' + rs.toast.slice(rs.toast.indexOf('It was'), rs.toast.length) + '"');
  await r.reload(); await r.waitForTimeout(500); check(!(await r.isHidden('#vaultLock')), '…and asks for it at the next start');
  await ctx2.close();
  // ---- R9 and Change / Remove
  await settings(p); await p.click('#vaultChg'); await p.waitForTimeout(100);
  await p.fill('#vpCur', PASS2); await p.fill('#vp1', PASS2); await p.fill('#vp2', PASS2); await p.click('#vpSave'); await p.waitForTimeout(1500);
  check(/not the current passphrase/.test(await p.textContent('#vpMsg')), 'Change needs the current passphrase: a wrong one is refused');
  const salt0 = JSON.parse(await p.evaluate(() => localStorage.getItem('tally.v1.vault'))).kdf.salt;
  await p.fill('#vpCur', PASS); await p.fill('#vp1', PASS2); await p.fill('#vp2', PASS2); await p.click('#vpSave'); await p.waitForFunction(() => /Print the passphrase sheet/.test(document.querySelector('#vaultBox').textContent), null, { timeout: 15000 }); await p.click('#vpDone'); await p.waitForTimeout(100);
  await p.evaluate(() => window.__tally.vault.flush()); const salt1 = JSON.parse(await p.evaluate(() => localStorage.getItem('tally.v1.vault'))).kdf.salt;
  check(salt1 !== salt0 && /Passphrase changed/.test(await p.textContent('#toast')), 'Change: a new salt and key, said');
  await p.reload(); await p.waitForTimeout(500); await unlock(p, PASS); check(/not the passphrase/.test(await p.textContent('#vaultMsg')), 'after a change the old passphrase no longer opens it…');
  await unlock(p, PASS2); check(await p.isHidden('#vaultLock') && (await p.evaluate(() => window.__tally.state.order.length)) === made.classes, '…the new one does');
  // break-in 7: Remove
  await settings(p); await p.click('#vaultOff'); await p.waitForTimeout(100); await p.fill('#vpCur', PASS); await p.click('#vpSave'); await p.waitForTimeout(1500);
  check(/not the current passphrase/.test(await p.textContent('#vpMsg')) && await p.evaluate(() => window.__tally.vault.on), 'Remove needs the current passphrase: a wrong one changes nothing');
  await p.fill('#vpCur', PASS2); await p.click('#vpSave'); await p.waitForFunction(() => /Off\./.test(document.querySelector('#vaultBox').textContent), null, { timeout: 15000 });
  const rm = await ls(p); check(!rm['tally.v1.vault'] && !rm['tally.v1.vault.broken'] && JSON.parse(rm['tally.v1']).sections && !(await p.evaluate(() => window.__tally.vault.on)), 'BREAK-IN 7: removed: tally.v1 is the plain state again, the locked copy is gone');
  await p.reload(); await p.waitForTimeout(600); check(await p.isHidden('#vaultLock') && (await p.evaluate(() => window.__tally.state.order.length)) === made.classes && (await p.evaluate(() => typeof window.__tally.state.order)) === 'object', '…and Tally opens with no question, everything there');
  // Erase from Settings removes the locked copy
  await p.evaluate(() => window.__tally.vault.set('heron maple tundra puffin cobalt', 'all')); await p.evaluate(() => window.__tally.vault.flush());
  await settings(p); await p.click('#wipe'); await p.waitForTimeout(1500);
  const wiped = await ls(p); check(!Object.keys(wiped).some(k => /^tally\.v1/.test(k) && k !== 'tally.v1.vault.say') && (!wiped['tally.v1.vault.say'] || JSON.parse(wiped['tally.v1.vault.say']).ctx === 'say'), 'Clear all Tally data removes the locked copy too (only its say-note stays, a locked note that it was erased): ' + (Object.keys(wiped).join(', ') || 'nothing left'));
  await p.waitForTimeout(1000); const aw = await p.evaluate(() => ({ lock: !document.querySelector('#vaultLock').classList.contains('hidden'), n: window.__tally ? window.__tally.state.order.length : -1, keys: Object.keys(localStorage) }));
  check(!aw.lock && aw.n === 0, '…and Tally starts empty, with no lock ' + JSON.stringify(aw));
  // Erase from the lock card
  await p.evaluate(() => window.__tally.vault.set('heron maple tundra puffin cobalt', 'all')); await p.evaluate(() => window.__tally.vault.flush()); await p.reload(); await p.waitForTimeout(500);
  await p.click('#vaultErase'); await p.waitForTimeout(100); const ask = await p.textContent('#vaultEraseAsk');
  check(/Erase everything Tally keeps in this browser/.test(ask) && /Without the passphrase nobody can open them again/.test(ask), 'the lock card can erase this browser\'s Tally, asked once, plainly: "' + ask.trim().slice(0, 80) + '…"');
  await p.click('#vaultEraseNo'); await p.waitForTimeout(100); check(await p.isHidden('#vaultEraseAsk') && !!(await p.evaluate(() => localStorage.getItem('tally.v1.vault'))), 'Keep it: nothing erased');
  await p.click('#vaultErase'); await p.click('#vaultEraseYes'); await p.waitForTimeout(1500);
  check(await p.isHidden('#vaultLock') && !(await p.evaluate(() => Object.keys(localStorage).some(k => /^tally\.v1/.test(k)) && localStorage.getItem('tally.v1') !== null)), 'Erase everything: the locked copy is gone and Tally starts empty, unlocked');
  // a locked copy that opens but can't be read: nothing is written over it until a Full save is opened
  await p.evaluate(() => window.__tally.vault.set('heron maple tundra puffin cobalt', 'all')); await p.evaluate(() => window.__tally.vault.flush());
  const junk = await p.evaluate(async pass => { const e = JSON.parse(localStorage.getItem('tally.v1.vault')); const k = await window.TallyVault.makeKey(pass, e.kdf.salt, e.kdf.iter); const t = JSON.stringify(await window.TallyVault.lock(k, 'store', 'null')); localStorage.setItem('tally.v1.vault', t); return t; }, PASS);
  downloadsSeen = 0; p.on('download', () => downloadsSeen++); await p.reload(); await p.waitForTimeout(400); await unlock(p, PASS); await p.waitForTimeout(500);
  const br = await p.evaluate(async () => { const T = window.__tally; T.state.settings.teacherName = 'Should not be written'; const r = T.save(); await T.vault.flush(); return { r, ready: T.vault.ready, toast: document.querySelector('#toast').textContent, kept: localStorage.getItem('tally.v1.vault.broken') }; });
  check(br.r === false && !br.ready && (await p.evaluate(() => localStorage.getItem('tally.v1.vault'))) === junk && br.kept === junk && /couldn't read/.test(br.toast), 'a locked copy that opens but can\'t be read: said, kept aside, and nothing is written over it (' + br.toast.slice(0, 60) + ')');
  await p.setInputFiles('#file', [fsave]); await p.waitForTimeout(500); if (!(await p.isHidden('#vaultLock'))) await unlock(p, PASS); await p.waitForTimeout(800); await p.evaluate(() => window.__tally.vault.flush());
  check((await p.evaluate(() => window.__tally.vault.ready)) && (await p.evaluate(() => localStorage.getItem('tally.v1.vault'))) !== junk && (await p.evaluate(() => window.__tally.state.order.length)) === made.classes, '…until a Full save is opened: then it is written, locked, again');
  await settings(p); await p.click('#wipe'); await p.waitForTimeout(2000);
  // ---- R10, R11, R12
  check(await p.evaluate(() => typeof window.__tally.pinOn === 'function'), 'the PIN and the privacy screen are still there, beside it (tests/privacy-screen.js covers them)');
  const g = fs.readFileSync('app.js', 'utf8'); const guide = g.slice(g.indexOf('function openGuide'), g.indexOf('/* ---------- Receipt'));
  check(/<b>passphrase<\/b>/i.test(guide) && /asked each time Tally opens/.test(guide) && /cannot be recovered/.test(guide), 'the Guide has the paragraph: what it locks, asked each time, cannot be recovered');
  const csp = h => (/<meta http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(h) || [])[1];
  check(csp(fs.readFileSync('app.html', 'utf8')) === "default-src 'none'; script-src 'unsafe-inline' blob:; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src https://mrshaffer.org; media-src data: blob:; worker-src blob:; base-uri 'none'; form-action 'none'", 'the content security policy is unchanged (connect-src https://mrshaffer.org only)');
  check(!/fetch\(|XMLHttpRequest|sendBeacon|WebSocket/.test(fs.readFileSync('vault.js', 'utf8')), 'vault.js makes no request');
  check(errs.length === 0, 'no errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); done();
})();
