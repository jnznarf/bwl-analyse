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
    const lines = [];
    for (let pg = 1; pg <= doc.numPages; pg++) {
      const page = await doc.getPage(pg);
      const tc = await page.getTextContent();
      const byY = {};
      tc.items.forEach(it => { const y = Math.round(it.transform[5] / 3) * 3; (byY[y] = byY[y] || []).push({ x: it.transform[4], s: it.str }); });
      Object.keys(byY).sort((a, b) => b - a).forEach(y => {
        const parts = byY[y].sort((a, b) => a.x - b.x).map(p => p.s).filter(s => s.trim());
        if (parts.length) lines.push(parts);
      });
    }
    if (!lines.length) throw new Error('Die PDF enthält keinen auslesbaren Text (vermutlich ein Scan). Bitte Werte manuell erfassen oder eine CSV/Excel-Datei verwenden.');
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
    // Einheitliche Ausrichtung: Zeilen mit nur einem Wert gelten als aktuelle Periode (erste Spalte)
    const labels = nCols >= 2 ? ['Spalte 1 (meist Geschäftsjahr)', 'Spalte 2 (meist Vorjahr)'] : ['Spalte 1'];
    return { kind: 'PDF', labels, used: labels.map(() => true), rows, note: 'Automatisch aus PDF-Text erkannt. Zuordnung und Beträge bitte Zeile für Zeile prüfen – Tausender-Angaben (TEUR) werden nicht umgerechnet.' };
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
