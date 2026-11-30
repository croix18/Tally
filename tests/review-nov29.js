// Outside review, 29 Nov 2026: malformed zip/deflate input throws instead of decoding to garbage; a quote in the middle
// of an unquoted CSV field is a literal (an inch mark); dictionaries keyed by outside strings ("constructor", "__proto__")
// in the exam core and the grade engine; teacherLink only makes http(s) links; the dialog stays named when it redraws;
// a chip pressed in "How Focus counts these" keeps focus; --ink-soft clears 4.5:1 on every surface; the letter washes.
const { chromium, fs, path, exe, check, done, APP, pick } = require('./lib');
const zlib = require('zlib');
const P = require('../parser.js'); const C = require('../examcore.js');
const err = f => { try { f(); return null; } catch (e) { return e.message; } };
// LSB-first bit writer for hand-made deflate streams (Huffman codes go in MSB-first, as RFC 1951 says)
const bitw = () => { const out = []; let cur = 0, n = 0; const put = (v, k) => { for (let i = 0; i < k; i++) { cur |= ((v >> i) & 1) << n; if (++n === 8) { out.push(cur); cur = 0; n = 0; } } };
  return { put, code: (v, k) => { for (let i = k - 1; i >= 0; i--) put((v >> i) & 1, 1); }, bytes: () => new Uint8Array(n ? out.concat(cur) : out) }; };
(async () => {
  /* 1. inflate and zip */
  const text = Buffer.from(Array.from({ length: 4000 }, (_, i) => 'row ' + (i % 37) + ',' + (i * 7919 % 1000) + '\n').join(''));
  const same = [0, 1, 6, 9].every(l => Buffer.from(P.inflateRaw(new Uint8Array(zlib.deflateRawSync(text, { level: l })))).equals(text));
  check(same, 'a valid deflate stream (stored, fixed and dynamic blocks, levels 0/1/6/9) inflates byte for byte as zlib wrote it');
  const xf = fs.readdirSync('fixtures').filter(f => f.endsWith('.xlsx'));
  const xr = xf.map(f => { const buf = fs.readFileSync(path.join('fixtures', f)); const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length); const z = P.readZip(ab); const u8 = new Uint8Array(ab), dv = new DataView(ab);
    // every member, read by Tally, against zlib on the same bytes (the local header is read here independently)
    let eocd = u8.length - 22; while (dv.getUint32(eocd, true) !== 0x06054b50) eocd--; let p = dv.getUint32(eocd + 16, true); const want = {};
    for (let i = 0; i < dv.getUint16(eocd + 10, true); i++) { const m = dv.getUint16(p + 10, true), cs = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), loc = dv.getUint32(p + 42, true); const name = buf.slice(p + 46, p + 46 + nl).toString('utf8');
      const st = loc + 30 + dv.getUint16(loc + 26, true) + dv.getUint16(loc + 28, true); const raw = buf.slice(st, st + cs); want[name] = m === 8 ? zlib.inflateRawSync(raw) : raw; p += 46 + nl + el + cl; }
    return { f, n: z.names.length, ok: z.names.length === Object.keys(want).length && z.names.every(n => Buffer.from(z.read(n)).equals(want[n])) }; });
  check(xr.length >= 3 && xr.every(x => x.ok), 'every member of every .xlsx fixture (' + xr.length + ' files) reads byte for byte as zlib reads it: ' + JSON.stringify(xr.filter(x => !x.ok)));
  { const w = bitw(); w.put(1, 1); w.put(1, 2); w.code(1, 7); w.code(0, 5); w.code(0, 7); w.put(0, 8);   // fixed block: length 3 at distance 1, with nothing written yet
    check(err(() => P.inflateRaw(w.bytes())) === 'inflate: bad distance', 'a back-reference before the start of the output throws "inflate: bad distance" (it used to copy zeros): ' + err(() => P.inflateRaw(w.bytes()))); }
  check(err(() => P.inflateRaw(new Uint8Array([1, 5, 0, 0, 0, 97, 98, 99, 100, 101]))) === 'inflate: bad stored block', 'a stored block whose NLEN is not LEN\'s complement throws "inflate: bad stored block"');
  check(Buffer.from(P.inflateRaw(new Uint8Array([1, 5, 0, 0xFA, 0xFF, 97, 98, 99, 100, 101]))).toString() === 'abcde' && err(() => P.inflateRaw(new Uint8Array([1, 5, 0, 0xFA, 0xFF, 97, 98]))) === 'inflate: unexpected end of data' && err(() => P.inflateRaw(new Uint8Array([1, 5, 0]))) === 'inflate: unexpected end of data',
    'a stored block reads when whole; cut off in its data or its header it throws "inflate: unexpected end of data" (it used to copy short and carry on)');
  { const w = bitw(); w.put(1, 1); w.put(2, 2); w.put(0, 5); w.put(0, 5); w.put(0, 4); for (let i = 0; i < 4; i++) w.put(0, 3); for (let i = 0; i < 8; i++) w.put(0xFF, 8);   // dynamic block, every code length 0: no code can end
    check(err(() => P.inflateRaw(w.bytes())) === 'inflate: bad Huffman code', 'a code longer than 15 bits throws "inflate: bad Huffman code" (it used to decode as undefined and write garbage): ' + err(() => P.inflateRaw(w.bytes()))); }
  { const buf = fs.readFileSync(path.join('fixtures', xf[0])); let eocd = buf.length - 22; while (buf.readUInt32LE(eocd) !== 0x06054b50) eocd--; const cd = buf.readUInt32LE(eocd + 16);
    const cut = Buffer.concat([buf.slice(0, cd + 20), buf.slice(eocd, eocd + 22)]); const ab = cut.buffer.slice(cut.byteOffset, cut.byteOffset + cut.length);
    check(err(() => P.readZip(ab)) === 'Bad zip central directory', 'a central directory cut off mid-entry throws "Bad zip central directory", not a raw RangeError: ' + err(() => P.readZip(ab)));
    const lie = Buffer.from(buf); lie.writeUInt32LE(lie.length - 10, cd + 42); const ab2 = lie.buffer.slice(lie.byteOffset, lie.byteOffset + lie.length); const z = P.readZip(ab2); const first = z.names[0];
    check(err(() => z.read(first)) === 'Bad zip entry', 'an entry whose local header lies outside the file throws "Bad zip entry": ' + err(() => z.read(first))); }

  /* 2. CSV */
  const r1 = P.csvToRows('a,5" ruler,b\nc,d,e');
  check(r1.length === 2 && r1.every(r => r.length === 3) && r1[0][1] === '5" ruler', 'a quote in the middle of an unquoted field is kept as a character: two rows of three, not one swallowed row: ' + JSON.stringify(r1));
  const r2 = P.csvToRows('a, "b,c",d');
  check(r2.length === 1 && r2[0].length === 3 && r2[0][1].trim() === 'b,c', 'a quoted field after a space still opens quotes: three fields: ' + JSON.stringify(r2));
  const r3 = P.csvToRows('﻿"line\nbreak","say ""hi""",z\r\n1,2,3');
  check(JSON.stringify(r3) === JSON.stringify([['line\nbreak', 'say "hi"', 'z'], ['1', '2', '3']]), 'a quoted field with a line break and doubled quotes, after a BOM, reads as before: ' + JSON.stringify(r3));
  const r4 = P.csvToRows('w,5" ruler\tx\ty\tz,"a"\n1\t2\t3\t4');
  check(r4.length === 2 && r4.every(r => r.length === 4) && r4[0][0] === 'w,5" ruler', 'the delimiter is sniffed by the same rule: an inch mark no longer hides the tabs, so a tab file reads as tabs: ' + JSON.stringify(r4));

  /* 4. the exam core */
  const rec = C.readRecord({ course: 'm7', unit: 10, parts: [{ id: 'constructor', v: 'right', type: 'text', typed: 'x' }, { id: '__proto__', v: 'wrong', type: 'text', typed: 'y' }, { id: '1a', v: 'right' }] });
  check(rec && rec.questions.some(q => q.q === 'constructor' && q.parts.length === 1) && rec.questions.some(q => q.q === '__proto__') && rec.questions.length === 3, 'readRecord with a part whose question is "constructor" (and one "__proto__") does not throw and keeps those questions: ' + JSON.stringify(rec && rec.questions.map(q => q.q)));
  const rows = ['constructor', '__proto__', 'toString'].map((code, i) => ({ codes: [code], name: 'Kid ' + i, who: null, line: i + 2 }));
  const recs = ['constructor', '__proto__'].map(code => ({ code, course: 'm7', unit: 10, sec: 'p4', n: 'Kid ' + code, started: Date.now() - 3e6, finished: Date.now() - 1e6, ok: true }));
  check(err(() => C.placeAll(rows, recs.map(x => ({ code: x.code, who: null })))) === null, 'placeAll with response codes "constructor", "__proto__" and "toString" does not throw');
  const fr = err(() => C.flags({ sec: 'p4', prep: 'on', course: 'm7', unit: 10, period: null, rows, recs, fails: { constructor: { why: 'none' }, toString: { why: 'format' } }, picks: {}, known: [] }));
  check(fr === null, 'flags with codes "constructor", "__proto__" and "toString" (rows, records and fails) does not throw: ' + fr);
  const recT = { course: 'm7', unit: 10, parts: [{ id: '1a', v: 'right', type: 'text', typed: 'x' }] };
  check(C.teacherLink('javascript:alert(1)', recT) === '#' && C.teacherLink('data:text/html,x', recT) === '#' && C.teacherLink(' https://x.org', recT) === '#' && /^https:\/\/mrshaffer\.org\/teacher\//.test(C.teacherLink('https://mrshaffer.org/', recT)) && /^HTTP:\/\/x\.org\/teacher\//.test(C.teacherLink('HTTP://x.org', recT)),
    'teacherLink makes a link only from an http(s) site: javascript:, data: and anything else is "#"');

  /* the browser: the grade engine, the dialog, the colors */
  const b = await chromium.launch({ executablePath: exe }); const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 } }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + path.resolve(APP));

  /* 5. computeGrade with category names that are Object.prototype's */
  const cg = await p.evaluate(() => { const T = window.__tally; const students = ['A, B', 'C, D', 'E, F'];
    const asg = (name, max, vals) => ({ name, max, values: vals, status: vals.map(v => v == null ? 'blank' : 'score'), missing: 0, excused: 0, due: '', assignedOn: '' });
    const grades = { students, overall: null, assignments: [asg('Q1', 20, [18, 10, 15]), asg('Q2', 10, [7, 9, null]), asg('W1', 5, [5, 2, 4]), asg('X1', 10, [3, 9, 1])] };
    const mk = (a, b) => ({ prep: 'on', grades, _cats: [{ name: a, w: 60 }, { name: b, w: 40 }], _map: { Q1: a, Q2: a, W1: b, X1: b } });
    const pct = s => students.map((_, i) => T.computeGrade(s, i).pct);
    const plain = pct(mk('Tests', 'Work')), odd = pct(mk('constructor', 'toString'));
    // a column mapped to a category that has no weight: with {} its points were added onto Object.prototype.toString
    const stray = { prep: 'on', grades, _cats: [{ name: 'Tests', w: 60 }, { name: 'Work', w: 40 }], _map: { Q1: 'Tests', Q2: 'Tests', W1: 'Work', X1: 'toString' } };
    const s2 = pct(stray), s2b = pct({ ...stray, _map: { ...stray._map, X1: 'Elsewhere' } });
    return { plain, odd, s2, s2b, leak: Object.prototype.toString.earned, leak2: Object.prototype.constructor.earned, keys: Object.keys(T.computeGrade(mk('constructor', 'toString'), 0).cats) }; });
  check(cg.plain.every((v, i) => v != null && Math.abs(v - cg.odd[i]) < 1e-9) && cg.keys.join() === 'constructor,toString', 'computeGrade with categories named "constructor" and "toString" gives the same percents as ordinary names: ' + JSON.stringify([cg.plain, cg.odd]));
  check(cg.leak === undefined && cg.leak2 === undefined && cg.s2.every((v, i) => Math.abs(v - cg.s2b[i]) < 1e-9), 'a column in an unweighted category named "toString" counts like any unweighted category, and Object.prototype.toString.earned stays undefined');

  /* 6. the dialog: openGbQuestions redraws; its name and the focus survive */
  const ixl = fs.readdirSync('fixtures').find(f => f.startsWith('ixl_7T1A_scrubbed'));
  await p.setInputFiles('#file', [path.resolve('fixtures', ixl)]); await p.waitForTimeout(500);
  await p.fill('#rpText', fs.readFileSync('fixtures/focus_roster_scrubbed.txt', 'utf8')); await p.click('#rpSave'); await p.waitForTimeout(300);
  await p.setInputFiles('#file', [path.resolve('fixtures/focus_gradebook_scrubbed.csv')]); await p.waitForTimeout(500); await pick(p); await p.waitForTimeout(600);
  const K = '1205050-7T1A';
  const setup = await p.evaluate(K => { const T = window.__tally; const s = T.state.sections[K]; if (!s || !s.grades) return false; const gb = s.grades; const g = T.gradingFor(s.prep);
    ['Worksheet 9', 'Worksheet 10'].forEach(name => { gb.assignments.push({ name, category: 'Classwork', max: null, values: gb.students.map((_, i) => i < 6 ? 4 : null), status: gb.students.map((_, i) => i < 6 ? 'score' : 'blank'), missing: 0, excused: 0, due: '', assignedOn: '' }); g.map[name] = 'Classwork'; g.how[name] = 'user'; });
    T.save(); T.render(); return T.gbQuestions(s).noPoints.length; }, K);
  if (!(await p.$('#openGrades'))) { await p.click(`[data-k="${K}"]`); await p.waitForTimeout(300); }
  await p.click('#openGrades'); await p.waitForTimeout(400);
  const dq = await p.$('#gqDecide');
  check(setup === 2 && !!dq, 'setup: two columns with no points wait for a decision, and the Grades screen offers Decide (' + setup + ')');
  if (dq) {
    await dq.click(); await p.waitForTimeout(300);
    const named = () => p.evaluate(() => { const m = document.querySelector('#modal'); const id = m.getAttribute('aria-labelledby'); const el = id && document.getElementById(id); return { id, ok: !!el && m.contains(el) && el.matches('.panel header h2'), text: el ? el.textContent : '', label: m.getAttribute('aria-label') }; });
    const n0 = await named();
    await p.focus('.gqrow [data-ec="Worksheet 10"][data-rule="ec"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
    const n1 = await named();
    const f1 = await p.evaluate(() => { const a = document.activeElement; return { ec: a && a.dataset.ec, rule: a && a.dataset.rule, pressed: a && a.getAttribute('aria-pressed'), inModal: document.querySelector('#modal').contains(a) }; });
    check(n0.ok && n1.ok && /How Focus counts these/.test(n1.text) && n1.label === null, 'after the dialog redraws (a choice pressed), #modal\'s aria-labelledby still names its own heading: ' + JSON.stringify([n0, n1]));
    check(f1.ec === 'Worksheet 10' && f1.rule === 'ec' && f1.pressed === 'true' && f1.inModal, 'pressing a chip leaves focus on the same chip, redrawn and now pressed (it used to fall to the page): ' + JSON.stringify(f1));
    await p.evaluate(() => { document.querySelector('#modal').innerHTML = '<div class="panel"><div class="body"><p>No heading here</p></div></div>'; }); await p.waitForTimeout(50);
    const n2 = await named();
    check(n2.id === null && n2.label === 'Dialog', 'a dialog with no heading is named "Dialog", not "Settings", and names no missing element: ' + JSON.stringify(n2));
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  }

  /* 6. colors */
  const col = await p.evaluate(() => { const cs = getComputedStyle(document.documentElement); const hex = n => cs.getPropertyValue(n).trim();
    const lum = h => { const m = /^#?([0-9a-f]{6})$/i.exec(h); if (!m) return null; const v = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16) / 255).map(c => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const ink = hex('--ink-soft'), L = lum(ink);
    const surf = ['--white', '--cream', '--sand', '--grid', '--paleturq', '--coral', '--g-a-wash', '--g-b-wash', '--g-c-wash', '--g-d-wash', '--g-f-wash'].map(n => { const l = lum(hex(n)); return [n, hex(n), l == null ? null : Math.round((Math.max(L, l) + 0.05) / (Math.min(L, l) + 0.05) * 100) / 100]; });
    const box = document.createElement('div'); box.innerHTML = '<div class="gcard"><div class="letters"><i class="B">B<em>1</em></i></div></div><span class="hchip letters"><i class="B">B<em>1</em></i></span><div class="letters"><i class="B loose">B</i></div>'; document.body.appendChild(box);
    const bg = sel => getComputedStyle(box.querySelector(sel)).backgroundColor; const probe = document.createElement('i'); probe.style.background = 'var(--g-b-wash)'; box.appendChild(probe); const want = getComputedStyle(probe).backgroundColor;
    const out = { ink, surf, want, gcard: bg('.gcard .letters i.B'), hchip: bg('.hchip.letters i.B'), loose: bg('i.loose') }; box.remove(); return out; });
  check(col.surf.length === 11 && col.surf.every(s => s[2] != null && s[2] >= 4.5), '--ink-soft (' + col.ink + ') is at least 4.5:1 on all eleven surface tokens: ' + col.surf.map(s => s[0] + ' ' + s[2]).join(', '));
  check(col.gcard === col.want && col.hchip === col.want && col.loose !== col.want, 'a .gcard .letters i.B and a .hchip.letters i.B are the B wash (' + col.want + '); the rule no longer leaks to a .letters anywhere else (' + col.loose + ')');

  check(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close(); done();
})().catch(e => { console.error(e); process.exitCode = 1; });
