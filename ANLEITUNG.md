# BWL-Analyse – Anleitung

App zum Erfassen, Auswerten, Darstellen und Berichten betriebswirtschaftlicher Zahlen (Jahresabschluss nach HGB).
Läuft als installierbare Web-App (PWA) auf **iPhone, iPad und Mac** – Oberfläche passt sich an (iPhone: Tab-Leiste unten, iPad/Mac: Seitenleiste).

## 1. Bereitstellen (einmalig)

Die App besteht nur aus statischen Dateien und muss über **HTTPS** erreichbar sein (sonst verweigert der Browser die Verschlüsselung).

- Ordner `bwl-analyse-app` auf einen beliebigen HTTPS-Webspace hochladen (eigener Server, Netlify, o. ä.).
- Es werden **keine Unternehmensdaten an den Server übertragen** – der Server liefert nur die Programmdateien. Alle Daten bleiben verschlüsselt auf dem jeweiligen Gerät.
- Nach dem ersten Aufruf funktioniert die App auch offline.
- Lokal testen am Mac: im Ordner `python3 -m http.server 8000` ausführen und `http://localhost:8000` öffnen.

## 2. Installieren

- **iPhone / iPad:** Adresse in Safari öffnen → Teilen → „Zum Home-Bildschirm“.
- **Mac:** Adresse in Safari öffnen → Menü „Ablage“ → „Zum Dock hinzufügen“ (macOS Sonoma oder neuer).

## 3. Zugang mit Zwei-Faktor-Code (App „Passwörter“)

1. Beim ersten Start Benutzername und Passwort (mind. 12 Zeichen) festlegen – Safari bietet an, das Passwort in „Passwörter“ zu sichern.
2. Bestätigungscode einrichten:
   - iPhone/iPad: Link „In ‚Passwörter‘ einrichten“ antippen.
   - Mac: in der App „Passwörter“ den Eintrag öffnen → „Bestätigungscode einrichten“ → QR-Code scannen oder Schlüssel eingeben.
3. Den 6-stelligen Code eingeben. Bei jeder Anmeldung: Passwort + aktueller Code (Safari füllt den Code aus „Passwörter“ automatisch vor).

Technik: Passwort → PBKDF2-SHA-256 (600.000 Iterationen) → AES-256-GCM-Schlüssel; Code nach RFC 6238 (TOTP, 6 Stellen, 30 s), Schutz gegen Wiederverwendung eines Codes, Sperre nach 5 Fehlversuchen mit wachsender Wartezeit, automatische Sperre bei Inaktivität.

**Ehrliche Einordnung:** Das Passwort schützt die Daten kryptografisch. Der Code ist ein zusätzlicher Anmeldeschritt, der von der App selbst geprüft wird – weil es keinen Server gibt, ist er nicht so stark wie eine serverseitig geprüfte Zwei-Faktor-Anmeldung. Wer Passwort UND Gerät hat, könnte den Code-Schritt mit technischem Aufwand umgehen. Für eine serverseitige 2FA (z. B. mehrere Nutzer, zentrale Daten) ist ein Backend nötig.

Ohne Passwort und Code sind die Daten nicht wiederherstellbar. Daher regelmäßig unter „Einstellungen“ eine verschlüsselte Sicherung erstellen.

## 4. Daten auf mehreren Geräten

Jedes Gerät hat seinen eigenen verschlüsselten Speicher. Übertragung: „Einstellungen → Verschlüsselte Sicherung erstellen“ (z. B. in iCloud Drive ablegen) → auf dem anderen Gerät „Sicherung importieren“.

## 5. Daten erfassen

- **Manuell:** „Daten“ → Unternehmen anlegen → Periode anlegen → Felder nach § 266 HGB (Bilanz) und § 275 Abs. 2 HGB (GuV, Gesamtkostenverfahren). Die App zeigt laufend Summe Aktiva/Passiva und das berechnete Jahresergebnis.
- **CSV/Excel:** am zuverlässigsten mit der Vorlage („Vorlage CSV“ / „Vorlage Excel“); mehrere Perioden als Spalten. Andere Tabellen werden über die Positionsbezeichnungen zugeordnet. Die Excel-Ausgabe der App (Blatt „Eingabedaten“) kann wieder eingelesen werden.
- **PDF:** nur Text-PDFs (keine Scans). Positionen werden anhand der Bezeichnungen erkannt; jede Zeile wird vor der Übernahme zur Prüfung angezeigt. TEUR-Angaben werden nicht umgerechnet.
- **Numbers:** in Numbers als Excel oder CSV exportieren.
- `Beispieldaten_fiktiv.csv` (Bilanz/GuV) und `Beispieldaten_EUER_fiktiv.csv` (Einnahmenüberschussrechnung) enthalten erfundene Testwerte zum Ausprobieren.

### Gewinnermittlung: Bilanz oder Einnahmenüberschussrechnung (EÜR)
Je Periode wählbar („Gewinnermittlung“). Beim Wechsel bleiben bereits erfasste Werte gespeichert.
- **Jahresabschluss nach HGB:** Eingabe nach § 266 HGB (Bilanz) und § 275 Abs. 2 HGB (GuV).
- **Einnahmenüberschussrechnung (§ 4 Abs. 3 EStG):** Gliederung wie die DATEV-Einnahmen-Ausgaben-BWA: Erlöse (aus betrieblicher Tätigkeit, sonstige), Umsatzsteuer, Wertabgaben, Anzahlungen, Korrektur „Zugang Forderungen“; Kosten (Material/Waren, Fremdleistungen, Personal, Raum, Steuern/Versicherungen/Beiträge, Fahrzeug, Werbe-/Reisekosten, Kosten Warenabgabe, Instandhaltung/Werkzeuge, Abschreibungen, Schuldzinsen, verschiedene Kosten) sowie geleistete Anzahlungen, Buchwert Anlagenabgänge, sonstige Aufwendungen, Vorsteuer/USt-Zahlungen und die Korrekturen „kalkulatorische Kosten“ und „Zugang Verbindlichkeiten“ – jeweils nach Zu-/Abfluss (§ 11 EStG). Korrekturzeilen mit dem Vorzeichen wie in der BWA eingeben. Nicht abziehbare Betriebsausgaben (§ 4 Abs. 5 EStG) gesondert. Die Gewerbesteuer nicht als Betriebsausgabe erfassen (§ 4 Abs. 5b EStG).
- Quoten beziehen sich auf die **Summe der Erlöse ohne Umsatzsteuer** – das entspricht der Spalte „% Ges.-Erlöse“ der DATEV-BWA.
- Bei EÜR sind Bilanzkennzahlen, Finanzierungsregeln und Größenklasse nicht ermittelbar und werden ausgeblendet. Die App warnt, wenn eine EÜR bei einer buchführungspflichtigen Rechtsform erfasst wird (§ 4 Abs. 3 S. 1 EStG, § 238 HGB, § 140 AO). Beim Einzelkaufmann weist sie auf § 241a HGB hin – dessen Schwellenwerte kann ich nicht nachschlagen; der Hinweis ist gelb markiert.
- In der CSV/Excel-Vorlage legt die Zeile `methode` (`bilanz` oder `euer`) die Gewinnermittlung fest; fehlt sie, erkennt die App sie an den befüllten Feldern.

### DATEV-BWA als PDF importieren
Erkannt werden PDFs der **DATEV-Einnahmen-Ausgaben-BWA**, und zwar
- der **Vergleich mehrerer Jahre** (Spalten „Jan/2025 – Dez/2025“, „Jan/2024 – Dez/2024“ …): jede Jahresspalte wird eine Periode („GJ 2025“ usw.); Prozent- und Einzelmonatsspalten werden nicht übernommen;
- die **Jahresübersicht nach Monaten** (Jan … Dez und Jahressumme): die Jahressumme wird die Periode, zusätzlich werden die Monatswerte für den Monatsverlauf gespeichert.

Die Spalten werden über ihre Position im PDF zugeordnet, die Zeilen über die BWA-Bezeichnungen. Vor der Übernahme zeigt die App jede Zeile und eine **Abstimmung** mit den Summenzeilen der BWA (Summe der Erlöse, Summe der Kosten, Betriebseinnahmen, Betriebsausgaben, vorläufiges Ergebnis) – „stimmt“ bedeutet centgenaue Übereinstimmung. Gibt es für das Jahr schon eine Periode, ist sie als Ziel vorausgewählt (z. B. erst den 3-Jahres-Vergleich, dann die Jahresübersicht 2025 importieren). Unbekannte Zeilen erscheinen als „nicht zugeordnet“ und können von Hand zugeordnet werden.

Wichtig: Eine BWA ist eine **vorläufige**, gesetzlich nicht geregelte Auswertung. Die App kennzeichnet BWA-Daten in Prüfung und Bericht; maßgeblich für die Steuer ist die abschließende Einnahmenüberschussrechnung (§ 4 Abs. 3 EStG, § 60 Abs. 4 EStDV). Andere BWA-Formen (z. B. DATEV-Kurzfristige Erfolgsrechnung, BWA anderer Programme) werden über die allgemeine PDF-Erkennung eingelesen und müssen sorgfältiger geprüft werden.

### Einzelnes Jahr oder Zeitraum
Oben in der Periodenauswahl stehen die einzelnen Jahre und – ab zwei Perioden – „**Zeitraum … (n Jahre)**“.
- **Einzelnes Jahr:** Kennzahlen, Prüfpunkte, Steuer-Überschlag des Jahres, Veränderung zum Vorjahr und – falls aus der Jahresübersicht importiert – Monatswerte mit Monatsverlauf.
- **Zeitraum:** Mehrjahresvergleich aller Positionen mit Veränderung zum Vorjahr, Veränderung im Zeitraum, Durchschnitt je Jahr und durchschnittlicher jährlicher Wachstumsrate (CAGR = (letzter ÷ erster Wert)^(1 ÷ Jahre) − 1); wesentliche Entwicklungen; Prüfpunkte und Steuer-Überschlag für jedes Jahr; Prüfansätze aus der Entwicklung im gesamten Zeitraum.
- Berichte (PDF, Word, Pages, PowerPoint, Excel, Numbers) gibt es für beide Umfänge („Berichtsumfang“ unter „Berichte“).

### Gewerbesteuerliche Einordnung (Unternehmensdaten)
Auswahl: gewerbesteuerpflichtig · freiberufliche/selbständige Tätigkeit (§ 18 EStG) · befreit nach § 3 GewStG (mit Angabe des Befreiungstatbestands) · Land- und Forstwirtschaft (§ 13 EStG). Die App prüft diese Angabe nicht – die Abgrenzung im Einzelfall trifft der Steuerberater.
- Kapitalgesellschaften: nur „pflichtig“ oder „befreit“ (Gewerbebetrieb kraft Rechtsform, § 2 Abs. 2 S. 1 GewStG); GmbH & Co. KG mit Hinweis auf die gewerbliche Prägung (§ 15 Abs. 3 Nr. 2 EStG).
- Personengesellschaften mit „freiberuflich“: Hinweis auf die Abfärbewirkung (§ 15 Abs. 3 Nr. 1 EStG).
- Ohne Gewerbesteuerpflicht entfallen Gewerbesteuer, Hebesatz und die Anrechnung nach § 35 EStG; der Bericht nennt den Grund und die Fundstelle.
- Bei befreiten Kapitalgesellschaften wird die Körperschaftsteuer weiter überschlagen; eine KSt-Befreiung (z. B. § 5 Abs. 1 Nr. 9 KStG) berücksichtigt die App nicht.
- Fehlt die Angabe (z. B. GbR, Kleingewerbe), wird kein Steuer-Überschlag erstellt.
- § 141 AO wird nur für gewerbliche Unternehmer sowie Land- und Forstwirte geprüft; bei freien Berufen erscheint der Hinweis, dass danach keine Buchführungspflicht besteht.

Rechtsformen: GmbH, UG (haftungsbeschränkt), AG, GmbH & Co. KG, KG, OHG, PartG/PartG mbB, GbR, Einzelkaufmann (e. K.), Einzelunternehmen (Kleingewerbe), Selbständige/r – freier Beruf.

## 6. Berichte und Präsentationen

Formate: **PDF, Word (.docx), Pages, PowerPoint (.pptx), Excel (.xlsx), Numbers**.
Pages und Numbers: Apple veröffentlicht keine Spezifikation der eigenen Dateiformate. Die App erzeugt .docx bzw. .xlsx, die Pages und Numbers direkt mit Layout öffnen; auf iPhone/iPad erscheint das Teilen-Menü zur Auswahl von Pages/Numbers. Speichern im Apple-Format dann in Pages/Numbers.

Layout (Einstellungen): Logo, Akzentfarbe, dunkle Grundfarbe, Schrift, Firma, Bearbeiter, Fußzeile. Voreinstellung: Logo und Farben/Schrift Ihres GCF-Folienmasters (Rot FF0000, Anthrazit 262626, Calibri). Die PowerPoint-Datei wird im GCF-Farbschema erzeugt, **nicht** aus der Original-Masterdatei (.potx); PDF verwendet Carlito (frei lizenziert, metrisch identisch mit Calibri).

Berichtsumfang: **einzelnes Jahr** (mit Vorjahresvergleich und ggf. Monatsverlauf) oder **Zeitraum** (Mehrjahresanalyse über alle Perioden).

Inhalt: Zusammenfassung, wesentliche Entwicklungen, ggf. Mehrjahresvergleich, Kennzahlen mit Formel, Grafiken, ggf. Monatswerte, Bewertung nach Finanzierungsregeln, rechtliche Prüfpunkte mit Fundstelle, steuerlicher Überschlag, Optimierungsansätze, Eingabedaten, Methodik.

## 7. Was die App berechnet – und was nicht

**Grundsatz:** Kennzahlen sind betriebswirtschaftliche Definitionen; es gibt keine gesetzliche Definition z. B. der Eigenkapitalquote. Jede Kennzahl nennt deshalb die verwendete Formel. Bewertet wird nur dort, wo es eine klassische Finanzierungs-/Liquiditätsregel gibt – ausdrücklich als Faustregel, nicht als Rechtsnorm und nicht als Bonitätsurteil. Rechtliche Prüfpunkte nennen ihre Fundstelle und sind Indikatoren, keine Rechts- oder Steuerberatung (§§ 2, 3 StBerG, § 3 RDG).

### Kennzahlenkatalog
| Bereich | Kennzahl | Gilt für | Formel | Bewertungsregel (Faustregel, keine Rechtsnorm) |
|---|---|---|---|---|
| Kapitalstruktur | Bilanzsumme | Bilanz | Summe Aktiva (§ 266 Abs. 2 A.–E. HGB) | – |
| Kapitalstruktur | Eigenkapitalquote | Bilanz | Eigenkapital ÷ Bilanzsumme | – |
| Kapitalstruktur | Fremdkapitalquote | Bilanz | (Rückstellungen + Verbindlichkeiten + passive RAP + passive latente Steuern) ÷ Bilanzsumme | – |
| Kapitalstruktur | Verschuldungsgrad | Bilanz | Fremdkapital ÷ Eigenkapital | Vertikale Finanzierungsregel (konservative Fassung): Fremdkapital ≤ Eigenkapital (1 : 1) |
| Kapitalstruktur | Anlagenintensität | Bilanz | Anlagevermögen ÷ Bilanzsumme | – |
| Kapitalstruktur | Anlagendeckungsgrad I | Bilanz | Eigenkapital ÷ Anlagevermögen | Goldene Bilanzregel (enge Fassung): Anlagevermögen vollständig durch Eigenkapital gedeckt (≥ 100 %) |
| Kapitalstruktur | Anlagendeckungsgrad II | Bilanz | (Eigenkapital + langfristiges Fremdkapital) ÷ Anlagevermögen; langfristiges FK = Pensionsrückstellungen + Verbindlichkeiten mit Restlaufzeit > 1 Jahr | Goldene Bilanzregel (weite Fassung): Anlagevermögen durch langfristiges Kapital gedeckt (≥ 100 %) |
| Liquidität | Kurzfristiges Fremdkapital | Bilanz | Steuerrückstellungen + sonstige Rückstellungen + Verbindlichkeiten mit Restlaufzeit ≤ 1 Jahr (Annahme: Steuer- und sonstige Rückstellungen sind kurzfristig) | – |
| Liquidität | Liquidität 1. Grades | Bilanz | Kassenbestand/Bankguthaben (B.IV.) ÷ kurzfristiges Fremdkapital | – |
| Liquidität | Liquidität 2. Grades | Bilanz | (B.IV. + Wertpapiere B.III. + Forderungen/sonst. VG B.II.) ÷ kurzfristiges Fremdkapital | Liquiditätsregel (Quick Ratio): ≥ 100 % |
| Liquidität | Liquidität 3. Grades | Bilanz | Umlaufvermögen (B.) ÷ kurzfristiges Fremdkapital | Liquiditätsregel (Current Ratio, „2 : 1-Regel“): ≥ 200 % |
| Liquidität | Working Capital | Bilanz | Umlaufvermögen − kurzfristiges Fremdkapital | – |
| Ergebnis | Gesamtleistung | Bilanz | Umsatzerlöse ± Bestandsveränderungen + andere aktivierte Eigenleistungen (§ 275 Abs. 2 Nr. 1–3 HGB) | – |
| Ergebnis | Rohertrag | Bilanz | Gesamtleistung − Materialaufwand | – |
| Ergebnis | EBITDA (Definition dieser App) | Bilanz | EBIT + Abschreibungen (§ 275 Abs. 2 Nr. 7 HGB) | – |
| Ergebnis | EBIT (Definition dieser App) | Bilanz | Jahresergebnis + Steuern vom Einkommen und Ertrag (Nr. 14) + Zinsen und ähnliche Aufwendungen (Nr. 13) | – |
| Ergebnis | Ergebnis vor Ertragsteuern | Bilanz | Jahresergebnis + Steuern vom Einkommen und vom Ertrag (Nr. 14) | – |
| Ergebnis | Jahresergebnis / Gewinn (berechnet) | Bilanz und EÜR | Bilanzierung: Saldo § 275 Abs. 2 Nr. 1–16 HGB; EÜR: Betriebseinnahmen − Betriebsausgaben (§ 4 Abs. 3 EStG) | – |
| Rentabilität | Umsatzrentabilität | Bilanz und EÜR | Jahresergebnis ÷ Umsatzerlöse (EÜR: Gewinn ÷ Summe der Erlöse ohne USt) | – |
| Rentabilität | EBIT-Marge | Bilanz | EBIT ÷ Umsatzerlöse | – |
| Rentabilität | Eigenkapitalrentabilität | Bilanz | Jahresergebnis ÷ Eigenkapital zum Stichtag | – |
| Rentabilität | Gesamtkapitalrentabilität | Bilanz | (Jahresergebnis + Zinsen und ähnliche Aufwendungen) ÷ Bilanzsumme | – |
| Rentabilität | Zinsdeckungsgrad | Bilanz und EÜR | EBIT ÷ Zinsen und ähnliche Aufwendungen (EÜR: (Gewinn + Schuldzinsen) ÷ Schuldzinsen) | – |
| Aufwandsstruktur | Rohertragsquote | Bilanz | Rohertrag ÷ Gesamtleistung | – |
| Aufwandsstruktur | Materialaufwandsquote | Bilanz | Materialaufwand ÷ Gesamtleistung | – |
| Aufwandsstruktur | Personalaufwandsquote | Bilanz und EÜR | Personalaufwand ÷ Gesamtleistung (EÜR: ÷ Summe der Erlöse ohne USt) | – |
| Aufwandsstruktur | Abschreibungsquote | Bilanz und EÜR | Abschreibungen (Nr. 7) ÷ Gesamtleistung (EÜR: AfA ÷ Summe der Erlöse ohne USt) | – |
| Aufwandsstruktur | Quote sonstige betriebliche Aufwendungen | Bilanz | Sonstige betriebliche Aufwendungen ÷ Gesamtleistung | – |
| Finanzkraft | Cashflow (vereinfacht) | Bilanz und EÜR | Jahresergebnis + Abschreibungen (Nr. 7 und Nr. 12) + Veränderung Pensionsrückstellungen ggü. Vorperiode (EÜR: Gewinn + AfA) | – |
| Finanzkraft | Dynamischer Verschuldungsgrad | Bilanz | (Fremdkapital − Kassenbestand/Bankguthaben) ÷ Cashflow (vereinfacht) | – |
| Umschlag | Debitorenlaufzeit | Bilanz | Forderungen aus L. u. L. ÷ Umsatzerlöse × Tage der Periode | – |
| Umschlag | Kreditorenlaufzeit | Bilanz | Verbindlichkeiten aus L. u. L. ÷ Materialaufwand × Tage der Periode | – |
| Umschlag | Lagerdauer | Bilanz | Vorräte ÷ Materialaufwand × Tage der Periode | – |
| Umschlag | Kapitalumschlag | Bilanz | Umsatzerlöse ÷ Bilanzsumme | – |
| Produktivität | Umsatz je Arbeitnehmer | Bilanz und EÜR | Umsatzerlöse bzw. Summe der Erlöse ohne USt ÷ Arbeitnehmer im Jahresdurchschnitt | – |
| Produktivität | Personalaufwand je Arbeitnehmer | Bilanz und EÜR | Personalaufwand ÷ Arbeitnehmer im Jahresdurchschnitt | – |
| Ergebnis | Summe der Erlöse (ohne Umsatzsteuer) | EÜR | Erlöse aus betrieblicher Tätigkeit + sonstige Erlöse, jeweils ohne USt | – |
| Ergebnis | Summe der Kosten | EÜR | Summe der Kostenzeilen (Material/Waren bis verschiedene Kosten, einschließlich AfA) – ohne Vorsteuer/USt-Zahlungen, Anzahlungen, Anlagenabgänge und Zahlungszeitpunkt-Korrekturen | – |
| Ergebnis | Erlöse abzüglich Kosten | EÜR | Summe der Erlöse − Summe der Kosten (ohne Umsatzsteuer und ohne Zu-/Abflusskorrekturen) | – |
| Ergebnis | Betriebsausgaben gesamt | EÜR | Summe der Kosten + geleistete Anzahlungen + Buchwert Anlagenabgänge + sonstige Aufwendungen + gezahlte Vorsteuer/USt − Korrekturen (abgeflossen, § 11 Abs. 2 EStG) | – |
| Ergebnis | Gewinn zzgl. nicht abziehbarer Betriebsausgaben | EÜR | Überschuss + nicht abziehbare Betriebsausgaben (§ 4 Abs. 5 EStG) | – |
| Aufwandsstruktur | Kostenquote | EÜR | Summe der Kosten ÷ Summe der Erlöse | – |
| Aufwandsstruktur | Material-/Fremdleistungsquote | EÜR | (Material-/Wareneinkauf + Fremdleistungen) ÷ Summe der Erlöse | – |
| Aufwandsstruktur | Raumkostenquote | EÜR | Raumkosten ÷ Summe der Erlöse | – |
| Aufwandsstruktur | Quote Steuern/Versicherungen/Beiträge | EÜR | Steuern, Versicherungen, Beiträge ÷ Summe der Erlöse | – |
| Aufwandsstruktur | Kfz-Kostenquote | EÜR | Fahrzeugkosten ÷ Summe der Erlöse | – |
| Aufwandsstruktur | Werbe-/Reisekostenquote | EÜR | Werbe- und Reisekosten ÷ Summe der Erlöse | – |
| Aufwandsstruktur | Instandhaltungsquote | EÜR | Instandhaltung, Werkzeuge ÷ Summe der Erlöse | – |
| Aufwandsstruktur | Quote verschiedene/übrige Kosten | EÜR | Verschiedene/übrige Kosten ÷ Summe der Erlöse | – |

### Rechtliche Prüfpunkte (Rechtsstand 19.12.2026)

| Prüfpunkt | Fundstelle | Inhalt |
|---|---|---|
| Bilanzidentität, Restlaufzeit-Plausibilität | § 266 HGB, § 268 Abs. 5 HGB | Summe Aktiva = Summe Passiva |
| Größenklasse | §§ 267, 267a HGB (Schwellen ab 17.04.2024) | Kleinst 450.000 € / 900.000 € / 10 AN; klein 7,5 Mio. € / 15 Mio. € / 50 AN; mittelgroß 25 Mio. € / 50 Mio. € / 250 AN; Rechtsfolgen erst nach zwei aufeinanderfolgenden Stichtagen (§ 267 Abs. 4 S. 1 HGB); Prüfungspflicht nicht kleiner Kapitalgesellschaften (§ 316 Abs. 1 HGB) |
| Negatives Eigenkapital | § 268 Abs. 3 HGB; §§ 15a, 19 InsO | Hinweis auf Ausweis und auf Prüfung der Antragspflicht – keine Feststellung einer Insolvenzreife |
| Verlust der Hälfte des Stamm-/Grundkapitals | § 49 Abs. 3 GmbHG; § 92 Abs. 1 AktG | Indikator: bilanzielles EK < ½ gezeichnetes Kapital |
| UG: gesetzliche Rücklage | § 5a Abs. 3 S. 1 GmbHG | ¼ des um einen Verlustvortrag geminderten Jahresüberschusses |
| Zinsschranke | § 4h Abs. 2 S. 1 Buchst. a EStG; § 8a KStG | Hinweis ab Zinsaufwand ≥ 3 Mio. € |
| Steuerliche Buchführungspflicht (nicht HGB-buchführungspflichtige gewerbliche Unternehmer, Land- und Forstwirte) | § 141 AO | 800.000 € Gesamtumsatz / 80.000 € Gewinn (Wirtschaftsjahre ab 2024); bei freien Berufen: keine Pflicht nach § 141 AO |
| Gewerbesteuerliche Einordnung | § 2 GewStG; §§ 13, 15, 18 EStG; § 3 GewStG | Angabe des Anwenders, Hinweise zu Rechtsform, Prägung und Abfärbung |
| Datengrundlage BWA | § 4 Abs. 3 EStG; § 60 Abs. 4 EStDV | Hinweis: BWA ist vorläufig; Gewinn lt. EÜR kann abweichen |
| Abstimmung Gewinn | § 4 Abs. 3 EStG | berechneter Überschuss = Wert lt. EÜR bzw. BWA (sonst Warnung) |
| Zulässigkeit der EÜR | § 4 Abs. 3 S. 1 EStG; § 238 HGB; § 6 HGB; § 140 AO | Warnung bei buchführungspflichtigen Handelsgesellschaften; Hinweis bei e. K. (§ 241a HGB, Schwellen nicht nachgeschlagen) |

### Steuerlicher Überschlag (stark vereinfacht)
Gewerbesteuer (nur bei Gewerbesteuerpflicht): Ergebnis vor Ertragsteuern bzw. EÜR-Gewinn zzgl. nicht abziehbarer Betriebsausgaben + Hinzurechnungen § 8 Nr. 1 GewStG (25 % über 200.000 €), Abrundung und Freibetrag 24.500 € (§ 11 Abs. 1 GewStG, nur Personenunternehmen), Messzahl 3,5 % (§ 11 Abs. 2 GewStG), Hebesatz (§ 16 GewStG). Körperschaftsteuer nach § 23 Abs. 1 KStG: 15 % bis 2027, danach 14/13/12/11 % (2028–2031) und 10 % ab 2032 (Gesetz für ein steuerliches Investitionssofortprogramm, BGBl. 2025 I Nr. 161); SolZ 5,5 % (§ 4 SolZG). Personenunternehmen: Anrechnung nach § 35 Abs. 1 EStG (4,0-facher Messbetrag).
Nicht berücksichtigt: Abweichungen Steuerbilanz, nicht abziehbare Betriebsausgaben, steuerfreie Erträge (z. B. § 8b KStG), Verlustvorträge (§ 10d EStG, § 10a GewStG), Kürzungen (§ 9 GewStG), Organschaft, Zerlegung, Einkommensteuer der Gesellschafter.

### Bewusst NICHT eingebaut
Prüfung, ob eine Tätigkeit freiberuflich oder nach § 3 GewStG befreit ist, Bonitäts-/Ratingnoten, Branchen-Sollwerte, Unternehmenswert (Ertragswert/DCF), Insolvenzreife-Feststellung, Umsatzsteuer-Berechnungen, monatliche BWA-Auswertungen nach DATEV-Schema – dafür fehlen entweder belastbare, allgemein gültige Maßstäbe oder die nötigen Eingabedaten.

### Pflege
Schwellenwerte und Steuersätze stehen zentral in `js/engine.js`. Bei Gesetzesänderungen dort anpassen und `RECHTSSTAND` aktualisieren; danach in `sw.js` die Cache-Version erhöhen.

## 8. Verwendete Bibliotheken (lokal enthalten, keine Internetverbindung nötig)
Chart.js (MIT), SheetJS Community Edition (Apache-2.0), pdf.js (Apache-2.0), jsPDF und jsPDF-AutoTable (MIT), PptxGenJS (MIT), docx (MIT), qrcode-generator (MIT), Schrift Carlito (SIL Open Font License 1.1).
