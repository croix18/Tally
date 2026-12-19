// The passphrase and several tabs (19 Dec 2026; R6 of the brief for Croix's "Yes" to the passphrase). A tab that doesn't hold
// the key never writes over the locked store; a tab follows when another sets, changes or removes the passphrase; the 14 Nov
// merge keeps working when both hold the key. Break-in 4: one tab sets a passphrase while the other has unsaved edits.
const { chromium, fs, path, exe, check, done, APP, pick, more } = require('./lib');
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
  await A.evaluate(p => window.__tally.vault.set(p), PASS); await A.evaluate(() => window.__tally.vault.flush()); await B.waitForTimeout(800);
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
  // A changes the passphrase: B follows
  await A.evaluate(([a, b]) => window.__tally.vault.change(a, b), [PASS, PASS2]); await A.evaluate(() => window.__tally.vault.flush()); await B.waitForTimeout(800);
  check(await covered(B) && /changed in another Tally tab/.test(await B.textContent('#vaultLock')), 'A changes the passphrase: B covers itself and asks for the new one');
  await unlock(B, PASS); check(await covered(B), '…the old one no longer opens it');
  await unlock(B, PASS2); check(!(await covered(B)) && (await B.evaluate(() => window.__tally.state.settings.teacherName)) === 'Both ways', '…the new one does');
  // a tab locked at boot holds no state and writes nothing
  const C = await open(ctx); check(await covered(C) && (await C.evaluate(() => typeof window.__tally)) === 'undefined', 'a third tab opens on the lock card');
  await A.evaluate(() => { window.__tally.state.settings.teacherName = 'While C waits'; window.__tally.save(); }); await A.evaluate(() => window.__tally.vault.flush()); await C.waitForTimeout(500);
  check(await covered(C), '…and stays there while A saves');
  // A removes it: B drops to plain, C starts plain
  await A.evaluate(p => window.__tally.vault.remove(p), PASS2); await B.waitForTimeout(1500); await C.waitForTimeout(500);
  const st = await ls(A); check(!st['tally.v1.vault'] && JSON.parse(st['tally.v1']).sections, 'A removes the passphrase: plain again, no locked copy');
  check(!(await covered(B)) && !(await B.evaluate(() => window.__tally.vault.on)) && /removed in another Tally tab/.test(await B.textContent('#toast')), 'B follows: unlocked, and says so');
  check(!(await covered(C)) && (await C.evaluate(() => window.__tally.state.settings.teacherName)) === 'While C waits', 'C, which was waiting at the card, starts over plain with everything');
  await B.evaluate(() => { window.__tally.state.settings.teacherName = 'Plain again'; window.__tally.save(); }); await A.waitForTimeout(500);
  check((await A.evaluate(() => window.__tally.state.settings.teacherName)) === 'Plain again' && JSON.parse((await ls(A))['tally.v1']).settings.teacherName === 'Plain again', 'plain tabs merge as before');
  // the guard itself: a plain tab whose storage gets a locked copy it hasn't heard of yet never writes plain over it
  const ctx2 = await b.newContext(); const D = await open(ctx2); await D.evaluate(() => { window.__tally.state.settings.teacherName = 'D'; window.__tally.save(); });
  const fake = await A.evaluate(() => localStorage.getItem('tally.v1'));
  const g = await D.evaluate(env => { localStorage.setItem('tally.v1.vault', env); const before = localStorage.getItem('tally.v1'); const r = window.__tally.save(); return { r, same: localStorage.getItem('tally.v1') === before, covered: !document.querySelector('#vaultLock').classList.contains('hidden') }; }, JSON.stringify({ vault: 1, ctx: 'store', kdf: { alg: 'PBKDF2-SHA-256', iter: 600000, salt: 'AAAAAAAAAAAAAAAAAAAAAA==' }, enc: { alg: 'AES-256-GCM', iv: 'AAAAAAAAAAAAAAAA' }, zip: 'deflate-raw', ct: 'AAAA' }));
  check(g.r === false && g.same && g.covered, 'every plain write first looks for a locked copy: one there, it writes nothing and asks (' + JSON.stringify(g) + ')');
  await ctx2.close();
  check(errs.length === 0, 'no errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); done();
})();
