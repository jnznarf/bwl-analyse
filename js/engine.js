/* =====================================================================
   BWL-Analyse – Berechnungskern
   Grundsatz: Es werden nur Kennzahlen berechnet, deren Formel unten
   offen angegeben ist. Kennzahlen sind betriebswirtschaftliche
   Definitionen (keine gesetzlich definierten Größen). Gesetzliche
   Prüfpunkte nennen ihre Fundstelle. Was nicht aus den Eingabedaten
   ableitbar ist, wird nicht berechnet, sondern als "nicht ermittelbar"
   ausgewiesen.
   Rechtsstand der Schwellenwerte: geprüft am 19.12.2026 (siehe RECHTSSTAND).
   ===================================================================== */
(function (root) {
  'use strict';

  const RECHTSSTAND = '19.12.2026';

  /* ---------- Eingabefelder (Gliederung nach § 266 / § 275 Abs. 2 HGB) ---------- */
  const FIELDS = [
    // Stammdaten der Periode
    { key: 'monate', label: 'Länge des Geschäftsjahres (Monate)', group: 'Periode', ref: '', def: 12, syn: ['monate'] },
    { key: 'mitarbeiter', label: 'Arbeitnehmer im Jahresdurchschnitt (ohne Auszubildende)', group: 'Periode', ref: '§ 267 Abs. 5 HGB', syn: ['arbeitnehmer', 'mitarbeiter', 'beschäftigte'] },
    // Aktiva
    { key: 'a_immat', label: 'Immaterielle Vermögensgegenstände', group: 'Aktiva', ref: '§ 266 Abs. 2 A.I. HGB', syn: ['immaterielle vermögensgegenstände', 'immaterielle'] },
    { key: 'a_sach', label: 'Sachanlagen', group: 'Aktiva', ref: '§ 266 Abs. 2 A.II. HGB', syn: ['sachanlagen'] },
    { key: 'a_fin', label: 'Finanzanlagen', group: 'Aktiva', ref: '§ 266 Abs. 2 A.III. HGB', syn: ['finanzanlagen'] },
    { key: 'a_vorr', label: 'Vorräte', group: 'Aktiva', ref: '§ 266 Abs. 2 B.I. HGB', syn: ['vorräte'] },
    { key: 'a_ford_lul', label: 'Forderungen aus Lieferungen und Leistungen', group: 'Aktiva', ref: '§ 266 Abs. 2 B.II.1. HGB', syn: ['forderungen aus lieferungen und leistungen', 'forderungen lul', 'forderungen a. ll'] },
    { key: 'a_sonst_vg', label: 'Übrige Forderungen und sonstige Vermögensgegenstände', group: 'Aktiva', ref: '§ 266 Abs. 2 B.II.2.–4. HGB', syn: ['sonstige vermögensgegenstände'] },
    { key: 'a_wp', label: 'Wertpapiere (Umlaufvermögen)', group: 'Aktiva', ref: '§ 266 Abs. 2 B.III. HGB', syn: ['wertpapiere'] },
    { key: 'a_liq', label: 'Kassenbestand, Guthaben bei Kreditinstituten, Schecks', group: 'Aktiva', ref: '§ 266 Abs. 2 B.IV. HGB', syn: ['kassenbestand', 'guthaben bei kreditinstituten', 'flüssige mittel', 'liquide mittel'] },
    { key: 'a_rap', label: 'Aktive Rechnungsabgrenzungsposten', group: 'Aktiva', ref: '§ 266 Abs. 2 C. HGB', syn: ['aktive rechnungsabgrenzung', 'rechnungsabgrenzungsposten'] },
    { key: 'a_sonst', label: 'Aktive latente Steuern / aktiver Unterschiedsbetrag aus Vermögensverrechnung', group: 'Aktiva', ref: '§ 266 Abs. 2 D., E. HGB', syn: ['aktive latente steuern'] },
    // Passiva
    { key: 'p_gez', label: 'davon: Gezeichnetes Kapital', group: 'Passiva', ref: '§ 266 Abs. 3 A.I. HGB', syn: ['gezeichnetes kapital', 'stammkapital', 'grundkapital'] },
    { key: 'p_ek', label: 'Eigenkapital gesamt (negativ, falls nicht durch EK gedeckter Fehlbetrag)', group: 'Passiva', ref: '§ 266 Abs. 3 A. HGB; § 268 Abs. 3 HGB', syn: ['eigenkapital'] },
    { key: 'p_rst_pens', label: 'Rückstellungen für Pensionen und ähnliche Verpflichtungen', group: 'Passiva', ref: '§ 266 Abs. 3 B.1. HGB', syn: ['pensionen', 'pensionsrückstellungen'] },
    { key: 'p_rst_st', label: 'Steuerrückstellungen', group: 'Passiva', ref: '§ 266 Abs. 3 B.2. HGB', syn: ['steuerrückstellungen'] },
    { key: 'p_rst_sonst', label: 'Sonstige Rückstellungen', group: 'Passiva', ref: '§ 266 Abs. 3 B.3. HGB', syn: ['sonstige rückstellungen'] },
    { key: 'p_vb_bank', label: 'Verbindlichkeiten gegenüber Kreditinstituten', group: 'Passiva', ref: '§ 266 Abs. 3 C.2. HGB', syn: ['verbindlichkeiten gegenüber kreditinstituten'] },
    { key: 'p_vb_lul', label: 'Verbindlichkeiten aus Lieferungen und Leistungen', group: 'Passiva', ref: '§ 266 Abs. 3 C.4. HGB', syn: ['verbindlichkeiten aus lieferungen und leistungen', 'verbindlichkeiten lul'] },
    { key: 'p_vb_sonst', label: 'Übrige Verbindlichkeiten', group: 'Passiva', ref: '§ 266 Abs. 3 C.1., 3., 5.–8. HGB', syn: ['sonstige verbindlichkeiten'] },
    { key: 'p_vb_kurz', label: 'davon: Verbindlichkeiten mit Restlaufzeit bis zu 1 Jahr (alle Arten)', group: 'Passiva', ref: '§ 268 Abs. 5 S. 1 HGB', syn: ['restlaufzeit bis zu einem jahr', 'restlaufzeit bis 1 jahr'] },
    { key: 'p_rap', label: 'Passive Rechnungsabgrenzungsposten', group: 'Passiva', ref: '§ 266 Abs. 3 D. HGB', syn: ['passive rechnungsabgrenzung'] },
    { key: 'p_latst', label: 'Passive latente Steuern', group: 'Passiva', ref: '§ 266 Abs. 3 E. HGB', syn: ['passive latente steuern'] },
    // GuV (Gesamtkostenverfahren)
    { key: 'g_umsatz', label: '1. Umsatzerlöse', group: 'GuV', ref: '§ 275 Abs. 2 Nr. 1 HGB; § 277 Abs. 1 HGB', syn: ['umsatzerlöse', 'umsatz'] },
    { key: 'g_bestand', label: '2. Erhöhung (+) / Verminderung (−) des Bestands an fertigen und unfertigen Erzeugnissen', group: 'GuV', ref: '§ 275 Abs. 2 Nr. 2 HGB', syn: ['bestandsveränderung', 'bestand an fertigen'] },
    { key: 'g_eigenl', label: '3. Andere aktivierte Eigenleistungen', group: 'GuV', ref: '§ 275 Abs. 2 Nr. 3 HGB', syn: ['aktivierte eigenleistungen'] },
    { key: 'g_sbe', label: '4. Sonstige betriebliche Erträge', group: 'GuV', ref: '§ 275 Abs. 2 Nr. 4 HGB', syn: ['sonstige betriebliche erträge'] },
    { key: 'g_mat', label: '5. Materialaufwand', group: 'GuV', ref: '§ 275 Abs. 2 Nr. 5 HGB', syn: ['materialaufwand', 'wareneinsatz'] },
    { key: 'g_pers', label: '6. Personalaufwand', group: 'GuV', ref: '§ 275 Abs. 2 Nr. 6 HGB', syn: ['personalaufwand', 'personalkosten'] },
    { key: 'g_abschr', label: '7. Abschreibungen (immaterielle VG, Sachanlagen; Umlaufvermögen soweit unüblich)', group: 'GuV', ref: '§ 275 Abs. 2 Nr. 7 HGB', syn: ['abschreibungen'] },
    { key: 'g_sba', label: '8. Sonstige betriebliche Aufwendungen', group: 'GuV', ref: '§ 275 Abs. 2 Nr. 8 HGB', syn: ['sonstige betriebliche aufwendungen'] },
    { key: 'g_finertr', label: '9.–11. Erträge aus Beteiligungen, Wertpapieren, sonstige Zinsen u. ä. Erträge', group: 'GuV', ref: '§ 275 Abs. 2 Nr. 9–11 HGB', syn: ['zinsen und ähnliche erträge', 'erträge aus beteiligungen'] },
    { key: 'g_finabschr', label: '12. Abschreibungen auf Finanzanlagen und Wertpapiere des UV', group: 'GuV', ref: '§ 275 Abs. 2 Nr. 12 HGB', syn: ['abschreibungen auf finanzanlagen'] },
    { key: 'g_zinsaufw', label: '13. Zinsen und ähnliche Aufwendungen', group: 'GuV', ref: '§ 275 Abs. 2 Nr. 13 HGB', syn: ['zinsen und ähnliche aufwendungen', 'zinsaufwand'] },
    { key: 'g_ertst', label: '14. Steuern vom Einkommen und vom Ertrag', group: 'GuV', ref: '§ 275 Abs. 2 Nr. 14 HGB', syn: ['steuern vom einkommen und vom ertrag', 'ertragsteuern'] },
    { key: 'g_sonstst', label: '16. Sonstige Steuern', group: 'GuV', ref: '§ 275 Abs. 2 Nr. 16 HGB', syn: ['sonstige steuern'] },
    { key: 'g_jue_lt', label: '17. Jahresüberschuss/-fehlbetrag lt. Abschluss (nur zur Kontrolle)', group: 'GuV', ref: '§ 275 Abs. 2 Nr. 17 HGB', syn: ['jahresüberschuss', 'jahresfehlbetrag'] },
    // Einnahmenüberschussrechnung (§ 4 Abs. 3 EStG) – Zufluss-/Abflussprinzip (§ 11 EStG).
    // Gliederung und Reihenfolge entsprechen der Einnahmen-Ausgaben-BWA (DATEV), damit BWA-Werte 1 : 1 übernommen werden können.
    { key: 'e_einnahmen', short: 'Erlöse aus betrieblicher Tätigkeit', label: 'Erlöse aus betrieblicher Tätigkeit (Betriebseinnahmen ohne Umsatzsteuer)', group: 'EUER_E', ref: '§ 4 Abs. 3 S. 1 EStG', syn: ['betriebseinnahmen', 'erlöse aus betrieblicher tätigkeit'] },
    { key: 'e_sonst_erl', short: 'Sonstige Erlöse', label: 'Sonstige Erlöse (ohne Umsatzsteuer)', group: 'EUER_E', ref: '§ 4 Abs. 3 S. 1 EStG', syn: ['sonstige erlöse'] },
    { key: 'e_ust', short: 'Umsatzsteuer (vereinnahmt/erstattet)', label: 'Vereinnahmte Umsatzsteuer und vom Finanzamt erstattete Umsatzsteuer', group: 'EUER_E', ref: '§ 4 Abs. 3, § 11 Abs. 1 EStG', syn: ['vereinnahmte umsatzsteuer', 'umsatzsteuer-erstattung'] },
    { key: 'e_wert', short: 'Unentgeltliche Wertabgaben', label: 'Unentgeltliche Wertabgaben (z. B. private Kfz-Nutzung, Sachentnahmen)', group: 'EUER_E', ref: '§ 4 Abs. 1 S. 2, § 6 Abs. 1 Nr. 4 EStG', syn: ['unentgeltliche wertabgaben', 'private kfz-nutzung'] },
    { key: 'e_anz_erh', short: 'Erhaltene Anzahlungen', label: 'Erhaltene Anzahlungen', group: 'EUER_E', ref: '§ 11 Abs. 1 EStG', syn: ['erhaltene anzahlungen'] },
    { key: 'e_ford', short: 'abzgl. Zugang Forderungen', label: 'Korrektur: abzüglich Zugang Forderungen (Erlöse noch nicht zugeflossen) – Wert wie in der BWA, negativ = Abgang', group: 'EUER_E', ref: '§ 11 Abs. 1 S. 1 EStG', syn: ['zugang forderungen'] },
    { key: 'e_waren', short: 'Material-/Wareneinkauf', label: 'Material-/Wareneinkauf (Waren, Roh- und Hilfsstoffe)', group: 'EUER_A', ref: '§ 4 Abs. 4 EStG', syn: ['waren, roh', 'wareneinkauf'] },
    { key: 'e_fremd', short: 'Fremdleistungen', label: 'Bezogene Fremdleistungen', group: 'EUER_A', ref: '§ 4 Abs. 4 EStG', syn: ['fremdleistungen'] },
    { key: 'e_pers', short: 'Personalkosten', label: 'Personalaufwand (Löhne, Gehälter, gesetzliche soziale Aufwendungen)', group: 'EUER_A', ref: '§ 4 Abs. 4 EStG', syn: ['löhne und gehälter', 'löhne, gehälter'] },
    { key: 'e_raum', short: 'Raumkosten', label: 'Raumkosten (Miete, Pacht, Nebenkosten)', group: 'EUER_A', ref: '§ 4 Abs. 4 EStG', syn: ['raumkosten'] },
    { key: 'e_steuvers', short: 'Steuern/Versicherungen/Beiträge', label: 'Steuern, Versicherungen, Beiträge (betrieblich; Gewerbesteuer ist keine Betriebsausgabe)', group: 'EUER_A', ref: '§ 4 Abs. 4, Abs. 5b EStG', syn: ['steuern/versicherungen/beiträge', 'versicherungen, beiträge'] },
    { key: 'e_kfz', short: 'Fahrzeugkosten', label: 'Kraftfahrzeugkosten', group: 'EUER_A', ref: '§ 4 Abs. 4 EStG', syn: ['kraftfahrzeugkosten', 'kfz-kosten', 'fahrzeugkosten'] },
    { key: 'e_werb', short: 'Werbe-/Reisekosten', label: 'Werbe- und Reisekosten', group: 'EUER_A', ref: '§ 4 Abs. 4, Abs. 5 EStG', syn: ['werbe-/reisekosten', 'werbe- und reisekosten'] },
    { key: 'e_warenabg', short: 'Kosten Warenabgabe', label: 'Kosten der Warenabgabe', group: 'EUER_A', ref: '§ 4 Abs. 4 EStG', syn: ['kosten warenabgabe', 'kosten der warenabgabe'] },
    { key: 'e_instand', short: 'Instandhaltung/Werkzeuge', label: 'Instandhaltung, Werkzeuge', group: 'EUER_A', ref: '§ 4 Abs. 4 EStG', syn: ['instandhaltung'] },
    { key: 'e_afa', short: 'Abschreibungen', label: 'Absetzung für Abnutzung (AfA) und geringwertige Wirtschaftsgüter', group: 'EUER_A', ref: '§ 4 Abs. 3 S. 3, § 6 Abs. 2, § 7 EStG', syn: ['absetzung für abnutzung'] },
    { key: 'e_zins', short: 'Schuldzinsen', label: 'Schuldzinsen', group: 'EUER_A', ref: '§ 4 Abs. 4, Abs. 4a EStG', syn: ['schuldzinsen'] },
    { key: 'e_uebrige', short: 'Verschiedene/übrige Kosten', label: 'Übrige Betriebsausgaben / verschiedene Kosten (ohne Gewerbesteuer – keine Betriebsausgabe, § 4 Abs. 5b EStG)', group: 'EUER_A', ref: '§ 4 Abs. 4 EStG', syn: ['übrige betriebsausgaben', 'sonstige betriebsausgaben', 'verschiedene kosten'] },
    { key: 'e_anz_gel', short: 'Geleistete Anzahlungen', label: 'Geleistete Anzahlungen', group: 'EUER_A', ref: '§ 11 Abs. 2 EStG', syn: ['geleistete anzahlungen'] },
    { key: 'e_anlabg', short: 'Buchwert Anlagenabgänge', label: 'Buchwert Anlagenabgänge (Restbuchwert ausgeschiedener Wirtschaftsgüter)', group: 'EUER_A', ref: '§ 4 Abs. 3 EStG', syn: ['buchwert anlagenabgänge', 'anlagenabgänge'] },
    { key: 'e_sonst_aufw', short: 'Sonstige Aufwendungen', label: 'Sonstige Aufwendungen', group: 'EUER_A', ref: '§ 4 Abs. 4 EStG', syn: ['sonstige aufwendungen'] },
    { key: 'e_ust_aus', short: 'Vorsteuer und USt-Zahlungen', label: 'Gezahlte Vorsteuer und an das Finanzamt gezahlte Umsatzsteuer', group: 'EUER_A', ref: '§ 4 Abs. 3, § 11 Abs. 2 EStG', syn: ['gezahlte vorsteuer', 'an das finanzamt gezahlte umsatzsteuer', 'umsatzsteuer-zahlung'] },
    { key: 'e_kalk', short: 'abzgl. kalkulatorische Kosten', label: 'Korrektur: abzüglich verrechnete kalkulatorische Kosten (ohne Abfluss, keine Betriebsausgaben)', group: 'EUER_A', ref: '§ 4 Abs. 4, § 11 Abs. 2 EStG', syn: ['kalkulatorische kosten'] },
    { key: 'e_verb', short: 'abzgl. Zugang Verbindlichkeiten', label: 'Korrektur: abzüglich Zugang Verbindlichkeiten (Ausgaben noch nicht abgeflossen) – Wert wie in der BWA, negativ = Abgang', group: 'EUER_A', ref: '§ 11 Abs. 2 S. 1 EStG', syn: ['zugang verbindlichkeiten'] },
    { key: 'e_nab', label: 'davon: nicht abziehbare Betriebsausgaben (in den Ausgaben oben enthalten, z. B. nicht abziehbarer Teil der Bewirtungskosten)', group: 'EUER_A', ref: '§ 4 Abs. 5 EStG', syn: ['nicht abziehbare betriebsausgaben'] },
    { key: 'e_gewinn_lt', label: 'Gewinn/Verlust lt. EÜR bzw. vorläufiges Ergebnis lt. BWA (nur zur Kontrolle)', group: 'EUER_A', ref: '§ 4 Abs. 3 EStG', syn: ['gewinn lt. einnahmenüberschussrechnung', 'gewinn/verlust lt', 'vorläufiges betriebswirt'] },
    // Steuerliche Zusatzangaben (optional)
    { key: 's_entgelt_schulden', label: 'Entgelte für Schulden (gewerbesteuerlich)', group: 'Steuer', ref: '§ 8 Nr. 1 Buchst. a GewStG', syn: ['entgelte für schulden'] },
    { key: 's_miete_bew', label: 'Miet- und Pachtzinsen (inkl. Leasingraten) für bewegliche Wirtschaftsgüter des Anlagevermögens', group: 'Steuer', ref: '§ 8 Nr. 1 Buchst. d GewStG', syn: ['mieten bewegliche', 'leasing'] },
    { key: 's_miete_unbew', label: 'Miet- und Pachtzinsen für unbewegliche Wirtschaftsgüter des Anlagevermögens', group: 'Steuer', ref: '§ 8 Nr. 1 Buchst. e GewStG', syn: ['mieten unbewegliche', 'raummiete'] },
    { key: 's_lizenz', label: 'Aufwendungen für die zeitlich befristete Überlassung von Rechten (Lizenzen)', group: 'Steuer', ref: '§ 8 Nr. 1 Buchst. f GewStG', syn: ['lizenzen', 'konzessionen'] }
  ];
  const FIELD = Object.fromEntries(FIELDS.map(f => [f.key, f]));
  const GROUPS = [
    { id: 'Periode', title: 'Periode', modes: ['bilanz', 'euer'] },
    { id: 'Aktiva', title: 'Bilanz – Aktiva (§ 266 Abs. 2 HGB)', modes: ['bilanz'] },
    { id: 'Passiva', title: 'Bilanz – Passiva (§ 266 Abs. 3 HGB)', modes: ['bilanz'] },
    { id: 'GuV', title: 'Gewinn- und Verlustrechnung, Gesamtkostenverfahren (§ 275 Abs. 2 HGB) – Aufwendungen positiv eingeben', modes: ['bilanz'] },
    { id: 'EUER_E', title: 'Einnahmenüberschussrechnung (§ 4 Abs. 3 EStG) – Betriebseinnahmen (zugeflossen im Jahr, § 11 Abs. 1 EStG)', modes: ['euer'] },
    { id: 'EUER_A', title: 'Einnahmenüberschussrechnung – Betriebsausgaben (abgeflossen im Jahr, § 11 Abs. 2 EStG) – positiv eingeben', modes: ['euer'] },
    { id: 'Steuer', title: 'Optionale steuerliche Zusatzangaben (für den Gewerbesteuer-Überschlag, nur bei Gewerbesteuerpflicht)', modes: ['bilanz', 'euer'] }
  ];

  const RECHTSFORMEN = [
    // kaufmann: buchführungspflichtig nach § 238 Abs. 1 HGB (Kapitalgesellschaften als Handelsgesellschaften, OHG/KG nach § 6 Abs. 1 HGB, e. K.)
    { id: 'GmbH', kap: true, gmbh: true, person: false, kaufmann: true },
    { id: 'UG (haftungsbeschränkt)', kap: true, gmbh: true, ug: true, person: false, kaufmann: true },
    { id: 'AG', kap: true, ag: true, person: false, kaufmann: true },
    { id: 'GmbH & Co. KG', kap: true, s264a: true, person: true, kaufmann: true, praegung: true },
    { id: 'KG', kap: false, person: true, kaufmann: true, pg: true },
    { id: 'OHG', kap: false, person: true, kaufmann: true, pg: true },
    { id: 'PartG / PartG mbB', kap: false, person: true, partg: true, pg: true },
    { id: 'GbR', kap: false, person: true, gbr: true, pg: true },
    { id: 'Einzelkaufmann (e. K.)', kap: false, person: true, einzel: true, kaufmann: true, ek: true },
    { id: 'Einzelunternehmen (Kleingewerbe, kein Kaufmann i. S. d. § 1 Abs. 2 HGB)', kap: false, person: true, einzel: true },
    { id: 'Selbständige/r – freier Beruf (Einzelperson)', kap: false, person: true, einzel: true, selbst: true }
  ];
  const RF = Object.fromEntries(RECHTSFORMEN.map(r => [r.id, r]));
  const RF_ALIAS = { 'Einzelunternehmen / e. K.': 'Einzelkaufmann (e. K.)' }; // ältere Datenstände

  /* ---------- Gewerbesteuerpflicht (Angabe des Anwenders – wird von der App nicht festgestellt) ---------- */
  const GEWST = {
    pflichtig: { label: 'gewerbesteuerpflichtig (Gewerbebetrieb)', ref: '§ 2 Abs. 1 GewStG' },
    freiberuflich: { label: 'nicht gewerbesteuerpflichtig – freiberufliche/selbständige Tätigkeit (§ 18 EStG)', ref: '§ 2 Abs. 1 GewStG; § 15 Abs. 2 S. 1, § 18 EStG' },
    befreit: { label: 'von der Gewerbesteuer befreit (§ 3 GewStG)', ref: '§ 3 GewStG' },
    luf: { label: 'nicht gewerbesteuerpflichtig – Land- und Forstwirtschaft (§ 13 EStG)', ref: '§ 2 Abs. 1 GewStG; § 15 Abs. 2 S. 1, § 13 EStG' }
  };
  function gewstOptions(rfId) {
    const rf = RF[rfId] || {};
    if (rf.kap) return ['pflichtig', 'befreit']; // Kapitalgesellschaften stets Gewerbebetrieb kraft Rechtsform (§ 2 Abs. 2 S. 1 GewStG); GmbH & Co. KG regelmäßig gewerblich geprägt (§ 15 Abs. 3 Nr. 2 EStG)
    if (rf.partg) return ['freiberuflich', 'pflichtig', 'befreit'];
    if (rf.ek || (rf.kaufmann && rf.pg)) return ['pflichtig', 'befreit', 'freiberuflich', 'luf'];
    return ['freiberuflich', 'pflichtig', 'befreit', 'luf'];
  }
  function gewstStatus(company) {
    const opts = gewstOptions(company.rechtsform);
    if (company.gewst && opts.includes(company.gewst)) return company.gewst;
    if ((RF[company.rechtsform] || {}).kap) return 'pflichtig';
    if ((RF[company.rechtsform] || {}).partg) return 'freiberuflich';
    if ((RF[company.rechtsform] || {}).selbst) return 'freiberuflich';
    return null; // muss angegeben werden
  }
  const defaultMethode = rfId => (RF[rfId] || {}).kaufmann ? 'bilanz' : 'euer';
  const modeOf = p => p && p.methode === 'euer' ? 'euer' : 'bilanz';

  // Kostenzeilen der EÜR (Reihenfolge wie Einnahmen-Ausgaben-BWA) – Summe = „Summe der Kosten“
  const EUER_KOSTEN = ['e_waren', 'e_fremd', 'e_pers', 'e_raum', 'e_steuvers', 'e_kfz', 'e_werb', 'e_warenabg', 'e_instand', 'e_afa', 'e_zins', 'e_uebrige'];

  /* ---------- Hilfen ---------- */
  const n = v => (v === null || v === undefined || v === '' || isNaN(+v)) ? 0 : +v;
  const has = (p, k) => p[k] !== null && p[k] !== undefined && p[k] !== '' && !isNaN(+p[k]);
  const div = (a, b) => (b === 0 || !isFinite(a) || !isFinite(b)) ? null : a / b;

  /* ---------- Abgeleitete Größen ---------- */
  function derive(p) {
    const d = { mode: modeOf(p) };
    d.tage = 365 * (n(p.monate) || 12) / 12;
    if (d.mode === 'euer') {
      // Einnahmenüberschussrechnung: keine Bilanzgrößen
      ['AV', 'UV', 'aktiva', 'EK', 'RST', 'VB', 'passiva', 'FK', 'kFK', 'lFK'].forEach(k => d[k] = 0);
      d.ERL = n(p.e_einnahmen) + n(p.e_sonst_erl);                       // Summe der Erlöse (ohne USt)
      d.KOST = EUER_KOSTEN.reduce((a, k) => a + n(p[k]), 0);               // Summe der Kosten
      d.EIN = d.ERL + n(p.e_ust) + n(p.e_wert) + n(p.e_anz_erh) - n(p.e_ford);
      d.AUS = d.KOST + n(p.e_anz_gel) + n(p.e_anlabg) + n(p.e_sonst_aufw) + n(p.e_ust_aus) - n(p.e_kalk) - n(p.e_verb);
      d.JUE = d.EIN - d.AUS;               // Überschuss lt. EÜR
      d.ERGK = d.ERL - d.KOST;             // Erlöse abzgl. Kosten (ohne USt-, Anzahlungs- und Zahlungszeitpunkt-Korrekturen)
      d.STGEW = d.JUE + n(p.e_nab);         // zzgl. nicht abziehbarer Betriebsausgaben (§ 4 Abs. 5 EStG)
      d.EBT = d.STGEW;
      d.EBIT = d.JUE + n(p.e_zins);
      d.EBITDA = d.EBIT + n(p.e_afa);
      d.UMS = d.ERL; d.GL = d.UMS; d.BASIS = d.UMS;
      d.PERS = n(p.e_pers); d.ABSCHR = n(p.e_afa); d.ZINS = n(p.e_zins);
      return d;
    }
    d.AV = n(p.a_immat) + n(p.a_sach) + n(p.a_fin);
    d.UV = n(p.a_vorr) + n(p.a_ford_lul) + n(p.a_sonst_vg) + n(p.a_wp) + n(p.a_liq);
    d.aktiva = d.AV + d.UV + n(p.a_rap) + n(p.a_sonst);
    d.EK = n(p.p_ek);
    d.RST = n(p.p_rst_pens) + n(p.p_rst_st) + n(p.p_rst_sonst);
    d.VB = n(p.p_vb_bank) + n(p.p_vb_lul) + n(p.p_vb_sonst);
    d.passiva = d.EK + d.RST + d.VB + n(p.p_rap) + n(p.p_latst);
    d.FK = d.RST + d.VB + n(p.p_rap) + n(p.p_latst);
    d.kFK = n(p.p_rst_st) + n(p.p_rst_sonst) + n(p.p_vb_kurz);
    d.lFK = n(p.p_rst_pens) + (d.VB - n(p.p_vb_kurz));
    d.GL = n(p.g_umsatz) + n(p.g_bestand) + n(p.g_eigenl);
    d.JUE = d.GL + n(p.g_sbe) - n(p.g_mat) - n(p.g_pers) - n(p.g_abschr) - n(p.g_sba)
      + n(p.g_finertr) - n(p.g_finabschr) - n(p.g_zinsaufw) - n(p.g_ertst) - n(p.g_sonstst);
    d.EBT = d.JUE + n(p.g_ertst);
    d.STGEW = d.EBT;
    d.EBIT = d.EBT + n(p.g_zinsaufw);
    d.EBITDA = d.EBIT + n(p.g_abschr);
    d.UMS = n(p.g_umsatz); d.BASIS = d.GL;
    d.PERS = n(p.g_pers); d.ABSCHR = n(p.g_abschr); d.ZINS = n(p.g_zinsaufw);
    return d;
  }

  /* ---------- Kennzahlen-Katalog ---------- */
  // rule: klassische Finanzierungs-/Liquiditätsregel der BWL-Lehre – KEINE Rechtsnorm
  const KPIS = [
    // Kapitalstruktur
    { id: 'bilanzsumme', cat: 'Kapitalstruktur', name: 'Bilanzsumme', unit: 'eur', formula: 'Summe Aktiva (§ 266 Abs. 2 A.–E. HGB)', calc: (p, d) => d.aktiva },
    { id: 'ekq', cat: 'Kapitalstruktur', name: 'Eigenkapitalquote', unit: 'pct', formula: 'Eigenkapital ÷ Bilanzsumme', calc: (p, d) => div(d.EK, d.aktiva), note: 'Keine allgemeingültige Sollgröße; Aussagekraft nur im Zeit- oder Branchenvergleich.' },
    { id: 'fkq', cat: 'Kapitalstruktur', name: 'Fremdkapitalquote', unit: 'pct', formula: '(Rückstellungen + Verbindlichkeiten + passive RAP + passive latente Steuern) ÷ Bilanzsumme', calc: (p, d) => div(d.FK, d.aktiva) },
    { id: 'vg', cat: 'Kapitalstruktur', name: 'Verschuldungsgrad', unit: 'x', formula: 'Fremdkapital ÷ Eigenkapital', calc: (p, d) => d.EK > 0 ? div(d.FK, d.EK) : null, note: 'Bei Eigenkapital ≤ 0 nicht sinnvoll ermittelbar.',
      rule: { text: 'Vertikale Finanzierungsregel (konservative Fassung): Fremdkapital ≤ Eigenkapital (1 : 1)', ok: v => v <= 1 } },
    { id: 'avi', cat: 'Kapitalstruktur', name: 'Anlagenintensität', unit: 'pct', formula: 'Anlagevermögen ÷ Bilanzsumme', calc: (p, d) => div(d.AV, d.aktiva) },
    { id: 'adg1', cat: 'Kapitalstruktur', name: 'Anlagendeckungsgrad I', unit: 'pct', formula: 'Eigenkapital ÷ Anlagevermögen', calc: (p, d) => d.AV > 0 ? div(d.EK, d.AV) : null,
      rule: { text: 'Goldene Bilanzregel (enge Fassung): Anlagevermögen vollständig durch Eigenkapital gedeckt (≥ 100 %)', ok: v => v >= 1 } },
    { id: 'adg2', cat: 'Kapitalstruktur', name: 'Anlagendeckungsgrad II', unit: 'pct', formula: '(Eigenkapital + langfristiges Fremdkapital) ÷ Anlagevermögen; langfristiges FK = Pensionsrückstellungen + Verbindlichkeiten mit Restlaufzeit > 1 Jahr', calc: (p, d) => d.AV > 0 ? div(d.EK + d.lFK, d.AV) : null,
      rule: { text: 'Goldene Bilanzregel (weite Fassung): Anlagevermögen durch langfristiges Kapital gedeckt (≥ 100 %)', ok: v => v >= 1 } },
    // Liquidität
    { id: 'kfk', cat: 'Liquidität', name: 'Kurzfristiges Fremdkapital', unit: 'eur', formula: 'Steuerrückstellungen + sonstige Rückstellungen + Verbindlichkeiten mit Restlaufzeit ≤ 1 Jahr (Annahme: Steuer- und sonstige Rückstellungen sind kurzfristig)', calc: (p, d) => d.kFK },
    { id: 'liq1', cat: 'Liquidität', name: 'Liquidität 1. Grades', unit: 'pct', formula: 'Kassenbestand/Bankguthaben (B.IV.) ÷ kurzfristiges Fremdkapital', calc: (p, d) => div(n(p.a_liq), d.kFK), note: 'Stichtagsbezogene Größe; ersetzt keine Liquiditätsplanung.' },
    { id: 'liq2', cat: 'Liquidität', name: 'Liquidität 2. Grades', unit: 'pct', formula: '(B.IV. + Wertpapiere B.III. + Forderungen/sonst. VG B.II.) ÷ kurzfristiges Fremdkapital', calc: (p, d) => div(n(p.a_liq) + n(p.a_wp) + n(p.a_ford_lul) + n(p.a_sonst_vg), d.kFK),
      rule: { text: 'Liquiditätsregel (Quick Ratio): ≥ 100 %', ok: v => v >= 1 } },
    { id: 'liq3', cat: 'Liquidität', name: 'Liquidität 3. Grades', unit: 'pct', formula: 'Umlaufvermögen (B.) ÷ kurzfristiges Fremdkapital', calc: (p, d) => div(d.UV, d.kFK),
      rule: { text: 'Liquiditätsregel (Current Ratio, „2 : 1-Regel“): ≥ 200 %', ok: v => v >= 2 } },
    { id: 'wc', cat: 'Liquidität', name: 'Working Capital', unit: 'eur', formula: 'Umlaufvermögen − kurzfristiges Fremdkapital', calc: (p, d) => d.UV - d.kFK },
    // Ergebnis
    { id: 'gl', cat: 'Ergebnis', name: 'Gesamtleistung', unit: 'eur', formula: 'Umsatzerlöse ± Bestandsveränderungen + andere aktivierte Eigenleistungen (§ 275 Abs. 2 Nr. 1–3 HGB)', calc: (p, d) => d.GL },
    { id: 'rohertrag', cat: 'Ergebnis', name: 'Rohertrag', unit: 'eur', formula: 'Gesamtleistung − Materialaufwand', calc: (p, d) => d.GL - n(p.g_mat) },
    { id: 'ebitda', cat: 'Ergebnis', name: 'EBITDA (Definition dieser App)', unit: 'eur', formula: 'EBIT + Abschreibungen (§ 275 Abs. 2 Nr. 7 HGB)', calc: (p, d) => d.EBITDA, note: 'EBIT/EBITDA sind nicht gesetzlich definiert; Definition siehe Formel.' },
    { id: 'ebit', cat: 'Ergebnis', name: 'EBIT (Definition dieser App)', unit: 'eur', formula: 'Jahresergebnis + Steuern vom Einkommen und Ertrag (Nr. 14) + Zinsen und ähnliche Aufwendungen (Nr. 13)', calc: (p, d) => d.EBIT },
    { id: 'ebt', cat: 'Ergebnis', name: 'Ergebnis vor Ertragsteuern', unit: 'eur', formula: 'Jahresergebnis + Steuern vom Einkommen und vom Ertrag (Nr. 14)', calc: (p, d) => d.EBT },
    { id: 'jue', cat: 'Ergebnis', name: 'Jahresergebnis / Gewinn (berechnet)', unit: 'eur', modes: ['bilanz', 'euer'], formula: 'Bilanzierung: Saldo § 275 Abs. 2 Nr. 1–16 HGB; EÜR: Betriebseinnahmen − Betriebsausgaben (§ 4 Abs. 3 EStG)', calc: (p, d) => d.JUE },
    // Rentabilität
    { id: 'ur', cat: 'Rentabilität', name: 'Umsatzrentabilität', unit: 'pct', modes: ['bilanz', 'euer'], formula: 'Jahresergebnis ÷ Umsatzerlöse (EÜR: Gewinn ÷ Summe der Erlöse ohne USt)', calc: (p, d) => div(d.JUE, d.UMS) },
    { id: 'ebitm', cat: 'Rentabilität', name: 'EBIT-Marge', unit: 'pct', formula: 'EBIT ÷ Umsatzerlöse', calc: (p, d) => div(d.EBIT, n(p.g_umsatz)) },
    { id: 'ekr', cat: 'Rentabilität', name: 'Eigenkapitalrentabilität', unit: 'pct', formula: 'Jahresergebnis ÷ Eigenkapital zum Stichtag', calc: (p, d) => d.EK > 0 ? div(d.JUE, d.EK) : null, note: 'Stichtagswert statt Durchschnittskapital; bei EK ≤ 0 nicht ermittelbar.' },
    { id: 'gkr', cat: 'Rentabilität', name: 'Gesamtkapitalrentabilität', unit: 'pct', formula: '(Jahresergebnis + Zinsen und ähnliche Aufwendungen) ÷ Bilanzsumme', calc: (p, d) => div(d.JUE + n(p.g_zinsaufw), d.aktiva) },
    { id: 'zd', cat: 'Rentabilität', name: 'Zinsdeckungsgrad', unit: 'x', modes: ['bilanz', 'euer'], formula: 'EBIT ÷ Zinsen und ähnliche Aufwendungen (EÜR: (Gewinn + Schuldzinsen) ÷ Schuldzinsen)', calc: (p, d) => d.ZINS > 0 ? div(d.EBIT, d.ZINS) : null },
    // Aufwandsstruktur
    { id: 'rq', cat: 'Aufwandsstruktur', name: 'Rohertragsquote', unit: 'pct', formula: 'Rohertrag ÷ Gesamtleistung', calc: (p, d) => div(d.GL - n(p.g_mat), d.GL) },
    { id: 'maq', cat: 'Aufwandsstruktur', name: 'Materialaufwandsquote', unit: 'pct', formula: 'Materialaufwand ÷ Gesamtleistung', calc: (p, d) => div(n(p.g_mat), d.GL) },
    { id: 'paq', cat: 'Aufwandsstruktur', name: 'Personalaufwandsquote', unit: 'pct', modes: ['bilanz', 'euer'], formula: 'Personalaufwand ÷ Gesamtleistung (EÜR: ÷ Summe der Erlöse ohne USt)', calc: (p, d) => div(d.PERS, d.BASIS) },
    { id: 'abq', cat: 'Aufwandsstruktur', name: 'Abschreibungsquote', unit: 'pct', modes: ['bilanz', 'euer'], formula: 'Abschreibungen (Nr. 7) ÷ Gesamtleistung (EÜR: AfA ÷ Summe der Erlöse ohne USt)', calc: (p, d) => div(d.ABSCHR, d.BASIS) },
    { id: 'sbaq', cat: 'Aufwandsstruktur', name: 'Quote sonstige betriebliche Aufwendungen', unit: 'pct', formula: 'Sonstige betriebliche Aufwendungen ÷ Gesamtleistung', calc: (p, d) => div(n(p.g_sba), d.GL) },
    // Finanzkraft
    { id: 'cf', cat: 'Finanzkraft', name: 'Cashflow (vereinfacht)', unit: 'eur', modes: ['bilanz', 'euer'], formula: 'Jahresergebnis + Abschreibungen (Nr. 7 und Nr. 12) + Veränderung Pensionsrückstellungen ggü. Vorperiode (EÜR: Gewinn + AfA)', calc: (p, d, prev) => d.JUE + d.ABSCHR + (d.mode === 'bilanz' ? n(p.g_finabschr) + (prev && modeOf(prev) === 'bilanz' ? n(p.p_rst_pens) - n(prev.p_rst_pens) : 0) : 0), note: 'Vereinfachte indirekte Ermittlung; keine Kapitalflussrechnung nach DRS 21. Bei EÜR: AfA ist nicht zahlungswirksam, Anschaffungsauszahlungen für Anlagegüter sind nicht berücksichtigt.' },
    { id: 'dvg', cat: 'Finanzkraft', name: 'Dynamischer Verschuldungsgrad', unit: 'years', formula: '(Fremdkapital − Kassenbestand/Bankguthaben) ÷ Cashflow (vereinfacht)', calc: (p, d, prev) => { const cf = d.JUE + n(p.g_abschr) + n(p.g_finabschr) + (prev ? n(p.p_rst_pens) - n(prev.p_rst_pens) : 0); return cf > 0 ? div(d.FK - n(p.a_liq), cf) : null; }, note: 'Bei Cashflow ≤ 0 nicht ermittelbar.' },
    // Umschlag
    { id: 'dso', cat: 'Umschlag', name: 'Debitorenlaufzeit', unit: 'days', formula: 'Forderungen aus L. u. L. ÷ Umsatzerlöse × Tage der Periode', calc: (p, d) => div(n(p.a_ford_lul), n(p.g_umsatz)) === null ? null : div(n(p.a_ford_lul), n(p.g_umsatz)) * d.tage, note: 'Forderungen enthalten i. d. R. Umsatzsteuer, Umsatzerlöse nicht – Wert ist daher tendenziell überhöht.' },
    { id: 'dpo', cat: 'Umschlag', name: 'Kreditorenlaufzeit', unit: 'days', formula: 'Verbindlichkeiten aus L. u. L. ÷ Materialaufwand × Tage der Periode', calc: (p, d) => div(n(p.p_vb_lul), n(p.g_mat)) === null ? null : div(n(p.p_vb_lul), n(p.g_mat)) * d.tage, note: 'Verbindlichkeiten aus L. u. L. betreffen auch andere Aufwendungen als Material; Näherungswert.' },
    { id: 'lager', cat: 'Umschlag', name: 'Lagerdauer', unit: 'days', formula: 'Vorräte ÷ Materialaufwand × Tage der Periode', calc: (p, d) => div(n(p.a_vorr), n(p.g_mat)) === null ? null : div(n(p.a_vorr), n(p.g_mat)) * d.tage },
    { id: 'ku', cat: 'Umschlag', name: 'Kapitalumschlag', unit: 'x', formula: 'Umsatzerlöse ÷ Bilanzsumme', calc: (p, d) => div(n(p.g_umsatz), d.aktiva) },
    // Produktivität
    { id: 'uma', cat: 'Produktivität', name: 'Umsatz je Arbeitnehmer', unit: 'eur', modes: ['bilanz', 'euer'], formula: 'Umsatzerlöse bzw. Summe der Erlöse ohne USt ÷ Arbeitnehmer im Jahresdurchschnitt', calc: (p, d) => has(p, 'mitarbeiter') && n(p.mitarbeiter) > 0 ? d.UMS / n(p.mitarbeiter) : null },
    { id: 'pma', cat: 'Produktivität', name: 'Personalaufwand je Arbeitnehmer', unit: 'eur', modes: ['bilanz', 'euer'], formula: 'Personalaufwand ÷ Arbeitnehmer im Jahresdurchschnitt', calc: (p, d) => has(p, 'mitarbeiter') && n(p.mitarbeiter) > 0 ? d.PERS / n(p.mitarbeiter) : null },
    // nur Einnahmenüberschussrechnung (Bezugsgröße der Quoten: Summe der Erlöse ohne USt – entspricht „% Ges.-Erlöse“ der BWA)
    { id: 'e_ein', cat: 'Ergebnis', name: 'Summe der Erlöse (ohne Umsatzsteuer)', unit: 'eur', modes: ['euer'], formula: 'Erlöse aus betrieblicher Tätigkeit + sonstige Erlöse, jeweils ohne USt', calc: (p, d) => d.ERL },
    { id: 'e_kost', cat: 'Ergebnis', name: 'Summe der Kosten', unit: 'eur', modes: ['euer'], formula: 'Summe der Kostenzeilen (Material/Waren bis verschiedene Kosten, einschließlich AfA) – ohne Vorsteuer/USt-Zahlungen, Anzahlungen, Anlagenabgänge und Zahlungszeitpunkt-Korrekturen', calc: (p, d) => d.KOST },
    { id: 'e_ergk', cat: 'Ergebnis', name: 'Erlöse abzüglich Kosten', unit: 'eur', modes: ['euer'], formula: 'Summe der Erlöse − Summe der Kosten (ohne Umsatzsteuer und ohne Zu-/Abflusskorrekturen)', calc: (p, d) => d.ERGK, note: 'Eigene Hilfsgröße dieser App, gesetzlich nicht definiert; zeigt das Ergebnis ohne Umsatzsteuer- und Zahlungszeitpunkt-Effekte.' },
    { id: 'e_aus', cat: 'Ergebnis', name: 'Betriebsausgaben gesamt', unit: 'eur', modes: ['euer'], formula: 'Summe der Kosten + geleistete Anzahlungen + Buchwert Anlagenabgänge + sonstige Aufwendungen + gezahlte Vorsteuer/USt − Korrekturen (abgeflossen, § 11 Abs. 2 EStG)', calc: (p, d) => d.AUS },
    { id: 'e_stgew', cat: 'Ergebnis', name: 'Gewinn zzgl. nicht abziehbarer Betriebsausgaben', unit: 'eur', modes: ['euer'], formula: 'Überschuss + nicht abziehbare Betriebsausgaben (§ 4 Abs. 5 EStG)', calc: (p, d) => d.STGEW },
    { id: 'e_kostq', cat: 'Aufwandsstruktur', name: 'Kostenquote', unit: 'pct', modes: ['euer'], formula: 'Summe der Kosten ÷ Summe der Erlöse', calc: (p, d) => div(d.KOST, d.BASIS) },
    { id: 'e_wq', cat: 'Aufwandsstruktur', name: 'Material-/Fremdleistungsquote', unit: 'pct', modes: ['euer'], formula: '(Material-/Wareneinkauf + Fremdleistungen) ÷ Summe der Erlöse', calc: (p, d) => div(n(p.e_waren) + n(p.e_fremd), d.BASIS) },
    { id: 'e_rq', cat: 'Aufwandsstruktur', name: 'Raumkostenquote', unit: 'pct', modes: ['euer'], formula: 'Raumkosten ÷ Summe der Erlöse', calc: (p, d) => div(n(p.e_raum), d.BASIS) },
    { id: 'e_vq', cat: 'Aufwandsstruktur', name: 'Quote Steuern/Versicherungen/Beiträge', unit: 'pct', modes: ['euer'], formula: 'Steuern, Versicherungen, Beiträge ÷ Summe der Erlöse', calc: (p, d) => div(n(p.e_steuvers), d.BASIS) },
    { id: 'e_kq', cat: 'Aufwandsstruktur', name: 'Kfz-Kostenquote', unit: 'pct', modes: ['euer'], formula: 'Fahrzeugkosten ÷ Summe der Erlöse', calc: (p, d) => div(n(p.e_kfz), d.BASIS) },
    { id: 'e_werbq', cat: 'Aufwandsstruktur', name: 'Werbe-/Reisekostenquote', unit: 'pct', modes: ['euer'], formula: 'Werbe- und Reisekosten ÷ Summe der Erlöse', calc: (p, d) => div(n(p.e_werb), d.BASIS) },
    { id: 'e_iq', cat: 'Aufwandsstruktur', name: 'Instandhaltungsquote', unit: 'pct', modes: ['euer'], formula: 'Instandhaltung, Werkzeuge ÷ Summe der Erlöse', calc: (p, d) => div(n(p.e_instand), d.BASIS) },
    { id: 'e_sq', cat: 'Aufwandsstruktur', name: 'Quote verschiedene/übrige Kosten', unit: 'pct', modes: ['euer'], formula: 'Verschiedene/übrige Kosten ÷ Summe der Erlöse', calc: (p, d) => div(n(p.e_uebrige), d.BASIS) }
  ];
  KPIS.forEach(k => { if (!k.modes) k.modes = ['bilanz']; });
  const KPI = Object.fromEntries(KPIS.map(k => [k.id, k]));
  // Kennzahlen, die für die vorhandenen Perioden ermittelbar sind
  function kpiList(results) {
    const modes = new Set(results.map(r => r.d.mode));
    return KPIS.filter(k => k.modes.some(m => modes.has(m)));
  }
  const RULE_SOURCE = 'Klassische Finanzierungs- und Liquiditätsregeln der Betriebswirtschaftslehre (horizontale/vertikale Finanzierungsregeln). Es handelt sich um Faustregeln – sie sind KEINE Rechtsnormen und keine Bonitätsurteile.';

  /* ---------- Schwellenwerte (Rechtsstand siehe oben) ---------- */
  const GK = {
    kleinst: { bs: 450000, ue: 900000, an: 10, ref: '§ 267a Abs. 1 S. 1 HGB' },
    klein: { bs: 7500000, ue: 15000000, an: 50, ref: '§ 267 Abs. 1 HGB' },
    mittel: { bs: 25000000, ue: 50000000, an: 250, ref: '§ 267 Abs. 2 HGB' }
  };

  function sizeOnDate(p, d) {
    // Ein Unternehmen gehört zur Klasse, wenn es mindestens zwei der drei Merkmale nicht überschreitet.
    const bs = d.aktiva; // Bilanzsumme abzgl. Fehlbetrag (§ 267 Abs. 4a HGB) – Fehlbetrag ist hier nicht in den Aktiva enthalten
    const ue = n(p.g_umsatz);
    const an = has(p, 'mitarbeiter') ? n(p.mitarbeiter) : null;
    const within = t => [bs <= t.bs, ue <= t.ue, an === null ? null : an <= t.an];
    const count = arr => arr.filter(x => x === true).length;
    const unknown = an === null;
    const res = lvl => {
      const w = within(GK[lvl]); const c = count(w);
      if (c >= 2) return true;
      if (unknown && c === 1) return null; // entscheidet die AN-Zahl
      return false;
    };
    for (const lvl of ['kleinst', 'klein', 'mittel']) {
      const r = res(lvl);
      if (r === true) return lvl;
      if (r === null) return 'unbestimmt';
    }
    return 'gross';
  }
  const GK_LABEL = { kleinst: 'Kleinstkapitalgesellschaft (§ 267a HGB)', klein: 'kleine Kapitalgesellschaft (§ 267 Abs. 1 HGB)', mittel: 'mittelgroße Kapitalgesellschaft (§ 267 Abs. 2 HGB)', gross: 'große Kapitalgesellschaft (§ 267 Abs. 3 HGB)', unbestimmt: 'nicht bestimmbar – Arbeitnehmerzahl fehlt' };

  /* KSt-Satz nach § 23 Abs. 1 KStG i. d. F. des Gesetzes für ein steuerliches Investitionssofortprogramm (BGBl. 2025 I Nr. 161) */
  function kstSatz(jahr) {
    const y = +jahr;
    if (!y) return null;
    if (y <= 2027) return 0.15;
    const t = { 2028: 0.14, 2029: 0.13, 2030: 0.12, 2031: 0.11 };
    return t[y] !== undefined ? t[y] : 0.10;
  }

  /* ---------- Prüfpunkte ---------- */
  // level: 'info' | 'hinweis' | 'warnung' | 'kritisch'
  function checks(company, p, d, prev, prevD) {
    const out = [];
    const rf = RF[company.rechtsform] || {};
    const fmt = v => fmtEUR(v);
    const gst = gewstStatus(company);

    // 0 Gewerbesteuerliche Einordnung (Angabe des Anwenders)
    if (!gst) out.push({ level: 'hinweis', title: 'Gewerbesteuerpflicht nicht angegeben', text: 'Bitte in den Unternehmensdaten angeben, ob ein Gewerbebetrieb vorliegt, eine freiberufliche Tätigkeit, eine Befreiung nach § 3 GewStG oder Land- und Forstwirtschaft. Ohne diese Angabe wird kein Steuer-Überschlag erstellt. Die Abgrenzung im Einzelfall trifft die App nicht.', ref: '§ 2 Abs. 1 GewStG; § 15 Abs. 2 EStG' });
    else {
      let t = `Angabe in den Unternehmensdaten: ${GEWST[gst].label}${gst === 'befreit' && company.gewstBefreiung ? ' – ' + company.gewstBefreiung : ''}. Die Einordnung beruht auf dieser Angabe; die App prüft sie nicht.`;
      if (rf.kap && gst === 'pflichtig') t += ' Die Tätigkeit einer Kapitalgesellschaft gilt stets und in vollem Umfang als Gewerbebetrieb (§ 2 Abs. 2 S. 1 GewStG).';
      if (rf.praegung) t += ' Eine GmbH & Co. KG, bei der ausschließlich Kapitalgesellschaften persönlich haftende Gesellschafter und zur Geschäftsführung befugt sind, ist gewerblich geprägt (§ 15 Abs. 3 Nr. 2 EStG).';
      if (rf.pg && !rf.praegung && gst === 'freiberuflich') t += ' Achtung Personengesellschaft: Übt die Gesellschaft auch eine gewerbliche Tätigkeit aus, gilt ihre Tätigkeit insgesamt als Gewerbebetrieb (Abfärbewirkung, § 15 Abs. 3 Nr. 1 EStG). Zudem müssen alle Gesellschafter die freiberuflichen Voraussetzungen erfüllen – im Einzelfall durch den Steuerberater prüfen lassen.';
      if (gst === 'befreit' && rf.kap) t += ' Eine Befreiung von der Gewerbesteuer bewirkt nicht automatisch eine Befreiung von der Körperschaftsteuer (z. B. § 5 Abs. 1 Nr. 9 KStG bei Gemeinnützigkeit) – diese wird im Überschlag nicht berücksichtigt.';
      out.push({ level: 'info', title: 'Gewerbesteuerliche Einordnung', text: t, ref: GEWST[gst].ref });
    }

    if (d.mode === 'euer') {
      // EÜR: Zulässigkeit und Hinweise
      out.push({ level: 'info', title: 'Gewinnermittlung durch Einnahmenüberschussrechnung', text: 'Erfasst ist eine Einnahmenüberschussrechnung. Sie folgt dem Zufluss- und Abflussprinzip (§ 11 EStG); die Kennzahlen zeigen daher Zahlungsgrößen, nicht periodengerecht abgegrenzte Aufwendungen und Erträge. Bilanzkennzahlen (Kapitalstruktur, Liquiditätsgrade, Finanzierungsregeln, Größenklasse) sind nicht ermittelbar.', ref: '§ 4 Abs. 3 EStG; § 11 EStG' });
      if (rf.kaufmann && !rf.ek) {
        out.push({ level: 'warnung', title: 'Einnahmenüberschussrechnung bei dieser Rechtsform unzulässig', text: `Die Einnahmenüberschussrechnung ist nur zulässig, wenn keine gesetzliche Verpflichtung besteht, Bücher zu führen und regelmäßig Abschlüsse zu machen (§ 4 Abs. 3 S. 1 EStG). ${company.rechtsform} ist Kaufmann (Handelsgesellschaft) und nach § 238 Abs. 1 HGB buchführungspflichtig; diese Pflicht gilt auch steuerlich (§ 140 AO).`, ref: '§ 4 Abs. 3 S. 1 EStG; § 238 Abs. 1 HGB; § 6 Abs. 1 HGB; § 140 AO' });
      } else if (rf.ek) {
        out.push({ level: 'hinweis', title: 'Einzelkaufmann: Buchführungspflicht prüfen', text: 'Einzelkaufleute sind grundsätzlich nach § 238 Abs. 1 HGB buchführungspflichtig; eine Einnahmenüberschussrechnung ist nur bei Befreiung nach § 241a HGB möglich. Die aktuellen Schwellenwerte des § 241a HGB kann ich nicht nachschlagen – bitte prüfen.', ref: '§ 4 Abs. 3 S. 1 EStG; §§ 238, 241a HGB', unverified: true });
      }
      if (p.quelle && /bwa/i.test(p.quelle)) {
        out.push({ level: 'hinweis', title: 'Datengrundlage: betriebswirtschaftliche Auswertung (BWA)', text: `Die Werte stammen aus ${p.quelle}. Eine BWA ist eine gesetzlich nicht geregelte, vorläufige Auswertung der laufenden Buchführung. Abschlussbuchungen (z. B. Abschreibungen, Entnahmen und unentgeltliche Wertabgaben, nicht abziehbare Betriebsausgaben) können zu einem anderen Gewinn führen als in der Einnahmenüberschussrechnung, die nach amtlich vorgeschriebenem Datensatz an das Finanzamt übermittelt wird. Alle Kennzahlen stehen unter diesem Vorbehalt.`, ref: '§ 4 Abs. 3 EStG; § 60 Abs. 4 EStDV' });
      }
      if (has(p, 'e_gewinn_lt') && Math.abs(n(p.e_gewinn_lt) - d.JUE) > 1) {
        out.push({ level: 'warnung', title: 'Gewinn weicht ab', text: `Berechnet: ${fmt(d.JUE)}, lt. Unterlage (EÜR bzw. BWA): ${fmt(n(p.e_gewinn_lt))}. Vermutlich fehlen Positionen oder Vorzeichen sind vertauscht (Ausgaben positiv eingeben). Hinweis: Hinzurechnungen nicht abziehbarer Betriebsausgaben sind im berechneten Wert nicht enthalten.`, ref: '§ 4 Abs. 3 EStG' });
      }
      else if (has(p, 'e_gewinn_lt')) out.push({ level: 'info', title: 'Abstimmung mit der Unterlage', text: `Der berechnete Überschuss (${fmt(d.JUE)}) stimmt mit dem Wert lt. Unterlage überein.`, ref: '§ 4 Abs. 3 EStG' });
    } else {
      // 1 Bilanzidentität
      const diff = d.aktiva - d.passiva;
      if (d.aktiva === 0 && d.passiva === 0) {
        out.push({ level: 'hinweis', title: 'Keine Bilanzdaten erfasst', text: 'Bilanzkennzahlen und Größenklasse können nicht ermittelt werden. Falls der Gewinn durch Einnahmenüberschussrechnung ermittelt wird, bitte bei der Periode „Einnahmenüberschussrechnung“ wählen.', ref: '' });
      } else if (Math.abs(diff) > 1) {
        out.push({ level: 'warnung', title: 'Bilanz nicht ausgeglichen', text: `Summe Aktiva (${fmt(d.aktiva)}) und Summe Passiva (${fmt(d.passiva)}) weichen um ${fmt(diff)} voneinander ab. Bitte Eingaben prüfen – alle Bilanzkennzahlen stehen unter diesem Vorbehalt.`, ref: 'Bilanzidentität; Gliederung § 266 HGB' });
      } else {
        out.push({ level: 'info', title: 'Bilanz ausgeglichen', text: `Summe Aktiva = Summe Passiva = ${fmt(d.aktiva)}.`, ref: '§ 266 HGB' });
      }
      if (n(p.p_vb_kurz) > d.VB + 0.5) out.push({ level: 'warnung', title: 'Restlaufzeit-Angabe unplausibel', text: '„davon Restlaufzeit ≤ 1 Jahr“ ist größer als die Summe der Verbindlichkeiten.', ref: '§ 268 Abs. 5 S. 1 HGB' });
      if (has(p, 'g_jue_lt') && Math.abs(n(p.g_jue_lt) - d.JUE) > 1) {
        out.push({ level: 'warnung', title: 'Jahresergebnis weicht ab', text: `Berechnet: ${fmt(d.JUE)}, lt. Abschluss: ${fmt(n(p.g_jue_lt))}. Vermutlich fehlen GuV-Positionen oder Vorzeichen sind vertauscht (Aufwendungen positiv eingeben).`, ref: '§ 275 Abs. 2 HGB' });
      }
      // Größenklasse
      if (rf.kap && d.aktiva > 0) {
        if ((n(p.monate) || 12) !== 12) {
          out.push({ level: 'hinweis', title: 'Größenklasse nicht bestimmt', text: 'Die Umsatzerlöse sind auf die zwölf Monate vor dem Abschlussstichtag zu beziehen; die erfasste Periode umfasst nicht 12 Monate.', ref: '§ 267 Abs. 1, 2 HGB' });
        } else {
          const now = sizeOnDate(p, d);
          let text = `Merkmale am Stichtag: Bilanzsumme ${fmt(d.aktiva)}, Umsatzerlöse ${fmt(n(p.g_umsatz))}, Arbeitnehmer ${has(p, 'mitarbeiter') ? n(p.mitarbeiter) : 'nicht erfasst'}. Einordnung an diesem Stichtag: ${GK_LABEL[now]}. `;
          text += 'Schwellenwerte: Kleinst 450.000 € / 900.000 € / 10 AN; klein 7.500.000 € / 15.000.000 € / 50 AN; mittelgroß 25.000.000 € / 50.000.000 € / 250 AN (jeweils zwei von drei Merkmalen nicht überschritten). ';
          if (prev && prevD && prevD.mode === 'bilanz') {
            const before = sizeOnDate(prev, prevD);
            text += before === now ? `Vorperiode gleiche Einordnung – die Rechtsfolgen knüpfen an zwei aufeinanderfolgende Abschlussstichtage an (§ 267 Abs. 4 S. 1 HGB).` : `Vorperiode: ${GK_LABEL[before]}. Die Rechtsfolgen treten erst ein, wenn die Merkmale an zwei aufeinanderfolgenden Abschlussstichtagen über- bzw. unterschritten werden (§ 267 Abs. 4 S. 1 HGB).`;
          } else {
            text += 'Rechtsfolgen erst bei Über-/Unterschreiten an zwei aufeinanderfolgenden Abschlussstichtagen (§ 267 Abs. 4 S. 1 HGB) – Vorperiode zur Prüfung erfassen.';
          }
          if (now === 'mittel' || now === 'gross') text += ' Nicht kleine Kapitalgesellschaften unterliegen der Abschlussprüfungspflicht (§ 316 Abs. 1 HGB).';
          if (rf.s264a) text += ' Für die GmbH & Co. KG gelten die Vorschriften über Kapitalgesellschaften nach Maßgabe des § 264a HGB.';
          out.push({ level: (now === 'mittel' || now === 'gross') ? 'hinweis' : 'info', title: 'Größenklasse', text, ref: '§§ 267, 267a HGB (Schwellenwerte i. d. F. ab 17.04.2024)' });
        }
      }
      // Negatives Eigenkapital
      if (d.aktiva > 0 && d.EK < 0) {
        let t = `Das Eigenkapital ist negativ (${fmt(d.EK)}). Bei Kapitalgesellschaften ist ein Überschuss der Passivposten über die Aktivposten am Schluss der Aktivseite als „Nicht durch Eigenkapital gedeckter Fehlbetrag“ auszuweisen (§ 268 Abs. 3 HGB). `;
        t += 'Eine bilanzielle Überschuldung ist nicht gleichbedeutend mit der insolvenzrechtlichen Überschuldung (§ 19 Abs. 2 InsO: Fortführungsprognose, Bewertung zu Liquidationswerten). Die Geschäftsleitung sollte die Insolvenzantragspflicht (§ 15a InsO) unverzüglich durch einen Rechtsanwalt oder Steuerberater prüfen lassen. Diese App trifft dazu keine Feststellung.';
        out.push({ level: 'kritisch', title: 'Negatives Eigenkapital', text: t, ref: '§ 268 Abs. 3 HGB; §§ 15a, 19 InsO' });
      }
      // Verlust der Hälfte des Stamm-/Grundkapitals
      if ((rf.gmbh || rf.ag) && has(p, 'p_gez') && n(p.p_gez) > 0 && d.EK < n(p.p_gez) / 2) {
        const norm = rf.ag ? '§ 92 Abs. 1 AktG (unverzügliche Einberufung der Hauptversammlung durch den Vorstand)' : '§ 49 Abs. 3 GmbHG (unverzügliche Einberufung der Gesellschafterversammlung durch die Geschäftsführer)';
        out.push({ level: 'kritisch', title: 'Indikator: Verlust der Hälfte des ' + (rf.ag ? 'Grundkapitals' : 'Stammkapitals'), text: `Das bilanzielle Eigenkapital (${fmt(d.EK)}) unterschreitet die Hälfte des gezeichneten Kapitals (${fmt(n(p.p_gez) / 2)}). Ergibt sich dies aus der Jahresbilanz oder einer unterjährigen Bilanz, besteht die Pflicht nach ${norm}. Ob die Voraussetzungen im Einzelfall vorliegen, ist rechtlich zu prüfen.`, ref: rf.ag ? '§ 92 Abs. 1 AktG' : '§ 49 Abs. 3 GmbHG' });
      }
      // UG – gesetzliche Rücklage
      if (rf.ug && d.JUE > 0) {
        out.push({ level: 'hinweis', title: 'UG: gesetzliche Rücklage', text: `In der Bilanz ist eine gesetzliche Rücklage zu bilden, in die ein Viertel des um einen Verlustvortrag aus dem Vorjahr geminderten Jahresüberschusses einzustellen ist. Ohne Verlustvortrag: 25 % × ${fmt(d.JUE)} = ${fmt(d.JUE * 0.25)}. Einen Verlustvortrag kann die App nicht berücksichtigen, da er nicht erfasst wird.`, ref: '§ 5a Abs. 3 S. 1 GmbHG' });
      }
    }

    // Zinsschranke
    if (d.ZINS >= 3000000) {
      out.push({ level: 'hinweis', title: 'Zinsschranke prüfen', text: `Die Zinsaufwendungen betragen ${fmt(d.ZINS)}. Die Zinsschranke greift nicht, wenn der Betrag der Zinsaufwendungen, soweit er die Zinserträge übersteigt, weniger als 3 Mio. € beträgt. Der steuerliche Zinssaldo ist durch den Steuerberater zu ermitteln.`, ref: '§ 4h Abs. 2 S. 1 Buchst. a EStG; § 8a KStG' });
    }

    // Steuerliche Buchführungspflicht § 141 AO – nur gewerbliche Unternehmer sowie Land- und Forstwirte, die nicht bereits nach § 140 AO buchführungspflichtig sind
    if (!rf.kaufmann || rf.ek) {
      const umsatz = d.UMS, gewinn = d.STGEW;
      if (gst === 'freiberuflich') {
        out.push({ level: 'info', title: 'Keine Buchführungspflicht nach § 141 AO', text: '§ 141 AO gilt nur für gewerbliche Unternehmer sowie Land- und Forstwirte. Bei Einkünften aus selbständiger Arbeit (§ 18 EStG) besteht danach keine Buchführungspflicht; der Gewinn kann durch Einnahmenüberschussrechnung ermittelt werden (§ 4 Abs. 3 EStG).', ref: '§ 141 Abs. 1 AO; § 4 Abs. 3 EStG' });
      } else if (gst) {
        const over = umsatz > 800000 || gewinn > 80000;
        let t = `Gewerbliche Unternehmer sowie Land- und Forstwirte, die nicht bereits nach § 140 AO buchführungspflichtig sind, werden buchführungspflichtig bei einem Gesamtumsatz i. S. d. § 19 UStG von mehr als 800.000 € im Kalenderjahr oder einem Gewinn von mehr als 80.000 € (Wirtschaftsjahre ab 01.01.2024). Die Pflicht beginnt erst nach Mitteilung durch die Finanzbehörde (§ 141 Abs. 2 AO). Erfasst: Umsatz/Betriebseinnahmen ${fmt(umsatz)}, Gewinn (Näherung) ${fmt(gewinn)}${over ? ' – mindestens eine Grenze überschritten' : ''}. Umsatzerlöse bzw. Betriebseinnahmen und Gesamtumsatz nach UStG sind nicht identisch.`;
        if (gst === 'luf') t += ' Für Land- und Forstwirte gibt es weitere Merkmale (u. a. Wirtschaftswert der selbst bewirtschafteten Flächen), die die App nicht prüft.';
        if (rf.ek) t += ' Für Einzelkaufleute gilt vorrangig die handelsrechtliche Pflicht (§§ 238, 241a HGB).';
        out.push({ level: over && d.mode === 'euer' ? 'hinweis' : 'info', title: 'Steuerliche Buchführungspflicht (§ 141 AO)', text: t, ref: '§ 141 Abs. 1, 2 AO' });
      }
    }
    return out;
  }

  /* ---------- Steuer-Überschlag (stark vereinfacht, offen gekennzeichnet) ---------- */
  function taxEstimate(company, p, d, jahr) {
    const rf = RF[company.rechtsform];
    const gst = gewstStatus(company);
    if (!rf) return { available: false, reason: 'Rechtsform fehlt.' };
    if (!gst) return { available: false, reason: 'Bitte in den Unternehmensdaten angeben, ob die Tätigkeit gewerbesteuerpflichtig ist (Gewerbebetrieb, freier Beruf, Befreiung nach § 3 GewStG oder Land- und Forstwirtschaft).' };
    if ((n(p.monate) || 12) !== 12) return { available: false, reason: 'Nur für ein volles Wirtschaftsjahr (12 Monate) berechenbar.' };
    const hebesatz = +company.hebesatz;
    if (gst === 'pflichtig' && !hebesatz) return { available: false, reason: 'Gewerbesteuer-Hebesatz (in den Unternehmensdaten) erforderlich.' };
    const steps = [];
    const ebt = d.STGEW;
    if (d.mode === 'euer') steps.push(['Gewinn lt. Einnahmenüberschussrechnung zzgl. nicht abziehbarer Betriebsausgaben (Ausgangsgröße)', ebt, '§ 4 Abs. 3, Abs. 5 EStG']);
    else steps.push(['Ergebnis vor Ertragsteuern (Ausgangsgröße, Näherung für den steuerlichen Gewinn)', ebt, 'Ertragsteuern sind keine Betriebsausgaben (§ 4 Abs. 5b EStG, § 10 Nr. 2 KStG)']);
    let gewst = 0, mb = 0;
    if (gst === 'pflichtig') {
      const summe = n(p.s_entgelt_schulden) + 0.2 * n(p.s_miete_bew) + 0.5 * n(p.s_miete_unbew) + 0.25 * n(p.s_lizenz);
      const hinz = Math.max(0, summe - 200000) * 0.25;
      steps.push(['Summe der Finanzierungsanteile (Entgelte 100 %, bewegl. Mieten 20 %, unbewegl. Mieten 50 %, Lizenzen 25 %)', summe, '§ 8 Nr. 1 Buchst. a, d, e, f GewStG']);
      steps.push(['Hinzurechnung: 25 % des 200.000 € übersteigenden Betrags', hinz, '§ 8 Nr. 1 GewStG']);
      let ge = ebt + hinz;
      steps.push(['Gewerbeertrag vor Kürzungen (Kürzungen nach § 9 GewStG nicht berücksichtigt)', ge, '§ 7 GewStG']);
      ge = Math.floor(Math.max(0, ge) / 100) * 100;
      steps.push(['Abrundung auf volle 100 €', ge, '§ 11 Abs. 1 S. 3 GewStG']);
      if (rf.person && !rf.kap) {
        ge = Math.max(0, ge - 24500);
        steps.push(['Abzüglich Freibetrag 24.500 € (natürliche Personen, Personengesellschaften)', ge, '§ 11 Abs. 1 S. 3 Nr. 1 GewStG']);
      } else if (rf.s264a) {
        ge = Math.max(0, ge - 24500);
        steps.push(['Abzüglich Freibetrag 24.500 € (Personengesellschaft)', ge, '§ 11 Abs. 1 S. 3 Nr. 1 GewStG']);
      }
      mb = ge * 0.035;
      steps.push(['Steuermessbetrag (Steuermesszahl 3,5 %)', mb, '§ 11 Abs. 2 GewStG']);
      gewst = mb * hebesatz / 100;
      steps.push([`Gewerbesteuer (Hebesatz ${hebesatz} %)`, gewst, '§ 16 GewStG']);
    } else {
      const why = gst === 'freiberuflich' ? 'Keine Gewerbesteuer: Steuergegenstand ist nur der Gewerbebetrieb; die Ausübung eines freien Berufs bzw. andere selbständige Arbeit ist kein Gewerbebetrieb (lt. Angabe in den Unternehmensdaten)'
        : gst === 'luf' ? 'Keine Gewerbesteuer: Land- und Forstwirtschaft ist kein Gewerbebetrieb (lt. Angabe in den Unternehmensdaten)'
        : 'Keine Gewerbesteuer: Befreiung nach § 3 GewStG' + (company.gewstBefreiung ? ' (' + company.gewstBefreiung + ')' : '') + ' (lt. Angabe in den Unternehmensdaten)';
      steps.push([why, 0, GEWST[gst].ref + (gst === 'befreit' && company.gewstBefreiung ? '; ' + company.gewstBefreiung : '')]);
    }
    const res = { available: true, steps, gewst, messbetrag: mb, kst: null, solz: null, gewstStatus: gst };
    if (rf.kap && !rf.person) {
      const satz = kstSatz(jahr);
      if (satz === null) {
        res.kstReason = 'Kein Geschäftsjahr angegeben – KSt-Satz nicht bestimmbar.';
      } else {
        const zve = Math.max(0, ebt);
        res.kst = zve * satz;
        res.solz = res.kst * 0.055;
        steps.push([`Körperschaftsteuer ${String(satz * 100).replace('.', ',')} % auf Ergebnis vor Ertragsteuern (Näherung für das zu versteuernde Einkommen)`, res.kst, '§ 23 Abs. 1 KStG']);
        steps.push(['Solidaritätszuschlag 5,5 % der Körperschaftsteuer', res.solz, '§ 4 S. 1 SolZG']);
      }
    } else if (rf.person && gst === 'pflichtig') {
      res.person = true;
      steps.push(['Anrechnung auf die Einkommensteuer der Gesellschafter/des Inhabers: bis zum 4,0-fachen des Messbetrags, höchstens tatsächlich zu zahlende Gewerbesteuer', Math.min(mb * 4, gewst), '§ 35 Abs. 1 EStG']);
    }
    res.summe = gewst + (res.kst || 0) + (res.solz || 0);
    res.gebucht = d.mode === 'bilanz' ? n(p.g_ertst) : null;
    res.limits = [
      d.mode === 'euer' ? 'Die Einnahmenüberschussrechnung kann weitere steuerliche Korrekturen enthalten, die hier nicht erfasst sind (z. B. Investitionsabzugsbetrag § 7g EStG, Hinzurechnungen nach § 4 Abs. 4a EStG).' : 'Handelsbilanzergebnis ≠ steuerlicher Gewinn (Abweichungen Steuerbilanz, nicht abziehbare Betriebsausgaben, steuerfreie Erträge z. B. § 8b KStG, außerbilanzielle Korrekturen).',
      'Verlustvorträge (§ 10d EStG, § 10a GewStG) und Kürzungen (§ 9 GewStG) werden nicht berücksichtigt.',
      'Organschaft, Zerlegung auf mehrere Gemeinden und Sonderregelungen werden nicht berücksichtigt.',
      'Die gewerbesteuerliche Einordnung beruht auf der Angabe in den Unternehmensdaten und wird von der App nicht geprüft.',
      'Einkommensteuer von Personenunternehmern hängt von persönlichen Verhältnissen ab und wird nicht berechnet.',
      'Dieser Überschlag ist keine Hilfeleistung in Steuersachen; maßgeblich ist die Steuerberechnung durch eine nach §§ 2, 3 StBerG befugte Person.'
    ];
    return res;
  }

  function suggestionActions(id) { return (id === 'maq' || id === 'e_wq') ? ['Einkaufspreise und Lieferantenkonditionen verhandeln', 'Preisweitergabe an Kunden prüfen'] : id === 'e_rq' ? ['Flächenbedarf und Mietkonditionen prüfen'] : id === 'e_kq' ? ['Fahrzeugnutzung, Fahrzeugkosten und Finanzierungsform (Kauf/Leasing) vergleichen'] : id === 'e_vq' ? ['Versicherungsverträge und Beitragsverpflichtungen auf Bedarf und Konditionen prüfen'] : id === 'e_werbq' ? ['Werbemaßnahmen und Reisen auf ihren Beitrag zu den Erlösen prüfen', 'Reiserichtlinie und Buchungskonditionen prüfen'] : id === 'e_iq' ? ['Instandhaltungsbedarf und Ersatzinvestitionen planen'] : id === 'e_kostq' ? ['Kostenzeilen mit dem stärksten Anstieg einzeln analysieren (siehe Mehrjahresvergleich)', 'Preise und Kalkulation überprüfen'] : id === 'paq' ? ['Kapazitätsauslastung und Produktivität prüfen', 'Prozesse auf Automatisierungspotenzial prüfen'] : id === 'abq' ? ['Prüfen, ob die Investitionen der Vorjahre zu entsprechenden Mehrerlösen oder Einsparungen führen', 'Investitionsplanung mit Liquiditätsplanung abstimmen'] : id === 'e_sq' ? ['Einzelkonten der verschiedenen Kosten analysieren', 'Verträge (Dienstleister, Abonnements, Beratung) überprüfen'] : ['Einzelpositionen der sonstigen betrieblichen Aufwendungen analysieren', 'Verträge (Versicherungen, Mieten, Dienstleister) überprüfen']; }
  /* ---------- Optimierungsansätze (aus Regelabweichungen/Entwicklungen abgeleitet) ---------- */
  function suggestions(p, d, k, kPrev) {
    const s = [];
    const v = id => k[id] ? k[id].value : null;
    const vp = id => kPrev && kPrev[id] ? kPrev[id].value : null;
    if (v('liq2') !== null && v('liq2') < 1) s.push({ area: 'Liquidität', kpi: 'Liquidität 2. Grades', finding: `Liquidität 2. Grades ${pct(v('liq2'))} (< 100 %): Das kurzfristige Fremdkapital ist nicht durch liquide Mittel und kurzfristige Forderungen gedeckt.`, actions: ['Liquiditätsplanung (13-Wochen-Vorschau) einführen bzw. prüfen', 'Fristenkongruenz prüfen: kurzfristig finanzierte langfristige Vermögenswerte umfinanzieren', 'Forderungseinzug beschleunigen (siehe Debitorenlaufzeit)'] });
    if (v('liq3') !== null && v('liq3') < 2 && !(v('liq2') !== null && v('liq2') < 1)) s.push({ area: 'Liquidität', kpi: 'Liquidität 3. Grades', finding: `Liquidität 3. Grades ${pct(v('liq3'))} unter der 2 : 1-Regel.`, actions: ['Höhe und Umschlag der Vorräte prüfen', 'Kurzfristige Finanzierungen auf Umschuldung in langfristige Darlehen prüfen'] });
    if (v('adg2') !== null && v('adg2') < 1) s.push({ area: 'Finanzierung', kpi: 'Anlagendeckungsgrad II', finding: `Anlagendeckungsgrad II ${pct(v('adg2'))}: Teile des Anlagevermögens sind kurzfristig finanziert.`, actions: ['Langfristige Finanzierung (Darlehen mit passender Laufzeit, Leasing, Eigenkapital) für Anlageinvestitionen prüfen', 'Investitionsplanung an Finanzierungslaufzeiten ausrichten'] });
    if (v('vg') !== null && v('vg') > 1) s.push({ area: 'Finanzierung', kpi: 'Verschuldungsgrad', finding: `Verschuldungsgrad ${v('vg').toFixed(2).replace('.', ',')} (Fremdkapital > Eigenkapital).`, actions: ['Thesaurierung von Gewinnen prüfen', 'Eigenkapitalzuführung oder eigenkapitalähnliche Mittel (z. B. Nachrangdarlehen) prüfen', 'Nicht betriebsnotwendiges Vermögen identifizieren und zur Tilgung einsetzen'] });
    if (v('ekq') !== null && vp('ekq') !== null && v('ekq') < vp('ekq')) s.push({ area: 'Finanzierung', kpi: 'Eigenkapitalquote', finding: `Eigenkapitalquote gesunken von ${pct(vp('ekq'))} auf ${pct(v('ekq'))}.`, actions: ['Ursachen analysieren (Verlust, Ausschüttung, Bilanzverlängerung)', 'Ausschüttungspolitik überprüfen'] });
    if (v('dso') !== null && vp('dso') !== null && v('dso') > vp('dso')) s.push({ area: 'Working Capital', kpi: 'Debitorenlaufzeit', finding: `Debitorenlaufzeit gestiegen von ${Math.round(vp('dso'))} auf ${Math.round(v('dso'))} Tage.`, actions: ['Zahlungsziele und Mahnwesen prüfen', 'Rechnungsstellung beschleunigen', 'Skonto- oder Factoring-Angebote wirtschaftlich vergleichen'] });
    if (v('lager') !== null && vp('lager') !== null && v('lager') > vp('lager')) s.push({ area: 'Working Capital', kpi: 'Lagerdauer', finding: `Lagerdauer gestiegen von ${Math.round(vp('lager'))} auf ${Math.round(v('lager'))} Tage.`, actions: ['Ladenhüter und Mindestbestände prüfen (ABC-/XYZ-Analyse)', 'Bestellmengen und Lieferzeiten mit Lieferanten abstimmen'] });
    if (v('jue') !== null && v('jue') < 0) s.push({ area: 'Ergebnis', kpi: 'Jahresergebnis / Gewinn', finding: `${d.mode === 'euer' ? 'Verlust lt. Einnahmenüberschussrechnung' : 'Jahresfehlbetrag'} ${fmtEUR(v('jue'))}.`, actions: ['Deckungsbeitragsrechnung je Produkt/Kunde/Leistung erstellen', 'Preise und Kalkulation überprüfen', 'Kostenstrukturen (Material, Personal, sonstige Aufwendungen) mit Vorjahr vergleichen'] });
    ['maq', 'paq', 'sbaq', 'e_kostq', 'e_wq', 'e_rq', 'e_vq', 'e_kq', 'e_werbq', 'e_iq', 'e_sq'].forEach(id => {
      if (v(id) !== null && vp(id) !== null && v(id) - vp(id) > 0.02) s.push({ area: 'Kosten', kpi: KPI[id].name, finding: `${KPI[id].name} gestiegen von ${pct(vp(id))} auf ${pct(v(id))} (+${((v(id) - vp(id)) * 100).toFixed(1).replace('.', ',')} Prozentpunkte).`, actions: suggestionActions(id) });
    });
    if (v('zd') !== null && v('zd') < 1) s.push({ area: 'Finanzierung', kpi: 'Zinsdeckungsgrad', finding: `EBIT deckt die Zinsaufwendungen nicht (Zinsdeckungsgrad ${v('zd').toFixed(2).replace('.', ',')}).`, actions: ['Finanzierungskonditionen nachverhandeln bzw. umschulden', 'Ertragskraft stärken (siehe Ergebnis)'] });
    return s;
  }


  /* ---------- Mehrjahresvergleich (Zeitraum-Analyse) ---------- */
  // Rein rechnerische Gegenüberstellung der erfassten Perioden; Formeln siehe MULTI_METHOD.
  const MULTI_METHOD = [
    'Veränderung zum Vorjahr: letzter Wert − vorletzter Wert; in % bezogen auf den Betrag des vorletzten Wertes.',
    'Veränderung im Zeitraum: letzter Wert − erster Wert; in % bezogen auf den Betrag des ersten Wertes.',
    'Ø = arithmetisches Mittel der Jahreswerte. Bei Quoten: Veränderung in Prozentpunkten (Pp.).',
    'Ø jährliche Wachstumsrate (CAGR) = (letzter Wert ÷ erster Wert)^(1 ÷ Anzahl Jahre zwischen erstem und letztem Jahr) − 1; nur bei positiven Werten berechenbar.'
  ];
  function multiYear(results) {
    const N = results.length;
    if (N < 2) return null;
    const allE = results.every(r => r.d.mode === 'euer');
    const years = results.map(r => r.period.label);
    const y0 = +results[0].period.jahr, y1 = +results[N - 1].period.jahr;
    const span = y0 && y1 && y1 > y0 ? y1 - y0 : N - 1;
    const months = results.map(r => n(r.period.monate) || 12);
    const rows = [];
    const add = (name, unit, vals, o = {}) => {
      if (vals.every(v => v === null || v === undefined || (o.skipZero && Math.abs(v) < 0.005))) return;
      const first = vals[0], last = vals[N - 1], prev = vals[N - 2];
      const ok = v => v !== null && v !== undefined && isFinite(v);
      const row = { name, unit, vals, group: o.group || '', strong: !!o.strong, id: o.id || name };
      row.dPrev = ok(last) && ok(prev) ? last - prev : null;
      row.dAll = ok(last) && ok(first) ? last - first : null;
      if (unit === 'eur') {
        row.dPrevPct = ok(row.dPrev) && prev ? row.dPrev / Math.abs(prev) : null;
        row.dAllPct = ok(row.dAll) && first ? row.dAll / Math.abs(first) : null;
        row.cagr = ok(first) && ok(last) && first > 0 && last > 0 ? Math.pow(last / first, 1 / span) - 1 : null;
      }
      const vv = vals.filter(ok);
      row.avg = vv.length === N ? vv.reduce((a, b) => a + b, 0) / N : null;
      row.sum = unit === 'eur' && o.flow && vv.length === N ? vv.reduce((a, b) => a + b, 0) : null;
      rows.push(row);
    };
    const kv = id => results.map(r => r.k[id] ? r.k[id].value : null);
    if (allE) {
      const f = k => results.map(r => n(r.period[k]));
      add('Summe der Erlöse (ohne USt)', 'eur', results.map(r => r.d.ERL), { group: 'Erlöse und Kosten (ohne Umsatzsteuer)', strong: true, flow: true, id: 'ERL' });
      ['e_einnahmen', 'e_sonst_erl'].forEach(k => add('davon ' + FIELD[k].short, 'eur', f(k), { group: 'Erlöse und Kosten (ohne Umsatzsteuer)', flow: true, skipZero: true, id: k }));
      EUER_KOSTEN.forEach(k => add(FIELD[k].short, 'eur', f(k), { group: 'Erlöse und Kosten (ohne Umsatzsteuer)', flow: true, skipZero: true, id: k }));
      add('Summe der Kosten', 'eur', results.map(r => r.d.KOST), { group: 'Erlöse und Kosten (ohne Umsatzsteuer)', strong: true, flow: true, id: 'KOST' });
      add('Erlöse abzüglich Kosten', 'eur', results.map(r => r.d.ERGK), { group: 'Erlöse und Kosten (ohne Umsatzsteuer)', strong: true, flow: true, id: 'ERGK' });
      add('Betriebseinnahmen (inkl. USt, Zu-/Abflusskorrekturen)', 'eur', results.map(r => r.d.EIN), { group: 'Einnahmenüberschussrechnung (§ 4 Abs. 3 EStG)', flow: true, id: 'EIN' });
      add('Betriebsausgaben (inkl. Vorsteuer/USt-Zahlungen, Korrekturen)', 'eur', results.map(r => r.d.AUS), { group: 'Einnahmenüberschussrechnung (§ 4 Abs. 3 EStG)', flow: true, id: 'AUS' });
      add('Überschuss / Gewinn (berechnet)', 'eur', results.map(r => r.d.JUE), { group: 'Einnahmenüberschussrechnung (§ 4 Abs. 3 EStG)', strong: true, flow: true, id: 'JUE' });
      ['ur', 'e_kostq', 'e_wq', 'paq', 'e_rq', 'e_vq', 'e_kq', 'e_werbq', 'e_iq', 'abq', 'e_sq'].forEach(id => add(KPI[id].name, 'pct', kv(id), { group: 'Quoten (Anteil an der Summe der Erlöse)', skipZero: true, id }));
    } else {
      kpiList(results).filter(k => k.unit === 'eur' || k.unit === 'pct').forEach(k => add(k.name, k.unit, kv(k.id), { group: k.cat, flow: k.unit === 'eur' && ['Ergebnis', 'Finanzkraft'].includes(k.cat), id: k.id }));
    }
    const R = id => rows.find(r => r.id === id);
    const findings = [], sugg = [];
    const a = years[0], b = years[N - 1];
    const pp = v => (v * 100).toFixed(1).replace('.', ',').replace('-', '−') + ' Pp.';
    const sgn = v => (v > 0 ? '+' : '') ;
    const erl = R(allE ? 'ERL' : 'gl') || R('ERL');
    if (erl && erl.dAll !== null) findings.push(`${allE ? 'Summe der Erlöse' : erl.name}: ${fmtEUR(erl.vals[0])} (${a}) → ${fmtEUR(erl.vals[N - 1])} (${b}), ${sgn(erl.dAll)}${fmtEUR(erl.dAll)}${erl.dAllPct !== null ? ` bzw. ${sgn(erl.dAllPct)}${pct(erl.dAllPct)}` : ''}${erl.cagr !== null ? `; Ø jährliche Wachstumsrate ${pct(erl.cagr)}` : ''}.`);
    const jue = R(allE ? 'JUE' : 'jue');
    if (jue && jue.dAll !== null) findings.push(`${allE ? 'Überschuss/Gewinn' : jue.name}: ${fmtEUR(jue.vals[0])} (${a}) → ${fmtEUR(jue.vals[N - 1])} (${b}), ${sgn(jue.dAll)}${fmtEUR(jue.dAll)}; Summe im Zeitraum ${fmtEUR(jue.sum)}, Ø je Jahr ${fmtEUR(jue.avg)}.`);
    const kq = R('e_kostq');
    if (kq && kq.dAll !== null) findings.push(`Kostenquote: ${pct(kq.vals[0])} (${a}) → ${pct(kq.vals[N - 1])} (${b}), ${sgn(kq.dAll)}${pp(kq.dAll)}`);
    const ur = R('ur');
    if (ur && ur.dAll !== null) findings.push(`Umsatzrentabilität: ${pct(ur.vals[0])} (${a}) → ${pct(ur.vals[N - 1])} (${b}), ${sgn(ur.dAll)}${pp(ur.dAll)}`);
    if (allE) {
      const lines = rows.filter(r => EUER_KOSTEN.includes(r.id) && r.dAll !== null).sort((x, y) => y.dAll - x.dAll);
      if (lines.length && lines[0].dAll > 0) findings.push(`Stärkster Kostenanstieg im Zeitraum: ${lines[0].name} ${sgn(lines[0].dAll)}${fmtEUR(lines[0].dAll)}${lines[0].dAllPct !== null ? ` (${sgn(lines[0].dAllPct)}${pct(lines[0].dAllPct)})` : ''}.`);
      const dn = lines.filter(r => r.dAll < 0);
      if (dn.length) { const m = dn[dn.length - 1]; findings.push(`Stärkster Kostenrückgang im Zeitraum: ${m.name} ${fmtEUR(m.dAll)}.`); }
    }
    const neg = results.filter(r => r.d.JUE < 0).map(r => r.period.label);
    if (neg.length) findings.push(`Verlust in: ${neg.join(', ')}.`);
    if (months.some(m => m !== months[0])) findings.push('Achtung: Die Perioden haben unterschiedliche Längen – die Werte sind nur eingeschränkt vergleichbar.');
    // Prüfansätze aus der Entwicklung über den gesamten Zeitraum
    rows.filter(r => r.unit === 'pct' && r.dAll !== null && r.dAll > 0.02 && !['ur'].includes(r.id) && KPI[r.id]).forEach(r => sugg.push({ area: 'Kosten (Zeitraum)', kpi: r.name, finding: `${r.name} im Zeitraum ${a} bis ${b} gestiegen von ${pct(r.vals[0])} auf ${pct(r.vals[N - 1])} (+${pp(r.dAll)})`, actions: suggestionActions(r.id) }));
    if (erl && erl.dPrev !== null && erl.dPrev < 0) sugg.push({ area: 'Erlöse', kpi: erl.name, finding: `Erlöse im letzten Jahr gesunken: ${fmtEUR(erl.vals[N - 2])} → ${fmtEUR(erl.vals[N - 1])}.`, actions: ['Erlöse nach Kunden und Leistungen aufschlüsseln und Ursachen analysieren', 'Angebots- und Auftragsentwicklung prüfen'] });
    if (ur && ur.dAll !== null && ur.dAll < -0.02) sugg.push({ area: 'Ergebnis (Zeitraum)', kpi: 'Umsatzrentabilität', finding: `Umsatzrentabilität im Zeitraum gesunken von ${pct(ur.vals[0])} auf ${pct(ur.vals[N - 1])} (${pp(ur.dAll)})`, actions: ['Preise und Kalkulation überprüfen', 'Kostenzeilen mit dem stärksten Anstieg analysieren'] });
    return { years, span, rows, findings, suggestions: sugg, method: MULTI_METHOD, allE, from: a, to: b };
  }

  /* ---------- Monatswerte (aus BWA-Jahresübersicht) ---------- */
  function monthly(p) {
    const mw = p && p.monatswerte;
    if (!mw || !mw.labels || !mw.labels.length) return null;
    const rows = mw.labels.map((l, i) => {
      const q = { methode: 'euer' };
      Object.keys(mw.data).forEach(k => { q[k] = mw.data[k][i]; });
      const d = derive(q);
      return { label: l, ERL: d.ERL, KOST: d.KOST, ERGK: d.ERGK, JUE: d.JUE };
    });
    let cum = 0; rows.forEach(r => { cum += r.JUE; r.CUM = cum; });
    const tot = k => rows.reduce((a, r) => a + r[k], 0);
    const total = { ERL: tot('ERL'), KOST: tot('KOST'), ERGK: tot('ERGK'), JUE: tot('JUE') };
    const d = derive(p);
    const diff = Math.abs(total.JUE - d.JUE) > 1 || Math.abs(total.ERL - d.ERL) > 1;
    return { rows, total, diff };
  }

  /* ---------- Kurzübersicht je Periode (Kacheln, Berichte) ---------- */
  function summary(company, cur) {
    const crit = cur.checks.filter(c => c.level === 'kritisch').length;
    const warn = cur.checks.filter(c => c.level === 'warnung').length;
    const pr = ['Rechtliche Prüfpunkte', crit || warn ? `${crit} kritisch, ${warn} Warnung(en)` : 'keine kritischen Punkte', crit ? 'siehe „Prüfung“' : 'Kritisch/Warnung'];
    const gst = gewstStatus(company);
    const gs = ['Gewerbesteuer', !gst ? 'nicht angegeben' : gst === 'pflichtig' ? 'pflichtig' : gst === 'befreit' ? 'befreit (§ 3 GewStG)' : 'keine (kein Gewerbebetrieb)', gst ? GEWST[gst].ref : 'bitte angeben'];
    if (cur.d.mode === 'euer') return [
      ['Summe der Erlöse (ohne USt)', fmtEUR(cur.d.UMS), '§ 4 Abs. 3 EStG'],
      ['Gewinn lt. EÜR (berechnet)', fmtKPI(KPI.jue, cur.k.jue.value), 'Betriebseinnahmen − Betriebsausgaben'],
      ['Umsatzrentabilität', fmtKPI(KPI.ur, cur.k.ur.value), 'Gewinn ÷ Summe der Erlöse'],
      ['Kostenquote', fmtKPI(KPI.e_kostq, cur.k.e_kostq.value), 'Summe der Kosten ÷ Summe der Erlöse'],
      gs, pr];
    const rules = KPIS.filter(k => k.rule && cur.k[k.id].value !== null);
    const ok = rules.filter(k => cur.k[k.id].ruleOk).length;
    return [
      ['Umsatzerlöse', fmtEUR(cur.d.UMS), '§ 275 Abs. 2 Nr. 1 HGB'],
      ['Jahresergebnis', fmtKPI(KPI.jue, cur.k.jue.value), 'berechnet aus GuV'],
      ['Eigenkapitalquote', fmtKPI(KPI.ekq, cur.k.ekq.value), KPI.ekq.formula],
      ['Liquidität 2. Grades', fmtKPI(KPI.liq2, cur.k.liq2.value), 'Regel: ≥ 100 % (Faustregel)'],
      ['Finanzierungs-/Liquiditätsregeln eingehalten', rules.length ? `${ok} von ${rules.length}` : 'n. e.', 'Faustregeln, keine Rechtsnormen'],
      pr, gs];
  }

  /* ---------- Gesamtauswertung ---------- */
  function analyze(company, periods) {
    const sorted = [...periods].sort((a, b) => (+a.jahr || 0) - (+b.jahr || 0) || String(a.label).localeCompare(String(b.label)));
    const results = sorted.map((p, i) => {
      const prev = i > 0 ? sorted[i - 1] : null;
      const d = derive(p);
      const prevD = prev ? derive(prev) : null;
      const k = {};
      KPIS.forEach(def => {
        let value = null;
        if (def.modes.includes(d.mode)) { try { value = def.calc(p, d, prev); } catch (e) { value = null; } }
        if (value !== null && !isFinite(value)) value = null;
        const r = { value };
        if (def.rule && value !== null) r.ruleOk = def.rule.ok(value);
        k[def.id] = r;
      });
      return { period: p, prev, d, k, checks: checks(company, p, d, prev, prevD), tax: taxEstimate(company, p, d, p.jahr) };
    });
    results.forEach((r, i) => { r.suggestions = suggestions(r.period, r.d, r.k, i > 0 ? results[i - 1].k : null); });
    results.forEach(r => { r.summary = summary(company, r); });
    return results;
  }

  /* ---------- Formatierung ---------- */
  const nf0 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });
  const nf1 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const nf2 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function fmtEUR(v) { return v === null || v === undefined ? '–' : nf0.format(Math.round(v)) + ' €'; }
  function pct(v) { return v === null || v === undefined ? '–' : nf1.format(v * 100) + ' %'; }
  function fmtKPI(def, v) {
    if (v === null || v === undefined) return 'n. e.';
    switch (def.unit) {
      case 'eur': return fmtEUR(v);
      case 'pct': return pct(v);
      case 'x': return nf2.format(v);
      case 'days': return nf0.format(Math.round(v)) + ' Tage';
      case 'years': return nf1.format(v) + ' Jahre';
      default: return String(v);
    }
  }

  /* ---------- Zahlen-Parsing (deutsch/englisch) ---------- */
  function parseNumber(s) {
    if (typeof s === 'number') return s;
    if (s === null || s === undefined) return null;
    let t = String(s).trim().replace(/\s|€|EUR|TEUR/gi, '');
    if (!t || t === '-' || t === '–') return null;
    let neg = false;
    if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
    if (/-$/.test(t)) { neg = true; t = t.slice(0, -1); }
    if (/^[-−]/.test(t)) { neg = true; t = t.slice(1); }
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t) || /^\d+,\d+$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');
    else if (/^\d+$/.test(t)) { /* ok */ } else if (/^\d+\.\d+$/.test(t)) { /* ok */ } else return null;
    const v = parseFloat(t);
    return isNaN(v) ? null : (neg ? -v : v);
  }

  function matchField(label) {
    const l = String(label || '').toLowerCase().replace(/\s+/g, ' ').trim();
    if (!l) return null;
    if (FIELD[l]) return l;
    const direct = FIELDS.find(f => f.key === l || f.label.toLowerCase() === l);
    if (direct) return direct.key;
    // längstes Synonym gewinnt (spezifischer vor allgemein)
    let best = null, len = 0;
    FIELDS.forEach(f => f.syn.forEach(s => { if (l.includes(s) && s.length > len) { best = f.key; len = s.length; } }));
    return best;
  }

  const api = { EUER_KOSTEN, multiYear, monthly, MULTI_METHOD, RECHTSSTAND, FIELDS, FIELD, GROUPS, RECHTSFORMEN, RF, RF_ALIAS, GEWST, gewstOptions, gewstStatus, defaultMethode, modeOf, kpiList, summary, KPIS, KPI, RULE_SOURCE, GK, GK_LABEL, derive, analyze, checks, taxEstimate, sizeOnDate, kstSatz, fmtEUR, pct, fmtKPI, parseNumber, matchField };
  root.Engine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
