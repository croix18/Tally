// Outside audit of 29 Nov 2026, items 3, 4 and 10: names that are also JavaScript's own (an assignment called
// "constructor"), quotes inside a CSV field, and the photos a Seating Chart backup may carry. Each check that fixes
// something failed on main (afd9e58); the ones marked "guard" pin what was already right.
const { chromium, fs, path, exe, check, done, tmp, APP, pick, fullSave, legacyOf } = require('./lib');
const P = require('../parser.js'); const C = require('../examcore.js');
const PROTO = ['constructor', 'toString', '__proto__', 'valueOf', 'hasOwnProperty'];
(async () => {
  // ---- 3. ExamCore: a question id or a student name that is a built-in key --------------------------------------------
  { const r = PROTO.map(id => { try { const v = C.readRecord({ parts: [{ id, v: 'right' }, { id: '2a', v: 'wrong' }, { id: '2b', v: 'right' }] }); return v.questions.map(q => q.q + ':' + q.parts.length).join(' '); } catch (e) { return 'THROWS ' + e.message; } });
    check(r.every((x, k) => x === PROTO[k] + ':1 2:2'), 'readRecord groups a question whose id is "constructor", "toString", "__proto__"… like any other (it threw): ' + JSON.stringify(r)); }
  { const rec = (n, code, started) => ({ code, n, sec: 'S', course: 'm7', unit: 3, scope: '', started, finished: started + 1500e3, opened: 1, ok: true, seconds: 1500 });
    const base = Date.UTC(2026, 10, 30, 13, 0); const out = PROTO.map(n => { try { const recs = [rec(n, 'A0000000000' + 1, base), rec(n, 'A0000000000' + 2, base + 60e3), rec('Real, Kid', 'A0000000000' + 3, base + 120e3)];
      const f = C.flags({ sec: 'S', prep: 'on', course: 'm7', unit: 3, scope: '', rows: [], recs, fails: {}, picks: {}, period: null }); return f.filter(x => x.kind === 'twice').map(x => x.names.join()).join('|'); } catch (e) { return 'THROWS ' + e.message; } });
    check(out.every((x, k) => x === PROTO[k]), 'flags says a student named "constructor" (or "toString", "__proto__"…) has two tests, as it would for anyone (it threw or said nothing): ' + JSON.stringify(out)); }

  // ---- 4. quotes in a CSV --------------------------------------------------------------------------------------------
  { // main's reader, kept here verbatim: every file Tally ships with must read exactly as it did
    const OLD = (text, delim) => { if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1); delim = delim || (() => { let q = false, tabs = 0, commas = 0; for (let i = 0; i < text.length; i++) { const ch = text[i]; if (ch === '"') { if (q && text[i + 1] === '"') i++; else q = !q; } else if (!q) { if (ch === '\t') tabs++; else if (ch === ',') commas++; else if (ch === '\n' || ch === '\r') { if (tabs + commas) break; } } } return tabs > commas ? '\t' : ','; })();
      const rows = []; let row = [], field = '', q = false;
      for (let i = 0; i < text.length; i++) { const ch = text[i]; if (q) { if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += ch; } else if (ch === '"') q = true; else if (ch === delim) { row.push(field); field = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(field); rows.push(row); row = []; field = ''; } else field += ch; }
      if (field.length || row.length) { row.push(field); rows.push(row); }
      return rows.map(r => r.map(v => (v == null || String(v).trim() === '') ? null : (delim === '\t' ? String(v).trim() : v))); };
    const files = fs.readdirSync('fixtures').filter(f => /\.(csv|txt)$/.test(f) || f === 'gb_focus_tab.xls');
    const differ = files.filter(f => { const t = fs.readFileSync(path.join('fixtures', f), 'utf8'); return JSON.stringify(P.csvToRows(t)) !== JSON.stringify(OLD(t)); });
    check(files.length >= 13 && !differ.length, 'guard: all ' + files.length + ' CSV and text fixtures (the Focus gradebooks with their multi-line quoted headers, the IXL grids, the rosters) read exactly as before: ' + JSON.stringify(differ));
    const multi = P.csvToRows(fs.readFileSync('fixtures/focus_gradebook_scrubbed.csv', 'utf8'));
    check(multi[0].length === 17 && /^Whiteboard Practice Week 9\/21\n[\s\S]*5 Points[\s\S]*Due 09\/25$/.test(multi[0][4]) && multi.length === 25, 'guard: a Focus header cell that spans eleven lines is one cell (17 columns, 25 rows)');
    const R = t => { try { return P.csvToRows(t); } catch (e) { return 'ERR ' + e.message; } };
    const bob = R('Student,Score\r\nRobert "Bob" Smith,9\r\nAda Lovelace,10\r\n');
    check(JSON.stringify(bob) === JSON.stringify([['Student', 'Score'], ['Robert "Bob" Smith', '9'], ['Ada Lovelace', '10']]), 'a quote inside a field is a character of that field: Robert "Bob" Smith keeps his quotes, and the rows after him are unchanged (main read "Robert Bob Smith"): ' + JSON.stringify(bob));
    const inch = R('Assignment,Points\nUnit 5" ruler task,10\nUnit 6 Quiz,20\nUnit 7 Quiz,30\n');
    check(JSON.stringify(inch) === JSON.stringify([['Assignment', 'Points'], ['Unit 5" ruler task', '10'], ['Unit 6 Quiz', '20'], ['Unit 7 Quiz', '30']]), 'one stray quote mid-field (5" ruler) no longer swallows every row after it (main: 2 rows instead of 4): ' + JSON.stringify(inch));
    const dbl = R('"a ""b"" c",2\n');
    check(JSON.stringify(dbl) === JSON.stringify([['a "b" c', '2']]), 'guard: a quoted field with doubled quotes reads a "b" c: ' + JSON.stringify(dbl));
    const sp = R('name,x\n "Lee, Ann",3\n');
    check(JSON.stringify(sp) === JSON.stringify([['name', 'x'], [' "Lee', ' Ann"', '3']]), 'a quote after a leading space is a character, as Excel and RFC 4180 read it (the comma inside splits the cell): ' + JSON.stringify(sp));
    const open = R('Student,Score\n"Lovelace, Ada,10\nTuring, Alan,9\n');
    check(typeof open === 'string' && /quotation mark/.test(open) && /line 2/.test(open), 'a quote that never closes is an error naming the line it opened on, not one cell holding the rest of the file: ' + JSON.stringify(open));
    const tsv = R('Name\tNote\nAda\tsaid "hi"\n');
    check(JSON.stringify(tsv) === JSON.stringify([['Name', 'Note'], ['Ada', 'said "hi"']]), 'and the same in a tab-separated file: ' + JSON.stringify(tsv));
    const sn = R('Unit 5" ruler\tPoints\nLee, Ann\t1\n');
    check(JSON.stringify(sn) === JSON.stringify([['Unit 5" ruler', 'Points'], ['Lee, Ann', '1']]), 'a stray quote in the header no longer turns a tab-separated file into a comma one: ' + JSON.stringify(sn)); }

  // ---- 3. the Focus grade with assignments and students named like built-ins: every grade still equals Focus's --------
  const b = await chromium.launch({ executablePath: exe }); const errs = [];
  const fresh = async () => { const ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); await p.goto('file://' + path.resolve(APP)); return { ctx, p }; };
  const oneClass = async (p, gbText, name) => { const ixl = fs.readdirSync('fixtures').find(f => f.startsWith('ixl_7T1A_scrubbed')); await p.setInputFiles('#file', [path.resolve('fixtures', ixl)]); await p.waitForTimeout(500);
    await p.fill('#rpText', fs.readFileSync('fixtures/focus_roster_scrubbed.txt', 'utf8')); await p.click('#rpSave'); await p.waitForTimeout(300);
    const f = path.join(tmp, name); fs.writeFileSync(f, gbText); await p.setInputFiles('#file', [f]); await p.waitForTimeout(700); await pick(p); await p.waitForTimeout(700); };
  const grades = p => p.evaluate(() => { const T = window.__tally; const s = T.state.sections[T.state.order[0]]; if (!s.grades) return null; const gs = T.gradeAll(s); const ov = s.grades.overall;
    return { n: gs.length, match: gs.filter((g, i) => ov[i] != null && g && g.rounded === ov[i]).length, withFocus: ov.filter(v => v != null).length, pct: gs.map(g => g && g.pct), names: s.grades.assignments.map(a => a.name), polluted: ['earned', 'possible', 'w', 'n', 'pct'].filter(k => k in Object || k in Object.prototype || k in Function.prototype) }; });
  const src = fs.readFileSync('fixtures/focus_gradebook_scrubbed.csv', 'utf8');
  const rename = t => t.replace('"2.03 Worksheet\n', '"constructor\n').replace('"Worksheet 1.4\n', '"toString\n').replace('"Unit 1 Notebook Check\n', '"__proto__\n').replace('"2.02 Worksheet\n', '"valueOf\n').replace('"Unit 1 Vocabulary Quiz\n', '"hasOwnProperty\n');
  let plain;
  { const { ctx, p } = await fresh(); await oneClass(p, src, 'focus_gradebook_plain.csv'); plain = await grades(p); await ctx.close(); }
  check(plain && plain.match === plain.withFocus && plain.n === 23, 'guard: the scrubbed real class matches Focus\'s Grade column for every student (' + (plain && plain.match) + ' of ' + (plain && plain.withFocus) + ')');
  { const { ctx, p } = await fresh(); await oneClass(p, rename(src), 'focus_gradebook_proto.csv'); const r = await grades(p);
    check(r && r.names.filter(n => PROTO.includes(n)).length === 5, 'the gradebook reads its five assignments named constructor, toString, __proto__, valueOf, hasOwnProperty: ' + JSON.stringify(r && r.names));
    check(r && r.match === r.withFocus, 'and every grade still equals Focus\'s Grade column (main: 3 of 23; the names were looked up as Object\'s own properties): ' + (r && r.match) + ' of ' + (r && r.withFocus));
    check(r && r.pct.every((v, i) => Math.abs(v - plain.pct[i]) < 1e-9), 'and every unrounded grade is the one the same file gives with ordinary names');
    check(r && !r.polluted.length, 'nothing was written onto Object itself: ' + JSON.stringify(r && r.polluted));
    // the category a teacher sets by hand on "__proto__" stays set, survives a reload and moves the grade the way it should
    const set = await p.evaluate(() => { const T = window.__tally; const s = T.state.sections[T.state.order[0]]; const g = T.gradingFor(s.prep); const before = T.gradeAll(s).map(x => x && x.pct);
      g.map['__proto__'] = 'Classwork'; g.how['__proto__'] = 'user'; T.save(); const after = T.gradeAll(s).map(x => x && x.pct);
      return { kept: g.map['__proto__'], how: g.how['__proto__'], own: Object.keys(g.map).includes('__proto__'), moved: after.some((v, i) => v !== before[i]) }; });
    check(set.kept === 'Classwork' && set.how === 'user' && set.own && set.moved, 'a category set by hand on an assignment named "__proto__" is kept as that assignment\'s and changes the grades: ' + JSON.stringify(set));
    await p.reload(); await p.waitForTimeout(800);
    const back = await p.evaluate(() => { const T = window.__tally; const s = T.state.sections[T.state.order[0]]; return T.gradingFor(s.prep).map['__proto__'] || null; });
    check(back === 'Classwork', 'and it is still "Classwork" after a reload: ' + back);
    await ctx.close(); }
  { const stu = src.replace('SUTTER, HAYDEN SKYLER', 'constructor').replace('LOWELL CALDER, CASEY DE LOS AVERY', '__proto__').replace('INGRAM, SHILOH PHOENIX', 'toString');
    const { ctx, p } = await fresh(); await oneClass(p, stu, 'focus_gradebook_protostu.csv'); const r = await grades(p);
    const names = await p.evaluate(() => { const T = window.__tally; const s = T.state.sections[T.state.order[0]]; return s.grades.students.slice(); });
    check(r && r.match === r.withFocus && r.n === 23, 'students named constructor, __proto__ and toString: all 23 read and every grade equals Focus\'s (' + (r && r.match) + ' of ' + (r && r.withFocus) + ')');
    check(['constructor', '__proto__', 'toString'].every(n => names.some(x => x === n || x.startsWith(n + ' '))), 'and each keeps its own row under its own name: ' + JSON.stringify(names.slice(0, 3)));
    await ctx.close(); }
  // the IXL side: a pool student and a Quickview student named "Constructor"
  { const { ctx, p } = await fresh(); const pdf = fs.readFileSync('fixtures/ixl_quickview.pdf').toString('base64'); const ans = JSON.parse(fs.readFileSync('fixtures/ixl_quickview.json', 'utf8'));
    const r = await p.evaluate(async ({ b64, first }) => { const T = window.__tally; const u8 = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); const pages = await T.pdfTextPages(u8.buffer); let hits = 0;
      pages.forEach(pg => pg.forEach(i => { if (i.s.trim() === first) { i.s = 'Constructor'; hits++; } }));
      let fx; try { fx = T.parseIxlQuickviewPdf(pages); } catch (e) { return { err: e.message, hits }; }
      return { hits, n: fx && fx.students.length, first: fx && fx.students[0] && fx.students[0].name, rows: fx && fx.students[0] && fx.students[0].rows.length }; }, { b64: pdf, first: ans.students[0].display });
    check(r.hits >= 1 && r.n === ans.students.length && r.first === 'Constructor' && r.rows === ans.students[0].rows.length, 'IXL Quickview: a student whose name reads "Constructor" is one student with all ' + ans.students[0].rows.length + ' of his skills: ' + JSON.stringify(r));
    const ix = await p.evaluate(() => { const T = window.__tally; const sec = { students: ['Constructor', 'Ada Lovelace', 'Constructor', 'toString'], pool: false }; return T.ixlList(sec).map(x => x.key); });
    check(JSON.stringify(ix) === JSON.stringify(['Constructor#0', 'Ada Lovelace#0', 'Constructor#1', 'toString#0']), 'an IXL class with two students named "Constructor" keys them #0 and #1, like any two students of one name: ' + JSON.stringify(ix));
    await ctx.close(); }

  // ---- 3, second pass (counter-review): every what-if, plan and report reads a built-in name like any other ---------------
  { const ren = (t, names) => t.replace('"Unit 1 Assessment\n', '"' + names[0] + '\n').replace('"2.03 Worksheet\n', '"' + names[1] + '\n').replace('"Squares and Cubes Quiz\n', '"' + names[2] + '\n')
      .replace(/("1111860421","","SUTTER, HAYDEN SKYLER","[^"]*","[^"]*","[^"]*",)"[^"]*"/, '$1"LATE"');   // a Focus text code in the renamed quiz, for the "How Focus counts these" what-ifs
    const PN = ['constructor', 'toString', '__proto__'], CN = ['Kappa Check', 'Lambda Sheet', 'Mu Check'];
    const take = async names => { const { ctx, p } = await fresh(); await oneClass(p, ren(src, names), 'focus_gradebook_ren_' + names[0].replace(/\W/g, '') + '.csv');
      const out = await p.evaluate(names => { const T = window.__tally, A = window.__all; const s = T.state.sections[T.state.order[0]]; const g = T.gradingFor(s.prep);
        [['Assessments', 0], ['Classwork', 1], ['Assessments', 2]].forEach(([c, k]) => { g.map[names[k]] = c; g.how[names[k]] = 'user'; }); g.codes.LATE = 'zero';
        // one student with everything in and full marks except a low first take on the renamed unit assessment: the quickest
        // way to the next letter is a retake of it
        const gb = s.grades; const rows0 = A.gbRows(s); const k0 = rows0.findIndex(r => r && r.ixl != null); gb.assignments.forEach(a => { if (!(a.max > 0)) return; a.status[k0] = 'score'; a.values[k0] = a.max; }); const t0 = gb.assignments.find(a => a.name === names[0]); t0.values[k0] = 0; const t2 = gb.assignments.find(a => a.name === names[2]); t2.values[k0] = Math.round(t2.max * 0.4); T.save();
        const o = A.openSec(s); const rows = A.gbRows(s); const r = [];
        o.grades.students.forEach((_, i) => { const q = A.quickestPath(s, o, i, rows[i] ? rows[i].ixl : null); r.push(JSON.stringify(q && q.plan ? q.plan.map(x => [x.kind, x.a && x.a.name, x.to, x.after]) : q && q.top));
          r.push(A.whatIfMarkup(o, i, null).replace(/\s+/g, ' ')); r.push(A.studentReportSection(s, i, rows[i]).replace(/\s+/g, ' ').replace(/\d{1,2}:\d\d\s*[ap]m/gi, ''));
          r.push(String(A.gradeWith(o, i, { [names[2]]: 27 }).pct)); });
        const q = A.gbQuestions(s); r.push(JSON.stringify(q.codes.map(c => [c.code, c.zeroErr, c.outErr])));
        return { r, why: (() => { const q = A.quickestPath(s, o, k0, rows[k0].ixl); return q && { top: q.top, blocked: q.retakeBlocked, base: q.base && q.base.rounded, target: q.target }; })(), retakes: o.grades.students.map((_, i) => { const q = A.quickestPath(s, o, i, rows[i] ? rows[i].ixl : null); return q && q.retakes ? q.retakes.map(x => x.a.name) : []; }).flat() }; }, names);
      await ctx.close(); return out; };
    const proto = await take(PN), ctrl = await take(CN);
    const norm = t => PN.reduce((x, n, k) => x.split(n).join(CN[k]), t);
    const diff = proto.r.map((t, k) => norm(t) === ctrl.r[k] ? null : k).filter(k => k != null);
    check(ctrl.retakes.includes(CN[0]) && proto.retakes.includes('constructor'), 'a student whose quickest path needs a retake on the assessment named "constructor" is offered it, as with an ordinary name (main never offered it): ' + JSON.stringify([proto.retakes, ctrl.retakes, ctrl.why]));
    check(!diff.length && proto.r.length === ctrl.r.length, 'with columns named constructor, toString and __proto__, every student\'s quickest path, what-ifs, weekly report, a what-if on __proto__ and the Focus-code what-ifs read exactly as with ordinary names (' + proto.r.length + ' compared; first difference ' + (diff.length ? JSON.stringify([norm(proto.r[diff[0]]).slice(0, 160), ctrl.r[diff[0]].slice(0, 160)]) : 'none') + ')'); }

  // ---- 3, second pass: a hand-set category on a built-in name survives a Full save, an old settings backup and a kept quarter
  { const { ctx, p } = await fresh(); await oneClass(p, rename(src), 'focus_gradebook_proto2.csv');
    await p.evaluate(() => { const T = window.__tally; const s = T.state.sections[T.state.order[0]]; const g = T.gradingFor(s.prep); ['constructor', '__proto__', 'toString'].forEach(n => { g.map[n] = 'Participation'; g.how[n] = 'user'; });
      s.qArchive = { 1: { gb: JSON.parse(JSON.stringify(s.grades)), map: Object.assign(Object.create(null), { constructor: 'Classwork', ['__proto__']: 'Participation', toString: 'Classwork' }), cats: null, final: s.grades.students.map(() => 80), at: '2026-10-09T12:00:00.000Z', file: 'q1.csv' } }; T.save(); });
    const full = await fullSave(p); const legacy = path.join(tmp, 'legacy-proto.json'); fs.writeFileSync(legacy, JSON.stringify(legacyOf(full.json.state)));
    await p.reload(); await p.waitForTimeout(800);
    const arch = await p.evaluate(() => { const T = window.__tally; const s = T.state.sections[T.state.order[0]]; const m = s.qArchive && s.qArchive[1] && s.qArchive[1].map; return m ? ['constructor', '__proto__', 'toString'].map(n => Object.prototype.hasOwnProperty.call(m, n) ? m[n] : null) : null; });
    check(JSON.stringify(arch) === JSON.stringify(['Classwork', 'Participation', 'Classwork']), 'a kept quarter\'s categories for constructor, __proto__ and toString survive a reload: ' + JSON.stringify(arch));
    await ctx.close();
    const read = async file => { const c2 = await b.newContext(); const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message)); q.on('dialog', d => d.accept()); await q.goto('file://' + path.resolve(APP)); await q.setInputFiles('#file', [file]); await q.waitForTimeout(900);
      const r = await q.evaluate(() => { const T = window.__tally; const g = T.gradingFor('acc'); return ['constructor', '__proto__', 'toString'].map(n => Object.prototype.hasOwnProperty.call(g.map, n) ? g.map[n] + '/' + g.how[n] : null); }); await c2.close(); return r; };
    const want = JSON.stringify(['Participation/user', 'Participation/user', 'Participation/user']);
    const fr = await read(full.file); check(JSON.stringify(fr) === want, 'a Full save keeps the hand-set categories on constructor, __proto__ and toString: ' + JSON.stringify(fr));
    const lr = await read(legacy); check(JSON.stringify(lr) === want, 'so does an old settings backup (it dropped constructor and __proto__): ' + JSON.stringify(lr)); }

  check(!errs.length, 'no page errors: ' + errs.slice(0, 3).join(' | '));
  await b.close(); done();
})().catch(e => { console.error(e); process.exit(1); });
