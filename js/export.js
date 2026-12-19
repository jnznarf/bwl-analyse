/* Berichte & Präsentationen: ein gemeinsames Berichtsmodell → PDF, DOCX (Word/Pages), PPTX, XLSX (Excel/Numbers) */
(function (root) {
  'use strict';
  const E = root.Engine;
  const hex = c => String(c || '#000000').replace('#', '').toUpperCase();
  const today = () => new Date().toLocaleDateString('de-DE');
  const LV = { info: 'Information', hinweis: 'Hinweis', warnung: 'Warnung', kritisch: 'Kritisch' };

  /* ---------------- Diagramme als Bild ---------------- */
  function chartSpecs(company, results, sel, scope) {
    if (scope === 'zeitraum') return rangeSpecs(results);
    const L = results.map(r => r.period.label);
    const cur = results[sel];
    const css = getComputedStyle(document.documentElement);
    const S = [1, 2, 3, 4].map(i => css.getPropertyValue('--s' + i).trim() || ['#257de0', '#f47230', '#00b894', '#f2a600'][i - 1]);
    const bar = css.getPropertyValue('--dark2').trim() || '#3A3D3C';
    const d = cur.d, p = cur.period;
    const specs = [];
    // 1 Kapitalstruktur (100 %-Balken)
    const ak = [['Anlagevermögen', d.AV], ['Umlaufvermögen', d.UV], ['Übrige Aktiva', d.aktiva - d.AV - d.UV]];
    const pa = [['Eigenkapital', Math.max(0, d.EK)], ['Rückstellungen', d.RST], ['Verbindlichkeiten', d.VB], ['Übrige Passiva', d.passiva - d.EK - d.RST - d.VB]];
    const isB = d.mode === 'bilanz', allB = results.every(r => r.d.mode === 'bilanz');
    const stack = (id, title, cat, parts, total) => ({
      id, title,
      config: {
        type: 'bar',
        data: { labels: [cat], datasets: parts.filter(x => Math.abs(x[1]) > 0.5).map((a, i) => ({ label: a[0], data: [a[1] / total * 100], backgroundColor: S[i], stack: 's', borderColor: '#fff', borderWidth: 2, borderRadius: 4, borderSkipped: false, maxBarThickness: 90 })) },
        options: { indexAxis: 'y', scales: { x: { stacked: true, max: 100, ticks: { callback: v => v + ' %' } }, y: { stacked: true } }, plugins: { tooltip: { callbacks: { label: c => `${c.dataset.label}: ${c.parsed.x.toFixed(1).replace('.', ',')} %` } } } }
      }
    });
    if (isB && d.aktiva > 0) specs.push(stack('verm', `Vermögensstruktur ${p.label} (Anteil an der Bilanzsumme)`, 'Aktiva', ak, d.aktiva));
    if (isB && d.passiva > 0 && d.EK >= 0) specs.push(stack('kap', `Kapitalstruktur ${p.label} (Anteil an der Bilanzsumme)`, 'Passiva', pa, d.passiva));
    // 2 Liquiditätsgrade
    const lq = ['liq1', 'liq2', 'liq3'];
    if (isB && lq.some(id => cur.k[id].value !== null)) specs.push({
      unit: 'pct', id: 'liq', title: `Liquiditätsgrade ${p.label} (Regelwerte: 2. Grad ≥ 100 %, 3. Grad ≥ 200 %)`,
      config: { type: 'bar', data: { labels: ['1. Grades', '2. Grades', '3. Grades'], datasets: [{ label: 'Liquidität', data: lq.map(id => cur.k[id].value === null ? null : cur.k[id].value * 100), backgroundColor: bar, borderRadius: 4, maxBarThickness: 64 }] },
        options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => c.parsed.y.toFixed(1).replace('.', ',') + ' %' } } }, scales: { y: { beginAtZero: true, suggestedMax: 220, ticks: { callback: v => v + ' %' } } } }, refLines: [100, 200] }
    });
    // 3 Aufwandsstruktur
    let aq = isB ? [['maq', 'Material'], ['paq', 'Personal'], ['abq', 'Abschreibungen'], ['sbaq', 'Sonstige betriebl. Aufw.']]
      : [['e_wq', 'Material/Fremdleistungen'], ['paq', 'Personal'], ['e_rq', 'Raumkosten'], ['e_vq', 'Steuern/Vers./Beiträge'], ['e_kq', 'Fahrzeugkosten'], ['e_werbq', 'Werbe-/Reisekosten'], ['e_iq', 'Instandhaltung'], ['abq', 'Abschreibungen'], ['e_sq', 'Verschiedene Kosten']];
    if (!isB) aq = aq.filter(a => cur.k[a[0]].value !== null && Math.abs(cur.k[a[0]].value) >= 0.0005);
    if (aq.some(a => cur.k[a[0]].value !== null)) specs.push({ unit: 'pct',
      id: 'aufwand', title: isB ? `Aufwandsquoten ${p.label} (Anteil an der Gesamtleistung)` : `Kostenquoten ${p.label} (Anteil an der Summe der Erlöse ohne USt)`,
      config: { type: 'bar', data: { labels: aq.map(a => a[1]), datasets: [{ label: 'Quote', data: aq.map(a => cur.k[a[0]].value === null ? null : cur.k[a[0]].value * 100), backgroundColor: bar, borderRadius: 4, maxBarThickness: 48 }] },
        options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => c.parsed.x.toFixed(1).replace('.', ',') + ' %' } } }, scales: { x: { beginAtZero: true, ticks: { callback: v => v + ' %' } } } } }
    });
    // 4 Entwicklung Umsatz/Ergebnis (nur bei mehreren Perioden; gleiche Einheit € → eine Achse)
    if (results.length > 1) {
      specs.push({ unit: 'eur', id: 'umsatz', title: allB ? 'Umsatzerlöse im Zeitverlauf' : 'Umsatzerlöse bzw. Summe der Erlöse (ohne USt) im Zeitverlauf', config: { type: 'bar', data: { labels: L, datasets: [{ label: allB ? 'Umsatzerlöse' : 'Umsatz/Betriebseinnahmen', data: results.map(r => r.d.UMS), backgroundColor: bar, borderRadius: 4, maxBarThickness: 64 }] }, options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => E.fmtEUR(c.parsed.y) } } }, scales: { y: { beginAtZero: true, ticks: { callback: v => (v / 1000).toLocaleString('de-DE') + ' T€' } } } } } });
      specs.push({ unit: 'eur', id: 'ergebnis', title: allB ? 'Jahresergebnis und EBIT im Zeitverlauf' : 'Jahresergebnis bzw. Gewinn im Zeitverlauf', config: { type: 'line', data: { labels: L, datasets: [
        { label: allB ? 'Jahresergebnis' : 'Ergebnis/Gewinn', data: results.map(r => r.k.jue.value), borderColor: S[0], backgroundColor: S[0], borderWidth: 2, pointRadius: 4 },
        ...(allB ? [{ label: 'EBIT', data: results.map(r => r.k.ebit.value), borderColor: S[1], backgroundColor: S[1], borderWidth: 2, pointRadius: 4 }] : [])] },
        options: { interaction: { mode: 'index', intersect: false }, plugins: { tooltip: { callbacks: { label: c => c.dataset.label + ': ' + E.fmtEUR(c.parsed.y) } } }, scales: { y: { ticks: { callback: v => (v / 1000).toLocaleString('de-DE') + ' T€' } } } } } });
      if (allB) specs.push({ unit: 'pct', id: 'quoten', title: 'Eigenkapitalquote im Zeitverlauf', config: { type: 'line', data: { labels: L, datasets: [{ label: 'Eigenkapitalquote', data: results.map(r => r.k.ekq.value === null ? null : r.k.ekq.value * 100), borderColor: S[0], backgroundColor: S[0], borderWidth: 2, pointRadius: 4 }] }, options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => c.parsed.y.toFixed(1).replace('.', ',') + ' %' } } }, scales: { y: { ticks: { callback: v => v + ' %' } } } } } });
    }
    // Monatsverlauf (aus BWA-Jahresübersicht)
    const mo = E.monthly(p);
    if (mo) specs.push({ unit: 'eur', id: 'monat', title: `Monatsverlauf ${p.label}: Erlöse, Kosten und Überschuss`, config: { type: 'line', data: { labels: mo.rows.map(r => r.label.replace(/\/\d{4}$/, '')), datasets: [
      { label: 'Summe der Erlöse', data: mo.rows.map(r => r.ERL), borderColor: S[0], backgroundColor: S[0], borderWidth: 2, pointRadius: 4 },
      { label: 'Summe der Kosten', data: mo.rows.map(r => r.KOST), borderColor: S[1], backgroundColor: S[1], borderWidth: 2, pointRadius: 4 },
      { label: 'Überschuss (Einnahmen − Ausgaben)', data: mo.rows.map(r => r.JUE), borderColor: S[2], backgroundColor: S[2], borderWidth: 2, pointRadius: 4 }] },
      options: { interaction: { mode: 'index', intersect: false }, plugins: { tooltip: { callbacks: { label: c => c.dataset.label + ': ' + E.fmtEUR(c.parsed.y) } } }, scales: { y: { ticks: { callback: v => (v / 1000).toLocaleString('de-DE') + ' T€' } } } } } });
    return specs;
  }

  /* Diagramme für die Zeitraum-Analyse (Mehrjahresvergleich) */
  function rangeSpecs(results) {
    const css = getComputedStyle(document.documentElement);
    const S = [1, 2, 3, 4].map(i => css.getPropertyValue('--s' + i).trim() || ['#257de0', '#f47230', '#00b894', '#f2a600'][i - 1]);
    const L = results.map(r => r.period.label);
    const my = E.multiYear(results);
    const eurAxis = { ticks: { callback: v => (v / 1000).toLocaleString('de-DE') + ' T€' } };
    const tipE = { callbacks: { label: c => c.dataset.label + ': ' + E.fmtEUR(c.parsed[c.chart.options.indexAxis === 'y' ? 'x' : 'y']) } };
    const specs = [];
    const bars = (label, data, i) => ({ label, data, backgroundColor: S[i], borderColor: '#fff', borderWidth: 2, borderRadius: 4, borderSkipped: false, maxBarThickness: 56 });
    if (my && my.allE) {
      specs.push({ unit: 'eur', id: 'z_erl', title: `Erlöse, Kosten und Überschuss ${my.from} bis ${my.to}`, config: { type: 'bar', data: { labels: L, datasets: [bars('Summe der Erlöse (ohne USt)', results.map(r => r.d.ERL), 0), bars('Summe der Kosten', results.map(r => r.d.KOST), 1), bars('Überschuss/Gewinn (berechnet)', results.map(r => r.d.JUE), 2)] }, options: { plugins: { tooltip: tipE }, scales: { y: Object.assign({ beginAtZero: true }, eurAxis) } } } });
      const lines = my.rows.filter(r => E.EUER_KOSTEN.includes(r.id));
      const yi = results.map((r, i) => i).slice(-4);
      specs.push({ unit: 'eur', id: 'z_kost', tall: 560, title: `Kosten nach Kostenarten ${results[yi[0]].period.label} bis ${my.to}`, config: { type: 'bar', data: { labels: lines.map(r => r.name), datasets: yi.map((i, j) => bars(L[i], lines.map(r => r.vals[i]), j)) }, options: { indexAxis: 'y', plugins: { tooltip: tipE }, scales: { x: eurAxis } } } });
      const q = [['ur', 'Umsatzrentabilität'], ['e_kostq', 'Kostenquote'], ['paq', 'Personalaufwandsquote']];
      specs.push({ unit: 'pct', id: 'z_quote', title: `Umsatzrentabilität, Kosten- und Personalaufwandsquote ${my.from} bis ${my.to}`, config: { type: 'line', data: { labels: L, datasets: q.map((x, i) => ({ label: x[1], data: results.map(r => r.k[x[0]].value === null ? null : r.k[x[0]].value * 100), borderColor: S[i], backgroundColor: S[i], borderWidth: 2, pointRadius: 4 })) }, options: { interaction: { mode: 'index', intersect: false }, plugins: { tooltip: { callbacks: { label: c => c.dataset.label + ': ' + c.parsed.y.toFixed(1).replace('.', ',') + ' %' } } }, scales: { y: { beginAtZero: true, ticks: { callback: v => v + ' %' } } } } } });
      return specs;
    }
    // Bilanzierende Unternehmen: Zeitreihen
    return chartSpecs(null, results, results.length - 1, 'jahr').filter(sp => ['umsatz', 'ergebnis', 'quoten'].includes(sp.id));
  }

  const refLinePlugin = {
    id: 'refLines',
    afterDatasetsDraw(chart, args, opts) {
      const lines = chart.config._config.refLines || chart.config.refLines; if (!lines) return;
      const { ctx, chartArea: a, scales: { y } } = chart;
      ctx.save(); ctx.strokeStyle = '#646D69'; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.5;
      lines.forEach(v => { const py = y.getPixelForValue(v); if (py >= a.top && py <= a.bottom) { ctx.beginPath(); ctx.moveTo(a.left, py); ctx.lineTo(a.right, py); ctx.stroke(); ctx.fillStyle = '#646D69'; ctx.font = '12px sans-serif'; ctx.textAlign = 'left'; ctx.fillText('Regel ' + v + ' %', a.left + 4, py - 5); } });
      ctx.restore();
    }
  };

  function baseOptions(o, forExport) {
    const txt = forExport ? '#262626' : getComputedStyle(document.body).color;
    const grid = forExport ? '#E6E6E6' : 'rgba(127,127,127,.18)';
    o = o || {};
    o.responsive = !forExport; o.maintainAspectRatio = false; o.animation = forExport ? false : o.animation;
    o.plugins = o.plugins || {};
    o.plugins.legend = Object.assign({ position: 'bottom', labels: { color: txt, boxWidth: 12, boxHeight: 12, usePointStyle: true, pointStyle: 'rectRounded' } }, o.plugins.legend || {});
    o.scales = o.scales || {};
    Object.values(o.scales).forEach(s => { s.ticks = Object.assign({ color: txt }, s.ticks || {}); s.grid = { color: grid }; s.border = { display: false }; });
    return o;
  }

  function renderChart(canvas, spec, forExport) {
    const cfg = JSON.parse(JSON.stringify(spec.config, (k, v) => typeof v === 'function' ? undefined : v));
    // Funktionen (Callbacks) wieder übernehmen
    const copyFns = (src, dst) => { if (!src || typeof src !== 'object') return; Object.keys(src).forEach(k => { if (typeof src[k] === 'function') dst[k] = src[k]; else if (src[k] && typeof src[k] === 'object' && dst[k]) copyFns(src[k], dst[k]); }); };
    copyFns(spec.config, cfg);
    cfg.options = baseOptions(cfg.options, forExport);
    cfg.refLines = spec.config.refLines;
    cfg.plugins = [refLinePlugin];
    if (forExport) cfg.plugins.push({ id: 'bg', beforeDraw: c => { const x = c.ctx; x.save(); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.restore(); } });
    return new root.Chart(canvas, cfg);
  }

  async function chartImages(company, results, sel, scope) {
    const out = [];
    for (const spec of chartSpecs(company, results, sel, scope)) {
      const H = spec.tall ? 1250 : 800;
      const cv = document.createElement('canvas'); cv.width = 1600; cv.height = H;
      cv.style.cssText = `position:fixed;left:-99999px;top:0;width:1600px;height:${H}px`;
      document.body.appendChild(cv);
      root.Chart.defaults.font.size = 22;
      const ch = renderChart(cv, spec, true);
      ch.resize(1600, H); ch.update('none');
      out.push({ title: spec.title, data: cv.toDataURL('image/png'), w: 1600, h: H });
      ch.destroy(); cv.remove();
      root.Chart.defaults.font.size = 12;
    }
    return out;
  }

  /* ---------------- Berichtsmodell ---------------- */
  // Berichtsumfang: 'jahr' = gewähltes Jahr mit Vorjahresvergleich, 'zeitraum' = alle Perioden (Mehrjahresanalyse)
  function scoped(results, sel, scope) {
    if (scope === 'zeitraum') return { results, sel: results.length - 1 };
    const a = Math.max(0, sel - 1);
    return { results: results.slice(a, sel + 1), sel: sel - a };
  }
  const sg = v => v > 0 ? '+' : v < 0 ? '−' : '';
  const absE = v => E.fmtEUR(Math.abs(v));
  function multiTable(my) {
    const head = ['Position', ...my.years, 'Veränderung zum Vorjahr', 'Veränderung im Zeitraum', 'Ø je Jahr', 'Ø jährl. Wachstum'];
    const rows = [];
    let g = null;
    my.rows.forEach(r => {
      if (r.group !== g) { g = r.group; rows.push({ group: g }); }
      const f = v => v === null || v === undefined ? '–' : r.unit === 'pct' ? E.pct(v) : E.fmtEUR(v);
      const d = (v, p) => v === null || v === undefined ? '–' : r.unit === 'pct' ? `${sg(v)}${(Math.abs(v) * 100).toFixed(1).replace('.', ',')} Pp.` : `${sg(v)}${absE(v)}${p !== null && p !== undefined ? ` (${sg(p)}${E.pct(Math.abs(p))})` : ''}`;
      rows.push({ strong: r.strong, cells: [r.name, ...r.vals.map(f), d(r.dPrev, r.dPrevPct), d(r.dAll, r.dAllPct), f(r.avg), r.cagr === null || r.cagr === undefined ? '–' : E.pct(r.cagr)] });
    });
    return { head, rows };
  }

  function buildModel(state, company, results, sel, kind, scope) {
    scope = scope === 'zeitraum' && results.length > 1 ? 'zeitraum' : 'jahr';
    ({ results, sel } = scoped(results, sel, scope));
    const L = state.settings.layout;
    const cur = results[sel];
    const per = results.map(r => r.period.label);
    const model = { L, company, cur, results, per, kind, scope, date: today(), sections: [] };
    const range = `${per[0]} bis ${per[per.length - 1]}`;
    model.periodLabel = scope === 'zeitraum' ? range : cur.period.label;
    model.title = scope === 'zeitraum' ? (kind === 'praesentation' ? 'Mehrjahresanalyse' : 'Bericht zur Mehrjahresanalyse') : (kind === 'praesentation' ? 'Betriebswirtschaftliche Auswertung' : 'Bericht zur betriebswirtschaftlichen Auswertung');
    const modes = [...new Set(results.map(r => r.d.mode))];
    const mtxt = modes.length > 1 ? 'Jahresabschluss (HGB) und Einnahmenüberschussrechnung' : modes[0] === 'euer' ? 'Einnahmenüberschussrechnung' : 'Jahresabschluss (HGB)';
    const quelle = [...new Set(results.map(r => r.period.quelle).filter(Boolean))];
    model.subtitle = `${company.name} · ${company.rechtsform || ''} · ${scope === 'zeitraum' ? 'Zeitraum ' + range + ` (${results.length} Perioden)` : 'Berichtsperiode ' + cur.period.label + (results.length > 1 ? ' mit Vorjahresvergleich' : '')} · ${mtxt}${quelle.length ? ' · Datengrundlage: vorläufige BWA' : ''}`;
    model.mode = cur.d.mode;

    // Zusammenfassung
    model.my = scope === 'zeitraum' ? E.multiYear(results) : null;
    if (model.my) {
      const R = id => model.my.rows.find(r => r.id === id);
      const e = model.my.allE;
      const erl = R(e ? 'ERL' : 'gl'), jue = R(e ? 'JUE' : 'jue');
      model.summary = [
        [e ? `Summe der Erlöse ${per[per.length - 1]}` : `Gesamtleistung ${per[per.length - 1]}`, erl ? E.fmtEUR(erl.vals[erl.vals.length - 1]) : 'n. e.'],
        ['Veränderung der Erlöse im Zeitraum', erl && erl.dAllPct !== null ? `${sg(erl.dAllPct)}${E.pct(Math.abs(erl.dAllPct))}` : 'n. e.'],
        ['Ø jährliche Wachstumsrate der Erlöse', erl && erl.cagr !== null ? E.pct(erl.cagr) : 'n. e.'],
        [e ? 'Überschuss/Gewinn im Zeitraum gesamt' : 'Jahresergebnisse im Zeitraum gesamt', jue && jue.sum !== null ? E.fmtEUR(jue.sum) : 'n. e.'],
        [e ? 'Ø Überschuss/Gewinn je Jahr' : 'Ø Jahresergebnis je Jahr', jue && jue.avg !== null ? E.fmtEUR(jue.avg) : 'n. e.'],
        [`Rechtliche Prüfpunkte (alle Jahre)`, (() => { const all = results.flatMap(r => r.checks); const k = all.filter(c => c.level === 'kritisch').length, w = all.filter(c => c.level === 'warnung').length; return k || w ? `${k} kritisch, ${w} Warnung(en)` : 'keine kritischen Punkte'; })()]
      ];
      model.findings = model.my.findings;
      model.multi = multiTable(model.my);
    } else {
      model.summary = cur.summary.map(x => [x[0], x[1]]);
      model.findings = [];
      if (results.length > 1) {
        const pv = results[sel - 1];
        const ch = (name, a, b) => model.findings.push(`${name}: ${E.fmtEUR(a)} (${pv.period.label}) → ${E.fmtEUR(b)} (${cur.period.label}), ${sg(b - a)}${absE(b - a)}${a ? ` bzw. ${sg(b - a)}${E.pct(Math.abs((b - a) / a))}` : ''}.`);
        if (cur.d.mode === pv.d.mode) {
          ch(cur.d.mode === 'euer' ? 'Summe der Erlöse' : 'Umsatzerlöse', pv.d.UMS, cur.d.UMS);
          if (cur.d.mode === 'euer') ch('Summe der Kosten', pv.d.KOST, cur.d.KOST);
          ch(cur.d.mode === 'euer' ? 'Überschuss/Gewinn' : 'Jahresergebnis', pv.d.JUE, cur.d.JUE);
        }
      }
    }
    // Monatswerte
    const mo = scope === 'jahr' ? E.monthly(cur.period) : null;
    model.monthly = mo ? { head: ['Monat', 'Summe der Erlöse', 'Summe der Kosten', 'Erlöse abzgl. Kosten', 'Überschuss (Einnahmen − Ausgaben)', 'Überschuss kumuliert'], rows: [...mo.rows.map(r => [r.label, E.fmtEUR(r.ERL), E.fmtEUR(r.KOST), E.fmtEUR(r.ERGK), E.fmtEUR(r.JUE), E.fmtEUR(r.CUM)]), ['Summe', E.fmtEUR(mo.total.ERL), E.fmtEUR(mo.total.KOST), E.fmtEUR(mo.total.ERGK), E.fmtEUR(mo.total.JUE), '']], diff: mo.diff } : null;

    // Eingabedaten
    const inRows = [];
    E.GROUPS.forEach(g => {
      const fs = E.FIELDS.filter(f => f.group === g.id && results.some(r => r.period[f.key] !== undefined && r.period[f.key] !== '' && r.period[f.key] !== null));
      if (!fs.length) return;
      inRows.push({ group: g.title });
      fs.forEach(f => inRows.push({ label: f.label, ref: f.ref, vals: results.map(r => { const v = r.period[f.key]; return v === undefined || v === '' || v === null ? '–' : (f.key === 'monate' || f.key === 'mitarbeiter' ? String(v).replace('.', ',') : E.fmtEUR(+v)); }) }));
    });
    inRows.push({ group: 'Kontrollsummen' });
    const bil = r => r.d.mode === 'bilanz', eu = r => r.d.mode === 'euer';
    if (results.some(bil)) {
      inRows.push({ label: 'Summe Aktiva', ref: '', vals: results.map(r => bil(r) ? E.fmtEUR(r.d.aktiva) : '–') });
      inRows.push({ label: 'Summe Passiva', ref: '', vals: results.map(r => bil(r) ? E.fmtEUR(r.d.passiva) : '–') });
    }
    if (results.some(eu)) {
      inRows.push({ label: 'Betriebseinnahmen inkl. USt und Wertabgaben', ref: '', vals: results.map(r => eu(r) ? E.fmtEUR(r.d.EIN) : '–') });
      inRows.push({ label: 'Betriebsausgaben', ref: '', vals: results.map(r => eu(r) ? E.fmtEUR(r.d.AUS) : '–') });
      inRows.push({ label: 'Gewinn/Verlust (berechnet)', ref: '§ 4 Abs. 3 EStG', vals: results.map(r => eu(r) ? E.fmtEUR(r.d.JUE) : '–') });
    }
    inRows.push({ label: 'Gewinnermittlung', ref: '', vals: results.map(r => eu(r) ? 'EÜR' : 'Bilanz') });
    model.input = inRows;

    // Kennzahlen
    const list = E.kpiList(results);
    const cats = [...new Set(list.map(k => k.cat))];
    model.kpis = cats.map(c => ({ cat: c, rows: list.filter(k => k.cat === c).map(k => ({ name: k.name, formula: k.formula, note: k.note || '', vals: results.map(r => E.fmtKPI(k, r.k[k.id].value)) })) }));

    // Regeln
    model.rules = cur.d.mode === 'euer' ? [] : E.KPIS.filter(k => k.rule).map(k => ({ name: k.name, rule: k.rule.text, value: E.fmtKPI(k, cur.k[k.id].value), ok: cur.k[k.id].value === null ? null : cur.k[k.id].ruleOk }));

    const grp = scope === 'zeitraum' ? results : [cur];
    model.checkGroups = grp.map(r => ({ label: r.period.label, checks: r.checks }));
    model.taxes = grp.map(r => ({ label: r.period.label, tax: r.tax }));
    model.checks = cur.checks; model.tax = cur.tax;
    model.suggestions = scope === 'zeitraum' ? [...model.my.suggestions, ...cur.suggestions.filter(x => !model.my.suggestions.some(y => y.kpi === x.kpi))] : cur.suggestions;
    model.method = [
      'Datengrundlage: vom Anwender erfasste bzw. importierte Werte, gegliedert nach § 266 HGB (Bilanz) und § 275 Abs. 2 HGB (GuV, Gesamtkostenverfahren). Die App prüft die Daten nicht auf Richtigkeit gegenüber Buchführung oder Abschluss.',
      'Kennzahlen sind betriebswirtschaftliche Definitionen und gesetzlich nicht definiert. Für jede Kennzahl ist die verwendete Formel angegeben; andere Quellen verwenden teils abweichende Definitionen.',
      E.RULE_SOURCE,
      'Rechtliche Prüfpunkte nennen die Fundstelle. Sie sind Indikatoren aus den erfassten Zahlen und ersetzen keine rechtliche oder steuerliche Prüfung im Einzelfall (vgl. §§ 2, 3 StBerG, § 3 RDG).',
      `Schwellenwerte und Steuersätze: Rechtsstand ${E.RECHTSSTAND}. §§ 267, 267a HGB i. d. F. ab 17.04.2024; § 141 AO i. d. F. des Wachstumschancengesetzes; § 23 Abs. 1 KStG i. d. F. des Gesetzes für ein steuerliches Investitionssofortprogramm (BGBl. 2025 I Nr. 161).`,
      'Einnahmenüberschussrechnung (§ 4 Abs. 3 EStG): Kennzahlen beruhen auf Zahlungsgrößen (Zufluss-/Abflussprinzip, § 11 EStG); Bilanzkennzahlen und Finanzierungsregeln sind nicht ermittelbar. Quoten beziehen sich auf die Summe der Erlöse ohne Umsatzsteuer (entspricht „% Ges.-Erlöse“ der DATEV-BWA).',
      ...(quelle.length ? ['Datengrundlage teilweise oder vollständig: betriebswirtschaftliche Auswertung (BWA). Eine BWA ist vorläufig und gesetzlich nicht geregelt; maßgeblich für die Besteuerung ist die abschließende Gewinnermittlung.'] : []),
      ...(model.my ? E.MULTI_METHOD : []),
      'Gewerbesteuerliche Einordnung (Gewerbebetrieb, freier Beruf, Befreiung nach § 3 GewStG, Land- und Forstwirtschaft) beruht auf der Angabe des Anwenders und wird von der App nicht geprüft.',
      '„n. e.“ = nicht ermittelbar (fehlende Daten oder Division durch null bzw. nicht sinnvoller Wertebereich).'
    ];
    return model;
  }

  /* ---------------- Ausgabe (Download bzw. Teilen auf iPhone/iPad) ---------------- */
  async function deliver(blob, filename, appHint) {
    const file = new File([blob], filename, { type: blob.type });
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (ios && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: filename }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'aborted'; }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return 'downloaded';
  }
  const safeName = t => String(t || '').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss').replace(/[^A-Za-z0-9-]+/g, '_').replace(/^_+|_+$/g, '');
  const fileBase = (company, cur) => `BWL-Auswertung_${safeName(company.name) || 'Unternehmen'}_${safeName(cur.period.label)}`;

  async function dataUrlToBytes(u) { return new Uint8Array(await (await fetch(u)).arrayBuffer()); }
  function imgSize(dataUrl) { return new Promise(res => { const i = new Image(); i.onload = () => res({ w: i.naturalWidth, h: i.naturalHeight }); i.src = dataUrl; }); }
  async function logoData(L) {
    if (L.logo) return L.logo;
    const b = await (await fetch('assets/logo.png')).blob();
    return new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });
  }

  /* ================= PDF ================= */
  async function toPDF(m, charts) {
    await root.loadScript('vendor/jspdf.umd.min.js');
    await root.loadScript('vendor/jspdf.plugin.autotable.min.js');
    const { jsPDF } = root.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    // Carlito (SIL Open Font License, metrisch kompatibel zu Calibri) einbetten – enthält auch ≥, ≤, €
    const FONT = 'Carlito';
    const b64 = async u => { const b = new Uint8Array(await (await fetch(u)).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
    doc.addFileToVFS('Carlito-Regular.ttf', await b64('vendor/fonts/Carlito-Regular.ttf')); doc.addFont('Carlito-Regular.ttf', FONT, 'normal');
    doc.addFileToVFS('Carlito-Bold.ttf', await b64('vendor/fonts/Carlito-Bold.ttf')); doc.addFont('Carlito-Bold.ttf', FONT, 'bold');
    const W = 210, M = 18;
    const L = m.L, logo = await logoData(L), ls = await imgSize(logo);
    const rgb = h => { h = hex(h); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; };
    const brand = rgb(L.primary), dark = rgb(L.dark);
    let y = 0;
    const header = () => { y = 32; }; // Kopf (Logo + Linie) wird am Ende auf allen Folgeseiten gezeichnet
    const newPage = () => { doc.addPage(); header(); };
    const need = h => { if (y + h > 297 - 22) newPage(); };
    const h1 = t => { need(16); doc.setFont(FONT, 'bold'); doc.setFontSize(16); doc.setTextColor(...dark); doc.text(t, M, y); y += 8; };
    const h2 = t => { need(12); doc.setFont(FONT, 'bold'); doc.setFontSize(12); doc.setTextColor(...dark); doc.text(t, M, y); y += 6; };
    const para = (t, size = 10, color = [38, 38, 38]) => { doc.setFont(FONT, 'normal'); doc.setFontSize(size); doc.setTextColor(...color); const lines = doc.splitTextToSize(t, W - 2 * M); lines.forEach(l => { need(size * 0.45); doc.text(l, M, y); y += size * 0.45; }); y += 2; };
    const table = (head, body, opts = {}) => {
      doc.autoTable(Object.assign({ head: [head], body, startY: y, margin: { left: M, right: M, top: 32, bottom: 22 }, styles: { font: FONT, fontSize: 8.5, cellPadding: 1.6, textColor: [38, 38, 38], lineColor: [226, 227, 227], lineWidth: 0.1 }, headStyles: { fillColor: dark, textColor: 255, fontStyle: 'bold' }, alternateRowStyles: { fillColor: [247, 247, 247] }, didDrawPage: d => { if (d.pageNumber > 1 || doc.internal.getNumberOfPages() > 1) { /* Kopf bei Folgeseiten */ } } }, opts));
      y = doc.lastAutoTable.finalY + 6;
    };

    // Deckblatt
    const lh0 = Math.min(60, 120 * ls.h / ls.w), lw = lh0 * ls.w / ls.h; doc.addImage(logo, 'PNG', (W - lw) / 2, 38, lw, lh0, 'logo', 'FAST');
    doc.setFillColor(...brand); doc.rect(M, 110, 4, 34, 'F');
    doc.setFont(FONT, 'bold'); doc.setFontSize(22); doc.setTextColor(...dark);
    doc.text(doc.splitTextToSize(m.title, W - 2 * M - 10), M + 10, 120);
    doc.setFont(FONT, 'normal'); doc.setFontSize(13); doc.setTextColor(100, 109, 105);
    doc.text(doc.splitTextToSize(m.subtitle, W - 2 * M - 10), M + 10, 138);
    doc.setFontSize(10);
    doc.text([`Erstellt am ${m.date}${L.author ? ' von ' + L.author : ''}`, L.firm || ''].filter(Boolean), M + 10, 160);
    newPage();

    h1('Zusammenfassung');
    table(['Kennzahl', 'Wert'], m.summary, { columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } } });
    para('Ergebnisse beruhen ausschließlich auf den erfassten Daten. Faustregeln sind keine Rechtsnormen; rechtliche Prüfpunkte sind Indikatoren und ersetzen keine Prüfung durch Rechtsanwalt oder Steuerberater.', 8.5, [95, 99, 97]);
    if (m.findings.length) { h2('Wesentliche Entwicklungen'); m.findings.forEach(t => para('• ' + t, 9.5)); }
    if (m.multi) {
      newPage(); h1('Mehrjahresvergleich ' + m.periodLabel);
      const nc = m.multi.head.length;
      table(m.multi.head, m.multi.rows.map(r => r.group ? [{ content: r.group, colSpan: nc, styles: { fillColor: [242, 242, 242], fontStyle: 'bold' } }] : r.cells.map(c => ({ content: c, styles: r.strong ? { fontStyle: 'bold' } : {} }))), { styles: { font: FONT, fontSize: 7, cellPadding: 1.2, textColor: [38, 38, 38], lineColor: [226, 227, 227], lineWidth: 0.1 }, columnStyles: Object.assign({ 0: { cellWidth: 36 } }, Object.fromEntries(m.multi.head.slice(1).map((_, i) => [i + 1, { halign: 'right' }]))) });
      E.MULTI_METHOD.forEach(t => para('• ' + t, 8, [95, 99, 97]));
    }

    newPage(); h1('Kennzahlen');
    m.kpis.forEach(c => {
      h2(c.cat);
      table(['Kennzahl', ...m.per, 'Formel'], c.rows.map(r => [r.name, ...r.vals, r.formula + (r.note ? ' – ' + r.note : '')]), { columnStyles: Object.assign({ 0: { cellWidth: 38, fontStyle: 'bold' }, [m.per.length + 1]: { cellWidth: 70, fontSize: 7, textColor: [95, 99, 97] } }, Object.fromEntries(m.per.map((_, i) => [i + 1, { halign: 'right' }]))) });
    });

    if (charts.length) {
      newPage(); h1('Grafische Auswertung');
      charts.forEach(c => { const w = W - 2 * M, h = w * c.h / c.w; need(h + 12); h2(c.title); doc.addImage(c.data, 'PNG', M, y, w, h, 'chart' + charts.indexOf(c), 'FAST'); y += h + 8; });
    }
    if (m.monthly) {
      newPage(); h1('Monatsverlauf ' + m.cur.period.label);
      table(m.monthly.head, m.monthly.rows, { columnStyles: Object.fromEntries([1, 2, 3, 4, 5].map(i => [i, { halign: 'right' }])), didParseCell: d => { if (d.section === 'body' && d.row.index === m.monthly.rows.length - 1) d.cell.styles.fontStyle = 'bold'; } });
      para('Überschuss = Betriebseinnahmen − Betriebsausgaben des Monats (inkl. Umsatzsteuer-Zahlungen und Zu-/Abflusskorrekturen, wie in der BWA). Monatswerte schwanken durch Zahlungszeitpunkte.', 8.5, [95, 99, 97]);
      if (m.monthly.diff) para('Achtung: Die Summe der Monatswerte weicht vom Jahreswert der Periode ab.', 9, [176, 42, 43]);
    }

    newPage(); h1('Bewertung nach Finanzierungs- und Liquiditätsregeln');
    para(E.RULE_SOURCE + (m.scope === 'zeitraum' ? ` Bewertet wird das letzte Jahr des Zeitraums (${m.cur.period.label}).` : ''), 8.5, [95, 99, 97]);
    if (!m.rules.length) para('Nicht anwendbar: Für eine Einnahmenüberschussrechnung liegen keine Bilanzdaten vor; Finanzierungs- und Liquiditätsregeln setzen eine Bilanz voraus.', 9); else table(['Kennzahl', 'Regel', 'Wert', 'Ergebnis'], m.rules.map(r => [r.name, r.rule, r.value, r.ok === null ? 'n. e.' : r.ok ? 'eingehalten' : 'nicht eingehalten']), { columnStyles: { 2: { halign: 'right' } }, didParseCell: d => { if (d.section === 'body' && d.column.index === 3) { d.cell.styles.fontStyle = 'bold'; d.cell.styles.textColor = d.cell.raw === 'eingehalten' ? [8, 122, 26] : d.cell.raw === 'nicht eingehalten' ? [176, 42, 43] : [95, 99, 97]; } } });

    h1('Rechtliche Prüfpunkte');
    m.checkGroups.forEach(g => {
      if (m.checkGroups.length > 1) h2(g.label);
      table(['Stufe', 'Prüfpunkt', 'Feststellung', 'Fundstelle'], g.checks.map(c => [LV[c.level], c.title, c.text, c.ref]), { didParseCell: d => { if (d.section === 'body' && g.checks[d.row.index] && g.checks[d.row.index].unverified) d.cell.styles.fillColor = [255, 242, 153]; }, columnStyles: { 0: { cellWidth: 20 }, 1: { cellWidth: 32, fontStyle: 'bold' }, 3: { cellWidth: 32 } } });
    });

    h1('Steuerlicher Überschlag (vereinfacht)');
    m.taxes.forEach((g, gi) => {
      if (m.taxes.length > 1) h2(g.label);
      const t = g.tax;
      if (t.available) {
        table(['Schritt', 'Betrag', 'Fundstelle'], t.steps.map(s => [s[0], E.fmtEUR(s[1]), s[2]]), { columnStyles: { 1: { halign: 'right' }, 2: { cellWidth: 40 } } });
        if (t.gebucht !== null) para(`Im Abschluss gebuchte Steuern vom Einkommen und vom Ertrag: ${E.fmtEUR(t.gebucht)}.`, 9);
        if (gi === m.taxes.length - 1) t.limits.forEach(x => para('• ' + x, 8.5, [95, 99, 97]));
      } else para('Nicht berechnet: ' + t.reason, 9);
    });

    h1('Optimierungsansätze');
    if (m.suggestions.length) table(['Bereich', 'Feststellung', 'Prüfansätze'], m.suggestions.map(s => [s.area, s.finding, s.actions.map(a => '• ' + a).join('\n')]), { columnStyles: { 0: { cellWidth: 26, fontStyle: 'bold' } } });
    else para('Aus den erfassten Daten ergeben sich keine Regelabweichungen oder negativen Entwicklungen, aus denen Prüfansätze abgeleitet werden.');
    para('Die Prüfansätze sind betriebswirtschaftliche Handlungsoptionen, die sich aus den oben genannten Feststellungen ergeben. Ihre Eignung hängt vom Einzelfall ab.', 8.5, [95, 99, 97]);

    newPage(); h1('Eingabedaten');
    table(['Position', ...m.per, 'Fundstelle'], m.input.map(r => r.group ? [{ content: r.group, colSpan: m.per.length + 2, styles: { fillColor: [242, 242, 242], fontStyle: 'bold' } }] : [r.label, ...r.vals, r.ref]), { columnStyles: Object.assign({ [m.per.length + 1]: { cellWidth: 36, fontSize: 7, textColor: [95, 99, 97] } }, Object.fromEntries(m.per.map((_, i) => [i + 1, { halign: 'right' }]))) });

    h1('Methodik und Hinweise');
    m.method.forEach(t => para('• ' + t, 9));

    // Fußzeilen
    const n = doc.internal.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i); doc.setFont(FONT, 'normal'); doc.setFontSize(8); doc.setTextColor(100, 109, 105);
      doc.text(L.footer || L.firm || '', M, 287);
      doc.text(`Seite ${i} von ${n}`, W - M, 287, { align: 'right' });
    }
    // Kopf auf automatisch erzeugten Tabellen-Folgeseiten nachziehen
    for (let i = 2; i <= n; i++) {
      doc.setPage(i);
      const lwid = Math.min(55, 13 * ls.w / ls.h);
      doc.addImage(logo, 'PNG', W - M - lwid, 8, lwid, lwid * ls.h / ls.w, 'logo', 'FAST');
      doc.setDrawColor(...brand); doc.setLineWidth(0.8); doc.line(M, 24, W - M, 24);
    }
    return doc.output('blob');
  }

  /* ================= DOCX (Word / Pages) ================= */
  async function toDOCX(m, charts) {
    await root.loadScript('vendor/docx.umd.js');
    const D = root.docx, L = m.L;
    const font = L.font || 'Calibri';
    const logo = await logoData(L), ls = await imgSize(logo), logoBytes = await dataUrlToBytes(logo);
    const P = (text, o = {}) => new D.Paragraph({ spacing: { after: 120 }, ...o, children: [new D.TextRun({ text, font, size: o.size || 20, bold: o.bold, color: o.color })] });
    const H = (text, lvl) => new D.Paragraph({ heading: lvl === 1 ? D.HeadingLevel.HEADING_1 : D.HeadingLevel.HEADING_2, spacing: { before: 240, after: 120 }, children: [new D.TextRun({ text, font, bold: true, size: lvl === 1 ? 32 : 24, color: hex(L.dark) })] });
    const border = { style: D.BorderStyle.SINGLE, size: 4, color: 'E2E3E3' };
    const borders = { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border };
    const cell = (text, o = {}) => new D.TableCell({ shading: o.fill ? { fill: o.fill, type: D.ShadingType.CLEAR, color: 'auto' } : undefined, columnSpan: o.span, margins: { top: 50, bottom: 50, left: 90, right: 90 },
      children: String(text).split('\n').map(t => new D.Paragraph({ alignment: o.right ? D.AlignmentType.RIGHT : D.AlignmentType.LEFT, children: [new D.TextRun({ text: t, font, size: o.size || 17, bold: o.bold, color: o.color })] })) });
    const table = (head, rows, rightCols = []) => new D.Table({ width: { size: 100, type: D.WidthType.PERCENTAGE }, borders,
      rows: [new D.TableRow({ tableHeader: true, children: head.map(h => cell(h, { fill: hex(L.dark), color: 'FFFFFF', bold: true })) }),
        ...rows.map(r => new D.TableRow({ children: r.group ? [cell(r.group, { span: head.length, fill: 'F2F2F2', bold: true })] : r.map((c, i) => cell(c.t !== undefined ? c.t : c, { right: rightCols.includes(i), bold: c.b, color: c.c, size: c.s, fill: c.f })) }))] });

    const body = [];
    // Deckblatt
    body.push(new D.Paragraph({ alignment: D.AlignmentType.CENTER, spacing: { before: 1200, after: 600 }, children: [new D.ImageRun({ data: logoBytes, transformation: { width: Math.min(380, 230 * ls.w / ls.h), height: Math.min(380, 230 * ls.w / ls.h) * ls.h / ls.w } })] }));
    body.push(new D.Paragraph({ border: { left: { style: D.BorderStyle.SINGLE, size: 36, color: hex(L.primary), space: 12 } }, spacing: { after: 200 }, children: [new D.TextRun({ text: m.title, font, bold: true, size: 48, color: hex(L.dark) })] }));
    body.push(P(m.subtitle, { size: 26, color: '646D69' }));
    body.push(P(`Erstellt am ${m.date}${L.author ? ' von ' + L.author : ''}${L.firm ? ' · ' + L.firm : ''}`, { size: 20, color: '646D69' }));
    body.push(new D.Paragraph({ children: [new D.PageBreak()] }));

    body.push(H('Zusammenfassung', 1));
    body.push(table(['Kennzahl', 'Wert'], m.summary.map(s => [s[0], { t: s[1], b: true }]), [1]));
    body.push(P('Ergebnisse beruhen ausschließlich auf den erfassten Daten. Faustregeln sind keine Rechtsnormen; rechtliche Prüfpunkte sind Indikatoren und ersetzen keine Prüfung durch Rechtsanwalt oder Steuerberater.', { size: 16, color: '5F6361' }));
    if (m.findings.length) { body.push(H('Wesentliche Entwicklungen', 2)); m.findings.forEach(t => body.push(P('• ' + t))); }
    if (m.multi) {
      body.push(H('Mehrjahresvergleich ' + m.periodLabel, 1));
      body.push(table(m.multi.head, m.multi.rows.map(r => r.group ? { group: r.group } : r.cells.map(c => ({ t: c, b: r.strong, s: 15 }))), m.multi.head.map((_, i) => i).slice(1)));
      E.MULTI_METHOD.forEach(t => body.push(P('• ' + t, { size: 16, color: '5F6361' })));
    }

    body.push(H('Kennzahlen', 1));
    m.kpis.forEach(c => {
      body.push(H(c.cat, 2));
      body.push(table(['Kennzahl', ...m.per, 'Formel'], c.rows.map(r => [{ t: r.name, b: true }, ...r.vals, { t: r.formula + (r.note ? ' – ' + r.note : ''), s: 14, c: '5F6361' }]), m.per.map((_, i) => i + 1)));
    });

    if (charts.length) {
      body.push(H('Grafische Auswertung', 1));
      for (const c of charts) {
        body.push(H(c.title, 2));
        body.push(new D.Paragraph({ children: [new D.ImageRun({ data: await dataUrlToBytes(c.data), transformation: { width: 600, height: 600 * c.h / c.w } })] }));
      }
    }

    if (m.monthly) {
      body.push(H('Monatsverlauf ' + m.cur.period.label, 1));
      body.push(table(m.monthly.head, m.monthly.rows.map((r, i) => i === m.monthly.rows.length - 1 ? r.map(c => ({ t: c, b: true })) : r), [1, 2, 3, 4, 5]));
      body.push(P('Überschuss = Betriebseinnahmen − Betriebsausgaben des Monats (inkl. Umsatzsteuer-Zahlungen und Zu-/Abflusskorrekturen, wie in der BWA). Monatswerte schwanken durch Zahlungszeitpunkte.', { size: 16, color: '5F6361' }));
    }

    body.push(H('Bewertung nach Finanzierungs- und Liquiditätsregeln', 1));
    body.push(P(E.RULE_SOURCE, { size: 16, color: '5F6361' }));
    if (!m.rules.length) body.push(P('Nicht anwendbar: Für eine Einnahmenüberschussrechnung liegen keine Bilanzdaten vor; Finanzierungs- und Liquiditätsregeln setzen eine Bilanz voraus.')); else body.push(table(['Kennzahl', 'Regel', 'Wert', 'Ergebnis'], m.rules.map(r => [r.name, r.rule, r.value, { t: r.ok === null ? 'n. e.' : r.ok ? 'eingehalten' : 'nicht eingehalten', b: true, c: r.ok === null ? '5F6361' : r.ok ? '087A1A' : 'B02A2B' }]), [2]));

    body.push(H('Rechtliche Prüfpunkte', 1));
    m.checkGroups.forEach(g => {
      if (m.checkGroups.length > 1) body.push(H(g.label, 2));
      body.push(table(['Stufe', 'Prüfpunkt', 'Feststellung', 'Fundstelle'], g.checks.map(c => { const f = c.unverified ? 'FFF299' : undefined; return [{ t: LV[c.level], f }, { t: c.title, b: true, f }, { t: c.text, f }, { t: c.ref, f }]; })));
    });

    body.push(H('Steuerlicher Überschlag (vereinfacht)', 1));
    m.taxes.forEach((g, gi) => {
      if (m.taxes.length > 1) body.push(H(g.label, 2));
      const t = g.tax;
      if (t.available) {
        body.push(table(['Schritt', 'Betrag', 'Fundstelle'], t.steps.map(s => [s[0], E.fmtEUR(s[1]), s[2]]), [1]));
        if (t.gebucht !== null) body.push(P(`Im Abschluss gebuchte Steuern vom Einkommen und vom Ertrag: ${E.fmtEUR(t.gebucht)}.`));
        if (gi === m.taxes.length - 1) t.limits.forEach(x => body.push(P('• ' + x, { size: 16, color: '5F6361' })));
      } else body.push(P('Nicht berechnet: ' + t.reason));
    });

    body.push(H('Optimierungsansätze', 1));
    if (m.suggestions.length) body.push(table(['Bereich', 'Feststellung', 'Prüfansätze'], m.suggestions.map(s => [{ t: s.area, b: true }, s.finding, s.actions.map(a => '• ' + a).join('\n')])));
    else body.push(P('Aus den erfassten Daten ergeben sich keine Regelabweichungen oder negativen Entwicklungen, aus denen Prüfansätze abgeleitet werden.'));

    body.push(H('Eingabedaten', 1));
    body.push(table(['Position', ...m.per, 'Fundstelle'], m.input.map(r => r.group ? { group: r.group } : [r.label, ...r.vals, { t: r.ref, s: 14, c: '5F6361' }]), m.per.map((_, i) => i + 1)));

    body.push(H('Methodik und Hinweise', 1));
    m.method.forEach(t => body.push(P('• ' + t, { size: 18 })));

    const doc = new D.Document({
      creator: L.author || '', title: m.title,
      styles: { default: { document: { run: { font, size: 20 } } } },
      sections: [{
        properties: { page: { margin: { top: 1300, bottom: 1100, left: 1100, right: 1100 } } },
        headers: { default: new D.Header({ children: [new D.Paragraph({ alignment: D.AlignmentType.RIGHT, border: { bottom: { style: D.BorderStyle.SINGLE, size: 12, color: hex(L.primary), space: 4 } }, children: [new D.ImageRun({ data: logoBytes, transformation: { width: Math.min(150, 52 * ls.w / ls.h), height: Math.min(150, 52 * ls.w / ls.h) * ls.h / ls.w } })] })] }) },
        footers: { default: new D.Footer({ children: [new D.Paragraph({ tabStops: [{ type: D.TabStopType.RIGHT, position: 9600 }], children: [new D.TextRun({ text: (L.footer || L.firm || '') + '\t', font, size: 16, color: '646D69' }), new D.TextRun({ children: ['Seite ', D.PageNumber.CURRENT, ' von ', D.PageNumber.TOTAL_PAGES], font, size: 16, color: '646D69' })] })] }) },
        children: body
      }]
    });
    return D.Packer.toBlob(doc);
  }

  /* ================= PPTX ================= */
  async function toPPTX(m, charts) {
    await root.loadScript('vendor/pptxgen.bundle.js');
    const L = m.L, font = L.font || 'Calibri';
    const logo = await logoData(L), ls = await imgSize(logo);
    const pptx = new root.PptxGenJS();
    pptx.layout = 'LAYOUT_WIDE'; // 13,33 × 7,5 Zoll
    pptx.title = m.title; pptx.author = L.author || '';
    const DK = hex(L.dark), BR = hex(L.primary), GR = '646D69', LT = 'F2F2F2';
    const lh = Math.min(0.75, 2.6 * ls.h / ls.w), lw = lh * ls.w / ls.h;
    pptx.defineSlideMaster({ title: 'INHALT', background: { color: 'FFFFFF' },
      objects: [{ image: { data: logo, x: 13.33 - 0.5 - lw, y: 7.5 - 0.35 - lh, w: lw, h: lh } }, { text: { text: L.footer || L.firm || '', options: { x: 0.6, y: 7.0, w: 8, h: 0.3, fontFace: font, fontSize: 10, color: GR } } }],
      slideNumber: { x: 9.0, y: 7.0, w: 1, h: 0.3, fontFace: font, fontSize: 10, color: GR } });
    const title = (s, t) => s.addText(t, { x: 0.6, y: 0.4, w: 12.1, h: 0.9, fontFace: font, fontSize: 28, bold: true, color: DK, valign: 'middle' });
    const content = t => { const s = pptx.addSlide({ masterName: 'INHALT' }); title(s, t); return s; };
    const tblOpts = { x: 0.6, y: 1.55, w: 12.1, fontFace: font, fontSize: 12, color: '262626', border: { type: 'solid', pt: 0.5, color: 'E2E3E3' }, valign: 'middle', autoPage: true, autoPageRepeatHeader: true, autoPageSlideStartY: 1.55, autoPageCharWeight: -0.2, autoPageLineWeight: 0.2, newSlideStartY: 1.55 };
    const th = t => ({ text: t, options: { bold: true, color: 'FFFFFF', fill: { color: DK } } });

    // Titelfolie
    let s = pptx.addSlide();
    { const th = Math.min(1.9, 4.2 * ls.h / ls.w); s.addImage({ data: logo, x: 0.6, y: 0.5, w: th * ls.w / ls.h, h: th }); }
    s.addText('BWL-ANALYSE', { x: 0.6, y: 2.7, w: 12, h: 0.5, fontFace: font, fontSize: 16, italic: true, color: BR });
    s.addText(m.title, { x: 0.6, y: 3.2, w: 12, h: 1.2, fontFace: font, fontSize: 40, bold: true, color: DK });
    s.addText(m.subtitle, { x: 0.6, y: 4.4, w: 12, h: 0.6, fontFace: font, fontSize: 20, color: GR });
    s.addText(`${m.date}${L.author ? ' · ' + L.author : ''}`, { x: 0.6, y: 6.4, w: 12, h: 0.4, fontFace: font, fontSize: 14, color: GR });

    // Kennzahlen-Kacheln
    s = content('Auf einen Blick – ' + m.periodLabel);
    m.summary.forEach((k, i) => {
      const x = 0.6 + (i % 3) * 4.1, y = 1.7 + Math.floor(i / 3) * 2.45;
      s.addShape(pptx.ShapeType.rect, { x, y, w: 3.9, h: 2.2, fill: { color: LT }, line: { color: LT } });
      s.addText(k[0], { x: x + 0.25, y: y + 0.2, w: 3.4, h: 0.6, fontFace: font, fontSize: 14, color: GR });
      s.addText(k[1], { x: x + 0.25, y: y + 0.85, w: 3.4, h: 1.0, fontFace: font, fontSize: 26, bold: true, color: DK, fit: 'shrink' });
    });

    if (m.findings.length) {
      s = content('Wesentliche Entwicklungen – ' + m.periodLabel);
      s.addText(m.findings.map(t => ({ text: t, options: { bullet: true, breakLine: true } })), { x: 0.6, y: 1.55, w: 12.1, h: 5.2, fontFace: font, fontSize: 16, color: '262626', valign: 'top', paraSpaceAfter: 8, fit: 'shrink' });
    }
    if (m.multi) {
      s = content('Mehrjahresvergleich ' + m.periodLabel);
      const nc = m.multi.head.length, ny = m.per.length;
      const wN = 3.1, wRest = (12.1 - wN) / (nc - 1);
      s.addTable([m.multi.head.map(th), ...m.multi.rows.map(r => r.group ? [{ text: r.group, options: { colspan: nc, bold: true, fill: { color: LT } } }] : r.cells.map((c, i) => ({ text: c, options: { align: i ? 'right' : 'left', bold: r.strong } })))], Object.assign({}, tblOpts, { fontSize: 9, colW: [wN, ...Array(nc - 1).fill(wRest)] }));
    }
    // Kennzahlen-Tabellen
    m.kpis.forEach(c => {
      s = content('Kennzahlen: ' + c.cat);
      s.addTable([[th('Kennzahl'), ...m.per.map(th), th('Formel')], ...c.rows.map(r => [{ text: r.name, options: { bold: true } }, ...r.vals.map(v => ({ text: v, options: { align: 'right' } })), { text: r.formula, options: { fontSize: 9, color: GR } }])],
        Object.assign({}, tblOpts, { colW: [3.0, ...m.per.map(() => Math.min(1.7, 4.6 / m.per.length)), 12.1 - 3.0 - m.per.length * Math.min(1.7, 4.6 / m.per.length)] }));
    });

    charts.forEach(c => { s = content(c.title); const h = Math.min(11.2 * c.h / c.w, 5.3), w = h * c.w / c.h; s.addImage({ data: c.data, x: (13.33 - w) / 2, y: 1.5, w, h }); });

    if (m.monthly) {
      s = content('Monatsverlauf ' + m.cur.period.label);
      s.addTable([m.monthly.head.map(th), ...m.monthly.rows.map((r, ri) => r.map((c, i) => ({ text: c, options: { align: i ? 'right' : 'left', bold: ri === m.monthly.rows.length - 1 } })))], Object.assign({}, tblOpts, { fontSize: 10, colW: [1.6, 2.1, 2.1, 2.1, 2.1, 2.1] }));
    }
    if (m.rules.length) { s = content('Finanzierungs- und Liquiditätsregeln' + (m.scope === 'zeitraum' ? ' – ' + m.cur.period.label : ''));
    s.addTable([[th('Kennzahl'), th('Regel'), th('Wert'), th('Ergebnis')], ...m.rules.map(r => [r.name, r.rule, { text: r.value, options: { align: 'right' } }, { text: r.ok === null ? 'n. e.' : r.ok ? '● eingehalten' : '● nicht eingehalten', options: { bold: true, color: r.ok === null ? GR : r.ok ? '087A1A' : 'B02A2B' } }])], Object.assign({}, tblOpts, { colW: [2.8, 5.6, 1.6, 2.1] }));
    s.addText('Klassische Faustregeln der BWL-Lehre – keine Rechtsnormen, kein Bonitätsurteil.', { x: 0.6, y: 6.45, w: 12, h: 0.4, fontFace: font, fontSize: 11, italic: true, color: GR }); }

    m.checkGroups.forEach(g => {
      s = content('Rechtliche Prüfpunkte' + (m.checkGroups.length > 1 ? ' – ' + g.label : ''));
      s.addTable([[th('Stufe'), th('Prüfpunkt'), th('Feststellung'), th('Fundstelle')], ...g.checks.map(c => { const f = c.unverified ? { fill: { color: 'FFF299' } } : {}; return [{ text: LV[c.level], options: f }, { text: c.title, options: { bold: true, ...f } }, { text: c.text, options: { fontSize: 10, ...f } }, { text: c.ref, options: { fontSize: 10, ...f } }]; })], Object.assign({}, tblOpts, { colW: [1.3, 2.2, 6.4, 2.2], fontSize: 11 }));
    });

    m.taxes.forEach(g => {
      if (!g.tax.available) return;
      s = content('Steuerlicher Überschlag (vereinfacht)' + (m.taxes.length > 1 ? ' – ' + g.label : ''));
      s.addTable([[th('Schritt'), th('Betrag'), th('Fundstelle')], ...g.tax.steps.map(t => [t[0], { text: E.fmtEUR(t[1]), options: { align: 'right' } }, t[2]])], Object.assign({}, tblOpts, { colW: [7.0, 2.0, 3.1], fontSize: 11 }));
      s.addText('Überschlag ohne Verlustvorträge, Kürzungen und steuerliche Korrekturen – keine Steuerberechnung i. S. d. StBerG.', { x: 0.6, y: 6.45, w: 12, h: 0.4, fontFace: font, fontSize: 11, italic: true, color: GR });
    });

    s = content('Optimierungsansätze');
    if (m.suggestions.length) s.addTable([[th('Bereich'), th('Feststellung'), th('Prüfansätze')], ...m.suggestions.map(x => [{ text: x.area, options: { bold: true } }, x.finding, x.actions.map(a => '• ' + a).join('\n')])], Object.assign({}, tblOpts, { colW: [2.0, 4.6, 5.5], fontSize: 11 }));
    else s.addText('Aus den erfassten Daten ergeben sich keine Regelabweichungen oder negativen Entwicklungen.', { x: 0.6, y: 1.7, w: 12, h: 1, fontFace: font, fontSize: 18, color: DK });

    s = content('Methodik und Hinweise');
    s.addText(m.method.map(t => ({ text: t, options: { bullet: true, breakLine: true } })), { x: 0.6, y: 1.55, w: 12.1, h: 5.2, fontFace: font, fontSize: 12, color: '262626', valign: 'top', paraSpaceAfter: 6, fit: 'shrink' });

    return pptx.write({ outputType: 'blob' });
  }

  /* ================= XLSX (Excel / Numbers) ================= */
  async function toXLSX(m, state, company, results) {
    await root.loadScript('vendor/xlsx.full.min.js');
    const X = root.XLSX, wb = X.utils.book_new();
    const add = (name, rows, widths) => { const ws = X.utils.aoa_to_sheet(rows); ws['!cols'] = widths.map(w => ({ wch: w })); X.utils.book_append_sheet(wb, ws, name); return ws; };
    // Deckblatt
    add('Übersicht', [[m.title], [m.subtitle], [`Erstellt am ${m.date}${m.L.author ? ' von ' + m.L.author : ''}`], [m.L.firm || ''], [], ['Kennzahl', 'Wert'], ...m.summary], [48, 30]);
    // Kennzahlen mit Zahlenwerten
    const kr = [['Kategorie', 'Kennzahl', 'Einheit', ...m.per, 'Formel', 'Hinweis']];
    E.kpiList(results).forEach(k => kr.push([k.cat, k.name, { eur: '€', pct: '%', x: 'Faktor', days: 'Tage', years: 'Jahre' }[k.unit], ...results.map(r => { const v = r.k[k.id].value; return v === null ? 'n. e.' : (k.unit === 'pct' ? { t: 'n', v, z: '0.0%' } : k.unit === 'eur' ? { t: 'n', v: Math.round(v), z: '#,##0 "€"' } : { t: 'n', v: Math.round(v * 100) / 100, z: '0.00' }); }), k.formula, k.note || '']));
    add('Kennzahlen', kr, [18, 36, 8, ...m.per.map(() => 14), 70, 50]);
    if (m.rules.length) add('Regeln', [['Kennzahl', 'Regel (Faustregel, keine Rechtsnorm)', 'Wert', 'Ergebnis'], ...m.rules.map(r => [r.name, r.rule, r.value, r.ok === null ? 'n. e.' : r.ok ? 'eingehalten' : 'nicht eingehalten'])], [28, 80, 14, 18]);
    if (m.my) {
      const hd = ['Bereich', 'Position', 'Einheit', ...m.my.years, 'Veränderung zum Vorjahr', 'Veränderung zum Vorjahr %', 'Veränderung im Zeitraum', 'Veränderung im Zeitraum %', 'Ø je Jahr', 'Summe Zeitraum', 'Ø jährl. Wachstum (CAGR)'];
      const num = (v, u) => v === null || v === undefined ? '' : u === 'pct' ? { t: 'n', v, z: '0.0%' } : { t: 'n', v: Math.round(v * 100) / 100, z: '#,##0.00 "€"' };
      const pc = v => v === null || v === undefined ? '' : { t: 'n', v, z: '0.0%' };
      add('Mehrjahresvergleich', [hd, ...m.my.rows.map(r => [r.group, r.name, r.unit === 'pct' ? '%' : '€', ...r.vals.map(v => num(v, r.unit)), r.unit === 'pct' ? (r.dPrev === null ? '' : { t: 'n', v: r.dPrev * 100, z: '0.0 "Pp."' }) : num(r.dPrev, 'eur'), pc(r.dPrevPct), r.unit === 'pct' ? (r.dAll === null ? '' : { t: 'n', v: r.dAll * 100, z: '0.0 "Pp."' }) : num(r.dAll, 'eur'), pc(r.dAllPct), num(r.avg, r.unit), num(r.sum, 'eur'), pc(r.cagr)]), [], ['Entwicklungen'], ...m.my.findings.map(t => [t]), [], ['Berechnung'], ...E.MULTI_METHOD.map(t => [t])], [34, 40, 7, ...m.my.years.map(() => 14), 16, 12, 16, 12, 14, 16, 14]);
    }
    if (m.monthly) {
      const mo = E.monthly(m.cur.period);
      const e = v => ({ t: 'n', v: Math.round(v * 100) / 100, z: '#,##0.00 "€"' });
      add('Monatswerte', [m.monthly.head, ...mo.rows.map(r => [r.label, e(r.ERL), e(r.KOST), e(r.ERGK), e(r.JUE), e(r.CUM)]), ['Summe', e(mo.total.ERL), e(mo.total.KOST), e(mo.total.ERGK), e(mo.total.JUE), '']], [12, 18, 18, 18, 26, 20]);
    }
    add('Prüfpunkte', [['Periode', 'Stufe', 'Prüfpunkt', 'Feststellung', 'Fundstelle'], ...m.checkGroups.flatMap(g => g.checks.map(c => [g.label, LV[c.level], c.title, c.text, c.ref]))], [12, 12, 32, 120, 36]);
    const tx = m.taxes.filter(g => g.tax.available);
    if (tx.length) add('Steuer-Überschlag', [['Periode', 'Schritt', 'Betrag (€)', 'Fundstelle'], ...tx.flatMap(g => g.tax.steps.map(s => [g.label, s[0], { t: 'n', v: Math.round(s[1] * 100) / 100, z: '#,##0.00' }, s[2]])), [], ['Grenzen des Überschlags'], ...tx[tx.length - 1].tax.limits.map(t => [t])], [12, 90, 16, 36]);
    add('Optimierung', [['Bereich', 'Feststellung', 'Prüfansätze'], ...m.suggestions.map(s => [s.area, s.finding, s.actions.join('; ')])], [18, 70, 90]);
    // Eingabedaten im Import-Format (wieder einlesbar)
    const tr = root.Importer.templateRows(m.results.map(r => r.period));
    const ws = add('Eingabedaten', tr.map((r, i) => i < 1 ? r : r.map((c, j) => j >= 3 && c !== '' && !isNaN(+c) ? +c : c)), [18, 60, 26, ...m.per.map(() => 16)]);
    add('Methodik', m.method.map(t => [t]), [140]);
    const out = X.write(wb, { bookType: 'xlsx', type: 'array' });
    return new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  async function generate(fmt, state, company, results, sel, scope) {
    const kind = fmt === 'pptx' ? 'praesentation' : 'bericht';
    const m = buildModel(state, company, results, sel, kind, scope);
    const needCharts = fmt !== 'xlsx' && fmt !== 'numbers';
    const charts = needCharts ? await chartImages(company, m.results, m.results.indexOf(m.cur), m.scope) : [];
    const base = m.scope === 'zeitraum' ? `BWL-Mehrjahresanalyse_${safeName(company.name) || 'Unternehmen'}_${safeName(m.per[0])}_bis_${safeName(m.per[m.per.length - 1])}` : fileBase(company, m.cur);
    let blob, name;
    switch (fmt) {
      case 'pdf': blob = await toPDF(m, charts); name = base + '.pdf'; break;
      case 'docx': case 'pages': blob = await toDOCX(m, charts); name = base + (fmt === 'pages' ? '_fuer_Pages' : '') + '.docx'; break;
      case 'pptx': blob = await toPPTX(m, charts); name = base.replace('Auswertung', 'Praesentation').replace('Mehrjahresanalyse', 'Praesentation-Mehrjahresanalyse') + '.pptx'; break;
      case 'xlsx': case 'numbers': blob = await toXLSX(m, state, company, m.results); name = base + (fmt === 'numbers' ? '_fuer_Numbers' : '') + '.xlsx'; break;
      default: throw new Error('Unbekanntes Format');
    }
    return deliver(blob, name);
  }

  root.Exporter = { generate, chartSpecs, renderChart, buildModel, deliver, scoped };
})(window);
