/* ---------- The passphrase lock (19 Dec 2026) ----------
   Croix, 19 Dec 2026: "How secure is the whole setup? And what would need to be done to fortify it?" Offered "a passphrase that
   truly encrypts Tally's storage and Full saves. You'd type it each time, and a forgotten one can't be recovered", he said
   "Yes". This file is only the lock: pure, Web Crypto and the platform's own deflate (as vendor/seal.js does), no home-made
   cipher, no DOM, no storage. app.js keeps the key in memory and decides what is locked; tests/vault-core.js checks this file
   under Node.

   An envelope (JSON; this key order, so the parameters are in its first few hundred characters):
     { vault: 1, ctx: 'store' | 'full' | 'found' | 'broken' | 'say' | 'check',
       kdf: { alg: 'PBKDF2-SHA-256', iter: 600000, salt: base64 of 16 random bytes },
       enc: { alg: 'AES-256-GCM', iv: base64 of 12 random bytes, fresh for every lock },
       zip: 'deflate-raw', ct: base64 of AES-GCM(deflate-raw(UTF-8 text)) }
   key  = PBKDF2-HMAC-SHA-256(the passphrase, salt, iter) → AES-256-GCM, not extractable
   AAD  = "tally-vault|1|<ctx>|PBKDF2-SHA-256|<iter>|<salt>|AES-256-GCM|<iv>|deflate-raw": every parameter is bound, so an
          envelope moved to another use (a stored copy passed off as a file) or with a parameter changed does not open.
   The passphrase is read as typed, with Unicode normalized (NFC), the ends trimmed and runs of spaces made one space
   (so "maple  otter " is "maple otter"); upper and lower case differ. Nothing here can recover a forgotten one.

   TallyVault.makeKey(pass[, salt, iter]) → Promise<{key, salt, iter}>     a new salt when none is given
   TallyVault.lock(k, ctx, text) → Promise<envelope>       TallyVault.unlock(k, env, ctx) → Promise<text>
   TallyVault.read(x) → envelope (from text or object) or throws (.why 'format')
   TallyVault.openWith(pass, env, ctx) → Promise<{k, text}>   throws .why 'key' (not the passphrase, or the text was changed)
   TallyVault.fits(k, env) → the key was made from this envelope's salt and count
   TallyVault.suggest(n) → n words drawn evenly with crypto.getRandomValues from the ticket words (256: 8 bits a word) */
(function (root) {
'use strict';
var G = typeof globalThis !== 'undefined' ? globalThis : root;
var V = 1, ITER = 600000, ITER_MIN = 100000, ITER_MAX = 5000000, SALT_N = 16, IV_N = 12, MIN_LEN = 12;
var CTX = ['store', 'full', 'found', 'broken', 'say', 'check'];   // say: a tab's note before it changes, removes or erases the passphrase (app.js, F1); check: Full saves only's proof that a typed passphrase is the one in use
function fail(why, msg) { var e = new Error(msg); e.why = why; return e; }
function C() { var c = G.crypto; if (!c || !c.subtle || !G.CompressionStream) throw fail('platform', 'This browser cannot lock Tally (no Web Crypto).'); return c; }
function rand(n) { var b = new Uint8Array(n); C().getRandomValues(b); return b; }
function b64(bytes) { var s = '', CH = 0x8000; for (var i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH)); return G.btoa(s); }
function unb64(s) { if (typeof s !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(s)) throw fail('format', 'not an envelope'); var t = G.atob(s), b = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; }
function through(bytes, stream) { return new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer().then(function (ab) { return new Uint8Array(ab); }); }
function normPass(p) { return String(p == null ? '' : p).normalize('NFC').replace(/\s+/g, ' ').trim(); }
function aad(ctx, iter, salt, iv) { return new TextEncoder().encode(['tally-vault', V, ctx, 'PBKDF2-SHA-256', iter, salt, 'AES-256-GCM', iv, 'deflate-raw'].join('|')); }
function makeKey(pass, salt, iter) {
  try { C(); } catch (e) { return Promise.reject(e); }
  var p = normPass(pass); iter = iter == null ? ITER : iter; var s = salt == null ? b64(rand(SALT_N)) : salt;
  if (!(iter >= ITER_MIN && iter <= ITER_MAX && Math.floor(iter) === iter)) return Promise.reject(fail('format', 'iteration count out of range'));
  var sb; try { sb = unb64(s); } catch (e) { return Promise.reject(e); } if (sb.length !== SALT_N) return Promise.reject(fail('format', 'salt'));
  return C().subtle.importKey('raw', new TextEncoder().encode(p), 'PBKDF2', false, ['deriveKey'])
    .then(function (base) { return C().subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sb, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); })
    .then(function (key) { return { key: key, salt: s, iter: iter }; });
}
function lock(k, ctx, text) {
  if (!k || !k.key || CTX.indexOf(ctx) < 0) return Promise.reject(fail('format', 'no key or no context'));
  var iv = rand(IV_N), ivs = b64(iv);
  return through(new TextEncoder().encode(String(text)), new G.CompressionStream('deflate-raw'))
    .then(function (z) { return C().subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: aad(ctx, k.iter, k.salt, ivs) }, k.key, z); })
    .then(function (ct) { return { vault: V, ctx: ctx, kdf: { alg: 'PBKDF2-SHA-256', iter: k.iter, salt: k.salt }, enc: { alg: 'AES-256-GCM', iv: ivs }, zip: 'deflate-raw', ct: b64(new Uint8Array(ct)) }; });
}
function read(x) {
  var e = x; if (typeof x === 'string') { try { e = JSON.parse(x); } catch (err) { throw fail('format', 'not an envelope'); } }
  if (!e || typeof e !== 'object' || e.vault !== V || CTX.indexOf(e.ctx) < 0 || !e.kdf || e.kdf.alg !== 'PBKDF2-SHA-256' || !e.enc || e.enc.alg !== 'AES-256-GCM' || e.zip !== 'deflate-raw' || typeof e.ct !== 'string') throw fail('format', 'not an envelope');
  if (!(e.kdf.iter >= ITER_MIN && e.kdf.iter <= ITER_MAX && Math.floor(e.kdf.iter) === e.kdf.iter)) throw fail('format', 'iteration count out of range');
  if (unb64(e.kdf.salt).length !== SALT_N || unb64(e.enc.iv).length !== IV_N) throw fail('format', 'salt or iv');
  return e;
}
function fits(k, env) { try { var e = read(env); return !!k && k.salt === e.kdf.salt && k.iter === e.kdf.iter; } catch (err) { return false; } }
function unlock(k, env, ctx) {
  var e; try { e = read(env); } catch (err) { return Promise.reject(err); }
  if (ctx && e.ctx !== ctx) return Promise.reject(fail('format', 'an envelope for another use'));
  if (!fits(k, e)) return Promise.reject(fail('key', 'another key'));
  var ct; try { ct = unb64(e.ct); } catch (err) { return Promise.reject(err); }
  return C().subtle.decrypt({ name: 'AES-GCM', iv: unb64(e.enc.iv), additionalData: aad(e.ctx, e.kdf.iter, e.kdf.salt, e.enc.iv) }, k.key, ct)
    .then(function (z) { return through(new Uint8Array(z), new G.DecompressionStream('deflate-raw')); }, function () { throw fail('key', 'not the passphrase, or the text was changed'); })
    .then(function (b) { return new TextDecoder('utf-8', { fatal: true }).decode(b); });
}
function openWith(pass, env, ctx) {
  var e; try { e = read(env); } catch (err) { return Promise.reject(err); }
  return makeKey(pass, e.kdf.salt, e.kdf.iter).then(function (k) { return unlock(k, e, ctx).then(function (text) { return { k: k, text: text }; }); });
}
// the ticket words (examcore.js): 128 + 128, no word in both lists, so a word is 8 bits and five words are 40
function words() { var X = G.ExamCore || (typeof require === 'function' ? require('./examcore.js') : null); return X ? { list: X.WORDS1.concat(X.WORDS2), evenly: X.evenly } : null; }
function suggest(n) { var w = words(); if (!w) throw fail('platform', 'no word list'); var out = []; for (var i = 0; i < (n || 5); i++) out.push(w.list[w.evenly(w.list.length, rand)]); return out.join(' '); }
var api = { V: V, ITER: ITER, MIN_LEN: MIN_LEN, normPass: normPass, makeKey: makeKey, lock: lock, unlock: unlock, read: read, fits: fits, openWith: openWith, suggest: suggest,
  ok: function () { try { C(); return true; } catch (e) { return false; } } };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TallyVault = api;
})(typeof self !== 'undefined' ? self : this);
