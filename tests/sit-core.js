// Tickets, the part with no screen (examcore.js, 12 Dec 2026), under Node: the code and its tid against fixed vectors (the site
// computes the same: SIT_DESIGN.md, "The store"), the word lists, the random draw, the catalog reader, the proposed parts, the
// wire shape of a ticket, the site's answers read strictly, the board, a v: 2 record and a v: 1 record, and "two tests" vs parts.
const path = require('path'); process.chdir(path.resolve(__dirname, '..'));
const E = require('../examcore.js'); const nodeCrypto = require('crypto');
let fails = 0, passes = 0; const check = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else fails++; };
(async () => {
  /* the tid: SHA-256 of "sit-ticket|" + norm(code), the first 16 hex characters (vectors computed with Node's own SHA-256) */
  const V = [['maple-otter-42', 'maple-otter-42', '51793808b41e3971'], ['  Maple Otter 42 ', 'maple-otter-42', '51793808b41e3971'], ['MAPLE_otter--42!', 'maple-otter-42', '51793808b41e3971'],
    ['cedar-puffin-08', 'cedar-puffin-08', '292f2a9df5b037c8'], ['river-falcon-17', 'river-falcon-17', 'fa4743d037ed7575'], ['', '', '9de194ac72d68cf8']];
  for (const [c, n, t] of V) { check(E.sitNorm(c) === n, `norm(${JSON.stringify(c)}) = "${n}"`); check(await E.sitTid(c) === t, `tid(${JSON.stringify(c)}) = ${t}`); }
  const ref = c => nodeCrypto.createHash('sha256').update('sit-ticket|' + E.sitNorm(c)).digest('hex').slice(0, 16);
  let agree = true; for (let i = 0; i < 300; i++) { const c = E.sitCode(k => nodeCrypto.randomBytes(k)); if (await E.sitTid(c) !== ref(c)) agree = false; } check(agree, 'tid agrees with an independent SHA-256 for 300 random codes');

  /* the word lists */
  const W1 = E.WORDS1, W2 = E.WORDS2, all = W1.concat(W2);
  check(W1.length >= 128 && W2.length >= 128, `two lists of at least 128 words (${W1.length}, ${W2.length})`);
  check(new Set(W1).size === W1.length && new Set(W2).size === W2.length && !W1.some(w => W2.includes(w)), 'no word twice, none in both lists');
  check(all.every(w => /^[a-z]{3,7}$/.test(w)), 'every word 3-7 plain lower-case letters');
  const RUDE = ['ass', 'butt', 'poop', 'pee', 'fart', 'dumb', 'fat', 'ugly', 'stupid', 'kill', 'dead', 'die', 'hate', 'sex', 'cock', 'pussy', 'beaver', 'cougar', 'booby', 'boob', 'tit', 'turd', 'pig', 'cow', 'rat', 'donkey', 'skunk', 'weasel', 'whale', 'hippo', 'shrimp', 'slug', 'worm', 'toad', 'chicken', 'turkey', 'sloth', 'mole', 'snake', 'nerd', 'gay', 'hell', 'damn', 'drug', 'gun', 'desert', 'arctic', 'giraffe', 'raccoon', 'prairie', 'glacier'];
  check(!all.some(w => RUDE.includes(w)), 'no word on the list of rude, unkind, embarrassing or easily misspelled ones');
  const looks = (a, b) => a !== b && a.length === b.length && [...a].filter((c, i) => c !== b[i]).length === 1;
  const close = []; W1.forEach(a => W1.forEach(b => { if (a < b && looks(a, b)) close.push(a + '/' + b); })); W2.forEach(a => W2.forEach(b => { if (a < b && looks(a, b)) close.push(a + '/' + b); }));
  check(close.length <= 6, 'few pairs in one list a single letter apart (' + close.join(', ') + ')');

  /* the code: two words and two digits, every word and digit pair reachable, unbiased */
  let r = 0; const fixed = k => { const b = new Uint8Array(k); for (let i = 0; i < k; i++) b[i] = (r++ * 37) & 255; return b; };
  const c1 = E.sitCode(fixed); check(/^[a-z]{3,7}-[a-z]{3,7}-\d\d$/.test(c1) && E.sitIsCode(c1), 'a code is word-word-dd and reads as a ticket\'s: ' + c1);
  check(!E.sitIsCode('maple-otter-4') && !E.sitIsCode('maple-maple-42') && E.sitIsCode('Maple Otter 42'), 'sitIsCode takes only list words and two digits (case and separators forgiven)');
  // evenly: a draw at or past the largest multiple of n is drawn again
  let q = [[255, 255, 255, 255], [0, 0, 0, 205]]; const seq = k => Uint8Array.from(q.shift());
  check(E.evenly(100, seq) === 5 && q.length === 0, 'a 32-bit draw past the last whole multiple of n is thrown away and drawn again');
  const counts = new Array(10).fill(0); for (let i = 0; i < 50000; i++) counts[E.evenly(10, k => nodeCrypto.randomBytes(k))]++;
  check(Math.max(...counts) / Math.min(...counts) < 1.08, 'draws are even (50,000 draws of 10: ' + Math.min(...counts) + '–' + Math.max(...counts) + ')');
  const seen = new Set(); for (let i = 0; i < 2000; i++) seen.add(E.sitCode(k => nodeCrypto.randomBytes(k))); check(seen.size > 1990, '2,000 codes: almost all different (' + seen.size + '); Tally re-draws any it holds');

  /* the catalog, in the contract's words and its likely layouts */
  const CAT = require('./exam/sit.js').CATALOG; const c = E.readCatalog({ on: true, now: 5, ...CAT });
  check(c.on && c.courses.m7.length === 3 && c.courses.a7.length === 1 && c.courses.m7[1].sections.length === 4 && c.courses.m7[1].lessons[0].scope === 'lesson-10.03', 'the catalog: courses, units, sections, lessons');
  const c2 = E.readCatalog({ courses: { m7: { units: { 10: { title: 'X', sections: [{ title: 'a', points: 5, questions: 2 }] } } }, zz: [] } });
  check(c2.courses.m7[0].unit === 10 && !c2.courses.zz, 'courses and units keyed by name or number read too; an unknown course is left out');
  check(Object.keys(E.readCatalog(null).courses).length === 0 && E.readCatalog({ courses: [{ course: 'm7', units: [{ unit: 'x' }, { unit: 3.5 }, { unit: 4, lessons: [{ scope: '<b>' }] }] }] }).courses.m7.map(u => u.unit + ':' + u.lessons.length).join() === '4:0', 'nonsense is dropped: no unit that isn\'t a whole number, no odd scope');

  /* parts: the break nearest the middle by points */
  const S = c.courses.m7[1].sections;   // 8, 10, 12, 10
  check(JSON.stringify(E.proposeCut(S, 2)) === '[2]', 'two parts of 8/10/12/10: before section 3 (18 + 22)');
  check(JSON.stringify(E.proposeCut(S, 3)) === '[1,3]' || JSON.stringify(E.proposeCut(S, 3)) === '[2,3]', 'three parts: two breaks, ascending, each at a section break: ' + JSON.stringify(E.proposeCut(S, 3)));
  check(E.proposeCut(S.slice(0, 1), 2) === null && JSON.stringify(E.proposeCut([{ points: 1 }, { points: 100 }], 2)) === '[1]', 'no parts for one section; never an empty part');
  check(E.cutOk([2], 2, 4) && !E.cutOk([0], 2, 4) && !E.cutOk([4], 2, 4) && !E.cutOk([2, 2], 3, 4) && !E.cutOk([1], 3, 4) && E.cutOk([], 0) && !E.cutOk([1], 0), 'cut: parts − 1 ascending section indices from 1 to the count − 1');
  check(JSON.stringify(E.partsOfCut(S, [3]).map(p => p.points)) === '[30,10]', 'what each part holds, in points');

  /* the wire: exactly the contract's 13 keys, in its order */
  const t = { code: 'maple-otter-42', tid: '51793808b41e3971', student: { sec: 'p4', n: 'NGUYEN, AVA', id: '3333300400' }, course: 'm7', unit: 10, scope: '', scopeName: '', kind: 'test', part: 1, parts: 2, cut: [2], mult: 150, tag: '4-03', per: '4', batch: 'ab', made: 'x', state: 'made', after: null, cont: null, printed: null, log: [['x', 'NGUYEN']] };
  const w = E.wireTicket(t);
  check(JSON.stringify(Object.keys(w)) === JSON.stringify(E.TICKET_KEYS) && E.TICKET_KEYS.join() === 'tid,tag,per,course,unit,scope,kind,part,parts,cut,mult,after,cont', 'a ticket on the wire is exactly tid, tag, per, course, unit, scope, kind, part, parts, cut, mult, after, cont');
  check(!/NGUYEN|AVA|3333300400|maple/i.test(JSON.stringify(w)), 'the wire carries no name, no ID and not the code');
  check(E.ticketProblem(t, c) === '' && /parts/.test(E.ticketProblem({ ...t, scope: 'lesson-10.03' }, c)) && /lesson/.test(E.ticketProblem({ ...t, parts: 0, part: 0, cut: [], scope: 'lesson-99' }, c)) && /tag/.test(E.ticketProblem({ ...t, tag: '-x' }, c)) && /time/.test(E.ticketProblem({ ...t, mult: 120 }, c)) && /section/.test(E.ticketProblem({ ...t, cut: [4] }, c)), 'Tally checks its side of the contract before sending (tag, time setting, scope, parts, cut)');
  check(E.TAG_RE.test('6-03') && E.TAG_RE.test('03') && !E.TAG_RE.test('-03') && !E.TAG_RE.test('6-03456789012') && E.PER_RE.test('') && E.PER_RE.test('12') && !E.PER_RE.test('1234'), 'tag and period as the store pins them');

  /* the site's answers */
  const s1 = E.readSent({ ok: true, added: 1, dup: ['51793808b41e3971', 'zz'], bad: [{ i: 1, error: 'scope' }, { i: 9, error: 'x' }, { i: -1 }] }, 2);
  check(s1 && s1.dup.size === 1 && s1.bad.size === 1 && s1.bad.get(1) === 'scope', 'the send answer is read strictly: a tid that isn\'t one and an index out of range are ignored');
  check(E.readSent({ ok: false }, 1) === null && E.readSent('<html>', 1) === null, 'anything but {ok: true} is no answer: nothing is marked sent');
  check(/lesson/.test(E.badWords('scope')) && /field/.test(E.badWords('key')) && /"weird thing"/.test(E.badWords('weird thing')), 'a refusal in plain words; an unknown one quoted');
  const B = E.readBoard({ on: true, now: 1, room: { id: 1, code: 'K7QF', label: '4th', per: '4', ends: 9, base: 3000 }, rows: [{ id: '0123456789abcdef', tid: '51793808b41e3971', tag: '4-03', status: 'open', look: ['time', 'zz'], left: -5, parts: 2, part: 1 }, { id: 'fedcba9876543210', status: 'sealed' }, { tid: 'bad', tag: '<b>', status: 'what' }] });
  check(B.room.code === 'K7QF' && B.rows.length === 3 && B.rows[0].look.join() === 'time' && B.rows[1].tid === null && B.rows[1].tag === null && B.rows[2].tag === null && B.rows[2].status === 'new', 'the board: rows in the contract\'s shape; a locked row after 4:15 without tag or tid reads as such; junk is dropped');

  /* a v: 2 record, and a v: 1 record still read */
  const F = require('./exam/fixtures.js'); const b = F.build(); const v1 = b.recs[0].record;
  const R1 = E.readRecord(v1); check(R1.v === 1 && R1.ticket === null && R1.nparts === 0 && R1.kind === null && R1.parts.length === v1.parts.length && R1.parts.every(p => p.reached) && R1.seconds === Math.round((v1.site.finished - v1.site.started) / 1000), 'a v: 1 record reads as before (no ticket, every part reached, the seconds from start to finish)');
  const v2 = JSON.parse(JSON.stringify(v1)); Object.assign(v2, { v: 2, ticket: '51793808b41e3971', tag: '4-03', kind: 'retake', part: 2, nparts: 2, window: [9, 18], reached: 7, mult: 150, allow: 4500, used: 3100, ended: 'day',
    sittings: [{ room: 1, label: '4th period', tid: '51793808b41e3971', started: 1, ended: 2, how: 'day', qoff: 0, front: 7, away: 1, awaySeconds: 4, log: null }, 'junk'], acts: [{ at: 5, act: 'time', by: 'tally', minutes: 10 }, { at: 6, act: 'explode' }] });
  v2.parts[v2.parts.length - 1].reached = false; v2.parts[v2.parts.length - 2].reached = false;
  const R2 = E.readRecord(v2);
  check(R2.v === 2 && R2.ticket === '51793808b41e3971' && R2.tag === '4-03' && R2.kind === 'retake' && R2.part === 2 && R2.nparts === 2 && JSON.stringify(R2.window) === '[9,18]' && R2.reached === 7 && R2.mult === 150 && R2.allow === 4500 && R2.used === 3100, 'a v: 2 record: ticket, tag, kind, part, nparts, window, reached, mult, allow, used');
  check(R2.seconds === 3100 && R2.ended === 'day', 'its time is the seconds worked (used), not start to finish across days; ended by the 4:15 close reads "day"');
  check(R2.sittings.length === 1 && R2.sittings[0].front === 7 && R2.acts.length === 1 && R2.acts[0].minutes === 10, 'sittings and acts kept in their shape, junk dropped');
  check(R2.parts.filter(p => !p.reached).length === 2 && R2.parts.length === v1.parts.length, 'parts never handed out read reached: false');
  check(E.readRecord({ ...v2, nparts: undefined, parts: 3 }).nparts === 3 && E.readRecord({ ...v2, nparts: undefined }).nparts === 0, 'the count is read from nparts (the site\'s name), or from parts when that is a number');
  check(E.readRecord({ ...v2, ticket: 'NGUYEN', tag: '<b>', kind: 'x', mult: 7 }).ticket === null && E.readRecord({ ...v2, tag: '<b>' }).tag === null, 'a field out of shape reads as nothing');

  /* names and keys carry the kind; parts are one test */
  check(E.testKey('m7', 10, '') === 'm7/10' && E.testKey('m7', 10, '', 'retake') === 'm7/10' && E.testKey('m7', 10, '', 'quiz') === 'm7/10!quiz', 'a test\'s key is as before (a retake is the test again); a quiz or check is its own');
  check(E.sameTest({ course: 'm7', unit: 10, kind: 'test' }, { course: 'm7', unit: 10 }) && !E.sameTest({ course: 'm7', unit: 10, kind: 'quiz' }, { course: 'm7', unit: 10 }), 'sameTest tells a quiz from the test');
  check(E.ticketLine({ course: 'a7', unit: 4, kind: 'retake' }) === 'A7 · Unit 4 Test · Retake' && E.ticketLine({ course: 'm7', unit: 5, kind: 'test', part: 1, parts: 2 }) === 'M7 · Unit 5 Test · Part 1' && E.ticketLine({ course: 'm7', unit: 10, scope: 'lesson-10.03', kind: 'quiz' }, 'Lesson 10.03 · Writing') === 'M7 · Unit 10 · Lesson 10.03 · Quiz', 'the line a ticket prints, as the mockup has it');
  const rec = (code, part, pts) => ({ code, course: 'm7', unit: 10, scope: '', kind: 'test', part, parts: part ? 2 : 0, sec: 's4', n: 'A', ok: true, started: 1, finished: 2, points: pts, of: 10 });
  const fl = recs => E.flags({ sec: 's4', course: 'm7', unit: 10, scope: '', kind: '', rows: [], recs, fails: {}, picks: {} }).filter(f => f.kind === 'twice');
  check(fl([rec('A1', 1, 5), rec('A2', 2, 6)]).length === 0, 'Part 1 and Part 2 of one student are not "two tests"');
  check(fl([rec('A1', 1, 5), rec('A3', 1, 7)]).length === 1 && fl([rec('A1', 1, 5), rec('A3', 1, 7)])[0].part === 1, 'two records of the same part are, and the flag names the part');
  check(fl([rec('A1', 0, 5), rec('A3', 0, 7)]).length === 1, 'two whole tests still are');
  console.log(fails ? `\n${fails} FAILED (${passes} passed)` : `\nALL PASS (${passes})`); process.exitCode = fails ? 1 : 0;
})().catch(e => { console.error(e); process.exit(1); });
