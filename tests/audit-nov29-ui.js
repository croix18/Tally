// Outside audit of 29 Nov 2026: the screen items (2, 5, 6, 7, 8, 10, 12 and the small ones). Each check that fixes
// something failed on main (afd9e58); the ones marked "guard" pin what was already right.
const { chromium, fs, path, exe, check, done, tmp, APP, SCRUB, pick } = require('./lib');
(async () => {
  const b = await chromium.launch({ executablePath: exe }); const errs = [];
  const fresh = async (vp = { width: 1400, height: 900 }) => { const ctx = await b.newContext({ viewport: vp, acceptDownloads: true }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); await p.goto('file://' + path.resolve(APP)); return { ctx, p }; };
  const oneClass = async p => { const ixl = fs.readdirSync('fixtures').find(f => f.startsWith('ixl_7T1A_scrubbed')); await p.setInputFiles('#file', [path.resolve('fixtures', ixl)]); await p.waitForTimeout(500);
    await p.fill('#rpText', fs.readFileSync('fixtures/focus_roster_scrubbed.txt', 'utf8')); await p.click('#rpSave'); await p.waitForTimeout(300);
    await p.setInputFiles('#file', [path.resolve('fixtures/focus_gradebook_scrubbed.csv')]); await p.waitForTimeout(600); await pick(p); await p.waitForTimeout(600); };
  const K = '1205050-7T1A';

  // ---- 2. a class name with markup in it, in the one dialog the audit named (its callers escape; seatConfirm takes HTML) ----
  { const { ctx, p } = await fresh(); await oneClass(p);
    await p.click(`[data-k="${K}"]`).catch(() => {}); await p.waitForTimeout(300); await p.click('#openSeating'); await p.waitForTimeout(400);
    await p.click('#seatSub [data-sub="room"]'); await p.waitForTimeout(300); await p.click('#rmTpl'); await p.waitForTimeout(300); await p.fill('#tplN', '24'); await p.click('[data-tpl="pairs"]'); await p.waitForTimeout(500);
    await p.click(`[data-k="${K}"]`).catch(() => {}); await p.waitForTimeout(300); await p.click('#openSeating'); await p.waitForTimeout(400);
    await p.click('#seatGen'); await p.waitForFunction(() => document.querySelectorAll('.cand button').length > 0, { timeout: 20000 }); await p.waitForTimeout(400);
    await p.click('#seatSave'); await p.waitForTimeout(400);
    for (const label of ['Tom & Jerry', '<img src=x onerror="window.__xss=1">']) {
      await p.evaluate(([K, label]) => { const T = window.__tally; T.state.sections[K].label = label; T.render(); }, [K, label]); await p.waitForTimeout(300);
      const has = await p.locator('#seatClear').count(); if (!has) { check(false, 'the seating chart was saved, so "Clear saved" shows'); break; }
      await p.click('#seatClear'); await p.waitForTimeout(200);
      const r = await p.evaluate(() => ({ text: document.querySelector('#modal .body p').textContent, img: !!document.querySelector('#modal img'), xss: !!window.__xss }));
      check(r.text.startsWith(label + "'s saved seating chart") && !r.img && !r.xss, 'guard: Clear saved chart shows the class name "' + label + '" as written, once escaped (no "&amp;", no image, no script): ' + JSON.stringify(r));
      await p.click('#mCancel'); await p.waitForTimeout(150); }
    await ctx.close(); }
  // Scrub's log put the file's name into the page as HTML (found while auditing item 2)
  { const ctx = await b.newContext(); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto('file://' + path.resolve(SCRUB));
    const dir = fs.mkdtempSync(path.join(tmp, 'scrubname-')); const f = path.join(dir, 'x<img src=q onerror="window.__xss=1">.csv'); fs.writeFileSync(f, 'Not,a,grid\n1,2,3\n');
    await p.setInputFiles('#file', [f]); await p.waitForTimeout(500);
    const r = await p.evaluate(() => ({ log: document.querySelector('#log').textContent, img: !!document.querySelector('#log img'), xss: !!window.__xss }));
    check(!r.img && !r.xss && r.log.includes('x<img src=q onerror="window.__xss=1">.csv'), 'Scrub names a file whose name holds markup as plain text (it made an image that ran a script): ' + JSON.stringify(r));
    await ctx.close(); }

  // ---- 6. weights that are all 0 ----------------------------------------------------------------------------------------
  { const { ctx, p } = await fresh(); await oneClass(p); await p.click('#openGrades'); await p.waitForTimeout(500); await p.click('#gradesWeights'); await p.waitForTimeout(250);
    const n = await p.locator('#modal [data-w]').count(); for (let k = 0; k < n; k++) await p.locator('#modal [data-w]').nth(k).fill('0');
    const z = await p.evaluate(() => ({ dis: document.querySelector('#wSave').disabled, say: document.querySelector('#wsum').textContent }));
    check(z.dis && /no student would have a grade/i.test(z.say), 'all three weights at 0: Save is off, and the dialog says why (every grade would be blank): ' + JSON.stringify(z));
    await p.locator('#modal [data-w]').nth(0).fill('100');
    const one = await p.evaluate(() => ({ dis: document.querySelector('#wSave').disabled, say: document.querySelector('#wsum').textContent }));
    check(!one.dis && one.say === 'Adds up to 100.', 'guard: one category at 100 and the rest at 0 can be saved: ' + JSON.stringify(one));
    await p.locator('#modal [data-w]').nth(0).fill('80');
    const odd = await p.evaluate(() => ({ dis: document.querySelector('#wSave').disabled, say: document.querySelector('#wsum').textContent }));
    check(!odd.dis && /^Adds up to 80: Focus weights normally total 100\.$/.test(odd.say), 'guard: a total other than 100 is still allowed, with the same note as before: ' + JSON.stringify(odd));
    // weight only on categories with no graded work: every grade would be blank too. Focus would show none either, so it
    // can be right (the term's first day); Save stays, and the dialog names the categories and says what will happen.
    await p.click('#mCancel'); await p.waitForTimeout(150);
    await p.evaluate(K => { const T = window.__tally; const s = T.state.sections[K]; s.grades.assignments = s.grades.assignments.filter(a => window.__all.catIn(s, a) !== 'Participation'); T.save(); T.render(); }, K);
    await p.waitForTimeout(300); await p.click('#gradesWeights'); await p.waitForTimeout(250);
    const names = await p.$$eval('#modal .field label', ls => ls.map(l => l.textContent));
    for (let k = 0; k < n; k++) await p.locator('#modal [data-w]').nth(k).fill(names[k] === 'Participation' ? '10' : '0');
    const blank = await p.evaluate(() => ({ dis: document.querySelector('#wSave').disabled, say: document.querySelector('#wsum').textContent }));
    check(!blank.dis && /Participation/.test(blank.say) && /no graded work/i.test(blank.say) && /every grade would be blank/i.test(blank.say), 'weight only on Participation, which has no graded work in any class: the dialog names it and says every grade would be blank (main said only "Adds up to 10"): ' + JSON.stringify(blank));
    await p.locator('#modal [data-w]').nth(names.indexOf('Assessments')).fill('70');
    const fine = await p.evaluate(() => document.querySelector('#wsum').textContent);
    check(fine === 'Adds up to 80: Focus weights normally total 100.', 'guard: once a weighted category has work, the note is the usual one: ' + fine);
    await p.click('#mCancel'); await ctx.close(); }

  // ---- 7. Cancel in the data-set editor leaves the data set as it was ---------------------------------------------------
  { const { ctx, p } = await fresh(); await oneClass(p);
    await p.evaluate(K => { const T = window.__tally; T.state.custom = [{ id: 'cx1', label: 'Minutes to school', unit: 'minutes', prep: 'acc', values: { [K]: [5, 10, 15] } }]; T.save(); }, K);
    const was = await p.evaluate(() => JSON.stringify(window.__tally.state.custom));
    await p.evaluate(() => window.__all.openCustomEditor('cx1')); await p.waitForTimeout(200);
    await p.fill('#cLabel', 'Changed my mind'); await p.fill('#cUnit', 'hours'); await p.click('#modal [data-cprep="on"]'); await p.waitForTimeout(200);
    const mid = await p.evaluate(() => ({ label: document.querySelector('#cLabel').value, unit: document.querySelector('#cUnit').value, on: document.querySelector('#modal [data-cprep="on"]').classList.contains('on') }));
    check(mid.label === 'Changed my mind' && mid.unit === 'hours' && mid.on, 'guard: switching the course keeps what was typed in the open editor: ' + JSON.stringify(mid));
    await p.click('#mCancel'); await p.waitForTimeout(150);
    const after = await p.evaluate(() => JSON.stringify(window.__tally.state.custom));
    check(after === was, 'Cancel after switching the course leaves the data set exactly as it was (main changed its course, name and unit): ' + after);
    await p.evaluate(() => window.__all.openCustomEditor('cx1')); await p.waitForTimeout(200); await p.click('#modal [data-cprep="on"]'); await p.waitForTimeout(200); await p.fill('#cLabel', 'Minutes to school'); await p.click('#cSave'); await p.waitForTimeout(200);
    const saved = await p.evaluate(() => { const c = window.__tally.state.custom; return { n: c.length, prep: c[0].prep, label: c[0].label, id: c[0].id }; });
    check(saved.n === 1 && saved.prep === 'on' && saved.label === 'Minutes to school' && saved.id === 'cx1', 'guard: Save after switching keeps one data set, now on-level: ' + JSON.stringify(saved));
    await ctx.close(); }

  // ---- 8. what a screen reader is told ----------------------------------------------------------------------------------
  { const { ctx, p } = await fresh(); await oneClass(p); await p.click('#btnHome'); await p.waitForTimeout(400);
    const card = await p.evaluate(() => { const c = document.querySelector('.hcard'); const ids = (c.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean); const desc = ids.map(id => (document.getElementById(id) || {}).textContent || '').join(' ').replace(/\s+/g, ' ').trim();
      const nums = [...c.querySelectorAll('.hnums b')].map(x => x.textContent.trim()); return { label: c.getAttribute('aria-label'), desc, nums }; });
    check(/^Open /.test(card.label) && /IXL work at goal/.test(card.desc) && /Focus average/.test(card.desc) && /Missing work/.test(card.desc) && /Sliding/.test(card.desc) && card.nums.every(n => card.desc.includes(n)), 'an Overview card is still announced as "Open <class>", and now also describes its four numbers (they were hidden behind the label): ' + JSON.stringify(card));
    const mains = await p.evaluate(() => [...document.querySelectorAll('main,[role="main"]')].filter(e => e.offsetParent !== null || e.getClientRects().length).map(e => e.id));
    check(mains.length === 1 && mains[0] === 'app', 'one main landmark on the page, around what is showing: ' + JSON.stringify(mains));
    await p.click(`.hcard[data-go="${K}"]`); await p.waitForTimeout(300); await p.click('#openGrades'); await p.waitForTimeout(500);
    const sel = await p.evaluate(() => [...document.querySelectorAll('select[data-cat]')].map(s => [s.dataset.cat, s.getAttribute('aria-label')]));
    check(sel.length > 5 && sel.every(([n, l]) => l === 'Category for ' + n), 'every assignment\'s category menu is named for its assignment (' + sel.length + '): ' + JSON.stringify(sel.slice(0, 2)));
    // a choice in "How Focus counts these" keeps the keyboard where it was, and the dialog keeps its name
    await p.evaluate(K => { const T = window.__tally; const s = T.state.sections[K]; const gb = s.grades; gb.assignments.push({ name: 'Worksheet 9', category: 'Classwork', max: null, values: gb.students.map((_, i) => i < 6 ? 4 : null), status: gb.students.map((_, i) => i < 6 ? 'score' : 'blank'), missing: 0, excused: 0, due: '', assignedOn: '' }); T.save(); window.__all.openGbQuestions(s); }, K);
    await p.waitForTimeout(250); await p.focus('#modal [data-ec="Worksheet 9"][data-rule="ec"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    const f1 = await p.evaluate(() => { const a = document.activeElement; const m = document.querySelector('#modal'); const lb = m.getAttribute('aria-labelledby'); return { on: a && a.dataset ? a.dataset.ec + '/' + a.dataset.rule : a && a.tagName, pressed: a && a.getAttribute('aria-pressed'), name: lb && document.getElementById(lb) ? document.getElementById(lb).textContent : null, label: m.getAttribute('aria-label') }; });
    check(f1.on === 'Worksheet 9/ec' && f1.pressed === 'true', 'after choosing "Extra credit" with the keyboard, focus is on that choice again (it fell to the page): ' + JSON.stringify(f1));
    check(/^How Focus counts these/.test(f1.name || '') && !f1.label, 'and the dialog is still named by its title after the redraw (the name pointed at nothing; no "Settings" left over): ' + JSON.stringify(f1));
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    // removing a print: focus goes to the next print's Remove, then to Done
    await p.evaluate(K => { const T = window.__tally; const s = T.state.sections[K]; const st = s.grades.students; s.reportLog = { [T.norm(st[0])]: [{ date: '2026-11-13', grade: 80, missing: 0, ixl: 3 }, { date: '2026-11-20', grade: 81, missing: 0, ixl: 4 }], [T.norm(st[1])]: [{ date: '2026-11-13', grade: 70, missing: 1, ixl: 2 }] }; T.save(); window.__all.openRemovePrint(s); }, K);
    await p.waitForTimeout(250); const rows0 = await p.locator('#modal [data-rmprint]').count();
    await p.focus('#modal [data-rmprint]'); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
    const f2 = await p.evaluate(() => { const a = document.activeElement; return { rows: document.querySelectorAll('#modal [data-rmprint]').length, inModal: !!(a && a.closest('#modal')), what: a && (a.dataset.rmprint ? 'remove ' + a.dataset.rmprint : a.id || a.className) }; });
    check(rows0 === 2 && f2.rows === 1 && f2.inModal && /^remove /.test(f2.what), 'after removing a print, focus is on the next print\'s Remove button, inside the dialog: ' + JSON.stringify(f2));
    await p.keyboard.press('Enter'); await p.waitForTimeout(400);
    const f3 = await p.evaluate(() => { const a = document.activeElement; return { rows: document.querySelectorAll('#modal [data-rmprint]').length, inModal: !!(a && a.closest('#modal')), what: a && (a.id || a.className) }; });
    check(f3.rows === 0 && f3.inModal && f3.what === 'mCancel', 'and after the last one, on Done: ' + JSON.stringify(f3));
    await p.keyboard.press('Escape'); await ctx.close(); }

  // ---- 10. a photo in a Seating Chart backup is redrawn as a small JPEG; an SVG one runs nothing ---------------------------
  { const { ctx, p } = await fresh();
    const r = await p.evaluate(async () => { const svg = 'data:image/svg+xml;base64,' + btoa('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="50" onload="window.__xss=1"><script>window.__xss=2</script><rect width="40" height="50" fill="red"/></svg>');
      const c = document.createElement('canvas'); c.width = 30; c.height = 30; c.getContext('2d').fillRect(0, 0, 30, 30); const png = c.toDataURL('image/png');
      const a = await window.__all.shrinkPhoto(svg), b = await window.__all.shrinkPhoto(png); const RE = window.__all.PHOTO_RE; return { svg: a == null ? null : RE.test(a) && a.slice(0, 23), png: b && RE.test(b) && b.slice(0, 23), xss: window.__xss || 0 }; });
    check(r.xss === 0 && (r.svg === null || r.svg === 'data:image/jpeg;base64,') && r.png === 'data:image/jpeg;base64,', 'guard: an SVG "photo" runs no script and comes out as a JPEG or not at all; a PNG comes out as a JPEG: ' + JSON.stringify(r));
    await ctx.close(); }

  // ---- 12. the scatter's card stays on the chart on a phone -------------------------------------------------------------
  for (const w of [320, 360]) { const { ctx, p } = await fresh({ width: w, height: 740 }); await oneClass(p); await p.click('#openGrades'); await p.waitForTimeout(600);
    const dots = await p.locator('.scatter .ptg').count(); let worst = null;
    for (let k = 0; k < dots; k++) { await p.locator('.scatter .ptg').nth(k).scrollIntoViewIfNeeded(); await p.locator('.scatter .ptg').nth(k).click({ force: true }); await p.waitForTimeout(60);
      const r = await p.evaluate(() => { const pop = document.querySelector('.scpop'); if (!pop || pop.hidden) return null; const a = pop.getBoundingClientRect(), s = pop.closest('.scwrap').getBoundingClientRect(); return { l: a.left - s.left, r: s.right - a.right, vw: document.documentElement.clientWidth - a.right, vl: a.left, pw: a.width, sw: s.width }; });
      if (r && (!worst || Math.min(r.l, r.r, r.vw, r.vl) < Math.min(worst.l, worst.r, worst.vw, worst.vl))) worst = r;
      await p.keyboard.press('Escape'); }
    check(dots >= 8 && worst && worst.l >= 0 && worst.r >= 0 && worst.vl >= 0 && worst.vw >= 0, `at ${w} px wide every dot's card stays inside the chart and the screen (${dots} dots; the tightest: ${JSON.stringify(worst)})`);
    await ctx.close(); }

  // ---- the small ones -------------------------------------------------------------------------------------------------
  { const { ctx, p } = await fresh(); await oneClass(p);
    const css = await p.evaluate(() => { const out = []; for (const sh of document.styleSheets) { let rules; try { rules = sh.cssRules; } catch (e) { continue; } for (const r of rules) if (r.selectorText) out.push(r.selectorText); } return out; });
    const loose = css.filter(s => s.split(',').some(x => /^\s*\.letters i\.[A-F]\s*$/.test(x)));
    const dup = css.filter(s => { const parts = s.split(',').map(x => x.trim()); return new Set(parts).size !== parts.length; });
    check(!loose.length, 'the letter-grade washes are scoped to the two places that show them, not to every ".letters" on any page: ' + JSON.stringify(loose));
    check(!dup.length, 'no selector lists the same selector twice: ' + JSON.stringify(dup));
    // the course-settings file input lets the same file be chosen again after a mistake
    await p.evaluate(() => window.__tally.openSettings(undefined, 'course')).catch(() => {}); await p.click(`[data-k="${K}"]`).catch(() => {}); await p.waitForTimeout(200);
    await p.evaluate(K => window.__tally.openSettings(K, 'course'), K); await p.waitForTimeout(300);
    const bad = path.join(tmp, 'not-course.json'); fs.writeFileSync(bad, '{"tally":"something else"}');
    await p.setInputFiles('#courseFile', [bad]); await p.waitForTimeout(400);
    const v = await p.evaluate(() => { const i = document.querySelector('#courseFile'); return { value: i ? i.value : '(gone)', toast: document.querySelector('#toast').textContent }; });
    check(v.value === '' && /not a Tally course settings file/.test(v.toast), 'after a file that is not a course settings file, the picker is cleared, so choosing the corrected file of the same name works: ' + JSON.stringify(v));
    await ctx.close(); }

  check(!errs.length, 'no page errors: ' + errs.slice(0, 3).join(' | '));
  await b.close(); done();
})().catch(e => { console.error(e); process.exit(1); });
