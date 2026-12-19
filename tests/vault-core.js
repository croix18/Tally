// The passphrase's lock, without a browser (19 Dec 2026; Croix: "Yes" to "A passphrase that truly encrypts Tally's storage and
// Full saves"). vault.js under Node (Web Crypto and CompressionStream are Node's own): a round trip, a wrong passphrase, a
// changed text or parameter, the parameters the envelope carries, the words Suggest draws. Made-up names only.
const { check, done, fs } = require('./lib');
const V = require('../vault.js'); const C = require('../examcore.js');
const why = async p => { try { await p; return null; } catch (e) { return e.why || '(no why) ' + e.message; } };
(async () => {
  const PASS = 'heron maple tundra puffin cobalt';
  const state = JSON.stringify({ sections: { 'period-1': { label: '1st Period', students: ['Quill, Avery', 'Marsh, Bennett'], grades: { students: ['QUILL, AVERY'], assignments: [{ name: 'Unit 3 Test', values: [91] }] } } }, sit: { time: { 'quill avery': 150 } }, exam: { pairs: ['{"priv":{"kty":"EC","d":"secret-d"},"pub":"TALLY1.x"}'] }, pad: 'Quill Avery 91 '.repeat(2000) });
  let t0 = Date.now(); const k = await V.makeKey(PASS); const ms = Date.now() - t0;
  check(k.iter === 600000 && V.ITER === 600000 && Buffer.from(k.salt, 'base64').length === 16 && k.key.extractable === false && k.key.algorithm.name === 'AES-GCM' && k.key.algorithm.length === 256, `the key: PBKDF2-SHA-256, 600,000 rounds, a 16-byte random salt, AES-256-GCM, not extractable (${ms} ms to make)`);
  check(JSON.stringify(k.key.usages.slice().sort()) === '["decrypt","encrypt"]', 'the key only locks and opens');
  const env = await V.lock(k, 'store', state); const text = JSON.stringify(env);
  check(env.vault === 1 && env.ctx === 'store' && env.kdf.alg === 'PBKDF2-SHA-256' && env.kdf.iter === 600000 && env.kdf.salt === k.salt && env.enc.alg === 'AES-256-GCM' && Buffer.from(env.enc.iv, 'base64').length === 12 && env.zip === 'deflate-raw', 'the envelope carries its parameters: version, use, PBKDF2-SHA-256 with its count and salt, AES-256-GCM with its IV, deflate-raw');
  check(text.indexOf('"salt"') < 200 && text.indexOf('"ct"') > text.indexOf('"salt"'), 'the parameters come first in the text (app.js reads the salt from its first characters)');
  check(!/Quill|Avery|Bennett|Marsh|secret-d|"d":|150|Unit 3/.test(text), 'nothing of the state can be read in the envelope: no name, grade, time setting or private key');
  check(text.length < state.length, `deflate before the lock: the locked text is smaller than the state (${text.length} vs ${state.length} characters)`);
  check((await V.unlock(k, env, 'store')) === state, 'a round trip gives back the very text');
  const k2 = await V.makeKey(PASS, k.salt, k.iter); check((await V.unlock(k2, text, 'store')) === state, 'the same passphrase, salt and count make the same key: it opens the envelope as text, on any computer');
  check(await why(V.openWith('heron maple tundra puffin cobalt!', env, 'store')) === 'key', 'a wrong passphrase is refused, and only as "key" (no hint what is wrong)');
  check((await V.openWith('  heron   maple tundra puffin cobalt ', env, 'store')).text === state && V.normPass('  a\u00a0 b ') === 'a b' && V.normPass('Cafe\u0301') === V.normPass('Caf\u00e9'), 'spaces at the ends and runs of spaces don\'t count; accents typed two ways are one');
  check(await why(V.openWith('HERON MAPLE TUNDRA PUFFIN COBALT', env, 'store')) === 'key', 'upper and lower case differ');
  const env2 = await V.lock(k, 'store', state); check(env2.enc.iv !== env.enc.iv && env2.ct !== env.ct, 'a fresh IV for every lock: the same state locks to a different text');
  // changed text and parameters
  const flip = s => { const i = Math.floor(s.length / 2); return s.slice(0, i) + (s[i] === 'A' ? 'B' : 'A') + s.slice(i + 1); };
  check(await why(V.unlock(k, { ...env, ct: flip(env.ct) }, 'store')) === 'key', 'one character of the locked text changed: refused');
  const iv2 = Buffer.from(env.enc.iv, 'base64'); iv2[0] ^= 1;
  check(await why(V.unlock(k, { ...env, enc: { ...env.enc, iv: iv2.toString('base64') } }, 'store')) === 'key', 'the IV changed: refused');
  check(await why(V.openWith(PASS, { ...env, kdf: { ...env.kdf, iter: 600001 } }, 'store')) === 'key', 'the count changed: refused (it is bound into the lock, and makes another key)');
  const s2 = Buffer.from(env.kdf.salt, 'base64'); s2[3] ^= 8;
  check(await why(V.openWith(PASS, { ...env, kdf: { ...env.kdf, salt: s2.toString('base64') } }, 'store')) === 'key', 'the salt changed: refused');
  check(await why(V.unlock(k, { ...env, ctx: 'full' }, 'full')) === 'key', 'a stored copy relabelled as a Full save: refused (its use is bound into the lock)');
  check(await why(V.unlock(k, env, 'full')) === 'format', 'opened for another use than it was locked for: refused before any work');
  check(await why(V.openWith(PASS, { ...env, kdf: { ...env.kdf, iter: 1000 } }, 'store')) === 'format' && await why(V.openWith(PASS, { ...env, kdf: { ...env.kdf, iter: 9e9 } }, 'store')) === 'format', 'a count too small (a weak key) or too big (a page that hangs) is not taken from a file');
  check(await why(V.unlock(k, '{"tally":4}', 'store')) === 'format' && await why(V.unlock(k, 'Tally is locked with a passphrase', 'store')) === 'format' && await why(V.unlock(k, { ...env, ct: 'not base64 !' }, 'store')) === 'format', 'what is not an envelope is refused as such');
  check(V.fits(k, text) && !V.fits(await V.makeKey(PASS), text), 'fits: a key fits an envelope made with its salt; the same passphrase with a new salt does not');
  check(await why(V.lock(k, 'elsewhere', state)) === 'format', 'only the five uses (store, full, found, broken, say) can be locked');
  // Full save and other uses round trip
  for (const ctx of ['full', 'found', 'broken', 'say']) { const e = await V.lock(k, ctx, state); check((await V.unlock(k, e, ctx)) === state, ctx + ': round trip'); }
  check((await V.unlock(k, await V.lock(k, 'store', 'Ünïcödé ✓ 𝑥² — “quotes”'), 'store')) === 'Ünïcödé ✓ 𝑥² — “quotes”', 'any Unicode text comes back as it was');
  // Suggest
  const list = C.WORDS1.concat(C.WORDS2); check(new Set(list).size === 256, 'Suggest draws from the 256 ticket words (no word in both lists): 8 bits a word');
  const sug = Array.from({ length: 400 }, () => V.suggest(5)); check(sug.every(s => s.split(' ').length === 5 && s.split(' ').every(w => list.includes(w)) && V.normPass(s).length >= V.MIN_LEN), 'Suggest: five words of the list, always 12 characters or more (five words, about 40 bits)');
  check(new Set(sug).size === sug.length, '400 suggestions, all different');
  const counts = {}; sug.join(' ').split(' ').forEach(w => counts[w] = (counts[w] || 0) + 1); const n = Object.keys(counts).length;
  check(n > 240, `2,000 words drawn cover ${n} of the 256 (evenly drawn, crypto.getRandomValues)`);
  const src = fs.readFileSync('vault.js', 'utf8'); check(/getRandomValues/.test(src) && !/Math\.random/.test(src) && /subtle\.encrypt/.test(src) && /CompressionStream\('deflate-raw'\)/.test(src), 'vault.js: Web Crypto and crypto.getRandomValues only, no Math.random');
  done();
})();
