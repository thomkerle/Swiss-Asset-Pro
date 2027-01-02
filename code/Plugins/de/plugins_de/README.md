# FinBundle PRO — Deutschland Edition: Plugin-Set & Testdaten (v1.0.0 · 2027-Ready)

Speziell auf das **deutsche Renten-, Steuer- und Vorsorgesystem (Stand: 01.01.2027)** abgestimmtes Plugin-Paket inklusive eines vollständig ausgearbeiteten, sofort importierbaren **Deutschland-Demo-Datensatzes** (`EUR`, `de-DE`, alle 6 DE-Plugins bereits vorinstalliert).

---

## Offizielle deutsche Rechengrößen 2027 (verbaut in den Plugins)

- **Gesetzliche Rentenversicherung (GRV):** Vorläufiges Durchschnittsentgelt **53.452 €**, Beitragsbemessungsgrenze **106.200 €** (`8.850 €/Mt.`), Beitragssatz **18,6 %**, aktueller Rentenwert **42,52 €/Entgeltpunkt**, Kaufpreis 1 Entgeltpunkt (§ 187a SGB VI) **9.942,07 €**, KVdR + Pflegeversicherung (~12,35 %) sowie nachgelagerter Besteuerungsanteil (**84,5 %** bei Rentenbeginn 2027, +0,5 %-Punkte p.a. bis 2058).
- **Neues Altersvorsorgedepot ab 01.01.2027 (Riester-Nachfolger):** 50 % Grundzulage auf die ersten 360 € + 25 % bis 1.800 € (**max. 540 €/Jahr**) plus **bis zu 300 € Kinderzulage je Kind**, keine Vorabpauschale in der Ansparphase.
- **Basisrente (Rürup, Schicht 1):** Höchstbetrag 2027 **32.308 €** (Ledig) bzw. **64.616 €** (Zusammenveranlagt), abzüglich der GRV-Beiträge (AG + AN).
- **Kapitalerträge & Anlage KAP:** **26,375 %** Abgeltungssteuer + Soli (optional **27,819 %** / **27,995 %** mit 8 %/9 % Kirchensteuer), Sparer-Pauschbetrag **1.000 € / 2.000 €**, **30 % Teilfreistellung** auf Aktien-ETFs, **Vorabpauschale 2026/2027** mit BMF-Basiszins **3,20 %** (§ 18 InvStG) sowie getrennter **Aktienverlusttopf vs. Sonstiger Topf**.

---

## Enthaltene Dateien im Paket

### 1. Komplett-Testprojekt (sofort öffnen in FinBundle PRO)
- **`testdaten/FinBundle_Demo_Deutschland_2027.json`** — Realistischer deutscher Musterhaushalt (`Max Mustermann`, `DE / EUR / pro_investor`) mit **4 Instituten** (*ING Deutschland, Trade Republic, Allianz & Raisin Altersvorsorge, DKB*), **17 aktiven Positionen + 1 Watchlist-Titel** (`NVDA`), **Nettovermögen `490,785.50 €`** (inkl. ETW `450.000 €`, Baufinanzierung `-240.000 €`, Core MSCI World & FTSE All-World ETFs, DAX-Aktien inkl. Bayer-Verlusttopf, US-REIT, steuerfreiem Bitcoin, Rürup, bAV & neuem Altersvorsorgedepot 2027), komplettem 50/30/20-Budget, Daueraufträgen, Lebens-Szenarien und **allen 6 DE-Plugins bereits vorinstalliert**.

### 2. Plugin-Bundle & Einzel-Plugins (`plugins_de/`)
- **`plugins_de/FinBundle_Pro_Deutschland_Plugin_Bundle_v1.0.0.json`** — Importiert **alle 6 Deutschland-Plugins mit 1 Klick** in dein eigenes Projekt.
- **`plugins_de/individual/*.finplugin.json`** — Alle 6 Module einzeln:
  1. **`01_DE_3Schichten_Renten_Entgeltpunkte_Cockpit_2027`** — GRV-Entgeltpunkte, Frührenten-Abschlag (`0,3 %/Mt.`), KVdR/PV, Besteuerungsanteil, Rürup, bAV, AV-Depot 2027 & Schicht-3-Depot.
  2. **`02_DE_Vorabpauschale_2027_FSA_AnlageKAP`** — § 18 InvStG Vorabpauschale (`3,20 %` Basiszins), automatischer Freistellungsauftrag-Verteiler pro Bank/Broker, Kirchensteuer-Umschalter & getrennte Verlusttöpfe (Aktien vs. Sonstige).
  3. **`03_DE_Altersvorsorgedepot_2027_Ruerup_Rentenpunkte`** — Zulagenrechner für das Altersvorsorgedepot 2027 (Grund- + Kinderzulage), Rürup-Restspielraum nach GRV-Abzug, § 187a Rentenpunkte-Break-Even & 20-Jahres-Vergleich.
  4. **`04_DE_FIRE_Entsparplan_GKV_Rechner`** — Lebenszyklus-Entsparplan bis Alter 92 mit Privatier-Überbrückung (inkl. freiwilliger GKV/PKV & 18,46 % Effektiv-AbgSt nach 30 % TFS) und Entlastung durch die GRV ab 67.
  5. **`05_DE_Immobilien_Tilgung_Anschlussfinanzierung`** — Beleihungsauslauf (LTV), Zinsbindungs-Schock, Sondertilgung vs. ETF-Rendite & Jahres-Tilgungsplan aus deinen realen Immobiliendaten.
  6. **`06_DE_Haushalt_Notgroschen_NettoDividenden`** — 50/30/20-Budget in EUR, Notgroschen-Reichweite, 12-Monats-Dividendenkalender (Netto nach AbgSt) & 100.000-€-EU-Einlagensicherungs-Check je Bank.

---

## Sicherheit & Kompatibilität

- **ProjectSecurityGuard Status `clean`:** 0 kritische Funde, 0 Warnungen — 100 % offline, keine externen Skripte, Opaque-Origin-Sandbox-kompatibel.
- **4 Sprachen (DE / EN / FR / IT), Light/Dark Mode, Android/Tablet/Desktop & 1-Klick-PDF-Export.**
- *Hinweis:* Alle Berechnungen dienen der persönlichen Finanzplanung und ersetzen keine Steuer- oder Rentenberatung.
