/* Import: CSV, Excel (xlsx/xls/Numbers-Export), PDF (Text-PDF, z. B. Jahresabschluss/BWA)
   Jeder Import wird VOR der Übernahme in einer Prüftabelle angezeigt. */
(function (root) {
  'use strict';
  const E = root.Engine;
  const loaded = {};
  function loadScript(src) {
    if (!loaded[src]) loaded[src] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Bibliothek konnte nicht geladen werden: ' + src)); document.head.appendChild(s); });
    return loaded[src];
  }
  root.loadScript = loadScript;

  function parseCSV(text) {
    text = text.replace(/^\uFEFF/, '');
    const first = text.split(/\r?\n/)[0] || '';
    const delim = [';', '\t', ','].map(d => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === delim) { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += c;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(r => r.some(x => String(x).trim() !== ''));
  }

  /* Tabelle → Perioden. Erwartet: Spalte mit Bezeichnung/Schlüssel, danach je Periode eine Wertspalte. */
  function rowsToPeriods(rows) {
    const cand = [];
    let header = null;
    rows.forEach(r => {
      const cells = r.map(x => (x === null || x === undefined) ? '' : x);
      let key = null, labelCols = 0;
      for (let c = 0; c < Math.min(3, cells.length); c++) {
        const s = String(cells[c]).trim();
        if (s.toLowerCase() === 'jahr' || s.toLowerCase() === 'geschäftsjahr') { key = 'jahr'; labelCols = c + 1; break; }
        if (/^(methode|gewinnermittlung)/i.test(s)) { key = 'methode'; labelCols = c + 1; break; }
        const m = E.matchField(s);
        if (m) { key = m; labelCols = c + 1; }
        if (key) break;
      }
      // weitere Bezeichnungsspalten (z. B. Fundstelle) überspringen
      if (key) {
        while (labelCols < cells.length && E.parseNumber(cells[labelCols]) === null && String(cells[labelCols]).trim() !== '' && labelCols < 3) labelCols++;
        const vals = cells.slice(labelCols).map(v => E.parseNumber(v));
        cand.push({ key, source: String(cells[labelCols - 1]).slice(0, 80), vals, start: labelCols, _cells: cells, raw: cells.slice(labelCols).map(v => String(v ?? '').trim()) });
      } else if (!header && cells.filter(x => String(x).trim()).length >= 2) {
        header = cells;
      }
    });
    // Kopfzeile mit Bezeichnungsspalten (z. B. Schlüssel;Bezeichnung;Fundstelle;2024;2025) bestimmt den Beginn der Wertspalten
    let hs = 0;
    if (header) { while (hs < header.length && /schl|bezeich|fundst|position|konto|text|kennung/i.test(String(header[hs]))) hs++; }
    if (hs > 0) cand.forEach(c => { c.vals = c._cells.slice(hs).map(v => E.parseNumber(v)); c.raw = c._cells.slice(hs).map(v => String(v ?? '').trim()); c.start = hs; });
    const nCols = Math.max(0, ...cand.map(c => c.vals.length));
    const start = hs > 0 ? hs : (cand.length ? cand[0].start : 1);
    const labels = [];
    for (let i = 0; i < nCols; i++) {
      const h = header ? String(header[start + i] || '').trim() : '';
      labels.push(h || 'Spalte ' + (i + 1));
    }
    const used = labels.map((_, i) => cand.some(c => c.vals[i] !== null && c.vals[i] !== undefined));
    return { labels, used, rows: cand };
  }

  async function readFile(file) {
    const name = file.name.toLowerCase();
    if (name.endsWith('.csv') || name.endsWith('.txt')) {
      let text = await file.text();
      if (text.includes('\uFFFD')) { // vermutlich Windows-1252 (z. B. DATEV-Export)
        const buf = await file.arrayBuffer(); text = new TextDecoder('windows-1252').decode(buf);
      }
      return { kind: 'Tabelle', ...rowsToPeriods(parseCSV(text)) };
    }
    if (/\.(xlsx|xlsm|xls|ods)$/.test(name)) {
      await loadScript('vendor/xlsx.full.min.js');
      const wb = root.XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames.find(n => /eingabe|daten/i.test(n)) || wb.SheetNames[0]];
      const rows = root.XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
      return { kind: 'Tabelle', ...rowsToPeriods(rows) };
    }
    if (name.endsWith('.numbers')) throw new Error('Numbers-Dateien bitte in Numbers über „Ablage → Exportieren → Excel“ oder „CSV“ exportieren und dann importieren.');
    if (name.endsWith('.pdf')) return readPDF(file);
    throw new Error('Dateiformat nicht unterstützt. Erlaubt: CSV, XLSX/XLS, PDF.');
  }

  async function readPDF(file) {
    await loadScript('vendor/pdf.min.js');
    const pdfjs = root.pdfjsLib;
    pdfjs.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
    const pages = [];
    for (let pg = 1; pg <= doc.numPages; pg++) {
      const page = await doc.getPage(pg);
      const tc = await page.getTextContent();
      pages.push(tc.items.filter(it => it.str && it.str.trim()).map(it => ({ x: it.transform[4], y: it.transform[5], w: it.width, s: it.str.trim() })));
    }
    if (!pages.some(p => p.length)) throw new Error('Die PDF enthält keinen auslesbaren Text (vermutlich ein Scan). Bitte Werte manuell erfassen oder eine CSV/Excel-Datei verwenden.');
    const all = pages.flat().map(i => i.s).join(' ');
    if (/Betriebswirtschaftliche Auswertung/i.test(all) && /Einnahmen-Ausgaben-BWA/i.test(all)) return parseBWA(pages);
    const lines = [];
    pages.forEach(items => {
      const byY = {};
      items.forEach(it => { const y = Math.round(it.y / 3) * 3; (byY[y] = byY[y] || []).push(it); });
      Object.keys(byY).sort((a, b) => b - a).forEach(y => lines.push(byY[y].sort((a, b) => a.x - b.x).map(p => p.s)));
    });
    const rows = [];
    lines.forEach(parts => {
      const text = parts.join(' ');
      const nums = [];
      let label = '';
      parts.forEach(p => {
        const tokens = p.split(/\s{2,}/);
        tokens.forEach(t => { const v = E.parseNumber(t); if (v !== null && /[\d]/.test(t) && !/^(19|20)\d\d$/.test(t.trim())) nums.push(v); else if (!nums.length) label += ' ' + t; });
      });
      const key = E.matchField(label.trim());
      if (key && nums.length) rows.push({ key, source: text.slice(0, 100), vals: nums.slice(-2) });
    });
    const nCols = Math.max(0, ...rows.map(r => r.vals.length));
    const labels = nCols >= 2 ? ['Spalte 1 (meist Geschäftsjahr)', 'Spalte 2 (meist Vorjahr)'] : ['Spalte 1'];
    return { kind: 'PDF', labels, used: labels.map(() => true), rows, note: 'Automatisch aus PDF-Text erkannt. Zuordnung und Beträge bitte Zeile für Zeile prüfen – Tausender-Angaben (TEUR) werden nicht umgerechnet.' };
  }

  /* ---------- DATEV: Einnahmen-Ausgaben-BWA (Jahresübersicht nach Monaten oder Vergleich mehrerer Jahre) ----------
     Spalten werden über die Position (rechtsbündige Beträge unter den Spaltenköpfen) zugeordnet. */
  const BWA_MAP = [
    [/^erl[öo]se aus betrieblicher|^betrieblicher t[äa]tigkeit/, 'e_einnahmen'],
    [/^sonstige erl[öo]se/, 'e_sonst_erl'],
    [/summe der erl[öo]se/, '#ERL'],
    [/^umsatzsteuer-erstattung/, 'e_ust'],
    [/^umsatzsteuer-zahlung/, 'e_ust_aus'],
    [/^umsatzsteuer$/, 'e_ust'],
    [/^erhaltene anzahlungen/, 'e_anz_erh'],
    [/zugang forderungen/, 'e_ford'],
    [/^betriebseinnahmen$/, '#EIN'],
    [/^material-?\s*\/?\s*wareneinkauf/, 'e_waren'],
    [/^fremdleistungen/, 'e_fremd'],
    [/^personalkosten/, 'e_pers'],
    [/^raumkosten/, 'e_raum'],
    [/^steuern\s*\/\s*versicherungen\s*\/\s*beitr/, 'e_steuvers'],
    [/^fahrzeugkosten|^kfz-kosten/, 'e_kfz'],
    [/^werbe-?\s*\/\s*reisekosten/, 'e_werb'],
    [/^kosten (der )?warenabgabe/, 'e_warenabg'],
    [/^instandhaltung/, 'e_instand'],
    [/^abschreibungen/, 'e_afa'],
    [/^zinsaufwand|^zinsen/, 'e_zins'],
    [/^verschiedene kosten/, 'e_uebrige'],
    [/summe der kosten/, '#KOST'],
    [/^geleistete anzahlungen/, 'e_anz_gel'],
    [/^buchwert anlagenabg/, 'e_anlabg'],
    [/^sonstige aufwendungen/, 'e_sonst_aufw'],
    [/^vorsteuer/, 'e_ust_aus'],
    [/kalkulatorische kosten/, 'e_kalk'],
    [/zugang verbindlichkeiten/, 'e_verb'],
    [/^betriebsausgaben$/, '#AUS'],
    [/einnahmen-ausgaben-bwa|vorl[äa]ufiges betriebswirt/, 'e_gewinn_lt']
  ];
  const CTRL = { '#ERL': 'Summe der Erlöse', '#KOST': 'Summe der Kosten', '#EIN': 'Betriebseinnahmen', '#AUS': 'Betriebsausgaben', 'e_gewinn_lt': 'Vorläufiges Ergebnis' };
  const MON = { jan: 1, feb: 2, mrz: 3, 'mär': 3, mar: 3, apr: 4, mai: 5, jun: 6, jul: 7, aug: 8, sep: 9, okt: 10, nov: 11, dez: 12 };
  const monRe = /^(Jan|Feb|Mrz|Mär|Mar|Apr|Mai|Jun|Jul|Aug|Sep|Okt|Nov|Dez)\/(\d{4})/i;
  const numRe = /^-?\d{1,3}(\.\d{3})*,\d{2}$/;
  function bwaKey(label) {
    const l = label.toLowerCase().replace(/^[=\-+]\s*/, '').replace(/\s+/g, ' ').trim();
    for (const [re, k] of BWA_MAP) if (re.test(l)) return k;
    return null;
  }
  function parseBWA(pages) {
    const cols = [];          // { xr, type: 'month'|'range'|'pct'|'sum', label, jahr, mon, monate }
    const lines = [];
    let header = null;
    pages.forEach(items => {
      const byY = [];
      items.slice().sort((a, b) => b.y - a.y).forEach(it => { const ln = byY.find(l => Math.abs(l.y - it.y) < 3); if (ln) ln.items.push(it); else byY.push({ y: it.y, items: [it] }); });
      byY.forEach(l => { l.items.sort((a, b) => a.x - b.x); lines.push(l); });
    });
    // Kopfzeile: Zeile mit mindestens zwei Monatsangaben „Mmm/JJJJ“
    const hi = lines.findIndex(l => l.items.filter(i => monRe.test(i.s)).length >= 2);
    if (hi < 0) throw new Error('DATEV-BWA erkannt, aber keine Spaltenköpfe (z. B. „Jan/2025“) gefunden. Bitte Werte manuell erfassen.');
    header = lines[hi];
    const below = lines[hi + 1] ? lines[hi + 1].items : [];
    header.items.forEach(it => {
      const xr = it.x + it.w;
      const m = it.s.match(monRe);
      if (/^%/.test(it.s)) cols.push({ xr, type: 'pct' });
      else if (m && /-\s*$/.test(it.s)) {
        // Zeitraum „Jan/2025 - Dez/2025“: Ende steht in der Zeile darunter
        const end = below.find(b => monRe.test(b.s) && Math.abs(b.x + b.w - xr) < 25);
        const em = end ? end.s.match(monRe) : m;
        const m1 = MON[m[1].toLowerCase()], m2 = MON[em[1].toLowerCase()], y1 = +m[2], y2 = +em[2];
        cols.push({ xr, type: 'range', jahr: y2, monate: (y2 - y1) * 12 + m2 - m1 + 1, label: `${m[1]}/${m[2]} – ${em[1]}/${em[2]}` });
      } else if (m) cols.push({ xr, type: 'month', label: it.s, jahr: +m[2], mon: MON[m[1].toLowerCase()] });
    });
    const firstX = Math.min(...header.items.filter(i => monRe.test(i.s) || /^%/.test(i.s)).map(i => i.x)) - 8;
    // Datenzeilen
    const rows = [], ctrl = {};
    let pending = '';
    lines.slice(hi + 1).forEach(l => {
      const labelTxt = l.items.filter(i => i.x < firstX && !numRe.test(i.s)).map(i => i.s).join(' ').trim();
      const nums = l.items.filter(i => numRe.test(i.s) && i.x >= firstX - 40);
      if (!nums.length) { if (labelTxt && !monRe.test(labelTxt)) pending = labelTxt; return; }
      const vals = {};
      nums.forEach(it => {
        const xr = it.x + it.w;
        let best = null, bd = 1e9;
        cols.forEach((c, ci) => { const dd = Math.abs(c.xr - xr); if (dd < bd) { bd = dd; best = ci; } });
        if (bd > 22) { // Spalte ohne Kopf (Jahressumme der Monatsübersicht)
          let c = cols.findIndex(c => c.type === 'sum' && Math.abs(c.xr - xr) < 22);
          if (c < 0) { cols.push({ xr, type: 'sum' }); c = cols.length - 1; }
          best = c;
        }
        vals[best] = E.parseNumber(it.s);
      });
      // Fortsetzungszeile (z. B. „Erlöse aus“ / „betrieblicher Tätigkeit“): Bezeichnung zusammensetzen
      let label = pending && /^[a-zäöüß]/.test(labelTxt) ? pending + ' ' + labelTxt : labelTxt;
      let key = bwaKey(label) || bwaKey(labelTxt);
      if (!key && pending) { key = bwaKey(pending + ' ' + labelTxt) || bwaKey(pending); label = pending + ' ' + labelTxt; }
      pending = '';
      if (key && key.startsWith('#') || key === 'e_gewinn_lt') ctrl[key] = vals;
      if (key && key.startsWith('#')) return;
      rows.push({ key: key || '', source: label, colVals: vals });
    });
    // Jahressummen-Spalte der Monatsübersicht benennen
    const months = cols.filter(c => c.type === 'month');
    cols.forEach(c => { if (c.type === 'sum') { const ys = [...new Set(months.map(m => m.jahr))]; c.jahr = ys.length === 1 ? ys[0] : null; c.monate = months.length; c.label = months.length ? `Summe ${months[0].label} – ${months[months.length - 1].label}` : 'Summe'; } });
    // Perioden-Spalten: Zeiträume (Vergleichs-BWA) bzw. Jahressumme (Monatsübersicht)
    let pcols = cols.map((c, i) => ({ ...c, i })).filter(c => c.type === 'range' || c.type === 'sum');
    if (!pcols.length) pcols = cols.map((c, i) => ({ ...c, i })).filter(c => c.type === 'month');
    const labels = pcols.map(c => c.label + (c.monate ? ` (${c.monate} Monate)` : ''));
    const out = {
      kind: 'DATEV-BWA (Einnahmen-Ausgaben-BWA)', bwa: true, sum: true, methode: 'euer', quelle: 'einer DATEV-BWA (Einnahmen-Ausgaben-BWA)',
      labels, used: labels.map(() => true),
      periods: pcols.map(c => ({ jahr: c.jahr || '', monate: c.monate || '', label: c.jahr && c.monate === 12 ? 'GJ ' + c.jahr : c.label })),
      rows: rows.map(r => ({ key: r.key, source: r.source, vals: pcols.map(c => r.colVals[c.i] ?? null) })),
      controls: Object.keys(CTRL).filter(k => ctrl[k]).map(k => ({ key: k, name: CTRL[k], vals: pcols.map(c => ctrl[k][c.i] ?? null) })),
      note: 'DATEV-BWA erkannt: Die Zeilen sind den Feldern der Einnahmenüberschussrechnung zugeordnet, die Spalten den Perioden. Prozent- und Einzelmonatsspalten des Vergleichs werden nicht übernommen. Die Abstimmung unten vergleicht die berechneten Summen mit den Summenzeilen der BWA.'
    };
    // Monatswerte (Jahresübersicht: alle Monatsspalten eines Jahres)
    if (months.length >= 2 && new Set(months.map(m => m.jahr)).size === 1 && pcols.length === 1 && pcols[0].type === 'sum') {
      const mi = cols.map((c, i) => ({ c, i })).filter(x => x.c.type === 'month');
      out.monthly = { labels: mi.map(x => x.c.label), rows: rows.map(r => mi.map(x => r.colVals[x.i] ?? 0)) };
      out.note += ' Zusätzlich werden die Monatswerte für den Monatsverlauf gespeichert.';
    }
    return out;
  }

  function templateRows(periods) {
    const ps = periods && periods.length ? periods : [{ label: 'GJ', jahr: '' }];
    const head = ['Schlüssel', 'Bezeichnung', 'Fundstelle', ...ps.map(p => p.label)];
    const rows = [head, ['jahr', 'Geschäftsjahr', '', ...ps.map(p => p.jahr || '')], ['methode', 'Gewinnermittlung: bilanz = Jahresabschluss nach HGB, euer = Einnahmenüberschussrechnung', '§§ 4 Abs. 1, 5 bzw. § 4 Abs. 3 EStG', ...ps.map(p => p.methode || 'bilanz')]];
    E.FIELDS.forEach(f => rows.push([f.key, f.label, f.ref, ...ps.map(p => (p[f.key] ?? (f.def ?? '')))]));
    return rows;
  }

  root.Importer = { readFile, parseCSV, rowsToPeriods, templateRows };
})(window);
