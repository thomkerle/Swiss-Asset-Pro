# 🏔️ FinBundle PRO (v1.0.0 RC10)

<p align="center">
  <strong>
    <a href="#-deutsch">🇩🇪 Deutsch</a> &nbsp;|&nbsp;
    <a href="#-english">🇬🇧 English</a> &nbsp;|&nbsp;
    <a href="#-français">🇫🇷 Français</a> &nbsp;|&nbsp;
    <a href="#-italiano">🇮🇹 Italiano</a> &nbsp;|&nbsp;
    <a href="#-screenshots-demo_datensatzjson">🖼️ Screenshots</a>
  </strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Version-1.0.0%20RC10-2563eb?style=for-the-badge" alt="Version 1.0.0 RC10" />
  <img src="https://img.shields.io/badge/Privacy-100%25%20Local--First-10b981?style=for-the-badge" alt="100% Local-First" />
  <img src="https://img.shields.io/badge/Countries-CH%20%7C%20DE%20%7C%20FR%20%7C%20IT%20%7C%20UK%20%7C%20US-0f172a?style=for-the-badge" alt="6 Countries" />
  <img src="https://img.shields.io/badge/Languages-DE%20%7C%20EN%20%7C%20FR%20%7C%20IT-4f46e5?style=for-the-badge" alt="4 Languages" />
</p>

---

## 🇩🇪 Deutsch

**FinBundle PRO** ist eine moderne, modulare Single Page Application (SPA) für Desktop (Windows, macOS, Web) und Mobile/Tablet (Android / Capacitor) zur ganzheitlichen Verwaltung und Planung von privaten Vermögenswerten, Wertschriften, Immobilien, Vorsorge und Budgetflüssen.

Im Gegensatz zu klassischen SaaS-Lösungen setzt FinBundle PRO konsequent auf **Privacy-First** und volle lokale Datenkontrolle: kein Cloud-Zwang, kein Login, keine zentrale Datenbank – **100 % offline-fähig** mit persistentem Fast-Boot-Cache.

### ✨ Kernfunktionen (Stand v1.0.0 RC10)

#### 🌍 Multi-Länder Jurisdiction Engine (6 Länder-Packs)
Unter *Einstellungen → Allgemein → Heimatland / Steuersystem* passt FinBundle PRO Steuern, Vorsorgesysteme, Wertschriften-Gebühren, Menüs und Asset-Klassen automatisch an:
- **🇨🇭 Schweiz (CH):** BVG / PK & Säule 3a (inkl. 2026/2027-Limits & Nachzahlung ab 2026), CH-Stempelsteuer (`0.075 %` / `0.15 %`), 35 % VSt & ESTV 6-Monate-Wächter.
- **🇩🇪 Deutschland (DE):** GRV / bAV & Basisrente (Rürup), Ordergebühr & Handelsplatz (ohne Stempelsteuer), 26.375 % Abgeltungssteuer & Sparer-Pauschbetrag (`1'000 €` / `2'000 €`).
- **🇫🇷 Frankreich (FR):** Retraite, PER & PEA (`150'000 €` Cap, 5-Jahres-Regel), frz. TTF (`0.3 %` / `0.4 %`) & 30 % PFU Flat Tax.
- **🇮🇹 Italien (IT):** INPS / TFR & Fondo Pensione / PIP (`5'300 €` ab 2026), IFTT Tobin Tax, 26 % Imposta sostitutiva (`12.5 %` Staatsanleihen) & `0.2 %` Imposta di bollo.
- **🇬🇧 Vereinigtes Königreich (UK):** Automatisches britisches Steuerjahr (**06.04.–05.04.**), Workplace Pension, ISA (`£20'000`) & SIPP (`£60'000`), `0.5 %` SDRT Stamp Duty, Dividend/CGT-Freibeträge & 30-Tage Bed-&-Breakfast-Regel.
- **🇺🇸 Vereinigte Staaten (US):** 401(k) (`$24'500` / `$25'500`) & Traditional/Roth IRA (`$7'500` inkl. Catch-up 50+ / 60–63), `$0`-Brokerage, SEC/FINRA Fees, Long-Term Capital Gains (`> 1 Jahr`) & 30-Tage Wash-Sale Rule.

#### ⚡ Interaktives Cockpit, Navigation & Privacy Mode
- **Globale Suche (`Strg + K` / `Cmd + K`) & Fly-In-Cockpit:** Durchsucht Assets, Ticker, ISINs, Buchungen, `#Tags`, Budget-Posten, Berichte und Plugins in Echtzeit.
- **Durchgehender Diskret-Modus (`Strg + Shift + P` oder MenuBar-Button):** Maskiert sämtliche Beträge mit `••••` in Strukturbaum, Statusleiste, Mobile-Leiste, allen 15 Reports, Budget, API LiveEditor, globaler Suche sowie in **allen Diagrammen** (ECharts, Chart.js, Plotly) – bei weiterhin ungeschwärztem PDF-Export.
- **Direkte Baum-Navigation & moderne Desktop-UI:** Klicks im Strukturbaum öffnen aus jeder Ansicht sofort den Bearbeitungsbereich; überarbeitete FinTech-Menüleiste mit einheitlichen Fensterbuttons auf Windows **und** macOS sowie Einstellungsdialog mit Icon-Sidebar.

#### 📈 15 Analyseberichte (Bestand, Bewegung & Zukunft)
- **Bestandsreports:** Banken & Kategorien, Allokation nach Banken, Liquiditätsrisiko, Historischer Verlauf, Steuerreport (stichtagsgenau, inkl. UK `06.04.–05.04.`), dynamischer Vorsorge-Report (CH 3a / DE Rürup / FR PER & PEA / IT Fondo Pensione / UK ISA & SIPP / US 401(k) & IRA) sowie Aktien & Fonds Performance.
- **Bewegungsreports:** Kategorienfluss, Wasserfallfluss, Passives Einkommen, Top Flow Assets und Buchungsanalyse.
- **Zukunftsreports:** Dividenden-Kalender, Simulation & Regression sowie Szenarien & FIRE.

#### 🤖 KI-Copilot, Trading Agent & Multimodaler PDF-/Bild-Scanner
- **KI-Copilot (Ollama lokal & Cloud-KI):** Erstellt interaktive Widgets und Plugins in isolierter Sandbox (`window.FinSPA_API`) mit striktem ID-Privacy-Shield.
- **Trading Agent (KI):** Kostenbewusste Depot- & Watchlist-Analyse mit länderabhängigen Broker-Presets, Steuerwächter, Session-Cache und **löschbarer Projekt-History** (bis zu 20 Analysen).
- **Multimodaler PDF- & Bild-Scanner:** Liest PDFs, Scans, Fotos und Screenshots (`Strg + V`) über 100 % lokales OCR (Tesseract.js) oder Vision-KI. Das **Visual Blackout Canvas** bietet stufenlosen Zoom (`25 % – 350 %`, `Strg + Mausrad`), Verschieben-Werkzeug (`Leertaste`) und Vollbild-Modus zum präzisen Schwärzen; der lokale PII-Filter anonymisiert AHV, US SSN, UK NINO, IT Codice Fiscale, FR NIR und DE Steuer-IDs.

#### 🌐 API LiveEditor, Budget (50/30/20) & Sicherheit
- **API LiveEditor:** Bulk-Sync (EODHD, Alpha Vantage, Frankfurter FX), Fundamentaldaten, OHLC-Charts, wählbarer FX-Sparkline und integrierter Strukturbaum-Toggle.
- **Budget 50/30/20 & RC10 Budget-Editor:** 6 Frequenzen (inkl. *Alle 2 Wochen*), direkter Gruppenwechsel, Duplizieren, Soll-vs.-Ist-Abgleich, Kündigungsfristen sowie 5- und 10-Jahres-Projektion.
- **Privacy-First & Android Fast-Boot:** Lokales JSON oder **AES-256-verschlüsseltes ZIP** mit PIN-Schutz, modularer Code, 4 ausgelagerte JSON-Sprachpakete (`2'689` Schlüssel) und persistenter IndexedDB Transpile-Cache für blitzschnelle Starts.

### 🛠️ Tech Stack & Ausführung
- **Stack:** React (JSX), Tailwind CSS, Apache ECharts, Chart.js, Plotly.js, PdfToolkit / pdfMake, ExcelJS, CryptoJS, JSZip, Tesseract.js, Capacitor & Electron / WebView2.
- **Ausführung:** `index.html` (mit beiliegendem `FinBundle.zip` / `FinSPA.zip` und `./libs/`) direkt lokal, via Electron/WebView2 oder als Android-APK starten. *(Hinweis für den reinen Browser-Betrieb: Für externe Live-Kurs-APIs muss CORS ggf. temporär freigegeben werden.)*

### 🔭 Planung nächster Releases (Roadmap RC12)
- **Steuer-Los- & Kapitalgewinn-Engine (FIFO / Durchschnittskosten)** + fertiger Quellensteuer-Auszug (CH DA-1, DE Anlage KAP, US 1099 / Wash-Sale, UK Section-104)
- **Echte XIRR / TWR Renditekennzahlen** & Zerlegung in Kurs- vs. Währungseffekt
- **Undo / Redo (`Strg + Z` / `Strg + Y`)** & 1-Klick-Broker-CSV-Presets

### ⚠️ Haftungsausschluss (Disclaimer)
FinBundle PRO ist ein privates Software-Projekt zur Visualisierung und Verwaltung eigener Finanzdaten und stellt **keine finanzielle, steuerliche oder rechtliche Beratung dar**. Die Nutzung erfolgt **vollständig auf eigene Gefahr**. Jegliche Haftung für Richtigkeit, Vollständigkeit, Marktdaten, Steuerberechnungen oder Datenverluste wird ausdrücklich abgelehnt.

---

## 🇬🇧 English

**FinBundle PRO** is a modern, modular Single Page Application (SPA) for Desktop (Windows, macOS, Web) and Mobile/Tablet (Android / Capacitor) designed for comprehensive personal wealth management, securities tracking, real estate, retirement planning, and budgeting.

Unlike cloud-based SaaS trackers, FinBundle PRO is strictly **Privacy-First**: no cloud lock-in, no login, no remote database — **100% offline-capable** with persistent fast-boot caching.

### ✨ Key Features (v1.0.0 RC10)

#### 🌍 Multi-Country Jurisdiction Engine (6 Country Packs)
Select your home country under *Settings → General → Home Country / Tax System* to dynamically adapt tax rules, retirement systems, local trading costs, menus, and asset class labels:
- **🇨🇭 Switzerland (CH):** BVG / 2nd Pillar & Pillar 3a (2026/2027 caps & retroactive buy-in), CH Stamp Duty (`0.075%` / `0.15%`), 35% WHT & ESTV 6-month guard.
- **🇩🇪 Germany (DE):** GRV / bAV & Basisrente (Rürup), order commission & venue fees (no stamp duty), 26.375% withholding tax & `€1,000` / `€2,000` saver allowance.
- **🇫🇷 France (FR):** Retraite, PER & PEA (`€150,000` cap, 5-year rule), French FTT (`0.3%` / `0.4%`) & 30% PFU Flat Tax.
- **🇮🇹 Italy (IT):** INPS / TFR & Fondo Pensione / PIP (`€5,300` from 2026), IFTT Tobin Tax, 26% substitute tax (`12.5%` govt bonds) & `0.2%` annual Bollo.
- **🇬🇧 United Kingdom (UK):** Native British tax year (**6 Apr – 5 Apr**), Workplace Pension, ISA (`£20,000`) & SIPP (`£60,000`), `0.5%` SDRT Stamp Duty, dividend/CGT allowances & 30-day Bed & Breakfast rule.
- **🇺🇸 United States (US):** 401(k) (`$24,500` / `$25,500`) & Traditional/Roth IRA (`$7,500` incl. 50+ / 60–63 catch-up), `$0` brokerage, SEC/FINRA fees, Long-Term Capital Gains (`> 1 year`) & 30-day Wash-Sale rule.

#### ⚡ Command Center, Privacy Mode & Modern UI
- **Global Search (`Ctrl + K` / `Cmd + K`) & Fly-In Cockpit:** Real-time search across assets, tickers, ISINs, bookings, `#tags`, budget items, reports, and plugins.
- **App-Wide Privacy Mode (`Ctrl + Shift + P` or MenuBar toggle):** Masks all figures with `••••` across the Structure Tree, Status Bar, Mobile Bar, all 15 Reports, Budget, API LiveEditor, Global Search, and **all charts** (ECharts, Chart.js, Plotly) while keeping PDF exports readable.
- **Direct Navigation & Unified Desktop Controls:** Clicking any node in the Structure Tree opens the Editor immediately from any view; polished MenuBar with unified window controls on Windows **and** macOS, plus an icon-sidebar Settings dialog.

#### 📈 15 Analytical Reports, AI Suite & Multimodal Scanner
- **15 Native Reports:** Holdings (Overview, Allocation, Liquidity, History, Tax Report, Country-Aware Retirement Performance, Securities Performance), Flows (Category Flow, Waterfall, Passive Income, Top Flow, Booking Analysis), and Future (Dividend Calendar, Regression, Scenarios & FIRE).
- **AI Copilot & Trading Agent:** Local Ollama & Cloud AI with strict ID Privacy Shield; Trading Agent with local broker presets, tax guardrails, session cache, and **deletable project history** (up to 20 runs).
- **Multimodal PDF & Image Scanner:** Supports PDFs, scans, photos, and clipboard screenshots (`Ctrl + V`) via 100% local OCR (Tesseract.js) or Vision AI. Includes a **Visual Blackout Canvas** with smooth zoom (`25% – 350%`, `Ctrl + Wheel`), pan tool (`Space`), fullscreen mode, and multi-country PII redaction (AHV, US SSN, UK NINO, IT Codice Fiscale, FR NIR, DE Tax ID).
- **API LiveEditor, Budget 50/30/20 & Fast-Boot:** Bulk market sync (EODHD, Alpha Vantage, Frankfurter FX) with TreeView toggle, redesigned RC10 Budget Editor (6 frequencies, group switching, duplicate, 5Y/10Y projection), AES-256 encrypted ZIP export, split JSON i18n, and IndexedDB Transpile Cache for rapid Android & desktop startups.

### 🔭 Upcoming Roadmap (RC12)
- **Tax-Lot & Capital Gains Engine (FIFO / Average Cost)** + withholding tax summary (CH DA-1, DE Anlage KAP, US 1099 / Wash-Sale, UK Section-104)
- **True XIRR / TWR Performance Metrics** & price vs. FX attribution
- **Undo / Redo (`Ctrl + Z` / `Ctrl + Y`)** & 1-click broker CSV presets

### ⚠️ Disclaimer
FinBundle PRO is a private software project for personal financial visualization and tracking. It does **not** constitute financial, tax, or legal advice. Use is **entirely at your own risk**; all liability for accuracy, market data, tax calculations, or data loss is expressly disclaimed.

---

## 🇫🇷 Français

**FinBundle PRO** est une application Single Page (SPA) moderne et modulaire pour Desktop (Windows, macOS, Web) et Mobile/Tablette (Android / Capacitor) dédiée au suivi global du patrimoine, des titres, de l'immobilier, de la prévoyance et du budget.

Contrairement aux solutions SaaS classiques, FinBundle PRO repose sur une approche **Privacy-First** stricte : aucun cloud imposé, aucune connexion obligatoire, aucune base distante – **100 % utilisable hors ligne** avec démarrage rapide.

### ✨ Fonctionnalités principales (v1.0.0 RC10)

#### 🌍 Moteur Multi-Pays Jurisdiction Engine (6 pays)
Sous *Paramètres → Général → Pays de résidence / Système fiscal*, l'application adapte automatiquement fiscalité, retraite, frais boursiers, menus et classes d'actifs :
- **🇨🇭 Suisse (CH) :** LPP / 2e pilier & Pilier 3a (plafonds 2026/2027 & rachat dès 2026), droit de timbre (`0.075 %` / `0.15 %`), impôt anticipé 35 % & garde AFC 6 mois.
- **🇩🇪 Allemagne (DE) :** GRV / bAV & Basisrente (Rürup), frais d'ordre sans droit de timbre, impôt libératoire 26.375 % & abattement (`1'000 €` / `2'000 €`).
- **🇫🇷 France (FR) :** Retraite, PER & PEA (plafond `150'000 €`, règle des 5 ans), TTF française (`0.3 %` / `0.4 %`) & PFU Flat Tax 30 %.
- **🇮🇹 Italie (IT) :** INPS / TFR & Fondo Pensione / PIP (`5'300 €` dès 2026), taxe Tobin IFTT, Imposta sostitutiva 26 % (`12.5 %` obligations d'État) & Bollo `0.2 %`.
- **🇬🇧 Royaume-Uni (UK) :** Année fiscale britannique (**06.04 – 05.04**), Workplace Pension, ISA (`£20'000`) & SIPP (`£60'000`), `0.5 %` SDRT Stamp Duty, abattements dividendes/CGT & règle Bed & Breakfast 30j.
- **🇺🇸 États-Unis (US) :** 401(k) (`$24'500` / `$25'500`) & Traditional/Roth IRA (`$7'500` + catch-up 50+ / 60–63), courtage `$0`, frais SEC/FINRA, Long-Term Capital Gains (`> 1 an`) & Wash-Sale 30j.

#### ⚡ Cockpit, Mode Privé, IA, Scanner PDF & Budget
- **Recherche globale (`Ctrl + K`) & Mode Privé (`Ctrl + Shift + P`) :** Masque tous les montants par `••••` dans l'arborescence, la barre d'état, les 15 rapports, le budget, l'API LiveEditor et **tous les graphiques** (ECharts, Chart.js, Plotly), tout en préservant la lisibilité des exports PDF.
- **15 rapports natifs & Plugins :** Rapports d'inventaire, de flux et de projection (FIRE, dividendes, régression), ainsi que des plugins personnalisés isolés via `window.FinSPA_API`.
- **Copilote IA & Trading Agent :** Ollama local et IA Cloud protégés par Privacy Shield ; Trading Agent avec préréglages courtiers locaux, garde fiscale, cache de session et **historique supprimable** (20 analyses).
- **Scanner PDF & Images multimodal :** OCR 100 % local (Tesseract.js) ou Vision IA avec **Visual Blackout Canvas** doté de zoom (`25 % – 350 %`, `Ctrl + Molette`), déplacement (`Espace`), plein écran et filtre PII multi-pays (AVS, NIR, SSN, NINO, Codice Fiscale, Steuer-ID).
- **API LiveEditor, Budget 50/30/20 & Fast-Boot :** Synchronisation boursière (EODHD, Alpha Vantage, Frankfurter FX) avec bouton Arborescence, nouvel éditeur de budget RC10 (6 fréquences, changement de groupe, duplication, projection 10 ans), export ZIP chiffré **AES-256** et cache IndexedDB pour un démarrage ultra-rapide sur Android et Desktop.

### 🔭 Feuille de route (RC12)
- **Moteur de lots fiscaux & plus-values (FIFO / coût moyen)** + relevé d'impôt à la source
- **Indicateurs XIRR / TWR** et décomposition effet cours vs effet de change (FX)
- **Annuler / Rétablir (`Ctrl + Z` / `Ctrl + Y`)** & profils d'import CSV courtiers en 1 clic

### ⚠️ Clause de non-responsabilité
FinBundle PRO est un projet logiciel privé de suivi patrimonial et ne constitue **aucun conseil financier, fiscal ou juridique**. L'utilisation se fait **entièrement aux risques de l'utilisateur**, sans aucune garantie ni responsabilité quant aux données, calculs ou pertes éventuelles.

---

## 🇮🇹 Italiano

**FinBundle PRO** è una Single Page Application (SPA) moderna e modulare per Desktop (Windows, macOS, Web) e Mobile/Tablet (Android / Capacitor) per la gestione completa di patrimonio, titoli, immobili, previdenza e budget.

A differenza delle piattaforme SaaS cloud, FinBundle PRO adotta un approccio rigorosamente **Privacy-First**: nessun obbligo cloud, nessun login, nessun database remoto – **100 % utilizzabile offline** con avvio rapido.

### ✨ Funzionalità principali (v1.0.0 RC10)

#### 🌍 Motore Multi-Paese Jurisdiction Engine (6 paesi)
In *Impostazioni → Generale → Paese di residenza / Sistema fiscale*, l'app adatta automaticamente fisco, previdenza, costi di negoziazione, menu e classi di asset:
- **🇨🇭 Svizzera (CH):** LPP / 2° pilastro & Pilastro 3a (limiti 2026/2027 & riscatto dal 2026), tassa di bollo (`0.075 %` / `0.15 %`), imposta preventiva 35 % & guardia AFC 6 mesi.
- **🇩🇪 Germania (DE):** GRV / bAV & Basisrente (Rürup), commissioni senza bollo, imposta 26.375 % & franchigia (`1'000 €` / `2'000 €`).
- **🇫🇷 Francia (FR):** Retraite, PER & PEA (limite `150'000 €`, regola 5 anni), TTF francese (`0.3 %` / `0.4 %`) & PFU Flat Tax 30 %.
- **🇮🇹 Italia (IT):** INPS / TFR & Fondo Pensione / PIP (`5'300 €` dal 2026), Tobin Tax IFTT, Imposta sostitutiva 26 % (`12.5 %` titoli di Stato) & Imposta di bollo `0.2 %`.
- **🇬🇧 Regno Unito (UK):** Anno fiscale britannico (**06.04 – 05.04**), Workplace Pension, ISA (`£20'000`) & SIPP (`£60'000`), `0.5 %` SDRT Stamp Duty, franchigie dividendi/CGT & regola Bed & Breakfast 30gg.
- **🇺🇸 Stati Uniti (US):** 401(k) (`$24'500` / `$25'500`) & Traditional/Roth IRA (`$7'500` + catch-up 50+ / 60–63), brokerage `$0`, spese SEC/FINRA, Long-Term Capital Gains (`> 1 anno`) & Wash-Sale 30gg.

#### ⚡ Centro Comandi, Modalità Privacy, IA, Scanner PDF & Budget
- **Ricerca globale (`Ctrl + K`) & Modalità Privacy (`Ctrl + Shift + P`):** Oscura tutti gli importi con `••••` in albero, barra di stato, 15 report, budget, API LiveEditor e **tutti i grafici** (ECharts, Chart.js, Plotly), lasciando leggibili gli export PDF.
- **15 Report analitici & Plugin:** Inventario, flussi e proiezioni (FIRE, calendario dividendi, regressione) più plugin personalizzati in sandbox (`window.FinSPA_API`).
- **Copilota IA & Trading Agent:** Ollama locale e IA Cloud con Privacy Shield; Trading Agent con preset broker locali, guardia fiscale, cache di sessione e **cronologia eliminabile** (fino a 20 analisi).
- **Scanner PDF & Immagini multimodale:** OCR 100 % locale (Tesseract.js) o Vision IA con **Visual Blackout Canvas** dotato di zoom (`25 % – 350 %`, `Ctrl + Rotella`), spostamento (`Spazio`), schermo intero e filtro PII multi-paese (Codice Fiscale, AVS, SSN, NINO, NIR, Steuer-ID).
- **API LiveEditor, Budget 50/30/20 & Fast-Boot:** Sincronizzazione quotazioni (EODHD, Alpha Vantage, Frankfurter FX) con pulsante Albero, nuovo Budget Editor RC10 (6 frequenze, cambio gruppo, duplica, proiezione 10 anni), export ZIP crittografato **AES-256** e cache IndexedDB per avvii rapidissimi su Android e Desktop.

### 🔭 Roadmap prossimi rilasci (RC12)
- **Motore lotti fiscali & plusvalenze (FIFO / costo medio)** + prospetto ritenute alla fonte
- **Metriche XIRR / TWR** e scomposizione effetto prezzo vs cambio (FX)
- **Annulla / Ripeti (`Ctrl + Z` / `Ctrl + Y`)** & preset CSV broker in 1 clic

### ⚠️ Esclusione di responsabilità
FinBundle PRO è un progetto software privato per il monitoraggio finanziario personale e **non costituisce consulenza finanziaria, fiscale o legale**. L'utilizzo avviene **interamente a proprio rischio**, declinando ogni responsabilità su dati di mercato, calcoli fiscali o perdite di dati.

---

## 💖 Weiterentwicklung / Support / Soutien / Supporto

Wenn Sie dieses Produkt sinnvoll finden, können Sie unter folgendem Link zur Weiterentwicklung beitragen / If you find this project useful, you can support its ongoing development here:

[![Spenden mit PayPal](https://www.paypalobjects.com/de_DE/CH/i/btn/btn_donateCC_LG.gif)](https://www.paypal.com/donate/?hosted_button_id=ZSNNLBN67AE8J)

---

## 🖼️ Screenshots (`Demo_Datensatz.json`)

### Bild 1 – Budget Verwaltung / Budget Management / Gestion budgétaire / Gestione Budget

<img width="2404" height="1176" alt="image" src="https://github.com/user-attachments/assets/ee476a86-c782-4aa1-84b8-131bd22c9ac3" />

### Bild 2 – Asset Tracking

<img width="2400" height="1174" alt="Bild 1" src="https://github.com/user-attachments/assets/6035c67b-ba41-476d-b006-6949985075fc" />

### Bild 3 – Plugin Integration (AI-Abfragen / AI Widgets / Intégration Plugins / Integrazione Plugin)

<img width="2364" height="1316" alt="image" src="https://github.com/user-attachments/assets/f01fb519-de9e-4e12-9eeb-09c2b23a54ec" />

### Bild 4 – Schnellzugriff Integration / Quick Access / Accès rapide / Accesso rapido

<img width="824" height="1162" alt="image" src="https://github.com/user-attachments/assets/365a0255-a483-4a9a-928c-e182ee9f984e" />
