/* BWL-Analyse – Oberfläche */
(function () {
  'use strict';
  const E = window.Engine, A = window.Auth, I = window.Importer, X = window.Exporter;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 10);
  const LV = { info: 'Information', hinweis: 'Hinweis', warnung: 'Warnung', kritisch: 'Kritisch' };

  const DEFAULT_LAYOUT = { firm: 'Gefahrgut-Consulting Franz', author: '', footer: 'Gefahrgut-Consulting Franz', primary: '#FF0000', dark: '#262626', font: 'Calibri', logo: '' };
  let state = null, view = 'dashboard', charts = [], slideIdx = 0;

  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('show'), 3200); }
  function modal(html) { $('#modalCard').innerHTML = html; $('#modal').hidden = false; }
  function closeModal() { $('#modal').hidden = true; $('#modalCard').innerHTML = ''; }
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

  /* ================= Zugang ================= */
  const msg = (t, gut) => { const m = $('#authMsg'); m.textContent = t || ''; m.style.color = gut ? 'inherit' : ''; };
  const SICHTEN = ['ladenView', 'loginView', 'codeView', 'pwView', 'sperrView'];
  const sicht = id => { $('#auth').hidden = false; $('#app').hidden = true; SICHTEN.forEach(x => { $('#' + x).hidden = x !== id; }); };

  async function weiter() {
    const s = await A.schritt();
    if (s === 'login') { sicht('loginView'); if (A.linkFehler) msg('Der Link ist ungültig oder abgelaufen. Bitte einen neuen anfordern.'); }
    else if (s === 'code' || s === 'einrichten') {
      const n = s === 'einrichten' ? A.einrichtung() : null;
      $('#codeKonto').textContent = A.account() ? `(${A.account()})` : ''; $('#einrichten').hidden = !n; $('#codeHinweis').hidden = !!n;
      if (n) { $('#qr').src = n.qr; $('#otpSecret').textContent = n.secret; $('#otpLink').hidden = !n.uri.startsWith('otpauth://'); if (n.uri.startsWith('otpauth://')) $('#otpLink').href = n.uri; }
      $('#liCode').value = ''; sicht('codeView'); $('#liCode').focus();
    } else if (s === 'passwort') sicht('pwView');
    else if (s === 'gesperrt') { sicht('sperrView'); $('#sperrText').textContent = `Das Konto ${A.account()} ist für BWL-Analyse nicht freigeschaltet. Bitte mit dem BWL-Konto anmelden.`; }
    else await oeffnen();
  }
  async function oeffnen() {
    sicht('ladenView');
    state = Object.assign(newState(), await A.loadData() || {});
    try { const a = JSON.parse(localStorage.getItem('bwl-ansicht') || '{}'); state.active = a.active || null; state.activePeriod = a.activePeriod || null; } catch (e) { /* Standardauswahl */ }
    if (!state.companies.some(c => c.id === state.active)) state.active = state.activePeriod = null;
    migrate(); offeneAenderung = false; enterApp();
  }
  async function boot() {
    if (!window.isSecureContext || !crypto.subtle) { sicht('loginView'); msg('Die App muss über HTTPS geöffnet werden.'); return; }
    if (window.top !== window.self) { sicht('ladenView'); msg('Die App kann nicht innerhalb einer anderen Seite angezeigt werden.'); return; }
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
    sicht('ladenView');
    A.start(() => { if (state) { aufraeumen(); sicht('loginView'); msg('Die Anmeldung ist abgelaufen. Bitte erneut anmelden.'); } });
    if (A.letzteAktivitaet() && Date.now() - A.letzteAktivitaet() > 30 * 60000) await A.lock();
    try { await weiter(); } catch (e) { sicht('ladenView'); msg(A.deutsch(e)); $('#nochmal').hidden = false; }
  }
  $('#nochmal').onclick = () => location.reload();

  function formular(id, aktion) {
    $(id).addEventListener('submit', async e => {
      e.preventDefault(); const b = $(id + ' .primary'); if (b.disabled) return;
      b.disabled = true; msg('');
      try { await aktion(); } catch (err) { msg(A.deutsch(err)); } finally { b.disabled = false; }
    });
  }
  formular('#loginForm', async () => { await A.login($('#liUser').value.trim(), $('#liPw').value); $('#liPw').value = ''; await weiter(); });
  formular('#codeForm', async () => {
    try { await A.checkCode($('#liCode').value); } catch (e) { $('#liCode').value = ''; $('#liCode').focus(); throw e; }
    $('#qr').removeAttribute('src'); $('#otpLink').removeAttribute('href'); $('#otpSecret').textContent = '';
    await weiter();
  });
  $('#liCode').addEventListener('input', () => { if (/^\d{3}\s?\d{3}$/.test($('#liCode').value)) $('#codeForm').requestSubmit(); });
  formular('#neuPwForm', async () => {
    if ($('#np1').value !== $('#np2').value) throw new Error('Die Passwörter stimmen nicht überein.');
    await A.setzePasswort($('#np1').value); $('#neuPwForm').reset(); await weiter();
  });
  $('#vergessen').onclick = async () => {
    if (!$('#liUser').reportValidity()) return;
    try { await A.vergessen($('#liUser').value.trim()); msg('Falls ein Zugang besteht, ist eine E-Mail mit einem Link unterwegs.', true); } catch (e) { msg(A.deutsch(e)); }
  };
  // Nach dem Abmelden zurück zur Portalansicht
  const zumPortal = () => location.replace((window.APP_CONFIG || {}).portal || location.pathname);
  document.querySelectorAll('.abbrechen').forEach(b => { b.onclick = async () => { sicht('ladenView'); await A.lock(); zumPortal(); }; });

  function newState() { return { v: 1, settings: { layout: { ...DEFAULT_LAYOUT }, autolock: 10 }, companies: [], active: null, activePeriod: null }; }
  function migrate() { (state.companies || []).forEach(c => { if (E.RF_ALIAS[c.rechtsform]) c.rechtsform = E.RF_ALIAS[c.rechtsform]; (c.periods || []).forEach(p => { if (!p.methode) p.methode = 'bilanz'; }); }); state.settings = state.settings || {}; state.settings.layout = Object.assign(state.settings.layout || {}, { ...DEFAULT_LAYOUT, ...state.settings.layout }); if (!state.settings.autolock) state.settings.autolock = 10; state.companies = state.companies || []; }

  /* ---------- Speichern und Abgleich mit den anderen Geräten ---------- */
  let saveT = null, offeneAenderung = false, laeuft = null;
  const eingabeAktiv = () => !$('#modal').hidden || !!document.fullscreenElement || ($('#view').contains(document.activeElement) && /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName));
  function uebernehmen(daten) {
    const wahl = { active: state.active, activePeriod: state.activePeriod };
    A.uebernimm(state, { ...daten, ...wahl }); migrate();
    if (!state.companies.some(c => c.id === state.active)) state.active = state.activePeriod = null;
    applyLayout(); fillSelectors(); if (!eingabeAktiv()) render();
  }
  function persist() {
    offeneAenderung = true;
    if (!laeuft) laeuft = (async () => {
      while (offeneAenderung && state) {
        offeneAenderung = false;
        const meins = A.ohneAuswahl(state);
        let neu; try { neu = await A.saveData(meins); } catch (e) { offeneAenderung = true; throw e; }
        if (neu && state) {
          const jetzt = A.ohneAuswahl(state); uebernehmen(A.merge(meins, jetzt, neu));
          if (JSON.stringify(jetzt) !== JSON.stringify(meins)) offeneAenderung = true;
          toast('Änderungen von einem anderen Gerät wurden zusammengeführt.');
        }
      }
    })().finally(() => { laeuft = null; });
    return laeuft;
  }
  function speichern() {
    clearTimeout(saveT);
    persist().catch(() => { if (!state) return; toast('Noch nicht gespeichert – keine Verbindung. Neuer Versuch folgt.'); saveT = setTimeout(speichern, 10000); });
  }
  function save() { merkeAuswahl(); offeneAenderung = true; clearTimeout(saveT); saveT = setTimeout(speichern, 300); }
  function merkeAuswahl() { localStorage.setItem('bwl-ansicht', JSON.stringify({ active: state.active, activePeriod: state.activePeriod })); }
  async function abgleichen() {
    if (!state || document.hidden || offeneAenderung || laeuft) return;
    try {
      const n = await A.neuerStand();
      if (n && state && !offeneAenderung && !laeuft) { n.bestaetige(); uebernehmen(n.daten); toast('Neuer Stand von einem anderen Gerät übernommen.'); }
    } catch (e) { /* nächster Versuch folgt */ }
  }
  setInterval(abgleichen, 30000);
  window.addEventListener('online', () => { if (offeneAenderung && state) speichern(); else abgleichen(); });
  window.addEventListener('beforeunload', e => { if (state && (offeneAenderung || laeuft)) e.preventDefault(); });

  function aufraeumen() {
    clearTimeout(saveT); clearTimeout(idleT); state = null; offeneAenderung = false; charts.forEach(c => c.destroy()); charts = [];
    closeModal(); $('#view').innerHTML = ''; $('#liPw').value = ''; if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
  let sperrt = false;
  async function lockApp() {
    if (!state || sperrt) return;
    sperrt = true; msg(''); sicht('ladenView');
    // Erst speichern, dann abmelden: Ungespeichertes geht beim Sperren nicht verloren
    while (state && (offeneAenderung || laeuft)) {
      try { await persist(); } catch (e) { msg('Gesperrt. Die letzten Änderungen werden gespeichert, sobald wieder eine Verbindung besteht. Bitte die App so lange geöffnet lassen.'); await new Promise(r => setTimeout(r, 5000)); }
    }
    aufraeumen(); await A.lock(); sperrt = false; msg(''); sicht('loginView');
  }
  $('#lockBtn').addEventListener('click', async () => { if (!state || sperrt) return; await lockApp(); zumPortal(); });

  // Automatische Sperre bei Inaktivität
  let idleT = null;
  const frist = () => state.settings.autolock * 60000;
  const abgelaufen = () => A.letzteAktivitaet() && Date.now() - A.letzteAktivitaet() > frist();
  function resetIdle() { if (!state || sperrt) return; if (abgelaufen()) return lockApp(); A.aktiv(); clearTimeout(idleT); idleT = setTimeout(lockApp, frist()); }
  ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(ev => document.addEventListener(ev, resetIdle, { passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (!state || sperrt) return;
    if (document.hidden) { if (offeneAenderung) speichern(); }
    else if (abgelaufen()) lockApp(); else abgleichen();
  });

  function enterApp() {
    $('#auth').hidden = true; $('#app').hidden = false;
    msg(''); A.aktiv();
    applyLayout(); fillSelectors(); go(state.companies.length ? 'dashboard' : 'data'); resetIdle();
  }

  function applyLayout() {
    const L = state.settings.layout;
    document.documentElement.style.setProperty('--brand', L.primary);
    document.documentElement.style.setProperty('--dark', L.dark);
    const src = L.logo || 'assets/logo.png';
    $('#navLogo').src = src; $('#authLogo').src = src;
  }

  /* ================= Auswahl Unternehmen/Periode ================= */
  const company = () => state.companies.find(c => c.id === state.active) || null;
  function results() { const c = company(); return c && c.periods.length ? E.analyze(c, c.periods) : []; }
  function selIndex(res) { const i = res.findIndex(r => r.period.id === state.activePeriod); return i >= 0 ? i : res.length - 1; }
  const RANGE = '__all';
  const isRange = () => state.activePeriod === RANGE && results().length > 1;

  function fillSelectors() {
    const cs = $('#companySel'), ps = $('#periodSel');
    if (!state.active && state.companies.length) state.active = state.companies[0].id;
    cs.innerHTML = state.companies.length ? state.companies.map(c => `<option value="${c.id}" ${c.id === state.active ? 'selected' : ''}>${esc(c.name)}</option>`).join('') : '<option>– noch kein Unternehmen –</option>';
    const res = results();
    if (res.length && !res.some(r => r.period.id === state.activePeriod) && !(state.activePeriod === RANGE && res.length > 1)) state.activePeriod = res[res.length - 1].period.id;
    ps.innerHTML = res.length ? res.map(r => `<option value="${r.period.id}" ${r.period.id === state.activePeriod ? 'selected' : ''}>${esc(r.period.label)}</option>`).join('') + (res.length > 1 ? `<option value="${RANGE}" ${state.activePeriod === RANGE ? 'selected' : ''}>Zeitraum ${esc(res[0].period.label)} – ${esc(res[res.length - 1].period.label)} (${res.length} Jahre)</option>` : '') : '<option>– keine Periode –</option>';
  }
  $('#companySel').addEventListener('change', e => { state.active = e.target.value; state.activePeriod = null; fillSelectors(); merkeAuswahl(); render(); });
  $('#periodSel').addEventListener('change', e => { state.activePeriod = e.target.value; merkeAuswahl(); render(); });
  $('#newCompanyBtn').addEventListener('click', () => {
    const name = prompt('Name des Unternehmens:'); if (!name) return;
    const c = { id: uid(), name: name.trim(), rechtsform: 'GmbH', hebesatz: '', sitz: '', periods: [] };
    state.companies.push(c); state.active = c.id; state.activePeriod = null; save(); fillSelectors(); go('data');
  });

  /* ================= Navigation ================= */
  document.querySelectorAll('#nav button[data-view]').forEach(b => b.addEventListener('click', () => go(b.dataset.view)));
  function go(v) { view = v; document.querySelectorAll('#nav button[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === v)); render(); window.scrollTo(0, 0); abgleichen(); }

  function render() {
    charts.forEach(c => c.destroy()); charts = [];
    const el = $('#view');
    const c = company();
    const needData = ['dashboard', 'kpi', 'checks', 'opt', 'present', 'reports'].includes(view);
    if (needData && (!c || !c.periods.length)) {
      el.innerHTML = `<div class="card"><h2>Noch keine Daten</h2><p>Bitte zuerst ein Unternehmen anlegen und eine Periode erfassen oder importieren.</p><button class="btn primary" id="toData">Zur Dateneingabe</button></div>`;
      $('#toData').onclick = () => { if (!c) $('#newCompanyBtn').click(); else go('data'); };
      return;
    }
    ({ dashboard: vDashboard, data: vData, kpi: vKpi, checks: vChecks, opt: vOpt, present: vPresent, reports: vReports, settings: vSettings })[view](el);
  }

  /* ================= Übersicht ================= */
  function tiles(cur) {
    const t = cur.summary;
    return `<div class="grid">${t.map(x => `<div class="tile"><div class="k">${esc(x[0])}</div><div class="v">${esc(x[1])}</div><div class="d">${esc(x[2])}</div></div>`).join('')}</div>`;
  }
  function chartBlock(spec) {
    const ds = spec.config.data.datasets, labels = spec.config.data.labels;
    const fmt = v => v === null || v === undefined ? '–' : ((spec.unit || (spec.id === 'umsatz' || spec.id === 'ergebnis' ? 'eur' : 'pct')) === 'eur' ? E.fmtEUR(v) : v.toFixed(1).replace('.', ',') + ' %');
    const tbl = `<table><thead><tr><th></th>${labels.map(l => `<th class="num">${esc(l)}</th>`).join('')}</tr></thead><tbody>${ds.map(d => `<tr><td>${esc(d.label)}</td>${d.data.map(v => `<td class="num">${fmt(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    return `<div class="card"><h3>${esc(spec.title)}</h3><div class="chartbox"${spec.tall ? ' style="height:' + spec.tall + 'px"' : ''}><canvas data-chart="${spec.id}" role="img" aria-label="${esc(spec.title)}"></canvas></div><details class="small"><summary>Datentabelle</summary><div class="table-wrap">${tbl}</div></details></div>`;
  }
  function mountCharts(specs) {
    specs.forEach(s => { const cv = document.querySelector(`canvas[data-chart="${s.id}"]`); if (cv) charts.push(X.renderChart(cv, s, false)); });
  }
  const scopeHint = () => `<p class="small">${isRange() ? 'Ansicht: <b>Zeitraum</b> (alle Jahre). Für ein einzelnes Jahr oben in der Periodenauswahl das Jahr wählen.' : 'Ansicht: <b>einzelnes Jahr</b>' + (results().length > 1 ? ' – für die Analyse über alle Jahre oben „Zeitraum …“ wählen.' : '.')}</p>`;
  function multiHtml(my) {
    const t = X.buildModel(state, company(), results(), results().length - 1, 'bericht', 'zeitraum').multi;
    return `<div class="card"><h2>Mehrjahresvergleich ${esc(my.from)} bis ${esc(my.to)}</h2><div class="table-wrap compact"><table><thead><tr>${t.head.map((h, i) => `<th${i ? ' class="num"' : ''}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r => r.group ? `<tr><td colspan="${t.head.length}"><b>${esc(r.group)}</b></td></tr>` : `<tr>${r.cells.map((c, i) => `<td${i ? ' class="num"' : ''}>${r.strong ? '<b>' + esc(c) + '</b>' : esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><ul class="small">${my.method.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
  }
  function vRange(el) {
    const res = results(), c = company();
    const m = X.buildModel(state, c, res, res.length - 1, 'bericht', 'zeitraum');
    const specs = X.chartSpecs(c, res, res.length - 1, 'zeitraum');
    el.innerHTML = `<h1>${esc(c.name)} – Zeitraum ${esc(m.periodLabel)}</h1>${scopeHint()}
      <div class="grid">${m.summary.map(x => `<div class="tile"><div class="k">${esc(x[0])}</div><div class="v">${esc(x[1])}</div></div>`).join('')}</div>
      <div class="card"><h2>Wesentliche Entwicklungen</h2><ul>${m.findings.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>
      ${multiHtml(m.my)}
      <div class="grid2">${specs.filter(x => !x.tall).map(chartBlock).join('')}</div>${specs.filter(x => x.tall).map(chartBlock).join('')}`;
    mountCharts(specs);
  }
  function monthlyHtml(p) {
    const mo = E.monthly(p); if (!mo) return '';
    return `<div class="card"><h2>Monatswerte ${esc(p.label)}</h2><div class="table-wrap"><table><thead><tr><th>Monat</th><th class="num">Summe der Erlöse</th><th class="num">Summe der Kosten</th><th class="num">Erlöse abzgl. Kosten</th><th class="num">Überschuss</th><th class="num">Überschuss kumuliert</th></tr></thead><tbody>${mo.rows.map(r => `<tr><td>${esc(r.label)}</td>${['ERL', 'KOST', 'ERGK', 'JUE', 'CUM'].map(k => `<td class="num">${E.fmtEUR(r[k])}</td>`).join('')}</tr>`).join('')}<tr><td><b>Summe</b></td>${['ERL', 'KOST', 'ERGK', 'JUE'].map(k => `<td class="num"><b>${E.fmtEUR(mo.total[k])}</b></td>`).join('')}<td></td></tr></tbody></table></div><p class="small">Überschuss = Betriebseinnahmen − Betriebsausgaben des Monats (inkl. Umsatzsteuer-Zahlungen und Zu-/Abflusskorrekturen wie in der BWA).${mo.diff ? ' <b>Achtung: Summe der Monate weicht vom Jahreswert ab.</b>' : ''}</p></div>`;
  }
  function vDashboard(el) {
    if (isRange()) return vRange(el);
    const res = results(), i = selIndex(res), cur = res[i], c = company();
    const specs = X.chartSpecs(c, res, i);
    const gk = cur.checks.find(x => x.title === 'Größenklasse');
    const m = X.buildModel(state, c, res, i, 'bericht', 'jahr');
    el.innerHTML = `<h1>${esc(c.name)} – ${esc(cur.period.label)}</h1>${scopeHint()}${tiles(cur)}
      ${m.findings.length ? `<div class="card"><h2>Veränderung zum Vorjahr</h2><ul>${m.findings.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>` : ''}
      ${gk ? `<div class="card lv lv-${gk.level}"><span class="lvtag">${LV[gk.level]}</span><h3>${esc(gk.title)}</h3><p>${esc(gk.text)}</p><div class="ref">${esc(gk.ref)}</div></div>` : ''}
      <div class="grid2">${specs.map(chartBlock).join('')}</div>${monthlyHtml(cur.period)}`;
    mountCharts(specs);
  }

  /* ================= Daten ================= */
  function vData(el) {
    const c = company();
    if (!c) { el.innerHTML = `<div class="card"><h2>Willkommen</h2><p>Legen Sie zunächst ein Unternehmen an.</p><button class="btn primary" id="nc">+ Unternehmen anlegen</button></div>`; $('#nc').onclick = () => $('#newCompanyBtn').click(); return; }
    const res = results(), i = selIndex(res), p = res.length ? res[i].period : null;
    el.innerHTML = `
      <h1>Daten erfassen</h1>
      <div class="card"><h2>Unternehmen</h2>
        <div class="row">
          <label>Firma<input id="cName" value="${esc(c.name)}"></label>
          <label>Rechtsform<select id="cRf">${E.RECHTSFORMEN.map(r => `<option ${r.id === c.rechtsform ? 'selected' : ''}>${esc(r.id)}</option>`).join('')}</select></label>
          <label>Gewerbesteuer<select id="cGst">${E.gewstStatus(c) ? '' : '<option value="" selected>– bitte angeben –</option>'}${E.gewstOptions(c.rechtsform).map(o => `<option value="${o}" ${o === E.gewstStatus(c) ? 'selected' : ''}>${esc(E.GEWST[o].label)}</option>`).join('')}</select></label>
          ${E.gewstStatus(c) === 'befreit' ? `<label>Befreiungstatbestand (z. B. „§ 3 Nr. 20 GewStG“)<input id="cBefr" value="${esc(c.gewstBefreiung || '')}"></label>` : ''}
          ${E.gewstStatus(c) === 'pflichtig' ? `<label>Gewerbesteuer-Hebesatz der Gemeinde (%)<input id="cHeb" inputmode="decimal" value="${esc(c.hebesatz)}" placeholder="z. B. 400"></label>` : ''}
          <label>Sitz<input id="cSitz" value="${esc(c.sitz)}"></label>
        </div>
        <p class="small">Ob ein Gewerbebetrieb, ein freier Beruf, eine Befreiung nach § 3 GewStG oder Land- und Forstwirtschaft vorliegt, legen Sie fest – die App prüft das nicht. Kapitalgesellschaften sind stets Gewerbebetrieb kraft Rechtsform (§ 2 Abs. 2 S. 1 GewStG).</p>
        <button class="btn small danger" id="delCompany">Unternehmen löschen</button>
      </div>

      <div class="card"><h2>Import (CSV, Excel, PDF)</h2>
        <div class="dropzone" id="drop"><p><b>Datei hierher ziehen</b> oder</p>
          <label class="btn" style="display:inline-flex;color:inherit">Datei auswählen<input type="file" id="file" accept=".csv,.txt,.xlsx,.xls,.xlsm,.ods,.pdf" hidden></label>
          <p class="small">Excel/CSV: am zuverlässigsten mit der Vorlage. PDF: nur Text-PDFs (z. B. Jahresabschluss), Zuordnung wird zur Prüfung angezeigt. Numbers-Tabellen bitte als Excel oder CSV exportieren.</p></div>
        <p><button class="btn small" id="tplCsv">Vorlage CSV</button> <button class="btn small" id="tplXlsx">Vorlage Excel</button></p>
      </div>

      <div class="card"><h2>Perioden</h2>
        <div class="row"><button class="btn small primary" id="addP">+ Neue Periode</button>${p ? `<button class="btn small" id="dupP">Periode duplizieren</button><button class="btn small danger" id="delP">Periode löschen</button>` : ''}</div>
      </div>
      ${p ? periodForm(p, res[i]) : '<p class="muted">Noch keine Periode erfasst.</p>'}`;

    const upd = (k, v) => { c[k] = v; save(); if (k === 'name') fillSelectors(); };
    $('#cName').onchange = e => upd('name', e.target.value.trim());
    $('#cRf').onchange = e => { upd('rechtsform', e.target.value); if (!E.gewstOptions(c.rechtsform).includes(c.gewst)) c.gewst = ''; save(); render(); };
    $('#cGst').onchange = e => { upd('gewst', e.target.value); render(); };
    if ($('#cBefr')) $('#cBefr').onchange = e => upd('gewstBefreiung', e.target.value.trim());
    if ($('#cHeb')) $('#cHeb').onchange = e => { const v = E.parseNumber(e.target.value); upd('hebesatz', v === null ? '' : v); };
    $('#cSitz').onchange = e => upd('sitz', e.target.value);
    $('#delCompany').onclick = () => { if (!confirm(`Unternehmen „${c.name}“ mit allen Perioden löschen?`)) return; state.companies = state.companies.filter(x => x !== c); state.active = state.companies[0]?.id || null; state.activePeriod = null; save(); fillSelectors(); render(); };
    $('#addP').onclick = () => { const label = prompt('Bezeichnung der Periode (z. B. „GJ 2025“):'); if (!label) return; const jahr = prompt('Geschäftsjahr (Kalenderjahr des Abschlussstichtags, z. B. 2025):', String(new Date().getFullYear() - 1)); const last = c.periods[c.periods.length - 1]; const np = { id: uid(), label, jahr: E.parseNumber(jahr) || '', monate: 12, methode: last ? E.modeOf(last) : E.defaultMethode(c.rechtsform) }; c.periods.push(np); state.activePeriod = np.id; save(); fillSelectors(); render(); };
    if (p) {
      $('#dupP').onclick = () => { const label = prompt('Bezeichnung der neuen Periode:', p.label + ' (Kopie)'); if (!label) return; const np = { ...JSON.parse(JSON.stringify(p)), id: uid(), label }; c.periods.push(np); state.activePeriod = np.id; save(); fillSelectors(); render(); };
      $('#delP').onclick = () => { if (!confirm(`Periode „${p.label}“ löschen?`)) return; c.periods = c.periods.filter(x => x !== p); state.activePeriod = null; save(); fillSelectors(); render(); };
      $('#pMeth').onchange = e => { p.methode = e.target.value; save(); render(); };
      el.querySelectorAll('[data-f]').forEach(inp => inp.addEventListener('change', () => {
        const k = inp.dataset.f;
        if (k === 'label') { p.label = inp.value; fillSelectors(); }
        else { const v = E.parseNumber(inp.value); p[k] = v === null ? '' : v; if (v !== null && k !== 'jahr') inp.value = fmtIn(k, v); }
        save(); updSums(p);
      }));
      updSums(p);
    }
    // Import
    const handle = async f => { try { toast('Datei wird gelesen …'); const r = await I.readFile(f); importReview(r, c); } catch (err) { toast(err.message); } };
    $('#file').onchange = e => { if (e.target.files[0]) handle(e.target.files[0]); e.target.value = ''; };
    const dz = $('#drop');
    dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('over'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('over'));
    dz.addEventListener('drop', e => { e.preventDefault(); dz.classList.remove('over'); if (e.dataTransfer.files[0]) handle(e.dataTransfer.files[0]); });
    $('#tplCsv').onclick = () => { const rows = I.templateRows(c.periods); const csv = '\uFEFF' + rows.map(r => r.map(v => { const s = typeof v === 'number' ? String(v).replace('.', ',') : String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(';')).join('\r\n'); X.deliver(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'BWL-Analyse_Vorlage.csv'); };
    $('#tplXlsx').onclick = async () => { await window.loadScript('vendor/xlsx.full.min.js'); const wb = XLSX.utils.book_new(); const ws = XLSX.utils.aoa_to_sheet(I.templateRows(c.periods)); ws['!cols'] = [{ wch: 18 }, { wch: 70 }, { wch: 28 }, { wch: 16 }, { wch: 16 }]; XLSX.utils.book_append_sheet(wb, ws, 'Eingabedaten'); X.deliver(new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'BWL-Analyse_Vorlage.xlsx'); };
  }
  const fmtIn = (k, v) => (v === '' || v === null || v === undefined) ? '' : (k === 'monate' || k === 'mitarbeiter' || k === 'jahr') ? String(v).replace('.', ',') : new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 }).format(v);
  function periodForm(p, r) {
    return `<div class="card"><h2>Periode „${esc(p.label)}“</h2>
      <div class="row"><label>Bezeichnung<input data-f="label" value="${esc(p.label)}"></label><label>Geschäftsjahr (Jahr des Abschlussstichtags)<input data-f="jahr" inputmode="numeric" value="${esc(p.jahr)}"></label></div>
      <div class="row"><label>Gewinnermittlung<select id="pMeth"><option value="bilanz" ${E.modeOf(p) === 'bilanz' ? 'selected' : ''}>Jahresabschluss: Bilanz und GuV nach HGB (§§ 4 Abs. 1, 5 EStG)</option><option value="euer" ${E.modeOf(p) === 'euer' ? 'selected' : ''}>Einnahmenüberschussrechnung (§ 4 Abs. 3 EStG)</option></select></label></div>
      <p class="small">Beträge in Euro. ${E.modeOf(p) === 'euer' ? 'Einnahmen und Ausgaben des Jahres nach Zu-/Abfluss (§ 11 EStG), Ausgaben positiv eingeben.' : 'Aufwendungen positiv eingeben.'} Deutsche Schreibweise (1.234,56) wird erkannt. Leere Felder zählen als 0 bzw. „nicht erfasst“. Beim Umschalten bleiben bereits erfasste Werte gespeichert.</p>
      ${E.GROUPS.filter(g => g.modes.includes(E.modeOf(p))).map(g => `<h3>${esc(g.title)}</h3><div class="field-grid">${E.FIELDS.filter(f => f.group === g.id).map(f => `<label>${esc(f.label)}<small>${esc(f.ref)}</small><input data-f="${f.key}" inputmode="decimal" value="${esc(fmtIn(f.key, p[f.key] ?? f.def ?? ''))}"></label>`).join('')}</div>`).join('')}
      <div class="disclaimer" id="sums"></div></div>`;
  }
  function updSums(p) {
    const d = E.derive(p), el = $('#sums'); if (!el) return;
    if (d.mode === 'euer') { el.innerHTML = `Betriebseinnahmen inkl. USt und Wertabgaben: <b>${E.fmtEUR(d.EIN)}</b> · Betriebsausgaben: <b>${E.fmtEUR(d.AUS)}</b> · Gewinn/Verlust (berechnet): <b>${E.fmtEUR(d.JUE)}</b>`; return; }
    const diff = d.aktiva - d.passiva;
    el.innerHTML = `Summe Aktiva: <b>${E.fmtEUR(d.aktiva)}</b> · Summe Passiva: <b>${E.fmtEUR(d.passiva)}</b> · ${Math.abs(diff) <= 1 ? '<span class="badge st-ok">ausgeglichen</span>' : `<span class="badge st-no">Differenz ${E.fmtEUR(diff)}</span>`} · Jahresergebnis (berechnet): <b>${E.fmtEUR(d.JUE)}</b>`;
  }

  function importReview(r, c) {
    if (!r.rows.length) { toast('Keine bekannten Positionen gefunden. Bitte die Vorlage verwenden.'); return; }
    const cols = r.labels.map((l, i) => ({ l, i })).filter(x => r.used[x.i]);
    const yearRow = r.rows.find(x => x.key === 'jahr');
    const methRow = r.rows.find(x => x.key === 'methode');
    const rows = r.rows.filter(x => x.key !== 'jahr' && x.key !== 'methode');
    const meta = i => (r.periods && r.periods[i]) || {};
    const defLabel = x => meta(x.i).label || (yearRow && yearRow.vals[x.i] ? 'GJ ' + yearRow.vals[x.i] : x.l);
    const defJahr = x => meta(x.i).jahr || (yearRow && yearRow.vals[x.i]) || E.parseNumber((String(defLabel(x)).match(/(19|20)\d\d/) || [''])[0]) || '';
    const defTarget = x => { const j = defJahr(x); const ex = j ? c.periods.find(p => +p.jahr === +j && (+p.monate || 12) === (+meta(x.i).monate || 12)) : null; return ex ? ex.id : 'new'; };
    const CMAP = { '#ERL': 'ERL', '#KOST': 'KOST', '#EIN': 'EIN', '#AUS': 'AUS', 'e_gewinn_lt': 'JUE' };
    modal(`<h2>Import prüfen (${esc(r.kind)})</h2>
      ${r.note ? `<p class="disclaimer">${esc(r.note)}</p>` : ''}
      <p class="small">Jede Zeile kann abgewählt oder einem anderen Feld zugeordnet werden. ${r.sum ? 'Mehrere Zeilen mit demselben Feld werden addiert (z. B. Vorsteuer + Umsatzsteuer-Zahlung).' : 'Bei mehrfach erkannten Positionen gilt die letzte ausgewählte Zeile.'}</p>
      <div class="row">${cols.map(x => { const t = defTarget(x); return `<label>Spalte „${esc(x.l)}“ übernehmen als<select data-col="${x.i}"><option value="">– nicht übernehmen –</option><option value="new" ${t === 'new' ? 'selected' : ''}>neue Periode</option>${c.periods.map(p => `<option value="${p.id}" ${t === p.id ? 'selected' : ''}>vorhandene: ${esc(p.label)}</option>`).join('')}</select><input data-collabel="${x.i}" value="${esc(defLabel(x))}" placeholder="Bezeichnung"></label>`; }).join('')}</div>
      <div class="table-wrap"><table><thead><tr><th></th><th>Erkannte Zeile</th><th>Zuordnung</th>${cols.map(x => `<th class="num">${esc(x.l)}</th>`).join('')}</tr></thead><tbody>
      ${rows.map((row, ri) => `<tr><td><input type="checkbox" data-use="${ri}" ${row.key ? 'checked' : ''} style="width:22px;min-height:22px"></td><td class="small">${esc(row.source)}</td><td><select data-key="${ri}" style="min-width:260px"><option value="" ${row.key ? '' : 'selected'}>– nicht zugeordnet –</option>${E.FIELDS.map(f => `<option value="${f.key}" ${f.key === row.key ? 'selected' : ''}>${esc(f.label)}</option>`).join('')}</select></td>${cols.map(x => `<td><input data-val="${ri}-${x.i}" value="${row.vals[x.i] === null || row.vals[x.i] === undefined ? '' : esc(fmtIn('', row.vals[x.i]))}" inputmode="decimal" style="min-width:120px;text-align:right"></td>`).join('')}</tr>`).join('')}
      </tbody></table></div>
      ${r.controls && r.controls.length ? '<h3>Abstimmung mit den Summenzeilen der Unterlage</h3><div class="table-wrap" id="impCtrl"></div>' : ''}
      <p><button class="btn primary" id="impOk">Übernehmen</button> <button class="btn" id="impCancel">Abbrechen</button></p>`);
    const sel = ri => ({ use: document.querySelector(`[data-use="${ri}"]`).checked, key: document.querySelector(`[data-key="${ri}"]`).value });
    const valOf = (ri, ci) => E.parseNumber(document.querySelector(`[data-val="${ri}-${ci}"]`).value);
    const collect = ci => { // Feldwerte einer Spalte aus den ausgewählten Zeilen
      const v = {};
      rows.forEach((row, ri) => { const s = sel(ri); if (!s.use || !s.key) return; const x = valOf(ri, ci); if (x === null) return; v[s.key] = r.sum ? (v[s.key] || 0) + x : x; });
      return v;
    };
    const calc = () => {
      const el = $('#impCtrl'); if (!el) return;
      const ds = cols.map(x => E.derive(Object.assign({ methode: 'euer' }, collect(x.i))));
      el.innerHTML = `<table><thead><tr><th>Summenzeile</th>${cols.map(x => `<th class="num">${esc(x.l)}</th>`).join('')}</tr></thead><tbody>${r.controls.map(ct => `<tr><td>${esc(ct.name)}</td>${cols.map((x, j) => { const soll = ct.vals[x.i], ist = ds[j][CMAP[ct.key]]; if (soll === null || soll === undefined) return '<td class="num">–</td>'; const ok = Math.abs(soll - ist) < 0.01; return `<td class="num">${ok ? '<span class="badge st-ok">stimmt</span>' : `<span class="badge st-no">Abweichung ${esc(fmtIn('', Math.round((ist - soll) * 100) / 100))} €</span>`}<div class="small">${esc(fmtIn('', soll))} €</div></td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
    };
    $('#modalCard').addEventListener('change', calc); calc();
    $('#impCancel').onclick = closeModal;
    $('#impOk').onclick = () => {
      let last = null, n = 0;
      cols.forEach(x => {
        const target = document.querySelector(`[data-col="${x.i}"]`).value; if (!target) return;
        let p;
        if (target === 'new') {
          const label = document.querySelector(`[data-collabel="${x.i}"]`).value || x.l;
          p = { id: uid(), label, jahr: defJahr(x), monate: +meta(x.i).monate || 12 };
          c.periods.push(p);
        } else p = c.periods.find(q => q.id === target);
        if (!p) return;
        const v = collect(x.i);
        const mv = methRow && methRow.raw ? String(methRow.raw[x.i] || '').toLowerCase() : '';
        if (r.methode) p.methode = r.methode;
        else if (/e[uü]r|einnahmen/.test(mv)) p.methode = 'euer'; else if (/bilanz|hgb/.test(mv)) p.methode = 'bilanz';
        else if (!p.methode) { const keys = Object.keys(v); p.methode = keys.some(k => k.startsWith('e_')) && !keys.some(k => /^(a|p|g)_/.test(k)) ? 'euer' : 'bilanz'; }
        if (r.quelle) p.quelle = r.quelle;
        if (meta(x.i).monate) p.monate = +meta(x.i).monate;
        Object.keys(v).forEach(k => { p[k] = Math.round(v[k] * 100) / 100; n++; });
        if (r.monthly) {
          const data = {};
          rows.forEach((row, ri) => { const s = sel(ri); if (!s.use || !s.key) return; const mv2 = r.monthly.rows[r.rows.indexOf(row)]; if (!mv2) return; data[s.key] = (data[s.key] || mv2.map(() => 0)).map((a, mi) => Math.round((a + (mv2[mi] || 0)) * 100) / 100); });
          p.monatswerte = { labels: r.monthly.labels, data };
        }
        last = p;
      });
      if (last) state.activePeriod = last.id;
      save(); closeModal(); fillSelectors(); render(); toast(`${n} Werte übernommen – bitte Summen und Gewinnermittlung prüfen.`);
    };
  }

  /* ================= Kennzahlen ================= */
  function vKpi(el) {
    const res = results(), i = selIndex(res);
    const list = E.kpiList(res);
    const cats = [...new Set(list.map(k => k.cat))];
    el.innerHTML = `<h1>Kennzahlen</h1><p class="small">„n. e.“ = nicht ermittelbar. Kennzahlen sind betriebswirtschaftliche Definitionen – die verwendete Formel steht jeweils darunter. Bewertungen nur dort, wo eine klassische Finanzierungsregel existiert (Faustregel, keine Rechtsnorm).</p>
      ${cats.map(c => `<div class="card"><h2>${esc(c)}</h2><div class="table-wrap"><table><thead><tr><th>Kennzahl</th>${res.map((r, j) => `<th class="num">${esc(r.period.label)}${j === i ? ' ●' : ''}</th>`).join('')}<th>Regel</th></tr></thead><tbody>
      ${list.filter(k => k.cat === c).map(k => `<tr><td><b>${esc(k.name)}</b><div class="formula">${esc(k.formula)}${k.note ? ' – ' + esc(k.note) : ''}</div></td>${res.map(r => `<td class="num">${esc(E.fmtKPI(k, r.k[k.id].value))}</td>`).join('')}<td>${k.rule ? `<div class="formula">${esc(k.rule.text)}</div>${res[i].k[k.id].value === null ? '' : res[i].k[k.id].ruleOk ? '<span class="badge st-ok">eingehalten</span>' : '<span class="badge st-no">nicht eingehalten</span>'}` : ''}</td></tr>`).join('')}
      </tbody></table></div></div>`).join('')}`;
  }

  /* ================= Prüfung ================= */
  function vChecks(el) {
    if (isRange()) {
      const res = results(), parts = [];
      el.innerHTML = `<h1>Prüfung und Bewertung – alle Jahre</h1>${scopeHint()}<div id="chkAll"></div>`;
      res.slice().reverse().forEach(r => { const d = document.createElement('div'); checksHtml(d, r, true); parts.push(d.innerHTML); });
      $('#chkAll').innerHTML = parts.join('<hr>');
      return;
    }
    const res = results(); checksHtml(el, res[selIndex(res)], false);
  }
  function checksHtml(el, cur, sub) {
    const t = cur.tax;
    const rules = E.KPIS.filter(k => k.rule);
    el.innerHTML = `<${sub ? 'h1' : 'h1'}>Prüfung und Bewertung – ${esc(cur.period.label)}</${sub ? 'h1' : 'h1'}>
      <h2>Rechtliche Prüfpunkte</h2>
      ${cur.checks.map(c => `<div class="card lv lv-${c.level}${c.unverified ? ' unverified' : ''}"><span class="lvtag">${LV[c.level]}</span><h3>${esc(c.title)}</h3><p>${esc(c.text)}</p>${c.ref ? `<div class="ref">Fundstelle: ${esc(c.ref)}</div>` : ''}</div>`).join('')}
      <h2>Finanzierungs- und Liquiditätsregeln</h2>
      ${cur.d.mode === 'euer' ? '<div class="card"><p>Nicht anwendbar: Für eine Einnahmenüberschussrechnung liegen keine Bilanzdaten vor; Finanzierungs- und Liquiditätsregeln setzen eine Bilanz voraus.</p></div>' : `<div class="card"><p class="small">${esc(E.RULE_SOURCE)}</p><div class="table-wrap"><table><thead><tr><th>Kennzahl</th><th>Regel</th><th class="num">Wert</th><th>Ergebnis</th></tr></thead><tbody>
      ${rules.map(k => { const v = cur.k[k.id]; return `<tr><td>${esc(k.name)}</td><td>${esc(k.rule.text)}</td><td class="num">${esc(E.fmtKPI(k, v.value))}</td><td>${v.value === null ? 'n. e.' : v.ruleOk ? '<span class="badge st-ok">eingehalten</span>' : '<span class="badge st-no">nicht eingehalten</span>'}</td></tr>`; }).join('')}
      </tbody></table></div></div>`}
      <h2>Steuerlicher Überschlag (vereinfacht)</h2>
      <div class="card">${t.available ? `<div class="table-wrap"><table><thead><tr><th>Schritt</th><th class="num">Betrag</th><th>Fundstelle</th></tr></thead><tbody>${t.steps.map(s => `<tr><td>${esc(s[0])}</td><td class="num">${E.fmtEUR(s[1])}</td><td class="small">${esc(s[2])}</td></tr>`).join('')}</tbody></table></div>
        ${t.gebucht !== null ? `<p>Im Abschluss gebuchte Steuern vom Einkommen und vom Ertrag: <b>${E.fmtEUR(t.gebucht)}</b>${t.kstReason ? ' · ' + esc(t.kstReason) : ''}</p>` : ''}
        <div class="disclaimer"><b>Grenzen des Überschlags:</b><ul>${t.limits.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : `<p>Nicht berechnet: ${esc(t.reason)}</p>`}</div>`;
  }

  /* ================= Optimierung ================= */
  function vOpt(el) {
    const res = results(), cur = res[selIndex(res)];
    const sug = isRange() ? X.buildModel(state, company(), res, res.length - 1, 'bericht', 'zeitraum').suggestions : cur.suggestions;
    cur.suggestions = sug;
    el.innerHTML = `<h1>Optimierungsansätze – ${esc(isRange() ? 'Zeitraum ' + res[0].period.label + ' bis ' + cur.period.label : cur.period.label)}</h1>${scopeHint()}
      <p class="small">Abgeleitet ausschließlich aus Regelabweichungen und Veränderungen gegenüber der Vorperiode. Die Prüfansätze sind betriebswirtschaftliche Handlungsoptionen; ihre Eignung hängt vom Einzelfall ab. Für Vergleiche bitte mindestens zwei Perioden erfassen.</p>
      ${cur.suggestions.length ? cur.suggestions.map(s => `<div class="card lv lv-hinweis"><span class="lvtag">${esc(s.area)}</span><h3>${esc(s.kpi)}</h3><p>${esc(s.finding)}</p><ul>${s.actions.map(a => `<li>${esc(a)}</li>`).join('')}</ul></div>`).join('') : '<div class="card"><p>Aus den erfassten Daten ergeben sich keine Regelabweichungen oder negativen Entwicklungen, aus denen Prüfansätze abgeleitet werden.</p></div>'}`;
  }

  /* ================= Präsentation ================= */
  function slides(res, i) {
    const c = company(), L = state.settings.layout;
    const m = X.buildModel(state, c, res, i, 'praesentation', isRange() ? 'zeitraum' : 'jahr');
    const S = [];
    S.push({ cls: 'title', head: m.title, body: `<div>${esc(m.subtitle)}</div><div style="margin-top:1em;font-size:.8em">${esc(m.date)}${L.author ? ' · ' + esc(L.author) : ''}</div>` });
    S.push({ head: 'Auf einen Blick – ' + m.periodLabel, body: `<div class="kpis">${m.summary.map(s => `<div>${esc(s[0])}<b>${esc(s[1])}</b></div>`).join('')}</div>` });
    if (m.findings.length) S.push({ head: 'Wesentliche Entwicklungen', body: `<ul>${m.findings.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` });
    X.chartSpecs(c, m.results, m.results.indexOf(m.cur), m.scope).forEach(sp => S.push({ head: sp.title, chart: sp }));
    if (m.rules.length) S.push({ head: 'Finanzierungs- und Liquiditätsregeln', body: `<table>${m.rules.map(r => `<tr><td>${esc(r.name)}</td><td>${esc(r.value)}</td><td>${r.ok === null ? 'n. e.' : r.ok ? '<span class="badge st-ok">eingehalten</span>' : '<span class="badge st-no">nicht eingehalten</span>'}</td></tr>`).join('')}</table><p style="color:#646D69;font-size:.8em">Faustregeln der BWL-Lehre – keine Rechtsnormen.</p>` });
    const imp = m.checkGroups.flatMap(g => g.checks.filter(x => x.level !== 'info').map(x => ({ ...x, title: (m.checkGroups.length > 1 ? g.label + ': ' : '') + x.title })));
    S.push({ head: 'Rechtliche Prüfpunkte', body: imp.length ? `<ul>${imp.map(x => `<li><b>${esc(x.title)}</b> (${esc(x.ref)})</li>`).join('')}</ul>` : '<p>Keine Hinweise, Warnungen oder kritischen Punkte aus den erfassten Daten.</p>' });
    S.push({ head: 'Optimierungsansätze', body: m.suggestions.length ? `<ul>${m.suggestions.slice(0, 6).map(s => `<li><b>${esc(s.kpi)}:</b> ${esc(s.actions[0])}</li>`).join('')}</ul>` : '<p>Keine Prüfansätze aus den erfassten Daten.</p>' });
    return S;
  }
  function vPresent(el) {
    const res = results(), i = selIndex(res), S = slides(res, i), L = state.settings.layout;
    slideIdx = Math.min(slideIdx, S.length - 1);
    el.innerHTML = `<h1>Präsentation</h1><p class="small">Pfeiltasten bzw. Wischen zum Blättern. Als PowerPoint-Datei unter „Berichte“.</p>
      <div class="slide-stage" id="stage"><div class="slide" id="slide"></div>
      <div class="slide-nav"><button class="btn small" id="sPrev">‹ Zurück</button><span id="sNo"></span><span><button class="btn small" id="sFull">Vollbild</button> <button class="btn small" id="sNext">Weiter ›</button></span></div></div>`;
    const show = () => {
      charts.forEach(c => c.destroy()); charts = [];
      const s = S[slideIdx];
      $('#slide').className = 'slide ' + (s.cls || '');
      $('#slide').innerHTML = `<div class="s-bar"></div><div class="s-head">${esc(s.head)}</div><div class="s-body">${s.chart ? '<canvas id="sCv"></canvas>' : s.body}</div><div class="s-foot">${esc(L.footer || '')}</div><img class="s-logo" src="${esc(L.logo || 'assets/logo.png')}" alt="">`;
      if (s.chart) { const prev = Chart.defaults.color; Chart.defaults.color = '#262626'; const ch = X.renderChart($('#sCv'), s.chart, false); ch.options.plugins.legend.labels.color = '#262626'; Object.values(ch.options.scales).forEach(sc => sc.ticks.color = '#262626'); ch.update(); charts.push(ch); Chart.defaults.color = prev; }
      $('#sNo').textContent = `${slideIdx + 1} / ${S.length}`;
    };
    const step = d => { slideIdx = Math.max(0, Math.min(S.length - 1, slideIdx + d)); show(); };
    $('#sPrev').onclick = () => step(-1); $('#sNext').onclick = () => step(1);
    $('#sFull').onclick = () => { const st = $('#stage'); (st.requestFullscreen || st.webkitRequestFullscreen || (() => toast('Vollbild wird hier nicht unterstützt'))).call(st); };
    const key = e => { if (view !== 'present') return document.removeEventListener('keydown', key); if (e.key === 'ArrowRight' || e.key === ' ') step(1); if (e.key === 'ArrowLeft') step(-1); };
    document.addEventListener('keydown', key);
    let x0 = null; const sl = $('#slide');
    sl.addEventListener('touchstart', e => x0 = e.touches[0].clientX, { passive: true });
    sl.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1); x0 = null; });
    show();
  }

  /* ================= Berichte ================= */
  function vReports(el) {
    const res = results(), i = selIndex(res);
    let scope = isRange() ? 'zeitraum' : 'jahr';
    const F = [
      ['pdf', 'PDF', 'Bericht A4'], ['docx', 'Word', 'Bericht .docx'], ['pages', 'Pages', '.docx – öffnet in Pages'],
      ['pptx', 'PowerPoint', 'Präsentation 16:9'], ['xlsx', 'Excel', 'Kennzahlen & Daten'], ['numbers', 'Numbers', '.xlsx – öffnet in Numbers']
    ];
    el.innerHTML = `<h1>Berichte und Präsentationen</h1>
      <div class="card"><h2>Berichtsumfang</h2>
        <div class="row"><label><select id="rScope"><option value="jahr" ${scope === 'jahr' ? 'selected' : ''}>Einzelnes Jahr: ${esc(res[i].period.label)}${i > 0 ? ' (mit Vorjahresvergleich ' + esc(res[i - 1].period.label) + ')' : ''}</option>${res.length > 1 ? `<option value="zeitraum" ${scope === 'zeitraum' ? 'selected' : ''}>Zeitraum: ${esc(res[0].period.label)} bis ${esc(res[res.length - 1].period.label)} (Mehrjahresanalyse)</option>` : ''}</select></label></div>
        <p class="small">Einzelnes Jahr: Kennzahlen, Prüfpunkte, Steuer-Überschlag und – falls vorhanden – Monatsverlauf des gewählten Jahres. Zeitraum: zusätzlich Mehrjahresvergleich mit Veränderungen, Durchschnitten und Wachstumsraten; Prüfpunkte und Steuer-Überschlag für jedes Jahr. Ein anderes Jahr oben in der Periodenauswahl wählen.</p></div>
      <div class="card"><p>Inhalt: Zusammenfassung, Kennzahlen mit Formeln, Grafiken, Regelbewertung, rechtliche Prüfpunkte mit Fundstellen, Steuer-Überschlag, Optimierungsansätze, Eingabedaten, Methodik. Layout aus „Einstellungen“.</p>
      <div class="export-grid">${F.map(f => `<button class="btn" data-fmt="${f[0]}"><span>${f[1]}</span><small>${f[2]}</small></button>`).join('')}</div>
      <p class="small">Pages und Numbers: Apple stellt für die eigenen Dateiformate keine offene Spezifikation bereit. Die App erzeugt daher .docx bzw. .xlsx – beide öffnen Pages und Numbers direkt mit Layout. Auf iPhone/iPad erscheint das Teilen-Menü: dort „Pages“ bzw. „Numbers“ wählen; in der App anschließend über „Exportieren“ im Apple-Format speichern.</p></div>`;
    el.querySelectorAll('[data-fmt]').forEach(b => b.onclick = async () => {
      b.disabled = true; toast('Datei wird erstellt …');
      try { const r = await X.generate(b.dataset.fmt, state, company(), results(), selIndex(results()), $('#rScope').value); if (r !== 'aborted') toast('Fertig.'); }
      catch (err) { console.error(err); toast('Fehler: ' + err.message); }
      finally { b.disabled = false; }
    });
  }

  /* ================= Einstellungen ================= */
  function vSettings(el) {
    const L = state.settings.layout;
    el.innerHTML = `<h1>Einstellungen</h1>
      <div class="card"><h2>Layout der Berichte und Präsentationen</h2>
        <div class="row"><label>Firma (Ersteller)<input id="lFirm" value="${esc(L.firm)}"></label><label>Bearbeiter/in<input id="lAuthor" value="${esc(L.author)}"></label><label>Fußzeile<input id="lFooter" value="${esc(L.footer)}"></label></div>
        <div class="row"><label>Akzentfarbe<input type="color" id="lPrimary" value="${esc(L.primary)}"></label><label>Dunkle Grundfarbe<input type="color" id="lDark" value="${esc(L.dark)}"></label><label>Schrift (Word/PowerPoint)<input id="lFont" value="${esc(L.font)}"></label></div>
        <div class="row" style="align-items:center"><img src="${esc(L.logo || 'assets/logo.png')}" alt="Logo" style="max-height:60px;max-width:260px;flex:0 0 auto"><label class="btn small" style="flex:0 0 auto;color:inherit">Logo ersetzen (PNG/JPG)<input type="file" id="lLogo" accept="image/png,image/jpeg" hidden></label><button class="btn small" id="lLogoReset" style="flex:0 0 auto">Standard-Logo</button></div>
        <p class="small">Standard: Farben und Schrift Ihres GCF-Folienmasters (Rot FF0000, Anthrazit 262626, Calibri) und Ihr Logo. PDF-Berichte verwenden die frei lizenzierte Schrift Carlito (metrisch identisch mit Calibri), weil Calibri nicht eingebettet werden darf.</p>
      </div>
      <div class="card"><h2>Sicherheit</h2>
        <p class="small">Angemeldet als ${esc(A.account())}</p>
        <label>Automatisch sperren nach (Minuten Inaktivität)<input id="sLock" type="number" min="1" max="120" value="${state.settings.autolock}"></label>
        <details><summary>Passwort ändern</summary><form id="pwForm"><label>Bisheriges Passwort<input type="password" id="pwOld" autocomplete="current-password" required></label><label>Neues Passwort (mind. 12 Zeichen)<input type="password" id="pwNew" autocomplete="new-password" minlength="12" required></label><button class="btn small primary">Ändern</button></form></details>
      </div>
      <div class="card"><h2>Sicherung</h2>
        <p class="small">iPhone, iPad und Mac arbeiten mit demselben Datenstand, eine Übertragung ist nicht nötig. Die verschlüsselte Sicherung schützt vor versehentlichem Löschen; bitte regelmäßig erstellen und z. B. in iCloud Drive ablegen.</p>
        <button class="btn small" id="bkExp">Verschlüsselte Sicherung erstellen</button>
        <label class="btn small" style="display:inline-flex;color:inherit">Sicherung importieren<input type="file" id="bkImp" accept=".bwlbackup,application/json" hidden></label>
      </div>
      <div class="card"><h2>Rechtsstand und Grenzen</h2><p class="small">Schwellenwerte und Steuersätze geprüft am ${esc(E.RECHTSSTAND)}. Spätere Gesetzesänderungen werden nicht automatisch berücksichtigt. Die App ersetzt keine Steuer- oder Rechtsberatung.</p></div>`;
    const setL = (k, v) => { L[k] = v; save(); applyLayout(); };
    $('#lFirm').onchange = e => setL('firm', e.target.value); $('#lAuthor').onchange = e => setL('author', e.target.value); $('#lFooter').onchange = e => setL('footer', e.target.value);
    $('#lPrimary').onchange = e => setL('primary', e.target.value); $('#lDark').onchange = e => setL('dark', e.target.value); $('#lFont').onchange = e => setL('font', e.target.value || 'Calibri');
    $('#lLogo').onchange = e => { const f = e.target.files[0]; if (!f) return; if (f.size > 2e6) return toast('Logo bitte unter 2 MB.'); const r = new FileReader(); r.onload = () => { setL('logo', r.result); render(); }; r.readAsDataURL(f); };
    $('#lLogoReset').onclick = () => { setL('logo', ''); render(); };
    $('#sLock').onchange = e => { state.settings.autolock = Math.max(1, Math.min(120, +e.target.value || 10)); save(); resetIdle(); };
    $('#pwForm').onsubmit = async e => { e.preventDefault(); try { if ($('#pwNew').value.length < 12) throw new Error('Mindestens 12 Zeichen.'); await A.changePassword($('#pwOld').value, $('#pwNew').value); toast('Passwort geändert.'); e.target.reset(); } catch (err) { toast(err.message); } };
    $('#bkExp').onclick = async () => { const pw = prompt('Passwort für die Sicherungsdatei (mind. 12 Zeichen):'); if (!pw || pw.length < 12) return toast('Abgebrochen – Passwort zu kurz.'); const txt = await A.exportBackup(A.ohneAuswahl(state), pw); X.deliver(new Blob([txt], { type: 'application/json' }), `BWL-Analyse_Sicherung_${new Date().toISOString().slice(0, 10)}.bwlbackup`); };
    $('#bkImp').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const pw = prompt('Passwort der Sicherungsdatei:'); if (!pw) return; try { const data = await A.importBackup(await f.text(), pw); if (!Array.isArray(data.companies)) throw new Error('Die Sicherung enthält keine Daten.'); if (!confirm('Aktuelle Daten auf allen Geräten durch die Sicherung ersetzen?')) return; A.uebernimm(state, Object.assign(newState(), data)); migrate(); applyLayout(); fillSelectors(); merkeAuswahl(); render(); await persist(); toast('Sicherung importiert.'); } catch (err) { toast(err.message); } };
  }

  boot();
})();
