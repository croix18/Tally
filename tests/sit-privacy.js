// The privacy check for tickets (12 Dec 2026): Tally never lives on the website ("the risk of the data is too high"), names stay
// in Tally, and the site only ever sees codes in scrambled form (tids), tags and settings. audit(requests, names, ids) fails any
// request Tally sent to the site that carries a student's name or a part of one, a student ID, a key the contract
// (SIT_DESIGN.md, "Tally's addresses") does not list for that address, an address the contract does not name, a header Tally
// should not send, or a cookie or referrer. tests/sit-e2e.js runs it over every request of every ticket flow it drives; run
// alone, this file proves the audit itself catches each kind of leak (a planted name, a nickname-length part, an ID, an extra key,
// an unknown address, a query that isn't ?since=) and passes the shapes the contract allows. 19 Dec 2026: the watch
// (GET /api/tally/watch?id=<the test's id>, which Watch asks for a student's answers) is one of them: a test id and nothing else.
const KEYS = require('./exam/sit.js').KEYS;
const HDR = new Set(['accept', 'accept-language', 'accept-encoding', 'content-type', 'authorization', 'origin', 'user-agent', 'access-control-request-method', 'access-control-request-headers', 'connection', 'host', 'content-length', 'cache-control', 'pragma']);
const same = (o, keys) => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).every(k => keys.includes(k));
function bodyOk(path, method, b) {
  if (method === 'OPTIONS' || method === 'GET') return b == null ? '' : 'a body on a ' + method;
  let j; try { j = JSON.parse(b); } catch (e) { return 'a body that is not JSON'; }
  if (path === '/api/tally/pass') return same(j, []) ? '' : 'keys on the pass request';
  if (path === '/api/tally/tickets') { if (!same(j, ['batch', 'tickets']) || typeof j.batch !== 'string' || !/^[0-9a-f]{1,24}$/.test(j.batch) || !Array.isArray(j.tickets)) return 'the tickets body';
    for (const t of j.tickets) { if (!same(t, KEYS) || Object.keys(t).length !== KEYS.length) return 'a ticket with keys ' + Object.keys(t).join(','); if (!/^[0-9a-f]{16}$/.test(t.tid) || !/^[A-Za-z0-9][A-Za-z0-9 .-]{0,11}$/.test(t.tag) || !/^[A-Za-z0-9]{0,3}$/.test(t.per)) return 'a ticket field'; } return ''; }
  if (path === '/api/tally/void') return same(j, ['tids']) && Array.isArray(j.tids) && j.tids.every(x => /^[0-9a-f]{16}$/.test(x)) ? '' : 'the void body';
  if (path === '/api/tally/row') return same(j, ['id', 'act', 'minutes']) && /^[0-9a-f]{16}$/.test(j.id) && /^[a-z]{3,8}$/.test(j.act) && (j.minutes === undefined || Number.isInteger(j.minutes)) ? '' : 'the row body';
  return 'a body to ' + path;
}
function audit(reqs, names, ids) {
  const words = [...new Set(names.flatMap(n => String(n).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z]+/)).filter(w => w.length >= 3 && !['jr'].includes(w)))];
  const idList = (ids || []).map(String).filter(x => x.length >= 4); const bad = [];
  for (const r of reqs) {
    let u; try { u = new URL(r.url); } catch (e) { bad.push('not an address: ' + r.url); continue; }
    if (/^(file|data|blob|about):/.test(u.protocol)) continue;
    const pth = u.pathname, q = u.search;
    const known = /^\/api\/tally\/(pass|catalog|tickets|void|board|row|records|watch)$/.test(pth) || pth === '/api/test/key' || /^\/api\/test\/result\/[0-9A-Z]{12}$/.test(pth);
    if (!known) { bad.push('an address the contract does not name: ' + r.method + ' ' + pth); continue; }
    if (q && !(pth === '/api/tally/records' && /^\?since=\d+$/.test(q)) && !(pth === '/api/tally/watch' && /^\?id=[0-9a-f]{16}$/.test(q))) bad.push('a query: ' + pth + q);
    if (pth === '/api/tally/watch' && r.method !== 'GET' && r.method !== 'OPTIONS') bad.push('a ' + r.method + ' to ' + pth);
    const e = bodyOk(pth, r.method, r.body); if (e && pth.startsWith('/api/tally/')) bad.push(e + ' (' + pth + ')');
    if (!pth.startsWith('/api/tally/') && r.body) bad.push('a body to ' + pth);
    const H = r.headers || {}; for (const k of Object.keys(H)) { const l = k.toLowerCase(); if (l === 'cookie' || l === 'referer') { if (String(H[k] || '').length) bad.push(l + ' on ' + pth); } else if (!HDR.has(l) && !/^sec-/.test(l)) bad.push('a header ' + l + ' on ' + pth); }
    if (H.authorization && !/^Bearer [A-Za-z0-9_\-.]{16,200}$/.test(H.authorization)) bad.push('an Authorization that is not a pass');
    const hay = (decodeURIComponent(pth + q) + ' ' + (r.body || '') + ' ' + Object.entries(H).filter(([k]) => k.toLowerCase() !== 'authorization').map(x => x.join(':')).join(' ')).toLowerCase();
    for (const w of words) if (new RegExp('(^|[^a-z])' + w + '([^a-z]|$)').test(hay)) bad.push('the name part "' + w + '" in ' + r.method + ' ' + pth);
    for (const id of idList) if (hay.includes(id)) bad.push('a student ID in ' + r.method + ' ' + pth);
  }
  return bad;
}
module.exports = { audit };
if (require.main === module) {
  const { check, done } = require('./lib'); const F = require('./exam/fixtures.js');
  const names = F.P4.concat(F.P5), ids = ['3333300400', '3333300401'];
  const tk = { tid: '0123456789abcdef', tag: '4-03', per: '4', course: 'm7', unit: 10, scope: '', kind: 'test', part: 0, parts: 0, cut: [], mult: 150, after: null, cont: null };
  const R = (path, method, body, h) => ({ url: 'https://mrshaffer.org' + path, method, body: body === undefined ? null : JSON.stringify(body), headers: { 'content-type': 'application/json', authorization: 'Bearer ' + 'A'.repeat(43), ...(h || {}) } });
  const good = [R('/api/tally/pass', 'POST', {}, { authorization: undefined }), R('/api/tally/catalog', 'GET'), R('/api/tally/tickets', 'PUT', { batch: 'a1b2c3d4e5f6', tickets: [tk] }), R('/api/tally/void', 'POST', { tids: [tk.tid] }), R('/api/tally/board', 'GET'), R('/api/tally/row', 'POST', { id: 'fedcba9876543210', act: 'time', minutes: 5 }), R('/api/tally/records?since=1765555200000', 'GET'), R('/api/tally/watch?id=fedcba9876543210', 'GET'), R('/api/test/key', 'GET')];
  good[0].headers = { 'content-type': 'application/json' };
  check(!audit(good, names, ids).length, 'every shape the contract allows passes: ' + audit(good, names, ids).join(' | '));
  const one = (r, what) => { const b = audit([r], names, ids); check(b.length > 0, what + ' is caught: ' + (b[0] || 'NOT CAUGHT')); };
  one(R('/api/tally/tickets', 'PUT', { batch: 'a1', tickets: [{ ...tk, name: 'Ava Nguyen' }] }), 'a name riding along as an extra key');
  one(R('/api/tally/tickets', 'PUT', { batch: 'a1', tickets: [{ ...tk, tag: 'Ava' }] }), 'a first name as the tag');
  one(R('/api/tally/tickets', 'PUT', { batch: 'a1', tickets: [{ ...tk, scope: 'nguyen' }] }), 'a last name in a field');
  one(R('/api/tally/tickets', 'PUT', { batch: 'a1', tickets: [{ ...tk, tid: '3333300400abcdef'.slice(0, 16) }] }), 'a student ID');
  one(R('/api/tally/void', 'POST', { tids: [tk.tid], who: 'x' }), 'an extra key on void');
  one(R('/api/tally/row', 'POST', { id: 'fedcba9876543210', act: 'hold', note: 'Haruto' }), 'a note with a name on a row action');
  one(R('/api/tally/records?since=1&who=Sato', 'GET'), 'a name in the query');
  one(R('/api/tally/students', 'GET'), 'an address the contract does not name');
  one(R('/api/tally/watch?id=fedcba9876543210&who=Sato', 'GET'), 'a name beside the test id on the watch');
  one(R('/api/tally/watch?id=Haruto', 'GET'), 'a name in the place of the test id on the watch');
  one(R('/api/tally/watch?tid=0123456789abcdef', 'GET'), 'a ticket in the place of the test id on the watch');
  one(R('/api/tally/watch?id=fedcba9876543210', 'GET', { who: 'Ama' }), 'a body on the watch');
  one(R('/api/tally/watch?id=fedcba9876543210', 'POST', {}), 'a POST to the watch');
  one(R('/api/tally/board', 'GET', undefined, { cookie: 'a=b' }), 'a cookie');
  one(R('/api/tally/board', 'GET', undefined, { referer: 'file:///Tally.html' }), 'a referrer');
  one(R('/api/tally/board', 'GET', undefined, { 'x-student': 'Ama' }), 'a header of Tally\'s own');
  one(R('/api/tally/board', 'GET', undefined, { authorization: 'Bearer Ramírez José' }), 'a name in the Authorization');
  one(R('/api/tally/tickets', 'PUT', { batch: 'a1', tickets: [{ ...tk, tag: 'jose-4' }] }), 'a name without its accent');
  done();
}
