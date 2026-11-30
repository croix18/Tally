// ---- Tally parser: zip + inflate + xlsx/csv -> IXL score grid ----
// Dependency-free so the tool works on locked-down school networks.

// A damaged or cut-short .xlsx ends here, in one sentence the import already shows ("<file>: <message>"). Outside audit,
// 29 Nov 2026: the inflater used to pad, skip or zero-fill what it could not read and the zip reader never checked the
// result, so a corrupt export could come through as different data. Now every fault throws, and readZip compares each
// entry's size and CRC-32 with the zip's own directory, which catches whatever the inflater's own checks cannot.
const ZIP_DAMAGED = 'This file is damaged or incomplete (it may not have finished downloading): export it again and import the new copy.';
class ZipDamaged extends Error {}
// `limit`: the size the zip's directory gives the entry; inflating past it stops at once instead of filling memory.
function inflateRaw(src, limit) {
  const bad = why => { const e = new ZipDamaged(ZIP_DAMAGED); e.why = 'inflate: ' + why; return e; };
  let pos = 0, bitBuf = 0, bitCnt = 0;
  let out = new Uint8Array(Math.max(1024, Math.min(src.length * 4, limit == null ? Infinity : limit))), outLen = 0;
  function ensure(n) {
    if (limit != null && outLen + n > limit) throw bad('more data than the file says it holds');
    if (outLen + n > out.length) {
      let nb = new Uint8Array(Math.max(out.length * 2, outLen + n));
      nb.set(out.subarray(0, outLen)); out = nb;
    }
  }
  function bit() {
    if (bitCnt === 0) {
      if (pos >= src.length) throw bad('unexpected end of data');
      bitBuf = src[pos++]; bitCnt = 8;
    }
    const b = bitBuf & 1; bitBuf >>>= 1; bitCnt--; return b;
  }
  function bits(n) { let v = 0; for (let i = 0; i < n; i++) v |= bit() << i; return v; }
  function buildTree(lengths, n) {
    const counts = new Uint16Array(16), symbols = new Uint16Array(n);
    for (let i = 0; i < n; i++) counts[lengths[i]]++;
    counts[0] = 0;
    for (let len = 1, left = 1; len < 16; len++) { left = 2 * left - counts[len]; if (left < 0) throw bad('over-subscribed code lengths'); }
    const offs = new Uint16Array(16);
    for (let i = 1; i < 16; i++) offs[i] = offs[i - 1] + counts[i - 1];
    for (let i = 0; i < n; i++) if (lengths[i]) symbols[offs[lengths[i]]++] = i;
    return { counts, symbols };
  }
  function decodeSym(t) {
    let sum = 0, cur = 0, len = 0;
    do { if (++len > 15) throw bad('a code longer than 15 bits'); cur = 2 * cur + bit(); sum += t.counts[len]; cur -= t.counts[len]; } while (cur >= 0);
    return t.symbols[sum + cur];
  }
  const LBASE = [3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
  const LEXT  = [0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
  const DBASE = [1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
  const DEXT  = [0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
  const CLORDER = [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
  let fixedLit = null, fixedDist = null;
  function fixedTrees() {
    if (!fixedLit) {
      const l = new Uint8Array(288);
      for (let i = 0; i < 144; i++) l[i] = 8;
      for (let i = 144; i < 256; i++) l[i] = 9;
      for (let i = 256; i < 280; i++) l[i] = 7;
      for (let i = 280; i < 288; i++) l[i] = 8;
      fixedLit = buildTree(l, 288);
      const d = new Uint8Array(30); d.fill(5);
      fixedDist = buildTree(d, 30);
    }
    return [fixedLit, fixedDist];
  }
  function inflateBlock(lit, dist) {
    for (;;) {
      const sym = decodeSym(lit);
      if (sym < 256) { ensure(1); out[outLen++] = sym; }
      else if (sym === 256) return;
      else {
        const li = sym - 257;
        if (li > 28) throw bad('length code ' + sym);
        const len = LBASE[li] + bits(LEXT[li]);
        const di = decodeSym(dist);
        if (di > 29) throw bad('distance code ' + di);
        const d = DBASE[di] + bits(DEXT[di]);
        if (d > outLen) throw bad('a copy from before the start');
        ensure(len);
        for (let i = 0; i < len; i++) { out[outLen] = out[outLen - d]; outLen++; }
      }
    }
  }
  let final;
  do {
    final = bit();
    const type = bits(2);
    if (type === 0) {
      bitBuf = 0; bitCnt = 0;
      if (pos + 4 > src.length) throw bad('unexpected end of data');
      const len = src[pos] | (src[pos + 1] << 8), nlen = src[pos + 2] | (src[pos + 3] << 8); pos += 4;
      if ((len ^ 0xFFFF) !== nlen) throw bad('stored block length check');
      if (pos + len > src.length) throw bad('unexpected end of data');
      ensure(len); out.set(src.subarray(pos, pos + len), outLen); outLen += len; pos += len;
    } else if (type === 1) {
      const [l, d] = fixedTrees(); inflateBlock(l, d);
    } else if (type === 2) {
      const hlit = bits(5) + 257, hdist = bits(5) + 1, hclen = bits(4) + 4;
      const cl = new Uint8Array(19);
      for (let i = 0; i < hclen; i++) cl[CLORDER[i]] = bits(3);
      const clt = buildTree(cl, 19);
      const lengths = new Uint8Array(hlit + hdist);
      if (hlit > 286 || hdist > 30) throw bad('too many codes');
      for (let i = 0; i < hlit + hdist;) {
        const sym = decodeSym(clt);
        let r, v = 0;
        if (sym < 16) { lengths[i++] = sym; continue; }
        if (sym === 16) { if (!i) throw bad('a repeat with nothing before it'); v = lengths[i - 1]; r = 3 + bits(2); }
        else if (sym === 17) r = 3 + bits(3);
        else if (sym === 18) r = 11 + bits(7);
        else throw bad('code-length symbol ' + sym);
        if (i + r > hlit + hdist) throw bad('code lengths run past the end');
        while (r--) lengths[i++] = v;
      }
      if (!lengths[256]) throw bad('no end-of-block code');
      const lt = buildTree(lengths.subarray(0, hlit), hlit);
      const dt = buildTree(lengths.subarray(hlit), hdist);
      inflateBlock(lt, dt);
    } else throw bad('bad block type');
  } while (!final);
  return out.subarray(0, outLen);
}

const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function readZip(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf);
  const damaged = why => { const e = new ZipDamaged(ZIP_DAMAGED); e.why = 'zip: ' + why; return e; };
  const has = (at, n) => at >= 0 && at + n <= u8.length;   // every read below is inside the file, or the file is damaged
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) { if (u8.length >= 4 && dv.getUint32(0, true) === 0x04034b50) throw damaged('no end record'); throw new Error('Not a zip/xlsx file'); }   // a zip's start with no end: cut short
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  if (p === 0xFFFFFFFF || count === 0xFFFF) throw new Error('ZIP64 archives are not supported (this file is unusually large)');
  const entries = new Map();
  for (let i = 0; i < count; i++) {
    if (!has(p, 46) || dv.getUint32(p, true) !== 0x02014b50) throw damaged('central directory');
    const method = dv.getUint16(p + 10, true);
    const crc = dv.getUint32(p + 16, true), csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true);
    const nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
    const loc = dv.getUint32(p + 42, true);
    if (!has(p + 46, nlen)) throw damaged('central directory');
    const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nlen));
    entries.set(name, { method, csize, usize, crc, loc });   // a Map: an entry named "__proto__" is just a name
    p += 46 + nlen + elen + clen;
  }
  return {
    names: [...entries.keys()],
    read(name) {
      const e = entries.get(name); if (!e) return null;
      if (!has(e.loc, 30) || dv.getUint32(e.loc, true) !== 0x04034b50) throw damaged('local header of ' + name);
      const nlen = dv.getUint16(e.loc + 26, true), elen = dv.getUint16(e.loc + 28, true);
      const start = e.loc + 30 + nlen + elen;
      if (!has(start, e.csize)) throw damaged('data of ' + name + ' runs past the end');
      const data = u8.subarray(start, start + e.csize);
      let out;
      if (e.method === 0) out = data;
      else if (e.method === 8) out = inflateRaw(data, e.usize);
      else throw new Error('Unsupported zip compression ' + e.method);
      if (out.length !== e.usize || crc32(out) !== e.crc) throw damaged('size or CRC of ' + name);
      return out;
    },
    text(name) { const d = this.read(name); return d ? new TextDecoder().decode(d) : null; }
  };
}

function colIndex(ref) {
  let n = 0;
  for (let i = 0; i < ref.length; i++) {
    const c = ref.charCodeAt(i);
    if (c >= 65 && c <= 90) n = n * 26 + (c - 64); else break;
  }
  return n - 1;
}
// namespace-agnostic element lookup (some writers emit <x:row>)
const tags = (el, name) => el.getElementsByTagNameNS ? el.getElementsByTagNameNS('*', name) : el.getElementsByTagName(name);

// Returns array of rows (arrays of raw cell values: numbers, strings, or null). No coercion here.
function xlsxToRows(buf) {
  const zip = readZip(buf);
  const parser = new DOMParser();
  const shared = [];
  const ss = zip.text('xl/sharedStrings.xml');
  if (ss) {
    const doc = parser.parseFromString(ss, 'application/xml');
    const sis = tags(doc, 'si');
    for (let i = 0; i < sis.length; i++) {
      const ts = tags(sis[i], 't');
      let s = ''; for (let j = 0; j < ts.length; j++) s += ts[j].textContent;
      shared.push(s);
    }
  }
  let sheetPath = 'xl/worksheets/sheet1.xml';
  const wb = zip.text('xl/workbook.xml'), rels = zip.text('xl/_rels/workbook.xml.rels');
  if (wb && rels) {
    const wdoc = parser.parseFromString(wb, 'application/xml');
    const first = tags(wdoc, 'sheet')[0];
    const rid = first && (first.getAttribute('r:id') || first.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'));
    const rdoc = parser.parseFromString(rels, 'application/xml');
    const rl = tags(rdoc, 'Relationship');
    for (let i = 0; i < rl.length; i++) if (rl[i].getAttribute('Id') === rid) {
      let t = rl[i].getAttribute('Target'); if (t.startsWith('/')) t = t.slice(1); else if (!t.startsWith('xl/')) t = 'xl/' + t;
      sheetPath = t;
    }
  }
  const sx = zip.text(sheetPath);
  if (!sx) throw new Error('This is not a spreadsheet Tally can read (it has no worksheet inside: a Word or other document?). Tally takes .xlsx and .csv exports.');
  const doc = parser.parseFromString(sx, 'application/xml');
  const rows = [];
  const rowEls = tags(doc, 'row');
  for (let r = 0; r < rowEls.length; r++) {
    const cells = tags(rowEls[r], 'c');
    const row = [];
    for (let c = 0; c < cells.length; c++) {
      const cell = cells[c];
      const ref = cell.getAttribute('r') || '';
      const ci = ref ? colIndex(ref) : row.length;
      const t = cell.getAttribute('t');
      let v = null;
      const ve = tags(cell, 'v')[0];
      if (t === 's') { v = ve ? shared[+ve.textContent] : null; }
      else if (t === 'inlineStr') { const ts = tags(cell, 't'); v = ''; for (let j = 0; j < ts.length; j++) v += ts[j].textContent; }
      else if (t === 'str') { v = ve ? ve.textContent : null; }
      else if (t === 'b') { v = ve ? (ve.textContent === '1') : null; }
      else { const txt = ve ? ve.textContent.trim() : ''; v = txt === '' ? null : Number(txt); }
      if (typeof v === 'string' && v.trim() === '') v = null;
      while (row.length < ci) row.push(null);
      row[ci] = v;
    }
    rows.push(row);
  }
  return rows;
}

// CSV -> rows of strings (or null for empty). No numeric coercion here; parseIxlGrid decides what is a score.
// `delim` is a comma unless the first record (read with quotes respected) has more tabs than commas: a tab-separated
// export with a line break inside a quoted header cell used to be cut at the line break (review, 14 Nov 2026: Focus's
// "Title / N Points / Assigned / Due" headers became a fake student and lost their points), and a comma file with one
// tab somewhere near the top was read as tab-separated.
// A quote opens a quoted field only at the start of a field (RFC 4180, and Excel); anywhere else it is a character
// (outside audit, 29 Nov 2026: one stray quote, a 5" ruler, swallowed every row after it into one cell).
function sniffDelim(text) { let q = false, tabs = 0, commas = 0; for (let i = 0; i < text.length; i++) { const ch = text[i]; const start = i === 0 || /[,\t\n\r]/.test(text[i - 1]); if (ch === '"' && (q || start)) { if (q && text[i + 1] === '"') i++; else q = !q; } else if (!q) { if (ch === '\t') tabs++; else if (ch === ',') commas++; else if (ch === '\n' || ch === '\r') { if (tabs + commas) break; } } } return tabs > commas ? '\t' : ','; }
function csvToRows(text, delim) {
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  delim = delim || sniffDelim(text);
  const rows = []; let row = [], field = '', q = false, quoted = false, opened = 0, line = 1;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else { if (ch === '\n' || (ch === '\r' && text[i + 1] !== '\n')) line++; field += ch; }
    } else if (ch === '"' && field === '' && !quoted) { q = quoted = true; opened = line; }
    else if (ch === delim) { row.push(field); field = ''; quoted = false; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = ''; quoted = false; line++;
    } else field += ch;
  }
  if (q) throw new Error(`This file has a quotation mark that never closes (it opens a cell on line ${opened}), so its rows can't be told apart. Export it again, or open it in Excel and save it as .csv.`);
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.map(r => r.map(v => (v == null || String(v).trim() === '') ? null : (delim === '\t' ? String(v).trim() : v)));
}

// A score is a number 0–100, or a string that is exactly a number (some writers store numbers as text).
function asScore(v) {
  const ok = n => n >= 0 && n <= 100 ? n : null;   // a SmartScore is 0 to 100: anything else is not one (15 Nov 2026 audit)
  if (typeof v === 'number') return isNaN(v) ? null : ok(v);
  if (typeof v === 'string') { const m = v.trim().match(/^(\d{1,3})(\.\d+)?%?$/); if (m) return ok(Number(m[1] + (m[2] || ''))); }
  return null;
}
const isText = v => typeof v === 'string' && v.trim() !== '';

// Turn raw rows into an IXL score grid: { students:[names], skills:[{unit,lesson,name,id}], scores:[skill][student] }
function parseIxlGrid(rows) {
  let h = -1;
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const r = rows[i] || [];
    if (r.some(v => isText(v) && /skill name/i.test(v))) { h = i; break; }
  }
  if (h < 0) throw new Error('This does not look like an IXL Score Grid export (no "Skill name" header).');
  const hdr = rows[h];
  const cSkill = hdr.findIndex(v => isText(v) && /skill name/i.test(v));
  const cId = hdr.findIndex(v => isText(v) && /skill id/i.test(v));
  let cUnit = hdr.findIndex(v => isText(v) && /^unit$/i.test(v.trim())); if (cUnit < 0) cUnit = 0;
  let cLesson = hdr.findIndex(v => isText(v) && /^lesson$/i.test(v.trim())); if (cLesson < 0) cLesson = cUnit + 1 < cSkill ? cUnit + 1 : -1;
  const firstStudent = Math.max(cSkill, cId) + 1;
  const students = [];
  for (let c = firstStudent; c < hdr.length; c++) {
    const v = hdr[c];
    if (isText(v)) students.push({ col: c, name: String(v).trim() });
  }
  const skills = [], scores = [];
  let lastUnit = '', lastLesson = '';
  for (let i = h + 1; i < rows.length; i++) {
    const r = rows[i] || [];
    const name = r[cSkill];
    if (!isText(name)) continue;
    if (isText(r[cUnit])) lastUnit = String(r[cUnit]).trim();
    if (cLesson >= 0 && isText(r[cLesson])) lastLesson = String(r[cLesson]).trim();
    const sk = { unit: lastUnit || '(no unit)', lesson: lastLesson, name: String(name).trim(), id: cId >= 0 && r[cId] != null ? String(r[cId]).trim() : '' };
    const row = students.map(s => asScore(r[s.col]));
    // IXL lists a skill again when two lessons in one unit share it; it is one skill, so keep one row (best score of the two).
    const dup = sk.id ? skills.findIndex(x => x.unit === sk.unit && x.id === sk.id) : -1;
    if (dup >= 0) { scores[dup] = scores[dup].map((v, j) => v == null ? row[j] : row[j] == null ? v : Math.max(v, row[j])); continue; }
    skills.push(sk); scores.push(row);
  }
  return { students: students.map(s => s.name), skills, scores };
}

// Filename -> { date, courseNum, section, courseTag, accelerated, key, label }
function parseIxlFilename(fn) {
  const base = fn.replace(/\.[^.]+$/, '').replace(/\s\(\d+\)$/, '');
  const date = (base.match(/_(\d{4}-\d{2}-\d{2})_/) || [])[1] || null;
  const m = base.match(/_(\d{6,8})-([A-Za-z0-9]+)-(M_J-[A-Za-z0-9]+|[A-Za-z0-9_]+?)_(?:Math|Algebra|Pre)/);
  const courseNum = m ? m[1] : null, section = m ? m[2] : null, courseTag = m ? m[3].replace(/_/g, '/') : null;
  const flat = base.replace(/_/g, ' ').replace(/-/g, ' ');
  const accelerated = /\bACC\b|Accelerated|Advanced|Honors|\bAlgebra\b(?! *readiness)/i.test(flat) && !/Pre[ -]?Algebra/i.test(flat);
  const key = courseNum && section ? courseNum + '-' + section : base.replace(/_?\d{4}-\d{2}-\d{2}_?/, '_').replace(/_(This|Last)[-_ ]School[-_ ]Year_?/i, '_');   // a renamed class still keys the same week to week
  // Lake County section codes read 7T<period>A: 7T1A is 1st period. Label it the way the teacher says it.
  const pm = section && section.match(/^\d?T(\d)[A-Z]?$/i); const period = pm ? Number(pm[1]) : null;
  const ord = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
  const label = period ? `${ord(period)} Period · ${accelerated ? 'Accelerated' : 'On-level'}` : section ? section + (courseTag ? ' · ' + courseTag : '') : base.slice(0, 40);
  const lastYear = /_Last[-_ ]School[-_ ]Year(_|$)/i.test(base);   // IXL's own date-range word: last school year's grid (15 Nov 2026 audit, IMP-03)
  return { date, courseNum, section, courseTag, accelerated, key, label, period, lastYear };
}

/* FAST progress-monitoring report (Focus "FAST report", one row per student). Three header rows: column names, then the
   school year and the window (PM1, PM2, PM3, Total) under the grouped "Achievement Level" and "Scale Score" columns.
   Every column is kept (Croix, 21 Oct 2026: "I don't want Tally to ignore that stuff. I want it to log it. It's all
   important … The L30 is especially important because the lower quartile is a whole bucket item on the school
   grade"): the scores per window as records, and every other column, under its own heading, in `info`. */
function parseFastReport(rows) {
  const txt = v => v == null ? '' : String(v).trim();
  const h = rows.slice(0, 15).findIndex(r => r && r.some(v => /scale\s*score/i.test(txt(v))) && r.some(v => /achievement/i.test(txt(v))));
  if (h < 0) return null;
  const hdr = rows[h].map(txt); const yr = (rows[h + 1] || []).map(txt), pm = (rows[h + 2] || []).map(txt);
  const col = re => hdr.findIndex(v => re.test(v));
  const cId = col(/(^|[^a-z])id([^a-z]|$)/i), cName = col(/^student/i), cGrade = col(/grade\s*level/i), cPct = col(/percentile/i), cAbove = col(/tested\s*above/i), cTestLvl = col(/test\s*level/i);
  const width = Math.max(hdr.length, yr.length, pm.length); let group = '', prevGroup = ''; const cols = [], extra = [];
  const clean = v => String(v || '').replace(/^[\uFEFF"]+|"+$/g, '').replace(/^ï»¿"*/, '').replace(/"+$/, '').trim();
  for (let c = 0; c < width; c++) {
    if (hdr[c]) { if (!/growth/i.test(hdr[c])) prevGroup = hdr[c]; group = hdr[c]; }
    const y = (yr[c] || '').match(/(\d{4})\D{1,9}(\d{2})(\d{2})?/), w = (pm[c] || '').match(/^PM\s*(\d)$/i);
    const yy = y ? y[1] + '-' + (y[3] || y[2]) : '';
    if (y && (pm[c] || '')) {   // a grouped column: a score window, or growth as the report states it
      const kind = w && /achievement/i.test(group) ? 'level' : w && /scale/i.test(group) ? 'scale' : null;
      if (!kind) { extra.push({ c, label: `${/growth/i.test(group) ? (/scale/i.test(prevGroup) ? 'Scale growth' : /achievement/i.test(prevGroup) ? 'Level growth' : clean(group)) : clean(group)}${/growth/i.test(group) ? '' : ' ' + yy} ${pm[c]}`.replace(/\s+/g, ' ').trim() }); continue; }
    } else { if (hdr[c] && c !== cId && c !== cName) extra.push({ c, label: clean(hdr[c]) }); continue; }
    if (!y || !w) continue;
    const kind = /achievement/i.test(group) ? 'level' : 'scale';
    cols.push({ c, kind, year: y[1] + '-' + (y[3] || y[2]), pm: 'PM' + w[1] });
  }
  if (!cols.some(x => x.kind === 'scale')) return null;
  const wins = []; cols.forEach(x => { if (!wins.some(v => v.year === x.year && v.pm === x.pm)) wins.push({ year: x.year, pm: x.pm }); });
  const order = v => v.year + v.pm; wins.sort((a, b) => order(a).localeCompare(order(b)));
  const pm3s = wins.filter(v => v.pm === 'PM3'); const pctWin = pm3s.length ? pm3s[pm3s.length - 1] : null;   // the report's one Percentile column belongs to its PM3
  /* 15 Nov 2026 audit (CNF-03): the newest year is this year only if it holds a window other than PM3 (fastYearNow's rule); a report from August holds only last spring's PM3 */
  const newest = wins.length ? wins[wins.length - 1].year : null; const lastYear = newest && wins.some(v => v.year === newest && v.pm !== 'PM3') ? newest : null;
  const num = v => { const t = txt(v); return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null; };
  const students = []; let blank = 0;
  for (let i = h + 3; i < rows.length; i++) {
    const r = rows[i]; if (!r || !r.some(v => txt(v))) continue;
    const id = cId >= 0 ? txt(r[cId]).replace(/^"+|"+$/g, '') : '', name = cName >= 0 ? txt(r[cName]) : '';
    const tests = wins.map(w => { const t = { test: 'FAST', pm: w.pm, year: w.year };
      cols.filter(x => x.year === w.year && x.pm === w.pm).forEach(x => { const v = num(r[x.c]); if (v != null) t[x.kind] = v; });
      if (pctWin && w === pctWin && cPct >= 0 && num(r[cPct]) != null && t.scale != null) t.pct = num(r[cPct]);
      if (w.pm === 'PM3' && cTestLvl >= 0 && num(r[cTestLvl]) != null && w.year !== lastYear) t.grade = num(r[cTestLvl]);
      if (cAbove >= 0) t.above = w.year === lastYear && /^y/i.test(txt(r[cAbove]));   /* said on every window, so a later report clears a mark an older one put on the wrong window */
      return t; }).filter(t => t.scale != null || t.level != null);
    if (!id && !name) { blank++; continue; }
    const info = {}; extra.forEach(x => { const v = txt(r[x.c]); if (v && x.label) info[x.label] = v.slice(0, 80); });
    if (tests.length || Object.keys(info).length) students.push({ id, name, grade: cGrade >= 0 ? num(r[cGrade]) : null, tests, info });
  }
  return { students, blank, windows: wins, columns: extra.map(x => x.label) };
}

if (typeof module !== 'undefined') module.exports = { inflateRaw, readZip, xlsxToRows, csvToRows, parseIxlGrid, parseIxlFilename, asScore, parseFastReport };
