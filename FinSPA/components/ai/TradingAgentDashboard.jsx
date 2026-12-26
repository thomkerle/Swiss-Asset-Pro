/**
 * @file TradingAgentDashboard.jsx
 * @description FinBundle Pro Trading Agent (Cloud-KI + EODHD + Instituts-Gebührenlogik + Watchlist):
 * - Berücksichtigt bestehende Depotpositionen, Watchlist-Positionen (isWatchlist / 0 Stk.),
 *   externe Watchlist-Kandidaten sowie optional offene Marktvorschläge.
 * - Rechnet reale Instituts-Gebühren (Hausbank CHF 40+ vs. Online-Broker CHF 1–10, CH-Stempelsteuer,
 *   FX-Spread, Mindest-Ordervolumen) lokal und deterministisch nach.
 * - Läuft über Cloud-KI-Modelle (Gemini 3.8 / 4 / Helium, OpenAI GPT-6, Anthropic Claude 5.5) mit Privacy Shield.
 * - Expliziter, dauerhafter KI-Warnhinweis (keine Anlageberatung, nicht zwingend optimal) + Human-in-the-Loop.
 */

const React = require('react');
const { useState, useEffect, useMemo, useCallback } = React;

const safeRequire = (modPath, fallback = null) => {
  try {
    if (typeof require === 'function') {
      const res = require(modPath);
      if (res !== undefined && res !== null && !(typeof res === 'object' && Object.keys(res).length === 0)) {
        return res.default || res;
      }
    }
  } catch (e) {}
  if (typeof window !== 'undefined') {
    if (typeof window.require === 'function') {
      try {
        const res = window.require(modPath);
        if (res !== undefined && res !== null && !(typeof res === 'object' && Object.keys(res).length === 0)) {
          return res.default || res;
        }
      } catch (e) {}
    }
    if (window.__FinSPAModules) {
      const cleanTarget = String(modPath || '').replace(/^(\.\/|\.\.\/)+/, '');
      const fileName = cleanTarget.split('/').pop();
      const keys = Object.keys(window.__FinSPAModules);
      const exactKey = keys.find(k => k === cleanTarget || k.endsWith('/' + cleanTarget));
      const matchKey = exactKey || keys.find(k => k.endsWith('/' + fileName) || k === fileName);
      if (matchKey) {
        if (typeof window.require === 'function') {
          try {
            const mod = window.require(matchKey);
            if (mod) return mod.default || mod;
          } catch (e) {}
        }
        const m = window.__FinSPAModules[matchKey];
        if (m) {
          const exp = m.exports?.default || m.exports || m;
          if (exp && !(typeof exp === 'object' && Object.keys(exp).length === 0)) return exp;
        }
      }
    }
  }
  return fallback;
};

const rawIcon = safeRequire('../Icons.jsx') || safeRequire('./Icons.jsx');
const AssetLogo = safeRequire('../AssetLogo.jsx') || safeRequire('./AssetLogo.jsx') || (typeof window !== 'undefined' && window.AssetLogo) || null;
const Icon = (typeof rawIcon === 'function' ? rawIcon : null) || (({ name, className, size }) => <span className={className} style={{ fontSize: size }}>[{name}]</span>);
const DataEngine = safeRequire('../../data/DataEngine.jsx') || safeRequire('../data/DataEngine.jsx') || (typeof window !== 'undefined' && window.__FinSPAModules?.['data/DataEngine.jsx']?.exports) || {};
const {
  getAllAssets = () => [],
  getAssetValueAtDate = () => 0,
  getAssetRawValueAtDate = () => 0,
  getAssetSharesAtDate = () => 0,
  getAssetPriceAtDate = () => 0,
  generateId = () => 'id_' + Math.random().toString(36).slice(2, 10)
} = DataEngine;

const TRADABLE_CLASSES = ['stock', 'fund', 'crypto', 'managed_fund'];
const READONLY_CLASSES = ['pension_cash', 'pension_fund', 'pension_3a_cash', 'pension_3a_fund', 'pension_3a_managed', 'realestate', 'mortgage'];

const TradingAgentLogo = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 100 100" className={`overflow-visible ${className}`}>
    <circle cx="50" cy="50" r="44" stroke="#ffffff" strokeOpacity="0.9" strokeWidth="5" fill="none" className="logo-pulse-circle" />
    <path d="M 28 62 L 42 72 L 68 42" stroke="#34d399" strokeWidth="6.5" fill="none" strokeLinecap="round" strokeLinejoin="round" className="logo-glow-path" />
    <path d="M 54 42 L 68 42 L 68 56" stroke="#34d399" strokeWidth="6.5" fill="none" strokeLinecap="round" strokeLinejoin="round" className="logo-glow-path" />
    <rect x="36" y="32" width="7.5" height="7.5" rx="2" fill="#34d399" className="logo-float-rect1" />
    <rect x="52" y="22" width="7.5" height="7.5" rx="2" fill="#6ee7b7" className="logo-float-rect2" />
  </svg>
);

// Erkennt die Sprache des Benutzer-Prompts (DE / EN / FR / IT), mit Fallback auf die App-Sprache
const detectPromptLanguage = (promptText, fallbackLang = 'de') => {
  const txt = String(promptText || '').trim();
  const baseLang = ['de', 'en', 'fr', 'it'].includes(String(fallbackLang).slice(0, 2).toLowerCase())
    ? String(fallbackLang).slice(0, 2).toLowerCase()
    : 'de';
  if (txt.length < 4) return baseLang;

  const low = ` ${txt.toLowerCase()} `;
  const scores = { de: 0, en: 0, fr: 0, it: 0 };

  if (/[äöüß]/.test(low)) scores.de += 3;
  if (/[éàèêçôîûùœ]/.test(low)) scores.fr += 2;
  if (/[àèéìòù]/.test(low)) scores.it += 1;

  const patterns = {
    de: [/\b(und|oder|für|mit|mein|meine|meinen|bitte|prüfe|pruefe|aktien|depot|kaufen|verkaufen|gebühren|gebuehren|günstig|guenstig|hausbank|steuern|vorsorge|dividenden|risiko|gewinn|keine|nicht|über|ueber|vermeide|empfehlungen|titel)\b/g],
    en: [/\b(and|or|for|with|my|please|check|analyze|analyse|stocks|portfolio|buy|sell|fees|broker|bank|taxes|dividends|risk|growth|avoid|recommendations|positions|should|what|which|best|entry|opportunities|focus)\b/g],
    fr: [/\b(et|ou|pour|avec|mon|mes|veuillez|analyser|actions|portefeuille|acheter|vendre|frais|courtier|banque|impôts|dividendes|risque|croissance|éviter|recommandations|positions|meilleur|opportunités)\b/g],
    it: [/\b(e|o|per|con|mio|miei|per favore|analizza|azioni|portafoglio|comprare|vendere|commissioni|banca|tasse|dividendi|rischio|crescita|evitare|raccomandazioni|posizioni|migliore|opportunità)\b/g]
  };

  Object.entries(patterns).forEach(([code, rxs]) => {
    rxs.forEach(rx => {
      const m = low.match(rx);
      if (m) scores[code] += m.length * 2;
    });
  });

  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  if (ranked[0][1] >= 2 && ranked[0][1] > ranked[1][1]) {
    return ranked[0][0];
  }
  return baseLang;
};

// Sammelt alle Kategorien (auch verschachtelte) innerhalb einer Bank für die freie Watchlist-Zielwahl
const collectCategoriesInBank = (bankNode) => {
  const list = [];
  const walk = (nodes, prefix = '') => {
    (nodes || []).forEach(n => {
      if (!n || n.isArchived) return;
      if (n.type === 'category') {
        const label = prefix ? `${prefix} › ${n.name}` : n.name;
        list.push({ id: n.id, name: n.name, label });
        if (n.children) walk(n.children, label);
      }
    });
  };
  walk(bankNode?.children || [], '');
  return list;
};

const findCategoryByIdRecursive = (nodes, catId) => {
  for (const n of (nodes || [])) {
    if (n.type === 'category' && n.id === catId) return n;
    if (n.children) {
      const found = findCategoryByIdRecursive(n.children, catId);
      if (found) return found;
    }
  }
  return null;
};

const AGENT_I18N = {
  de: {
    title: 'FinBundle Trading Agent',
    subtitle: 'Kostenbewusster Cloud-KI Strategie-, Depot- & Watchlist-Berater',
    disclaimerTitle: 'Wichtiger Hinweis — KI-generierte Empfehlungen (keine Anlageberatung)',
    disclaimerText: 'Alle Analysen, Bewertungen und Handelsvorschläge dieses Moduls werden automatisch durch externe Cloud-KI-Modelle erstellt. Sie stellen ausdrücklich keine Finanz-, Anlage-, Steuer- oder Rechtsberatung dar, können Daten- oder Rechenfehler enthalten und bilden nicht zwingend eine optimale oder geeignete Lösung für deine Situation. Entscheidungen und Ausführungen erfolgen ausschliesslich auf eigene Verantwortung.',
    disclaimerCheckbox: 'Ich habe verstanden, dass alle Empfehlungen KI-generiert sind, keine Anlageberatung darstellen und nicht zwingend optimal sind.',
    tabAnalyzer: 'Agent & Analyse',
    tabWatchlist: 'Watchlist & Universum',
    tabPaperLog: 'Paper-Trading Log',
    mandateLabel: 'Anlageziel / Mandat',
    riskLabel: 'Risikoprofil',
    horizonLabel: 'Zeithorizont',
    budgetLabel: 'Zusatzbudget (optional)',
    maxFeeDragLabel: 'Max. Gebühren-Drag (%)',
    estvGuardLabel: 'CH ESTV 6-Monate-Wächter',
    allowOpenMarketLabel: 'Offene Marktvorschläge (Titel ausserhalb Depot & Watchlist) erlauben',
    includeWatchlistLabel: 'Watchlist & 0-Stück-Positionen einbeziehen',
    customPromptLabel: 'Spezifische Anweisung / Fokus (optional)',
    customPromptPlaceholder: 'z.B. Prüfe Einstiegschancen für meine Watchlist-Titel über den günstigen Broker und vermeide teure Hausbank-Orders...',
    btnSyncEodhd: 'EODHD Marktdaten laden',
    btnSyncingEodhd: 'Lade EODHD Daten...',
    btnRunAgent: 'Trading-Ideen mit Cloud-KI generieren',
    btnRunningAgent: 'Cloud-KI analysiert Depot, Watchlist & Gebühren...',
    noCloudKeyTitle: 'Kein Cloud-KI API-Key hinterlegt',
    noCloudKeyDesc: 'Der Trading Agent nutzt Cloud-Modelle (Google Gemini, OpenAI GPT-6 oder Anthropic Claude 5.5). Bitte hinterlege mindestens einen API-Key unter Einstellungen → KI-Assistent.',
    noEodhdWarn: 'Hinweis: Kein EODHD API-Key hinterlegt (Einstellungen → Allgemein). Der Agent nutzt lokale Kurse, aber ohne technische EODHD-Indikatoren (SMA, RSI, 52W).',
    openSettings: 'Einstellungen öffnen',
    instOverviewTitle: 'Institute, Gebührenprofile & verfügbare Liquidität',
    instEditHint: 'Klicke ein Institut im Baum an, um das Gebührenprofil im PropertyEditor anzupassen.',
    badgeBroker: 'Broker',
    badgeBank: 'Hausbank',
    badgeReadOnly: 'Read-Only',
    badgeDefaultProfile: 'Standardprofil',
    badgeDepot: 'Im Depot',
    badgeWatchlist: 'Watchlist',
    badgeZeroShares: 'Beobachtet (0 Stk.)',
    badgeExternal: 'Externer Kandidat',
    badgeOpenMarket: 'Marktvorschlag',
    costBreakdownTitle: 'Lokale Kosten- & Gebühren-Gegenprüfung',
    btnSimulate: 'Simulieren',
    btnSavePaper: 'Ins Paper-Log',
    btnPrepareBooking: 'Buchung vorbereiten',
    btnAddToWatchlist: 'In Watchlist anlegen',
    cardAiWarning: 'KI-generierter Vorschlag — keine Finanzberatung, nicht zwingend optimal. Vor Ausführung beim Institut eigenständig prüfen.',
    addExternalTitle: 'Externen Titel zur Agent-Watchlist hinzufügen (nicht im Depot)',
    addExternalBtn: 'Hinzufügen',
    emptyPaperLog: 'Noch keine Ideen im Paper-Trading-Log gespeichert. Speichere Empfehlungen aus der Analyse, um ihre Entwicklung objektiv gegen Buy & Hold zu messen.',
    cheaperBrokerHint: 'Kosten-Tipp: Über {broker} betragen die geschätzten Gebühren nur {cheapCost} statt {origCost} (Ersparnis: {saving}).',
    wlHeader: 'Beobachtete Titel ausserhalb des Depots',
    wlEmpty: 'Noch keine Watchlist-Titel vorhanden. Markiere im PropertyEditor ein Asset als Watchlist oder füge oben externe EODHD-Ticker hinzu.',
    wlColActive: 'Aktiv',
    wlColTitle: 'Titel & Quelle',
    wlColPrice: 'Kurs',
    wlColAction: 'Aktion',
    wlBtnToTree: 'In Baum',
    wlInTreeBadge: 'Im Baum',
    wlPlaceholderTicker: 'EODHD Ticker (z.B. AAPL.US, NOVN.SW)',
    wlPlaceholderName: 'Bezeichnung (optional)',
    wlAlreadyTracked: 'ist bereits im Depot oder in der Watchlist vorhanden.',
    wlMovedToTree: 'als Watchlist-Asset in den Baum übernommen.',
    paperLiveCompare: 'Live-Vergleich via EODHD',
    paperColDate: 'Datum',
    paperColAction: 'Aktion & Titel',
    paperColInstitute: 'Institut',
    paperColShares: 'Stückzahl',
    paperColVolFees: 'Volumen / Gebühren',
    paperColPrice: 'Startkurs → Aktuell',
    paperColPerf: 'Entwicklung',
    paperSharesPlaceholder: 'Stk.',
    paperFeeShort: 'Geb.',
    badgeCloudHitl: 'Cloud-KI • Human-in-the-Loop',
    thinkLow: 'Gering',
    thinkMedium: 'Mittel',
    thinkHigh: 'Hoch',
    mandateOptimize: 'Portfolio optimieren & Rebalancing',
    mandateWatchlist: 'Watchlist & Neueinstiege fokussieren',
    mandateDividends: 'Dividenden- & Cashflow-Ausbau',
    mandateMaxReturn: 'Maximaler Gewinn / Wachstum (höheres Risiko)',
    mandateDefensive: 'Kapitalschutz & Risikoabbau',
    riskConservative: 'Konservativ',
    riskBalanced: 'Ausgewogen',
    riskGrowth: 'Wachstumsorientiert',
    riskAggressive: 'Chancenorientiert / Offensiv',
    placeholderBudget: 'z.B. 5000',
    lblBrokerage: 'Courtage',
    lblStampDuty: 'Stempel',
    lblStampFx: 'Stempel / FX',
    lblStampYes: 'CH Ja',
    lblFreeCash: 'Freies Cash',
    lblInstLocked: '{L.lblInstLocked}',
    titleEditInstProfile: 'Klicken, um Gebührenprofil im PropertyEditor zu bearbeiten',
    summaryTitle: 'KI-Gesamteinschätzung',
    cautionPrefix: 'KI-Unsicherheitshinweis:',
    diagStrengths: 'Stärken',
    diagRisks: 'Risiken & Klumpen',
    diagFees: 'Gebühren & Effizienz',
    lblWatchlistNote: 'Watchlist / Einstieg:',
    lblRisks: 'Risiken:',
    lblTotal: 'Total',
    lblPcsAt: 'Stk. à',
    simTitle: 'Vorher / Nachher Simulation',
    simWeight: 'Portfolio-Gewicht:',
    simTargetWeight: 'Zielgewicht:',
    simCashAt: 'Cash bei',
    guardHighDrag: 'Hoher Gebühren-Drag: {drag}% (Limit: {limit}%)',
    guardBelowMin: 'Unter Instituts-Mindestorder ({min} {cur})',
    guardEstv: 'ESTV Hinweis: Haltedauer erst {days} Tage (< 6 Monate)',
    guardFx: 'FX-Wechsel ({base} → {cur}) eingerechnet',
    toastConfirmDisclaimer: 'Bitte zuerst den KI-Warnhinweis bestätigen.',
    toastNoBank: 'Bitte zuerst ein Bankinstitut im Baum anlegen.',
    toastPaperSaved: '"{name}" im Paper-Trading-Log gespeichert.',
    errInvalidJson: 'Die Cloud-KI hat kein gültiges Empfehlungs-JSON zurückgeliefert. Bitte erneut versuchen.',
    errUnknownAi: 'Unbekannter Fehler bei der KI-Analyse.',
    unassignedInst: 'Nicht zugewiesen',
    actionLabels: { BUY: 'KAUF', SELL: 'VERKAUF', ADD: 'AUFSTOCKEN', TRIM: 'REDUZIEREN', WATCH_ENTRY: 'EINSTIEG PRÜFEN', HOLD: 'HALTEN' },
    pickerTitle: 'Ziel für Watchlist-Asset wählen',
    pickerDesc: 'Wähle das Bankinstitut und die Kategorie im Strukturbaum, in der dieser Titel angelegt werden soll.',
    pickerBankLabel: 'Bankinstitut / Broker',
    pickerCatLabel: 'Ziel-Kategorie im Baum',
    pickerNewCatOption: '+ Neue Kategorie anlegen...',
    pickerNewCatLabel: 'Name der neuen Kategorie',
    pickerNewCatPlaceholder: 'z.B. Watchlist oder Depot',
    pickerCancel: 'Abbrechen',
    pickerConfirmWatchlist: 'In Watchlist anlegen',
    pickerConfirmBook: 'Anlegen & Buchung öffnen'
  },
  en: {
    title: 'FinBundle Trading Agent',
    subtitle: 'Fee-aware Cloud AI Strategy, Portfolio & Watchlist Advisor',
    disclaimerTitle: 'Important Notice — AI-Generated Recommendations (Not Financial Advice)',
    disclaimerText: 'All analyses, ratings, and trade ideas in this module are generated automatically by external Cloud AI models. They do NOT constitute financial, investment, tax, or legal advice, may contain errors or stale data, and do not necessarily represent an optimal or suitable solution for your personal situation. All decisions and executions are solely your responsibility.',
    disclaimerCheckbox: 'I acknowledge that all recommendations are AI-generated, do not constitute financial advice, and are not necessarily optimal.',
    tabAnalyzer: 'Agent & Analysis',
    tabWatchlist: 'Watchlist & Universe',
    tabPaperLog: 'Paper-Trading Log',
    mandateLabel: 'Objective / Mandate',
    riskLabel: 'Risk Profile',
    horizonLabel: 'Time Horizon',
    budgetLabel: 'Additional Budget (optional)',
    maxFeeDragLabel: 'Max Fee Drag (%)',
    estvGuardLabel: 'CH 6-Month Holding Guard',
    allowOpenMarketLabel: 'Allow open-market suggestions (tickers outside portfolio & watchlist)',
    includeWatchlistLabel: 'Include Watchlist & 0-share positions',
    customPromptLabel: 'Custom Directive / Focus (optional)',
    customPromptPlaceholder: 'e.g. Evaluate entry points for my watchlist stocks via my low-fee broker and avoid expensive bank orders...',
    btnSyncEodhd: 'Load EODHD Market Data',
    btnSyncingEodhd: 'Fetching EODHD Data...',
    btnRunAgent: 'Generate Trading Ideas with Cloud AI',
    btnRunningAgent: 'Cloud AI analyzing portfolio, watchlist & fees...',
    noCloudKeyTitle: 'No Cloud AI API Key Configured',
    noCloudKeyDesc: 'The Trading Agent requires a Cloud AI model (Google Gemini, OpenAI GPT-6, or Anthropic Claude 5.5). Please configure at least one API key in Settings → AI Assistant.',
    noEodhdWarn: 'Note: No EODHD API key configured (Settings → General). The agent will use local prices without EODHD technical indicators (SMA, RSI, 52W).',
    openSettings: 'Open Settings',
    instOverviewTitle: 'Institutes, Fee Profiles & Available Cash',
    instEditHint: 'Select an institute in the tree to customize its fee profile in the PropertyEditor.',
    badgeBroker: 'Broker',
    badgeBank: 'Bank',
    badgeReadOnly: 'Read-Only',
    badgeDefaultProfile: 'Default Profile',
    badgeDepot: 'In Portfolio',
    badgeWatchlist: 'Watchlist',
    badgeZeroShares: 'Tracked (0 sh.)',
    badgeExternal: 'External Candidate',
    badgeOpenMarket: 'Market Idea',
    costBreakdownTitle: 'Local Fee & Cost Verification',
    btnSimulate: 'Simulate',
    btnSavePaper: 'Save to Paper Log',
    btnPrepareBooking: 'Prepare Booking',
    btnAddToWatchlist: 'Add to Watchlist',
    cardAiWarning: 'AI-generated suggestion — not financial advice and not necessarily optimal. Verify independently before placing any order.',
    addExternalTitle: 'Add External Ticker to Agent Watchlist (not in portfolio)',
    addExternalBtn: 'Add',
    emptyPaperLog: 'No ideas saved to the Paper-Trading Log yet. Save recommendations to objectively track performance over time.',
    cheaperBrokerHint: 'Fee Tip: Via {broker} estimated fees would be only {cheapCost} instead of {origCost} (saving {saving}).',
    wlHeader: 'Tracked Tickers Outside Portfolio',
    wlEmpty: 'No watchlist items yet. Mark an asset as Watchlist in PropertyEditor or add external EODHD tickers above.',
    wlColActive: 'Active',
    wlColTitle: 'Security & Source',
    wlColPrice: 'Price',
    wlColAction: 'Action',
    wlBtnToTree: 'To Tree',
    wlInTreeBadge: 'In Tree',
    wlPlaceholderTicker: 'EODHD Ticker (e.g. AAPL.US, NOVN.SW)',
    wlPlaceholderName: 'Name (optional)',
    wlAlreadyTracked: 'is already in your portfolio or watchlist.',
    wlMovedToTree: 'added to portfolio tree as Watchlist asset.',
    paperLiveCompare: 'Live Compare via EODHD',
    paperColDate: 'Date',
    paperColAction: 'Action & Security',
    paperColInstitute: 'Institute',
    paperColShares: 'Shares',
    paperColVolFees: 'Volume / Fees',
    paperColPrice: 'Entry → Live',
    paperColPerf: 'Performance',
    paperSharesPlaceholder: 'Sh.',
    paperFeeShort: 'Fee',
    badgeCloudHitl: 'Cloud AI • Human-in-the-Loop',
    thinkLow: 'Low',
    thinkMedium: 'Medium',
    thinkHigh: 'High',
    mandateOptimize: 'Optimize Portfolio & Rebalancing',
    mandateWatchlist: 'Focus on Watchlist & New Entries',
    mandateDividends: 'Dividend & Cashflow Growth',
    mandateMaxReturn: 'Maximum Return / Growth (higher risk)',
    mandateDefensive: 'Capital Preservation & De-Risking',
    riskConservative: 'Conservative',
    riskBalanced: 'Balanced',
    riskGrowth: 'Growth-Oriented',
    riskAggressive: 'Opportunistic / Aggressive',
    placeholderBudget: 'e.g. 5000',
    lblBrokerage: 'Brokerage',
    lblStampDuty: 'Stamp Duty',
    lblStampFx: 'Stamp / FX',
    lblStampYes: 'CH Yes',
    lblFreeCash: 'Free Cash',
    lblInstLocked: 'Locked for Trading Agent (Pension / Read-Only)',
    titleEditInstProfile: 'Click to edit fee profile in Property Editor',
    summaryTitle: 'AI Executive Summary',
    cautionPrefix: 'AI Uncertainty Note:',
    diagStrengths: 'Strengths',
    diagRisks: 'Risks & Concentration',
    diagFees: 'Fees & Efficiency',
    lblWatchlistNote: 'Watchlist / Entry:',
    lblRisks: 'Risks:',
    lblTotal: 'Total',
    lblPcsAt: 'sh. @',
    simTitle: 'Before / After Simulation',
    simWeight: 'Portfolio Weight:',
    simTargetWeight: 'Target Weight:',
    simCashAt: 'Cash at',
    guardHighDrag: 'High fee drag: {drag}% (Limit: {limit}%)',
    guardBelowMin: 'Below institution min. order ({min} {cur})',
    guardEstv: 'ESTV Notice: Holding period only {days} days (< 6 months)',
    guardFx: 'FX conversion ({base} → {cur}) included',
    toastConfirmDisclaimer: 'Please confirm the AI disclaimer first.',
    toastNoBank: 'Please create a bank/broker institution in the tree first.',
    toastPaperSaved: '"{name}" saved to Paper Trading Log.',
    errInvalidJson: 'The Cloud AI did not return valid recommendation JSON. Please try again.',
    errUnknownAi: 'Unknown error during AI analysis.',
    unassignedInst: 'Unassigned',
    actionLabels: { BUY: 'BUY', SELL: 'SELL', ADD: 'ADD', TRIM: 'TRIM', WATCH_ENTRY: 'WATCH ENTRY', HOLD: 'HOLD' },
    pickerTitle: 'Choose Target Location for Watchlist Asset',
    pickerDesc: 'Select the bank/broker and category in the structure tree where this security should be placed.',
    pickerBankLabel: 'Bank / Broker Institution',
    pickerCatLabel: 'Target Category in Tree',
    pickerNewCatOption: '+ Create new category...',
    pickerNewCatLabel: 'New Category Name',
    pickerNewCatPlaceholder: 'e.g. Watchlist or Brokerage',
    pickerCancel: 'Cancel',
    pickerConfirmWatchlist: 'Add to Watchlist',
    pickerConfirmBook: 'Create & Open Booking'
  },
  fr: {
    title: 'FinBundle Trading Agent',
    subtitle: 'Conseiller IA Cloud conscient des frais, du portefeuille et de la Watchlist',
    disclaimerTitle: 'Avertissement important — Recommandations générées par IA (aucun conseil financier)',
    disclaimerText: 'Toutes les analyses et idées de trading de ce module sont générées automatiquement par des modèles IA Cloud. Elles ne constituent en aucun cas un conseil financier, fiscal ou juridique et ne représentent pas nécessairement une solution optimale. Vous restez seul responsable de vos décisions.',
    disclaimerCheckbox: 'Je confirme avoir compris que ces recommandations sont générées par IA, ne constituent pas un conseil financier et ne sont pas forcément optimales.',
    tabAnalyzer: 'Agent & Analyse',
    tabWatchlist: 'Watchlist & Univers',
    tabPaperLog: 'Journal Paper-Trading',
    mandateLabel: 'Objectif / Mandat',
    riskLabel: 'Profil de risque',
    horizonLabel: 'Horizon',
    budgetLabel: 'Budget additionnel (optionnel)',
    maxFeeDragLabel: 'Frais max. (%)',
    estvGuardLabel: 'Garde-fou 6 mois (AFC)',
    allowOpenMarketLabel: 'Autoriser des suggestions externes (hors dépôt et watchlist)',
    includeWatchlistLabel: 'Inclure la Watchlist et les positions à 0 titre',
    customPromptLabel: 'Instruction personnalisée (optionnel)',
    customPromptPlaceholder: 'p. ex. Cherche des points d\'entrée sur ma Watchlist via mon courtier à faibles frais...',
    btnSyncEodhd: 'Charger données EODHD',
    btnSyncingEodhd: 'Chargement EODHD...',
    btnRunAgent: 'Générer des idées avec IA Cloud',
    btnRunningAgent: 'Analyse IA Cloud en cours...',
    noCloudKeyTitle: 'Aucune clé API IA Cloud configurée',
    noCloudKeyDesc: 'Veuillez configurer une clé API (Gemini, OpenAI ou Anthropic) dans Paramètres → Assistant IA.',
    noEodhdWarn: 'Remarque : Aucune clé API EODHD configurée (Paramètres → Général). Indicateurs techniques EODHD indisponibles.',
    openSettings: 'Ouvrir les paramètres',
    instOverviewTitle: 'Instituts, profils de frais et liquidités disponibles',
    instEditHint: 'Cliquez sur un institut dans l\'arborescence pour modifier son profil de frais.',
    badgeBroker: 'Courtier',
    badgeBank: 'Banque',
    badgeReadOnly: 'Lecture seule',
    badgeDefaultProfile: 'Profil par défaut',
    badgeDepot: 'En dépôt',
    badgeWatchlist: 'Watchlist',
    badgeZeroShares: 'Suivi (0 titre)',
    badgeExternal: 'Candidat externe',
    badgeOpenMarket: 'Idée marché',
    costBreakdownTitle: 'Vérification locale des frais',
    btnSimulate: 'Simuler',
    btnSavePaper: 'Enregistrer (Paper)',
    btnPrepareBooking: 'Préparer l\'écriture',
    btnAddToWatchlist: 'Ajouter à la Watchlist',
    cardAiWarning: 'Suggestion générée par IA — aucun conseil financier, pas nécessairement optimale.',
    addExternalTitle: 'Ajouter un titre externe à la Watchlist de l\'Agent',
    addExternalBtn: 'Ajouter',
    emptyPaperLog: 'Aucune idée enregistrée dans le journal Paper-Trading.',
    cheaperBrokerHint: 'Astuce frais : via {broker}, les frais estimés ne seraient que de {cheapCost} au lieu de {origCost} (économie : {saving}).',
    wlHeader: 'Titres suivis hors portefeuille',
    wlEmpty: 'Aucun titre en Watchlist. Marquez un actif comme Watchlist dans les propriétés ou ajoutez un ticker EODHD ci-dessus.',
    wlColActive: 'Actif',
    wlColTitle: 'Titre & Source',
    wlColPrice: 'Cours',
    wlColAction: 'Action',
    wlBtnToTree: 'Vers arbre',
    wlInTreeBadge: 'Dans arbre',
    wlPlaceholderTicker: 'Ticker EODHD (p. ex. AAPL.US, NOVN.SW)',
    wlPlaceholderName: 'Désignation (optionnel)',
    wlAlreadyTracked: 'existe déjà dans le portefeuille ou la Watchlist.',
    wlMovedToTree: 'ajouté à l\'arbre comme actif Watchlist.',
    paperLiveCompare: 'Comparaison live EODHD',
    paperColDate: 'Date',
    paperColAction: 'Action & Titre',
    paperColInstitute: 'Institut',
    paperColShares: 'Quantité',
    paperColVolFees: 'Volume / Frais',
    paperColPrice: 'Cours initial → Actuel',
    paperColPerf: 'Évolution',
    paperSharesPlaceholder: 'Qté',
    paperFeeShort: 'Frais',
    badgeCloudHitl: 'IA Cloud • Human-in-the-Loop',
    thinkLow: 'Faible',
    thinkMedium: 'Moyen',
    thinkHigh: 'Élevé',
    mandateOptimize: 'Optimisation & rééquilibrage du portefeuille',
    mandateWatchlist: 'Focus Watchlist & nouvelles entrées',
    mandateDividends: 'Développement dividendes & cashflow',
    mandateMaxReturn: 'Rendement maximal / Croissance (risque élevé)',
    mandateDefensive: 'Protection du capital & réduction du risque',
    riskConservative: 'Prudent',
    riskBalanced: 'Équilibré',
    riskGrowth: 'Croissance',
    riskAggressive: 'Dynamique / Offensif',
    placeholderBudget: 'ex. 5000',
    lblBrokerage: 'Courtage',
    lblStampDuty: 'Timbre',
    lblStampFx: 'Timbre / FX',
    lblStampYes: 'CH Oui',
    lblFreeCash: 'Liquidités',
    lblInstLocked: 'Verrouillé pour le Trading Agent (Prévoyance / Lecture seule)',
    titleEditInstProfile: 'Cliquer pour modifier le profil de frais dans l\'éditeur',
    summaryTitle: 'Synthèse globale IA',
    cautionPrefix: 'Note d\'incertitude IA :',
    diagStrengths: 'Points forts',
    diagRisks: 'Risques & concentrations',
    diagFees: 'Frais & efficacité',
    lblWatchlistNote: 'Watchlist / Entrée :',
    lblRisks: 'Risques :',
    lblTotal: 'Total',
    lblPcsAt: 'parts à',
    simTitle: 'Simulation Avant / Après',
    simWeight: 'Poids portefeuille :',
    simTargetWeight: 'Poids cible :',
    simCashAt: 'Cash chez',
    guardHighDrag: 'Frais élevés : {drag}% (Limite : {limit}%)',
    guardBelowMin: 'Sous le volume min. de l\'institut ({min} {cur})',
    guardEstv: 'Avis AFC : durée de détention de {days} jours (< 6 mois)',
    guardFx: 'Change FX ({base} → {cur}) inclus',
    toastConfirmDisclaimer: 'Veuillez d\'abord confirmer l\'avertissement IA.',
    toastNoBank: 'Veuillez d\'abord créer un établissement dans l\'arborescence.',
    toastPaperSaved: '« {name} » enregistré dans le Paper-Trading Log.',
    errInvalidJson: 'L\'IA Cloud n\'a pas renvoyé un JSON valide. Veuillez réessayer.',
    errUnknownAi: 'Erreur inconnue lors de l\'analyse IA.',
    unassignedInst: 'Non attribué',
    actionLabels: { BUY: 'ACHAT', SELL: 'VENTE', ADD: 'RENFORCER', TRIM: 'ALLÉGER', WATCH_ENTRY: 'SURVEILLER', HOLD: 'CONSERVER' },
    pickerTitle: 'Choisir l\'emplacement de l\'actif Watchlist',
    pickerDesc: 'Sélectionnez la banque/le courtier et la catégorie où placer ce titre dans l\'arborescence.',
    pickerBankLabel: 'Banque / Courtier',
    pickerCatLabel: 'Catégorie cible',
    pickerNewCatOption: '+ Créer une nouvelle catégorie...',
    pickerNewCatLabel: 'Nom de la nouvelle catégorie',
    pickerNewCatPlaceholder: 'ex. Watchlist ou Dépôt',
    pickerCancel: 'Annuler',
    pickerConfirmWatchlist: 'Ajouter à la Watchlist',
    pickerConfirmBook: 'Créer & préparer écriture'
  },
  it: {
    title: 'FinBundle Trading Agent',
    subtitle: 'Consulente IA Cloud consapevole di commissioni, portafoglio e Watchlist',
    disclaimerTitle: 'Avviso importante — Raccomandazioni generate da IA (nessuna consulenza finanziaria)',
    disclaimerText: 'Tutte le analisi e idee di trading di questo modulo sono generate automaticamente da modelli IA Cloud. Non costituiscono consulenza finanziaria, fiscale o legale e non rappresentano necessariamente una soluzione ottimale. Ogni decisione rimane sotto la tua esclusiva responsabilità.',
    disclaimerCheckbox: 'Confermo che le raccomandazioni sono generate da IA, non costituiscono consulenza finanziaria e non sono necessariamente ottimali.',
    tabAnalyzer: 'Agent & Analisi',
    tabWatchlist: 'Watchlist & Universo',
    tabPaperLog: 'Registro Paper-Trading',
    mandateLabel: 'Obiettivo / Mandato',
    riskLabel: 'Profilo di rischio',
    horizonLabel: 'Orizzonte',
    budgetLabel: 'Budget aggiuntivo (opzionale)',
    maxFeeDragLabel: 'Commissioni max (%)',
    estvGuardLabel: 'Guardia 6 mesi (AFC)',
    allowOpenMarketLabel: 'Consenti suggerimenti esterni (fuori portafoglio e watchlist)',
    includeWatchlistLabel: 'Includi Watchlist e posizioni a 0 quote',
    customPromptLabel: 'Istruzione personalizzata (opzionale)',
    customPromptPlaceholder: 'es. Cerca punti di ingresso nella mia Watchlist tramite il broker a basse commissioni...',
    btnSyncEodhd: 'Carica dati EODHD',
    btnSyncingEodhd: 'Caricamento EODHD...',
    btnRunAgent: 'Genera idee di trading con IA Cloud',
    btnRunningAgent: 'Analisi IA Cloud in corso...',
    noCloudKeyTitle: 'Nessuna chiave API IA Cloud configurata',
    noCloudKeyDesc: 'Configura almeno una chiave API (Gemini, OpenAI o Anthropic) in Impostazioni → Assistente IA.',
    noEodhdWarn: 'Nota: Nessuna chiave API EODHD configurata (Impostazioni → Generale). Indicatori tecnici EODHD non disponibili.',
    openSettings: 'Apri impostazioni',
    instOverviewTitle: 'Istituti, profili commissioni e liquidità disponibile',
    instEditHint: 'Seleziona un istituto nell\'albero per personalizzare il profilo commissioni nel PropertyEditor.',
    badgeBroker: 'Broker',
    badgeBank: 'Banca',
    badgeReadOnly: 'Solo lettura',
    badgeDefaultProfile: 'Profilo predefinito',
    badgeDepot: 'In portafoglio',
    badgeWatchlist: 'Watchlist',
    badgeZeroShares: 'Monitorato (0 qt.)',
    badgeExternal: 'Candidato esterno',
    badgeOpenMarket: 'Idea di mercato',
    costBreakdownTitle: 'Verifica locale costi e commissioni',
    btnSimulate: 'Simula',
    btnSavePaper: 'Salva nel Paper Log',
    btnPrepareBooking: 'Prepara registrazione',
    btnAddToWatchlist: 'Aggiungi a Watchlist',
    cardAiWarning: 'Suggerimento generato da IA — non è consulenza finanziaria e non è necessariamente ottimale.',
    addExternalTitle: 'Aggiungi titolo esterno alla Watchlist dell\'Agent',
    addExternalBtn: 'Aggiungi',
    emptyPaperLog: 'Nessuna idea salvata nel registro Paper-Trading.',
    cheaperBrokerHint: 'Consiglio commissioni: tramite {broker} i costi stimati sarebbero solo {cheapCost} invece di {origCost} (risparmio: {saving}).',
    wlHeader: 'Titoli monitorati fuori portafoglio',
    wlEmpty: 'Nessun titolo in Watchlist. Contrassegna un asset come Watchlist nelle proprietà o aggiungi un ticker EODHD sopra.',
    wlColActive: 'Attivo',
    wlColTitle: 'Titolo & Fonte',
    wlColPrice: 'Prezzo',
    wlColAction: 'Azione',
    wlBtnToTree: 'Nell\'albero',
    wlInTreeBadge: 'Nell\'albero',
    wlPlaceholderTicker: 'Ticker EODHD (es. AAPL.US, NOVN.SW)',
    wlPlaceholderName: 'Nome (opzionale)',
    wlAlreadyTracked: 'è già presente nel portafoglio o nella Watchlist.',
    wlMovedToTree: 'aggiunto all\'albero come asset Watchlist.',
    paperLiveCompare: 'Confronto live EODHD',
    paperColDate: 'Data',
    paperColAction: 'Azione & Titolo',
    paperColInstitute: 'Istituto',
    paperColShares: 'Quantità',
    paperColVolFees: 'Volume / Costi',
    paperColPrice: 'Prezzo iniz. → Attuale',
    paperColPerf: 'Andamento',
    paperSharesPlaceholder: 'Qt.',
    paperFeeShort: 'Costi',
    badgeCloudHitl: 'IA Cloud • Human-in-the-Loop',
    thinkLow: 'Basso',
    thinkMedium: 'Medio',
    thinkHigh: 'Alto',
    mandateOptimize: 'Ottimizzazione & ribilanciamento portafoglio',
    mandateWatchlist: 'Focus Watchlist & nuovi ingressi',
    mandateDividends: 'Crescita dividendi & cashflow',
    mandateMaxReturn: 'Rendimento massimo / Crescita (rischio maggiore)',
    mandateDefensive: 'Protezione capitale & riduzione rischio',
    riskConservative: 'Prudente',
    riskBalanced: 'Bilanciato',
    riskGrowth: 'Orientato alla crescita',
    riskAggressive: 'Dinamico / Aggressivo',
    placeholderBudget: 'es. 5000',
    lblBrokerage: 'Commissione',
    lblStampDuty: 'Bollo',
    lblStampFx: 'Bollo / FX',
    lblStampYes: 'CH Sì',
    lblFreeCash: 'Liquidità',
    lblInstLocked: 'Bloccato per il Trading Agent (Previdenza / Sola lettura)',
    titleEditInstProfile: 'Clicca per modificare il profilo commissioni nell\'editor',
    summaryTitle: 'Valutazione globale IA',
    cautionPrefix: 'Nota di incertezza IA:',
    diagStrengths: 'Punti di forza',
    diagRisks: 'Rischi & concentrazioni',
    diagFees: 'Commissioni & efficienza',
    lblWatchlistNote: 'Watchlist / Ingresso:',
    lblRisks: 'Rischi:',
    lblTotal: 'Totale',
    lblPcsAt: 'qt. a',
    simTitle: 'Simulazione Prima / Dopo',
    simWeight: 'Peso portafoglio:',
    simTargetWeight: 'Peso obiettivo:',
    simCashAt: 'Liquidità presso',
    guardHighDrag: 'Impatto costi elevato: {drag}% (Limite: {limit}%)',
    guardBelowMin: 'Sotto l\'ordine min. dell\'istituto ({min} {cur})',
    guardEstv: 'Avviso AFC: detenzione di soli {days} giorni (< 6 mesi)',
    guardFx: 'Cambio FX ({base} → {cur}) incluso',
    toastConfirmDisclaimer: 'Conferma prima l\'avviso IA.',
    toastNoBank: 'Crea prima un istituto bancario/broker nell\'albero.',
    toastPaperSaved: '"{name}" salvato nel Paper-Trading Log.',
    errInvalidJson: 'L\'IA Cloud non ha restituito un JSON valido. Riprova.',
    errUnknownAi: 'Errore sconosciuto durante l\'analisi IA.',
    unassignedInst: 'Non assegnato',
    actionLabels: { BUY: 'ACQUISTO', SELL: 'VENDITA', ADD: 'INCREMENTA', TRIM: 'RIDUCI', WATCH_ENTRY: 'MONITORA', HOLD: 'MANTIENI' },
    pickerTitle: 'Scegli destinazione per il titolo Watchlist',
    pickerDesc: 'Seleziona la banca/il broker e la categoria nell\'albero in cui inserire questo titolo.',
    pickerBankLabel: 'Istituto bancario / Broker',
    pickerCatLabel: 'Categoria di destinazione',
    pickerNewCatOption: '+ Crea nuova categoria...',
    pickerNewCatLabel: 'Nome della nuova categoria',
    pickerNewCatPlaceholder: 'es. Watchlist o Deposito',
    pickerCancel: 'Annulla',
    pickerConfirmWatchlist: 'Aggiungi a Watchlist',
    pickerConfirmBook: 'Crea & apri registrazione'
  }
};

// Standard-Gebührenprofil ermitteln, falls ein Bank-Knoten noch kein tradingProfile besitzt
const resolveBankTradingProfile = (bank, baseCurrency = 'CHF') => {
  const bankAssets = getAllAssets([bank]).filter(a => !a.isArchived);
  const hasOnlyReadOnly = bankAssets.length > 0 && bankAssets.every(a => READONLY_CLASSES.includes(a.assetClass));
  const existing = bank?.tradingProfile;
  if (existing && typeof existing === 'object') {
    return {
      instituteType: existing.instituteType || (hasOnlyReadOnly ? 'pension_readonly' : 'bank'),
      tradingAllowed: existing.instituteType === 'pension_readonly' ? false : (existing.tradingAllowed !== false),
      feeCurrency: existing.feeCurrency || baseCurrency,
      minFee: Number(existing.minFee ?? (existing.instituteType === 'broker' ? 2 : 45)),
      feePercent: Number(existing.feePercent ?? (existing.instituteType === 'broker' ? 0.1 : 0.4)),
      maxFee: Number(existing.maxFee ?? (existing.instituteType === 'broker' ? 15 : 250)),
      stampDutyCH: existing.stampDutyCH !== undefined ? Boolean(existing.stampDutyCH) : (existing.instituteType !== 'broker'),
      fxSpreadPercent: Number(existing.fxSpreadPercent ?? (existing.instituteType === 'broker' ? 0.2 : 1.25)),
      minOrderVolume: Number(existing.minOrderVolume ?? (existing.instituteType === 'broker' ? 500 : 4500)),
      notes: existing.notes || '',
      isDefault: false
    };
  }
  const lowerName = String(bank?.name || '').toLowerCase();
  const looksLikeBroker = /(broker|degiro|ibkr|interactive|swissquote|saxo|trade|neon|yuh|etoro|crypto|vault)/i.test(lowerName);
  if (hasOnlyReadOnly) {
    return {
      instituteType: 'pension_readonly', tradingAllowed: false, feeCurrency: baseCurrency,
      minFee: 0, feePercent: 0, maxFee: 0, stampDutyCH: false, fxSpreadPercent: 0, minOrderVolume: 0,
      notes: '', isDefault: true
    };
  }
  if (looksLikeBroker) {
    return {
      instituteType: 'broker', tradingAllowed: true, feeCurrency: baseCurrency,
      minFee: 3, feePercent: 0.10, maxFee: 15, stampDutyCH: false, fxSpreadPercent: 0.25, minOrderVolume: 500,
      notes: '', isDefault: true
    };
  }
  return {
    instituteType: 'bank', tradingAllowed: true, feeCurrency: baseCurrency,
    minFee: 45, feePercent: 0.40, maxFee: 250, stampDutyCH: true, fxSpreadPercent: 1.25, minOrderVolume: 4500,
    notes: '', isDefault: true
  };
};

// Deterministische Gebührenberechnung (Courtage + CH Stempelsteuer + FX-Spread)
const calculateOrderCosts = (profile, orderVolumeBase, isSwissSecurity, needsFxConversion) => {
  const vol = Math.max(0, Number(orderVolumeBase) || 0);
  if (vol <= 0 || !profile || !profile.tradingAllowed) {
    return { brokerage: 0, stampDuty: 0, fxCost: 0, totalCost: 0, feeDragPct: 0, roundTripBreakEvenPct: 0, belowMinOrder: false };
  }
  const rawPctFee = vol * (Number(profile.feePercent || 0) / 100);
  const minF = Number(profile.minFee || 0);
  const maxF = Number(profile.maxFee || 0);
  let brokerage = Math.max(minF, rawPctFee);
  if (maxF > 0) brokerage = Math.min(maxF, brokerage);

  const stampRate = profile.stampDutyCH ? (isSwissSecurity ? 0.00075 : 0.0015) : 0;
  const stampDuty = vol * stampRate;
  const fxCost = needsFxConversion ? vol * (Number(profile.fxSpreadPercent || 0) / 100) : 0;
  const totalCost = brokerage + stampDuty + fxCost;
  const feeDragPct = (totalCost / vol) * 100;
  const roundTripBreakEvenPct = feeDragPct * 2;
  const belowMinOrder = Number(profile.minOrderVolume || 0) > 0 && vol < Number(profile.minOrderVolume);

  return {
    brokerage: Number(brokerage.toFixed(2)),
    stampDuty: Number(stampDuty.toFixed(2)),
    fxCost: Number(fxCost.toFixed(2)),
    totalCost: Number(totalCost.toFixed(2)),
    feeDragPct: Number(feeDragPct.toFixed(2)),
    roundTripBreakEvenPct: Number(roundTripBreakEvenPct.toFixed(2)),
    belowMinOrder
  };
};

// Technische Indikatoren aus EODHD-Tageskursen berechnen (deterministisch)
const computeTechnicalsFromEod = (rows) => {
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const valid = rows
    .filter(r => r && Number(r.adjusted_close || r.close) > 0)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (valid.length === 0) return null;

  const closes = valid.map(r => Number(r.close || r.adjusted_close));
  const last = valid[valid.length - 1];
  const lastPrice = Number(last.close || last.adjusted_close);
  const n = closes.length;

  const avgSlice = (len) => {
    if (n < len) return null;
    const sub = closes.slice(n - len);
    return Number((sub.reduce((s, v) => s + v, 0) / len).toFixed(2));
  };
  const pctFromOffset = (offset) => {
    const idx = Math.max(0, n - 1 - offset);
    const base = closes[idx];
    return base > 0 ? Number((((lastPrice - base) / base) * 100).toFixed(2)) : null;
  };

  const sma50 = avgSlice(50);
  const sma200 = avgSlice(200);
  const high52w = Number(Math.max(...closes).toFixed(2));
  const low52w = Number(Math.min(...closes).toFixed(2));
  const drawdownFromHighPct = high52w > 0 ? Number((((lastPrice - high52w) / high52w) * 100).toFixed(2)) : 0;

  // RSI 14
  let rsi14 = null;
  if (n >= 15) {
    let gains = 0, losses = 0;
    for (let i = n - 14; i < n; i++) {
      const diff = closes[i] - closes[i - 1];
      if (diff >= 0) gains += diff;
      else losses += Math.abs(diff);
    }
    const avgG = gains / 14;
    const avgL = losses / 14;
    rsi14 = avgL === 0 ? 100 : Number((100 - (100 / (1 + avgG / avgL))).toFixed(1));
  }

  // Annualisierte Volatilität (letzte ~60 Handelstage)
  let volPct = null;
  if (n >= 22) {
    const look = Math.min(60, n - 1);
    const rets = [];
    for (let i = n - look; i < n; i++) {
      if (closes[i - 1] > 0) rets.push((closes[i] - closes[i - 1]) / closes[i - 1]);
    }
    if (rets.length > 5) {
      const mean = rets.reduce((s, r) => s + r, 0) / rets.length;
      const variance = rets.reduce((s, r) => s + Math.pow(r - mean, 2), 0) / rets.length;
      volPct = Number((Math.sqrt(variance) * Math.sqrt(252) * 100).toFixed(1));
    }
  }

  return {
    lastPrice: Number(lastPrice.toFixed(4)),
    lastDate: last.date,
    perf1M: pctFromOffset(21),
    perf3M: pctFromOffset(63),
    perf12M: pctFromOffset(250),
    sma50,
    sma200,
    distSma200Pct: sma200 ? Number((((lastPrice - sma200) / sma200) * 100).toFixed(2)) : null,
    high52w,
    low52w,
    drawdownFromHighPct,
    rsi14,
    volatilityPct: volPct
  };
};

// Robustes JSON-Parsing aus Cloud-LLM-Antwort
const extractJsonObject = (rawText) => {
  if (!rawText || typeof rawText !== 'string') return null;
  const cleaned = rawText.trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidates = [];
  if (fenceMatch && fenceMatch[1]) candidates.push(fenceMatch[1].trim());
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(cleaned.substring(firstBrace, lastBrace + 1));
  }
  candidates.push(cleaned);

  for (const cand of candidates) {
    try {
      const parsed = JSON.parse(cand);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch (e) {}
  }
  return null;
};

const TradingAgentDashboard = ({ data, fCur, t, setModalObj, setSelectedNode, setActiveReport, setViewMode, updateTreeData, showToast }) => {
  const lang = (typeof window !== 'undefined' && window.__finbundleLang) || data?.settings?.language || 'de';
  const L = AGENT_I18N[lang] || AGENT_I18N.de;
  const baseCurrency = data?.settings?.baseCurrency || 'CHF';
  const todayStr = new Date().toISOString().split('T')[0];

  const [activeSubTab, setActiveSubTab] = useState('analyzer'); // 'analyzer' | 'watchlist' | 'paperlog'
  const [mandate, setMandate] = useState(data?.settings?.tradingAgentDefaults?.mandate || 'optimize');
  const [riskProfile, setRiskProfile] = useState(data?.settings?.tradingAgentDefaults?.riskProfile || 'balanced');
  const [horizon, setHorizon] = useState('long');
  const [extraBudget, setExtraBudget] = useState('');
  const [maxFeeDragPct, setMaxFeeDragPct] = useState(Number(data?.settings?.tradingAgentDefaults?.maxFeeDragPct ?? 1.25));
  const [estvGuard, setEstvGuard] = useState(data?.settings?.tradingAgentDefaults?.estvGuard !== false);
  const [includeWatchlist, setIncludeWatchlist] = useState(true);
  const [allowOpenMarket, setAllowOpenMarket] = useState(true);
  const [customDirective, setCustomDirective] = useState('');
  const [geminiThinkingLevel, setGeminiThinkingLevel] = useState('MEDIUM');
  const [disclaimerAccepted, setDisclaimerAccepted] = useState(Boolean(data?.settings?.tradingAgentDisclaimerAcceptedAt));

  // Externe Watchlist-Kandidaten (Titel ausserhalb des Baums)
  const [newExtTicker, setNewExtTicker] = useState('');
  const [newExtName, setNewExtName] = useState('');
  const [newExtCurrency, setNewExtCurrency] = useState('USD');
  const [excludedWatchIds, setExcludedWatchIds] = useState(() => new Set());

  // Marktdaten & Analyse-Status
  const [marketDataMap, setMarketDataMap] = useState({});
  const [marketDataUpdatedAt, setMarketDataUpdatedAt] = useState(null);
  const [isSyncingMarket, setIsSyncingMarket] = useState(false);
  const [syncProgressText, setSyncProgressText] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [analysisMeta, setAnalysisMeta] = useState(null);
  const [analysisError, setAnalysisError] = useState(null);
  const [simulatedCardIdx, setSimulatedCardIdx] = useState(null);
  const [watchlistPicker, setWatchlistPicker] = useState(null);

  // Verfügbare Cloud-KI-Modelle (nur Cloud wie gewünscht)
  const cloudModels = useMemo(() => {
    const keys = data?.settings?.aiApiKeys || {};
    const list = [];
    if (keys.gemini) {
      [
        { id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash (Cloud)', provider: 'gemini' },
        { id: 'gemini-helium', name: 'Gemini Helium (Cloud)', provider: 'gemini' },
        { id: 'gemini-4-argon', name: 'Gemini 4 Argon (Cloud)', provider: 'gemini' },
        { id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen (Cloud)', provider: 'gemini' },
        { id: 'gemini-4-neon', name: 'Gemini 4 Neon (Cloud)', provider: 'gemini' },
        { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite (Cloud)', provider: 'gemini' }
      ].forEach(m => list.push(m));
    }
    if (keys.openai) {
      [
        { id: 'gpt-6.2-sol', name: 'GPT-6.2 Sol (Cloud)', provider: 'openai' },
        { id: 'gpt-6.1-terra', name: 'GPT-6.1 Terra (Cloud)', provider: 'openai' },
        { id: 'gpt-6-luna', name: 'GPT-6 Luna (Cloud)', provider: 'openai' },
        { id: 'gpt-6.3-astra', name: 'GPT-6.3 Astra (Cloud)', provider: 'openai' }
      ].forEach(m => list.push(m));
    }
    if (keys.anthropic) {
      [
        { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5 (Cloud)', provider: 'anthropic' },
        { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5 (Cloud)', provider: 'anthropic' },
        { id: 'claude-opus-5-5', name: 'Claude Opus 5.5 (Cloud)', provider: 'anthropic' },
        { id: 'claude-fable-5-2', name: 'Claude Fable 5.2 (Cloud)', provider: 'anthropic' }
      ].forEach(m => list.push(m));
    }
    return list;
  }, [data?.settings?.aiApiKeys]);

  const [selectedModel, setSelectedModel] = useState(() => cloudModels[0]?.id || '');
  useEffect(() => {
    if (cloudModels.length > 0 && !cloudModels.some(m => m.id === selectedModel)) {
      setSelectedModel(cloudModels[0].id);
    }
  }, [cloudModels, selectedModel]);

  const activeModelObj = cloudModels.find(m => m.id === selectedModel) || null;
  const eodhdKey = data?.settings?.finApiKeys?.eodhd || '';

  // --- PORTFOLIO, INSTITUTE, WATCHLIST & EXTERNE KANDIDATEN ANALYSIEREN ---
  const portfolioSnapshot = useMemo(() => {
    const banks = (data?.banks || []).filter(b => !b.isArchived);
    const allAssetsFlat = getAllAssets(banks).filter(a => !a.isArchived);

    const institutes = [];
    const depotPositions = [];
    const treeWatchlistItems = [];
    let totalActiveNetWorth = 0;

    banks.forEach((bank, bIdx) => {
      const bankAssets = getAllAssets([bank]).filter(a => !a.isArchived);
      const profile = resolveBankTradingProfile(bank, baseCurrency);
      const instCode = `INST_${bIdx + 1}`;
      const cashByCurrency = {};
      let cashTotalBase = 0;

      bankAssets.forEach(asset => {
        const valBase = asset.isWatchlist ? 0 : (getAssetValueAtDate(asset, todayStr, allAssetsFlat, baseCurrency) || 0);
        const valRaw = asset.isWatchlist ? 0 : (getAssetRawValueAtDate(asset, todayStr) || 0);
        if (!asset.isWatchlist && valBase > 0) totalActiveNetWorth += valBase;

        if (asset.assetClass === 'cash' && !asset.isWatchlist) {
          const cur = asset.currency || baseCurrency;
          cashByCurrency[cur] = (cashByCurrency[cur] || 0) + valRaw;
          cashTotalBase += valBase;
        }

        const isTradable = TRADABLE_CLASSES.includes(asset.assetClass);
        if (!isTradable) return;

        // Stückzahl & Einstand / letzte Kaufbuchung für Haltedauer berechnen
        let shares = 0;
        let buyCostRaw = 0;
        let lastBuyDate = null;
        const sortedB = [...(asset.bookings || [])]
          .filter(b => !b._isAutoValuation)
          .sort((a, b) => String(a.date).localeCompare(String(b.date)));

        sortedB.forEach(b => {
          if (b.type === 'Split') {
            const ratio = Number(b.splitRatio) || ((Number(b.splitTo) || 1) / (Number(b.splitFrom) || 1)) || 1;
            if (ratio > 0) shares *= ratio;
          } else if (['Kauf', 'Einzahlung'].includes(b.type)) {
            if (Number(b.shares) > 0) shares += Number(b.shares);
            buyCostRaw += Number(b.amount || 0);
            lastBuyDate = b.date;
          } else if (['Verkauf', 'Auszahlung'].includes(b.type)) {
            if (Number(b.shares) > 0 && shares > 0) {
              const ratioSold = Math.min(1, Number(b.shares) / shares);
              shares = Math.max(0, shares - Number(b.shares));
              buyCostRaw = Math.max(0, buyCostRaw * (1 - ratioSold));
            }
          }
        });

        const priceLocal = getAssetPriceAtDate(asset, todayStr) || Number(asset.price || 0);
        const holdingDays = lastBuyDate ? Math.floor((Date.now() - new Date(lastBuyDate).getTime()) / (1000 * 60 * 60 * 24)) : null;

        const entry = {
          id: asset.id,
          name: asset.name,
          ticker: (asset.ticker || '').trim().toUpperCase(),
          isin: (asset.isin || '').trim().toUpperCase(),
          assetClass: asset.assetClass,
          currency: asset.currency || baseCurrency,
          exchangeRate: Number(asset.exchangeRate || 1),
          bankId: bank.id,
          bankName: bank.name,
          instCode,
          shares: Number(shares.toFixed(6)),
          priceLocal: Number(priceLocal),
          valRaw: Number(valRaw.toFixed(2)),
          valBase: Number(valBase.toFixed(2)),
          avgBuyPrice: shares > 0 && buyCostRaw > 0 ? Number((buyCostRaw / shares).toFixed(2)) : null,
          unrealizedPct: buyCostRaw > 0 && valRaw > 0 ? Number((((valRaw - buyCostRaw) / buyCostRaw) * 100).toFixed(2)) : null,
          targetWeight: Number(asset.targetWeight || 0),
          ter: Number(asset.ter || 0),
          forwardYield: Number(asset.forwardYield || 0),
          payoutMonths: asset.payoutMonths || '',
          alertLow: asset.alertLow ? Number(asset.alertLow) : null,
          alertHigh: asset.alertHigh ? Number(asset.alertHigh) : null,
          tags: asset.tags || '',
          holdingDays,
          isWatchlist: Boolean(asset.isWatchlist),
          sourceKind: asset.isWatchlist ? 'watchlist' : (shares <= 0 && Math.abs(valBase) < 1 ? 'zero_shares' : 'depot')
        };

        if (entry.sourceKind === 'depot') {
          depotPositions.push(entry);
        } else {
          treeWatchlistItems.push(entry);
        }
      });

      institutes.push({
        bankId: bank.id,
        bankName: bank.name,
        instCode,
        profile,
        cashByCurrency,
        cashTotalBase: Number(cashTotalBase.toFixed(2))
      });
    });

    // Gewichtung % nachreichen
    depotPositions.forEach(p => {
      p.currentWeightPct = totalActiveNetWorth > 0 ? Number(((p.valBase / totalActiveNetWorth) * 100).toFixed(2)) : 0;
    });

    const externalWatchlistRaw = Array.isArray(data?.settings?.tradingAgentWatchlist)
      ? data.settings.tradingAgentWatchlist
      : [];

    // Strikte Deduplizierung: Titel, die bereits im Strukturbaum (Watchlist oder Depot) existieren, nicht doppelt anzeigen
    const existingTreeTickers = new Set(
      [...treeWatchlistItems, ...depotPositions]
        .map(it => String(it.ticker || '').trim().toUpperCase())
        .filter(Boolean)
    );
    const seenExtTickers = new Set();
    const externalWatchlist = externalWatchlistRaw.filter(ext => {
      const tk = String(ext?.ticker || '').trim().toUpperCase();
      if (!tk) return true;
      if (existingTreeTickers.has(tk) || seenExtTickers.has(tk)) return false;
      seenExtTickers.add(tk);
      return true;
    });

    const allWatchlistCandidates = [
      ...treeWatchlistItems,
      ...externalWatchlist.map(ext => ({
        id: ext.id,
        name: ext.name || ext.ticker,
        ticker: String(ext.ticker || '').trim().toUpperCase(),
        isin: ext.isin || '',
        assetClass: ext.assetClass || 'stock',
        currency: ext.currency || 'USD',
        exchangeRate: 1,
        bankId: null,
        bankName: null,
        instCode: null,
        shares: 0,
        priceLocal: 0,
        valRaw: 0,
        valBase: 0,
        targetWeight: 0,
        ter: 0,
        forwardYield: 0,
        payoutMonths: '',
        tags: ext.notes || '#Extern',
        holdingDays: null,
        isWatchlist: true,
        sourceKind: 'external'
      }))
    ];

    const tradableInstitutes = institutes.filter(i => i.profile.tradingAllowed);
    const cheapestBroker = [...tradableInstitutes].sort((a, b) => a.profile.minFee - b.profile.minFee)[0] || null;

    return {
      institutes,
      tradableInstitutes,
      cheapestBroker,
      depotPositions,
      treeWatchlistItems,
      externalWatchlist,
      allWatchlistCandidates,
      totalActiveNetWorth: Number(totalActiveNetWorth.toFixed(2))
    };
  }, [data?.banks, data?.settings?.tradingAgentWatchlist, baseCurrency, todayStr]);

  // --- EODHD MARKTDATEN FÜR DEPOT + WATCHLIST + EXTERNE KANDIDATEN ABRUFEN ---
  const fetchEodhdMarketData = useCallback(async (extraTickers = []) => {
    if (!eodhdKey) {
      if (showToast) showToast(L.noEodhdWarn, 'warning');
      return {};
    }
    const tickersSet = new Set();
    portfolioSnapshot.depotPositions.forEach(p => { if (p.ticker) tickersSet.add(p.ticker); });
    if (includeWatchlist) {
      portfolioSnapshot.allWatchlistCandidates
        .filter(w => !excludedWatchIds.has(w.id) && w.ticker)
        .forEach(w => tickersSet.add(w.ticker));
    }
    extraTickers.forEach(tk => { if (tk) tickersSet.add(String(tk).trim().toUpperCase()); });

    const tickerList = Array.from(tickersSet);
    if (tickerList.length === 0) {
      if (showToast) showToast('Keine Ticker (z.B. O.US, NESN.SW, MSFT.US) zum Abrufen gefunden.', 'info');
      return {};
    }

    setIsSyncingMarket(true);
    const fromDate = new Date();
    fromDate.setFullYear(fromDate.getFullYear() - 1);
    const fromStr = fromDate.toISOString().split('T')[0];

    const nextMap = { ...marketDataMap };
    let okCount = 0;

    for (let i = 0; i < tickerList.length; i++) {
      const tk = tickerList[i];
      setSyncProgressText(`${i + 1}/${tickerList.length}: ${tk}`);
      try {
        const eodUrl = `https://eodhd.com/api/eod/${encodeURIComponent(tk)}?from=${fromStr}&api_token=${encodeURIComponent(eodhdKey)}&fmt=json`;
        const res = await fetch(eodUrl);
        if (res.ok) {
          const rows = await res.json();
          const tech = computeTechnicalsFromEod(rows);
          if (tech) {
            nextMap[tk] = { ...nextMap[tk], ...tech, ticker: tk, fetchedAt: new Date().toISOString() };
            okCount++;
          }
        }
        // Optional Fundamentals (falls EODHD-Plan unterstützt)
        try {
          const fundUrl = `https://eodhd.com/api/fundamentals/${encodeURIComponent(tk)}?api_token=${encodeURIComponent(eodhdKey)}&fmt=json&filter=General,Highlights`;
          const fRes = await fetch(fundUrl);
          if (fRes.ok) {
            const fJson = await fRes.json();
            const hl = fJson?.Highlights || {};
            const gen = fJson?.General || {};
            if (nextMap[tk]) {
              nextMap[tk] = {
                ...nextMap[tk],
                sector: gen.Sector || nextMap[tk].sector || '',
                peRatio: hl.PERatio ? Number(Number(hl.PERatio).toFixed(1)) : null,
                dividendYieldPct: hl.DividendYield ? Number((Number(hl.DividendYield) * 100).toFixed(2)) : null,
                marketCapB: hl.MarketCapitalization ? Number((Number(hl.MarketCapitalization) / 1e9).toFixed(1)) : null
              };
            }
          }
        } catch (fe) {}
      } catch (err) {
        console.warn(`[TradingAgent] EODHD Fehler für ${tk}:`, err);
      }
    }

    setMarketDataMap(nextMap);
    setMarketDataUpdatedAt(new Date());
    setIsSyncingMarket(false);
    setSyncProgressText('');
    if (showToast) showToast(`EODHD: ${okCount}/${tickerList.length} Titel (Depot & Watchlist) aktualisiert.`, okCount > 0 ? 'success' : 'warning');
    return nextMap;
  }, [eodhdKey, portfolioSnapshot, includeWatchlist, excludedWatchIds, marketDataMap, showToast, L.noEodhdWarn]);

  // --- EXTERNE WATCHLIST VERWALTEN (DUPLIKATFREI) ---
  const handleAddExternalCandidate = () => {
    const tk = newExtTicker.trim().toUpperCase();
    if (!tk) return;
    const current = Array.isArray(data?.settings?.tradingAgentWatchlist) ? data.settings.tradingAgentWatchlist : [];
    const existsInTree = [...portfolioSnapshot.depotPositions, ...portfolioSnapshot.treeWatchlistItems]
      .some(x => String(x.ticker || '').trim().toUpperCase() === tk);
    if (existsInTree || current.some(x => String(x.ticker || '').trim().toUpperCase() === tk)) {
      if (showToast) showToast(`${tk} ${L.wlAlreadyTracked}`, 'info');
      return;
    }
    const nextItem = {
      id: 'ext_wl_' + generateId(),
      ticker: tk,
      name: newExtName.trim() || tk,
      currency: newExtCurrency || 'USD',
      assetClass: tk.includes('-USD.CC') ? 'crypto' : 'stock',
      addedAt: new Date().toISOString()
    };
    updateTreeData({
      settings: {
        ...(data.settings || {}),
        tradingAgentWatchlist: [...current, nextItem]
      }
    });
    setNewExtTicker('');
    setNewExtName('');
    if (showToast) showToast(`${tk} — ${L.addExternalBtn}`, 'success');
  };

  const handleRemoveExternalCandidate = (extId) => {
    const current = Array.isArray(data?.settings?.tradingAgentWatchlist) ? data.settings.tradingAgentWatchlist : [];
    updateTreeData({
      settings: {
        ...(data.settings || {}),
        tradingAgentWatchlist: current.filter(x => x.id !== extId)
      }
    });
  };

  // Öffnet den Ziel-Auswahldialog, damit der Benutzer frei Bank & Kategorie für den Watchlist-Titel wählt
  const openWatchlistTargetPicker = (rec, openBookingAfter = false) => {
    const cleanTicker = String(rec.ticker || '').trim().toUpperCase();
    const cleanName = String(rec.assetName || rec.name || cleanTicker).trim();
    const currentExt = Array.isArray(data?.settings?.tradingAgentWatchlist) ? data.settings.tradingAgentWatchlist : [];
    const cleanedExt = currentExt.filter(x => {
      const xTk = String(x?.ticker || '').trim().toUpperCase();
      if (rec.extId && x.id === rec.extId) return false;
      if (cleanTicker && xTk === cleanTicker) return false;
      return true;
    });

    const allTreeAssets = getAllAssets(data?.banks || []).filter(a => !a.isArchived);
    const existingAsset = cleanTicker
      ? allTreeAssets.find(a => String(a.ticker || '').trim().toUpperCase() === cleanTicker)
      : allTreeAssets.find(a => String(a.name || '').trim().toLowerCase() === cleanName.toLowerCase());

    if (existingAsset) {
      if (cleanedExt.length !== currentExt.length) {
        updateTreeData({
          settings: {
            ...(data.settings || {}),
            tradingAgentWatchlist: cleanedExt
          }
        });
      }
      if (openBookingAfter) {
        openBookingModalForAsset(existingAsset, rec);
      } else if (showToast) {
        showToast(`${existingAsset.name} (${cleanTicker || existingAsset.ticker || ''}) ${L.wlAlreadyTracked}`, 'info');
      }
      return;
    }

    const activeBanks = (data?.banks || []).filter(b => b && !b.isArchived);
    if (activeBanks.length === 0) {
      if (showToast) showToast(L.toastNoBank, 'warning');
      return;
    }

    const preferredBank =
      activeBanks.find(b => b.id === rec._resolvedBankId) ||
      activeBanks.find(b => rec.bankName && b.name === rec.bankName) ||
      activeBanks[0];

    const cats = collectCategoriesInBank(preferredBank);
    const preferredCat = cats.find(c => /watch|aktie|stock|depot|wertschr/i.test(c.name || '')) || cats[0];

    setWatchlistPicker({
      rec,
      openBookingAfter,
      bankId: preferredBank.id,
      categoryId: preferredCat ? preferredCat.id : '__NEW__',
      newCategoryName: 'Watchlist'
    });
  };

  // Legt den Watchlist-Titel in der vom Benutzer gewählten Bank & Kategorie an
  const handleConfirmWatchlistPicker = () => {
    if (!watchlistPicker) return;
    const { rec, openBookingAfter, bankId, categoryId, newCategoryName } = watchlistPicker;
    const cleanTicker = String(rec.ticker || '').trim().toUpperCase();
    const cleanName = String(rec.assetName || rec.name || cleanTicker).trim();
    const currentExt = Array.isArray(data?.settings?.tradingAgentWatchlist) ? data.settings.tradingAgentWatchlist : [];
    const cleanedExt = currentExt.filter(x => {
      const xTk = String(x?.ticker || '').trim().toUpperCase();
      if (rec.extId && x.id === rec.extId) return false;
      if (cleanTicker && xTk === cleanTicker) return false;
      return true;
    });

    const banksCopy = JSON.parse(JSON.stringify(data?.banks || []));
    const bankObj = banksCopy.find(b => b.id === bankId);
    if (!bankObj) {
      setWatchlistPicker(null);
      return;
    }
    if (!bankObj.children) bankObj.children = [];

    let targetCat = null;
    if (categoryId && categoryId !== '__NEW__') {
      targetCat = findCategoryByIdRecursive(bankObj.children, categoryId);
    }
    if (!targetCat) {
      const catTitle = String(newCategoryName || '').trim() || 'Watchlist';
      targetCat = { id: generateId(), name: catTitle, type: 'category', isArchived: false, children: [] };
      bankObj.children.push(targetCat);
    }
    if (!targetCat.children) targetCat.children = [];

    const newAsset = {
      id: generateId(),
      name: cleanName || cleanTicker,
      type: 'asset',
      assetClass: rec.assetClass || (cleanTicker.includes('-USD.CC') ? 'crypto' : 'stock'),
      currency: rec.currency || baseCurrency,
      exchangeRate: (rec.currency || baseCurrency) === baseCurrency ? 1 : (rec.currency === 'USD' ? 0.885 : (rec.currency === 'EUR' ? 0.935 : (rec.currency === 'GBP' ? 1.125 : 1))),
      ticker: cleanTicker,
      price: Number(rec.referencePrice || 0),
      isLiquid: false,
      isArchived: false,
      isWatchlist: true,
      tags: '#Watchlist #TradingAgent',
      balances: [],
      bookings: []
    };

    targetCat.children.push(newAsset);

    updateTreeData({
      banks: banksCopy,
      settings: {
        ...(data.settings || {}),
        tradingAgentWatchlist: cleanedExt
      }
    });

    setWatchlistPicker(null);
    if (showToast) showToast(`${newAsset.name} (${newAsset.ticker}) ${L.wlMovedToTree} (${bankObj.name} › ${targetCat.name})`, 'success');
    if (openBookingAfter) {
      openBookingModalForAsset(newAsset, rec);
    }
  };

  // --- CLOUD-KI-ANALYSE STARTEN (PRIVACY-SHIELDED + GEHÄRTETE CLOUD-APIs) ---
  const handleRunAnalysis = async () => {
    if (!disclaimerAccepted) {
      if (showToast) showToast(L.toastConfirmDisclaimer, 'warning');
      return;
    }
    if (!activeModelObj) {
      if (showToast) showToast(L.noCloudKeyTitle, 'error');
      return;
    }

    // Disclaimer-Zeitstempel speichern
    if (!data?.settings?.tradingAgentDisclaimerAcceptedAt && updateTreeData) {
      updateTreeData({
        settings: {
          ...(data.settings || {}),
          tradingAgentDisclaimerAcceptedAt: new Date().toISOString()
        }
      });
    }

    setIsAnalyzing(true);
    setAnalysisError(null);
    setSimulatedCardIdx(null);

    try {
      // 1. Falls EODHD-Key vorhanden und noch keine Marktdaten im Cache, automatisch laden
      let activeMarketMap = marketDataMap;
      if (eodhdKey && Object.keys(marketDataMap).length === 0) {
        activeMarketMap = await fetchEodhdMarketData();
      }

      // 2. Anonymisierte Payload zusammenstellen (Privacy Shield: keine echten Banknamen, keine IBANs)
      const instCodeToBank = {};
      const anonymizedInstitutes = portfolioSnapshot.institutes.map(inst => {
        instCodeToBank[inst.instCode] = inst;
        return {
          instCode: inst.instCode,
          instituteType: inst.profile.instituteType,
          tradingAllowed: inst.profile.tradingAllowed,
          fees: {
            feeCurrency: inst.profile.feeCurrency,
            minFee: inst.profile.minFee,
            feePercent: inst.profile.feePercent,
            maxFee: inst.profile.maxFee,
            stampDutyCH: inst.profile.stampDutyCH,
            fxSpreadPercent: inst.profile.fxSpreadPercent,
            minOrderVolume: inst.profile.minOrderVolume
          },
          availableCashByCurrency: inst.cashByCurrency,
          availableCashTotalBase: inst.cashTotalBase
        };
      });

      const enrichItem = (item) => {
        const md = item.ticker ? activeMarketMap[item.ticker] : null;
        return {
          assetId: item.id,
          name: item.name,
          ticker: item.ticker || null,
          isin: item.isin || null,
          assetClass: item.assetClass,
          currency: item.currency,
          instCode: item.instCode,
          sourceKind: item.sourceKind,
          shares: item.shares,
          currentPrice: md?.lastPrice || item.priceLocal || null,
          valueInBase: item.valBase,
          currentWeightPct: item.currentWeightPct || 0,
          targetWeightPct: item.targetWeight || null,
          unrealizedPct: item.unrealizedPct,
          holdingDays: item.holdingDays,
          ter: item.ter || null,
          forwardYieldPct: md?.dividendYieldPct || item.forwardYield || null,
          payoutMonths: item.payoutMonths || null,
          alertLow: item.alertLow,
          alertHigh: item.alertHigh,
          marketIndicators: md ? {
            lastDate: md.lastDate,
            perf1M: md.perf1M,
            perf3M: md.perf3M,
            perf12M: md.perf12M,
            sma50: md.sma50,
            sma200: md.sma200,
            distSma200Pct: md.distSma200Pct,
            drawdownFrom52wHighPct: md.drawdownFromHighPct,
            rsi14: md.rsi14,
            volatilityPct: md.volatilityPct,
            peRatio: md.peRatio || null,
            sector: md.sector || null
          } : null
        };
      };

      const depotPayload = portfolioSnapshot.depotPositions.map(enrichItem);
      const watchlistPayload = includeWatchlist
        ? portfolioSnapshot.allWatchlistCandidates
            .filter(w => !excludedWatchIds.has(w.id))
            .map(enrichItem)
        : [];

      const targetRespLang = detectPromptLanguage(customDirective, lang);
      const langFullNameMap = { de: 'Deutsch (German)', en: 'English', fr: 'Français (French)', it: 'Italiano (Italian)' };
      const targetLangFull = langFullNameMap[targetRespLang] || 'Deutsch (German)';

      const mandateDescriptionsByLang = {
        de: {
          optimize: 'Portfolio-Optimierung & Rebalancing: Zielgewichte angleichen, Klumpenrisiken abbauen, TER senken, Cash-Drag minimieren.',
          max_return: 'Maximaler langfristiger Gewinn / Wachstum: Renditestarke Chancen im Depot, auf der Watchlist und ggf. im Markt identifizieren (explizit Risiken & Volatilität benennen!).',
          dividends: 'Dividenden- & Cashflow-Ausbau: Schwache Auszahlungsmonate schliessen, nachhaltige Dividendenrenditen inkl. Quellensteuer-Effizienz stärken.',
          watchlist_entry: 'Watchlist- & Neueinstiegs-Fokus: Primär die Titel aus der Watchlist / 0-Stück-Positionen / externen Kandidaten auf attraktive Einstiegschancen (Technik, Bewertung, Gebühren) prüfen.',
          defensive: 'Kapitalschutz & Risikoabbau: Volatilität senken, Liquiditätspuffer und bevorstehende Cash-Szenarien absichern.'
        },
        en: {
          optimize: 'Portfolio Optimization & Rebalancing: Align target weights, reduce concentration risks, lower TER, minimize cash drag.',
          max_return: 'Maximum Long-Term Return / Growth: Identify high-return opportunities across holdings, watchlist, and optionally open market (explicitly name risks & volatility!).',
          dividends: 'Dividend & Cashflow Growth: Fill weak payout months and strengthen sustainable dividend yields including withholding-tax efficiency.',
          watchlist_entry: 'Watchlist & New Entry Focus: Primarily evaluate watchlist, 0-share, and external candidates for attractive entry points (technicals, valuation, fees).',
          defensive: 'Capital Preservation & De-Risking: Reduce volatility and protect liquidity buffers and upcoming cash scenarios.'
        },
        fr: {
          optimize: 'Optimisation & rééquilibrage du portefeuille : aligner les poids cibles, réduire les concentrations, abaisser le TER et minimiser le cash-drag.',
          max_return: 'Rendement maximal à long terme / Croissance : identifier des opportunités porteuses dans le dépôt, la Watchlist et éventuellement le marché (mentionner explicitement risques & volatilité).',
          dividends: 'Développement dividendes & cashflow : combler les mois faibles et renforcer des rendements durables y compris l\'efficience fiscale.',
          watchlist_entry: 'Focus Watchlist & nouvelles entrées : évaluer prioritairement les titres de la Watchlist / 0 part / candidats externes pour des points d\'entrée attractifs.',
          defensive: 'Protection du capital & réduction du risque : abaisser la volatilité et sécuriser les réserves de liquidités.'
        },
        it: {
          optimize: 'Ottimizzazione & ribilanciamento portafoglio: allineare i pesi obiettivo, ridurre concentrazioni, abbassare il TER e minimizzare il cash drag.',
          max_return: 'Rendimento massimo / Crescita: identificare opportunità ad alto potenziale in portafoglio, Watchlist ed eventualmente sul mercato (esplicitando rischi e volatilità).',
          dividends: 'Crescita dividendi & cashflow: rafforzare i mesi deboli e rendimenti sostenibili inclusa l\'efficienza fiscale.',
          watchlist_entry: 'Focus Watchlist & nuovi ingressi: valutare prioritariamente i titoli in Watchlist / 0 quote / candidati esterni per punti d\'ingresso interessanti.',
          defensive: 'Protezione del capitale & riduzione del rischio: ridurre la volatilità e proteggere liquidità e scenari futuri.'
        }
      };

      const activeMandateMap = mandateDescriptionsByLang[targetRespLang] || mandateDescriptionsByLang.en;

      const buildLocalizedPrompt = () => {
        if (targetRespLang === 'en') {
          return {
            system: [
              'You are the FinBundle Trading Agent — a strictly fact-based, fee-aware portfolio, watchlist, and trading analyst for private investors (Switzerland / Europe).',
              'CRITICAL RULES:',
              '1. Strictly consider institution fee profiles (instCode)! For expensive house banks (e.g. minFee >= 40), DO NOT propose small trades with high fee drag (> ' + maxFeeDragPct + '%) — prefer low-fee "broker" institutions or recommend accumulating cash / waiting.',
              '2. Institutions with tradingAllowed=false (e.g. Pillar 3a, pension funds, real estate) are strictly READ-ONLY — never propose trades there.',
              '3. Explicitly consider BOTH existing "depotPositions" AND all securities in "watchlistCandidates" (watchlist, 0-share positions, external candidates — titles not yet held in the portfolio).',
              allowOpenMarket
                ? '4. Open market ideas are ALLOWED: You may additionally suggest 1–2 highly liquid, well-known securities (with valid EODHD tickers like VWRL.AS, NESN.SW, AAPL.US, MSFT.US) if they close a genuine portfolio gap (mark with sourceKind: "open_market").'
                : '4. Only propose securities listed in "depotPositions" or "watchlistCandidates".',
              estvGuard
                ? '5. Swiss ESTV Tax Guard ACTIVE: Explicitly warn on sales of positions with holdingDays < 180 (holding period under 6 months -> risk of professional securities trader classification under Swiss Circular No. 36).'
                : '5. ESTV tax guard optionally disabled.',
              '6. NEVER invent prices for securities whose currentPrice is provided in JSON — use those exact figures. If no live quote exists for an open-market suggestion, set referencePrice to null.',
              '7. LANGUAGE RULE (STRICT): Write EVERY single human-readable text field in the JSON ("executiveSummary", "aiCautionNote", "strengths", "risks", "feeEfficiencyNotes", "rationale", "watchlistNote") EXCLUSIVELY in English. Never mix German into English output. Return ONLY a valid JSON object without any markdown prose outside the JSON.',
              '',
              'REQUIRED JSON SCHEMA:',
              '{',
              '  "executiveSummary": "Concise overall assessment (2-4 sentences) in English including fee & watchlist evaluation",',
              '  "aiCautionNote": "Short note on uncertainties / limits of this AI analysis in English",',
              '  "portfolioDiagnosis": {',
              '    "strengths": ["..."],',
              '    "risks": ["..."],',
              '    "feeEfficiencyNotes": ["..."]',
              '  },',
              '  "recommendations": [',
              '    {',
              '      "priority": 1,',
              '      "action": "BUY | SELL | ADD | TRIM | WATCH_ENTRY | HOLD",',
              '      "sourceKind": "depot | watchlist | zero_shares | external | open_market",',
              '      "assetId": "Original assetId or null for open_market",',
              '      "ticker": "EODHD Ticker e.g. MSFT.US",',
              '      "assetName": "Security Name",',
              '      "assetClass": "stock | fund | crypto | managed_fund",',
              '      "currency": "CHF | USD | EUR | GBP",',
              '      "targetInstCode": "INST_1 or INST_2 (always an institution with tradingAllowed=true!)",',
              '      "orderVolumeBase": 5000,',
              '      "referencePrice": 442.5,',
              '      "confidence": "HIGH | MEDIUM | LOW",',
              '      "rationale": "Concrete, data-driven rationale in English referencing mandate, indicators, and institution choice",',
              '      "risks": "Specific risks and counterarguments in English",',
              '      "watchlistNote": "Why this watchlist/entry security is attractive now or should wait (in English, or empty)"',
              '    }',
              '  ]',
              '}'
            ].join('\n'),
            userPrefix: 'Analyze the following anonymized portfolio and watchlist snapshot and generate 3 to 6 prioritized, fee-aware action recommendations as strict JSON (all text strictly in English):',
            retryNote: 'Write all JSON text values independently, concisely, and strictly in English.'
          };
        }
        if (targetRespLang === 'fr') {
          return {
            system: [
              'Tu es le FinBundle Trading Agent — un analyste de portefeuille, de Watchlist et de trading strictement factuel et conscient des frais pour investisseurs privés (Suisse / Europe).',
              'RÈGLES IMPORTANTES :',
              '1. Prends impérativement en compte les profils de frais des établissements (instCode). Pour une banque coûteuse (minFee >= 40), ne propose PAS de petits ordres avec un impact frais > ' + maxFeeDragPct + '% — privilégie un courtier ("broker") ou recommande d\'attendre.',
              '2. Les établissements avec tradingAllowed=false (Pilier 3a, LPP, immobilier) sont en LECTURE SEULE.',
              '3. Analyse à la fois "depotPositions" ET tous les titres dans "watchlistCandidates".',
              allowOpenMarket
                ? '4. Suggestions de marché ouvert AUTORISÉES (1-2 titres liquides avec ticker EODHD valide, sourceKind: "open_market").'
                : '4. Propose uniquement des titres présents dans "depotPositions" ou "watchlistCandidates".',
              estvGuard
                ? '5. Garde fiscale suisse AFC ACTIVE : avertis pour toute vente avec holdingDays < 180 (< 6 mois, Circulaire n° 36).'
                : '5. Garde AFC désactivée.',
              '6. N\'invente AUCUN cours si currentPrice est fourni. Sinon mets referencePrice à null.',
              '7. RÈGLE DE LANGUE (STRICTE) : Rédige TOUS les champs textuels du JSON EXCLUSIVEMENT en français (aucun mélange avec l\'allemand ou l\'anglais). Retourne UNIQUEMENT un objet JSON valide sans prose Markdown externe.',
              '',
              'SCHÉMA JSON ATTENDU : {"executiveSummary":"...","aiCautionNote":"...","portfolioDiagnosis":{"strengths":["..."],"risks":["..."],"feeEfficiencyNotes":["..."]},"recommendations":[{"priority":1,"action":"BUY | SELL | ADD | TRIM | WATCH_ENTRY | HOLD","sourceKind":"depot | watchlist | zero_shares | external | open_market","assetId":null,"ticker":"MSFT.US","assetName":"...","assetClass":"stock | fund | crypto | managed_fund","currency":"CHF | USD | EUR | GBP","targetInstCode":"INST_1","orderVolumeBase":5000,"referencePrice":442.5,"confidence":"HIGH | MEDIUM | LOW","rationale":"...","risks":"...","watchlistNote":"..."}]}'
            ].join('\n'),
            userPrefix: 'Analyse le snapshot anonymisé suivant et génère 3 à 6 recommandations priorisées en JSON strict (tous les textes exclusivement en français) :',
            retryNote: 'Rédige tous les textes du JSON de manière concise et strictement en français.'
          };
        }
        if (targetRespLang === 'it') {
          return {
            system: [
              'Sei il FinBundle Trading Agent — un analista di portafoglio, Watchlist e trading rigorosamente basato sui dati e attento alle commissioni per investitori privati (Svizzera / Europa).',
              'REGOLE IMPORTANTI:',
              '1. Considera obbligatoriamente i profili commissioni degli istituti (instCode). Con banche costose (minFee >= 40), NON proporre piccoli ordini con impatto costi > ' + maxFeeDragPct + '% — preferisci un "broker" economico o attendi.',
              '2. Gli istituti con tradingAllowed=false (Pilastro 3a, CP, immobili) sono in SOLA LETTURA.',
              '3. Considera sia "depotPositions" sia tutti i titoli in "watchlistCandidates".',
              allowOpenMarket
                ? '4. Proposte di mercato aperto CONSENTITE (1-2 titoli liquidi con ticker EODHD valido, sourceKind: "open_market").'
                : '4. Proponi esclusivamente titoli presenti in "depotPositions" o "watchlistCandidates".',
              estvGuard
                ? '5. Guardia fiscale svizzera AFC ATTIVA: avvisa su vendite con holdingDays < 180 (< 6 mesi, Circolare n. 36).'
                : '5. Guardia AFC disattivata.',
              '6. NON inventare prezzi se currentPrice è presente nel JSON; altrimenti imposta referencePrice a null.',
              '7. REGOLA LINGUISTICA (RIGOROSA): Scrivi TUTTI i campi testuali del JSON ESCLUSIVAMENTE in italiano (senza mescolare tedesco o inglese). Restituisci SOLO un oggetto JSON valido senza testo Markdown esterno.',
              '',
              'SCHEMA JSON ATTESO: {"executiveSummary":"...","aiCautionNote":"...","portfolioDiagnosis":{"strengths":["..."],"risks":["..."],"feeEfficiencyNotes":["..."]},"recommendations":[{"priority":1,"action":"BUY | SELL | ADD | TRIM | WATCH_ENTRY | HOLD","sourceKind":"depot | watchlist | zero_shares | external | open_market","assetId":null,"ticker":"MSFT.US","assetName":"...","assetClass":"stock | fund | crypto | managed_fund","currency":"CHF | USD | EUR | GBP","targetInstCode":"INST_1","orderVolumeBase":5000,"referencePrice":442.5,"confidence":"HIGH | MEDIUM | LOW","rationale":"...","risks":"...","watchlistNote":"..."}]}'
            ].join('\n'),
            userPrefix: 'Analizza il seguente snapshot anonimizzato di portafoglio e Watchlist e genera da 3 a 6 raccomandazioni prioritarie in JSON rigoroso (tutti i testi esclusivamente in italiano):',
            retryNote: 'Scrivi tutti i testi del JSON in modo conciso e rigorosamente in italiano.'
          };
        }
        return {
          system: [
            'Du bist der FinBundle Trading Agent — ein streng faktenbasierter, kostenbewusster Portfolio-, Watchlist- und Handelsanalyst für Privatanleger (Schweiz / Europa).',
            'WICHTIGE REGELN:',
            '1. Berücksichtige zwingend die Gebührenprofile der Institute (instCode)! Bei einer teuren Hausbank (z.B. minFee >= 40) schlage KEINE kleinen Trades mit hohem Gebühren-Drag (> ' + maxFeeDragPct + '%) vor — nutze bevorzugt Institute vom Typ "broker" mit kleiner Courtage oder empfiehl Cashflow-Aufstockung/Warten.',
            '2. Institute mit tradingAllowed=false (z.B. Säule 3a, Pensionskasse, Immobilien) sind strikt READ-ONLY — niemals dort Trades vorschlagen.',
            '3. Berücksichtige ausdrücklich SOWOHL die bestehenden Depotpositionen ALS AUCH alle Positionen in "watchlistCandidates" (Watchlist, 0-Stück-Positionen, externe Kandidaten — also Titel, die sich noch NICHT im Depot befinden)!',
            allowOpenMarket
              ? '4. Offene Marktvorschläge sind ERLAUBT: Du darfst zusätzlich 1-2 sehr liquide, bekannte Titel (mit korrektem EODHD-Ticker wie VWRL.AS, NESN.SW, AAPL.US, MSFT.US) vorschlagen, falls sie eine echte Lücke im Portfolio schliessen (markiere sie mit sourceKind: "open_market").'
              : '4. Schlage ausschliesslich Titel vor, die in "depotPositions" oder "watchlistCandidates" enthalten sind.',
            estvGuard
              ? '5. Schweizer ESTV-Steuerwächter AKTIV: Warne ausdrücklich bei Verkäufen von Positionen mit holdingDays < 180 (Haltedauer unter 6 Monaten -> Risiko gewerbsmässiger Wertschriftenhandel gemäss Kreisschreiben Nr. 36).'
              : '5. ESTV-Wächter optional deaktiviert.',
            '6. Erfinde KEINE Kurse für Titel, deren currentPrice im JSON angegeben ist — nutze exakt diese Werte. Wenn für einen offenen Marktvorschlag kein Live-Kurs vorliegt, setze referencePrice auf null.',
            '7. SPRACHREGEL (STRIKT): Schreibe SÄMTLICHE lesbaren Textfelder im JSON ("executiveSummary", "aiCautionNote", "strengths", "risks", "feeEfficiencyNotes", "rationale", "watchlistNote") AUSSCHLIESSLICH auf Deutsch (kein Englisch-Mix!). Nur die technischen Enum-Schlüssel (action, sourceKind, confidence, assetClass) bleiben im Schema-Format. Gib AUSSCHLIESSLICH ein valides JSON-Objekt ohne Markdown-Prosa ausserhalb des JSON zurück.',
            '',
            'ERWARTETES JSON-SCHEMA:',
            '{',
            '  "executiveSummary": "Kompakte Gesamteinschätzung auf Deutsch (2-4 Sätze) inkl. Gebühren- & Watchlist-Beurteilung",',
            '  "aiCautionNote": "Kurzer Hinweis auf Unsicherheiten / Grenzen dieser KI-Analyse auf Deutsch",',
            '  "portfolioDiagnosis": {',
            '    "strengths": ["..."],',
            '    "risks": ["..."],',
            '    "feeEfficiencyNotes": ["..."]',
            '  },',
            '  "recommendations": [',
            '    {',
            '      "priority": 1,',
            '      "action": "BUY | SELL | ADD | TRIM | WATCH_ENTRY | HOLD",',
            '      "sourceKind": "depot | watchlist | zero_shares | external | open_market",',
            '      "assetId": "Original assetId oder null bei open_market",',
            '      "ticker": "EODHD Ticker z.B. MSFT.US",',
            '      "assetName": "Name des Wertpapiers",',
            '      "assetClass": "stock | fund | crypto | managed_fund",',
            '      "currency": "CHF | USD | EUR | GBP",',
            '      "targetInstCode": "INST_1 oder INST_2 (immer ein Institut mit tradingAllowed=true!)",',
            '      "orderVolumeBase": 5000,',
            '      "referencePrice": 442.5,',
            '      "confidence": "HIGH | MEDIUM | LOW",',
            '      "rationale": "Konkrete, zahlenbasierte Begründung auf Deutsch inkl. Bezug zu Mandat, Indikatoren und Institutswahl",',
            '      "risks": "Spezifische Risiken und Gegenargumente auf Deutsch",',
            '      "watchlistNote": "Warum dieser Watchlist-/Neueinstiegs-Titel jetzt interessant oder noch abzuwarten ist (auf Deutsch, oder leer)"',
            '    }',
            '  ]',
            '}'
          ].join('\n'),
          userPrefix: 'Analysiere den folgenden anonymisierten Portfolio- und Watchlist-Snapshot und erstelle 3 bis 6 priorisierte, kostenbewusste Handlungsempfehlungen als striktes JSON (alle Texte ausschliesslich auf Deutsch):',
          retryNote: 'Formuliere alle Texte im JSON vollständig eigenständig, kompakt und strikt auf Deutsch.'
        };
      };

      const localizedPromptPack = buildLocalizedPrompt();
      const systemPrompt = localizedPromptPack.system;

      const userPayload = {
        date: todayStr,
        responseLanguage: targetLangFull,
        baseCurrency,
        mandate: { id: mandate, description: activeMandateMap[mandate] || mandate },
        riskProfile,
        horizon,
        additionalCashBudgetBase: Number(extraBudget || 0),
        maxAllowedFeeDragPct: Number(maxFeeDragPct || 1.25),
        estvHoldingGuardActive: estvGuard,
        customUserDirective: customDirective.trim() || null,
        totalPortfolioValueBase: portfolioSnapshot.totalActiveNetWorth,
        upcomingScenarios: (data?.scenarios || []).map(s => ({ date: s.date, impact: Number(s.impact || 0) })),
        institutes: anonymizedInstitutes,
        depotPositions: depotPayload,
        watchlistCandidates: watchlistPayload
      };

      const userPromptStr = `${localizedPromptPack.userPrefix}\n\n${JSON.stringify(userPayload, null, 2)}`;
      const apiKeys = data?.settings?.aiApiKeys || {};

      let rawResponseText = '';
      let usedModelLabel = selectedModel;

      if (activeModelObj.provider === 'openai') {
        const openaiBody = {
          model: selectedModel,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPromptStr }
          ],
          max_completion_tokens: 16384
        };
        const resp = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKeys.openai}` },
          body: JSON.stringify(openaiBody)
        });
        if (!resp.ok) {
          const e = await resp.json().catch(() => ({}));
          throw new Error(`OpenAI API: ${e.error?.message || resp.statusText}`);
        }
        const j = await resp.json();
        const c = j.choices?.[0]?.message?.content;
        rawResponseText = Array.isArray(c) ? c.map(p => p.text || '').join('\n') : (c || '');
        usedModelLabel = j.model || selectedModel;

      } else if (activeModelObj.provider === 'anthropic') {
        const resp = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKeys.anthropic,
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true'
          },
          body: JSON.stringify({
            model: selectedModel,
            system: systemPrompt,
            messages: [{ role: 'user', content: userPromptStr }],
            max_tokens: 16384
          })
        });
        if (!resp.ok) {
          const e = await resp.json().catch(() => ({}));
          throw new Error(`Anthropic API: ${e.error?.message || resp.statusText}`);
        }
        const j = await resp.json();
        rawResponseText = Array.isArray(j.content)
          ? j.content.filter(b => b && b.type === 'text').map(b => b.text).join('\n')
          : '';

      } else if (activeModelObj.provider === 'gemini') {
        const callGeminiOnce = async (modelId, textPrompt, level, extraCfg = {}) => {
          const postOnce = async (genCfg, contToken = null) => {
            const body = {
              system_instruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: 'user', parts: [{ text: textPrompt }] }],
              generationConfig: genCfg
            };
            if (contToken) body.continuationToken = contToken;
            return await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${apiKeys.gemini}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(body)
            });
          };

          let activeCfg = { maxOutputTokens: 32768, thinkingConfig: { thinkingLevel: level }, ...extraCfg };
          let resp = await postOnce(activeCfg);
          if (resp.status === 400 && Object.keys(extraCfg).length > 0) {
            activeCfg = { maxOutputTokens: 32768, thinkingConfig: { thinkingLevel: level } };
            resp = await postOnce(activeCfg);
          }
          if (resp.status === 400) {
            activeCfg = { maxOutputTokens: 16384 };
            resp = await postOnce(activeCfg);
          }
          if (!resp.ok) {
            const e = await resp.json().catch(() => ({}));
            throw new Error(`Google Gemini API (${modelId}): ${e.error?.message || resp.statusText}`);
          }

          let j = await resp.json();
          let cand = j.candidates?.[0];
          let reason = cand?.finishReason || j.promptFeedback?.blockReason || '';
          const partsOut = [];
          const collect = (cObj) => {
            (cObj?.content?.parts || [])
              .filter(p => !p.thought && typeof p.text === 'string' && p.text.trim())
              .forEach(p => partsOut.push(p.text));
          };
          collect(cand);

          let contToken = cand?.continuationToken || cand?.continuation_token || j.continuationToken || null;
          let hops = 0;
          while (reason === 'CONTINUATION' && contToken && hops < 3) {
            hops++;
            const nr = await postOnce(activeCfg, contToken);
            if (!nr.ok) break;
            j = await nr.json();
            cand = j.candidates?.[0];
            reason = cand?.finishReason || j.promptFeedback?.blockReason || '';
            collect(cand);
            contToken = cand?.continuationToken || cand?.continuation_token || j.continuationToken || null;
          }
          return { text: partsOut.join('\n'), finishReason: reason, level: activeCfg.thinkingConfig?.thinkingLevel || level };
        };

        let attempt = await callGeminiOnce(selectedModel, userPromptStr, geminiThinkingLevel);
        usedModelLabel = `${selectedModel} (${attempt.level})`;

        if (!attempt.text.trim() && ['RECITATION', 'MAX_TOKENS', 'OTHER', 'STOP', ''].includes(attempt.finishReason)) {
          const retryLevel = attempt.finishReason === 'MAX_TOKENS' ? 'LOW' : (geminiThinkingLevel === 'HIGH' ? 'MEDIUM' : 'LOW');
          const retryPrompt = `${userPromptStr}\n\n[Directive ${Date.now().toString(36)}]: ${localizedPromptPack.retryNote}`;
          const retryAtt = await callGeminiOnce(selectedModel, retryPrompt, retryLevel, { seed: Math.floor(Math.random() * 2147483640) + 1, topP: 0.95 });
          if (retryAtt.text.trim()) {
            attempt = retryAtt;
            usedModelLabel = `${selectedModel} (${retryAtt.level}, Retry)`;
          } else if (selectedModel !== 'gemini-3.8-flash') {
            const fbAtt = await callGeminiOnce('gemini-3.8-flash', retryPrompt, 'MEDIUM');
            if (fbAtt.text.trim()) {
              attempt = fbAtt;
              usedModelLabel = `gemini-3.8-flash (Fallback ← ${selectedModel}: ${retryAtt.finishReason || attempt.finishReason})`;
            }
          }
        }
        if (!attempt.text.trim()) {
          throw new Error(`Google Gemini API (${selectedModel}): Leere Antwort (${attempt.finishReason || 'UNKNOWN'})`);
        }
        rawResponseText = attempt.text;
      }

      const parsed = extractJsonObject(rawResponseText);
      if (!parsed || !Array.isArray(parsed.recommendations)) {
        throw new Error(L.errInvalidJson);
      }

      // 3. Lokale deterministische Kosten-, Instituts- & ESTV-Gegenprüfung + De-Anonymisierung
      const allKnownItems = [...portfolioSnapshot.depotPositions, ...portfolioSnapshot.allWatchlistCandidates];
      const verifiedRecs = parsed.recommendations.map((rec, idx) => {
        const matchedInst = instCodeToBank[rec.targetInstCode]
          || portfolioSnapshot.cheapestBroker
          || portfolioSnapshot.tradableInstitutes[0]
          || portfolioSnapshot.institutes[0];

        const matchedAsset = allKnownItems.find(a =>
          (rec.assetId && a.id === rec.assetId) ||
          (rec.ticker && a.ticker && a.ticker === String(rec.ticker).toUpperCase())
        ) || null;

        const cleanTicker = String(rec.ticker || matchedAsset?.ticker || '').trim().toUpperCase();
        const cur = rec.currency || matchedAsset?.currency || baseCurrency;
        const isSwiss = cur === 'CHF' || cleanTicker.endsWith('.SW') || String(matchedAsset?.isin || '').startsWith('CH');
        const instHasCurCash = matchedInst && Number(matchedInst.cashByCurrency?.[cur] || 0) >= 100;
        const needsFx = cur !== baseCurrency && !instHasCurCash;
        const orderVolBase = Math.max(0, Number(rec.orderVolumeBase || 0));

        const costs = matchedInst
          ? calculateOrderCosts(matchedInst.profile, orderVolBase, isSwiss, needsFx)
          : { brokerage: 0, stampDuty: 0, fxCost: 0, totalCost: 0, feeDragPct: 0, roundTripBreakEvenPct: 0, belowMinOrder: false };

        // Prüfen, ob ein vorhandener Broker signifikant günstiger wäre
        let cheaperAlternative = null;
        if (matchedInst && portfolioSnapshot.cheapestBroker && portfolioSnapshot.cheapestBroker.bankId !== matchedInst.bankId && orderVolBase > 0) {
          const brokerHasCurCash = Number(portfolioSnapshot.cheapestBroker.cashByCurrency?.[cur] || 0) >= 100;
          const brokerCosts = calculateOrderCosts(portfolioSnapshot.cheapestBroker.profile, orderVolBase, isSwiss, cur !== baseCurrency && !brokerHasCurCash);
          if (costs.totalCost - brokerCosts.totalCost >= 10) {
            cheaperAlternative = {
              bankName: portfolioSnapshot.cheapestBroker.bankName,
              totalCost: brokerCosts.totalCost,
              feeDragPct: brokerCosts.feeDragPct,
              saving: Number((costs.totalCost - brokerCosts.totalCost).toFixed(2))
            };
          }
        }

        const respL = AGENT_I18N[targetRespLang] || L;
        const guardrails = [];
        if (costs.feeDragPct > Number(maxFeeDragPct || 1.25)) {
          guardrails.push({ severity: 'high', text: respL.guardHighDrag.replace('{drag}', costs.feeDragPct).replace('{limit}', maxFeeDragPct) });
        }
        if (costs.belowMinOrder && matchedInst) {
          guardrails.push({ severity: 'medium', text: respL.guardBelowMin.replace('{min}', matchedInst.profile.minOrderVolume).replace('{cur}', baseCurrency) });
        }
        const isSellAction = ['SELL', 'TRIM'].includes(String(rec.action || '').toUpperCase());
        if (estvGuard && isSellAction && matchedAsset?.holdingDays !== null && matchedAsset?.holdingDays !== undefined && matchedAsset.holdingDays < 180) {
          guardrails.push({ severity: 'high', text: respL.guardEstv.replace('{days}', matchedAsset.holdingDays) });
        }
        if (needsFx) {
          guardrails.push({ severity: 'info', text: respL.guardFx.replace('{base}', baseCurrency).replace('{cur}', cur) });
        }

        const liveMd = cleanTicker ? activeMarketMap[cleanTicker] : null;
        const refPrice = Number(liveMd?.lastPrice || rec.referencePrice || matchedAsset?.priceLocal || 0);
        const fxRate = cur === baseCurrency ? 1 : (matchedAsset?.exchangeRate || (cur === 'USD' ? 0.885 : (cur === 'EUR' ? 0.935 : (cur === 'GBP' ? 1.125 : 1))));
        const estShares = refPrice > 0 && orderVolBase > 0 ? Number(((orderVolBase / fxRate) / refPrice).toFixed(4)) : null;

        // De-Anonymisiere eventuelle INST_x Referenzen im Text
        const deAnon = (str) => {
          let out = String(str || '');
          Object.entries(instCodeToBank).forEach(([code, inst]) => {
            out = out.split(code).join(inst.bankName);
          });
          return out;
        };

        return {
          ...rec,
          _idx: idx,
          ticker: cleanTicker,
          currency: cur,
          sourceKind: matchedAsset ? matchedAsset.sourceKind : (rec.sourceKind || 'open_market'),
          _matchedAsset: matchedAsset,
          _resolvedBankId: matchedInst?.bankId || null,
          _resolvedBankName: matchedInst?.bankName || L.unassignedInst,
          _resolvedInstType: matchedInst?.profile?.instituteType || 'bank',
          _resolvedCashBase: matchedInst?.cashTotalBase || 0,
          referencePrice: refPrice,
          _fxRate: fxRate,
          _estShares: estShares,
          _costs: costs,
          _cheaperAlternative: cheaperAlternative,
          _guardrails: guardrails,
          rationale: deAnon(rec.rationale),
          risks: deAnon(rec.risks),
          watchlistNote: deAnon(rec.watchlistNote)
        };
      });

      const deAnonGlobal = (str) => {
        let out = String(str || '');
        Object.entries(instCodeToBank).forEach(([code, inst]) => {
          out = out.split(code).join(inst.bankName);
        });
        return out;
      };

      setAnalysisResult({
        executiveSummary: deAnonGlobal(parsed.executiveSummary || ''),
        aiCautionNote: deAnonGlobal(parsed.aiCautionNote || ''),
        portfolioDiagnosis: {
          strengths: (parsed.portfolioDiagnosis?.strengths || []).map(deAnonGlobal),
          risks: (parsed.portfolioDiagnosis?.risks || []).map(deAnonGlobal),
          feeEfficiencyNotes: (parsed.portfolioDiagnosis?.feeEfficiencyNotes || []).map(deAnonGlobal)
        },
        recommendations: verifiedRecs
      });
      setAnalysisMeta({
        model: usedModelLabel,
        timestamp: new Date().toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' }),
        mandate,
        depotCount: depotPayload.length,
        watchlistCount: watchlistPayload.length
      });

    } catch (err) {
      console.error('[TradingAgent] Fehler:', err);
      setAnalysisError(err.message || L.errUnknownAi);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // --- PAPER-TRADING LOG ---
  const paperLog = Array.isArray(data?.tradingAgentLog) ? data.tradingAgentLog : [];

  const handleSaveToPaperLog = (rec) => {
    const entry = {
      id: 'paper_' + generateId(),
      createdAt: new Date().toISOString(),
      date: todayStr,
      action: rec.action,
      sourceKind: rec.sourceKind,
      ticker: rec.ticker,
      assetName: rec.assetName,
      currency: rec.currency,
      bankName: rec._resolvedBankName,
      orderVolumeBase: Number(rec.orderVolumeBase || 0),
      entryPrice: Number(rec.referencePrice || 0),
      estShares: rec._estShares,
      estimatedFeesBase: rec._costs?.totalCost || 0,
      feeDragPct: rec._costs?.feeDragPct || 0,
      mandate,
      modelUsed: analysisMeta?.model || selectedModel,
      rationale: rec.rationale
    };
    updateTreeData({ tradingAgentLog: [entry, ...paperLog] });
    if (showToast) showToast(L.toastPaperSaved.replace('{name}', rec.assetName), 'success');
  };

  const handleDeletePaperLog = (id) => {
    updateTreeData({ tradingAgentLog: paperLog.filter(p => p.id !== id) });
  };

  const handleUpdatePaperLogShares = (id, rawShares) => {
    const parsed = rawShares === '' ? '' : Number(String(rawShares).replace(',', '.'));
    const updated = paperLog.map(entry => {
      if (entry.id !== id) return entry;
      const validShares = parsed !== '' && isFinite(parsed) && parsed >= 0 ? parsed : '';
      return { ...entry, estShares: validShares };
    });
    updateTreeData({ tradingAgentLog: updated });
  };

  const openBookingModalForAsset = (asset, recOrEntry) => {
    const isSell = ['SELL', 'TRIM'].includes(String(recOrEntry.action || '').toUpperCase());
    const txType = isSell ? 'Verkauf' : 'Kauf';
    const tk = String(recOrEntry.ticker || asset.ticker || '').trim().toUpperCase();
    const fx = Number(recOrEntry._fxRate || asset.exchangeRate || 1) || 1;
    const livePx = tk ? Number(marketDataMap[tk]?.lastPrice || 0) : 0;
    const priceAsset = Number(recOrEntry.referencePrice || livePx || recOrEntry.entryPrice || asset.priceLocal || asset.price || 0);
    const sharesNum = Number(recOrEntry._estShares || recOrEntry.estShares || 0) || (priceAsset > 0 && Number(recOrEntry.orderVolumeBase || 0) > 0 ? Number(((Number(recOrEntry.orderVolumeBase) / fx) / priceAsset).toFixed(4)) : 0);
    const courtageAsset = fx > 0 ? Number((((recOrEntry._costs?.brokerage ?? recOrEntry.estimatedFeesBase) || 0) / fx).toFixed(2)) : 0;
    const stampAsset = fx > 0 ? Number(((recOrEntry._costs?.stampDuty || 0) / fx).toFixed(2)) : 0;
    const tradeValAsset = sharesNum > 0 && priceAsset > 0 ? sharesNum * priceAsset : (Number(recOrEntry.orderVolumeBase || 0) / fx);
    const actionTxt = (L.actionLabels && L.actionLabels[String(recOrEntry.action || '').toUpperCase()]) || recOrEntry.action || '';

    if (setModalObj) {
      setModalObj({
        type: 'addBooking',
        assetId: asset.id,
        defaultType: txType,
        prefill: {
          type: txType,
          date: todayStr,
          shares: sharesNum > 0 ? Number(sharesNum.toFixed(4)) : '',
          price: priceAsset > 0 ? priceAsset : '',
          courtage: courtageAsset > 0 ? courtageAsset : '',
          stampDuty: stampAsset > 0 ? stampAsset : '',
          amount: tradeValAsset > 0 ? Number(tradeValAsset.toFixed(2)) : '',
          bookingExchangeRate: fx,
          comment: `FinBundle Trading Agent (${actionTxt}) #TradingAgent`
        }
      });
    }
  };

  const handlePrepareBooking = (rec) => {
    const asset = rec._matchedAsset;
    if (!asset || asset.sourceKind === 'external') {
      // Benutzer wählt Ziel-Bank & Kategorie im Dialog (kein automatisches cheapestBroker!)
      openWatchlistTargetPicker(rec, false);
      return;
    }
    openBookingModalForAsset(asset, rec);
  };

  const handlePrepareBookingFromPaperLog = (entry) => {
    const tk = String(entry.ticker || '').trim().toUpperCase();
    const allTreeAssets = getAllAssets(data?.banks || []).filter(a => !a.isArchived);
    const asset = tk
      ? allTreeAssets.find(a => String(a.ticker || '').trim().toUpperCase() === tk)
      : allTreeAssets.find(a => String(a.name || '').trim().toLowerCase() === String(entry.assetName || '').trim().toLowerCase());

    if (!asset) {
      openWatchlistTargetPicker({
        assetName: entry.assetName,
        ticker: tk,
        currency: entry.currency || baseCurrency,
        bankName: entry.bankName,
        action: entry.action,
        orderVolumeBase: entry.orderVolumeBase,
        estShares: entry.estShares,
        estimatedFeesBase: entry.estimatedFeesBase,
        entryPrice: entry.entryPrice,
        referencePrice: Number(entry.entryPrice || marketDataMap[tk]?.lastPrice || 0)
      }, true);
      return;
    }
    openBookingModalForAsset(asset, entry);
  };

  const getLocalizedActionLabel = (action) => {
    const key = String(action || '').toUpperCase();
    return (L.actionLabels && L.actionLabels[key]) || key;
  };

  const actionStyle = (action) => {
    const a = String(action || '').toUpperCase();
    if (['BUY', 'ADD', 'WATCH_ENTRY'].includes(a)) return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800';
    if (['SELL', 'TRIM'].includes(a)) return 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border-rose-300 dark:border-rose-800';
    return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700';
  };

  const sourceBadge = (kind) => {
    if (kind === 'watchlist') return { label: L.badgeWatchlist, cls: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' };
    if (kind === 'zero_shares') return { label: L.badgeZeroShares, cls: 'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300' };
    if (kind === 'external') return { label: L.badgeExternal, cls: 'bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300' };
    if (kind === 'open_market') return { label: L.badgeOpenMarket, cls: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300' };
    return { label: L.badgeDepot, cls: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300' };
  };

  const fmtCur = (val, cur = baseCurrency) => {
    if (typeof fCur === 'function') return fCur(val, cur);
    return `${Number(val || 0).toLocaleString('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${cur}`;
  };

  return (
    <div className="h-full bg-gray-50/60 dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex flex-col overflow-hidden">
      {/* HEADER (Einheitliches FinBundle Pro App-Design & Logo) */}
      <header className="shrink-0 px-4 sm:px-6 py-3 border-b border-gray-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/95 backdrop-blur-md flex flex-wrap justify-between items-center gap-3 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shadow-md shadow-blue-500/20 p-1.5 shrink-0">
            <TradingAgentLogo className="w-full h-full" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-xl font-black tracking-tight text-slate-900 dark:text-white leading-none">
                FinBundle <span className="text-blue-600 dark:text-blue-400">Trading Agent</span>
              </h1>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60">
                {L.badgeCloudHitl}
              </span>
            </div>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">{L.subtitle}</p>
          </div>
        </div>

        {/* Sub-Navigation & Cloud-Modell-Auswahl */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-gray-100 dark:bg-slate-800 p-1 rounded-xl border border-gray-200 dark:border-slate-700 text-xs font-bold gap-0.5">
            {[
              { id: 'analyzer', label: L.tabAnalyzer, icon: 'Sparkles' },
              { id: 'watchlist', label: `${L.tabWatchlist} (${portfolioSnapshot.allWatchlistCandidates.length})`, icon: 'Activity' },
              { id: 'paperlog', label: `${L.tabPaperLog} (${paperLog.length})`, icon: 'Bookmark' }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSubTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                  activeSubTab === tab.id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-gray-600 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-700/60'
                }`}
              >
                <Icon name={tab.icon} size={12} />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {cloudModels.length > 0 && (
            <select
              value={selectedModel}
              onChange={e => setSelectedModel(e.target.value)}
              className="text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer max-w-[205px]"
            >
              {cloudModels.map(m => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          )}

          {activeModelObj?.provider === 'gemini' && (
            <div className="flex items-center bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg p-0.5 text-[11px] font-bold gap-0.5">
              {[
                { id: 'LOW', label: L.thinkLow },
                { id: 'MEDIUM', label: L.thinkMedium },
                { id: 'HIGH', label: L.thinkHigh }
              ].map(lvl => (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => setGeminiThinkingLevel(lvl.id)}
                  className={`px-2 py-1 rounded-md transition-all cursor-pointer ${geminiThinkingLevel === lvl.id ? 'bg-blue-600 text-white shadow-xs' : 'text-gray-600 dark:text-gray-300 hover:text-slate-900 dark:hover:text-white'}`}
                >
                  {lvl.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* BODY */}
      <div className="flex-1 overflow-y-auto finspa-scrollbar p-4 sm:p-6 space-y-5 max-w-7xl w-full mx-auto">

        {/* PERMANENT SICHTBARER EXPLIZITER KI-WARNHINWEIS */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border-2 border-amber-300 dark:border-amber-700/70 shadow-xs flex items-start gap-3">
          <div className="p-2 rounded-xl bg-amber-200/80 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 shrink-0 mt-0.5">
            <Icon name="AlertTriangle" size={18} />
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="font-black text-amber-900 dark:text-amber-300 uppercase tracking-wide">
              {L.disclaimerTitle}
            </div>
            <p className="text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
              {L.disclaimerText}
            </p>
            <label className="inline-flex items-center gap-2 pt-1 cursor-pointer font-bold text-amber-950 dark:text-amber-100">
              <input
                type="checkbox"
                checked={disclaimerAccepted}
                onChange={e => setDisclaimerAccepted(e.target.checked)}
                className="w-4 h-4 accent-amber-600 rounded cursor-pointer"
              />
              <span>{L.disclaimerCheckbox}</span>
            </label>
          </div>
        </div>

        {/* FEHLENDE API-KEYS HINWEISE */}
        {cloudModels.length === 0 && (
          <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-800 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-rose-800 dark:text-rose-200">
              <div className="font-black text-sm mb-0.5">{L.noCloudKeyTitle}</div>
              <div>{L.noCloudKeyDesc}</div>
            </div>
            <button
              type="button"
              onClick={() => setModalObj && setModalObj({ type: 'settings' })}
              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
            >
              {L.openSettings}
            </button>
          </div>
        )}

        {!eodhdKey && (
          <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/60 flex flex-wrap items-center justify-between gap-2 text-xs text-blue-800 dark:text-blue-200">
            <span>{L.noEodhdWarn}</span>
            <button
              type="button"
              onClick={() => setModalObj && setModalObj({ type: 'settings' })}
              className="px-2.5 py-1 rounded-lg bg-blue-600 text-white font-bold text-[11px] cursor-pointer"
            >
              {L.openSettings}
            </button>
          </div>
        )}

        {/* ================================================================= */}
        {/* SUB-TAB 1: ANALYZER & EMPFEHLUNGEN                                */}
        {/* ================================================================= */}
        {activeSubTab === 'analyzer' && (
          <div className="space-y-5">
            {/* INSTITUTS- & GEBÜHREN-ÜBERSICHT */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 p-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <Icon name="Shield" size={14} className="text-blue-500" />
                  {L.instOverviewTitle}
                </h2>
                <span className="text-[11px] text-gray-400">{L.instEditHint}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {portfolioSnapshot.institutes.map(inst => {
                  const p = inst.profile;
                  const typeBadge = p.instituteType === 'broker'
                    ? { txt: L.badgeBroker, cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300' }
                    : (p.instituteType === 'pension_readonly' || !p.tradingAllowed
                        ? { txt: L.badgeReadOnly, cls: 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400' }
                        : { txt: L.badgeBank, cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300' });
                  const bankNode = (data?.banks || []).find(b => b.id === inst.bankId);
                  return (
                    <div
                      key={inst.bankId}
                      onClick={() => {
                        if (bankNode && setSelectedNode && setViewMode) {
                          setViewMode('vermoegen');
                          if (setActiveReport) setActiveReport(null);
                          setSelectedNode({ ...bankNode, selectedBooking: null });
                        }
                      }}
                      className="p-3 rounded-xl border border-gray-200 dark:border-slate-800 bg-gray-50/70 dark:bg-slate-950/60 hover:border-blue-400 cursor-pointer transition-all"
                      title={L.titleEditInstProfile}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          {AssetLogo && bankNode && (
                            <AssetLogo node={bankNode} logoCache={data?.logoCache} enabled={data?.settings?.showAssetLogos !== false} size={20} fallbackIcon="Shield" fallbackColor="text-blue-500" />
                          )}
                          <span className="font-bold text-xs text-slate-900 dark:text-white truncate">{inst.bankName}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {p.isDefault && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-gray-200 dark:bg-slate-800 text-gray-500 font-semibold">
                              Auto
                            </span>
                          )}
                          <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${typeBadge.cls}`}>
                            {typeBadge.txt}
                          </span>
                        </div>
                      </div>
                      {p.tradingAllowed ? (
                        <div className="text-[11px] font-mono text-gray-600 dark:text-gray-300 space-y-0.5">
                          <div className="flex justify-between">
                            <span className="font-sans text-gray-400">{L.lblBrokerage}:</span>
                            <span>Min. {p.minFee} {p.feeCurrency} • {p.feePercent}%</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="font-sans text-gray-400">{L.lblStampFx}:</span>
                            <span>{p.stampDutyCH ? L.lblStampYes : '0%'} • FX {p.fxSpreadPercent}%</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="font-sans text-gray-400">{L.lblFreeCash}:</span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">{fmtCur(inst.cashTotalBase)}</span>
                          </div>
                        </div>
                      ) : (
                        <div className="text-[11px] text-gray-400 italic">
                          Vom Trading Agent gesperrt (Vorsorge / Read-Only)
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* MANDAT & STEUERUNG */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1">{L.mandateLabel}</label>
                  <select
                    value={mandate}
                    onChange={e => setMandate(e.target.value)}
                    className="w-full p-2 text-xs font-bold rounded-xl border border-gray-300 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-slate-800 dark:text-white outline-none"
                  >
                    <option value="optimize">{L.mandateOptimize}</option>
                    <option value="watchlist_entry">{L.mandateWatchlist}</option>
                    <option value="dividends">{L.mandateDividends}</option>
                    <option value="max_return">{L.mandateMaxReturn}</option>
                    <option value="defensive">{L.mandateDefensive}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1">{L.riskLabel}</label>
                  <select
                    value={riskProfile}
                    onChange={e => setRiskProfile(e.target.value)}
                    className="w-full p-2 text-xs font-bold rounded-xl border border-gray-300 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-slate-800 dark:text-white outline-none"
                  >
                    <option value="conservative">{L.riskConservative}</option>
                    <option value="balanced">{L.riskBalanced}</option>
                    <option value="growth">{L.riskGrowth}</option>
                    <option value="aggressive">{L.riskAggressive}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1">{L.budgetLabel} ({baseCurrency})</label>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    placeholder={L.placeholderBudget}
                    value={extraBudget}
                    onChange={e => setExtraBudget(e.target.value)}
                    className="w-full p-2 text-xs font-mono rounded-xl border border-gray-300 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-slate-800 dark:text-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1">{L.maxFeeDragLabel}</label>
                  <input
                    type="number"
                    min="0.1"
                    max="5"
                    step="0.25"
                    value={maxFeeDragPct}
                    onChange={e => setMaxFeeDragPct(e.target.value)}
                    className="w-full p-2 text-xs font-mono rounded-xl border border-gray-300 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-slate-800 dark:text-white outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700 dark:text-slate-200">
                  <input type="checkbox" checked={includeWatchlist} onChange={e => setIncludeWatchlist(e.target.checked)} className="accent-indigo-600 rounded" />
                  <span>{L.includeWatchlistLabel} ({portfolioSnapshot.allWatchlistCandidates.filter(w => !excludedWatchIds.has(w.id)).length})</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700 dark:text-slate-200">
                  <input type="checkbox" checked={allowOpenMarket} onChange={e => setAllowOpenMarket(e.target.checked)} className="accent-cyan-600 rounded" />
                  <span>{L.allowOpenMarketLabel}</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700 dark:text-slate-200">
                  <input type="checkbox" checked={estvGuard} onChange={e => setEstvGuard(e.target.checked)} className="accent-amber-600 rounded" />
                  <span>{L.estvGuardLabel}</span>
                </label>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1">{L.customPromptLabel}</label>
                <textarea
                  rows={2}
                  value={customDirective}
                  onChange={e => setCustomDirective(e.target.value)}
                  placeholder={L.customPromptPlaceholder}
                  className="w-full p-2.5 text-xs rounded-xl border border-gray-300 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isSyncingMarket || !eodhdKey}
                    onClick={() => fetchEodhdMarketData()}
                    className="px-3.5 py-2 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 text-xs font-bold flex items-center gap-2 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Icon name={isSyncingMarket ? 'Loader' : 'Cloud'} size={14} className={isSyncingMarket ? 'animate-spin' : ''} />
                    <span>{isSyncingMarket ? `${L.btnSyncingEodhd} ${syncProgressText}` : L.btnSyncEodhd}</span>
                  </button>
                  {marketDataUpdatedAt && (
                    <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                      ✓ {Object.keys(marketDataMap).length} Ticker ({marketDataUpdatedAt.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })})
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={isAnalyzing || isSyncingMarket || !disclaimerAccepted || cloudModels.length === 0}
                  onClick={handleRunAnalysis}
                  className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <Icon name={isAnalyzing ? 'Loader' : 'Sparkles'} size={15} className={isAnalyzing ? 'animate-spin' : ''} />
                  <span>{isAnalyzing ? L.btnRunningAgent : L.btnRunAgent}</span>
                </button>
              </div>
            </div>

            {analysisError && (
              <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-mono">
                {analysisError}
              </div>
            )}

            {/* ERGEBNISSE & ACTION-CARDS */}
            {analysisResult && (
              <div className="space-y-4">
                {/* Executive Summary & Diagnose */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-2">
                      <Icon name="Cpu" size={16} className="text-blue-500" />
                      {L.summaryTitle}
                    </h3>
                    {analysisMeta && (
                      <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-gray-100 dark:bg-slate-800 text-gray-500 dark:text-gray-400">
                        {analysisMeta.model} • {analysisMeta.timestamp} • {analysisMeta.depotCount} Depot + {analysisMeta.watchlistCount} Watchlist
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {analysisResult.executiveSummary}
                  </p>
                  {analysisResult.aiCautionNote && (
                    <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/50 text-[11px] text-amber-800 dark:text-amber-300">
                      <strong>{L.cautionPrefix}</strong> {analysisResult.aiCautionNote}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1 text-xs">
                    <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/50">
                      <div className="font-black text-[10px] uppercase text-emerald-700 dark:text-emerald-400 mb-1.5">{L.diagStrengths}</div>
                      <ul className="space-y-1 list-disc list-inside text-slate-700 dark:text-slate-300">
                        {(analysisResult.portfolioDiagnosis?.strengths || []).map((s, i) => <li key={i}>{s}</li>)}
                      </ul>
                    </div>
                    <div className="p-3 rounded-xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200/70 dark:border-rose-900/50">
                      <div className="font-black text-[10px] uppercase text-rose-700 dark:text-rose-400 mb-1.5">{L.diagRisks}</div>
                      <ul className="space-y-1 list-disc list-inside text-slate-700 dark:text-slate-300">
                        {(analysisResult.portfolioDiagnosis?.risks || []).map((s, i) => <li key={i}>{s}</li>)}
                      </ul>
                    </div>
                    <div className="p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/70 dark:border-blue-900/50">
                      <div className="font-black text-[10px] uppercase text-blue-700 dark:text-blue-400 mb-1.5">{L.diagFees}</div>
                      <ul className="space-y-1 list-disc list-inside text-slate-700 dark:text-slate-300">
                        {(analysisResult.portfolioDiagnosis?.feeEfficiencyNotes || []).map((s, i) => <li key={i}>{s}</li>)}
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Einzelne Trade-Cards */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {(analysisResult.recommendations || []).map((rec, idx) => {
                    const srcBadge = sourceBadge(rec.sourceKind);
                    const isSimOpen = simulatedCardIdx === idx;
                    const isSell = ['SELL', 'TRIM'].includes(String(rec.action || '').toUpperCase());
                    const curWeight = rec._matchedAsset?.currentWeightPct || 0;
                    const deltaWeight = portfolioSnapshot.totalActiveNetWorth > 0
                      ? ((Number(rec.orderVolumeBase || 0) * (isSell ? -1 : 1)) / portfolioSnapshot.totalActiveNetWorth) * 100
                      : 0;
                    const simWeight = Math.max(0, curWeight + deltaWeight);

                    return (
                      <div key={idx} className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 shadow-xs overflow-hidden flex flex-col">
                        {/* Card Header */}
                        <div className="p-4 border-b border-gray-100 dark:border-slate-800 flex flex-wrap justify-between items-start gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                              <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase border ${actionStyle(rec.action)}`}>
                                #{rec.priority || (idx + 1)} {getLocalizedActionLabel(rec.action)}
                              </span>
                              <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${srcBadge.cls}`}>
                                {srcBadge.label}
                              </span>
                              {rec.ticker && (
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-gray-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                                  {rec.ticker}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              {AssetLogo && (
                                <AssetLogo
                                  node={rec._matchedAsset || { name: rec.assetName, ticker: rec.ticker, assetClass: rec.assetClass }}
                                  logoCache={data?.logoCache}
                                  enabled={data?.settings?.showAssetLogos !== false}
                                  size={26}
                                  showMonogram={true}
                                  rounded="rounded-lg"
                                />
                              )}
                              <h4 className="font-black text-sm text-slate-900 dark:text-white truncate">{rec.assetName}</h4>
                            </div>
                            <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 flex items-center gap-1.5">
                              <Icon name="Shield" size={11} className="text-blue-500" />
                              <span>{rec._resolvedBankName}</span>
                              <span className="opacity-50">•</span>
                              <span className="uppercase font-bold text-[10px]">{rec._resolvedInstType === 'broker' ? L.badgeBroker : L.badgeBank}</span>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="text-sm font-black font-mono text-slate-900 dark:text-white">
                              {fmtCur(rec.orderVolumeBase || 0)}
                            </div>
                            {rec.referencePrice > 0 && (
                              <div className="text-[10px] font-mono text-gray-400">
                                {rec._estShares ? `≈ ${rec._estShares} ${L.lblPcsAt} ` : ''}{rec.referencePrice} {rec.currency}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Card Body */}
                        <div className="p-4 space-y-3 flex-1 text-xs">
                          <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{rec.rationale}</p>

                          {rec.watchlistNote && (
                            <div className="p-2.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/50 text-indigo-800 dark:text-indigo-200 text-[11px]">
                              <strong>{L.lblWatchlistNote}</strong> {rec.watchlistNote}
                            </div>
                          )}

                          {rec.risks && (
                            <div className="text-[11px] text-rose-700 dark:text-rose-300 bg-rose-50/60 dark:bg-rose-950/20 p-2.5 rounded-xl border border-rose-200/70 dark:border-rose-900/40">
                              <strong>{L.lblRisks}</strong> {rec.risks}
                            </div>
                          )}

                          {/* Deterministische Kosten-Box */}
                          {Number(rec.orderVolumeBase) > 0 && (
                            <div className="p-3 rounded-xl bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-800 space-y-1.5">
                              <div className="text-[10px] font-black uppercase tracking-wider text-gray-400 flex justify-between">
                                <span>{L.costBreakdownTitle}</span>
                                <span className={`font-mono ${rec._costs.feeDragPct > Number(maxFeeDragPct) ? 'text-rose-600' : 'text-emerald-600'}`}>
                                  Drag: {rec._costs.feeDragPct}% (Break-Even: +{rec._costs.roundTripBreakEvenPct}%)
                                </span>
                              </div>
                              <div className="grid grid-cols-4 gap-1.5 text-[10px] font-mono text-center">
                                <div className="bg-white dark:bg-slate-900 p-1.5 rounded-lg border border-gray-100 dark:border-slate-800">
                                  <div className="text-gray-400 font-sans">{L.lblBrokerage}</div>
                                  <div className="font-bold">{rec._costs.brokerage}</div>
                                </div>
                                <div className="bg-white dark:bg-slate-900 p-1.5 rounded-lg border border-gray-100 dark:border-slate-800">
                                  <div className="text-gray-400 font-sans">{L.lblStampDuty}</div>
                                  <div className="font-bold">{rec._costs.stampDuty}</div>
                                </div>
                                <div className="bg-white dark:bg-slate-900 p-1.5 rounded-lg border border-gray-100 dark:border-slate-800">
                                  <div className="text-gray-400 font-sans">FX</div>
                                  <div className="font-bold">{rec._costs.fxCost}</div>
                                </div>
                                <div className="bg-blue-50 dark:bg-blue-950/40 p-1.5 rounded-lg border border-blue-200 dark:border-blue-800">
                                  <div className="text-blue-600 dark:text-blue-400 font-sans">{L.lblTotal}</div>
                                  <div className="font-black text-blue-700 dark:text-blue-300">{rec._costs.totalCost} {baseCurrency}</div>
                                </div>
                              </div>

                              {rec._cheaperAlternative && (
                                <div className="text-[10px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 px-2.5 py-1.5 rounded-lg font-semibold">
                                  {L.cheaperBrokerHint
                                    .replace('{broker}', rec._cheaperAlternative.bankName)
                                    .replace('{cheapCost}', fmtCur(rec._cheaperAlternative.totalCost))
                                    .replace('{origCost}', fmtCur(rec._costs.totalCost))
                                    .replace('{saving}', fmtCur(rec._cheaperAlternative.saving))}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Guardrail-Badges */}
                          {rec._guardrails.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {rec._guardrails.map((g, gi) => (
                                <span
                                  key={gi}
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                    g.severity === 'high'
                                      ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                                      : (g.severity === 'medium'
                                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                                          : 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300')
                                  }`}
                                >
                                  ⚠ {g.text}
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Inline Vorher/Nachher Simulation */}
                          {isSimOpen && (
                            <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 space-y-1.5 text-[11px] font-mono">
                              <div className="font-sans font-black text-[10px] uppercase text-indigo-700 dark:text-indigo-300">
                                {L.simTitle}
                              </div>
                              <div className="flex justify-between">
                                <span className="font-sans text-gray-500">{L.simWeight}</span>
                                <span>{curWeight.toFixed(2)}% → <strong className="text-indigo-700 dark:text-indigo-300">{simWeight.toFixed(2)}%</strong></span>
                              </div>
                              {rec._matchedAsset?.targetWeight > 0 && (
                                <div className="flex justify-between">
                                  <span className="font-sans text-gray-500">{L.simTargetWeight}</span>
                                  <span>{rec._matchedAsset.targetWeight.toFixed(1)}%</span>
                                </div>
                              )}
                              <div className="flex justify-between">
                                <span className="font-sans text-gray-500">{L.simCashAt} {rec._resolvedBankName}:</span>
                                <span>{fmtCur(rec._resolvedCashBase)} → <strong>{fmtCur(rec._resolvedCashBase + (isSell ? Number(rec.orderVolumeBase || 0) : -Number(rec.orderVolumeBase || 0)) - (rec._costs?.totalCost || 0))}</strong></span>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Card Actions & KI-Warnhinweis */}
                        <div className="px-4 py-2.5 bg-gray-50 dark:bg-slate-800/50 border-t border-gray-100 dark:border-slate-800 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setSimulatedCardIdx(isSimOpen ? null : idx)}
                              className={`px-3 py-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                                isSimOpen
                                  ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300'
                                  : 'bg-white dark:bg-slate-900 border-gray-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-400 hover:text-blue-600'
                              }`}
                            >
                              {L.btnSimulate}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveToPaperLog(rec)}
                              className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-blue-400 hover:text-blue-600 text-[11px] font-bold transition-colors cursor-pointer"
                            >
                              {L.btnSavePaper}
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePrepareBooking(rec)}
                              className="ml-auto px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold shadow-xs transition-colors cursor-pointer"
                            >
                              {rec._matchedAsset && rec._matchedAsset.sourceKind !== 'external' ? L.btnPrepareBooking : L.btnAddToWatchlist}
                            </button>
                          </div>
                          <div className="text-[10px] text-amber-700 dark:text-amber-400/90 flex items-center gap-1">
                            <Icon name="AlertTriangle" size={10} className="shrink-0" />
                            <span>{L.cardAiWarning}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* SUB-TAB 2: WATCHLIST & NICHT-DEPOT-UNIVERSUM                      */}
        {/* ================================================================= */}
        {activeSubTab === 'watchlist' && (
          <div className="space-y-4">
            {/* Externen Watchlist-Kandidaten hinzufügen */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 p-4 shadow-xs space-y-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                <Icon name="PlusCircle" size={14} /> {L.addExternalTitle}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  value={newExtTicker}
                  onChange={e => setNewExtTicker(e.target.value.toUpperCase())}
                  placeholder={L.wlPlaceholderTicker}
                  className="p-2 text-xs font-mono uppercase rounded-xl border border-gray-300 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 outline-none"
                />
                <input
                  type="text"
                  value={newExtName}
                  onChange={e => setNewExtName(e.target.value)}
                  placeholder={L.wlPlaceholderName}
                  className="p-2 text-xs rounded-xl border border-gray-300 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 outline-none"
                  onKeyDown={e => e.key === 'Enter' && handleAddExternalCandidate()}
                />
                <select
                  value={newExtCurrency}
                  onChange={e => setNewExtCurrency(e.target.value)}
                  className="p-2 text-xs font-mono font-bold rounded-xl border border-gray-300 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 outline-none"
                >
                  <option value="CHF">CHF</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                  <option value="GBP">GBP</option>
                </select>
                <button
                  type="button"
                  onClick={handleAddExternalCandidate}
                  disabled={!newExtTicker.trim()}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                >
                  + {L.addExternalBtn}
                </button>
              </div>
            </div>

            {/* Übersicht aller Watchlist- & 0-Stück-Positionen */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 overflow-hidden shadow-xs">
              <div className="px-4 py-3 bg-gray-50 dark:bg-slate-800/70 border-b border-gray-200 dark:border-slate-800 flex justify-between items-center">
                <span className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  {L.wlHeader} ({portfolioSnapshot.allWatchlistCandidates.length})
                </span>
                <button
                  type="button"
                  disabled={isSyncingMarket || !eodhdKey}
                  onClick={() => fetchEodhdMarketData()}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-40"
                >
                  {isSyncingMarket ? L.btnSyncingEodhd : L.btnSyncEodhd}
                </button>
              </div>

              {portfolioSnapshot.allWatchlistCandidates.length === 0 ? (
                <div className="p-8 text-center text-xs text-gray-400">
                  {L.wlEmpty}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-gray-50 dark:bg-slate-800/50 text-[10px] uppercase text-gray-400 border-b border-gray-200 dark:border-slate-800">
                      <tr>
                        <th className="p-2.5 w-10 text-center">{L.wlColActive}</th>
                        <th className="p-2.5">{L.wlColTitle}</th>
                        <th className="p-2.5">Ticker</th>
                        <th className="p-2.5 text-right">{L.wlColPrice}</th>
                        <th className="p-2.5 text-right">12M / RSI</th>
                        <th className="p-2.5 text-right">Dist. SMA200</th>
                        <th className="p-2.5 text-right">{L.wlColAction}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                      {portfolioSnapshot.allWatchlistCandidates.map(w => {
                        const included = !excludedWatchIds.has(w.id);
                        const md = w.ticker ? marketDataMap[w.ticker] : null;
                        const sb = sourceBadge(w.sourceKind);
                        return (
                          <tr key={w.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/40">
                            <td className="p-2.5 text-center">
                              <input
                                type="checkbox"
                                checked={included}
                                onChange={() => {
                                  const next = new Set(excludedWatchIds);
                                  if (next.has(w.id)) next.delete(w.id);
                                  else next.add(w.id);
                                  setExcludedWatchIds(next);
                                }}
                                className="accent-indigo-600 cursor-pointer"
                              />
                            </td>
                            <td className="p-2.5">
                              <div className="flex items-center gap-2">
                                {AssetLogo && (
                                  <AssetLogo node={w} logoCache={data?.logoCache} enabled={data?.settings?.showAssetLogos !== false} size={22} showMonogram={true} />
                                )}
                                <div className="min-w-0">
                              <div className="font-bold text-slate-800 dark:text-slate-100">{w.name}</div>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${sb.cls}`}>{sb.label}</span>
                                {w.bankName && <span className="text-[10px] text-gray-400">{w.bankName}</span>}
                              </div>
                                </div>
                              </div>
                            </td>
                            <td className="p-2.5 font-mono font-bold text-blue-600 dark:text-blue-400">{w.ticker || '—'}</td>
                            <td className="p-2.5 text-right font-mono">
                              {(md?.lastPrice || w.priceLocal) ? `${(md?.lastPrice || w.priceLocal).toFixed(2)} ${w.currency}` : '—'}
                            </td>
                            <td className="p-2.5 text-right font-mono">
                              {md ? (
                                <span>
                                  <span className={md.perf12M >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
                                    {md.perf12M !== null ? `${md.perf12M >= 0 ? '+' : ''}${md.perf12M}%` : '—'}
                                  </span>
                                  {md.rsi14 !== null && <span className="text-gray-400 ml-1.5">RSI {md.rsi14}</span>}
                                </span>
                              ) : '—'}
                            </td>
                            <td className="p-2.5 text-right font-mono">
                              {md?.distSma200Pct !== null && md?.distSma200Pct !== undefined ? (
                                <span className={md.distSma200Pct >= 0 ? 'text-emerald-600' : 'text-amber-600'}>
                                  {md.distSma200Pct >= 0 ? '+' : ''}{md.distSma200Pct}%
                                </span>
                              ) : '—'}
                            </td>
                            <td className="p-2.5 text-right">
                              {w.sourceKind === 'external' ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openWatchlistTargetPicker({ extId: w.id, assetName: w.name, ticker: w.ticker, currency: w.currency, assetClass: w.assetClass, referencePrice: md?.lastPrice || 0 }, false)}
                                    className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-[10px] font-bold transition-colors cursor-pointer"
                                  >
                                    {L.wlBtnToTree}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveExternalCandidate(w.id)}
                                    className="p-1 text-gray-400 hover:text-rose-600 cursor-pointer"
                                  >
                                    <Icon name="Trash" size={13} />
                                  </button>
                                </div>
                              ) : (
                                <span className="text-[10px] text-gray-400 font-mono">{L.wlInTreeBadge}</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* SUB-TAB 3: PAPER-TRADING LOG                                      */}
        {/* ================================================================= */}
        {activeSubTab === 'paperlog' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="px-4 py-3 bg-gray-50 dark:bg-slate-800/70 border-b border-gray-200 dark:border-slate-800 flex justify-between items-center">
              <span className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                {L.tabPaperLog} ({paperLog.length})
              </span>
              {eodhdKey && paperLog.length > 0 && (
                <button
                  type="button"
                  disabled={isSyncingMarket}
                  onClick={() => fetchEodhdMarketData(paperLog.map(p => p.ticker).filter(Boolean))}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold shadow-xs transition-colors cursor-pointer"
                >
                  {L.paperLiveCompare}
                </button>
              )}
            </div>

            {paperLog.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-400">{L.emptyPaperLog}</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 dark:bg-slate-800/50 text-[10px] uppercase text-gray-400 border-b border-gray-200 dark:border-slate-800">
                    <tr>
                      <th className="p-2.5">{L.paperColDate}</th>
                      <th className="p-2.5">{L.paperColAction}</th>
                      <th className="p-2.5">{L.paperColInstitute}</th>
                      <th className="p-2.5 text-right">{L.paperColShares}</th>
                      <th className="p-2.5 text-right">{L.paperColVolFees}</th>
                      <th className="p-2.5 text-right">{L.paperColPrice}</th>
                      <th className="p-2.5 text-right">{L.paperColPerf}</th>
                      <th className="p-2.5 text-right">{L.wlColAction}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                    {paperLog.map(entry => {
                      const livePx = entry.ticker ? marketDataMap[entry.ticker]?.lastPrice : null;
                      const perfPct = livePx && entry.entryPrice > 0
                        ? (((livePx - entry.entryPrice) / entry.entryPrice) * 100 * (['SELL', 'TRIM'].includes(String(entry.action).toUpperCase()) ? -1 : 1))
                        : null;
                      return (
                        <tr key={entry.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/40">
                          <td className="p-2.5 font-mono text-gray-500 whitespace-nowrap">{entry.date}</td>
                          <td className="p-2.5">
                            <div className="flex items-center gap-1.5">
                              {AssetLogo && (
                                <AssetLogo node={{ name: entry.assetName, ticker: entry.ticker }} logoCache={data?.logoCache} enabled={data?.settings?.showAssetLogos !== false} size={18} showMonogram={true} />
                              )}
                              <span className={`px-1.5 py-0.2 rounded text-[9px] font-black border ${actionStyle(entry.action)}`}>{getLocalizedActionLabel(entry.action)}</span>
                              <span className="font-bold text-slate-800 dark:text-slate-100">{entry.assetName}</span>
                              {entry.ticker && <span className="font-mono text-[10px] text-blue-500">{entry.ticker}</span>}
                            </div>
                            <div className="text-[10px] text-gray-400 line-clamp-1 mt-0.5">{entry.rationale}</div>
                          </td>
                          <td className="p-2.5 text-gray-600 dark:text-gray-300">{entry.bankName}</td>
                          <td className="p-2.5 text-right">
                            <input
                              type="number"
                              step="any"
                              min="0"
                              value={entry.estShares ?? ''}
                              onChange={e => handleUpdatePaperLogShares(entry.id, e.target.value)}
                              placeholder={L.paperSharesPlaceholder}
                              className="w-20 px-2 py-1 text-right font-mono text-xs font-bold rounded-lg border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                          </td>
                          <td className="p-2.5 text-right font-mono">
                            <div>{fmtCur(entry.orderVolumeBase)}</div>
                            <div className="text-[10px] text-gray-400">{L.paperFeeShort}: {entry.estimatedFeesBase} ({entry.feeDragPct}%)</div>
                          </td>
                          <td className="p-2.5 text-right font-mono">
                            {entry.entryPrice ? `${entry.entryPrice} ${entry.currency}` : '—'}
                            {livePx ? ` → ${livePx}` : ''}
                          </td>
                          <td className="p-2.5 text-right font-mono font-bold">
                            {perfPct !== null ? (
                              <span className={perfPct >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
                                {perfPct >= 0 ? '+' : ''}{perfPct.toFixed(2)}%
                              </span>
                            ) : '—'}
                          </td>
                          <td className="p-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handlePrepareBookingFromPaperLog(entry)}
                                className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold shadow-xs flex items-center gap-1 transition-colors cursor-pointer"
                                title={L.btnPrepareBooking}
                              >
                                <Icon name="PlusCircle" size={11} />
                                <span>{L.btnPrepareBooking}</span>
                              </button>
                              <button type="button" onClick={() => handleDeletePaperLog(entry.id)} className="p-1 text-gray-400 hover:text-rose-600 cursor-pointer">
                                <Icon name="Trash" size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* WATCHLIST-ZIEL AUSWAHLDIALOG (Freie Wahl von Bank & Kategorie im Baum) */}
      {watchlistPicker && (() => {
        const activeBanks = (data?.banks || []).filter(b => b && !b.isArchived);
        const selBank = activeBanks.find(b => b.id === watchlistPicker.bankId) || activeBanks[0] || null;
        const bankCats = selBank ? collectCategoriesInBank(selBank) : [];
        const isCreatingNewCat = watchlistPicker.categoryId === '__NEW__' || bankCats.length === 0;

        return (
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[210] p-4 animate-fade-in"
            onClick={() => setWatchlistPicker(null)}
          >
            <div
              className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md border border-gray-200 dark:border-slate-700 overflow-hidden flex flex-col"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex justify-between items-center px-4 py-3.5 border-b border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/50">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="p-1.5 rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400">
                    <Icon name="FolderPlus" size={16} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">{L.pickerTitle}</h3>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                      {watchlistPicker.rec.assetName || watchlistPicker.rec.name || watchlistPicker.rec.ticker}
                      {watchlistPicker.rec.ticker ? ` (${watchlistPicker.rec.ticker})` : ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setWatchlistPicker(null)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer"
                >
                  <Icon name="X" size={16} />
                </button>
              </div>

              <div className="p-5 space-y-4 text-xs">
                <p className="text-gray-600 dark:text-gray-300 leading-relaxed">{L.pickerDesc}</p>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5">
                    {L.pickerBankLabel}
                  </label>
                  <select
                    value={selBank?.id || ''}
                    onChange={e => {
                      const nextBankId = e.target.value;
                      const nextBank = activeBanks.find(b => b.id === nextBankId);
                      const nextCats = nextBank ? collectCategoriesInBank(nextBank) : [];
                      const prefCat = nextCats.find(c => /watch|aktie|stock|depot|wertschr/i.test(c.name || '')) || nextCats[0];
                      setWatchlistPicker(prev => ({
                        ...prev,
                        bankId: nextBankId,
                        categoryId: prefCat ? prefCat.id : '__NEW__'
                      }));
                    }}
                    className="w-full p-2.5 rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {activeBanks.map(b => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5">
                    {L.pickerCatLabel}
                  </label>
                  <select
                    value={isCreatingNewCat ? '__NEW__' : watchlistPicker.categoryId}
                    onChange={e => setWatchlistPicker(prev => ({ ...prev, categoryId: e.target.value }))}
                    className="w-full p-2.5 rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {bankCats.map(c => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                    <option value="__NEW__">{L.pickerNewCatOption}</option>
                  </select>
                </div>

                {isCreatingNewCat && (
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5">
                      {L.pickerNewCatLabel}
                    </label>
                    <input
                      type="text"
                      value={watchlistPicker.newCategoryName || ''}
                      onChange={e => setWatchlistPicker(prev => ({ ...prev, newCategoryName: e.target.value }))}
                      placeholder={L.pickerNewCatPlaceholder}
                      className="w-full p-2.5 rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                )}
              </div>

              <div className="px-4 py-3 border-t border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/50 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setWatchlistPicker(null)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  {L.pickerCancel}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmWatchlistPicker}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Icon name="Check" size={14} />
                  <span>{watchlistPicker.openBookingAfter ? L.pickerConfirmBook : L.pickerConfirmWatchlist}</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

if (typeof window !== 'undefined') {
  window.TradingAgentDashboard = TradingAgentDashboard;
}
module.exports = TradingAgentDashboard;
