// Tickets, the part with no screen (examcore.js, 12 Dec 2026), under Node: the code and its tid against fixed vectors (the site
// computes the same: SIT_DESIGN.md, "The store"), the word lists, the random draw, the catalog reader, the proposed parts, the
// wire shape of a ticket, the site's answers read strictly, the board, a v: 2 record and a v: 1 record, and "two tests" vs parts;
// the site's watch of one test (19 Dec 2026): its parts read strictly, a question's verdict from its parts', no key ever kept.
const path = require('path'); process.chdir(path.resolve(__dirname, '..'));
const E = require('../examcore.js'); const nodeCrypto = require('crypto');
let fails = 0, passes = 0; const check = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else fails++; };
(async () => {
  /* the tid: SHA-256 of "sit-ticket|" + norm(code), the first 16 hex characters (vectors computed with Node's own SHA-256) */
  const V = [['maple-otter-42', 'maple-otter-42', '51793808b41e3971'], ['  Maple Otter 42 ', 'maple-otter-42', '51793808b41e3971'], ['MAPLE_otter--42!', 'maple-otter-42', '51793808b41e3971'],
    ['cedar-puffin-38', 'cedar-puffin-38', 'e4b4b89488cf88db'], ['river-falcon-57', 'river-falcon-57', '1ae75ebe4e2adf42'], ['Lunar Ferret 29', 'lunar-ferret-29', 'eb0dc17b11276fc5'], ['', '', '9de194ac72d68cf8'],
    ['cedar-puffin-08', 'cedar-puffin-08', '292f2a9df5b037c8']];   // the last: a code made before the digits were 2-9 still hashes the same (its ticket stays good)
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
  const c1 = E.sitCode(fixed); check(/^[a-z]{3,7}-[a-z]{3,7}-[2-9]{2}$/.test(c1) && E.sitIsCode(c1), 'a code is word-word-dd, each digit 2-9, and reads as a ticket\'s: ' + c1);
  check(!E.sitIsCode('maple-otter-4') && !E.sitIsCode('maple-maple-42') && E.sitIsCode('Maple Otter 42') && !E.sitIsCode('lunar-ferret-00') && !E.sitIsCode('maple-otter-41') && !E.sitIsCode('maple-otter-10'), 'sitIsCode takes only list words and two digits 2-9 (case and separators forgiven); no 0 or 1 (review L5: 0 reads as O, 1 as l)');
  /* 19 Dec 2026: 320,000 codes and a spread under 1.04. It was 40,000 and 1.08, which chance alone crosses about once in 150
     runs: a whole-suite run that day read 4783–5178, a ratio of 1.083, and the same suite passed alone a minute later. With
     320,000 each digit is expected 40,000 times, give or take about 200, so by chance the eight span more than 1.04 about twice
     in a million runs, and a draw that favored some digits by five percent or more still fails. */
  { const tally = { a: {}, b: {} }; for (let i = 0; i < 320000; i++) { const d = E.sitCode(k => nodeCrypto.randomBytes(k)).slice(-2); tally.a[d[0]] = (tally.a[d[0]] || 0) + 1; tally.b[d[1]] = (tally.b[d[1]] || 0) + 1; }
    const ks = o => Object.keys(o).sort().join(''), sp = o => Math.max(...Object.values(o)) / Math.min(...Object.values(o));
    check(ks(tally.a) === '23456789' && ks(tally.b) === '23456789' && sp(tally.a) < 1.04 && sp(tally.b) < 1.04, 'in 320,000 codes each digit is 2-9 only and each of the eight comes up evenly (' + Math.min(...Object.values(tally.a)) + '–' + Math.max(...Object.values(tally.a)) + ', ' + Math.min(...Object.values(tally.b)) + '–' + Math.max(...Object.values(tally.b)) + ')'); }
  // evenly: a draw at or past the largest multiple of n is drawn again
  let q = [[255, 255, 255, 255], [0, 0, 0, 205]]; const seq = k => Uint8Array.from(q.shift());
  check(E.evenly(100, seq) === 5 && q.length === 0, 'a 32-bit draw past the last whole multiple of n is thrown away and drawn again');
  const counts = new Array(10).fill(0); for (let i = 0; i < 50000; i++) counts[E.evenly(10, k => nodeCrypto.randomBytes(k))]++;
  check(Math.max(...counts) / Math.min(...counts) < 1.08, 'draws are even (50,000 draws of 10: ' + Math.min(...counts) + '–' + Math.max(...counts) + ')');
  const seen = new Set(); for (let i = 0; i < 2000; i++) seen.add(E.sitCode(k => nodeCrypto.randomBytes(k))); check(seen.size > 1990, '2,000 codes: almost all different (' + seen.size + '); Tally re-draws any it holds');

  /* tags (review H1): a random number 10-99, different for every ticket of the period in one Make, never a roster place */
  const R = k => nodeCrypto.randomBytes(k); const d1 = E.drawTags(28, [], R);
  check(d1.length === 28 && new Set(d1).size === 28 && d1.every(n => Number.isInteger(n) && n >= 10 && n <= 99), '28 tags: 28 different numbers from 10 to 99');
  const held = Array.from({ length: 50 }, (_, i) => 10 + i * 1); const d2 = E.drawTags(40, held, R);
  check(d2.every(n => !held.includes(n)) && new Set(d2).size === 40, 'the numbers the period\'s live tickets hold are left for last (40 drawn, 50 held: none of the held)');
  const d3 = E.drawTags(60, held, R); check(new Set(d3).size === 60 && d3.slice(0, 40).every(n => !held.includes(n)) && d3.slice(40).every(n => held.includes(n)), 'past the free ones, held numbers come next, still never twice in one Make');
  const d4 = E.drawTags(120, [], R); check(new Set(d4).size === 120 && d4.slice(0, 90).every(n => n <= 99) && d4.slice(90).every(n => n >= 100 && n <= 999), 'past 90 in one Make: 100-999, still all different');
  { const first = {}; for (let i = 0; i < 18000; i++) { const n = E.drawTags(3, [], R)[0]; first[n] = (first[n] || 0) + 1; } const v = Object.values(first);
    check(Object.keys(first).length === 90 && Math.max(...v) / Math.min(...v) < 1.6, 'every number 10-99 is as likely as any other (18,000 draws: ' + Math.min(...v) + '–' + Math.max(...v) + ' each)'); }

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
  /* Things to look at for a ticket test that ended (review L4): nothing reopens it in the cockpit */
  const ended = (v, how, unr) => E.flags({ sec: 's4', course: 'm7', unit: 10, scope: '', kind: '', rows: [], recs: [{ ...rec('B1', 0, 5), v, ended: how, unreached: unr, awayN: 3, rule: { leave: 'end', after: 3 } }], fails: {}, picks: {} }).filter(f => f.code === 'B1' && ['left', 'teacher', 'day', 'bell', 'time'].includes(f.kind));
  const t2 = ended(2, 'teacher', 2)[0], l2 = ended(2, 'left', 1)[0], y2 = ended(2, 'day', 0)[0], t1 = ended(1, 'teacher', null)[0];
  check(t2 && !/cockpit/.test(t2.todo) && /can't be reopened/.test(t2.todo) && /retake ticket/.test(t2.todo) && /2 questions never reached earn nothing/.test(t2.todo) && /ended before they handed it in/.test(t2.text), 'a ticket test you ended: no "open it again in the cockpit"; what applies: it stands or a retake ticket; the questions never reached said');
  check(l2 && !/cockpit/.test(l2.todo) && /1 question never reached earns nothing/.test(l2.todo) && y2 && y2.kind === 'day' && /4:15/.test(y2.text) && !/never reached/.test(y2.todo), 'the same for one that ended itself (End after N) and one the 4:15 close ended');
  check(t1 && /open the test again in the cockpit/.test(t1.todo) && !ended(1, 'day', null).length, 'a test of the old engine (v: 1) still says to open it again in the cockpit, as it can be');
  const b2 = ended(2, 'bell', 3)[0]; check(b2 && b2.kind === 'bell' && /kept at the bell, then made final/.test(b2.text) && /3 questions never reached/.test(b2.todo) && !/cockpit/.test(b2.todo), 'a test kept at the bell and then made final (the site\'s ended "bell") says so, and what applies');
  check(E.readRecord({ ...v2, ended: 'bell' }).ended === 'bell' && E.readRecord({ ...v1, ended: 'bell' }).ended === null && E.readRecord({ ...v2, ended: 'student' }).ended === null, 'ended "bell" reads on a v: 2 record only; "student" (handed in) is no flag');
  /* the watch (GET /api/tally/watch?id=): what one going test holds, read strictly */
  { const P = (q, id, type, typed, v, o = {}) => ({ q, id, type, typed, v, almost: false, flag: false, locked: false, changes: 1, ...o });
    const W = E.readWatch({ id: '0123456789abcdef', status: 'open', now: 50, seen: 40, saves: 7, lock: 1, front: 6, total: 18, cur: 5, answered: 99, right: 99, key: 'x', parts: [
      P(1, '1', 'mc', 1, 'right', { locked: true }), P(2, '2a', 'text', '3/4', 'wrong', { almost: true, flag: true, changes: 4 }), P(2, '2b', 'text', '12', 'right'), P(3, '3', 'multi', [0, 2], 'wrong'),
      P(4, '4', 'nline', { c: '-3', closed: true, dir: 'left' }, 'right', { key: 'nline:-3|closed|left' }), P(5, '5a', 'text', '  ', 'wrong'), P(5, '5b', 'text', ['', null], 'right'), P(6, '6', 'text', 'x'.repeat(400), 'unread'),
      P(7, '7', 'mc', 2, 'correct'), P(0, '9', 'mc', 1, 'right'), P(2.5, '8', 'mc', 1, 'right'), P(8, 'x1', 'mc', 1, 'right'), P('9', '9', 'mc', 1, 'right'), null, 'text'] });
    const Q = n => W.questions.find(x => x.q === n);
    check(W.id === '0123456789abcdef' && W.status === 'open' && W.saves === 7 && W.lock === 1 && W.front === 6 && W.total === 18 && W.cur === 5 && !W.sealed && JSON.stringify(W.questions.map(x => x.q)) === '[1,2,3,4,5,6,7]', 'the watch: its test, where it stands, and a question for each number, in order (a part with no whole number from 1, or no part id, is dropped)');
    check(Q(1).parts[0].text === 'B' && Q(3).parts[0].text === 'A, C' && Q(4).parts[0].text === '−3 · closed dot · arrow ←' && Q(2).parts.map(p => p.label).join() === 'a,b' && Q(1).parts[0].label === '', 'each part\'s value as the record view prints it: a choice by its letter, a number line in words; a two-part question\'s parts by their letters');
    check(Q(1).v === 'right' && Q(1).locked && Q(2).v === 'part' && Q(2).flag && Q(2).parts[0].almost && Q(3).v === 'wrong' && Q(4).v === 'right' && Q(5).v === 'blank' && Q(6).v === 'wrong' && Q(7).v === null, 'a question\'s verdict from its parts\': right, part right (one right, one almost), wrong, blank, can\'t-read counts as not right; a verdict that is not the judge\'s reads as none');
    check(Q(5).parts.every(p => p.blank && p.v === 'blank' && p.text === '' && !p.almost) && Q(7).parts[0].v === null && Q(6).parts[0].v === 'unread' && Q(6).parts[0].text.length < 340, 'spaces and a list of blanks are nothing typed (blank whatever the site said); an unknown verdict is never shown as right; a long answer is cut');
    check(W.parts === 9 && W.answered === 7 && W.right === 3 && Q(2).parts[0].changes === 4, 'the counts are counted here from the parts read (9 parts, 7 holding a value, 3 right), not taken from the site\'s own');
    check(!JSON.stringify(W).includes('nline:') && !('key' in W) && W.questions.every(x => x.parts.every(p => !('key' in p) && !('typed' in p))), 'a key the site should never send is not kept, even if it came');
    const Z = E.readWatch({ id: '0123456789abcdef', status: 'sealed', now: 5, points: 20, of: 30, parts: [P(1, '1', 'mc', 1, 'right')] });
    check(Z.sealed && Z.points === 20 && Z.of === 30 && Z.questions.length === 0 && Z.answered === 0, 'a locked test: sealed, its score, and no answers (they are in the record)');
    const N = [E.readWatch(null), E.readWatch('x'), E.readWatch({ id: 'nope', status: 'zz', parts: 'x' })];
    check(N.every(x => x.id === null && x.questions.length === 0 && x.status === 'new' && !x.sealed), 'nothing, text, or a body that is not a watch: read as nothing, never an error');
    check(E.blankVal(null) && E.blankVal(' ') && E.blankVal([]) && E.blankVal([null, ' ']) && E.blankVal({}) && !E.blankVal(0) && !E.blankVal('0') && !E.blankVal([0]) && !E.blankVal({ c: '' }), 'blank is the site\'s own blank: nothing, spaces, an empty list or object; a 0 (choice A) is an answer'); }
  console.log(fails ? `\n${fails} FAILED (${passes} passed)` : `\nALL PASS (${passes})`); process.exitCode = fails ? 1 : 0;
})().catch(e => { console.error(e); process.exit(1); });
