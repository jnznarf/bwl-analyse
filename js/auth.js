/* =====================================================================
   Zugang und gemeinsamer Speicher
   - Anmeldung über Supabase: E-Mail + Passwort + Code aus „Passwörter“.
     Die Datenbank gibt Daten erst nach dem zweiten Faktor (aal2) heraus.
   - Ein gemeinsamer Datenstand für iPhone, iPad und Mac mit Versionsnummer:
     Gleichzeitige Änderungen werden zusammengeführt, nicht überschrieben.
   - Sicherungsdateien sind mit AES-256-GCM verschlüsselt (PBKDF2, 600.000).
   ===================================================================== */
(function (root) {
  'use strict';
  const C = root.APP_CONFIG || {}, SITZUNG = 'bwl-sitzung', AKTIV = 'bwl-aktiv', ITER = 600000;
  const enc = new TextEncoder(), dec = new TextDecoder();
  let sb = null, offen = false, faktor = null, konto = '', beiAbmeldung = null;
  let neuesPasswort = /[#&]type=recovery(&|$)/.test(location.hash);
  const linkFehler = /[#&]error(_code)?=/.test(location.hash);

  /* ---------- Anmeldung ---------- */
  const pruefe = ({ data, error }) => { if (error) throw error; return data; };
  function deutsch(e) {
    const t = String(e?.message || e), c = e?.code || '';
    if (c === 'invalid_credentials' || /invalid login/i.test(t)) return 'E-Mail oder Passwort ist falsch.';
    if (c === 'mfa_verification_failed' || /invalid totp/i.test(t)) return 'Der Code stimmt nicht. Bitte den aktuellen Code aus dem Eintrag „BWL-Analyse“ eingeben.';
    if (e?.status === 429 || /rate limit/i.test(t)) return 'Zu viele Versuche. Bitte einige Minuten warten.';
    if (c === 'weak_password') return 'Das Passwort ist zu schwach. Bitte ein längeres wählen.';
    if (c === 'same_password') return 'Das neue Passwort muss sich vom bisherigen unterscheiden.';
    if (e?.name === 'AuthRetryableFetchError' || /fetch|network|load failed/i.test(t)) return 'Keine Verbindung zum Server. Bitte Internet prüfen.';
    return t;
  }
  const client = (opt) => root.supabase.createClient(C.supabaseUrl, C.supabaseKey, { auth: opt });
  function start(abgemeldet) {
    beiAbmeldung = abgemeldet;
    sb = client({ storage: root.sessionStorage, storageKey: SITZUNG, flowType: 'implicit' });
    // Abmeldungen anderer Tabs kommen hier ebenfalls an, betreffen aber nicht die eigene Sitzung
    sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && offen && !sessionStorage.getItem(SITZUNG)) { offen = false; setTimeout(beiAbmeldung); } });
  }
  const letzteAktivitaet = () => +sessionStorage.getItem(AKTIV) || 0;
  function aktiv() { if (sessionStorage.getItem(SITZUNG)) sessionStorage.setItem(AKTIV, Date.now()); }

  // Nächster Schritt: login | einrichten | code | passwort | gesperrt | offen
  async function schritt() {
    const { session } = pruefe(await sb.auth.getSession());
    if (!session) return 'login';
    konto = session.user.email || '';
    const stufe = pruefe(await sb.auth.mfa.getAuthenticatorAssuranceLevel());
    if (stufe.currentLevel !== 'aal2') {
      const f = pruefe(await sb.auth.mfa.listFactors()), fertig = f.totp.find(x => x.status === 'verified');
      if (fertig) { faktor = { id: fertig.id }; return 'code'; }
      for (const x of f.all.filter(x => x.status !== 'verified')) pruefe(await sb.auth.mfa.unenroll({ factorId: x.id }));
      const n = pruefe(await sb.auth.mfa.enroll({ factorType: 'totp', issuer: 'BWL-Analyse', friendlyName: 'BWL-Analyse ' + new Date().toISOString() }));
      faktor = { id: n.id, qr: n.totp.qr_code, secret: n.totp.secret, uri: n.totp.uri || '' };
      return 'einrichten';
    }
    if (neuesPasswort) return 'passwort';
    if (pruefe(await sb.rpc('bwl_erlaubt')) !== true) return 'gesperrt';
    offen = true; aktiv(); return 'offen';
  }
  async function login(email, passwort) { pruefe(await sb.auth.signInWithPassword({ email, password: passwort })); sessionStorage.setItem(AKTIV, Date.now()); }
  async function checkCode(code) {
    code = String(code).replace(/\D/g, ''); if (code.length !== 6) throw new Error('Der Code hat 6 Ziffern.');
    pruefe(await sb.auth.mfa.challengeAndVerify({ factorId: faktor.id, code })); faktor = null;
  }
  async function vergessen(email) { pruefe(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })); }
  async function setzePasswort(pw) { pruefe(await sb.auth.updateUser({ password: pw })); neuesPasswort = false; }
  async function changePassword(alt, neu) {
    const probe = client({ persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'bwl-probe' });
    const { error } = await probe.auth.signInWithPassword({ email: konto, password: alt });
    if (error) throw new Error(error.code === 'invalid_credentials' ? 'Bisheriges Passwort falsch.' : deutsch(error));
    await probe.auth.signOut({ scope: 'local' }).catch(() => {});
    try { await setzePasswort(neu); } catch (e) { throw new Error(deutsch(e)); }
  }
  async function lock() {
    offen = false; basis = null; version = 0;
    try { await Promise.race([sb.auth.signOut({ scope: 'local' }), new Promise(r => setTimeout(r, 3000))]); } catch (e) { /* lokal wird trotzdem geleert */ }
    sessionStorage.removeItem(SITZUNG); sessionStorage.removeItem(AKTIV);
  }

  /* ---------- Gemeinsamer Datenstand ---------- */
  let basis = null, version = 0;      // zuletzt mit dem Server abgeglichener Stand
  const istObj = x => x && typeof x === 'object' && !Array.isArray(x);
  const norm = x => JSON.stringify(x, (k, v) => istObj(v) ? Object.fromEntries(Object.keys(v).sort().map(s => [s, v[s]])) : v);
  const gleich = (a, b) => norm(a) === norm(b);
  const mitId = a => Array.isArray(a) && a.every(x => istObj(x) && x.id);
  // Drei-Wege-Zusammenführung: b = gemeinsamer Ausgangsstand, m = hier, t = anderes Gerät
  function merge(b, m, t) {
    if (gleich(m, b)) return t;
    if (gleich(t, b) || gleich(m, t)) return m;
    if (mitId(m) && mitId(t)) {
      const B = new Map((mitId(b) ? b : []).map(x => [x.id, x])), T = new Map(t.map(x => [x.id, x])), M = new Map(m.map(x => [x.id, x])), out = [];
      for (const x of m) { const y = T.get(x.id), z = B.get(x.id); if (y) out.push(merge(z, x, y)); else if (!z || !gleich(x, z)) out.push(x); }
      for (const y of t) if (!M.has(y.id)) { const z = B.get(y.id); if (!z || !gleich(y, z)) out.push(y); }
      return out;
    }
    if (istObj(m) && istObj(t)) {
      const o = {}; for (const k of new Set([...Object.keys(m), ...Object.keys(t)])) { const v = merge(istObj(b) ? b[k] : undefined, m[k], t[k]); if (v !== undefined) o[k] = v; }
      return o;
    }
    return m;
  }
  // Stand übernehmen, ohne bestehende Objekte auszutauschen (offene Eingabemasken bleiben gültig)
  function uebernimm(ziel, neu) {
    if (Array.isArray(neu)) {
      const alt = new Map(ziel.filter(istObj).map(x => [x.id, x]));
      ziel.splice(0, ziel.length, ...neu.map(n => istObj(n) && n.id && alt.has(n.id) ? uebernimm(alt.get(n.id), n) : structuredClone(n)));
    } else {
      for (const k of Object.keys(ziel)) if (!(k in neu)) delete ziel[k];
      for (const [k, n] of Object.entries(neu)) {
        const z = ziel[k]; ziel[k] = (istObj(n) && istObj(z)) || (Array.isArray(n) && Array.isArray(z)) ? uebernimm(z, n) : structuredClone(n);
      }
    }
    return ziel;
  }
  // Auswahl von Unternehmen/Periode gehört zum Gerät, nicht zum gemeinsamen Stand
  const ohneAuswahl = s => { const o = JSON.parse(JSON.stringify(s)); delete o.active; delete o.activePeriod; return o; };
  async function hole() { return pruefe(await sb.from('bwl_daten').select('daten,version').eq('id', 1).maybeSingle()); }
  async function loadData() {
    if (!offen) throw new Error('Gesperrt');
    const z = await hole(); version = z ? z.version : 0; basis = z ? z.daten : null;
    return z ? structuredClone(z.daten) : null;
  }
  // Liefert den zusammengeführten Stand, wenn ein anderes Gerät dazwischen gespeichert hat, sonst null
  async function saveData(stand) {
    if (!offen) throw new Error('Gesperrt');
    let fremd = false;
    for (let i = 0; i < 5; i++) {
      if (version && gleich(stand, basis)) return fremd ? stand : null;
      const zeile = { daten: stand, version: version + 1, geaendert_am: new Date().toISOString() };
      const r = version ? await sb.from('bwl_daten').update(zeile).eq('id', 1).eq('version', version).select('version')
        : await sb.from('bwl_daten').insert({ id: 1, ...zeile }).select('version');
      if (r.error && r.error.code !== '23505') throw new Error(deutsch(r.error));
      if (!r.error && r.data.length) { version++; basis = structuredClone(stand); return fremd ? stand : null; }
      const z = await hole(); if (!z) throw new Error('Keine Berechtigung zum Speichern.');
      stand = merge(basis, stand, z.daten); basis = z.daten; version = z.version; fremd = true;
    }
    throw new Error('Der Datenstand wird gerade auf einem anderen Gerät geändert.');
  }
  // Neuer Stand von einem anderen Gerät? Wird erst mit bestaetige() übernommen.
  async function neuerStand() {
    if (!offen) return null;
    const v = pruefe(await sb.from('bwl_daten').select('version').eq('id', 1).maybeSingle());
    if (!v || v.version === version) return null;
    const z = await hole(); return z && z.version !== version ? { daten: z.daten, bestaetige() { version = z.version; basis = z.daten; } } : null;
  }

  /* ---------- Verschlüsselte Sicherungsdatei (Format wie bisher) ---------- */
  const b64 = buf => { let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const rnd = n => crypto.getRandomValues(new Uint8Array(n));
  async function deriveKEK(password, salt) {
    const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function exportBackup(obj, password) {
    const salt = rnd(16), iv = rnd(12), kek = await deriveKEK(password, salt);
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, kek, enc.encode(JSON.stringify(obj)));
    return JSON.stringify({ format: 'bwl-analyse-backup', v: 1, salt: b64(salt), iter: ITER, data: { iv: b64(iv), ct: b64(ct) } });
  }
  async function importBackup(text, password) {
    let o; try { o = JSON.parse(text); } catch (e) { o = {}; }
    if (o.format !== 'bwl-analyse-backup') throw new Error('Keine gültige Sicherungsdatei.');
    const kek = await deriveKEK(password, unb64(o.salt));
    try { return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(o.data.iv) }, kek, unb64(o.data.ct)))); } catch (e) { throw new Error('Passwort der Sicherung falsch.'); }
  }

  root.Auth = { start, schritt, login, checkCode, vergessen, setzePasswort, changePassword, lock, aktiv, letzteAktivitaet, deutsch, linkFehler,
    einrichtung: () => faktor, unlocked: () => offen, account: () => konto,
    loadData, saveData, neuerStand, merge, uebernimm, ohneAuswahl, exportBackup, importBackup };
})(window);
