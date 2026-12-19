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
  const msg = t => { $('#authMsg').textContent = t || ''; };
  let pendingSetup = null;

  async function boot() {
    if (!window.isSecureContext || !crypto.subtle) {
      $('#auth').hidden = false; msg('Die App muss über HTTPS (oder localhost) geöffnet werden – sonst ist keine Verschlüsselung möglich.'); return;
    }
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
    $('#auth').hidden = false; $('#app').hidden = true;
    if (await A.isSetUp()) { $('#loginView').hidden = false; $('#liUser').value = await A.account(); }
    else $('#setupView').hidden = false;
  }

  $('#setupForm').addEventListener('submit', e => {
    e.preventDefault(); msg('');
    const u = $('#suUser').value.trim(), p1 = $('#suPw').value, p2 = $('#suPw2').value;
    if (p1.length < 12) return msg('Das Passwort muss mindestens 12 Zeichen haben.');
    if (p1 !== p2) return msg('Die Passwörter stimmen nicht überein.');
    const t = A.newTotp(u);
    pendingSetup = { u, p: p1, secret: t.secret };
    const qr = window.qrcode(0, 'M'); qr.addData(t.uri); qr.make();
    $('#qr').innerHTML = qr.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
    $('#otpLink').href = t.uri;
    $('#otpSecret').textContent = t.secret.replace(/(.{4})/g, '$1 ').trim();
    $('#setupForm').hidden = true; $('#totpSetup').hidden = false; $('#suCode').focus();
  });
  $('#setupCodeForm').addEventListener('submit', async e => {
    e.preventDefault(); msg('');
    try {
      await A.setup(pendingSetup.u, pendingSetup.p, pendingSetup.secret, $('#suCode').value);
      pendingSetup = null;
      state = newState(); await persist();
      enterApp();
    } catch (err) { msg(err.message); }
  });
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault(); msg('');
    const btn = e.submitter; if (btn) btn.disabled = true;
    try {
      if ($('#liUser').value.trim() !== await A.account()) throw new Error('Benutzername oder Passwort falsch.');
      await A.checkPassword($('#liPw').value);
      $('#loginForm').hidden = true; $('#codeForm').hidden = false; $('#liCode').value = ''; $('#liCode').focus();
    } catch (err) { msg(err.message); } finally { if (btn) btn.disabled = false; }
  });
  $('#codeForm').addEventListener('submit', async e => {
    e.preventDefault(); msg('');
    try { await A.checkCode($('#liCode').value); state = await A.loadData() || newState(); migrate(); enterApp(); }
    catch (err) { msg(err.message); }
  });
  $('#wipeBtn').addEventListener('click', async () => {
    if (!confirm('Wirklich ALLE Daten und den Zugang auf diesem Gerät löschen? Dies kann nicht rückgängig gemacht werden.')) return;
    await A.wipe(); location.reload();
  });

  function newState() { return { v: 1, settings: { layout: { ...DEFAULT_LAYOUT }, autolock: 10 }, companies: [], active: null, activePeriod: null }; }
  function migrate() { (state.companies || []).forEach(c => { if (E.RF_ALIAS[c.rechtsform]) c.rechtsform = E.RF_ALIAS[c.rechtsform]; (c.periods || []).forEach(p => { if (!p.methode) p.methode = 'bilanz'; }); }); state.settings = state.settings || {}; state.settings.layout = Object.assign({ ...DEFAULT_LAYOUT }, state.settings.layout || {}); if (!state.settings.autolock) state.settings.autolock = 10; state.companies = state.companies || []; }

  let saveT = null;
  function persist() { return A.saveData(state); }
  function save() { clearTimeout(saveT); saveT = setTimeout(() => persist().catch(e => toast('Speichern fehlgeschlagen: ' + e.message)), 300); }

  function lockApp() {
    A.lock(); state = null; charts.forEach(c => c.destroy()); charts = [];
    $('#view').innerHTML = ''; $('#app').hidden = true; $('#auth').hidden = false;
    $('#loginView').hidden = false; $('#setupView').hidden = true; $('#loginForm').hidden = false; $('#codeForm').hidden = true; $('#liPw').value = ''; msg('');
  }
  $('#lockBtn').addEventListener('click', lockApp);

  // Automatische Sperre bei Inaktivität
  let idleT = null, hiddenAt = 0;
  function resetIdle() { clearTimeout(idleT); if (A.unlocked() && state) idleT = setTimeout(lockApp, state.settings.autolock * 60000); }
  ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(ev => document.addEventListener(ev, resetIdle, { passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (A.unlocked() && state && hiddenAt && Date.now() - hiddenAt > state.settings.autolock * 60000) lockApp();
  });

  function enterApp() {
    $('#auth').hidden = true; $('#app').hidden = false;
    $('#setupView').hidden = true; $('#loginView').hidden = true; msg('');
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

  function fillSelectors() {
    const cs = $('#companySel'), ps = $('#periodSel');
    if (!state.active && state.companies.length) state.active = state.companies[0].id;
    cs.innerHTML = state.companies.length ? state.companies.map(c => `<option value="${c.id}" ${c.id === state.active ? 'selected' : ''}>${esc(c.name)}</option>`).join('') : '<option>– noch kein Unternehmen –</option>';
    const res = results();
    if (res.length && !res.some(r => r.period.id === state.activePeriod)) state.activePeriod = res[res.length - 1].period.id;
    ps.innerHTML = res.length ? res.map(r => `<option value="${r.period.id}" ${r.period.id === state.activePeriod ? 'selected' : ''}>${esc(r.period.label)}</option>`).join('') : '<option>– keine Periode –</option>';
  }
  $('#companySel').addEventListener('change', e => { state.active = e.target.value; state.activePeriod = null; save(); fillSelectors(); render(); });
  $('#periodSel').addEventListener('change', e => { state.activePeriod = e.target.value; save(); render(); });
  $('#newCompanyBtn').addEventListener('click', () => {
    const name = prompt('Name des Unternehmens:'); if (!name) return;
    const c = { id: uid(), name: name.trim(), rechtsform: 'GmbH', hebesatz: '', sitz: '', periods: [] };
    state.companies.push(c); state.active = c.id; state.activePeriod = null; save(); fillSelectors(); go('data');
  });

  /* ================= Navigation ================= */
  document.querySelectorAll('#nav button[data-view]').forEach(b => b.addEventListener('click', () => go(b.dataset.view)));
  function go(v) { view = v; document.querySelectorAll('#nav button[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === v)); render(); window.scrollTo(0, 0); }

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
    const fmt = v => v === null || v === undefined ? '–' : (spec.id === 'umsatz' || spec.id === 'ergebnis' ? E.fmtEUR(v) : v.toFixed(1).replace('.', ',') + ' %');
    const tbl = `<table><thead><tr><th></th>${labels.map(l => `<th class="num">${esc(l)}</th>`).join('')}</tr></thead><tbody>${ds.map(d => `<tr><td>${esc(d.label)}</td>${d.data.map(v => `<td class="num">${fmt(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    return `<div class="card"><h3>${esc(spec.title)}</h3><div class="chartbox"><canvas data-chart="${spec.id}" role="img" aria-label="${esc(spec.title)}"></canvas></div><details class="small"><summary>Datentabelle</summary><div class="table-wrap">${tbl}</div></details></div>`;
  }
  function mountCharts(specs) {
    specs.forEach(s => { const cv = document.querySelector(`canvas[data-chart="${s.id}"]`); if (cv) charts.push(X.renderChart(cv, s, false)); });
  }
  function vDashboard(el) {
    const res = results(), i = selIndex(res), cur = res[i], c = company();
    const specs = X.chartSpecs(c, res, i);
    const gk = cur.checks.find(x => x.title === 'Größenklasse');
    el.innerHTML = `<h1>${esc(c.name)} – ${esc(cur.period.label)}</h1>${tiles(cur)}
      ${gk ? `<div class="card lv lv-${gk.level}"><span class="lvtag">${LV[gk.level]}</span><h3>${esc(gk.title)}</h3><p>${esc(gk.text)}</p><div class="ref">${esc(gk.ref)}</div></div>` : ''}
      <div class="grid2">${specs.map(chartBlock).join('')}</div>`;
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
    modal(`<h2>Import prüfen (${esc(r.kind)})</h2>
      ${r.note ? `<p class="disclaimer">${esc(r.note)}</p>` : ''}
      <p class="small">Jede Zeile kann abgewählt oder korrigiert werden. Bei mehrfach erkannten Positionen gilt die letzte ausgewählte Zeile.</p>
      <div class="row">${cols.map(x => `<label>Spalte „${esc(x.l)}“ übernehmen als<select data-col="${x.i}"><option value="">– nicht übernehmen –</option><option value="new" selected>neue Periode</option>${c.periods.map(p => `<option value="${p.id}">vorhandene: ${esc(p.label)}</option>`).join('')}</select><input data-collabel="${x.i}" value="${esc(yearRow && yearRow.vals[x.i] ? 'GJ ' + yearRow.vals[x.i] : x.l)}" placeholder="Bezeichnung"></label>`).join('')}</div>
      <div class="table-wrap"><table><thead><tr><th></th><th>Erkannte Zeile</th><th>Zuordnung</th>${cols.map(x => `<th class="num">${esc(x.l)}</th>`).join('')}</tr></thead><tbody>
      ${rows.map((row, ri) => `<tr><td><input type="checkbox" data-use="${ri}" checked style="width:22px;min-height:22px"></td><td class="small">${esc(row.source)}</td><td><select data-key="${ri}">${E.FIELDS.map(f => `<option value="${f.key}" ${f.key === row.key ? 'selected' : ''}>${esc(f.label)}</option>`).join('')}</select></td>${cols.map(x => `<td><input data-val="${ri}-${x.i}" value="${row.vals[x.i] === null || row.vals[x.i] === undefined ? '' : esc(fmtIn('', row.vals[x.i]))}" inputmode="decimal" style="min-width:120px;text-align:right"></td>`).join('')}</tr>`).join('')}
      </tbody></table></div>
      <p><button class="btn primary" id="impOk">Übernehmen</button> <button class="btn" id="impCancel">Abbrechen</button></p>`);
    $('#impCancel').onclick = closeModal;
    $('#impOk').onclick = () => {
      let last = null, n = 0;
      cols.forEach(x => {
        const target = document.querySelector(`[data-col="${x.i}"]`).value; if (!target) return;
        let p;
        if (target === 'new') { const label = document.querySelector(`[data-collabel="${x.i}"]`).value || x.l; p = { id: uid(), label, jahr: yearRow && yearRow.vals[x.i] ? yearRow.vals[x.i] : (E.parseNumber((label.match(/(19|20)\d\d/) || [''])[0]) || ''), monate: 12 }; c.periods.push(p); }
        const mv = methRow && methRow.raw ? String(methRow.raw[x.i] || '').toLowerCase() : '';
        const keys = rows.filter((row, ri) => document.querySelector(`[data-use="${ri}"]`).checked && row.vals[x.i] !== null && row.vals[x.i] !== undefined).map(row => document.querySelector(`[data-key="${rows.indexOf(row)}"]`).value);
        if (/e[uü]r|einnahmen/.test(mv)) p.methode = 'euer'; else if (/bilanz|hgb/.test(mv)) p.methode = 'bilanz';
        else if (!p.methode) p.methode = keys.some(k => k.startsWith('e_')) && !keys.some(k => /^(a|p|g)_/.test(k)) ? 'euer' : 'bilanz';
        else p = c.periods.find(q => q.id === target);
        rows.forEach((row, ri) => {
          if (!document.querySelector(`[data-use="${ri}"]`).checked) return;
          const key = document.querySelector(`[data-key="${ri}"]`).value;
          const v = E.parseNumber(document.querySelector(`[data-val="${ri}-${x.i}"]`).value);
          if (v !== null) { p[key] = v; n++; }
        });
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
    const res = results(), cur = res[selIndex(res)], t = cur.tax;
    const rules = E.KPIS.filter(k => k.rule);
    el.innerHTML = `<h1>Prüfung und Bewertung – ${esc(cur.period.label)}</h1>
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
    el.innerHTML = `<h1>Optimierungsansätze – ${esc(cur.period.label)}</h1>
      <p class="small">Abgeleitet ausschließlich aus Regelabweichungen und Veränderungen gegenüber der Vorperiode. Die Prüfansätze sind betriebswirtschaftliche Handlungsoptionen; ihre Eignung hängt vom Einzelfall ab. Für Vergleiche bitte mindestens zwei Perioden erfassen.</p>
      ${cur.suggestions.length ? cur.suggestions.map(s => `<div class="card lv lv-hinweis"><span class="lvtag">${esc(s.area)}</span><h3>${esc(s.kpi)}</h3><p>${esc(s.finding)}</p><ul>${s.actions.map(a => `<li>${esc(a)}</li>`).join('')}</ul></div>`).join('') : '<div class="card"><p>Aus den erfassten Daten ergeben sich keine Regelabweichungen oder negativen Entwicklungen, aus denen Prüfansätze abgeleitet werden.</p></div>'}`;
  }

  /* ================= Präsentation ================= */
  function slides(res, i) {
    const c = company(), cur = res[i], L = state.settings.layout;
    const m = X.buildModel(state, c, res, i, 'praesentation');
    const S = [];
    S.push({ cls: 'title', head: m.title, body: `<div>${esc(m.subtitle)}</div><div style="margin-top:1em;font-size:.8em">${esc(m.date)}${L.author ? ' · ' + esc(L.author) : ''}</div>` });
    S.push({ head: 'Auf einen Blick – ' + cur.period.label, body: `<div class="kpis">${m.summary.map(s => `<div>${esc(s[0])}<b>${esc(s[1])}</b></div>`).join('')}</div>` });
    X.chartSpecs(c, res, i).forEach(sp => S.push({ head: sp.title, chart: sp }));
    if (m.rules.length) S.push({ head: 'Finanzierungs- und Liquiditätsregeln', body: `<table>${m.rules.map(r => `<tr><td>${esc(r.name)}</td><td>${esc(r.value)}</td><td>${r.ok === null ? 'n. e.' : r.ok ? '<span class="badge st-ok">eingehalten</span>' : '<span class="badge st-no">nicht eingehalten</span>'}</td></tr>`).join('')}</table><p style="color:#646D69;font-size:.8em">Faustregeln der BWL-Lehre – keine Rechtsnormen.</p>` });
    const imp = m.checks.filter(x => x.level !== 'info');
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
    const F = [
      ['pdf', 'PDF', 'Bericht A4'], ['docx', 'Word', 'Bericht .docx'], ['pages', 'Pages', '.docx – öffnet in Pages'],
      ['pptx', 'PowerPoint', 'Präsentation 16:9'], ['xlsx', 'Excel', 'Kennzahlen & Daten'], ['numbers', 'Numbers', '.xlsx – öffnet in Numbers']
    ];
    el.innerHTML = `<h1>Berichte und Präsentationen</h1>
      <div class="card"><p>Inhalt: Zusammenfassung, alle Kennzahlen aller Perioden mit Formeln, Grafiken, Regelbewertung, rechtliche Prüfpunkte mit Fundstellen, Steuer-Überschlag, Optimierungsansätze, Eingabedaten, Methodik. Berichtsperiode: <b>${esc(res[i].period.label)}</b>. Layout aus „Einstellungen“.</p>
      <div class="export-grid">${F.map(f => `<button class="btn" data-fmt="${f[0]}"><span>${f[1]}</span><small>${f[2]}</small></button>`).join('')}</div>
      <p class="small">Pages und Numbers: Apple stellt für die eigenen Dateiformate keine offene Spezifikation bereit. Die App erzeugt daher .docx bzw. .xlsx – beide öffnen Pages und Numbers direkt mit Layout. Auf iPhone/iPad erscheint das Teilen-Menü: dort „Pages“ bzw. „Numbers“ wählen; in der App anschließend über „Exportieren“ im Apple-Format speichern.</p></div>`;
    el.querySelectorAll('[data-fmt]').forEach(b => b.onclick = async () => {
      b.disabled = true; toast('Datei wird erstellt …');
      try { const r = await X.generate(b.dataset.fmt, state, company(), results(), selIndex(results())); if (r !== 'aborted') toast('Fertig.'); }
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
        <label>Automatisch sperren nach (Minuten Inaktivität)<input id="sLock" type="number" min="1" max="120" value="${state.settings.autolock}"></label>
        <details><summary>Passwort ändern</summary><form id="pwForm"><label>Bisheriges Passwort<input type="password" id="pwOld" autocomplete="current-password" required></label><label>Neues Passwort (mind. 12 Zeichen)<input type="password" id="pwNew" autocomplete="new-password" minlength="12" required></label><button class="btn small primary">Ändern</button></form></details>
      </div>
      <div class="card"><h2>Sicherung und Übertragung auf andere Geräte</h2>
        <p class="small">Die Daten liegen nur auf diesem Gerät. Zur Übertragung auf iPhone, iPad oder Mac eine verschlüsselte Sicherung erstellen (z. B. über iCloud Drive) und auf dem anderen Gerät importieren.</p>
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
    $('#bkExp').onclick = async () => { const pw = prompt('Passwort für die Sicherungsdatei (mind. 12 Zeichen):'); if (!pw || pw.length < 12) return toast('Abgebrochen – Passwort zu kurz.'); const txt = await A.exportBackup(state, pw); X.deliver(new Blob([txt], { type: 'application/json' }), `BWL-Analyse_Sicherung_${new Date().toISOString().slice(0, 10)}.bwlbackup`); };
    $('#bkImp').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const pw = prompt('Passwort der Sicherungsdatei:'); if (!pw) return; try { const data = await A.importBackup(await f.text(), pw); if (!confirm('Aktuelle Daten durch die Sicherung ersetzen?')) return; state = data; migrate(); await persist(); applyLayout(); fillSelectors(); toast('Sicherung importiert.'); render(); } catch (err) { toast(err.message); } };
  }

  boot();
})();
