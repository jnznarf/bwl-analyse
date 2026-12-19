/* =====================================================================
   Zugangsschutz: Passwort + zeitbasierter Einmalcode (TOTP, RFC 6238)
   - Passwort → PBKDF2-SHA-256 (600.000 Iterationen) → Schlüssel, der den
     zufälligen Datenschlüssel (AES-256-GCM) entschlüsselt.
   - Alle Unternehmensdaten liegen nur verschlüsselt im Gerät (IndexedDB).
   - Zweiter Faktor: 6-stelliger Code aus der App "Passwörter" (Apple),
     eingerichtet per QR-Code / otpauth-Link.
   ===================================================================== */
(function (root) {
  'use strict';
  const DB = 'bwl-analyse', STORE = 'kv', ITER = 600000;
  const enc = new TextEncoder(), dec = new TextDecoder();

  /* ---------- IndexedDB ---------- */
  function idb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }
  async function kvGet(k) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction(STORE).objectStore(STORE).get(k); t.onsuccess = () => res(t.result); t.onerror = () => rej(t.error); }); }
  async function kvSet(k, v) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(v, k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); }
  async function kvClear() { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).clear(); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); }

  /* ---------- Hilfen ---------- */
  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const rnd = n => crypto.getRandomValues(new Uint8Array(n));
  const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  function base32(bytes) {
    let bits = 0, val = 0, out = '';
    for (const b of bytes) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } }
    if (bits > 0) out += B32[(val << (5 - bits)) & 31];
    return out;
  }
  function unbase32(s) {
    s = s.replace(/=+$/, '').toUpperCase().replace(/\s/g, '');
    let bits = 0, val = 0; const out = [];
    for (const c of s) { const i = B32.indexOf(c); if (i < 0) continue; val = (val << 5) | i; bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } }
    return new Uint8Array(out);
  }

  async function deriveKEK(password, salt) {
    const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function aesEnc(key, bytes) { const iv = rnd(12); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes); return { iv: b64(iv), ct: b64(ct) }; }
  async function aesDec(key, o) { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(o.iv) }, key, unb64(o.ct))); }

  /* ---------- TOTP (RFC 6238, HMAC-SHA1, 6 Stellen, 30 s – Standard der App "Passwörter") ---------- */
  async function hotp(secretBytes, counter) {
    const key = await crypto.subtle.importKey('raw', secretBytes, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
    const msg = new ArrayBuffer(8); const v = new DataView(msg);
    v.setUint32(0, Math.floor(counter / 4294967296)); v.setUint32(4, counter >>> 0);
    const h = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg));
    const o = h[h.length - 1] & 15;
    const code = ((h[o] & 127) << 24 | h[o + 1] << 16 | h[o + 2] << 8 | h[o + 3]) % 1000000;
    return String(code).padStart(6, '0');
  }
  async function verifyTotp(secretB32, code, lastCounter) {
    code = String(code || '').replace(/\D/g, '');
    if (code.length !== 6) return { ok: false };
    const secret = unbase32(secretB32);
    const now = Math.floor(Date.now() / 1000 / 30);
    for (const w of [0, -1, 1]) {
      const c = now + w;
      if (lastCounter && c <= lastCounter) continue; // Schutz gegen Wiederverwendung
      if (await hotp(secret, c) === code) return { ok: true, counter: c };
    }
    return { ok: false };
  }

  /* ---------- Sitzungszustand ---------- */
  let DEK = null; // Datenschlüssel nur im Arbeitsspeicher

  async function isSetUp() { return !!(await kvGet('vault')); }

  function newTotp(account) {
    const secret = base32(rnd(20));
    const issuer = 'BWL-Analyse';
    const uri = `otpauth://totp/${encodeURIComponent(issuer + ':' + account)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
    return { secret, uri };
  }

  async function setup(account, password, totpSecret, code) {
    const chk = await verifyTotp(totpSecret, code, 0);
    if (!chk.ok) throw new Error('Der Code ist nicht gültig. Bitte den aktuellen Code aus der App „Passwörter“ eingeben.');
    const salt = rnd(16);
    const kek = await deriveKEK(password, salt);
    const dekRaw = rnd(32);
    const wrapped = await aesEnc(kek, dekRaw);
    DEK = await crypto.subtle.importKey('raw', dekRaw, 'AES-GCM', false, ['encrypt', 'decrypt']);
    const totpEnc = await aesEnc(DEK, enc.encode(totpSecret));
    await kvSet('vault', { v: 1, account, salt: b64(salt), iter: ITER, wrapped, totp: totpEnc, lastCounter: chk.counter, fails: 0, lockUntil: 0 });
    return true;
  }

  // Schritt 1: Passwort → Datenschlüssel (falsches Passwort scheitert kryptografisch)
  let pending = null;
  async function checkPassword(password) {
    const v = await kvGet('vault');
    if (!v) throw new Error('Kein Zugang eingerichtet.');
    if (v.lockUntil && Date.now() < v.lockUntil) throw new Error(`Zu viele Fehlversuche. Erneut möglich in ${Math.ceil((v.lockUntil - Date.now()) / 1000)} Sekunden.`);
    try {
      const kek = await deriveKEK(password, unb64(v.salt));
      const raw = await aesDec(kek, v.wrapped);
      const dek = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
      const secret = dec.decode(await aesDec(dek, v.totp));
      pending = { dek, secret };
      return true;
    } catch (e) {
      await fail(v);
      throw new Error('Benutzername oder Passwort falsch.');
    }
  }
  async function fail(v) {
    v.fails = (v.fails || 0) + 1;
    if (v.fails >= 5) v.lockUntil = Date.now() + Math.min(3600, 30 * Math.pow(2, v.fails - 5)) * 1000;
    await kvSet('vault', v);
  }
  // Schritt 2: Einmalcode
  async function checkCode(code) {
    const v = await kvGet('vault');
    if (!pending) throw new Error('Bitte zuerst das Passwort eingeben.');
    if (v.lockUntil && Date.now() < v.lockUntil) throw new Error(`Zu viele Fehlversuche. Erneut möglich in ${Math.ceil((v.lockUntil - Date.now()) / 1000)} Sekunden.`);
    const r = await verifyTotp(pending.secret, code, v.lastCounter || 0);
    if (!r.ok) { await fail(v); throw new Error('Code ungültig oder bereits verwendet. Bitte den nächsten Code abwarten.'); }
    v.lastCounter = r.counter; v.fails = 0; v.lockUntil = 0;
    await kvSet('vault', v);
    DEK = pending.dek; pending = null;
    return true;
  }
  function lock() { DEK = null; pending = null; }
  function unlocked() { return !!DEK; }
  async function account() { const v = await kvGet('vault'); return v ? v.account : ''; }

  async function saveData(obj) {
    if (!DEK) throw new Error('Gesperrt');
    await kvSet('data', await aesEnc(DEK, enc.encode(JSON.stringify(obj))));
  }
  async function loadData() {
    if (!DEK) throw new Error('Gesperrt');
    const o = await kvGet('data');
    if (!o) return null;
    return JSON.parse(dec.decode(await aesDec(DEK, o)));
  }

  // Passwortgeschütztes Backup (für Übertragung auf iPhone/iPad/Mac)
  async function exportBackup(obj, password) {
    const salt = rnd(16); const kek = await deriveKEK(password, salt);
    const c = await aesEnc(kek, enc.encode(JSON.stringify(obj)));
    return JSON.stringify({ format: 'bwl-analyse-backup', v: 1, salt: b64(salt), iter: ITER, data: c });
  }
  async function importBackup(text, password) {
    const o = JSON.parse(text);
    if (o.format !== 'bwl-analyse-backup') throw new Error('Keine gültige Sicherungsdatei.');
    const kek = await deriveKEK(password, unb64(o.salt));
    try { return JSON.parse(dec.decode(await aesDec(kek, o.data))); } catch (e) { throw new Error('Passwort der Sicherung falsch.'); }
  }

  async function changePassword(oldPw, newPw) {
    const v = await kvGet('vault');
    const kek = await deriveKEK(oldPw, unb64(v.salt));
    let raw; try { raw = await aesDec(kek, v.wrapped); } catch (e) { throw new Error('Bisheriges Passwort falsch.'); }
    const salt = rnd(16); const kek2 = await deriveKEK(newPw, salt);
    v.salt = b64(salt); v.wrapped = await aesEnc(kek2, raw);
    await kvSet('vault', v);
  }

  async function wipe() { lock(); await kvClear(); }

  root.Auth = { isSetUp, newTotp, setup, checkPassword, checkCode, lock, unlocked, account, saveData, loadData, exportBackup, importBackup, changePassword, wipe, _hotp: hotp, _unbase32: unbase32, _base32: base32 };
})(window);
