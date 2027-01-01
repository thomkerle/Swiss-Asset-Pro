/**
 * @file HelpViewer.jsx
 * @description Interaktives FinBundle Pro Benutzerhandbuch (1.0.0 RC16 / 2027-ready):
 * - 13 lokalisierte Vektor-SVG-Diagramme (DE/EN/FR/IT) mit 100% expliziten Hex-Farben (Light & Dark Mode)
 * - Volltextsuche mit Suchfeld, Such-/Reset-Button und Treffer-Highlighting
 * - Badges, Tabellen, Info-/Warnboxen, Inline-Code, Vor-/Zurück-Navigation & Escape-Taste
 * - Automatischer SVG-Fallback nach Kapitel-ID & strikt React-Hook-konform
 */

const React = require('react');
const { useState, useMemo, useEffect, useRef } = React;

const getRequire = () => { try { return require; } catch (e) { return () => ({}); } };
const safeRequire = getRequire();

const getModule = (name, fallback) => {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
        const keys = Object.keys(window.__FinSPAModules);
        const foundKey = keys.find(k => k === name || k.endsWith('/' + name) || k.endsWith(name));
        if (foundKey) {
            if (typeof window.require === 'function') {
                try { return window.require(foundKey); } catch (e) { console.error('[HelpViewer] Modul-Fehler:', e); }
            }
            const mod = window.__FinSPAModules[foundKey];
            return mod?.exports?.default || mod?.exports || mod;
        }
    }
    try { return typeof fallback === 'function' ? fallback() : fallback; } catch (e) { return {}; }
};

const rawIcon = getModule('Icons.jsx', () => safeRequire('./Icons.jsx') || safeRequire('../Icons.jsx'));
const Icon = (typeof rawIcon === 'function' ? rawIcon : rawIcon?.default) || (({ name, className, size }) => <span className={className} style={{ fontSize: size }}>[{name}]</span>);

const useIsDarkMode = () => {
    const readDark = () => {
        if (typeof document === 'undefined') return false;
        return document.documentElement.classList.contains('dark');
    };
    const [isDark, setIsDark] = useState(readDark);

    useEffect(() => {
        if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
        const obs = new MutationObserver(() => setIsDark(readDark()));
        obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        setIsDark(readDark());
        return () => obs.disconnect();
    }, []);

    return isDark;
};

const HELP_UI = {
    de: {
        searchPlaceholder: 'Handbuch durchsuchen (z.B. Länder, Privacy, 401(k), ISA, Trading Agent, OCR)...',
        searchBtn: 'Suchen',
        noResults: 'Keine passenden Kapitel gefunden.',
        resetSearch: 'Suche zurücksetzen',
        chapters: 'Kapitel',
        matches: 'Treffer',
        prev: 'Vorheriges Kapitel',
        next: 'Nächstes Kapitel',
        close: 'Schliessen (Esc)',
        loading: 'Lade Hilfedatei'
    },
    en: {
        searchPlaceholder: 'Search manual (e.g. Countries, Privacy, 401(k), ISA, Trading Agent, OCR)...',
        searchBtn: 'Search',
        noResults: 'No matching chapters found.',
        resetSearch: 'Reset search',
        chapters: 'Chapters',
        matches: 'matches',
        prev: 'Previous chapter',
        next: 'Next chapter',
        close: 'Close (Esc)',
        loading: 'Loading help file'
    },
    fr: {
        searchPlaceholder: 'Rechercher dans le manuel (ex. Pays, Privé, PER/PEA, ISA, Trading Agent, OCR)...',
        searchBtn: 'Rechercher',
        noResults: 'Aucun chapitre correspondant trouvé.',
        resetSearch: 'Réinitialiser la recherche',
        chapters: 'Chapitres',
        matches: 'résultats',
        prev: 'Chapitre précédent',
        next: 'Chapitre suivant',
        close: 'Fermer (Échap)',
        loading: 'Chargement du fichier d\'aide'
    },
    it: {
        searchPlaceholder: 'Cerca nel manuale (es. Paesi, Privacy, Fondo Pensione, ISA, Trading Agent, OCR)...',
        searchBtn: 'Cerca',
        noResults: 'Nessun capitolo corrispondente trovato.',
        resetSearch: 'Reimposta ricerca',
        chapters: 'Capitoli',
        matches: 'risultati',
        prev: 'Capitolo precedente',
        next: 'Capitolo successivo',
        close: 'Chiudi (Esc)',
        loading: 'Caricamento file di aiuto'
    }
};

const SECTION_DEFAULT_DIAGRAMS = {
    intro: 'layout_3col',
    jurisdictions: 'jurisdictions_matrix',
    treeview: 'treeview_features',
    bookings_splits: 'split_and_cc',
    recurring_bookings: 'recurring_and_fees',
    bank_import: 'pdf_multimodal_scanner',
    ai_copilot: 'ai_privacy_shield',
    trading_agent: 'trading_agent',
    reports_detail: 'reports_matrix',
    pillar3a_2027: 'pillar3a_2027',
    uc7: 'pillar3a_2027',
    budget: 'budget_503020',
    full_export: 'export_orchestrator'
};

const SVG_I18N = {
    de: {
        tree: 'Strukturbaum', pinned: 'Angepinnt', workspace: 'Arbeitsbereich (Mitte)', props: 'Eigenschaften',
        kpis: 'KPIs & 3-Wege Sparkline', journal: 'Buchungsjournal / 15 Reports', flyin: 'Fly-In (Strg+K)',
        dualFx: 'Fremdwährung ⇄ CHF', groupSort: 'Bank | Klasse | Währ.  •  Wert ↓', curToggle: 'Orig ⇄ Basis',
        ccWarn: 'KK 82%', syncOk: 'API Sync OK', splitTitle: 'AKTIENSPLIT (1 : 4)',
        before: 'Vorher', after: 'Nachher', shares: 'Stücke', price: 'Kurs', valueNeutral: 'Wert unverändert (wertneutral)',
        ccTitle: 'KREDITKARTE & AUSGLEICH', limit: 'Limite CHF 5\'000', used: 'Beansprucht', settle: 'Ausgleich via Girokonto',
        sources: 'Quellen', sanitizer: 'Lokaler Privacy-Sanitizer', dupGuard: 'Smart Duplikat-Guard', target: 'Zielkonto / Depot',
        masked: 'IBAN, AHV, Namen maskiert', sameDayOk: 'Gleicher Tag/Betrag OK',
        localDevice: 'DEIN GERÄT (100% LOKAL)', realData: 'Echte Namen & Werte', finspaApi: 'FinSPA_API Sandbox',
        privacyWall: 'PRIVACY SHIELD', idsOnly: 'Nur IDs & Schema', cloudOrOllama: 'KI-MODELLE (2026/2027)',
        ollamaLocal: 'Ollama (Lokal, Offline)', cloudModels: 'Gemini 4/Helium • GPT-6 • Claude 5.5',
        employed: 'Angestellt (mit PK)', selfEmployed: 'Selbstständig (ohne PK, 20%)', buyIn: 'Nachträglicher 3a-Einkauf ab 2026',
        buyInSub: 'Lücken ab 2025 bis max. kleines 3a-Limit',
        needs: 'Needs ≤ 50%', wants: 'Wants ≤ 30%', savings: 'Savings ≥ 20%', planVsAct: 'Soll vs. Ist (Ø Monat)',
        plan: 'Budget-Plan', actual: 'Reale Buchungen',
        allReports: '15 Analyseberichte + Budget', pdfOut: 'PDF Gesamtreport', excelOut: 'Excel Workbook (.xlsx)',
        pdfFeats: 'Deckblatt • TOC • White-BG Charts', excelFeats: 'SUM/IF Formeln • 3a 2027 • Budget',
        repGrp1: 'Bestand & Struktur (4)', repGrp1Items: 'Allokation • Übersicht • Liquidität • Historie',
        repGrp2: 'Bewegung & Cashflow (5)', repGrp2Items: 'Kategorie-Flow • Wasserfall • Buchungen • Passiv • Top Flow',
        repGrp3: 'Vorsorge, Depot & Steuern (4)', repGrp3Items: 'Dividenden • Vorsorge (8 Länder) • Depot • Steuern',
        repGrp4: 'Zukunft & FIRE (2)', repGrp4Items: 'Regression (Horizont) • Szenarien & FIRE-Ziel',
        taInputs: '1. Depot, Watchlist & EODHD', taInputsSub1: 'Bestand + 0-Stk. / Watchlist', taInputsSub2: 'SMA • RSI • 52W-Spanne',
        taAiTitle: '2. Cloud-KI + Privacy Shield', taAiSub: 'Gemini • GPT-6 • Claude 5.5', taAiNoNames: 'Anonyme IDs • Kein Klartext',
        taCheckTitle: '3. Lokale Kosten- & Steuer-Prüfung', taFeeBroker: 'Broker-Preset (Land)', taFeeBank: 'Bank-Preset (Land)', taEstv: 'Steuerwächter (CH/DE/UK/US)',
        taHitlTitle: '4. Human-in-the-Loop (Keine Auto-Order)', taHitlActions: 'Simulieren • Paper-Log • Buchung vorbereiten',
        pdfInTitle: '1. Eingabe (Multi-Format)', pdfIn1: 'PDF (Text + AcroForm + Scan)', pdfIn2: 'Bilder (PNG/JPG/WebP/BMP)', pdfIn3: 'Zwischenablage (Strg+V)',
        pdfPathA: 'WEG A: 100% Lokales OCR', pdfPathASub: 'Tesseract.js (DE/FR/IT/EN)', pdfPathASan: '+ Lokaler PII-Textfilter',
        pdfPathB: 'WEG B: Schwärzen + Vision-KI', pdfPathBSub: 'Visual Blackout Canvas', pdfPathBSan: 'Sensible Zonen lokal schwärzen',
        pdfOutTitle: '4 Dokumentprofile', pdfOut1: 'Kontoauszug / Kreditkarte', pdfOut2: 'Wertschriften / Dividenden', pdfOut3: 'PK-Ausweis (pensionProfile)', pdfOut4: 'Säule 3a Ausweis',
        recTitle: 'AUTOMATISCHE BUCHUNGEN (STICHTAG)', recFreqs: 'Täglich • Mo–Fr • Wöchentl. • Monatl. • Quartal • Jährl.',
        recDay1: 'Tag 1–31 (fix)', recDay2: 'Anfangs Monat (1.)', recDay3: 'Ende Monat (28–31.)', recExec: 'Auto-Ausführung am App-Stichtag (Duplikatschutz)',
        chFeeTitle: 'LOKALE WERTSCHRIFTEN-KOSTEN (RC16)', chTradeVal: 'Hauptbuchung: Stücke × Kurs',
        chFee1: 'Courtage / Ordergebühr / Commission', chFee2: 'Lokale Steuer (Stempel / SDRT / TTF / AbgSt)', chFee3: 'Börse / FX / Quellensteuer (Presets)', chFeeNote: 'Optionale Felder → eigene Gebühr-Buchungen',
        jurTitle: 'MULTI-LÄNDER JURISDICTION ENGINE (RC16 — 8 LÄNDER-PACKS)',
        jurFoot: 'Dynamische Menüs • Lokale Wertschriften-Gebühren • Steuerjahr • Renten-Töpfe • Multi-Länder PII-Filter'
    },
    en: {
        tree: 'Structure Tree', pinned: 'Pinned', workspace: 'Workspace (Center)', props: 'Properties',
        kpis: 'KPIs & 3-Way Sparkline', journal: 'Booking Journal / 15 Reports', flyin: 'Fly-In (Ctrl+K)',
        dualFx: 'Foreign FX ⇄ Base', groupSort: 'Bank | Class | Curr.  •  Val ↓', curToggle: 'Orig ⇄ Base',
        ccWarn: 'CC 82%', syncOk: 'API Sync OK', splitTitle: 'STOCK SPLIT (1 : 4)',
        before: 'Before', after: 'After', shares: 'Shares', price: 'Price', valueNeutral: 'Total value unchanged',
        ccTitle: 'CREDIT CARD & SETTLEMENT', limit: 'Limit CHF 5,000', used: 'Utilized', settle: 'Settle via Bank Account',
        sources: 'Sources', sanitizer: 'Local Privacy Sanitizer', dupGuard: 'Smart Duplicate Guard', target: 'Target Account / Depot',
        masked: 'IBAN, SSN, Names masked', sameDayOk: 'Same-day identical OK',
        localDevice: 'YOUR DEVICE (100% LOCAL)', realData: 'Real Names & Values', finspaApi: 'FinSPA_API Sandbox',
        privacyWall: 'PRIVACY SHIELD', idsOnly: 'IDs & Schema only', cloudOrOllama: 'AI MODELS (2026/2027)',
        ollamaLocal: 'Ollama (Local, Offline)', cloudModels: 'Gemini 4/Helium • GPT-6 • Claude 5.5',
        employed: 'Employed (with PF)', selfEmployed: 'Self-Employed (no PF, 20%)', buyIn: 'Retroactive 3a Buy-In from 2026',
        buyInSub: 'Gaps >= 2025 capped at small 3a limit',
        needs: 'Needs ≤ 50%', wants: 'Wants ≤ 30%', savings: 'Savings ≥ 20%', planVsAct: 'Plan vs. Actual (Monthly Avg)',
        plan: 'Budget Plan', actual: 'Actual Bookings',
        allReports: '15 Analytical Reports + Budget', pdfOut: 'Master PDF Report', excelOut: 'Excel Workbook (.xlsx)',
        pdfFeats: 'Cover • TOC • White-BG Charts', excelFeats: 'SUM/IF Formulas • 3a 2027 • Budget',
        repGrp1: 'Holdings & Structure (4)', repGrp1Items: 'Allocation • Overview • Liquidity • History',
        repGrp2: 'Flows & Cashflow (5)', repGrp2Items: 'Category Flow • Waterfall • Bookings • Passive • Top Flow',
        repGrp3: 'Pension, Securities & Tax (4)', repGrp3Items: 'Dividends • Retirement (8 Countries) • Securities • Tax',
        repGrp4: 'Future & FIRE (2)', repGrp4Items: 'Regression (Horizon) • Scenarios & FIRE Goal',
        taInputs: '1. Portfolio, Watchlist & EODHD', taInputsSub1: 'Holdings + 0-Share Watchlist', taInputsSub2: 'SMA • RSI • 52W Range',
        taAiTitle: '2. Cloud AI + Privacy Shield', taAiSub: 'Gemini • GPT-6 • Claude 5.5', taAiNoNames: 'Anonymous IDs • No Real Names',
        taCheckTitle: '3. Local Fee & Tax Guard Check', taFeeBroker: 'Local Broker Preset', taFeeBank: 'Local Bank Preset', taEstv: 'Tax Guard (CH/DE/UK/US)',
        taHitlTitle: '4. Human-in-the-Loop (No Auto-Orders)', taHitlActions: 'Simulate • Paper Log • Prepare Booking',
        pdfInTitle: '1. Input (Multi-Format)', pdfIn1: 'PDF (Text + AcroForm + Scan)', pdfIn2: 'Images (PNG/JPG/WebP/BMP)', pdfIn3: 'Clipboard Paste (Ctrl+V)',
        pdfPathA: 'PATH A: 100% Local OCR', pdfPathASub: 'Tesseract.js (DE/FR/IT/EN)', pdfPathASan: '+ Local PII Text Sanitizer',
        pdfPathB: 'PATH B: Redact + Vision AI', pdfPathBSub: 'Visual Blackout Canvas', pdfPathBSan: 'Black out sensitive areas locally',
        pdfOutTitle: '4 Document Profiles', pdfOut1: 'Bank / Credit Card Statement', pdfOut2: 'Securities / Dividends', pdfOut3: 'Pension Cert. (pensionProfile)', pdfOut4: 'Pillar 3a Certificate',
        recTitle: 'AUTOMATIC BOOKINGS (KEY DATE)', recFreqs: 'Daily • Weekdays • Weekly • Monthly • Quarterly • Yearly',
        recDay1: 'Fixed Day (1–31)', recDay2: 'Month Start (1st)', recDay3: 'Month End (28–31)', recExec: 'Auto-booked on App Key Date (Duplicate Guard)',
        chFeeTitle: 'LOCAL SECURITIES COSTS (RC16)', chTradeVal: 'Main Entry: Shares × Price',
        chFee1: 'Brokerage / Commission / Dealing Charge', chFee2: 'Local Tax (Stamp / SDRT / FTT / SEC)', chFee3: 'Exchange / FX / Withholding Tax Presets', chFeeNote: 'Filled optional fields → separate Fee bookings',
        jurTitle: 'MULTI-COUNTRY JURISDICTION ENGINE (RC16 — 8 COUNTRY PACKS)',
        jurFoot: 'Dynamic Menus • Local Trade Costs • Tax Year Bounds • Retirement Buckets • Multi-Country PII Redaction'
    },
    fr: {
        tree: 'Arborescence', pinned: 'Épinglés', workspace: 'Espace de travail', props: 'Propriétés',
        kpis: 'KPIs & Sparkline 3 modes', journal: 'Journal / 15 Rapports', flyin: 'Fly-In (Ctrl+K)',
        dualFx: 'Devise ⇄ Base', groupSort: 'Banque | Classe | Dev. • Val ↓', curToggle: 'Orig ⇄ Base',
        ccWarn: 'CC 82%', syncOk: 'Synchro OK', splitTitle: 'DIVISION D\'ACTIONS (1 : 4)',
        before: 'Avant', after: 'Après', shares: 'Parts', price: 'Cours', valueNeutral: 'Valeur totale inchangée',
        ccTitle: 'CARTE DE CRÉDIT & RÈGLEMENT', limit: 'Limite CHF 5\'000', used: 'Utilisé', settle: 'Règlement via compte',
        sources: 'Sources', sanitizer: 'Anonymiseur local', dupGuard: 'Anti-doublons Smart', target: 'Compte / Dépôt cible',
        masked: 'IBAN, AVS, Noms masqués', sameDayOk: 'Doublons même jour OK',
        localDevice: 'VOTRE APPAREIL (100% LOCAL)', realData: 'Vrais noms & montants', finspaApi: 'Sandbox FinSPA_API',
        privacyWall: 'PRIVACY SHIELD', idsOnly: 'IDs & Schéma seuls', cloudOrOllama: 'MODÈLES IA (2026/2027)',
        ollamaLocal: 'Ollama (Local, Hors ligne)', cloudModels: 'Gemini 4/Helium • GPT-6 • Claude 5.5',
        employed: 'Salarié (avec LPP)', selfEmployed: 'Indépendant (sans LPP, 20%)', buyIn: 'Rachat rétroactif 3a dès 2026',
        buyInSub: 'Lacunes >= 2025 (max. petit plafond 3a)',
        needs: 'Besoins ≤ 50%', wants: 'Envies ≤ 30%', savings: 'Épargne ≥ 20%', planVsAct: 'Plan vs Réel (Moy. mens.)',
        plan: 'Plan budgétaire', actual: 'Écritures réelles',
        allReports: '15 Rapports d\'analyse + Budget', pdfOut: 'Rapport PDF complet', excelOut: 'Classeur Excel (.xlsx)',
        pdfFeats: 'Couverture • Sommaire • Graphiques', excelFeats: 'Formules SUM/IF • 3a 2027 • Budget',
        repGrp1: 'Inventaire & Structure (4)', repGrp1Items: 'Allocation • Aperçu • Liquidité • Historique',
        repGrp2: 'Mouvements & Cashflow (5)', repGrp2Items: 'Flux Cat. • Cascade • Écritures • Passif • Top Flow',
        repGrp3: 'Prévoyance, Titres & Impôts (4)', repGrp3Items: 'Dividendes • Prévoyance (8 pays) • Titres • Impôts',
        repGrp4: 'Futur & FIRE (2)', repGrp4Items: 'Régression (Horizon) • Scénarios & Objectif FIRE',
        taInputs: '1. Dépôt, Watchlist & EODHD', taInputsSub1: 'Positions + Watchlist (0 part)', taInputsSub2: 'SMA • RSI • Plage 52S',
        taAiTitle: '2. IA Cloud + Privacy Shield', taAiSub: 'Gemini • GPT-6 • Claude 5.5', taAiNoNames: 'IDs anonymes • Sans noms réels',
        taCheckTitle: '3. Contrôle Frais & Fiscal Local', taFeeBroker: 'Preset Courtier local', taFeeBank: 'Preset Banque locale', taEstv: 'Garde fiscale (6 pays)',
        taHitlTitle: '4. Human-in-the-Loop (Aucun ordre auto)', taHitlActions: 'Simuler • Paper-Log • Préparer écriture',
        pdfInTitle: '1. Entrée (Multi-Format)', pdfIn1: 'PDF (Texte + AcroForm + Scan)', pdfIn2: 'Images (PNG/JPG/WebP/BMP)', pdfIn3: 'Presse-papiers (Ctrl+V)',
        pdfPathA: 'VOIE A : OCR 100% Local', pdfPathASub: 'Tesseract.js (DE/FR/IT/EN)', pdfPathASan: '+ Anonymiseur texte PII',
        pdfPathB: 'VOIE B : Caviardage + Vision IA', pdfPathBSub: 'Visual Blackout Canvas', pdfPathBSan: 'Masquage visuel local avant envoi',
        pdfOutTitle: '4 Profils de documents', pdfOut1: 'Relevé bancaire / Carte', pdfOut2: 'Titres / Dividendes', pdfOut3: 'Certificat LPP (pensionProfile)', pdfOut4: 'Certificat Pilier 3a',
        recTitle: 'ÉCRITURES AUTOMATIQUES (ÉCHÉANCE)', recFreqs: 'Quotidien • Lun–Ven • Hebdo • Mensuel • Trim. • Annuel',
        recDay1: 'Jour fixe (1–31)', recDay2: 'Début de mois (1er)', recDay3: 'Fin de mois (28–31)', recExec: 'Exécution auto à la date du jour (Anti-doublon)',
        chFeeTitle: 'FRAIS SUR TITRES LOCAUX (RC16)', chTradeVal: 'Écriture principale : Parts × Cours',
        chFee1: 'Courtage / Commission', chFee2: 'Taxe locale (Timbre / TTF / SDRT / PFU)', chFee3: 'Frais bourse / FX / Retenue source', chFeeNote: 'Champs remplis → écritures de frais séparées',
        jurTitle: 'MOTEUR MULTI-PAYS JURISDICTION ENGINE (RC16 — 8 PAYS)',
        jurFoot: 'Menus dynamiques • Frais locaux • Année fiscale • Plafonds retraite • Filtre PII multi-pays'
    },
    it: {
        tree: 'Albero', pinned: 'Fissati', workspace: 'Area di lavoro', props: 'Proprietà',
        kpis: 'KPI & Sparkline 3 modi', journal: 'Giornale / 15 Report', flyin: 'Fly-In (Ctrl+K)',
        dualFx: 'Valuta ⇄ Base', groupSort: 'Banca | Classe | Val. • Val ↓', curToggle: 'Orig ⇄ Base',
        ccWarn: 'CC 82%', syncOk: 'Sinc API OK', splitTitle: 'FRAZIONAMENTO (1 : 4)',
        before: 'Prima', after: 'Dopo', shares: 'Quote', price: 'Prezzo', valueNeutral: 'Valore totale invariato',
        ccTitle: 'CARTA DI CREDITO & SALDO', limit: 'Limite CHF 5\'000', used: 'Utilizzato', settle: 'Saldo da conto bancario',
        sources: 'Fonti', sanitizer: 'Anonimizzatore locale', dupGuard: 'Anti-duplicati Smart', target: 'Conto / Deposito',
        masked: 'IBAN, AVS, Nomi mascherati', sameDayOk: 'Stesso giorno OK',
        localDevice: 'TUO DISPOSITIVO (100% LOCALE)', realData: 'Nomi & valori reali', finspaApi: 'Sandbox FinSPA_API',
        privacyWall: 'PRIVACY SHIELD', idsOnly: 'Solo ID & Schema', cloudOrOllama: 'MODELLI IA (2026/2027)',
        ollamaLocal: 'Ollama (Locale, Offline)', cloudModels: 'Gemini 4/Helium • GPT-6 • Claude 5.5',
        employed: 'Dipendente (con CP)', selfEmployed: 'Indipendente (senza CP, 20%)', buyIn: 'Riscatto retroattivo 3a dal 2026',
        buyInSub: 'Lacune >= 2025 (max. piccolo limite 3a)',
        needs: 'Necessità ≤ 50%', wants: 'Desideri ≤ 30%', savings: 'Risparmio ≥ 20%', planVsAct: 'Piano vs Reale (Media mens.)',
        plan: 'Piano budget', actual: 'Transazioni reali',
        allReports: '15 Report analitici + Budget', pdfOut: 'Report PDF completo', excelOut: 'File Excel (.xlsx)',
        pdfFeats: 'Copertina • Indice • Grafici chiari', excelFeats: 'Formule SUM/IF • 3a 2027 • Budget',
        repGrp1: 'Inventario & Struttura (4)', repGrp1Items: 'Allocazione • Panoramica • Liquidità • Storico',
        repGrp2: 'Flussi & Cashflow (5)', repGrp2Items: 'Flusso Cat. • Cascata • Registrazioni • Passivo • Top Flow',
        repGrp3: 'Previdenza, Titoli & Fisco (4)', repGrp3Items: 'Dividendi • Previdenza (8 paesi) • Titoli • Fisco',
        repGrp4: 'Futuro & FIRE (2)', repGrp4Items: 'Regressione (Orizzonte) • Scenari & Obiettivo FIRE',
        taInputs: '1. Deposito, Watchlist & EODHD', taInputsSub1: 'Posizioni + Watchlist (0 quote)', taInputsSub2: 'SMA • RSI • Range 52S',
        taAiTitle: '2. IA Cloud + Privacy Shield', taAiSub: 'Gemini • GPT-6 • Claude 5.5', taAiNoNames: 'Solo ID anonimi • No nomi reali',
        taCheckTitle: '3. Verifica Costi & Fisco Locale', taFeeBroker: 'Preset Broker locale', taFeeBank: 'Preset Banca locale', taEstv: 'Guardia fiscale (6 paesi)',
        taHitlTitle: '4. Human-in-the-Loop (No ordini auto)', taHitlActions: 'Simula • Paper-Log • Prepara transazione',
        pdfInTitle: '1. Input (Multi-Formato)', pdfIn1: 'PDF (Testo + AcroForm + Scan)', pdfIn2: 'Immagini (PNG/JPG/WebP/BMP)', pdfIn3: 'Appunti (Ctrl+V)',
        pdfPathA: 'VIA A: OCR 100% Locale', pdfPathASub: 'Tesseract.js (DE/FR/IT/EN)', pdfPathASan: '+ Filtro testo PII locale',
        pdfPathB: 'VIA B: Oscuramento + Vision IA', pdfPathBSub: 'Visual Blackout Canvas', pdfPathBSan: 'Oscura dati sensibili in locale',
        pdfOutTitle: '4 Profili documento', pdfOut1: 'Estratto conto / Carta', pdfOut2: 'Titoli / Dividendi', pdfOut3: 'Certificato CP (pensionProfile)', pdfOut4: 'Certificato Pilastro 3a',
        recTitle: 'TRANSAZIONI AUTOMATICHE (SCADENZA)', recFreqs: 'Giornaliero • Lun–Ven • Sett. • Mensile • Trim. • Ann.',
        recDay1: 'Giorno fisso (1–31)', recDay2: 'Inizio mese (1°)', recDay3: 'Fine mese (28–31)', recExec: 'Esecuzione auto alla data app (Anti-duplicati)',
        chFeeTitle: 'COSTI TITOLI LOCALI (RC16)', chTradeVal: 'Registrazione base: Quote × Prezzo',
        chFee1: 'Commissione / Brokerage', chFee2: 'Tassa locale (Bollo / IFTT / SDRT / 26%)', chFee3: 'Spese mercato / FX / Ritenuta fonte', chFeeNote: 'Campi compilati → registrazioni spese separate',
        jurTitle: 'MOTORE MULTI-PAESE JURISDICTION ENGINE (RC16 — 8 PAESI)',
        jurFoot: 'Menu dinamici • Costi locali • Anno fiscale • Tetti previdenziali • Filtro PII multi-paese'
    }
};

const getSvgPalette = (isDark) => isDark ? {
    canvasBg: '#0f172a',
    canvasBorder: '#334155',
    cardBg: '#1e293b',
    cardBorder: '#334155',
    subBg: '#0f172a',
    barMuted: '#334155',
    textMain: '#f1f5f9',
    textSub: '#cbd5e1',
    textMuted: '#94a3b8',
    blueText: '#60a5fa',
    blueSoftBg: '#1e3a5f',
    blueBorder: '#1d4ed8',
    amberText: '#fbbf24',
    amberSoftBg: '#451a03',
    amberBorder: '#b45309',
    amberBar: '#d97706',
    emeraldText: '#34d399',
    emeraldSoftBg: '#064e3b',
    emeraldBorder: '#047857',
    indigoText: '#a5b4fc',
    indigoSoftBg: '#1e1b4b',
    indigoBorder: '#4338ca',
    purpleText: '#c084fc',
    purpleSoftBg: '#3b0764',
    purpleBorder: '#7e22ce',
    roseText: '#fb7185',
    roseSoftBg: '#4c0519',
    roseBorder: '#be123c'
} : {
    canvasBg: '#f1f5f9',
    canvasBorder: '#cbd5e1',
    cardBg: '#ffffff',
    cardBorder: '#e2e8f0',
    subBg: '#f8fafc',
    barMuted: '#e2e8f0',
    textMain: '#0f172a',
    textSub: '#475569',
    textMuted: '#64748b',
    blueText: '#2563eb',
    blueSoftBg: '#eff6ff',
    blueBorder: '#93c5fd',
    amberText: '#b45309',
    amberSoftBg: '#fffbeb',
    amberBorder: '#fcd34d',
    amberBar: '#fbbf24',
    emeraldText: '#047857',
    emeraldSoftBg: '#ecfdf5',
    emeraldBorder: '#6ee7b7',
    indigoText: '#4338ca',
    indigoSoftBg: '#eef2ff',
    indigoBorder: '#a5b4fc',
    purpleText: '#7c3aed',
    purpleSoftBg: '#faf5ff',
    purpleBorder: '#c4b5fd',
    roseText: '#be123c',
    roseSoftBg: '#fff1f2',
    roseBorder: '#fda4af'
};

const HelpDiagram = ({ diagram, lang, caption, isDark }) => {
    const L = SVG_I18N[lang] || SVG_I18N.de;
    const C = getSvgPalette(isDark);
    const svgFont = 'system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif';

    const makeSvgProps = (h) => ({
        xmlns: 'http://www.w3.org/2000/svg',
        viewBox: `0 0 680 ${h}`,
        width: '100%',
        preserveAspectRatio: 'xMidYMid meet',
        role: 'img',
        'aria-label': caption || diagram,
        style: {
            display: 'block',
            width: '100%',
            height: 'auto',
            aspectRatio: `680 / ${h}`,
            maxWidth: '680px',
            margin: '0 auto',
            fontFamily: svgFont
        }
    });

    const renderSvg = () => {
        switch (diagram) {
            case 'layout_3col':
                return (
                    <svg {...makeSvgProps(230)}>
                        <defs>
                            <linearGradient id="hvBlueGrad" x1="0" y1="0" x2="1" y2="1">
                                <stop offset="0%" stopColor="#2563eb" />
                                <stop offset="100%" stopColor="#4f46e5" />
                            </linearGradient>
                            <linearGradient id="hvGreenGrad" x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor="#10b981" />
                                <stop offset="100%" stopColor="#14b8a6" />
                            </linearGradient>
                        </defs>
                        <rect x="4" y="4" width="672" height="222" rx="14" fill={C.canvasBg} stroke={C.canvasBorder} strokeWidth="1.5" />
                        <rect x="4" y="4" width="672" height="28" rx="14" fill="url(#hvBlueGrad)" />
                        <rect x="4" y="18" width="672" height="14" fill="url(#hvBlueGrad)" />
                        <circle cx="22" cy="18" r="4" fill="#fca5a5" />
                        <circle cx="36" cy="18" r="4" fill="#fde047" />
                        <circle cx="50" cy="18" r="4" fill="#86efac" />
                        <text x="68" y="22" fill="#ffffff" fontSize="10" fontWeight="700">FinBundle Pro 1.0.0 RC16</text>
                        <rect x="520" y="10" width="142" height="16" rx="8" fill="#ffffff" fillOpacity="0.22" />
                        <text x="591" y="21" textAnchor="middle" fill="#ffffff" fontSize="8.5" fontWeight="700">{L.flyin}</text>

                        <rect x="14" y="42" width="150" height="174" rx="10" fill={C.cardBg} stroke={C.cardBorder} strokeWidth="1" />
                        <text x="24" y="59" fill={C.blueText} fontSize="10" fontWeight="800">{L.tree}</text>
                        <rect x="22" y="68" width="134" height="34" rx="6" fill={C.amberSoftBg} stroke={C.amberBorder} strokeWidth="1" />
                        <text x="30" y="81" fill={C.amberText} fontSize="8.5" fontWeight="700">★ {L.pinned}</text>
                        <rect x="30" y="87" width="84" height="6" rx="3" fill={C.amberBar} fillOpacity="0.8" />
                        <rect x="22" y="110" width="134" height="14" rx="4" fill={C.barMuted} />
                        <rect x="30" y="130" width="118" height="12" rx="4" fill={C.blueSoftBg} stroke={C.blueBorder} strokeWidth="0.6" />
                        <rect x="30" y="148" width="108" height="12" rx="4" fill={C.barMuted} />
                        <rect x="22" y="168" width="134" height="14" rx="4" fill={C.barMuted} />
                        <rect x="30" y="188" width="100" height="12" rx="4" fill={C.emeraldSoftBg} stroke={C.emeraldBorder} strokeWidth="0.6" />

                        <rect x="174" y="42" width="322" height="174" rx="10" fill={C.cardBg} stroke={C.cardBorder} strokeWidth="1" />
                        <text x="186" y="59" fill={C.textMain} fontSize="10" fontWeight="800">{L.workspace}</text>
                        <rect x="186" y="68" width="92" height="36" rx="6" fill={C.blueSoftBg} stroke={C.blueBorder} strokeWidth="1" />
                        <rect x="288" y="68" width="92" height="36" rx="6" fill={C.emeraldSoftBg} stroke={C.emeraldBorder} strokeWidth="1" />
                        <rect x="390" y="68" width="94" height="36" rx="6" fill={C.indigoSoftBg} stroke={C.indigoBorder} strokeWidth="1" />
                        <path d="M 196 95 L 214 86 L 232 90 L 252 78 L 270 81" fill="none" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" />
                        <path d="M 298 95 L 316 90 L 336 82 L 356 85 L 372 75" fill="none" stroke="#10b981" strokeWidth="2" strokeLinecap="round" />
                        <path d="M 400 94 L 420 88 L 440 84 L 460 77 L 476 74" fill="none" stroke="#6366f1" strokeWidth="2" strokeDasharray="3 2" />
                        <text x="335" y="118" textAnchor="middle" fill={C.textMuted} fontSize="8.5" fontWeight="700">{L.kpis}</text>
                        <rect x="186" y="126" width="298" height="78" rx="8" fill={C.subBg} stroke={C.cardBorder} strokeWidth="1" />
                        <path d="M 198 184 Q 245 142 295 162 T 395 148 T 472 136" fill="none" stroke="url(#hvGreenGrad)" strokeWidth="2.5" strokeLinecap="round" />
                        <text x="335" y="196" textAnchor="middle" fill={C.textMuted} fontSize="8.5" fontWeight="600">{L.journal}</text>

                        <rect x="506" y="42" width="160" height="174" rx="10" fill={C.cardBg} stroke={C.cardBorder} strokeWidth="1" />
                        <text x="518" y="59" fill={C.indigoText} fontSize="10" fontWeight="800">{L.props}</text>
                        <rect x="516" y="68" width="140" height="22" rx="5" fill={C.barMuted} />
                        <rect x="516" y="98" width="140" height="28" rx="6" fill={C.indigoSoftBg} stroke={C.indigoBorder} strokeWidth="1" />
                        <text x="586" y="115" textAnchor="middle" fill={C.indigoText} fontSize="8.5" fontWeight="700">{L.dualFx}</text>
                        <rect x="516" y="134" width="140" height="22" rx="5" fill={C.barMuted} />
                        <rect x="516" y="164" width="140" height="22" rx="5" fill={C.barMuted} />
                        <rect x="516" y="192" width="140" height="16" rx="5" fill="#10b981" />
                        <text x="586" y="203" textAnchor="middle" fill="#ffffff" fontSize="8" fontWeight="700">Auto-Save ✓</text>
                    </svg>
                );

            case 'treeview_features':
                return (
                    <svg {...makeSvgProps(210)}>
                        <rect x="4" y="4" width="672" height="202" rx="14" fill={C.canvasBg} stroke={C.canvasBorder} strokeWidth="1.5" />
                        <rect x="20" y="18" width="265" height="174" rx="10" fill={C.cardBg} stroke={C.cardBorder} strokeWidth="1" />
                        <rect x="30" y="28" width="245" height="24" rx="6" fill={C.subBg} stroke={C.cardBorder} strokeWidth="1" />
                        <text x="42" y="43" fill={C.textMuted} fontSize="8.5" fontWeight="700">{L.groupSort}</text>
                        <rect x="30" y="60" width="245" height="44" rx="7" fill={C.amberSoftBg} stroke={C.amberBorder} strokeWidth="1" />
                        <text x="40" y="75" fill={C.amberText} fontSize="9" fontWeight="800">★ {L.pinned} (Drag &amp; Drop)</text>
                        <text x="40" y="94" fill={C.textMain} fontSize="9" fontWeight="600">Privatkonto CHF</text>
                        <text x="265" y="94" textAnchor="end" fill={C.emeraldText} fontSize="9" fontWeight="700">CHF 18'420</text>
                        <text x="40" y="124" fill={C.textMain} fontSize="9" fontWeight="700">▾ Migros Bank</text>
                        <rect x="198" y="114" width="76" height="15" rx="4" fill={C.blueSoftBg} stroke={C.blueBorder} strokeWidth="0.7" />
                        <text x="236" y="124" textAnchor="middle" fill={C.blueText} fontSize="8" fontWeight="700">{L.curToggle}</text>
                        <text x="50" y="145" fill={C.textSub} fontSize="9">Visa Credit Card</text>
                        <rect x="215" y="135" width="59" height="14" rx="4" fill="#ef4444" />
                        <text x="244" y="145" textAnchor="middle" fill="#ffffff" fontSize="8" fontWeight="700">{L.ccWarn}</text>
                        <text x="50" y="166" fill={C.textSub} fontSize="9">ETF World USD</text>
                        <rect x="208" y="156" width="66" height="14" rx="4" fill="#10b981" />
                        <text x="241" y="166" textAnchor="middle" fill="#ffffff" fontSize="8" fontWeight="700">{L.syncOk}</text>

                        <rect x="310" y="22" width="348" height="46" rx="10" fill={C.cardBg} stroke={C.amberBorder} strokeWidth="1.2" />
                        <text x="326" y="42" fill={C.amberText} fontSize="10" fontWeight="800">1. {L.pinned}</text>
                        <text x="326" y="57" fill={C.textSub} fontSize="9">Pin-Icon / Drag &amp; Drop / Context Menu</text>

                        <rect x="310" y="80" width="348" height="46" rx="10" fill={C.cardBg} stroke={C.blueBorder} strokeWidth="1.2" />
                        <text x="326" y="100" fill={C.blueText} fontSize="10" fontWeight="800">2. {L.groupSort}</text>
                        <text x="326" y="115" fill={C.textSub} fontSize="9">{L.curToggle} • Inline Rename (Double-Click)</text>

                        <rect x="310" y="138" width="348" height="46" rx="10" fill={C.cardBg} stroke={C.emeraldBorder} strokeWidth="1.2" />
                        <text x="326" y="158" fill={C.emeraldText} fontSize="10" fontWeight="800">3. Live Badges &amp; Footer Sum</text>
                        <text x="326" y="173" fill={C.textSub} fontSize="9">{L.ccWarn} • {L.syncOk} • Quick Filters</text>
                    </svg>
                );

            case 'split_and_cc':
                return (
                    <svg {...makeSvgProps(205)}>
                        <rect x="4" y="4" width="672" height="197" rx="14" fill={C.canvasBg} stroke={C.canvasBorder} strokeWidth="1.5" />
                        <rect x="18" y="18" width="314" height="169" rx="10" fill={C.cardBg} stroke={C.purpleBorder} strokeWidth="1.2" />
                        <rect x="18" y="18" width="314" height="28" rx="10" fill="#7c3aed" />
                        <rect x="18" y="34" width="314" height="12" fill="#7c3aed" />
                        <text x="175" y="36" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="800">{L.splitTitle}</text>

                        <rect x="32" y="60" width="118" height="72" rx="8" fill={C.subBg} stroke={C.cardBorder} strokeWidth="1" />
                        <text x="91" y="76" textAnchor="middle" fill={C.textMuted} fontSize="8.5" fontWeight="700">{L.before}</text>
                        <text x="91" y="96" textAnchor="middle" fill={C.textMain} fontSize="11" fontWeight="800">10 {L.shares}</text>
                        <text x="91" y="112" textAnchor="middle" fill={C.textSub} fontSize="9.5">× CHF 400.00</text>
                        <text x="91" y="126" textAnchor="middle" fill={C.blueText} fontSize="9" fontWeight="800">= CHF 4'000</text>

                        <text x="175" y="100" textAnchor="middle" fill="#7c3aed" fontSize="16" fontWeight="900">➔</text>

                        <rect x="200" y="60" width="118" height="72" rx="8" fill={C.purpleSoftBg} stroke={C.purpleBorder} strokeWidth="1" />
                        <text x="259" y="76" textAnchor="middle" fill={C.purpleText} fontSize="8.5" fontWeight="700">{L.after}</text>
                        <text x="259" y="96" textAnchor="middle" fill={C.textMain} fontSize="11" fontWeight="800">40 {L.shares}</text>
                        <text x="259" y="112" textAnchor="middle" fill={C.textSub} fontSize="9.5">× CHF 100.00</text>
                        <text x="259" y="126" textAnchor="middle" fill={C.emeraldText} fontSize="9" fontWeight="800">= CHF 4'000</text>

                        <rect x="46" y="146" width="258" height="24" rx="12" fill={C.emeraldSoftBg} stroke={C.emeraldBorder} strokeWidth="1" />
                        <text x="175" y="162" textAnchor="middle" fill={C.emeraldText} fontSize="9" fontWeight="700">✓ {L.valueNeutral}</text>

                        <rect x="348" y="18" width="314" height="169" rx="10" fill={C.cardBg} stroke={C.blueBorder} strokeWidth="1.2" />
                        <rect x="348" y="18" width="314" height="28" rx="10" fill="#2563eb" />
                        <rect x="348" y="34" width="314" height="12" fill="#2563eb" />
                        <text x="505" y="36" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="800">{L.ccTitle}</text>

                        <text x="366" y="72" fill={C.textSub} fontSize="9.5" fontWeight="700">{L.limit}</text>
                        <text x="644" y="72" textAnchor="end" fill={C.roseText} fontSize="9.5" fontWeight="800">- CHF 1'850 (37%)</text>
                        <rect x="366" y="80" width="278" height="16" rx="8" fill={C.barMuted} />
                        <rect x="366" y="80" width="104" height="16" rx="8" fill="#f59e0b" />
                        <text x="418" y="91" textAnchor="middle" fill="#ffffff" fontSize="8" fontWeight="800">{L.used}</text>

                        <rect x="366" y="112" width="122" height="32" rx="7" fill={C.roseSoftBg} stroke={C.roseBorder} strokeWidth="1" />
                        <text x="427" y="131" textAnchor="middle" fill={C.roseText} fontSize="8.5" fontWeight="700">Card: -1'850</text>
                        <text x="505" y="132" textAnchor="middle" fill="#2563eb" fontSize="14" fontWeight="900">⇄</text>
                        <rect x="522" y="112" width="122" height="32" rx="7" fill={C.emeraldSoftBg} stroke={C.emeraldBorder} strokeWidth="1" />
                        <text x="583" y="131" textAnchor="middle" fill={C.emeraldText} fontSize="8.5" fontWeight="700">Bank: -1'850</text>

                        <text x="505" y="168" textAnchor="middle" fill={C.textMuted} fontSize="9" fontWeight="700">✓ {L.settle}</text>
                    </svg>
                );

            case 'import_pipeline':
                return (
                    <svg {...makeSvgProps(170)}>
                        <rect x="4" y="4" width="672" height="162" rx="14" fill={C.canvasBg} stroke={C.canvasBorder} strokeWidth="1.5" />
                        <rect x="18" y="34" width="136" height="102" rx="10" fill={C.cardBg} stroke={C.blueBorder} strokeWidth="1.2" />
                        <text x="86" y="54" textAnchor="middle" fill={C.blueText} fontSize="9.5" fontWeight="800">1. {L.sources}</text>
                        <rect x="30" y="64" width="112" height="18" rx="4" fill={C.blueSoftBg} />
                        <text x="86" y="76" textAnchor="middle" fill={C.textMain} fontSize="8.5" fontWeight="700">CAMT.053 / MT940</text>
                        <rect x="30" y="88" width="112" height="18" rx="4" fill={C.emeraldSoftBg} />
                        <text x="86" y="100" textAnchor="middle" fill={C.textMain} fontSize="8.5" fontWeight="700">CSV (UTF-8 / Latin1)</text>
                        <rect x="30" y="112" width="112" height="18" rx="4" fill={C.purpleSoftBg} />
                        <text x="86" y="124" textAnchor="middle" fill={C.textMain} fontSize="8.5" fontWeight="700">PDF (AI Scanner)</text>

                        <text x="169" y="89" textAnchor="middle" fill="#64748b" fontSize="16" fontWeight="900">➔</text>

                        <rect x="184" y="34" width="146" height="102" rx="10" fill={C.cardBg} stroke={C.amberBorder} strokeWidth="1.5" />
                        <text x="257" y="56" textAnchor="middle" fill={C.amberText} fontSize="9.5" fontWeight="800">2. {L.sanitizer}</text>
                        <text x="257" y="82" textAnchor="middle" fill={C.textMain} fontSize="8.5" fontWeight="600">{L.masked}</text>
                        <rect x="200" y="96" width="114" height="24" rx="6" fill={C.amberSoftBg} stroke={C.amberBorder} strokeWidth="1" />
                        <text x="257" y="111" textAnchor="middle" fill={C.amberText} fontSize="8" fontFamily="monospace">[IBAN] [AHV]</text>

                        <text x="345" y="89" textAnchor="middle" fill="#64748b" fontSize="16" fontWeight="900">➔</text>

                        <rect x="360" y="34" width="146" height="102" rx="10" fill={C.cardBg} stroke={C.indigoBorder} strokeWidth="1.2" />
                        <text x="433" y="56" textAnchor="middle" fill={C.indigoText} fontSize="9.5" fontWeight="800">3. {L.dupGuard}</text>
                        <text x="433" y="82" textAnchor="middle" fill={C.textMain} fontSize="8.5" fontWeight="600">{L.sameDayOk}</text>
                        <rect x="380" y="96" width="44" height="20" rx="5" fill={C.amberSoftBg} stroke={C.amberBorder} strokeWidth="0.7" />
                        <text x="402" y="109" textAnchor="middle" fill={C.amberText} fontSize="8.5" fontWeight="800">DUP</text>
                        <rect x="434" y="96" width="52" height="20" rx="5" fill={C.blueSoftBg} stroke={C.blueBorder} strokeWidth="0.7" />
                        <text x="460" y="109" textAnchor="middle" fill={C.blueText} fontSize="8.5" fontWeight="800">≈ Check</text>

                        <text x="521" y="89" textAnchor="middle" fill="#64748b" fontSize="16" fontWeight="900">➔</text>

                        <rect x="536" y="34" width="126" height="102" rx="10" fill="#10b981" />
                        <text x="599" y="68" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="800">4. {L.target}</text>
                        <text x="599" y="94" textAnchor="middle" fill="#ecfdf5" fontSize="9" fontWeight="600">✓ Account / Broker</text>
                        <text x="599" y="114" textAnchor="middle" fill="#ecfdf5" fontSize="8.5">JSON / AES-256</text>
                    </svg>
                );

            case 'ai_privacy_shield':
                return (
                    <svg {...makeSvgProps(195)}>
                        <rect x="4" y="4" width="672" height="187" rx="14" fill={C.canvasBg} stroke={C.canvasBorder} strokeWidth="1.5" />
                        <rect x="18" y="20" width="212" height="155" rx="12" fill={C.cardBg} stroke={C.emeraldBorder} strokeWidth="1.5" />
                        <text x="124" y="40" textAnchor="middle" fill={C.emeraldText} fontSize="9.5" fontWeight="800">{L.localDevice}</text>
                        <rect x="32" y="52" width="184" height="44" rx="8" fill={C.emeraldSoftBg} stroke={C.emeraldBorder} strokeWidth="0.8" />
                        <text x="124" y="70" textAnchor="middle" fill={C.textMain} fontSize="9.5" fontWeight="700">{L.realData}</text>
                        <text x="124" y="86" textAnchor="middle" fill={C.textMuted} fontSize="8">UBS • Migros • IBAN • CHF</text>
                        <rect x="32" y="108" width="184" height="52" rx="8" fill={C.blueSoftBg} stroke={C.blueBorder} strokeWidth="0.8" />
                        <text x="124" y="128" textAnchor="middle" fill={C.blueText} fontSize="9.5" fontWeight="800">{L.finspaApi}</text>
                        <text x="124" y="145" textAnchor="middle" fill={C.textMuted} fontSize="8">resolveNodeName(id) • DE/EN/FR/IT</text>

                        <rect x="258" y="34" width="154" height="128" rx="12" fill={C.amberSoftBg} stroke={C.amberBorder} strokeWidth="2" strokeDasharray="5 3" />
                        <text x="335" y="64" textAnchor="middle" fill={C.amberText} fontSize="10.5" fontWeight="900">{L.privacyWall}</text>
                        <text x="335" y="88" textAnchor="middle" fill={C.textMain} fontSize="9" fontWeight="700">{L.idsOnly}</text>
                        <rect x="274" y="102" width="122" height="22" rx="6" fill={C.cardBg} stroke={C.amberBorder} strokeWidth="1" />
                        <text x="335" y="116" textAnchor="middle" fill={C.amberText} fontSize="8.5" fontFamily="monospace">Bank [ID: 7t58]</text>
                        <text x="335" y="145" textAnchor="middle" fill={C.textMuted} fontSize="8.5" fontWeight="700">⇄ HTML/JS Widget</text>

                        <rect x="440" y="20" width="222" height="155" rx="12" fill={C.cardBg} stroke={C.indigoBorder} strokeWidth="1.5" />
                        <text x="551" y="40" textAnchor="middle" fill={C.indigoText} fontSize="9.5" fontWeight="800">{L.cloudOrOllama}</text>
                        <rect x="454" y="54" width="194" height="46" rx="8" fill={C.emeraldSoftBg} stroke={C.emeraldBorder} strokeWidth="0.8" />
                        <text x="551" y="72" textAnchor="middle" fill={C.emeraldText} fontSize="9.5" fontWeight="800">{L.ollamaLocal}</text>
                        <text x="551" y="89" textAnchor="middle" fill={C.textSub} fontSize="8">qwen3-coder:30b • gpt-oss:20b</text>
                        <rect x="454" y="112" width="194" height="48" rx="8" fill={C.indigoSoftBg} stroke={C.indigoBorder} strokeWidth="0.8" />
                        <text x="551" y="131" textAnchor="middle" fill={C.indigoText} fontSize="9" fontWeight="800">Cloud APIs</text>
                        <text x="551" y="147" textAnchor="middle" fill={C.textSub} fontSize="8">{L.cloudModels}</text>
                    </svg>
                );

            case 'reports_matrix':
                return (
                    <svg {...makeSvgProps(185)}>
                        <rect x="4" y="4" width="672" height="177" rx="14" fill={C.canvasBg} stroke={C.canvasBorder} strokeWidth="1.5" />
                        <rect x="18" y="18" width="314" height="68" rx="10" fill={C.cardBg} stroke={C.blueBorder} strokeWidth="1.2" />
                        <rect x="18" y="18" width="6" height="68" rx="3" fill="#2563eb" />
                        <text x="34" y="42" fill={C.blueText} fontSize="10" fontWeight="800">{L.repGrp1}</text>
                        <text x="34" y="64" fill={C.textSub} fontSize="8.8" fontWeight="600">{L.repGrp1Items}</text>

                        <rect x="348" y="18" width="314" height="68" rx="10" fill={C.cardBg} stroke={C.emeraldBorder} strokeWidth="1.2" />
                        <rect x="348" y="18" width="6" height="68" rx="3" fill="#10b981" />
                        <text x="364" y="42" fill={C.emeraldText} fontSize="10" fontWeight="800">{L.repGrp2}</text>
                        <text x="364" y="64" fill={C.textSub} fontSize="8.5" fontWeight="600">{L.repGrp2Items}</text>

                        <rect x="18" y="98" width="314" height="68" rx="10" fill={C.cardBg} stroke={C.amberBorder} strokeWidth="1.2" />
                        <rect x="18" y="98" width="6" height="68" rx="3" fill="#f59e0b" />
                        <text x="34" y="122" fill={C.amberText} fontSize="10" fontWeight="800">{L.repGrp3}</text>
                        <text x="34" y="144" fill={C.textSub} fontSize="8.5" fontWeight="600">{L.repGrp3Items}</text>

                        <rect x="348" y="98" width="314" height="68" rx="10" fill={C.cardBg} stroke={C.purpleBorder} strokeWidth="1.2" />
                        <rect x="348" y="98" width="6" height="68" rx="3" fill="#7c3aed" />
                        <text x="364" y="122" fill={C.purpleText} fontSize="10" fontWeight="800">{L.repGrp4}</text>
                        <text x="364" y="144" fill={C.textSub} fontSize="8.8" fontWeight="600">{L.repGrp4Items}</text>
                    </svg>
                );

            case 'pillar3a_2027':
                return (
                    <svg {...makeSvgProps(190)}>
                        <rect x="4" y="4" width="672" height="182" rx="14" fill={C.canvasBg} stroke={C.canvasBorder} strokeWidth="1.5" />
                        <rect x="18" y="18" width="204" height="154" rx="10" fill={C.cardBg} stroke={C.blueBorder} strokeWidth="1.2" />
                        <text x="32" y="38" fill={C.blueText} fontSize="9.5" fontWeight="800">{L.employed}</text>
                        <text x="32" y="64" fill={C.textMuted} fontSize="8.5" fontWeight="700">2025 / 2026</text>
                        <rect x="32" y="70" width="136" height="16" rx="4" fill="#94a3b8" />
                        <text x="174" y="82" fill={C.textMain} fontSize="9" fontWeight="700">7'258</text>
                        <text x="32" y="108" fill={C.blueText} fontSize="8.5" fontWeight="800">2027 (+CHF 115)</text>
                        <rect x="32" y="114" width="144" height="18" rx="4" fill="#2563eb" />
                        <text x="182" y="127" fill={C.blueText} fontSize="9.5" fontWeight="900">7'373</text>
                        <text x="32" y="156" fill={C.textMuted} fontSize="8">BSV / ESTV Standard</text>

                        <rect x="236" y="18" width="212" height="154" rx="10" fill={C.cardBg} stroke={C.emeraldBorder} strokeWidth="1.2" />
                        <text x="250" y="38" fill={C.emeraldText} fontSize="9.5" fontWeight="800">{L.selfEmployed}</text>
                        <text x="250" y="64" fill={C.textMuted} fontSize="8.5" fontWeight="700">2025 / 2026</text>
                        <rect x="250" y="70" width="134" height="16" rx="4" fill="#94a3b8" />
                        <text x="390" y="82" fill={C.textMain} fontSize="9" fontWeight="700">36'288</text>
                        <text x="250" y="108" fill={C.emeraldText} fontSize="8.5" fontWeight="800">2027 (+CHF 576)</text>
                        <rect x="250" y="114" width="142" height="18" rx="4" fill="#10b981" />
                        <text x="398" y="127" fill={C.emeraldText} fontSize="9.5" fontWeight="900">36'864</text>
                        <text x="250" y="156" fill={C.textMuted} fontSize="8">min(20% Net, Max)</text>

                        <rect x="462" y="18" width="200" height="154" rx="10" fill={C.indigoSoftBg} stroke={C.indigoBorder} strokeWidth="1.2" />
                        <text x="476" y="40" fill={C.indigoText} fontSize="9.5" fontWeight="800">{L.buyIn}</text>
                        <text x="476" y="60" fill={C.textSub} fontSize="8.5">{L.buyInSub}</text>
                        <rect x="476" y="78" width="172" height="34" rx="8" fill={C.cardBg} stroke={C.indigoBorder} strokeWidth="1" />
                        <text x="562" y="99" textAnchor="middle" fill={C.indigoText} fontSize="10" fontWeight="900">+ CHF 7'373 (2027)</text>
                        <text x="476" y="138" fill={C.emeraldText} fontSize="8.5" fontWeight="700">✓ 100% Ord. 3a first</text>
                        <text x="476" y="155" fill={C.textMuted} fontSize="8">100% Tax Deductible</text>
                    </svg>
                );

            case 'budget_503020':
                return (
                    <svg {...makeSvgProps(175)}>
                        <rect x="4" y="4" width="672" height="167" rx="14" fill={C.canvasBg} stroke={C.canvasBorder} strokeWidth="1.5" />
                        <rect x="20" y="20" width="640" height="64" rx="10" fill={C.cardBg} stroke={C.cardBorder} strokeWidth="1" />
                        <rect x="34" y="34" width="306" height="24" rx="6" fill="#3b82f6" />
                        <text x="187" y="49" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="800">{L.needs}</text>
                        <rect x="344" y="34" width="184" height="24" rx="6" fill="#f59e0b" />
                        <text x="436" y="49" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="800">{L.wants}</text>
                        <rect x="532" y="34" width="114" height="24" rx="6" fill="#10b981" />
                        <text x="589" y="49" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="800">{L.savings}</text>
                        <text x="340" y="74" textAnchor="middle" fill={C.textMuted} fontSize="8.5" fontWeight="700">50 / 30 / 20 Benchmark</text>

                        <rect x="20" y="96" width="640" height="60" rx="10" fill={C.cardBg} stroke={C.cardBorder} strokeWidth="1" />
                        <text x="36" y="116" fill={C.textMain} fontSize="9.5" fontWeight="800">{L.planVsAct}</text>
                        <text x="36" y="136" fill={C.textMuted} fontSize="8.5" fontWeight="700">{L.plan}</text>
                        <rect x="135" y="126" width="220" height="11" rx="5" fill="#3b82f6" />
                        <text x="365" y="135" fill={C.textSub} fontSize="8.5" fontWeight="700">CHF 4'200</text>
                        <text x="450" y="136" fill={C.textMuted} fontSize="8.5" fontWeight="700">{L.actual}</text>
                        <rect x="545" y="126" width="100" height="11" rx="5" fill="#10b981" />
                    </svg>
                );

            case 'export_orchestrator':
                return (
                    <svg {...makeSvgProps(175)}>
                        <rect x="4" y="4" width="672" height="167" rx="14" fill={C.canvasBg} stroke={C.canvasBorder} strokeWidth="1.5" />
                        <rect x="22" y="38" width="190" height="98" rx="10" fill={C.cardBg} stroke={C.blueBorder} strokeWidth="1.5" />
                        <text x="117" y="72" textAnchor="middle" fill={C.blueText} fontSize="10" fontWeight="800">FinBundle Engine</text>
                        <text x="117" y="94" textAnchor="middle" fill={C.textSub} fontSize="8.5" fontWeight="600">{L.allReports}</text>
                        <text x="117" y="114" textAnchor="middle" fill={C.textMuted} fontSize="8">ECharts • Chart.js • Plotly</text>

                        <path d="M 212 72 C 260 72 260 56 308 56" fill="none" stroke="#ef4444" strokeWidth="2.5" />
                        <path d="M 212 104 C 260 104 260 120 308 120" fill="none" stroke="#10b981" strokeWidth="2.5" />

                        <rect x="312" y="24" width="344" height="58" rx="10" fill={C.cardBg} stroke={C.roseBorder} strokeWidth="1.5" />
                        <rect x="324" y="36" width="44" height="34" rx="7" fill="#ef4444" />
                        <text x="346" y="57" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="900">PDF</text>
                        <text x="382" y="49" fill={C.textMain} fontSize="10" fontWeight="800">{L.pdfOut}</text>
                        <text x="382" y="66" fill={C.textMuted} fontSize="8.5">{L.pdfFeats}</text>

                        <rect x="312" y="94" width="344" height="58" rx="10" fill={C.cardBg} stroke={C.emeraldBorder} strokeWidth="1.5" />
                        <rect x="324" y="106" width="44" height="34" rx="7" fill="#10b981" />
                        <text x="346" y="127" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="900">XLSX</text>
                        <text x="382" y="119" fill={C.textMain} fontSize="10" fontWeight="800">{L.excelOut}</text>
                        <text x="382" y="136" fill={C.textMuted} fontSize="8.5">{L.excelFeats}</text>
                    </svg>
                );

            case 'trading_agent':
                return (
                    <svg {...makeSvgProps(215)}>
                        <rect x="4" y="4" width="672" height="207" rx="14" fill={C.canvasBg} stroke={C.canvasBorder} strokeWidth="1.5" />

                        {/* Step 1: Portfolio + Watchlist + EODHD */}
                        <rect x="18" y="18" width="196" height="96" rx="10" fill={C.cardBg} stroke={C.blueBorder} strokeWidth="1.3" />
                        <text x="116" y="37" textAnchor="middle" fill={C.blueText} fontSize="9.5" fontWeight="800">{L.taInputs}</text>
                        <rect x="30" y="47" width="172" height="24" rx="6" fill={C.blueSoftBg} stroke={C.blueBorder} strokeWidth="0.7" />
                        <text x="116" y="62" textAnchor="middle" fill={C.textMain} fontSize="8.5" fontWeight="700">{L.taInputsSub1}</text>
                        <rect x="30" y="78" width="172" height="24" rx="6" fill={C.indigoSoftBg} stroke={C.indigoBorder} strokeWidth="0.7" />
                        <text x="116" y="93" textAnchor="middle" fill={C.indigoText} fontSize="8.5" fontWeight="700">{L.taInputsSub2}</text>

                        <text x="228" y="71" textAnchor="middle" fill="#64748b" fontSize="15" fontWeight="900">➔</text>

                        {/* Step 2: Cloud AI + Privacy Shield */}
                        <rect x="242" y="18" width="196" height="96" rx="10" fill={C.cardBg} stroke={C.purpleBorder} strokeWidth="1.4" />
                        <text x="340" y="37" textAnchor="middle" fill={C.purpleText} fontSize="9.5" fontWeight="800">{L.taAiTitle}</text>
                        <rect x="254" y="47" width="172" height="24" rx="6" fill={C.purpleSoftBg} stroke={C.purpleBorder} strokeWidth="0.7" />
                        <text x="340" y="62" textAnchor="middle" fill={C.textMain} fontSize="8.5" fontWeight="700">{L.taAiSub}</text>
                        <rect x="254" y="78" width="172" height="24" rx="6" fill={C.amberSoftBg} stroke={C.amberBorder} strokeWidth="0.8" strokeDasharray="3 2" />
                        <text x="340" y="93" textAnchor="middle" fill={C.amberText} fontSize="8.3" fontWeight="700">🛡 {L.taAiNoNames}</text>

                        <text x="452" y="71" textAnchor="middle" fill="#64748b" fontSize="15" fontWeight="900">➔</text>

                        {/* Step 3: Local Fee & ESTV Check */}
                        <rect x="466" y="18" width="196" height="96" rx="10" fill={C.cardBg} stroke={C.emeraldBorder} strokeWidth="1.4" />
                        <text x="564" y="37" textAnchor="middle" fill={C.emeraldText} fontSize="9.5" fontWeight="800">{L.taCheckTitle}</text>
                        <rect x="476" y="47" width="84" height="24" rx="6" fill={C.emeraldSoftBg} stroke={C.emeraldBorder} strokeWidth="0.7" />
                        <text x="518" y="62" textAnchor="middle" fill={C.emeraldText} fontSize="7.8" fontWeight="800">{L.taFeeBroker}</text>
                        <rect x="566" y="47" width="86" height="24" rx="6" fill={C.roseSoftBg} stroke={C.roseBorder} strokeWidth="0.7" />
                        <text x="609" y="62" textAnchor="middle" fill={C.roseText} fontSize="7.8" fontWeight="800">{L.taFeeBank}</text>
                        <rect x="476" y="78" width="176" height="24" rx="6" fill={C.amberSoftBg} stroke={C.amberBorder} strokeWidth="0.8" />
                        <text x="564" y="93" textAnchor="middle" fill={C.amberText} fontSize="8.3" fontWeight="800">⚖ {L.taEstv}</text>

                        {/* Step 4: Human in the Loop Bar */}
                        <rect x="18" y="130" width="644" height="66" rx="12" fill={C.emeraldSoftBg} stroke={C.emeraldBorder} strokeWidth="1.4" />
                        <text x="340" y="153" textAnchor="middle" fill={C.emeraldText} fontSize="10.5" fontWeight="900">✓ {L.taHitlTitle}</text>
                        <rect x="115" y="164" width="450" height="22" rx="11" fill={C.cardBg} stroke={C.emeraldBorder} strokeWidth="0.8" />
                        <text x="340" y="178" textAnchor="middle" fill={C.textMain} fontSize="9" fontWeight="700">{L.taHitlActions}</text>
                    </svg>
                );

            case 'pdf_multimodal_scanner':
                return (
                    <svg {...makeSvgProps(225)}>
                        <rect x="4" y="4" width="672" height="217" rx="14" fill={C.canvasBg} stroke={C.canvasBorder} strokeWidth="1.5" />

                        {/* Column 1: Multi-Format Input */}
                        <rect x="18" y="20" width="174" height="185" rx="10" fill={C.cardBg} stroke={C.blueBorder} strokeWidth="1.3" />
                        <text x="105" y="41" textAnchor="middle" fill={C.blueText} fontSize="9.5" fontWeight="800">{L.pdfInTitle}</text>
                        <rect x="28" y="54" width="154" height="36" rx="7" fill={C.blueSoftBg} stroke={C.blueBorder} strokeWidth="0.8" />
                        <text x="105" y="75" textAnchor="middle" fill={C.textMain} fontSize="8.3" fontWeight="700">{L.pdfIn1}</text>
                        <rect x="28" y="100" width="154" height="36" rx="7" fill={C.indigoSoftBg} stroke={C.indigoBorder} strokeWidth="0.8" />
                        <text x="105" y="121" textAnchor="middle" fill={C.indigoText} fontSize="8.3" fontWeight="700">{L.pdfIn2}</text>
                        <rect x="28" y="146" width="154" height="36" rx="7" fill={C.purpleSoftBg} stroke={C.purpleBorder} strokeWidth="0.8" />
                        <text x="105" y="167" textAnchor="middle" fill={C.purpleText} fontSize="8.3" fontWeight="700">{L.pdfIn3}</text>

                        {/* Arrows branching to Path A and Path B */}
                        <path d="M 192 92 C 216 92 216 66 240 66" fill="none" stroke="#10b981" strokeWidth="2.2" />
                        <path d="M 192 132 C 216 132 216 158 240 158" fill="none" stroke="#f59e0b" strokeWidth="2.2" />

                        {/* Column 2 Top: Path A Local OCR */}
                        <rect x="242" y="20" width="204" height="86" rx="10" fill={C.cardBg} stroke={C.emeraldBorder} strokeWidth="1.5" />
                        <rect x="242" y="20" width="204" height="24" rx="10" fill="#10b981" />
                        <rect x="242" y="34" width="204" height="10" fill="#10b981" />
                        <text x="344" y="36" textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="800">{L.pdfPathA}</text>
                        <text x="344" y="64" textAnchor="middle" fill={C.textMain} fontSize="9" fontWeight="700">{L.pdfPathASub}</text>
                        <rect x="260" y="74" width="168" height="22" rx="6" fill={C.emeraldSoftBg} stroke={C.emeraldBorder} strokeWidth="0.7" />
                        <text x="344" y="88" textAnchor="middle" fill={C.emeraldText} fontSize="8" fontWeight="700">{L.pdfPathASan}</text>

                        {/* Column 2 Bottom: Path B Blackout + Vision AI */}
                        <rect x="242" y="119" width="204" height="86" rx="10" fill={C.cardBg} stroke={C.amberBorder} strokeWidth="1.5" />
                        <rect x="242" y="119" width="204" height="24" rx="10" fill="#d97706" />
                        <rect x="242" y="133" width="204" height="10" fill="#d97706" />
                        <text x="344" y="135" textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="800">{L.pdfPathB}</text>
                        <text x="344" y="163" textAnchor="middle" fill={C.textMain} fontSize="9" fontWeight="700">{L.pdfPathBSub}</text>
                        <rect x="260" y="173" width="168" height="22" rx="6" fill={C.amberSoftBg} stroke={C.amberBorder} strokeWidth="0.7" />
                        <text x="344" y="187" textAnchor="middle" fill={C.amberText} fontSize="8" fontWeight="700">{L.pdfPathBSan}</text>

                        {/* Arrows converging to Column 3 */}
                        <path d="M 446 66 C 466 66 466 96 486 96" fill="none" stroke="#10b981" strokeWidth="2.2" />
                        <path d="M 446 158 C 466 158 466 128 486 128" fill="none" stroke="#f59e0b" strokeWidth="2.2" />

                        {/* Column 3: 4 Smart Document Profiles */}
                        <rect x="488" y="20" width="174" height="185" rx="10" fill={C.cardBg} stroke={C.indigoBorder} strokeWidth="1.4" />
                        <text x="575" y="41" textAnchor="middle" fill={C.indigoText} fontSize="9.5" fontWeight="800">{L.pdfOutTitle}</text>
                        <rect x="498" y="52" width="154" height="29" rx="6" fill={C.subBg} stroke={C.cardBorder} strokeWidth="0.9" />
                        <text x="575" y="70" textAnchor="middle" fill={C.textMain} fontSize="8.2" fontWeight="700">{L.pdfOut1}</text>
                        <rect x="498" y="88" width="154" height="29" rx="6" fill={C.blueSoftBg} stroke={C.blueBorder} strokeWidth="0.8" />
                        <text x="575" y="106" textAnchor="middle" fill={C.blueText} fontSize="8.2" fontWeight="700">{L.pdfOut2}</text>
                        <rect x="498" y="124" width="154" height="29" rx="6" fill={C.emeraldSoftBg} stroke={C.emeraldBorder} strokeWidth="0.8" />
                        <text x="575" y="142" textAnchor="middle" fill={C.emeraldText} fontSize="8.2" fontWeight="700">{L.pdfOut3}</text>
                        <rect x="498" y="160" width="154" height="29" rx="6" fill={C.purpleSoftBg} stroke={C.purpleBorder} strokeWidth="0.8" />
                        <text x="575" y="178" textAnchor="middle" fill={C.purpleText} fontSize="8.2" fontWeight="700">{L.pdfOut4}</text>
                    </svg>
                );

            case 'recurring_and_fees':
                return (
                    <svg {...makeSvgProps(210)}>
                        <rect x="4" y="4" width="672" height="202" rx="14" fill={C.canvasBg} stroke={C.canvasBorder} strokeWidth="1.5" />

                        {/* Left Card: Automatic Recurring Bookings */}
                        <rect x="18" y="18" width="314" height="174" rx="10" fill={C.cardBg} stroke={C.emeraldBorder} strokeWidth="1.3" />
                        <rect x="18" y="18" width="314" height="28" rx="10" fill="#059669" />
                        <rect x="18" y="34" width="314" height="12" fill="#059669" />
                        <text x="175" y="36" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="800">{L.recTitle}</text>

                        <text x="175" y="65" textAnchor="middle" fill={C.textSub} fontSize="8.3" fontWeight="700">{L.recFreqs}</text>

                        <rect x="30" y="78" width="90" height="36" rx="7" fill={C.subBg} stroke={C.cardBorder} strokeWidth="1" />
                        <text x="75" y="99" textAnchor="middle" fill={C.textMain} fontSize="8.2" fontWeight="700">{L.recDay1}</text>

                        <rect x="130" y="78" width="90" height="36" rx="7" fill={C.blueSoftBg} stroke={C.blueBorder} strokeWidth="1" />
                        <text x="175" y="99" textAnchor="middle" fill={C.blueText} fontSize="8.2" fontWeight="700">{L.recDay2}</text>

                        <rect x="230" y="78" width="90" height="36" rx="7" fill={C.emeraldSoftBg} stroke={C.emeraldBorder} strokeWidth="1" />
                        <text x="275" y="99" textAnchor="middle" fill={C.emeraldText} fontSize="8.2" fontWeight="700">{L.recDay3}</text>

                        <rect x="30" y="130" width="290" height="44" rx="8" fill={C.emeraldSoftBg} stroke={C.emeraldBorder} strokeWidth="1" />
                        <text x="175" y="150" textAnchor="middle" fill={C.emeraldText} fontSize="8.5" fontWeight="800">✓ {L.recExec}</text>
                        <text x="175" y="165" textAnchor="middle" fill={C.textMuted} fontSize="7.8" fontFamily="monospace">recurringInstanceKey = ruleId_YYYY-MM-DD</text>

                        {/* Right Card: Swiss Securities Cost Split */}
                        <rect x="348" y="18" width="314" height="174" rx="10" fill={C.cardBg} stroke={C.amberBorder} strokeWidth="1.3" />
                        <rect x="348" y="18" width="314" height="28" rx="10" fill="#d97706" />
                        <rect x="348" y="34" width="314" height="12" fill="#d97706" />
                        <text x="505" y="36" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="800">{L.chFeeTitle}</text>

                        <rect x="362" y="56" width="286" height="24" rx="6" fill={C.blueSoftBg} stroke={C.blueBorder} strokeWidth="0.9" />
                        <text x="505" y="71" textAnchor="middle" fill={C.blueText} fontSize="8.8" fontWeight="800">{L.chTradeVal}</text>

                        <rect x="362" y="88" width="286" height="20" rx="5" fill={C.amberSoftBg} stroke={C.amberBorder} strokeWidth="0.7" />
                        <text x="505" y="101" textAnchor="middle" fill={C.amberText} fontSize="8.2" fontWeight="700">+ {L.chFee1}</text>

                        <rect x="362" y="113" width="286" height="20" rx="5" fill={C.amberSoftBg} stroke={C.amberBorder} strokeWidth="0.7" />
                        <text x="505" y="126" textAnchor="middle" fill={C.amberText} fontSize="8.2" fontWeight="700">+ {L.chFee2}</text>

                        <rect x="362" y="138" width="286" height="20" rx="5" fill={C.amberSoftBg} stroke={C.amberBorder} strokeWidth="0.7" />
                        <text x="505" y="151" textAnchor="middle" fill={C.amberText} fontSize="8.2" fontWeight="700">+ {L.chFee3}</text>

                        <text x="505" y="178" textAnchor="middle" fill={C.textMuted} fontSize="8.2" fontWeight="700">✓ {L.chFeeNote}</text>
                    </svg>
                );

            case 'jurisdictions_matrix': {
                const packs = [
                    { x: 16,  y: 44,  code: "CH · CHF", title: "BVG & Säule 3a",      line1: "7'258 / 7'373 + Nachz.", line2: "15%+15% US • 35% VSt", accent: "#dc2626", bg: C.roseSoftBg,    bd: C.roseBorder,    tx: C.roseText },
                    { x: 180, y: 44,  code: "DE · EUR", title: "GRV / bAV & Rürup",   line1: "AbgSt 26.375% • 1'000€", line2: "Kein Stempel • 30% TFS", accent: "#d97706", bg: C.amberSoftBg,   bd: C.amberBorder,   tx: C.amberText },
                    { x: 344, y: 44,  code: "AT · EUR", title: "BVK & PZV (AT)",      line1: "KESt 27.5% • Zins 25%",  line2: "PZV 3'608 € • SVNR PII", accent: "#e11d48", bg: C.roseSoftBg,    bd: C.roseBorder,    tx: C.roseText },
                    { x: 508, y: 44,  code: "ES · EUR", title: "Plan Pensiones",      line1: "1'500 + 8'500 € • 19–30%", line2: "0.2% Tobin • 2M Regel", accent: "#ca8a04", bg: C.amberSoftBg,   bd: C.amberBorder,   tx: C.amberText },
                    { x: 16,  y: 130, code: "FR · EUR", title: "PER & PEA (150k)",    line1: "PFU 30% • PEA 5J",       line2: "TTF 0.3/0.4% • NIR PII", accent: "#2563eb", bg: C.blueSoftBg,    bd: C.blueBorder,    tx: C.blueText },
                    { x: 180, y: 130, code: "IT · EUR", title: "Fondo Pensione",      line1: "5'300 € • Bollo 0.2%",   line2: "26% / 12.5% BTP • IFTT", accent: "#059669", bg: C.emeraldSoftBg, bd: C.emeraldBorder, tx: C.emeraldText },
                    { x: 344, y: 130, code: "UK · GBP", title: "ISA + SIPP (£80k)",   line1: "Tax: 06.04.–05.04.",     line2: "0.5% SDRT • 30d B&B",    accent: "#4f46e5", bg: C.indigoSoftBg,  bd: C.indigoBorder,  tx: C.indigoText },
                    { x: 508, y: 130, code: "US · USD", title: "401(k) + IRA",        line1: "$24.5k + $7.5k (50+)",   line2: "LTCG >1J • Wash-Sale",   accent: "#7c3aed", bg: C.purpleSoftBg,  bd: C.purpleBorder,  tx: C.purpleText }
                ];
                return (
                    <svg {...makeSvgProps(244)}>
                        <rect x="4" y="4" width="672" height="236" rx="14" fill={C.canvasBg} stroke={C.canvasBorder} strokeWidth="1.5" />
                        <rect x="16" y="14" width="648" height="22" rx="6" fill="#2563eb" />
                        <text x="340" y="29" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="800">{L.jurTitle}</text>

                        {packs.map((p) => (
                            <g key={p.code}>
                                <rect x={p.x} y={p.y} width="156" height="76" rx="9" fill={C.cardBg} stroke={p.bd} strokeWidth="1.2" />
                                <rect x={p.x} y={p.y} width="156" height="19" rx="9" fill={p.bg} />
                                <rect x={p.x} y={p.y + 11} width="156" height="8" fill={p.bg} />
                                <circle cx={p.x + 10} cy={p.y + 9.5} r="3.5" fill={p.accent} />
                                <text x={p.x + 19} y={p.y + 13} fill={p.tx} fontSize="8.3" fontWeight="800">{p.code}</text>
                                <text x={p.x + 8} y={p.y + 34} fill={C.textMain} fontSize="8.8" fontWeight="800">{p.title}</text>
                                <text x={p.x + 8} y={p.y + 49} fill={C.textSub} fontSize="7.6" fontWeight="600">{p.line1}</text>
                                <text x={p.x + 8} y={p.y + 64} fill={C.textMuted} fontSize="7.3" fontWeight="600">{p.line2}</text>
                            </g>
                        ))}

                        <text x="340" y="228" textAnchor="middle" fill={C.textMuted} fontSize="8.2" fontWeight="700">✓ {L.jurFoot}</text>
                    </svg>
                );
            }

            default:
                return null;
        }
    };

    const svgEl = renderSvg();
    if (!svgEl) return null;

    return (
        <figure className="my-5 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 shadow-sm">
            {svgEl}
            {caption && (
                <figcaption className="mt-2.5 text-center text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {caption}
                </figcaption>
            )}
        </figure>
    );
};

const safeT = (t, key, fallback) => (t && t(key) && t(key) !== key ? t(key) : fallback);

const extractSectionPlainText = (sec) => {
    let out = `${sec.title || ''} `;
    (sec.content || []).forEach(item => {
        if (item.text) out += `${item.text} `;
        if (item.caption) out += `${item.caption} `;
        if (Array.isArray(item.items)) out += item.items.join(' ') + ' ';
        if (Array.isArray(item.headers)) out += item.headers.join(' ') + ' ';
        if (Array.isArray(item.rows)) item.rows.forEach(r => { out += r.join(' ') + ' '; });
    });
    return out.toLowerCase();
};

const parseInlineMarkup = (txt, highlight = '') => {
    const raw = String(txt || '');
    const tokens = raw.split(/(\*\*.*?\*\*|\u0060[^\u0060]+\u0060|\*[^*]+\*)/g);

    const renderHighlight = (str, keyBase) => {
        const q = String(highlight || '').trim();
        if (!q || q.length < 2) return str;
        const lower = str.toLowerCase();
        const lowerQ = q.toLowerCase();
        const parts = [];
        let last = 0;
        let idx = lower.indexOf(lowerQ, last);
        let c = 0;
        while (idx !== -1) {
            if (idx > last) parts.push(str.slice(last, idx));
            parts.push(
                <mark key={`${keyBase}_m${c++}`} className="bg-amber-200 dark:bg-amber-500/40 text-slate-900 dark:text-white rounded px-0.5">
                    {str.slice(idx, idx + q.length)}
                </mark>
            );
            last = idx + q.length;
            idx = lower.indexOf(lowerQ, last);
        }
        if (last < str.length) parts.push(str.slice(last));
        return parts.length > 0 ? parts : str;
    };

    return tokens.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={i} className="text-slate-900 dark:text-white font-bold">{renderHighlight(part.slice(2, -2), `b${i}`)}</strong>;
        }
        if (part.startsWith('\u0060') && part.endsWith('\u0060')) {
            return <code key={i} className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 font-mono text-[12px] border border-slate-200 dark:border-slate-700">{renderHighlight(part.slice(1, -1), `c${i}`)}</code>;
        }
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
            return <em key={i} className="italic text-slate-700 dark:text-slate-200">{renderHighlight(part.slice(1, -1), `e${i}`)}</em>;
        }
        return <React.Fragment key={i}>{renderHighlight(part, `t${i}`)}</React.Fragment>;
    });
};

const renderContentBlock = (item, idx, lang, searchQuery, isDark) => {
    switch (item.type) {
        case 'h4':
            return <h4 key={idx} className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-2 mb-3 tracking-tight">{parseInlineMarkup(item.text, searchQuery)}</h4>;
        case 'h5':
            return <h5 key={idx} className="font-extrabold text-blue-600 dark:text-blue-400 mt-6 mb-2 uppercase text-xs tracking-widest">{parseInlineMarkup(item.text, searchQuery)}</h5>;
        case 'p':
            return <p key={idx} className="mb-3.5 text-slate-600 dark:text-slate-300 leading-relaxed text-sm">{parseInlineMarkup(item.text, searchQuery)}</p>;
        case 'badges':
            return (
                <div key={idx} className="flex flex-wrap gap-1.5 mb-4">
                    {(item.items || []).map((badge, bIdx) => (
                        <span key={bIdx} className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60">
                            {badge}
                        </span>
                    ))}
                </div>
            );
        case 'list':
            return (
                <ul key={idx} className="list-none space-y-2.5 mb-4 text-sm">
                    {(item.items || []).map((li, i) => (
                        <li key={i} className="flex gap-2.5 text-slate-600 dark:text-slate-300 leading-relaxed">
                            <span className="text-blue-500 mt-1 shrink-0 font-black">•</span>
                            <div>{parseInlineMarkup(li, searchQuery)}</div>
                        </li>
                    ))}
                </ul>
            );
        case 'table':
            return (
                <div key={idx} className="my-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                    <table className="w-full text-left text-xs sm:text-sm border-collapse">
                        {item.headers && (
                            <thead className="bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 text-[11px] uppercase tracking-wider">
                                <tr>
                                    {item.headers.map((h, hi) => (
                                        <th key={hi} className="px-3.5 py-2.5 font-extrabold border-b border-slate-200 dark:border-slate-700">
                                            {parseInlineMarkup(h, searchQuery)}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                        )}
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900/60">
                            {(item.rows || []).map((row, ri) => (
                                <tr key={ri} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                                    {row.map((cell, ci) => (
                                        <td key={ci} className={`px-3.5 py-2.5 ${ci === 0 ? 'font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap' : 'text-slate-600 dark:text-slate-300'}`}>
                                            {parseInlineMarkup(cell, searchQuery)}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            );
        case 'svg':
            return <HelpDiagram key={idx} diagram={item.diagram} lang={lang} caption={item.caption} isDark={isDark} />;
        case 'infoBox':
            return (
                <div key={idx} className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-xl border border-blue-200 dark:border-blue-800/50 text-sm flex gap-3 my-4">
                    <Icon name="Info" size={18} className="text-blue-500 shrink-0 mt-0.5" />
                    <div className="text-blue-900 dark:text-blue-200 leading-relaxed">{parseInlineMarkup(item.text, searchQuery)}</div>
                </div>
            );
        case 'warningBox':
            return (
                <div key={idx} className="bg-amber-50 dark:bg-amber-900/20 p-4 rounded-xl border border-amber-200 dark:border-amber-700/50 text-sm flex gap-3 my-4">
                    <Icon name="AlertTriangle" size={18} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="text-amber-900 dark:text-amber-200 leading-relaxed">{parseInlineMarkup(item.text, searchQuery)}</div>
                </div>
            );
        default:
            return null;
    }
};

const HelpViewer = ({ setModalObj, lang = 'de', t }) => {
    const isDark = useIsDarkMode();
    const activeLang = ['de', 'en', 'fr', 'it'].includes(String(lang).toLowerCase().slice(0, 2))
        ? String(lang).toLowerCase().slice(0, 2)
        : 'de';
    const ui = HELP_UI[activeLang] || HELP_UI.de;

    const helpData = useMemo(() => {
        const fileName = `Help_${activeLang}.json`;
        return getModule(fileName, () => safeRequire(`../internationalisation/${fileName}`)) || {};
    }, [activeLang]);

    const sections = Array.isArray(helpData?.sections) ? helpData.sections : [];
    const [activeSection, setActiveSection] = useState(() => sections[0]?.id || 'intro');
    const [searchQuery, setSearchQuery] = useState('');
    const contentScrollRef = useRef(null);
    const searchInputRef = useRef(null);

    const filteredSections = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return sections;
        return sections.filter(sec => extractSectionPlainText(sec).includes(q));
    }, [sections, searchQuery]);

    const activeIdx = filteredSections.findIndex(s => s.id === activeSection);
    const currentSection = filteredSections[activeIdx] || filteredSections[0] || null;
    const prevSec = activeIdx > 0 ? filteredSections[activeIdx - 1] : null;
    const nextSec = activeIdx >= 0 && activeIdx < filteredSections.length - 1 ? filteredSections[activeIdx + 1] : null;

    const sectionBlocks = useMemo(() => {
        if (!currentSection) return [];
        const rawBlocks = Array.isArray(currentSection.content) ? currentSection.content : [];
        const hasSvg = rawBlocks.some(b => b && b.type === 'svg');
        const fallbackDiagram = SECTION_DEFAULT_DIAGRAMS[currentSection.id];
        if (!hasSvg && fallbackDiagram) {
            const insertAt = Math.min(2, rawBlocks.length);
            return [
                ...rawBlocks.slice(0, insertAt),
                { type: 'svg', diagram: fallbackDiagram, caption: currentSection.title },
                ...rawBlocks.slice(insertAt)
            ];
        }
        return rawBlocks;
    }, [currentSection]);

    useEffect(() => {
        if (filteredSections.length > 0 && !filteredSections.some(s => s.id === activeSection)) {
            setActiveSection(filteredSections[0].id);
        }
    }, [filteredSections, activeSection]);

    useEffect(() => {
        if (contentScrollRef.current) contentScrollRef.current.scrollTop = 0;
    }, [activeSection]);

    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'Escape') setModalObj(null);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [setModalObj]);

    if (!helpData || sections.length === 0) {
        return (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[200]">
                <div className="bg-white dark:bg-slate-900 p-8 rounded-2xl shadow-2xl flex flex-col items-center">
                    <div className="animate-spin mb-4 text-blue-500"><Icon name="RefreshCw" size={32} /></div>
                    <p className="dark:text-white font-medium">
                        {safeT(t, 'helpLoading', ui.loading)} ({activeLang.toUpperCase()})...
                    </p>
                </div>
            </div>
        );
    }

    const isAndroidSheet = Boolean(
        typeof window !== 'undefined' &&
        (window.__finbundleActivePlatform?.useMobileShell || window.__finbundleActivePlatform?.isAndroid || window.innerWidth < 768)
    );

    const helpNode = (
        <div className={`fixed inset-0 bg-slate-950/65 backdrop-blur-xs flex z-[205] ${isAndroidSheet ? 'items-end justify-center p-0' : 'items-center justify-center p-2 sm:p-4'}`} onClick={() => setModalObj(null)}>
            <div
                data-android-sheet={isAndroidSheet ? 'true' : undefined}
                onClick={e => e.stopPropagation()}
                className={`bg-white dark:bg-slate-900 shadow-2xl w-full overflow-hidden flex flex-col ${
                    isAndroidSheet
                        ? 'max-w-3xl rounded-t-3xl border-t border-slate-700/60 h-[93vh] max-h-[93vh]'
                        : 'max-w-6xl rounded-2xl border border-gray-200 dark:border-slate-700 h-[90vh] sm:h-[86vh]'
                }`}
            >
                <div className={isAndroidSheet
                    ? 'bg-slate-900 text-white px-4 pt-2.5 pb-3 border-b border-slate-800 shrink-0 space-y-2.5'
                    : 'flex flex-wrap justify-between items-center gap-3 px-4 sm:px-5 py-3.5 border-b border-gray-100 dark:border-slate-800 bg-gray-50/70 dark:bg-slate-800/40 shrink-0'
                }>
                    {isAndroidSheet && (
                        <div className="flex justify-center">
                            <span className="w-10 h-1 rounded-full bg-slate-600/80" />
                        </div>
                    )}
                    <div className={`flex items-center justify-between gap-2.5 ${isAndroidSheet ? 'w-full' : ''}`}>
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                            <div className={`bg-blue-600 rounded-xl text-white shadow-xs flex items-center justify-center shrink-0 ${isAndroidSheet ? 'w-8 h-8' : 'p-2'}`}>
                                <Icon name="BookOpen" size={isAndroidSheet ? 16 : 18} className="text-white" />
                            </div>
                            <div className="min-w-0">
                                <h3 className={`font-extrabold tracking-tight flex items-center gap-1.5 truncate ${isAndroidSheet ? 'text-sm text-white' : 'text-base sm:text-lg text-slate-900 dark:text-white'}`}>
                                    <span className="truncate">{helpData.title}</span>
                                    <span className={`font-bold shrink-0 ${isAndroidSheet ? 'text-sky-400' : 'text-blue-600 dark:text-blue-400'}`}>FinBundle Pro</span>
                                </h3>
                                <span className={`text-[10px] font-bold uppercase tracking-wider block truncate ${isAndroidSheet ? 'text-sky-300/85' : 'text-slate-400'}`}>
                                    {helpData.version || '1.0.0 RC16'} • {sections.length} {safeT(t, 'helpChaptersCount', ui.chapters)}
                                </span>
                            </div>
                        </div>

                        {isAndroidSheet && (
                            <button
                                type="button"
                                onClick={() => setModalObj(null)}
                                className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                                title={safeT(t, 'helpCloseEsc', ui.close)}
                            >
                                <Icon name="X" size={15} />
                            </button>
                        )}
                    </div>

                    <div className={`flex items-center gap-2 ${isAndroidSheet ? 'w-full' : 'flex-1 sm:flex-initial justify-end'}`}>
                        <div className="relative flex items-center flex-1 sm:w-80">
                            <Icon name="Search" size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                            <input
                                ref={searchInputRef}
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder={safeT(t, 'helpSearchPlaceholder', ui.searchPlaceholder)}
                                className="w-full pl-8 pr-8 py-1.5 text-xs rounded-l-xl border border-r-0 border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500/50"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => { setSearchQuery(''); searchInputRef.current?.focus(); }}
                                    className="absolute right-16 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                                    title={safeT(t, 'helpResetSearch', ui.resetSearch)}
                                >
                                    <Icon name="X" size={13} />
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => searchInputRef.current?.focus()}
                                className="px-3 py-1.5 text-xs font-bold rounded-r-xl bg-blue-600 hover:bg-blue-700 text-white border border-blue-600 flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                                title={safeT(t, 'btnSearchShort', ui.searchBtn)}
                            >
                                <Icon name="Search" size={13} />
                                <span className="hidden sm:inline">{safeT(t, 'btnSearchShort', ui.searchBtn)}</span>
                            </button>
                        </div>
                        {!isAndroidSheet && (
                            <button
                                type="button"
                                onClick={() => setModalObj(null)}
                                className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-all cursor-pointer"
                                title={safeT(t, 'helpCloseEsc', ui.close)}
                            >
                                <Icon name="X" size={20} />
                            </button>
                        )}
                    </div>
                </div>

                {/* Mobile Chapter Dropdown */}
                <div className="md:hidden px-4 py-2.5 border-b border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
                    <select
                        value={currentSection?.id || ''}
                        onChange={(e) => setActiveSection(e.target.value)}
                        className="w-full p-2 text-xs font-bold rounded-xl border border-gray-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none"
                    >
                        {filteredSections.map((sec, i) => (
                            <option key={sec.id} value={sec.id}>{i + 1}. {sec.title}</option>
                        ))}
                    </select>
                </div>

                {/* Body: Sidebar + Content */}
                <div className="flex flex-1 overflow-hidden">
                    <aside className="hidden md:flex flex-col w-72 border-r border-gray-100 dark:border-slate-800 bg-gray-50/40 dark:bg-slate-950/30 overflow-y-auto p-3.5 space-y-1 shrink-0 finspa-scrollbar">
                        {searchQuery && (
                            <div className="px-2.5 py-1.5 text-[11px] font-bold text-blue-600 dark:text-blue-400">
                                {filteredSections.length} {safeT(t, 'helpSearchMatches', ui.matches)}
                            </div>
                        )}
                        {filteredSections.map(sec => {
                            const isActive = currentSection?.id === sec.id;
                            return (
                                <button
                                    key={sec.id}
                                    type="button"
                                    onClick={() => setActiveSection(sec.id)}
                                    className={`w-full text-left p-2.5 rounded-xl cursor-pointer text-xs sm:text-sm font-bold flex items-center gap-2.5 transition-all ${
                                        isActive
                                            ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                                            : 'text-slate-600 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800/80'
                                    }`}
                                >
                                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${isActive ? 'bg-white/20' : 'bg-gray-200/60 dark:bg-slate-800'}`}>
                                        <Icon name={sec.icon || 'Info'} size={15} className={isActive ? 'text-white' : ''} />
                                    </div>
                                    <span className="truncate">{sec.title}</span>
                                </button>
                            );
                        })}
                    </aside>

                    <div ref={contentScrollRef} className="flex-1 p-5 sm:p-8 lg:p-10 overflow-y-auto text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-950 finspa-scrollbar">
                        {currentSection ? (
                            <div className="max-w-3xl mx-auto">
                                {sectionBlocks.map((item, idx) => renderContentBlock(item, idx, activeLang, searchQuery, isDark))}

                                {/* Chapter Prev/Next Footer */}
                                <div className="mt-10 pt-5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                                    {prevSec ? (
                                        <button
                                            type="button"
                                            onClick={() => setActiveSection(prevSec.id)}
                                            className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-blue-400 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                                        >
                                            <Icon name="ChevronLeft" size={14} />
                                            <span className="truncate max-w-[180px]">{prevSec.title}</span>
                                        </button>
                                    ) : <span />}

                                    {nextSec ? (
                                        <button
                                            type="button"
                                            onClick={() => setActiveSection(nextSec.id)}
                                            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 text-xs font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors cursor-pointer"
                                        >
                                            <span className="truncate max-w-[180px]">{nextSec.title}</span>
                                            <Icon name="ChevronRight" size={14} />
                                        </button>
                                    ) : <span />}
                                </div>
                            </div>
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center text-center p-8">
                                <Icon name="Search" size={34} className="text-slate-300 dark:text-slate-600 mb-3" />
                                <p className="text-sm font-bold text-slate-600 dark:text-slate-300 mb-3">
                                    {safeT(t, 'helpNoResults', ui.noResults)}
                                </p>
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 cursor-pointer"
                                >
                                    {safeT(t, 'helpResetSearch', ui.resetSearch)}
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );

    try {
        const rDom = (typeof window !== 'undefined' && window.ReactDOM) || require('react-dom');
        if (rDom && typeof rDom.createPortal === 'function' && typeof document !== 'undefined' && document.body) {
            return rDom.createPortal(helpNode, document.body);
        }
    } catch (e) {}
    return helpNode;
};

module.exports = HelpViewer;
