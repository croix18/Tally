// Outside audit of 29 Nov 2026, item 1: a damaged .xlsx must end in one clear error, never a hang and never wrong data.
// Each check here failed on main (afd9e58): the inflater padded a short stored block with zeros, copied zeros for a
// back-reference before the start, read past a 15-bit code into NaN and carried on, and the zip reader handed back
// whatever came out (it never compared the entry's CRC or size), so a corrupt export could import as different scores.
const { chromium, fs, path, exe, check, done, tmp, APP } = require('./lib');
const P = require('../parser.js');
const DAMAGED = /damaged or incomplete/;
const ab = b => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
// A raw deflate stream by hand: header bits go in LSB first, Huffman codes MSB first (RFC 1951 3.1.1).
const writer = () => { const out = []; let cur = 0, n = 0;
  const put = (v, len) => { for (let i = 0; i < len; i++) { cur |= ((v >> i) & 1) << n; if (++n === 8) { out.push(cur); cur = 0; n = 0; } } };
  const code = (v, len) => { for (let i = len - 1; i >= 0; i--) put((v >> i) & 1, 1); };
  const lit = v => v < 144 ? code(0x30 + v, 8) : v < 256 ? code(0x190 + v - 144, 9) : v < 280 ? code(v - 256, 7) : code(0xC0 + v - 280, 8);
  return { put, code, lit, bytes: () => Buffer.from(n ? [...out, cur] : out) }; };
const fixed = body => { const w = writer(); w.put(1, 1); w.put(1, 2); body(w); return w.bytes(); };
const outcome = fn => { const t0 = Date.now(); try { const r = fn(); return { ok: true, out: r instanceof Uint8Array ? Buffer.from(r).toString('latin1') : r, ms: Date.now() - t0 }; } catch (e) { return { err: e.message, ms: Date.now() - t0 }; } };
const readAll = buf => { const z = P.readZip(ab(buf)); const o = {}; for (const n of z.names) o[n] = Buffer.from(z.read(n)).toString('latin1'); return o; };

(async () => {
  // ---- inflate: the faults the audit named, each built so the old code finished "successfully" -------------------------
  { const ok = outcome(() => P.inflateRaw(fixed(w => { w.lit(97); w.lit(98); w.lit(257); w.code(1, 5); w.lit(256); })));   // "ab" + copy 3 from 2 back
    check(ok.ok && ok.out === 'ababa', 'a well-formed fixed block still inflates (ab + a 3-byte copy from 2 back = ababa): ' + JSON.stringify(ok));
    const far = outcome(() => P.inflateRaw(fixed(w => { w.lit(97); w.lit(257); w.code(4, 5); w.put(0, 1); w.lit(256); })));   // copy from 5 back after 1 byte
    check(far.err && !far.ok, 'a back-reference before the start of the output is an error (it copied zeros): ' + JSON.stringify(far));
    const d30 = outcome(() => P.inflateRaw(fixed(w => { w.lit(97); w.lit(257); w.code(30, 5); w.put(0, 11); w.lit(256); })));   // distance code 30 has no meaning
    check(d30.err && !d30.ok, 'an unused distance code (30) is an error (decodeSym ran past 15 bits into NaN and the copy wrote zeros): ' + JSON.stringify(d30));
    const l286 = outcome(() => P.inflateRaw(fixed(w => { w.lit(97); w.lit(286); w.code(0, 5); w.lit(256); })));   // length code 286 has no meaning
    check(l286.err && !l286.ok, 'an unused length code (286) is an error (it was skipped silently): ' + JSON.stringify(l286));
    const nlen = outcome(() => P.inflateRaw(Buffer.from([0x01, 5, 0, 0, 0, ...Buffer.from('hello')])));
    check(nlen.err && !nlen.ok, 'a stored block whose NLEN is not the complement of LEN is an error: ' + JSON.stringify(nlen));
    const short = outcome(() => P.inflateRaw(Buffer.from([0x01, 50, 0, 0xCD, 0xFF, ...Buffer.from('hello')])));
    check(short.err && !short.ok, 'a stored block that says 50 bytes and holds 5 is an error (it padded 45 zeros): ' + JSON.stringify({ err: short.err, len: short.out && short.out.length }));
    const head = outcome(() => P.inflateRaw(Buffer.from([0x01, 5])));
    check(head.err && !head.ok, 'a stored block cut inside its header is an error (it returned 5 zero bytes): ' + JSON.stringify(head));
    const good = outcome(() => P.inflateRaw(Buffer.from([0x01, 5, 0, 0xFA, 0xFF, ...Buffer.from('hello')])));
    check(good.ok && good.out === 'hello', 'a correct stored block still reads: ' + JSON.stringify(good)); }

  // ---- and the new checks reject nothing a real writer makes: zlib at every level and strategy, on text and on noise ----
  { const zlib = require('zlib'); let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; let n = 0; const bad = [];
    const samples = [Buffer.alloc(0), Buffer.from('a'), Buffer.from('<row r="1"><c r="A1" t="s"><v>0</v></c></row>'.repeat(400)), Buffer.from(Array.from({ length: 70000 }, () => rnd() * 256 | 0)), Buffer.from(Array.from({ length: 50000 }, () => 48 + (rnd() * 4 | 0)))];
    for (const src of samples) for (let level = 0; level <= 9; level++) for (const strategy of [0, 1, 2, 3, 4]) { const z = zlib.deflateRawSync(src, { level, strategy }); n++;
      const r = outcome(() => P.inflateRaw(z, src.length)); if (!r.ok || r.out !== src.toString('latin1')) bad.push({ len: src.length, level, strategy, err: r.err }); }
    check(!bad.length, n + ' streams from zlib (levels 0-9, every strategy, empty to 70 KB) inflate exactly, with the size limit: ' + JSON.stringify(bad.slice(0, 3))); }

  // ---- the zip: cut short, a directory that points past the end, and a fuzz of the real exports ------------------------
  const xlsx = fs.readdirSync('fixtures').filter(f => f.endsWith('.xlsx') && !f.startsWith('text_')).map(f => path.resolve('fixtures', f));
  { const orig = fs.readFileSync(xlsx[0]); const want = readAll(orig);
    check(Object.keys(want).length > 3 && Object.values(want).some(t => /<sheetData/.test(t)), 'the fixture export reads whole (' + Object.keys(want).length + ' entries)');
    const cuts = [100, orig.length >> 1, orig.length - 30, orig.length - 1].map(c => outcome(() => readAll(orig.subarray(0, c))));
    check(cuts.every(c => c.err && DAMAGED.test(c.err)), 'a download cut short says the file is damaged or incomplete (it said "Not a zip/xlsx file"): ' + JSON.stringify(cuts.map(c => c.err)));
    const eocd = orig.lastIndexOf(Buffer.from([0x50, 0x4B, 0x05, 0x06]));
    const past = Buffer.from(orig); past.writeUInt32LE(orig.length - 20, eocd + 16);   // the central directory "starts" 20 bytes from the end
    const pr = outcome(() => readAll(past));
    check(pr.err && DAMAGED.test(pr.err), 'a central directory that runs past the end of the file is the same clear error (it was a RangeError about a DataView): ' + JSON.stringify(pr.err));
    const loc = Buffer.from(orig); const cd = orig.readUInt32LE(eocd + 16); loc.writeUInt32LE(orig.length + 1000, cd + 42);   // the first entry's local header lies past the end
    const lr = outcome(() => readAll(loc));
    check(lr.err && DAMAGED.test(lr.err), 'an entry whose data lies past the end of the file is the same clear error: ' + JSON.stringify(lr.err));
    const junk = Buffer.concat([Buffer.from([0x50, 0x4B, 0x03, 0x04]), Buffer.from(Array.from({ length: 4000 }, (_, i) => (i * 7919 + 13) & 255))]);
    const jr = outcome(() => readAll(junk));
    check(jr.err && DAMAGED.test(jr.err), 'a zip header followed by noise is the same clear error: ' + JSON.stringify(jr.err)); }

  { let seed = 20261129; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const tally = { cases: 0, clean: 0, same: 0, wrong: 0, other: {}, slowest: 0 };
    for (const f of xlsx) { const orig = fs.readFileSync(f); const want = readAll(orig);
      for (let k = 0; k < 400; k++) {
        const b = Buffer.from(orig); let buf = b;
        if (k % 8 === 0) buf = b.subarray(0, rnd() * b.length | 0);
        else for (let j = 0, m = 1 + (rnd() * 6 | 0); j < m; j++) b[rnd() * b.length | 0] = rnd() * 256 | 0;
        const r = outcome(() => readAll(buf)); tally.cases++; tally.slowest = Math.max(tally.slowest, r.ms);
        if (r.err) { if (DAMAGED.test(r.err) || /^Unsupported zip compression|^ZIP64/.test(r.err)) tally.clean++; else tally.other[r.err.replace(/\d+/g, 'N')] = 1; }
        else { const got = r.out; const same = Object.keys(want).every(n => got[n] === want[n]); if (same) tally.same++; else tally.wrong++; } } }
    check(tally.wrong === 0, 'a fuzz of ' + tally.cases + ' damaged copies of the real exports never reads as different data (main: about 3 in 4 did): ' + JSON.stringify(tally));
    check(!Object.keys(tally.other).length, 'and every failure is the one clear message: ' + JSON.stringify(Object.keys(tally.other)));
    check(tally.slowest < 3000, 'and none takes long (slowest ' + tally.slowest + ' ms)'); }

  // ---- in Tally: the damaged file is named in the import's message, and nothing is imported from it ---------------------
  const b = await chromium.launch({ executablePath: exe }); const ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(APP));
  const orig = fs.readFileSync(xlsx[0]); const bad = path.join(tmp, path.basename(xlsx[0])); fs.writeFileSync(bad, orig.subarray(0, orig.length - 200));
  await p.setInputFiles('#file', [bad]); await p.waitForTimeout(900);
  const r = await p.evaluate(() => ({ toast: (document.querySelector('#toast') || {}).textContent || '', n: Object.keys(window.__tally.state.sections).length, fails: (window.__tally.state.lastImport || {}).fails || [] }));
  check(DAMAGED.test(r.toast) && /couldn't be read/.test(r.toast) && r.n === 0, 'Tally says the dropped .xlsx is damaged and imports nothing from it: ' + JSON.stringify(r));
  await p.setInputFiles('#file', [xlsx[0]]); await p.waitForTimeout(900);
  const n2 = await p.evaluate(() => Object.keys(window.__tally.state.sections).length);
  check(n2 === 1, 'the good copy dropped next imports as usual (' + n2 + ' class)');
  check(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close(); done();
})().catch(e => { console.error(e); process.exit(1); });
