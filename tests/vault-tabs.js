// The passphrase and several tabs (19 Dec 2026; R6 of the brief for Croix's "Yes" to the passphrase). A tab that doesn't hold
// the key never writes over the locked store; a tab follows when another sets, changes or removes the passphrase; the 14 Nov
// merge keeps working when both hold the key. Break-in 4: one tab sets a passphrase while the other has unsaved edits.
const { chromium, fs, path, exe, check, done, tmp, APP, pick, more } = require('./lib');
const PASS = 'heron maple tundra puffin cobalt', PASS2 = 'lagoon walrus ember finch delta';
(async () => {
  const b = await chromium.launch({ executablePath: exe }); const errs = [];
  const open = async ctx => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); await p.goto('file://' + path.resolve(APP)); await p.waitForTimeout(600); return p; };
  const ls = p => p.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
  const covered = p => p.evaluate(() => !document.querySelector('#vaultLock').classList.contains('hidden'));
  const unlock = async (p, pass) => { await p.fill('#vaultPass', pass); await p.click('#vaultGo'); await p.waitForFunction(() => document.querySelector('#vaultLock').classList.contains('hidden') || /not the passphrase/.test(document.querySelector('#vaultMsg').textContent), null, { timeout: 20000 }); await p.waitForTimeout(500); };
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
  const A = await open(ctx);
  const ixl = fs.readdirSync('fixtures').find(f => f.startsWith('ixl_7T1A_scrubbed'));
  await A.setInputFiles('#file', [path.resolve('fixtures', ixl)]); await A.waitForTimeout(500);
  await A.fill('#rpText', fs.readFileSync('fixtures/focus_roster_scrubbed.txt', 'utf8')); await A.click('#rpSave'); await A.waitForTimeout(300);
  await A.evaluate(async () => { const kp = await window.ExamSeal.makeTallyKey(); window.__tally.state.exam.pairs.push(JSON.stringify({ priv: kp.priv, pub: kp.pub, made: new Date().toISOString() })); window.__tally.save(); });
  const B = await open(ctx);
  const sec = await B.evaluate(() => window.__tally.state.order[0]); check(!!sec, 'two tabs of one Tally, no passphrase yet');
  // B: an unsaved edit on its Settings page (the class's roster)
  await B.click(`[data-k="${sec}"]`).catch(() => {}); await B.waitForTimeout(300); await more(B, '#btnSettings'); await B.waitForTimeout(300); await B.click('#stabs [data-stab="class"]').catch(() => {}); await B.waitForTimeout(100);
  const roster0 = await B.evaluate(() => document.querySelector('#roster').value); await B.fill('#roster', roster0 + '\nZephyrine, Ottoline');
  // A sets the passphrase
  await A.evaluate(p => window.__tally.vault.set(p, 'all'), PASS); await A.evaluate(() => window.__tally.vault.flush()); await B.waitForTimeout(800);
  const NOTE = await A.evaluate(() => window.__tally.vault.NOTE);
  const bs = await B.evaluate(() => ({ on: window.__tally.vault.on, key: window.__tally.vault.key, text: document.querySelector('#vaultLock').innerText, roster: document.querySelector('#roster').value }));
  check(await covered(B) && bs.on && !bs.key && /The passphrase was set in another Tally tab/.test(bs.text), 'BREAK-IN 4: the other tab covers itself and asks: "' + bs.text.replace(/\s+/g, ' ') + '"');
  check(/Zephyrine, Ottoline/.test(bs.roster), '…its unsaved edit is still there under the card');
  const snap = JSON.stringify(await ls(B)); const wrote = await B.evaluate(() => { const T = window.__tally; T.state.settings.gradeLevel = '8'; return T.save(); }); await B.waitForTimeout(300);
  check(wrote === false && JSON.stringify(await ls(B)) === snap && (await ls(B))['tally.v1'] === NOTE, 'a tab without the key writes nothing: the store is unchanged, tally.v1 still the note (never plain over the locked store)');
  check(await B.evaluate(() => { const ev = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(ev); return ev.defaultPrevented; }), '…and leaving it with that change asks first');
  // A keeps working
  await A.evaluate(() => { window.__tally.state.settings.teacherName = 'Set in A'; window.__tally.save(); }); await A.evaluate(() => window.__tally.vault.flush()); await B.waitForTimeout(500);
  check(await covered(B), 'A saves (locked); B stays covered');
  await unlock(B, PASS2); check(await covered(B), 'B: a wrong passphrase is refused');
  await unlock(B, PASS); await B.waitForTimeout(300);
  check(!(await covered(B)) && await B.evaluate(() => window.__tally.vault.key) && /Zephyrine, Ottoline/.test(await B.evaluate(() => document.querySelector('#roster').value)), 'B unlocks: the card goes, the edit is still being typed');
  await B.click('#mSave'); await B.waitForTimeout(400); await B.evaluate(() => window.__tally.vault.flush()); await A.waitForTimeout(800);
  const both = async p => p.evaluate(sec => { const T = window.__tally; return { roster: /Zephyrine, Ottoline/.test(T.state.sections[sec].roster), teacher: T.state.settings.teacherName, grade: T.state.settings.gradeLevel, pairs: T.state.exam.pairs.length }; }, sec);
  const ab = await both(A), bb = await both(B);
  check(ab.roster && bb.roster && ab.teacher === 'Set in A' && bb.teacher === 'Set in A' && ab.grade === '8' && bb.grade === '8' && ab.pairs === 1 && bb.pairs === 1, 'neither loses anything: both tabs have B\'s roster line, the change B held while it couldn\'t write, and A\'s change (A ' + JSON.stringify(ab) + ', B ' + JSON.stringify(bb) + ')');
  check(!(await A.evaluate(() => Object.values(localStorage).some(v => /Zephyrine|Set in A/.test(v)))), '…and it is in storage only locked');
  // both hold the key: the merge works both ways
  await B.evaluate(() => { window.__tally.state.settings.gradeLevel = '7'; window.__tally.save(); }); await B.evaluate(() => window.__tally.vault.flush()); await A.waitForTimeout(800);
  check((await A.evaluate(() => window.__tally.state.settings.gradeLevel)) === '7' && !(await covered(A)), 'with the key in both, a save in one comes into the other');
  await A.evaluate(() => { window.__tally.state.settings.teacherName = 'Both ways'; window.__tally.save(); }); await A.evaluate(() => window.__tally.vault.flush()); await B.waitForTimeout(800);
  check((await B.evaluate(() => window.__tally.state.settings.teacherName)) === 'Both ways', '…and the other way');
  // no echo: quiet for a while, no writes back and forth
  const w0 = await A.evaluate(() => localStorage.getItem('tally.v1.vault')); await A.waitForTimeout(1500); check((await A.evaluate(() => localStorage.getItem('tally.v1.vault'))) === w0, 'two tabs that hold the key don\'t echo each other\'s saves');
  // A changes the passphrase: B follows (with an edit being typed)
  await more(B, '#btnSettings'); await B.waitForTimeout(300); await B.click('#stabs [data-stab="class"]').catch(() => {}); await B.waitForTimeout(100);
  const r1 = await B.evaluate(() => document.querySelector('#roster').value); await B.fill('#roster', r1 + '\nQuintessa, Bram');
  await A.evaluate(([a, b]) => window.__tally.vault.change(a, b), [PASS, PASS2]); await A.evaluate(() => window.__tally.vault.flush()); await B.waitForTimeout(800);
  check(await covered(B) && /changed in another Tally tab/.test(await B.textContent('#vaultLock')), 'A changes the passphrase: B covers itself and asks for the new one');
  await unlock(B, PASS); check(await covered(B), '…the old one no longer opens it');
  await unlock(B, PASS2); check(!(await covered(B)) && (await B.evaluate(() => window.__tally.state.settings.teacherName)) === 'Both ways' && /Quintessa, Bram/.test(await B.evaluate(() => document.querySelector('#roster').value)), '…the new one does, and the edit being typed is still there');
  await B.click('#mSave'); await B.waitForTimeout(300); await B.evaluate(() => window.__tally.vault.flush());
  // a tab locked at boot holds no state and writes nothing
  const C = await open(ctx); check(await covered(C) && (await C.evaluate(() => typeof window.__tally)) === 'undefined', 'a third tab opens on the lock card');
  await A.evaluate(() => { window.__tally.state.settings.teacherName = 'While C waits'; window.__tally.save(); }); await A.evaluate(() => window.__tally.vault.flush()); await C.waitForTimeout(500);
  check(await covered(C), '…and stays there while A saves');
  // A removes it: B drops to plain, C starts plain
  await A.evaluate(p => window.__tally.vault.remove(p), PASS2); await B.waitForFunction(() => !window.__tally.vault.on, null, { timeout: 10000 }).catch(() => {}); await B.waitForTimeout(300); await C.waitForTimeout(500);
  const st = await ls(A); check(!st['tally.v1.vault'] && JSON.parse(st['tally.v1']).sections, 'A removes the passphrase: plain again, no locked copy');
  check(!(await covered(B)) && !(await B.evaluate(() => window.__tally.vault.on)) && /removed in another Tally tab/.test(await B.textContent('#toast')), 'B follows: unlocked, and says so' + (await B.evaluate(() => ' (' + window.__tally.vault.on + ', ' + document.querySelector('#toast').textContent.slice(0, 80) + ')')));
  check(!(await covered(C)) && (await C.evaluate(() => window.__tally.state.settings.teacherName)) === 'While C waits', 'C, which was waiting at the card, starts over plain with everything');
  await B.evaluate(() => { window.__tally.state.settings.teacherName = 'Plain again'; window.__tally.save(); }); await A.waitForTimeout(500);
  check((await A.evaluate(() => window.__tally.state.settings.teacherName)) === 'Plain again' && JSON.parse((await ls(A))['tally.v1']).settings.teacherName === 'Plain again', 'plain tabs merge as before');
  // Clear all in one tab: the other (holding the key) starts over empty
  await A.evaluate(p => window.__tally.vault.set(p, 'all'), PASS); await A.evaluate(() => window.__tally.vault.flush()); await B.waitForTimeout(800); await unlock(B, PASS);
  check(!(await covered(B)) && await B.evaluate(() => window.__tally.vault.key), 'set again; B follows and holds the key');
  await B.evaluate(() => { window.__mark = 1; });
  await more(A, '#btnSettings'); await A.waitForTimeout(300); await seeTab(A, '#wipe'); await A.click('#wipe'); await B.waitForTimeout(2500);
  const bw = await B.evaluate(() => ({ mark: window.__mark, n: window.__tally ? window.__tally.state.order.length : -1, lock: !document.querySelector('#vaultLock').classList.contains('hidden') }));
  check(bw.mark === undefined && bw.n === 0 && !bw.lock, 'E: Clear all Tally data in A (its say-note under the key): B reloads and starts empty ' + JSON.stringify(bw));
  await C.close();
  // ---- F1: another HTML file, opened from the disk, writes and deletes Tally's storage while a tab holds the key
  const ctx3 = await b.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true }); let T = await open(ctx3); const dls = [];
  const onDl = pg => pg.on('download', async d => { const f = path.join(tmp, 'f1-' + Date.now() + '-' + d.suggestedFilename()); await d.saveAs(f); dls.push({ name: d.suggestedFilename(), file: f }); }); onDl(T);
  await T.setInputFiles('#file', [path.resolve('fixtures', ixl)]); await T.waitForTimeout(500);
  await T.fill('#rpText', fs.readFileSync('fixtures/focus_roster_scrubbed.txt', 'utf8')); await T.click('#rpSave'); await T.waitForTimeout(300);
  const mk = await T.evaluate(async () => { const T = window.__tally, A = window.__all, S = window.ExamSeal; const sec = T.state.order[0], s = T.state.sections[sec]; A.sitSetMult(sec, s.students[3], 150);
    const kp = await S.makeTallyKey(); T.state.exam.pairs.push(JSON.stringify({ priv: kp.priv, pub: kp.pub, made: new Date().toISOString() })); const pk = await S.makeTallyKey(); T.save();
    return { names: s.students.slice(0, 6), d: kp.priv.d, t: s.students[3], n: T.state.order.length, pairs: JSON.stringify(T.state.exam.pairs), planted: JSON.stringify({ priv: pk.priv, pub: pk.pub, made: '2026-12-19T12:00:00.000Z' }), pd: pk.priv.d }; });
  await T.evaluate(p => window.__tally.vault.set(p, 'all'), PASS); await T.evaluate(() => window.__tally.vault.flush());
  const dir = path.join(tmp, 'elsewhere2', 'x'); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'other.html'), '<!doctype html><meta charset="utf-8"><title>other</title>');
  const Q = await ctx3.newPage(); await Q.goto('file://' + path.join(dir, 'other.html'));
  const SITE = 'S'.repeat(87), CODE = 'K7QF2M9DX4TB';
  const planted = JSON.stringify({ settings: { teacherName: 'Planted' }, sections: { 'period-9': { key: 'period-9', label: 'Planted class', prep: 'on', students: ['Mallorie Evesdropper'], skills: [], scores: [] } }, order: ['period-9'], pools: {}, active: 'period-9', pendingCfg: {}, exam: { v: 2, pairs: [mk.planted], sites: [{ key: SITE, made: 1, paired: '2026-12-19' }], recs: { [CODE]: { got: '2026-12-19', src: 'site', who: null, no: [], nobody: false, was: null, sum: { points: 50, of: 50 } } } } });
  const badT = t => mk.names.filter(n => t.includes(n)).concat(/"d\\?":/.test(t) ? ['"d":'] : [], t.includes(mk.d) ? ['d'] : [], t.includes(mk.t) ? ['time'] : []);
  const dumpQ = () => Q.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))));
  const openStore = () => T.evaluate(async p => { try { const r = await window.TallyVault.openWith(p, localStorage.getItem('tally.v1.vault'), 'store'); return r.text; } catch (e) { return 'refused ' + e.why; } }, PASS);
  const NOTE2 = await T.evaluate(() => window.__tally.vault.NOTE);
  // A: the locked copy removed and a plain state written in its place; then the tab saves an edit
  await Q.evaluate(t => { localStorage.removeItem('tally.v1.vault'); localStorage.setItem('tally.v1', t); }, planted); await T.waitForTimeout(1500);
  await T.evaluate(() => { window.__tally.state.settings.teacherName = 'Edit after tampering'; window.__tally.save(); }); await T.evaluate(() => window.__tally.vault.flush()); await T.waitForTimeout(300);
  let dq = await dumpQ(); let txt = await openStore(); let ts = await T.evaluate(() => ({ on: window.__tally.vault.on, key: window.__tally.vault.key, n: window.__tally.state.order.length, p9: !!window.__tally.state.sections['period-9'], teacher: window.__tally.state.settings.teacherName, toast: document.querySelector('#toast').textContent, covered: !document.querySelector('#vaultLock').classList.contains('hidden') }));
  check(!badT(dq).length && JSON.parse(dq)['tally.v1'] === NOTE2 && !!JSON.parse(dq)['tally.v1.vault'], 'A: after another file removed the locked copy and wrote a plain state, and the tab saved: everything readable holds no name, time setting or "d":; the locked copy and the note are back' + (badT(dq).length ? ' FOUND ' + badT(dq) : ''));
  check(/Edit after tampering/.test(txt) && !/Planted|Mallorie/.test(txt) && ts.on && ts.key && !ts.covered && ts.n === mk.n && !ts.p9 && ts.teacher === 'Edit after tampering', 'A: the copy back opens with the passphrase and has the edit; the tab kept its key, every class and its edit; the planted state is nowhere in it ' + JSON.stringify(ts).slice(0, 200));
  check(/Something other than Tally changed Tally's locked data in this browser\. This tab put its copy back\./.test(ts.toast) && /It was not added/.test(ts.toast), 'A: said plainly, with what was set aside: "' + ts.toast.slice(0, 200) + '…"');
  // B: everything cleared
  await T.evaluate(() => { window.__mark = 7; }); await Q.evaluate(() => localStorage.clear()); await T.waitForTimeout(1800); await T.evaluate(() => window.__tally.vault.flush());
  dq = await dumpQ(); txt = await openStore(); ts = await T.evaluate(() => ({ mark: window.__mark, n: window.__tally.state.order.length, covered: !document.querySelector('#vaultLock').classList.contains('hidden') }));
  check(ts.mark === 7 && ts.n === mk.n && !ts.covered && /Edit after tampering/.test(txt) && JSON.parse(dq)['tally.v1'] === NOTE2 && !badT(dq).length, 'B: localStorage.clear(): no reload, state kept, the locked copy and the note back ' + JSON.stringify(ts));
  // C: a locked copy made with ANOTHER passphrase put in its place
  const foreign = await T.evaluate(async () => { const k = await window.TallyVault.makeKey('someone else entirely here'); return JSON.stringify(await window.TallyVault.lock(k, 'store', JSON.stringify({ settings: {}, sections: {}, order: [] }))); });
  await Q.evaluate(t => localStorage.setItem('tally.v1.vault', t), foreign); await T.waitForTimeout(1800); await T.evaluate(() => window.__tally.vault.flush());
  txt = await openStore(); ts = await T.evaluate(() => ({ n: window.__tally.state.order.length, covered: !document.querySelector('#vaultLock').classList.contains('hidden'), key: window.__tally.vault.key }));
  check(!ts.covered && ts.key && ts.n === mk.n && /Edit after tampering/.test(txt) && (await Q.evaluate(() => localStorage.getItem('tally.v1.vault'))) !== foreign, 'C: a planted copy under another passphrase: the tab is not covered, its own copy is back, nothing lost');
  // the same envelope damaged under this tab's own salt
  const damaged = await T.evaluate(() => { const e = JSON.parse(localStorage.getItem('tally.v1.vault')); e.ct = (e.ct[0] === 'A' ? 'B' : 'A') + e.ct.slice(1); return JSON.stringify(e); });
  await Q.evaluate(t => localStorage.setItem('tally.v1.vault', t), damaged); await T.waitForTimeout(1500); await T.evaluate(() => window.__tally.vault.flush());
  check(!(await covered(T)) && /Edit after tampering/.test(await openStore()), '…and a copy under its own salt that does not open (changed text): its copy goes back too');
  // D: a planted plain state with a class, a key pair, a site key and a record, written three times
  await T.reload(); await T.waitForTimeout(500); await unlock(T, PASS); dls.length = 0;
  for (let i = 0; i < 3; i++) { await Q.evaluate(t => localStorage.setItem('tally.v1', t), planted); await T.waitForTimeout(1300); }
  await T.evaluate(() => window.__tally.vault.flush());
  const sd = await T.evaluate(([CODE, SITE, pd]) => { const X = window.__tally.state.exam; return { p9: !!window.__tally.state.sections['period-9'], pair: X.pairs.some(p => p.includes(pd)), site: X.sites.some(s => s.key === SITE), rec: !!X.recs[CODE], teacher: window.__tally.state.settings.teacherName, toast: document.querySelector('#toast').textContent }; }, [CODE, SITE, mk.pd]);
  const fd = dls.filter(d => /^tally-found-/.test(d.name)); const fdt = fd[0] ? fs.readFileSync(fd[0].file, 'utf8') : '';
  check(!sd.p9 && !sd.pair && !sd.site && !sd.rec && sd.teacher !== 'Planted', 'D: none of the planted class, key pair, site key, record or setting is in the state ' + JSON.stringify(sd).slice(0, 120));
  check(fd.length === 1 && JSON.parse(fdt).locked && !/Mallorie|period-9/.test(fdt), 'D: written three times, the found file is downloaded once, locked (' + fd.length + ')');
  check(/Unlocked Tally data was found in this browser \(1 class\)/.test(sd.toast) && /It was not added/.test(sd.toast) && (await Q.evaluate(() => localStorage.getItem('tally.v1'))) === NOTE2, 'D: the note is back, and the message says it was not added: "' + sd.toast.slice(0, 130) + '…"');
  check(await T.evaluate(() => JSON.parse(window.__tally.state.exam.pairs.length ? '1' : '0')) === 1 && (await T.evaluate(() => JSON.stringify(window.__tally.state.exam.pairs))) === mk.pairs, 'D: the tab\'s own key pairs as they were');
  // G1: a tab under the follow card (its key gone, the real state in memory) when another file removes the copy and plants a plain state
  const T2 = await open(ctx3); await unlock(T2, PASS); check(!(await covered(T2)) && await T2.evaluate(() => window.__tally.vault.key), 'G1: a second tab, unlocked');
  await T.evaluate(([a, b2]) => window.__tally.vault.change(a, b2), [PASS, PASS2]); await T.evaluate(() => window.__tally.vault.flush()); await T2.waitForTimeout(800);
  check(await covered(T2), 'G1: the passphrase changed in the first: the second is under the follow card');
  await T2.evaluate(() => { window.__mark = 5; }); const seen = [];
  await Q.evaluate(t => { localStorage.removeItem('tally.v1.vault'); localStorage.setItem('tally.v1', t); }, planted);
  for (let i = 0; i < 8; i++) { await T.waitForTimeout(300); seen.push(await dumpQ()); }
  const t2 = await T2.evaluate(() => ({ mark: window.__mark, plainReal: !!(window.__tally && !window.__tally.vault.on && window.__tally.state.order.length && !window.__tally.state.sections['period-9']) })).catch(() => ({ mark: 'gone' }));
  check(seen.every(d => !badT(d).length), 'G1: no dump of storage, taken every 0.3 s, ever holds a name, time setting or "d": of the real data');
  check(t2.mark === undefined && !t2.plainReal, 'G1: the covered tab did not go on in plain mode with the real state: it started over ' + JSON.stringify(t2));
  check(!(await covered(T)) && /Edit after tampering/.test(await T.evaluate(async p => { try { return (await window.TallyVault.openWith(p, localStorage.getItem('tally.v1.vault'), 'store')).text; } catch (e) { return 'refused'; } }, PASS2)), 'G1: the tab holding the key put its copy back');
  await T2.close();
  // G2: a Remove whose plain write fails leaves no 'remove' note behind
  const g2 = await T.evaluate(async p => { const orig = Storage.prototype.setItem; let once = true; Storage.prototype.setItem = function (k, v) { if (k === 'tally.v1' && once && v.length > 1000) { once = false; const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; } return orig.call(this, k, v); };
    let r = 'ok'; try { await window.__tally.vault.remove(p); } catch (e) { r = 'threw ' + e.name; } Storage.prototype.setItem = orig; return { r, on: window.__tally.vault.on, say: localStorage.getItem('tally.v1.vault.say'), copy: !!localStorage.getItem('tally.v1.vault') }; }, PASS2);
  check(/threw/.test(g2.r) && g2.on && g2.say == null && g2.copy, 'G2: Remove fails on a full storage: still locked, the copy back, and no note left behind ' + JSON.stringify(g2));
  await Q.evaluate(t => { localStorage.removeItem('tally.v1.vault'); localStorage.setItem('tally.v1', t); }, planted); await T.waitForTimeout(1800); await T.evaluate(() => window.__tally.vault.flush());
  dq = await dumpQ(); check(await T.evaluate(() => window.__tally.vault.on && window.__tally.vault.key) && JSON.parse(dq)['tally.v1'] === NOTE2 && !!JSON.parse(dq)['tally.v1.vault'] && !badT(dq).length, 'G2: then the attack: the tab stays locked, its copy is back, nothing plain');
  // G3: Clear all, then the locked Full save opened again (the same key in use): the old 'erase' note must not open with it
  const [gdl] = await Promise.all([T.waitForEvent('download'), T.evaluate(() => window.__tally.saveFull())]); const gsave = path.join(tmp, 'g3-full.json'); await gdl.saveAs(gsave);
  await more(T, '#btnSettings'); await T.waitForTimeout(300); await seeTab(T, '#wipe'); await T.click('#wipe'); await T.waitForTimeout(2200);
  check(!!(await Q.evaluate(() => localStorage.getItem('tally.v1.vault.say'))) && (await T.evaluate(() => window.__tally.state.order.length)) === 0, 'G3: Clear all: Tally empty, its erase note left for other tabs');
  await T.setInputFiles('#file', [gsave]); await T.waitForTimeout(500); await unlock(T, PASS2); await T.evaluate(() => window.__tally.vault.flush());
  check(await T.evaluate(() => window.__tally.vault.on && window.__tally.state.order.length > 0) && !(await Q.evaluate(() => localStorage.getItem('tally.v1.vault.say'))), 'G3: the locked save opened again: locked with its passphrase, and the old note is gone');
  await T.evaluate(() => { window.__mark = 9; }); await Q.evaluate(t => localStorage.setItem('tally.v1', t), planted); await T.waitForTimeout(1800);
  const g3 = await T.evaluate(() => ({ mark: window.__mark, p9: !!window.__tally.state.sections['period-9'], v1: localStorage.getItem('tally.v1') === window.__tally.vault.NOTE }));
  check(g3.mark === 9 && !g3.p9 && g3.v1, 'G3: a write to tally.v1 from another page does not reload the tab; it is set aside (F2) ' + JSON.stringify(g3));
  await ctx3.close();
  // the guard itself: a plain tab whose storage gets a locked copy it hasn't heard of yet never writes plain over it
  const ctx2 = await b.newContext(); const D = await open(ctx2); await D.evaluate(() => { window.__tally.state.settings.teacherName = 'D'; window.__tally.save(); });
  const fake = await A.evaluate(() => localStorage.getItem('tally.v1'));
  const g = await D.evaluate(env => { localStorage.setItem('tally.v1.vault', env); const before = localStorage.getItem('tally.v1'); const r = window.__tally.save(); return { r, same: localStorage.getItem('tally.v1') === before, covered: !document.querySelector('#vaultLock').classList.contains('hidden') }; }, JSON.stringify({ vault: 1, ctx: 'store', kdf: { alg: 'PBKDF2-SHA-256', iter: 600000, salt: 'AAAAAAAAAAAAAAAAAAAAAA==' }, enc: { alg: 'AES-256-GCM', iv: 'AAAAAAAAAAAAAAAA' }, zip: 'deflate-raw', ct: 'AAAA' }));
  check(g.r === false && g.same && g.covered, 'every plain write first looks for a locked copy: one there, it writes nothing and asks (' + JSON.stringify(g) + ')');
  await ctx2.close();
  check(errs.length === 0, 'no errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); done();
})();
