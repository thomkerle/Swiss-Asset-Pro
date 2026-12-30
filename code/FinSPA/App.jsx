const React = require('react');
const { useState, useEffect, useRef } = React;

const getModule = (name, fallback) => {
  if (typeof window !== 'undefined' && window.__FinSPAModules) {
    const keys = Object.keys(window.__FinSPAModules);
    const foundKey = keys.find(k => k === name || k.endsWith('/' + name) || k.endsWith(name));
    if (foundKey) {
      if (typeof window.require === 'function') {
        try { return window.require(foundKey); } catch (e) { console.error("Fehler beim Laden:", e); }
      }
      return window.__FinSPAModules[foundKey].exports;
    }
  }
  try { return typeof fallback === 'function' ? fallback() : fallback; } catch (e) { return {}; }
};

const getRequire = () => { try { return require; } catch (e) { return () => ({}); } };
const safeRequire = getRequire();

const i18n = getModule('Translations.jsx', () => safeRequire('./internationalisation/Translations.jsx'));
const DataEngine = getModule('DataEngine.jsx', () => safeRequire('./data/DataEngine.jsx'));
const { initialData, generateId, getAllAssets, getAssetValueAtDate, getTotalWealthAtDate, generateMonthEnds, calcLinearRegression, calcExpRegression, formatCurrency, defaultBookingCategories, ensureDefaultAssetClasses } = DataEngine;
const FormatUtils = getModule('FormatUtils.js', () => safeRequire('./utils/FormatUtils.js')) || null;
const UndoRedoEngine = getModule('UndoRedoEngine.js', () => safeRequire('./utils/UndoRedoEngine.js')) || null;
const ProjectSecurityGuard = getModule('ProjectSecurityGuard.js', () => safeRequire('./utils/ProjectSecurityGuard.js')) || null;
const MenuBar = getModule('MenuBar.jsx', () => safeRequire('./components/MenuBar.jsx'));
const MarketRunningBar = getModule('MarketRunningBar.jsx', () => safeRequire('./components/MarketRunningBar.jsx')) || (() => null);
const TreeView = getModule('TreeView.jsx', () => safeRequire('./components/TreeView.jsx'));
const EditorArea = getModule('EditorArea.jsx', () => safeRequire('./components/EditorArea.jsx'));
const PropertyEditor = getModule('PropertyEditor.jsx', () => safeRequire('./components/PropertyEditor.jsx'));
const SettingsModal = getModule('SettingsModal.jsx', () => safeRequire('./components/SettingsModal.jsx'));
const HelpViewer = getModule('HelpViewer.jsx', () => safeRequire('./components/HelpViewer.jsx'));
const CsvEngine = getModule('CsvEngine.jsx', () => safeRequire('./components/CsvEngine.jsx'));
const ParqetModule = getModule('ParqetCsvImport.jsx', () => safeRequire('./components/ParqetCsvImport.jsx')) || {};
const Icon = getModule('Icons.jsx', () => safeRequire('./components/Icons.jsx'));
const PdfScanner = getModule('PdfScanner.jsx', () => safeRequire('./components/pdf/PdfScanner.jsx'));
const FormModal = getModule('FormModal.jsx', () => safeRequire('./components/FormModal.jsx'));
const FullPdfOrchestrator = getModule('FullPdfOrchestrator.jsx', () => safeRequire('./components/reports/FullPdfOrchestrator.jsx')) || (() => null);

// Stellt sicher, dass PdfToolkit.jsx Vorrang vor einer älteren PdfExportEngine hat
const PdfToolkitModule = getModule('PdfToolkit.jsx', () => safeRequire('./components/print/PdfToolkit.jsx'));
const PdfExportEngineModule = getModule('PdfExportEngine.js', () => safeRequire('./components/print/PdfExportEngine.jsx'));
const PdfExportEngine = (PdfToolkitModule && typeof PdfToolkitModule.exportReport === 'function') ? PdfToolkitModule : PdfExportEngineModule;
const CsvImportWizard = getModule('CsvImportWizard.jsx', () => safeRequire('./components/CsvImportWizard.jsx'));
const RecurringBookingEngine = getModule('RecurringBookingEngine.js', () => safeRequire('./components/RecurringBookingEngine.js')) || {};

if (typeof window !== 'undefined') {
  window.PdfToolkit = PdfExportEngine;
  window.PdfExportEngine = PdfExportEngine;
}

const importParqetCSV = ParqetModule.importParqetCSV || ParqetModule;

// --- MODULARISIERTE RC10 KERN-HELPER & DIALOGE ---
const EnvRuntime = getModule('EnvRuntime.js', () => safeRequire('./utils/EnvRuntime.js')) || {};
const Env = EnvRuntime.Env || {
  isCapacitor: () => false,
  isAndroid: () => false,
  isWebView: () => false,
  isElectron: () => false,
  isWeb: () => true
};
const FinBundleLogo = getModule('FinBundleLogo.jsx', () => safeRequire('./components/FinBundleLogo.jsx')) || (() => null);
const AboutDialog = getModule('AboutDialog.jsx', () => safeRequire('./components/AboutDialog.jsx')) || (() => null);
const ProjectMigration = getModule('ProjectMigration.js', () => safeRequire('./data/ProjectMigration.js')) || {};
const migrateProjectData = ProjectMigration.migrateProjectData || ((raw) => raw);
const computeDefaultDateRange = ProjectMigration.computeDefaultDateRange || (() => ({ from: `${new Date().getFullYear() - 1}-01-01`, to: new Date().toISOString().split('T')[0] }));
const JurisdictionRegistry = getModule('JurisdictionRegistry.js', () => safeRequire('./jurisdictions/JurisdictionRegistry.js')) || null;

const App = () => {
  const [fileHandle, setFileHandle] = useState(null);
  const [projectSessionKey, setProjectSessionKey] = useState(() => {
    if (typeof window !== 'undefined' && !window.__finbundleProjectSessionId) {
      window.__finbundleProjectSessionId = `proj_${Date.now()}_init`;
    }
    return 1;
  });
  
  const [data, setData] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const localData = localStorage.getItem('finbundle_pro_autosave') || localStorage.getItem('finspa_pro_autosave');
        if (localData) {
          const parsed = JSON.parse(localData);
          if (parsed && parsed.version) {
            return migrateProjectData(parsed);
          }
        }
      } catch (e) {
        console.error("[FinBundle] Autosave konnte nicht geladen werden:", e);
      }
    }
    return migrateProjectData(initialData);
  });

  // --- RESPONSIVE & ANDROID RUNTIME DETECTION ---
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window === 'undefined') return false;
    return Env.isAndroid() || window.innerWidth < 768;
  });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileReportsOpen, setIsMobileReportsOpen] = useState(false);
  const [isMobilePropsOpen, setIsMobilePropsOpen] = useState(false);
  const [isPropsVisible, setIsPropsVisible] = useState(() => {
    if (typeof window === 'undefined') return true;
    try {
      const saved = localStorage.getItem('finbundle_props_visible');
      return saved === null ? true : saved === 'true';
    } catch (e) { return true; }
  });
  const setPropsVisiblePersist = (nextVal) => {
    setIsPropsVisible(Boolean(nextVal));
    try { localStorage.setItem('finbundle_props_visible', String(Boolean(nextVal))); } catch (e) {}
  };
  const togglePropsVisible = () => {
    setIsPropsVisible(prev => {
      const next = !prev;
      try { localStorage.setItem('finbundle_props_visible', String(next)); } catch (e) {}
      return next;
    });
  };
  const [showRunningBar, setShowRunningBar] = useState(() => {
    if (typeof window === 'undefined') return true;
    try {
      const saved = localStorage.getItem('finbundle_running_bar_visible');
      return saved === null ? true : saved === 'true';
    } catch (e) { return true; }
  });

  const toggleRunningBar = () => {
    setShowRunningBar(prev => {
      const next = !prev;
      try { localStorage.setItem('finbundle_running_bar_visible', String(next)); } catch (e) {}
      return next;
    });
  };

  const [isPrivacyMode, setIsPrivacyMode] = useState(() =>
    typeof window !== 'undefined' && Boolean(window.__finspaPrivacyMode)
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPrivacyEvent = (e) => {
      setIsPrivacyMode(Boolean(e?.detail?.enabled ?? window.__finspaPrivacyMode));
    };
    window.addEventListener('finspa-privacy-change', onPrivacyEvent);
    return () => window.removeEventListener('finspa-privacy-change', onPrivacyEvent);
  }, []);

  const togglePrivacyMode = () => {
    setIsPrivacyMode(prev => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        window.__finspaPrivacyMode = next;
        window.dispatchEvent(new CustomEvent('finspa-privacy-change', { detail: { enabled: next } }));
      }
      return next;
    });
  };
  const [mobileMenuSection, setMobileMenuSection] = useState('main'); // 'main', 'file', 'reports', 'plugins'

  const [lang, setLang] = useState(() => data?.settings?.language || 'de');
  const [theme, setTheme] = useState('light');
  const [viewMode, setViewMode] = useState('vermoegen');
  const [activeReport, setActiveReport] = useState('allocation');
  const [selectedNode, setSelectedNode] = useState(null);
  const [isTreeVisible, setIsTreeVisible] = useState(() => {
    if (typeof window !== 'undefined' && (Env.isAndroid() || window.innerWidth < 768)) {
      return false; // Auf Android standardmäßig eingeklappt für freien Blick aufs Dashboard
    }
    return true;
  });
  const [showArchived, setShowArchived] = useState(false);
  const [expandedNodes, setExpandedNodes] = useState(() => {
    const defaults = {'root': true, 'bank_ubs': true, 'cat_ubs_alltag': true, 'cat_ubs_immo': true, 'broker_ibkr': true};
    if (typeof window === 'undefined') return defaults;
    try {
      const saved = localStorage.getItem('finbundle_tree_expanded_nodes');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (e) {}
    return defaults;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem('finbundle_tree_expanded_nodes', JSON.stringify(expandedNodes));
    } catch (e) {}
  }, [expandedNodes]);
  const [toasts, setToasts] = useState([]);
  
  const [lastAutoSave, setLastAutoSave] = useState(new Date());
  const undoStackRef = useRef(null);
  if (!undoStackRef.current && UndoRedoEngine && typeof UndoRedoEngine.createUndoRedoStack === 'function') {
    undoStackRef.current = UndoRedoEngine.createUndoRedoStack(30);
  }
  const [undoRedoState, setUndoRedoState] = useState({
    canUndo: false, canRedo: false, undoCount: 0, redoCount: 0, lastUndoLabel: '', lastRedoLabel: ''
  });

  const [dateRange, setDateRange] = useState(() => computeDefaultDateRange(data?.settings));
  const [modalObj, setModalObj] = useState(null);

  // Synchronisiert dateRange automatisch, sobald Standard-Startzeitpunkt in den Settings geändert oder ein Projekt geladen wird
  const reportStartSig = `${data?.settings?.reportStartMode || 'prev_year_start'}|${data?.settings?.reportStartDate || ''}`;
  useEffect(() => {
    setDateRange(computeDefaultDateRange(data?.settings));
  }, [reportStartSig]);

  // --- API HEALTH CHECK BEIM APP- & PROJEKTSTART ---
  const [apiHealth, setApiHealth] = useState({ checking: false, checkedAt: null, items: [] });
  const [isApiStatusOpen, setIsApiStatusOpen] = useState(false);

  const apiHealthSig = [
    data?.settings?.finApiKeys?.eodhd || '',
    data?.settings?.finApiKeys?.alphavantage || '',
    data?.settings?.aiApiKeys?.gemini || '',
    data?.settings?.aiApiKeys?.openai || '',
    data?.settings?.aiApiKeys?.anthropic || '',
    data?.settings?.aiEnabled !== false ? '1' : '0'
  ].join('|');

  const runApiHealthCheck = async (customSettings = null, forceFresh = false) => {
    const s = customSettings || data?.settings || {};
    const finKeys = s.finApiKeys || {};
    const aiKeys = s.aiApiKeys || {};
    const base = s.baseCurrency || 'CHF';
    const fxTestFrom = base === 'EUR' ? 'USD' : 'EUR';
    const isBrowserOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

    setApiHealth(prev => ({ ...prev, checking: true }));

    const fetchWithTimeout = async (url, options = {}, timeoutMs = 4500) => {
      const controller = new AbortController();
      const tId = setTimeout(() => controller.abort(), timeoutMs);
      const t0 = Date.now();
      try {
        const res = await fetch(url, {
          ...options,
          cache: 'no-store',
          signal: controller.signal
        });
        return { res, ms: Date.now() - t0 };
      } finally {
        clearTimeout(tId);
      }
    };

    const checks = [];

    // 1. Frankfurter FX API (immer aktiv für Wechselkurse — streng ohne Browser-Disk-Cache & mit Offline-Prüfung)
    checks.push((async () => {
      if (isBrowserOffline) {
        return { id: 'frankfurter', name: 'Frankfurter FX', status: 'error', ms: null, detail: 'Offline' };
      }
      try {
        const { res, ms } = await fetchWithTimeout(`https://api.frankfurter.dev/v1/latest?base=${fxTestFrom}&symbols=${base}`);
        if (res.ok) {
          const j = await res.json().catch(() => null);
          if (j && j.rates && j.rates[base]) {
            return { id: 'frankfurter', name: 'Frankfurter FX', status: 'ok', ms, detail: 'OK' };
          }
        }
        const fb = await fetchWithTimeout(`https://api.frankfurter.app/latest?base=${fxTestFrom}&symbols=${base}`);
        if (fb.res.ok) {
          const j2 = await fb.res.json().catch(() => null);
          if (j2 && j2.rates && j2.rates[base]) {
            return { id: 'frankfurter', name: 'Frankfurter FX', status: 'ok', ms: fb.ms, detail: 'Fallback (.app)' };
          }
        }
        return { id: 'frankfurter', name: 'Frankfurter FX', status: 'error', ms, detail: `HTTP ${res.status}` };
      } catch (e) {
        return { id: 'frankfurter', name: 'Frankfurter FX', status: 'error', ms: null, detail: e.name === 'AbortError' ? 'Timeout' : 'Offline' };
      }
    })());

    // 2. EODHD (kostenfreier /api/user Endpoint — verbraucht 0 Kurs-Quota!)
    if (finKeys.eodhd) {
      checks.push((async () => {
        if (isBrowserOffline) return { id: 'eodhd', name: 'EODHD', status: 'error', ms: null, detail: 'Offline' };
        try {
          const { res, ms } = await fetchWithTimeout(`https://eodhd.com/api/user?api_token=${encodeURIComponent(finKeys.eodhd)}&fmt=json`);
          if (res.ok) {
            const j = await res.json().catch(() => ({}));
            const left = (j.dailyRateLimit && j.apiRequests !== undefined) ? ` (${j.apiRequests}/${j.dailyRateLimit})` : '';
            return { id: 'eodhd', name: 'EODHD', status: 'ok', ms, detail: `OK${left}` };
          }
          return { id: 'eodhd', name: 'EODHD', status: 'error', ms, detail: res.status === 401 || res.status === 403 ? safeT('apiDetailInvalidKey', 'Key ungültig') : `HTTP ${res.status}` };
        } catch (e) {
          return { id: 'eodhd', name: 'EODHD', status: 'error', ms: null, detail: e.name === 'AbortError' ? 'Timeout' : 'Offline' };
        }
      })());
    }

    // 3. Alpha Vantage (mit 30-Min Cache online; offline immer sofort Offline melden!)
    if (finKeys.alphavantage) {
      checks.push((async () => {
        if (isBrowserOffline) return { id: 'alphavantage', name: 'Alpha Vantage', status: 'error', ms: null, detail: 'Offline' };
        const cacheKey = 'finbundle_av_health_' + String(finKeys.alphavantage).slice(-6);
        if (!forceFresh && typeof localStorage !== 'undefined') {
          try {
            const cached = JSON.parse(localStorage.getItem(cacheKey) || 'null');
            if (cached && (Date.now() - cached.ts < 30 * 60 * 1000)) return cached.result;
          } catch (e) {}
        }
        try {
          const { res, ms } = await fetchWithTimeout(`https://www.alphavantage.co/query?function=SYMBOL_SEARCH&keywords=MSFT&apikey=${encodeURIComponent(finKeys.alphavantage)}`);
          if (!res.ok) return { id: 'alphavantage', name: 'Alpha Vantage', status: 'error', ms, detail: `HTTP ${res.status}` };
          const j = await res.json().catch(() => ({}));
          let result;
          if (j.Note || j.Information) {
            result = { id: 'alphavantage', name: 'Alpha Vantage', status: 'warn', ms, detail: safeT('apiDetailRateLimit', 'Rate-Limit erreicht') };
          } else if (j['Error Message']) {
            result = { id: 'alphavantage', name: 'Alpha Vantage', status: 'error', ms, detail: safeT('apiDetailApiError', 'API-Fehler') };
          } else {
            result = { id: 'alphavantage', name: 'Alpha Vantage', status: 'ok', ms, detail: 'OK' };
          }
          try { localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), result })); } catch (e) {}
          return result;
        } catch (e) {
          return { id: 'alphavantage', name: 'Alpha Vantage', status: 'error', ms: null, detail: e.name === 'AbortError' ? 'Timeout' : 'Offline' };
        }
      })());
    }

    // 4. Google Gemini (kostenfreier /models Metadata-Endpoint)
    if (aiKeys.gemini) {
      checks.push((async () => {
        if (isBrowserOffline) return { id: 'gemini', name: 'Google Gemini', status: 'error', ms: null, detail: 'Offline' };
        try {
          const { res, ms } = await fetchWithTimeout(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(aiKeys.gemini)}`);
          if (res.ok) return { id: 'gemini', name: 'Google Gemini', status: 'ok', ms, detail: 'OK' };
          return { id: 'gemini', name: 'Google Gemini', status: 'error', ms, detail: res.status === 400 || res.status === 403 ? safeT('apiDetailInvalidKey', 'Key ungültig') : `HTTP ${res.status}` };
        } catch (e) {
          return { id: 'gemini', name: 'Google Gemini', status: 'error', ms: null, detail: e.name === 'AbortError' ? 'Timeout' : 'Offline' };
        }
      })());
    }

    // 5. OpenAI (kostenfreier /v1/models Metadata-Endpoint)
    if (aiKeys.openai) {
      checks.push((async () => {
        if (isBrowserOffline) return { id: 'openai', name: 'OpenAI', status: 'error', ms: null, detail: 'Offline' };
        try {
          const { res, ms } = await fetchWithTimeout('https://api.openai.com/v1/models', {
            headers: { Authorization: `Bearer ${aiKeys.openai}` }
          });
          if (res.ok) return { id: 'openai', name: 'OpenAI', status: 'ok', ms, detail: 'OK' };
          return { id: 'openai', name: 'OpenAI', status: 'error', ms, detail: res.status === 401 ? safeT('apiDetailInvalidKey', 'Key ungültig') : `HTTP ${res.status}` };
        } catch (e) {
          return { id: 'openai', name: 'OpenAI', status: 'error', ms: null, detail: e.name === 'AbortError' ? 'Timeout' : 'Offline' };
        }
      })());
    }

    // 6. Anthropic Claude (kostenfreier /v1/models Metadata-Endpoint)
    if (aiKeys.anthropic) {
      checks.push((async () => {
        if (isBrowserOffline) return { id: 'anthropic', name: 'Anthropic Claude', status: 'error', ms: null, detail: 'Offline' };
        try {
          const { res, ms } = await fetchWithTimeout('https://api.anthropic.com/v1/models', {
            headers: {
              'x-api-key': aiKeys.anthropic,
              'anthropic-version': '2023-06-01',
              'anthropic-dangerous-direct-browser-access': 'true'
            }
          });
          if (res.ok) return { id: 'anthropic', name: 'Anthropic Claude', status: 'ok', ms, detail: 'OK' };
          return { id: 'anthropic', name: 'Anthropic Claude', status: 'error', ms, detail: res.status === 401 ? safeT('apiDetailInvalidKey', 'Key ungültig') : `HTTP ${res.status}` };
        } catch (e) {
          return { id: 'anthropic', name: 'Anthropic Claude', status: 'error', ms: null, detail: e.name === 'AbortError' ? 'Timeout' : 'Offline' };
        }
      })());
    }

    // 7. Lokales Ollama (läuft lokal auf localhost — auch im Offline-Modus prüfbar)
    if (s.aiEnabled !== false) {
      const hasCloudAi = Boolean(aiKeys.gemini || aiKeys.openai || aiKeys.anthropic);
      checks.push((async () => {
        try {
          const { res, ms } = await fetchWithTimeout('http://localhost:11434/api/tags', {}, 2200);
          if (res.ok) {
            const j = await res.json().catch(() => ({}));
            const cnt = Array.isArray(j.models) ? j.models.length : 0;
            return { id: 'ollama', name: safeT('apiNameOllamaLocal', 'Ollama (Lokal)'), status: 'ok', ms, detail: `${cnt} ${safeT('apiDetailModels', 'Modell(e)')}`, optional: true };
          }
          return { id: 'ollama', name: 'Ollama (Lokal)', status: hasCloudAi ? 'info' : 'warn', ms, detail: `HTTP ${res.status}`, optional: hasCloudAi };
        } catch (e) {
          return { id: 'ollama', name: 'Ollama (Lokal)', status: hasCloudAi ? 'info' : 'warn', ms: null, detail: 'Offline', optional: hasCloudAi };
        }
      })());
    }

    const results = await Promise.all(checks);
    setApiHealth({ checking: false, checkedAt: new Date(), items: results });
  };

  useEffect(() => {
    const tId = setTimeout(() => { runApiHealthCheck(data?.settings, false); }, 500);
    return () => clearTimeout(tId);
  }, [apiHealthSig]);

  // Sofortiges Re-Check bei Wechsel zwischen Online- und Offline-Modus
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleNetChange = () => {
      runApiHealthCheck(data?.settings, true);
    };
    window.addEventListener('online', handleNetChange);
    window.addEventListener('offline', handleNetChange);
    return () => {
      window.removeEventListener('online', handleNetChange);
      window.removeEventListener('offline', handleNetChange);
    };
  }, [apiHealthSig]);

  // --- AUTOMATISCHE BUCHUNGEN (DAUERAUFTRÄGE) AM STICHTAG AUSFÜHREN ---
  const [appTodayStr, setAppTodayStr] = useState(() =>
    typeof RecurringBookingEngine.getLocalTodayStr === 'function'
      ? RecurringBookingEngine.getLocalTodayStr()
      : new Date().toISOString().split('T')[0]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const interval = setInterval(() => {
      const nowStr = typeof RecurringBookingEngine.getLocalTodayStr === 'function'
        ? RecurringBookingEngine.getLocalTodayStr()
        : new Date().toISOString().split('T')[0];
      setAppTodayStr(prev => (prev !== nowStr ? nowStr : prev));
    }, 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const recurringRulesSig = (data?.recurringBookings || [])
    .map(r => `${r.id}:${r.active !== false ? 1 : 0}:${r.assetId}:${r.targetAssetId || ''}:${r.frequency}:${r.dayMode}:${r.dayOfMonth}:${r.startDate}:${r.endDate || ''}:${r.lastExecutedDate || ''}:${r.amount}:${r.withholdingTax || 0}:${r.additionalTaxRetention || 0}`)
    .join('|');

  useEffect(() => {
    if (typeof RecurringBookingEngine.processDueRecurringBookings !== 'function') return;
    if (!Array.isArray(data?.recurringBookings) || data.recurringBookings.length === 0) return;
    const res = RecurringBookingEngine.processDueRecurringBookings(data, appTodayStr);
    if (res && res.changed) {
      setData(prev => ({
        ...prev,
        lastModified: new Date().toISOString(),
        banks: res.nextBanks,
        recurringBookings: res.nextRecurringBookings
      }));
      if (res.executedCount > 0) {
        setSelectedNode(prev => {
          if (!prev || prev.type !== 'asset') return prev;
          const findNode = (nodes) => {
            for (const n of (nodes || [])) {
              if (n.id === prev.id) return n;
              if (n.children) { const r = findNode(n.children); if (r) return r; }
            }
            return null;
          };
          const updated = findNode(res.nextBanks);
          return updated ? { ...updated, selectedBooking: prev.selectedBooking || null } : prev;
        });
        showToast(`${res.executedCount} ${safeT('msgRecurringExecuted', 'automatische Buchung(en) per Stichtag ausgeführt.')}`, 'success');
      }
    }
  }, [recurringRulesSig, appTodayStr]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      const mobileDetected = Env.isAndroid() || window.innerWidth < 768;
      setIsMobile(prev => {
        if (!prev && mobileDetected) {
          setIsTreeVisible(false);
        } else if (prev && !mobileDetected) {
          setIsTreeVisible(true);
          setIsMobileMenuOpen(false);
          setIsMobileReportsOpen(false);
          setIsMobilePropsOpen(false);
        }
        return mobileDetected;
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleSelectNode = (node) => {
    setSelectedNode(node);
    if (node) {
      setActiveReport(null);
      if (node.budgetType) {
        setViewMode('budget');
      } else {
        setViewMode('vermoegen');
      }
    }
    if (isMobile && node) {
      setIsTreeVisible(false);
      if (node.selectedBooking) {
        setIsMobilePropsOpen(true);
      }
    } else if (!isMobile && node && node.selectedBooking) {
      setPropsVisiblePersist(true);
    }
  };

  const handleSelectReport = (rep) => {
    setActiveReport(rep);
    if (isMobile && rep) {
      setIsTreeVisible(false);
      setIsMobileReportsOpen(false);
      setIsMobileMenuOpen(false);
    }
  };

  const handleSetLang = (newLang) => {
    setLang(newLang);
    setData(prev => ({
      ...prev,
      lastModified: new Date().toISOString(),
      settings: {
        ...(prev.settings || {}),
        language: newLang
      }
    }));
  };

  const activeJurisdiction = JurisdictionRegistry?.getActiveJurisdiction ? JurisdictionRegistry.getActiveJurisdiction(data?.settings) : null;
  if (typeof window !== 'undefined') {
    window.__finbundleLang = lang;
    window.__finbundleHomeCountry = data?.settings?.homeCountry || 'CH';
    window.__finbundleJurisdiction = activeJurisdiction;
    if (FormatUtils && typeof FormatUtils.syncFromSettings === 'function') {
      FormatUtils.syncFromSettings(data?.settings || {}, lang);
    }
  }
  const t = (key) => i18n[lang]?.[key] || i18n['de']?.[key] || key;
  const safeT = (key, fallback) => {
    const res = t(key);
    return (res && res !== key) ? res : fallback;
  };
  
  const fCurRaw = (val, cur = data.settings?.baseCurrency || 'CHF') => {
    if (val === null || val === undefined || isNaN(Number(val))) return val;
    if (FormatUtils && typeof FormatUtils.formatCurrency === 'function') {
      return FormatUtils.formatCurrency(Number(val), cur, data?.settings || {}, { lang });
    }
    return new Intl.NumberFormat(lang === 'de' ? 'de-CH' : 'en-CH', { 
      style: 'currency', 
      currency: cur,
      minimumFractionDigits: 2, 
      maximumFractionDigits: 2  
    }).format(Number(val));
  };

  const fCur = (val, cur = data.settings?.baseCurrency || 'CHF') => {
    if (val === null || val === undefined || isNaN(Number(val))) return val;
    if (isPrivacyMode) return `•••• ${cur}`;
    return fCurRaw(val, cur);
  };

  useEffect(() => {
    if (theme === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  }, [theme]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const loadScript = (url) => {
      return new Promise((resolve, reject) => {
        const existing = document.querySelector(`script[src="${url}"]`);
        if (existing) { resolve(); return; }
        
        const script = document.createElement('script');
        script.src = url;
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error(`Fehler: ${url}`));
        document.head.appendChild(script);
      });
    };

    const initializeCdns = async () => {
      try {
        if (!window.echarts) {
          const tempModule = window.module;
          const tempExports = window.exports;
          const tempDefine = window.define;
          window.module = undefined; window.exports = undefined; window.define = undefined;
          
          await loadScript('https://cdnjs.cloudflare.com/ajax/libs/echarts/5.5.0/echarts.min.js');
          
          window.module = tempModule; window.exports = tempExports; window.define = tempDefine;
        }
        
        if (!window.pdfMake || typeof window.pdfMake.createPdf !== 'function') {
          if (window.pdfMake) window.pdfMake = undefined;

          const tempModule = window.module;
          const tempExports = window.exports;
          const tempDefine = window.define;
          window.module = undefined; window.exports = undefined; window.define = undefined;

          await loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.2.7/pdfmake.min.js');
          await loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.2.7/vfs_fonts.js');
          
          window.module = tempModule; window.exports = tempExports; window.define = tempDefine;
        }

        if (window.pdfMake && window.pdfMake.vfs) {
          window.pdfMake.fonts = {
            Roboto: {
              normal: 'Roboto-Regular.ttf',
              bold: 'Roboto-Medium.ttf',
              italics: 'Roboto-Italic.ttf',
              bolditalics: 'Roboto-MediumItalic.ttf' 
            }
          };

          if (!window.pdfMake.__finbundleAndroidPatched) {
            const origCreatePdf = window.pdfMake.createPdf.bind(window.pdfMake);
            window.pdfMake.createPdf = function(...args) {
              const pdfInstance = origCreatePdf(...args);
              const origDownload = pdfInstance.download.bind(pdfInstance);
              pdfInstance.download = function(defaultFileName = 'FinBundle_Export.pdf', cb, options) {
                if (Env.isAndroid() && typeof window.finbundleSaveOrShare === 'function' && typeof pdfInstance.getBlob === 'function') {
                  pdfInstance.getBlob(async (blob) => {
                    const finalName = String(defaultFileName).endsWith('.pdf') ? defaultFileName : `${defaultFileName}.pdf`;
                    await window.finbundleSaveOrShare(blob, finalName, 'application/pdf');
                    if (typeof cb === 'function') cb();
                  }, options);
                } else {
                  origDownload(defaultFileName, cb, options);
                }
              };
              return pdfInstance;
            };
            window.pdfMake.__finbundleAndroidPatched = true;
          }
        }
      } catch (err) {
        console.error("[FinBundle Core] Fehler beim Laden der externen Kernbibliotheken:", err);
      }
    };

    initializeCdns();
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    const timer1 = setTimeout(() => { window.dispatchEvent(new Event('resize')); }, 50);
    const timer2 = setTimeout(() => { window.dispatchEvent(new Event('resize')); }, 350);
    
    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, [isTreeVisible, isPropsVisible, activeReport, viewMode, isMobile]);

  const latestDataRef = useRef(data);
  latestDataRef.current = data;

  useEffect(() => {
    const flushLocalSave = () => {
      try {
        localStorage.setItem('finbundle_pro_autosave', JSON.stringify(latestDataRef.current));
      } catch (e) {}
    };
    const onVisChange = () => {
      if (document.visibilityState === 'hidden') flushLocalSave();
    };
    window.addEventListener('beforeunload', flushLocalSave);
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      window.removeEventListener('beforeunload', flushLocalSave);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, []);

  useEffect(() => {
    const localTimer = setTimeout(() => {
      try {
        localStorage.setItem('finbundle_pro_autosave', JSON.stringify(data));
        setLastAutoSave(new Date());
      } catch (e) {
        console.error("[FinBundle] Fehler beim localStorage-Autosave:", e);
      }
    }, 350);

    const writeToDisk = async () => {
      if (fileHandle && fileHandle.name && fileHandle.name.endsWith('.json')) {
        try {
          const opts = { mode: 'readwrite' };
          if ((await fileHandle.queryPermission(opts)) === 'granted' || (await fileHandle.requestPermission(opts)) === 'granted') {
            const writable = await fileHandle.createWritable();
            await writable.write(JSON.stringify(data, null, 2));
            await writable.close();
            setLastAutoSave(new Date());
          }
        } catch (err) {
          console.error("[FinBundle] Direktes Dateisichern fehlgeschlagen:", err);
        }
      }
    };

    const diskTimer = setTimeout(writeToDisk, 600);
    return () => {
      clearTimeout(localTimer);
      clearTimeout(diskTimer);
    };
  }, [data, fileHandle]);

  const showToast = (message, type = 'success') => {
      const id = Date.now();
      setToasts(prev => [...prev, {id, message, type}]);
      setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  };

  useEffect(() => {
      if (typeof window !== 'undefined') {
          window.showToast = showToast;
          const startupRep = window.__finbundleLastSecurityReport;
          if (startupRep && startupRep.totalThreats > 0) {
              const parts = [];
              if (startupRep.quarantinedPlugins > 0) parts.push(`${startupRep.quarantinedPlugins} Plugin(s)`);
              if (startupRep.quarantinedWidgets > 0) parts.push(`${startupRep.quarantinedWidgets} KI-Widget(s)`);
              if (parts.length > 0) {
                  setTimeout(() => {
                      showToast(
                          `${safeT('msgSecurityBlockedOnLoad', 'Sicherheitsprüfung: Verdächtiger Code blockiert/unter Quarantäne')}: ${parts.join(', ')}`,
                          'warning'
                      );
                  }, 450);
              }
          }
      }
  }, []);

  const syncSelectedAfterRestore = (nextBanks, nextBudget) => {
    setSelectedNode(prev => {
      if (!prev || !prev.id) return prev;
      if (prev.budgetType && nextBudget) {
        for (const grp of ['incomeSources', 'expenses', 'subscriptions']) {
          const found = (nextBudget[grp] || []).find(i => i.id === prev.id);
          if (found) return { ...found, budgetType: grp };
        }
        return null;
      }
      const findInTree = (nodes) => {
        for (const n of (nodes || [])) {
          if (n.id === prev.id) return n;
          if (n.children) {
            const sub = findInTree(n.children);
            if (sub) return sub;
          }
        }
        return null;
      };
      const foundNode = findInTree(nextBanks || []);
      return foundNode ? { ...foundNode, selectedBooking: null } : null;
    });
  };

  const handleUndo = React.useCallback(() => {
    if (!undoStackRef.current) return;
    setData(prev => {
      const res = undoStackRef.current.undo(prev);
      if (!res) return prev;
      const restoredBanks = res.snapshot?.banks ?? prev.banks;
      const restoredBudget = res.snapshot?.budget ?? prev.budget;
      setTimeout(() => {
        setUndoRedoState(res.state);
        syncSelectedAfterRestore(restoredBanks, restoredBudget);
        showToast(`${safeT('msgUndone', 'Rückgängig')}: ${res.label}`, 'info');
      }, 0);
      return {
        ...prev,
        ...res.snapshot,
        lastModified: new Date().toISOString()
      };
    });
  }, [lang]);

  const handleRedo = React.useCallback(() => {
    if (!undoStackRef.current) return;
    setData(prev => {
      const res = undoStackRef.current.redo(prev);
      if (!res) return prev;
      const restoredBanks = res.snapshot?.banks ?? prev.banks;
      const restoredBudget = res.snapshot?.budget ?? prev.budget;
      setTimeout(() => {
        setUndoRedoState(res.state);
        syncSelectedAfterRestore(restoredBanks, restoredBudget);
        showToast(`${safeT('msgRedone', 'Wiederhergestellt')}: ${res.label}`, 'info');
      }, 0);
      return {
        ...prev,
        ...res.snapshot,
        lastModified: new Date().toISOString()
      };
    });
  }, [lang]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleKeyDownSave = (e) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === 's') {
        e.preventDefault();
        handleSaveProject(false);
        return;
      }
      const tgt = e.target;
      const tag = tgt?.tagName ? tgt.tagName.toLowerCase() : '';
      const isEditable = tag === 'input' || tag === 'textarea' || tag === 'select' || tgt?.isContentEditable;
      if (isEditable) return;

      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', handleKeyDownSave);
    return () => window.removeEventListener('keydown', handleKeyDownSave);
  }, [data, fileHandle, handleUndo, handleRedo]);

  const handlePrint = () => {
      if (typeof window !== 'undefined') {
          if (Env.isAndroid()) {
              handleExportPDF();
          } else if (window.finspaHostAPI && typeof window.finspaHostAPI.send === 'function') {
              window.finspaHostAPI.send('window-control', 'print');
          } else if (window.chrome && window.chrome.webview) {
              window.chrome.webview.postMessage({ command: 'print' });
          } else {
              window.print();
          }
      }
  };

  const handleExportPDF = () => {
      if (!activeReport && selectedNode && selectedNode.type === 'asset') {
          const allIds = [
              ...(selectedNode.balances || []).map(b => b.id),
              ...(selectedNode.bookings || []).map(b => b.id)
          ];
          setModalObj({ type: 'printAssetBookings', assetId: selectedNode.id, filteredIds: allIds });
          return;
      }
      if (viewMode === 'plugin') {
          const iframe = document.getElementById('active-plugin-iframe');
          if (iframe && iframe.contentWindow) {
              iframe.contentWindow.postMessage({ type: 'TRIGGER_PLUGIN_PDF' }, '*');
              showToast(t('msgExportingPdf') || "PDF-Generierung gestartet...", "success");
              return;
          }
      }
      if (!activeReport) {
          showToast(t('msgExportingPdf') || "PDF-Generierung gestartet...", "success");
          window.dispatchEvent(new CustomEvent('triggerPdfExport'));
          return;
      }
      showToast(t('msgExportingPdf') || "PDF-Generierung gestartet...", "success");
      window.dispatchEvent(new CustomEvent('triggerPdfExport'));
  };

  const handleExportExcel = async () => {
      try {
          showToast(safeT('msgExportingExcel', "Excel-Export gestartet..."), "info");
          let ExcelExportEngine;
          if (typeof window !== 'undefined' && window.__FinSPAModules) {
              const keys = Object.keys(window.__FinSPAModules);
              const foundKey = keys.find(k => k.endsWith('ExcelExportEngine.jsx'));
              if (foundKey && typeof window.require === 'function') ExcelExportEngine = window.require(foundKey);
          }
          if (!ExcelExportEngine) {
              try { ExcelExportEngine = safeRequire('./components/print/ExcelExportEngine.jsx'); } 
              catch(err) { ExcelExportEngine = safeRequire('./print/ExcelExportEngine.jsx'); }
          }
          if (!ExcelExportEngine || typeof ExcelExportEngine.exportPortfolio !== 'function') {
              throw new Error(safeT('errExcelEngineMissing', "ExcelExportEngine.jsx konnte nicht gefunden oder geladen werden."));
          }
          const blob = await ExcelExportEngine.exportPortfolio(data, DataEngine, t);
          const fileName = `FinBundle_Portfolio_${new Date().toISOString().split('T')[0]}.xlsx`;
          if (typeof window !== 'undefined' && typeof window.finbundleSaveOrShare === 'function') {
              await window.finbundleSaveOrShare(blob, fileName, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
          } else {
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = fileName;
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              URL.revokeObjectURL(url);
          }
          showToast(safeT('msgExportExcelSuccess', "Excel-Export erfolgreich!"), "success");
      } catch (err) {
          console.error("[FinBundle] Excel Export Error:", err);
          showToast(safeT('msgExportExcelError', "Fehler beim Excel-Export: ") + err.message, "error");
      }
  };

  const resetProjectRuntimeCaches = () => {
      const nextSessionId = `proj_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      if (undoStackRef.current) setUndoRedoState(undoStackRef.current.clear());
      if (typeof window !== 'undefined') {
          window.__finbundleProjectSessionId = nextSessionId;
          try { delete window.__finbundleTradingAgentCache; } catch (e) { window.__finbundleTradingAgentCache = null; }
          try {
              if (typeof window.__finbundleResetLiveEditorCache === 'function') {
                  window.__finbundleResetLiveEditorCache(nextSessionId);
              }
          } catch (e) {}
          try {
              localStorage.removeItem('finbundle_recent_assets');
              localStorage.removeItem('finbundle_activity_history');
              localStorage.removeItem('finbundle_tree_expanded_nodes');
              localStorage.removeItem('finspa_pro_autosave');
          } catch (e) {}
          try {
              window.dispatchEvent(new CustomEvent('finbundle-project-reset', { detail: { sessionId: nextSessionId } }));
          } catch (e) {}
      }
      setSelectedNode(null);
      setExpandedNodes({});
      setModalObj(null);
      setIsMobileMenuOpen(false);
      setIsMobilePropsOpen(false);
      setIsMobileReportsOpen(false);
      setActiveReport('allocation');
      setViewMode('vermoegen');
      setProjectSessionKey(k => k + 1);
  };

  const handleNewProject = () => {
      if (window.confirm(t('msgNewProjectWarning') || 'Achtung: Alle nicht gespeicherten Änderungen gehen verloren. Neues Projekt starten?')) {
          resetProjectRuntimeCaches();
          setFileHandle(null);
          const freshProject = {
              version: "Version 1.0.0 RC14", lastModified: new Date().toISOString(), settings: data.settings, 
              banks: [], recurringBookings: [], budget: { incomeSources: [], expenses: [], subscriptions: [] },
              goals: { fire: { target: 0, year: new Date().getFullYear() + 15 } }, scenarios: [],
              alerts: [], logoCache: {}, plugins: [], tradingAgentLog: [], tradingAgentHistory: [],
              aiContext: { history: [], apiMessages: [] }
          };
          setData(freshProject);
          setDateRange(computeDefaultDateRange(freshProject.settings));
          try { localStorage.setItem('finbundle_pro_autosave', JSON.stringify(freshProject)); } catch (e) {}
          showToast(t('msgNewProjectSuccess') || 'Neues Projekt erstellt', "success");
      }
  };

  const notifyProjectSecurityAudit = () => {
    try {
      const rep = typeof window !== 'undefined' ? window.__finbundleLastSecurityReport : null;
      if (rep && rep.totalThreats > 0) {
        const parts = [];
        if (rep.quarantinedPlugins > 0) parts.push(`${rep.quarantinedPlugins} Plugin(s)`);
        if (rep.quarantinedWidgets > 0) parts.push(`${rep.quarantinedWidgets} KI-Widget(s)`);
        if (rep.strippedKeys > 0) parts.push(`${rep.strippedKeys} JSON-Key(s)`);
        if (rep.strippedLogos > 0) parts.push(`${rep.strippedLogos} SVG/Logo(s)`);
        showToast(
          `${safeT('msgSecurityBlockedOnLoad', 'Sicherheitsprüfung: Verdächtiger Code blockiert/unter Quarantäne')}: ${parts.join(', ')}`,
          'warning'
        );
      }
    } catch (e) {}
  };

  const handleOpenProject = async (e) => {
    if (typeof window.showOpenFilePicker === 'function' && (!e || !e.target || !e.target.files)) {
      try {
        const [handle] = await window.showOpenFilePicker({
          types: [{ description: safeT('fileDescProject', 'FinBundle Projekt'), accept: { 'application/json': ['.json'], 'application/zip': ['.zip'] } }],
          multiple: false
        });
        const file = await handle.getFile();
        const isZip = file.name.endsWith('.zip');

        if (isZip) {
            const buffer = await file.arrayBuffer();
            setModalObj({
                type: 'pinPrompt',
                action: 'open',
                onConfirm: async (pin) => {
                    try {
                        if (typeof window.CryptoJS === 'undefined') throw new Error(t('msgCryptoNotLoaded') || "CryptoJS ist nicht geladen.");
                        if (typeof window.JSZip === 'undefined') throw new Error(t('msgZipNotLoaded') || "JSZip ist nicht geladen.");

                        const zip = await window.JSZip.loadAsync(buffer);
                        const encryptedData = await zip.file("project.data.enc").async("string");
                        const bytes = window.CryptoJS.AES.decrypt(encryptedData, pin);
                        const content = bytes.toString(window.CryptoJS.enc.Utf8);
                        
                        if (!content) throw new Error(t('msgWrongPin') || "Falscher PIN oder beschädigte Datei.");
                        
                        const imported = JSON.parse(content);
                        if (imported && imported.version) {
                            const safeBudget = {
                                incomeSources: imported.budget?.incomeSources || [],
                                expenses: imported.budget?.expenses || [],
                                subscriptions: imported.budget?.subscriptions || []
                            };
                            imported.budget = safeBudget;
                            resetProjectRuntimeCaches();
                            setFileHandle(handle); 
                            const mig = migrateProjectData(imported); setData(mig); setDateRange(computeDefaultDateRange(mig?.settings)); runApiHealthCheck(mig?.settings, true);
                            if (imported.settings?.language) setLang(imported.settings.language);
                            showToast(t('msgOpenSuccess') || "Erfolgreich geöffnet", "success");
                            notifyProjectSecurityAudit();
                        }
                    } catch (err) {
                        showToast((t('msgOpenError') || "Fehler beim Öffnen: ") + err.message, "error");
                    }
                }
            });
            return;
        } else {
            const content = await file.text();
            const imported = JSON.parse(content);
            if (imported && imported.version) {
              const safeBudget = {
                  incomeSources: imported.budget?.incomeSources || [],
                  expenses: imported.budget?.expenses || [],
                  subscriptions: imported.budget?.subscriptions || []
              };
              imported.budget = safeBudget;
              resetProjectRuntimeCaches();
              setFileHandle(handle); 
              const mig = migrateProjectData(imported); setData(mig); setDateRange(computeDefaultDateRange(mig?.settings)); runApiHealthCheck(mig?.settings, true);
              if (imported.settings?.language) setLang(imported.settings.language);
              showToast(t('msgOpenSuccess') || "Erfolgreich geöffnet", "success");
              notifyProjectSecurityAudit();
            }
        }
      } catch (err) {
        if (err.name !== 'AbortError') showToast((t('msgOpenError') || "Fehler beim Öffnen: ") + err.message, "error");
      }
      return;
    }

    const file = e?.target?.files?.[0];
    if (!file) return;
    
    const isZip = file.name.endsWith('.zip');
    const reader = new FileReader();
    
    reader.onload = async (event) => {
      try {
        if (isZip) {
            setModalObj({
                type: 'pinPrompt',
                action: 'open',
                onConfirm: async (pin) => {
                    try {
                        if (typeof window.CryptoJS === 'undefined') throw new Error(t('msgCryptoNotLoaded') || "CryptoJS ist nicht geladen.");
                        if (typeof window.JSZip === 'undefined') throw new Error(t('msgZipNotLoaded') || "JSZip ist nicht geladen.");

                        const zip = await window.JSZip.loadAsync(event.target.result);
                        const encryptedData = await zip.file("project.data.enc").async("string");
                        const bytes = window.CryptoJS.AES.decrypt(encryptedData, pin);
                        const content = bytes.toString(window.CryptoJS.enc.Utf8);
                        
                        if (!content) throw new Error(t('msgWrongPin') || "Falscher PIN o. beschädigte Datei.");
                        
                        const imported = JSON.parse(content);
                        if (imported.version) {
                            const safeBudget = {
                                incomeSources: imported.budget?.incomeSources || [],
                                expenses: imported.budget?.expenses || [],
                                subscriptions: imported.budget?.subscriptions || []
                            };
                            imported.budget = safeBudget;
                            resetProjectRuntimeCaches();
                            setFileHandle(null);
                            const mig = migrateProjectData(imported); setData(mig); setDateRange(computeDefaultDateRange(mig?.settings)); runApiHealthCheck(mig?.settings, true);
                            if (imported.settings?.language) setLang(imported.settings.language);
                            showToast(t('msgOpenSuccess') || "Erfolgreich geöffnet", "success");
                            notifyProjectSecurityAudit();
                        } else {
                            throw new Error(t('msgInvalidVersion') || "Ungültige Version.");
                        }
                    } catch (err) {
                        showToast((t('msgOpenError') || "Fehler beim Öffnen: ") + err.message, "error");
                    }
                }
            });
            return;
        } else {
            const content = event.target.result;
            const imported = JSON.parse(content);
            if (imported.version) {
              const safeBudget = {
                  incomeSources: imported.budget?.incomeSources || [],
                  expenses: imported.budget?.expenses || [],
                  subscriptions: imported.budget?.subscriptions || []
              };
              imported.budget = safeBudget;
              resetProjectRuntimeCaches();
              setFileHandle(null);
              const mig = migrateProjectData(imported); setData(mig); setDateRange(computeDefaultDateRange(mig?.settings)); runApiHealthCheck(mig?.settings, true);
              if (imported.settings?.language) setLang(imported.settings.language);
              showToast(t('msgOpenSuccess') || "Erfolgreich geöffnet", "success");
              notifyProjectSecurityAudit();
            } else {
                throw new Error(t('msgInvalidVersion') || "Ungültige Version.");
            }
        }
      } catch (err) { 
        showToast((t('msgError') || "Fehler: ") + err.message, "error"); 
      }
    };
    
    if (isZip) {
        reader.readAsArrayBuffer(file);
    } else {
        reader.readAsText(file); 
    }
    
    if (e?.target) e.target.value = null; 
  };

  const handleSaveProject = async (saveAs = false) => {
    let isZip = false;
    if (!saveAs && fileHandle) {
        isZip = fileHandle.name.endsWith('.zip');
    } else {
        isZip = data.settings?.saveMethod === 'zip';
    }

    let targetHandle = saveAs ? null : fileHandle;

    if ((saveAs || !targetHandle) && window.showSaveFilePicker && !Env.isAndroid()) {
        try {
            targetHandle = await window.showSaveFilePicker({
                suggestedName: targetHandle ? targetHandle.name : `FinBundle_Projekt_${new Date().toISOString().split('T')[0]}.${isZip ? 'zip' : 'json'}`,
                types: isZip
                    ? [{ description: safeT('fileDescEncrypted', 'FinBundle Verschlüsselt'), accept: { 'application/zip': ['.zip'] } }]
                    : [{ description: safeT('fileDescProject', 'FinBundle Projekt'), accept: { 'application/json': ['.json'] } }]
            });
        } catch (err) {
            if (err.name !== 'AbortError') {
                console.error("[FinBundle Diagnose] FilePicker Fehler:", err);
                showToast((t('msgSaveError') || "Fehler beim Dateidialog: ") + err.message, "error");
            }
            return;
        }
    }

    const jsonStr = JSON.stringify(data, null, 2);

    const triggerBrowserDownload = async (content, zipped) => {
        const mime = zipped ? "application/zip" : "application/json";
        const fileName = `FinBundle_Projekt_${new Date().toISOString().split('T')[0]}.${zipped ? 'zip' : 'json'}`;
        const blob = new Blob([content], { type: mime });
        if (typeof window !== 'undefined' && typeof window.finbundleSaveOrShare === 'function') {
            await window.finbundleSaveOrShare(blob, fileName, mime);
        } else {
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = fileName;
            a.click();
        }
        showToast(zipped ? (t('msgZipExportSuccess') || "Projekt verschlüsselt exportiert") : (t('msgSaveSuccess2') || "Projekt erfolgreich exportiert"), "success");
        setLastAutoSave(new Date());
    };

    const executeWrite = async (pin) => {
        try {
            let finalContent;
            if (isZip) {
                if (typeof window.CryptoJS === 'undefined') throw new Error(t('msgCryptoNotLoaded') || "CryptoJS ist nicht geladen.");
                if (typeof window.JSZip === 'undefined') throw new Error(t('msgZipNotLoaded') || "JSZip ist nicht geladen.");
                
                const encrypted = window.CryptoJS.AES.encrypt(jsonStr, pin).toString();
                const zip = new window.JSZip();
                zip.file("project.data.enc", encrypted);
                finalContent = await zip.generateAsync({ type: "uint8array" });
            } else {
                finalContent = jsonStr;
            }

            if (Env.isCapacitor() || Env.isAndroid()) {
                await triggerBrowserDownload(finalContent, isZip);
            } 
            else if (targetHandle && window.showSaveFilePicker) {
                const opts = { mode: 'readwrite' };
                if ((await targetHandle.queryPermission(opts)) !== 'granted') {
                    if ((await targetHandle.requestPermission(opts)) !== 'granted') {
                        throw new Error(t('msgPermissionDenied') || "Keine Schreibberechtigung für die Datei.");
                    }
                }
                const writable = await targetHandle.createWritable();
                await writable.write(isZip ? finalContent : jsonStr);
                await writable.close();
                
                setFileHandle(targetHandle);
                showToast(isZip ? (t('msgZipExportSuccess') || "Projekt verschlüsselt gespeichert") : (t('msgSaveSuccess2') || "Projekt erfolgreich gespeichert"), "success");
                setLastAutoSave(new Date());
            } 
            else {
                await triggerBrowserDownload(finalContent, isZip);
            }
        } catch (error) {
            console.error("[FinBundle Diagnose] Speicherfehler:", error);
            showToast((t('msgSaveError') || "Fehler beim Speichern: ") + error.message, "error");
        }
    };

    if (isZip) {
        setModalObj({
            type: 'pinPrompt',
            action: 'save',
            onConfirm: (pin) => {
                showToast(t('msgEncrypting') || "Verschlüsselung wird durchgeführt...", "success");
                executeWrite(pin);
            }
        });
    } else {
        executeWrite(null);
    }
  };

  const handleExportCSV = async () => {
      try {
          const csvStr = CsvEngine.exportCSV(data);
          const fileName = `FinBundle_Buchungen_${new Date().toISOString().split('T')[0]}.csv`;
          const blob = new Blob([csvStr], { type: "text/csv;charset=utf-8;" });
          if (typeof window !== 'undefined' && typeof window.finbundleSaveOrShare === 'function') {
              await window.finbundleSaveOrShare(blob, fileName, "text/csv;charset=utf-8;");
          } else {
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = fileName;
              a.click();
          }
          showToast(t('msgCsvSuccess') || 'Export erfolgreich', "success");
       } catch (e) { showToast(t('msgCsvError') || 'Export Fehler', "error"); }
  };

  const handleImportParqetCSV = (e) => {
    const target = e.target;
    const file = target.files[0];
    if (!file) {
      console.warn("[FinBundle Diagnose] Keine Datei ausgewählt.");
      return;
    }

    if (typeof importParqetCSV !== 'function') {
      showToast(t('msgImportModuleError') || 'Import Modul Fehler', "error");
      target.value = null;
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const csvContent = event.target.result;
        if (!csvContent) {
          showToast(t('msgFileEmpty') || 'Datei leer', "error");
          target.value = null;
          return;
        }
        
        const importedBanks = importParqetCSV(csvContent, t);
        if (importedBanks && importedBanks.length > 0) {
          updateTreeData({ banks: [...(data?.banks || []), ...importedBanks] }, { historyLabel: 'Parqet.de Import' });
          showToast(t('msgParqetSuccess') || 'Import erfolgreich', "success");
        } else {
          showToast(t('msgNoValidAssets') || 'Keine Daten gefunden', "error");
        }
      } catch (err) {
        showToast(`${t('msgProcessErrorPrefix') || 'Fehler: '}${err.message}`, "error");
      }
      target.value = null;
    };
    reader.onerror = () => showToast(t('msgFileReadError') || 'Lese-Fehler', "error");
    reader.readAsText(file, 'UTF-8');
  };

  const handleImportCSV = (e) => { e.target.value = null; alert(t('msgCsvNotSupported') || 'Noch nicht unterstützt'); };

  const updateTreeData = (newData, options = {}) => setData(prev => {
      const skipHistory = Boolean(options?.skipHistory);
      if (!skipHistory && undoStackRef.current && UndoRedoEngine?.hasTrackedKeys?.(newData)) {
          const label = options?.historyLabel || UndoRedoEngine.inferChangeLabel(newData, prev);
          const nextState = undoStackRef.current.push(prev, label, options?.coalesce !== false);
          setTimeout(() => setUndoRedoState(nextState), 0);
      }
      return {
          ...prev,
          lastModified: new Date().toISOString(),
          ...newData
      };
  });

  const handlePropChangeTree = (id, key, val) => {
      const updateRecursive = (nodes) => nodes.map(n => {
          if (n.id === id) return { ...n, [key]: val };
          if (n.children) return { ...n, children: updateRecursive(n.children) };
          return n;
      });
      updateTreeData({ banks: updateRecursive(data.banks) });
      if (selectedNode && selectedNode.id === id) setSelectedNode(prev => ({ ...prev, [key]: val }));
  };

  const toggleExpand = (id, e) => { e.stopPropagation(); setExpandedNodes(prev => ({...prev, [id]: !prev[id]})); };
  const requestDeleteNode = (node) => { setModalObj({ type: 'deleteNode', node }); };

  const actuallyDeleteNode = (nodeOrId) => {
       const idToDelete = typeof nodeOrId === 'string' ? nodeOrId : nodeOrId.id;
       if (typeof nodeOrId === 'string' || nodeOrId.type) {
           const recursiveFilter = (nodes) => nodes.filter(n => n.id !== idToDelete).map(n => ({
             ...n, children: n.children ? recursiveFilter(n.children) : undefined
           }));
           updateTreeData({ banks: recursiveFilter(data.banks) });
       } else if (nodeOrId.budgetType) {
           const newBudget = { ...data.budget };
           ['incomeSources', 'expenses', 'subscriptions'].forEach(grp => { newBudget[grp] = newBudget[grp].filter(i => i.id !== idToDelete); });
           updateTreeData({ budget: newBudget });
       }
       if (selectedNode && selectedNode.id === idToDelete) setSelectedNode(null);
  };

  const syncExchangeRates = (currency, rate) => {
    const recursiveUpdate = (nodes) => nodes.map(n => {
      if (n.type === 'asset' && n.currency === currency) return { ...n, exchangeRate: rate };
      if (n.children) return { ...n, children: recursiveUpdate(n.children) };
      return n;
    });
    updateTreeData({ banks: recursiveUpdate(data.banks) }); showToast(t('msgRatesSynced') || 'Kurse synchronisiert', "success");
  };

  const ModalHandler = () => {
      if (!modalObj || typeof modalObj !== 'object' || !modalObj.type) return null;

      if (modalObj.type === 'pinPrompt') {
          return (
              <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
                  <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl w-full max-w-sm border border-gray-200 dark:border-slate-700 overflow-hidden">
                      <div className="p-3.5 border-b border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/50 flex items-center gap-2">
                          <Icon name="Lock" className="text-blue-500" />
                          <h3 className="font-bold text-base">
                              {modalObj.action === 'save' ? (t('titleZipEncrypt') || 'Projekt verschlüsseln') : (t('titleZipDecrypt') || 'Projekt entschlüsseln')}
                          </h3>
                      </div>
                      <div className="p-5">
                          <p className="text-xs text-gray-700 dark:text-gray-300 mb-2.5">{t('labelEnterPin') || 'Bitte PIN eingeben:'}</p>
                          <input 
                              type="password" 
                              id="zip-pin-input"
                              autoFocus
                              className="w-full p-2 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 bg-transparent text-sm" 
                              onKeyDown={(e) => {
                                  if (e.key === 'Enter') document.getElementById('btn-submit-pin').click();
                              }}
                          />
                      </div>
                      <div className="p-3.5 border-t border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/50 flex justify-end gap-2">
                          <button onClick={() => setModalObj(null)} className="px-3.5 py-1.5 bg-gray-200 hover:bg-gray-300 text-gray-800 dark:bg-slate-700 dark:hover:bg-slate-600 dark:text-gray-200 font-bold rounded-lg transition-colors text-xs">
                              {t('btnCancel') || 'Abbrechen'}
                          </button>
                          <button 
                              id="btn-submit-pin"
                              onClick={() => {
                                  const pin = document.getElementById('zip-pin-input').value;
                                  if (pin) {
                                      setModalObj(null);
                                      modalObj.onConfirm(pin); 
                                  }
                              }} 
                              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg transition-colors text-xs">
                              {t('btnConfirm') || 'Bestätigen'}
                          </button>
                      </div>
                  </div>
              </div>
          );
      }

      if (modalObj.type === 'pdfImport') {
          return <PdfScanner setModalObj={setModalObj} data={data} updateTreeData={updateTreeData} selectedNode={selectedNode} setSelectedNode={handleSelectNode} fCur={fCur} showToast={showToast} t={t} />;
      }

      if (modalObj.type === 'csvImport') {
          return <CsvImportWizard data={data} updateTreeData={updateTreeData} setModalObj={setModalObj} showToast={showToast} t={t} />;
      }

      if (modalObj.type === 'settings') {
          return <SettingsModal data={data} updateTreeData={updateTreeData} setModalObj={setModalObj} showToast={showToast} defaultBookingCategories={defaultBookingCategories} t={t} />;
      }
      
      if (modalObj.type === 'help') {
          return <HelpViewer setModalObj={setModalObj} lang={lang} />;
      }

      if (modalObj.type === 'about') {
          return <AboutDialog setModalObj={setModalObj} t={t} />;
      }

      if (modalObj.type === 'deleteNode') {
          const node = modalObj.node;
          return (
              <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
                  <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl w-full max-w-sm border border-gray-200 dark:border-slate-700 overflow-hidden">
                      <div className="p-3.5 border-b border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/50 flex items-center gap-2">
                          <Icon name="Trash" className="text-red-500" />
                          <h3 className="font-bold text-base">{t('deleteNodeTitle') || 'Löschen'}</h3>
                      </div>
                      <div className="p-5 text-xs text-gray-700 dark:text-gray-300">
                          <p>{t('deleteNodeConfirmPrefix') || 'Möchten Sie'} <strong>{node.name}</strong> {t('deleteNodeConfirmSuffix') || 'wirklich löschen?'}</p>
                      </div>
                      <div className="p-3.5 border-t border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/50 flex flex-col gap-1.5">
                          {!node.isArchived && !node.budgetType && (
                              <button onClick={() => { handlePropChangeTree(node.id, 'isArchived', true); setModalObj(null); showToast(t('msgArchived') || 'Archiviert', "success"); }} className="w-full py-2 bg-yellow-100 hover:bg-yellow-200 text-yellow-800 font-bold rounded-lg transition-colors text-xs">
                                  {t('btnArchiveOnly') || 'Archivieren'}
                              </button>
                          )}
                          <button onClick={() => { actuallyDeleteNode(node); setModalObj(null); showToast(t('msgDeletedPermanent') || 'Gelöscht', "success"); }} className="w-full py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg transition-colors text-xs">
                              {t('btnDeletePermanent') || 'Löschen'}
                          </button>
                          <button onClick={() => setModalObj(null)} className="w-full py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 dark:bg-slate-700 dark:hover:bg-slate-600 dark:text-gray-200 font-bold rounded-lg transition-colors text-xs">
                                  {t('btnCancel') || 'Abbrechen'}
                          </button>
                      </div>
                  </div>
              </div>
          );
      }

      return <FormModal 
          key={`${modalObj.type}_${modalObj.assetId || modalObj.parentId || modalObj.item?.id || 'new'}`}
          data={data} 
          modalObj={modalObj} 
          setModalObj={setModalObj} 
          selectedNode={selectedNode} 
          setSelectedNode={handleSelectNode} 
          updateTreeData={updateTreeData} 
          t={t} 
          defaultBookingCategories={defaultBookingCategories} 
      />;
  };

  const baseCur = data?.settings?.baseCurrency || 'CHF';
  
  const flatAssets = typeof getAllAssets === 'function' ? getAllAssets(data?.banks || []) : [];
  const allAssetsCount = flatAssets.filter(a => !a.isArchived && !a.isWatchlist).length;
  const banksCount = data?.banks?.length || 0;

  const todayStr = new Date().toISOString().split('T')[0];
  const totalWealth = flatAssets.reduce((sum, asset) => {
      if (asset.isArchived || asset.isWatchlist) return sum; 
      const val = typeof getAssetValueAtDate === 'function' ? getAssetValueAtDate(asset, todayStr, flatAssets) : 0;
      return sum + (Number(val) || 0);
  }, 0);

  const getMonthlyBudget = (item) => {
      const amt = Number(item.amount) || 0;
      const freq = String(item.frequency || 'monthly').toLowerCase();
      if (freq === 'yearly' || freq === 'jährlich') return amt / 12;
      if (freq === 'semi-annually' || freq === 'halbjährlich') return amt / 6;
      if (freq === 'quarterly' || freq === 'vierteljährlich') return amt / 3;
      return amt;
  };
  const budgetIn = data?.budget?.incomeSources?.reduce((s, i) => s + getMonthlyBudget(i), 0) || 0;
  const budgetOut = [...(data?.budget?.expenses || []), ...(data?.budget?.subscriptions || [])].reduce((s, i) => s + getMonthlyBudget(i), 0) || 0;
  const budgetNet = budgetIn - budgetOut;

  const lastModTime = lastAutoSave ? lastAutoSave.toLocaleTimeString(lang === 'de' ? 'de-CH' : 'en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '--:--';

  const dynReportLabels = (JurisdictionRegistry && typeof JurisdictionRegistry.getReportLabels === 'function')
    ? JurisdictionRegistry.getReportLabels(activeJurisdiction || data?.settings?.homeCountry || 'CH', lang, t)
    : {
        taxMenu: safeT('repTax', 'Steuerreport (31.12)'),
        pensionMenu: safeT('repPension3a', 'Säule 3a Performance')
      };

  const reportCategories = [
    {
      title: safeT('menuHeaderStockReports', 'Bestandesreports'),
      items: [
        { id: 'overview', label: safeT('repOverview', 'Banken & Kategorien'), icon: 'List' },
        { id: 'allocation', label: safeT('repAlloc', 'Allokation nach Banken'), icon: 'PieChart' },
        { id: 'liquidity', label: safeT('repLiq', 'Liquiditätsrisiko'), icon: 'Droplet' },
        { id: 'history', label: safeT('repHist', 'Historischer Verlauf'), icon: 'TrendingUp' },
        { id: 'tax', label: dynReportLabels.taxMenu, icon: 'FileText' },
        { id: 'pension3a', label: dynReportLabels.pensionMenu, icon: 'Lock' },
        { id: 'securities', label: safeT('repSecurities', 'Aktien & Fonds Performance'), icon: 'TrendingUp' }
      ]
    },
    {
      title: safeT('menuHeaderFlowReports', 'Bewegungsreports'),
      items: [
        { id: 'categoryFlow', label: safeT('repCatFlow', 'Kategorienfluss'), icon: 'BarChart' },
        { id: 'waterfall', label: safeT('repWaterfall', 'Wasserfallfluss'), icon: 'BarChart2' },
        { id: 'passive', label: safeT('repPassive', 'Passives Einkommen'), icon: 'DollarSign' },
        { id: 'topFlow', label: safeT('repTopFlow', 'Top Flow Assets'), icon: 'ArrowUpRight' },
        { id: 'bookingAnalysis', label: safeT('repBookAna', 'Buchungsanalyse'), icon: 'Activity' }
      ]
    },
    {
      title: safeT('menuHeaderFutureReports', 'Zukunftsreports'),
      items: [
        { id: 'dividendCalendar', label: safeT('repDividendCalendar', 'Dividenden-Kalender'), icon: 'Calendar' },
        { id: 'future', label: safeT('repSimReg', 'Simulation & Regression'), icon: 'FastForward' },
        { id: 'scenarios', label: safeT('repScenFire', 'Szenarien & FIRE'), icon: 'Target' }
      ]
    }
  ];

  // --- KOMPAKTE ANDROID / TABLET TOP BAR (inkl. Vermögensverlauf-, FX-Sparklines & Running-Bar-Toggle) ---
  const renderMobileTopBar = () => {
    if (!isMobile) return null;
    const showPropsBtn = !activeReport && selectedNode && viewMode !== 'liveEditor';
    const MobileBankSparklines = MenuBar && MenuBar.BankSparklines ? MenuBar.BankSparklines : null;

    return (
      <div className="print-hide flex flex-wrap md:flex-nowrap items-center justify-between gap-x-2 gap-y-1 bg-slate-900 text-white px-2.5 py-1 md:py-0 md:min-h-11 border-b border-slate-800 shrink-0 z-50 select-none">
        <div className="order-1 flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileMenuSection('main');
              setIsMobileMenuOpen(true);
            }}
            className="w-7 h-7 flex items-center justify-center rounded-lg bg-slate-800/90 active:bg-blue-600 text-slate-200 transition-colors cursor-pointer"
            title={safeT('menuTitle', 'Menü')}
          >
            <Icon name="Menu" size={16} />
          </button>

          <button
            type="button"
            onClick={() => setIsTreeVisible(!isTreeVisible)}
            className={`h-7 px-2.5 flex items-center gap-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
              isTreeVisible
                ? 'bg-blue-600 border-blue-500 text-white'
                : 'bg-slate-800/90 border-slate-700 text-slate-200'
            }`}
          >
            <Icon name="FolderOpen" size={13} className={isTreeVisible ? "text-white" : "text-yellow-400"} />
            <span className="truncate max-w-[100px] sm:max-w-[150px]">
              {selectedNode ? selectedNode.name : (viewMode === 'budget' ? safeT('menuBudget', 'Budget') : safeT('tree', 'Strukturbaum'))}
            </span>
          </button>
        </div>

        <div className="order-2 flex items-center gap-1.5 cursor-pointer shrink-0" onClick={() => { setViewMode('vermoegen'); handleSelectReport('allocation'); handleSelectNode(null); }}>
          <div className="w-6 h-6 rounded-lg bg-blue-600 flex items-center justify-center p-0.5 shadow-sm shrink-0">
            <FinBundleLogo className="w-full h-full" inverted={true} />
          </div>
          <span className="text-xs font-black tracking-wider uppercase text-white">
            FinBundle <span className="text-sky-400">PRO</span>
          </span>
        </div>

        {/* Vermögensverlauf (GESAMT-Sparkline) & Währungsticker (FX-Sparkline mit Paar-Auswahl) */}
        <div className="order-4 md:order-3 w-full md:w-auto flex items-center justify-center md:justify-end border-t border-slate-800/80 md:border-t-0 pt-1 md:pt-0">
          {MobileBankSparklines ? (
            <MobileBankSparklines data={data} isPrivacyMode={isPrivacyMode} t={t} variant="mobile" />
          ) : (
            <div className="flex items-center gap-1.5 bg-slate-800/90 border border-slate-700/80 px-2 py-0.5 rounded-lg">
              <span className="text-[9px] uppercase font-bold text-slate-400">
                {viewMode === 'budget' ? safeT('labelCashflow', 'Cashflow') : safeT('labelTotalShort', 'Total')}
              </span>
              <span className="text-[11px] font-mono font-bold text-emerald-400">
                {viewMode === 'budget'
                  ? `${budgetNet >= 0 ? '+' : ''}${fCur(budgetNet, baseCur)}`
                  : fCur(totalWealth, baseCur)}
              </span>
            </div>
          )}
        </div>

        <div className="order-3 md:order-4 flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleRunningBar}
            className={`w-7 h-7 flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
              showRunningBar
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-800/90 border-slate-700/80 text-slate-400 active:bg-slate-700'
            }`}
            title={showRunningBar ? safeT('titleHideRunningBar', 'Börsen-Laufband ausblenden') : safeT('titleShowRunningBar', 'Börsen-Laufband einblenden')}
          >
            <Icon name="Activity" size={13} />
          </button>

          <button
            type="button"
            onClick={togglePrivacyMode}
            className={`w-7 h-7 flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
              isPrivacyMode
                ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                : 'bg-slate-800/90 border-slate-700/80 text-slate-300 active:bg-slate-700'
            }`}
            title={isPrivacyMode ? safeT('titlePrivacyOff', 'Diskret-Modus deaktivieren') : safeT('titlePrivacyOn', 'Diskret-Modus aktivieren')}
          >
            <Icon name={isPrivacyMode ? "Lock" : "Eye"} size={13} />
          </button>

          {showPropsBtn && (
            <button
              type="button"
              onClick={() => setIsMobilePropsOpen(true)}
              className="h-7 px-2 flex items-center gap-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold shadow-xs cursor-pointer"
              title={selectedNode.selectedBooking ? safeT('btnEdit', 'Buchung bearbeiten') : safeT('fileSettings', 'Eigenschaften')}
            >
              <Icon name="Edit" size={12} />
              <span className="hidden sm:inline">{selectedNode.selectedBooking ? safeT('btnEdit', 'Buchung') : safeT('fileSettings', 'Details')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            className="w-7 h-7 flex items-center justify-center rounded-lg bg-slate-800/90 border border-slate-700/80 text-slate-300 active:bg-slate-700 cursor-pointer"
            title={theme === 'light' ? 'Dark Mode' : 'Light Mode'}
          >
            <Icon name={theme === 'light' ? "Moon" : "Sun"} size={14} />
          </button>
        </div>
      </div>
    );
  };

  // --- KOMPAKTER ANDROID / TABLET VOLLMENÜ DRAWER ---
  const renderMobileMenuDrawer = () => {
    if (!isMobile || !isMobileMenuOpen) return null;
    const plugins = data?.plugins || [];

    return (
      <div className="fixed inset-0 z-[150] flex">
        <div
          className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs animate-fade-in"
          onClick={() => setIsMobileMenuOpen(false)}
        />
        <div className="relative w-[82vw] max-w-xs bg-white dark:bg-slate-900 h-full shadow-2xl border-r border-gray-200 dark:border-slate-800 flex flex-col z-10 overflow-hidden">
          
          <div className="p-3 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center p-1 shadow-sm shrink-0">
                <FinBundleLogo className="w-full h-full" inverted={true} />
              </div>
              <div>
                <div className="font-black text-sm tracking-wide leading-none">FinBundle <span className="text-sky-400">PRO</span></div>
                <div className="text-[10px] text-emerald-400 font-mono mt-0.5">{fCur(totalWealth, baseCur)}</div>
              </div>
            </div>
            <button
              onClick={() => setIsMobileMenuOpen(false)}
              className="w-7 h-7 flex items-center justify-center rounded-lg bg-slate-800 text-slate-300"
            >
              <Icon name="X" size={15} />
            </button>
          </div>

          <div className="flex border-b border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/50 p-1 gap-1 shrink-0">
            {[
              { id: 'main', label: safeT('menuViews', 'Ansichten'), icon: 'Layers' },
              { id: 'file', label: safeT('menuFile', 'Datei'), icon: 'FolderOpen' },
              { id: 'reports', label: safeT('menuReports', 'Reports'), icon: 'PieChart' },
              { id: 'plugins', label: safeT('menuPlugins', 'Plugins'), icon: 'Box' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setMobileMenuSection(tab.id)}
                className={`flex-1 py-1.5 px-1 rounded-md text-[10px] font-bold flex flex-col items-center gap-0.5 transition-all ${
                  mobileMenuSection === tab.id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Icon name={tab.icon} size={13} />
                <span className="truncate">{tab.label}</span>
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2 finspa-scrollbar">
            {mobileMenuSection === 'main' && (
              <div className="space-y-1.5">
                <div className="text-[9px] font-black uppercase tracking-wider text-gray-400 px-1.5">
                  {safeT('menuViews', 'Ansichten')}
                </div>
                {[
                  { id: 'vermoegen', rep: 'allocation', label: safeT('viewWealth', 'Vermögensverwaltung'), icon: 'Shield' },
                  { id: 'budget', rep: null, label: safeT('viewBudget', 'Budgetverwaltung'), icon: 'DollarSign' },
                  { id: 'liveEditor', rep: null, label: safeT('viewLiveEditor', 'API LiveEditor'), icon: 'Cloud' },
                  { id: 'datensicht', rep: null, label: safeT('viewData', 'Datensicht'), icon: 'Code' },
                  ...(data?.settings?.aiEnabled !== false ? [{ id: 'ai', rep: null, label: safeT('menuAiAssistant', 'KI-Assistent (Copilot)'), icon: 'Cpu' }] : []),
                  ...(data?.settings?.aiEnabled !== false && data?.settings?.tradingAgentEnabled ? [{ id: 'tradingAgent', rep: null, label: safeT('menuTradingAgent', 'Trading Agent (KI)'), icon: 'TrendingUp' }] : [])
                ].map(item => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setViewMode(item.id);
                      handleSelectReport(item.rep);
                      handleSelectNode(null);
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between p-2.5 rounded-lg font-bold text-xs transition-colors ${
                      viewMode === item.id
                        ? 'bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800'
                        : 'bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon name={item.icon} size={15} />
                      <span>{item.label}</span>
                    </div>
                    {viewMode === item.id && <Icon name="CheckCircle" size={14} className="text-blue-500" />}
                  </button>
                ))}

                <hr className="border-gray-200 dark:border-slate-800 my-2" />

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={toggleRunningBar}
                    className={`flex items-center justify-center gap-1.5 p-2 rounded-lg font-bold text-[11px] border transition-colors ${
                      showRunningBar
                        ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                        : 'bg-gray-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-gray-200 dark:border-slate-700'
                    }`}
                  >
                    <Icon name="Activity" size={13} />
                    <span className="truncate">{safeT('menuRunningBar', 'Börsen-Laufband')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={togglePrivacyMode}
                    className={`flex items-center justify-center gap-1.5 p-2 rounded-lg font-bold text-[11px] border transition-colors ${
                      isPrivacyMode
                        ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                        : 'bg-gray-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-gray-200 dark:border-slate-700'
                    }`}
                  >
                    <Icon name={isPrivacyMode ? "Lock" : "Eye"} size={13} />
                    <span className="truncate">{safeT('menuPrivacyMode', 'Diskret-Modus')}</span>
                  </button>
                </div>

                <hr className="border-gray-200 dark:border-slate-800 my-2" />

                <div className="text-[9px] font-black uppercase tracking-wider text-gray-400 px-1.5">
                  {safeT('labelLanguageSelect', 'Sprache / Language')}
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {['de', 'en', 'fr', 'it'].map(l => (
                    <button
                      key={l}
                      onClick={() => handleSetLang(l)}
                      className={`py-1.5 rounded-lg font-bold text-[11px] uppercase border ${
                        lang === l
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-gray-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-gray-200 dark:border-slate-700'
                      }`}
                    >
                      {l}
                    </button>
                  ))}
                </div>

                <hr className="border-gray-200 dark:border-slate-800 my-2" />

                <button
                  onClick={() => { setIsMobileMenuOpen(false); setModalObj({ type: 'manageRecurring' }); }}
                  className="w-full flex items-center justify-between p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <Icon name="RefreshCw" size={15} className="text-emerald-500" />
                    <span>{safeT('menuRecurringBookings', 'Automatische Buchungen')}</span>
                  </div>
                  {(data?.recurringBookings || []).filter(r => r.active !== false).length > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-mono">
                      {(data?.recurringBookings || []).filter(r => r.active !== false).length}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => { setIsMobileMenuOpen(false); setModalObj({ type: 'settings' }); }}
                  className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs"
                >
                  <Icon name="Settings" size={15} className="text-slate-500" />
                  <span>{safeT('fileSettings', 'Einstellungen')}</span>
                </button>
                <button
                  onClick={() => { setIsMobileMenuOpen(false); setModalObj({ type: 'help' }); }}
                  className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs"
                >
                  <Icon name="Info" size={15} className="text-blue-500" />
                  <span>{safeT('helpManual', 'Benutzerhandbuch')}</span>
                </button>
                <button
                  onClick={() => { setIsMobileMenuOpen(false); setModalObj({ type: 'about' }); }}
                  className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs"
                >
                  <Icon name="Star" size={15} className="text-amber-500" />
                  <span>{safeT('helpAbout', 'Über FinBundle')}</span>
                </button>
              </div>
            )}

            {mobileMenuSection === 'file' && (
              <div className="space-y-1.5">
                <div className="text-[9px] font-black uppercase tracking-wider text-gray-400 px-1.5">
                  {safeT('labelProjectManagement', 'Projektverwaltung')}
                </div>
                <button
                  onClick={() => { setIsMobileMenuOpen(false); handleNewProject(); }}
                  className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs"
                >
                  <Icon name="FilePlus" size={15} className="text-blue-500" />
                  <span>{safeT('fileNew', 'Neu (Leeres Projekt)')}</span>
                </button>

                <label className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer">
                  <Icon name="FolderOpen" size={15} className="text-amber-500" />
                  <span>{safeT('fileOpen', 'Projekt öffnen (.json / .zip)')}</span>
                  <input type="file" accept=".json,.zip" className="hidden" onChange={(e) => { setIsMobileMenuOpen(false); handleOpenProject(e); }} />
                </label>

                <button
                  onClick={() => { setIsMobileMenuOpen(false); handleSaveProject(false); }}
                  className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-blue-600 text-white font-bold text-xs shadow-xs"
                >
                  <Icon name="Save" size={15} />
                  <span>{safeT('fileSave', 'Speichern')}</span>
                </button>

                <button
                  onClick={() => { setIsMobileMenuOpen(false); handleSaveProject(true); }}
                  className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs"
                >
                  <Icon name="Copy" size={15} className="text-indigo-500" />
                  <span>{safeT('fileSaveAs', 'Speichern unter...')}</span>
                </button>

                <hr className="border-gray-200 dark:border-slate-800 my-2" />

                <div className="text-[9px] font-black uppercase tracking-wider text-gray-400 px-1.5">
                  {safeT('fileImport', 'Importieren')}
                </div>
                <button
                  onClick={() => { setIsMobileMenuOpen(false); setModalObj({ type: 'csvImport' }); }}
                  className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs"
                >
                  <Icon name="List" size={15} className="text-emerald-500" />
                  <span>{safeT('fileImportStandard', 'Buchungen (CSV Wizard)')}</span>
                </button>

                <label className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer">
                  <Icon name="TrendingUp" size={15} className="text-purple-500" />
                  <span>{safeT('fileImportParqet', 'Parqet CSV importieren')}</span>
                  <input type="file" accept=".csv" className="hidden" onChange={(e) => { setIsMobileMenuOpen(false); handleImportParqetCSV(e); }} />
                </label>

                {data?.settings?.aiEnabled !== false && (
                  <button
                    onClick={() => { setIsMobileMenuOpen(false); setModalObj({ type: 'pdfImport' }); }}
                    className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs"
                  >
                    <Icon name="FileText" size={15} className="text-rose-500" />
                    <span>{safeT('fileImportPdfKI', 'PDF Rechnung scannen (KI)')}</span>
                  </button>
                )}

                <hr className="border-gray-200 dark:border-slate-800 my-2" />

                <div className="text-[9px] font-black uppercase tracking-wider text-gray-400 px-1.5">
                  {safeT('fileExportTitle', 'Exportieren & Drucken')}
                </div>
                <button
                  onClick={() => { setIsMobileMenuOpen(false); handleExportCSV(); }}
                  className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs"
                >
                  <Icon name="List" size={15} className="text-blue-500" />
                  <span>{safeT('fileExportCsv', 'Buchungen als CSV')}</span>
                </button>
                <button
                  onClick={() => { setIsMobileMenuOpen(false); handleExportPDF(); }}
                  className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs"
                >
                  <Icon name="FileText" size={15} className="text-rose-500" />
                  <span>{safeT('filePrintPdf', 'Aktueller Report als PDF')}</span>
                </button>
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    showToast(safeT('msgExportFullPdfStarted', "Generiere Gesamtreport im Hintergrund..."), "info");
                    window.dispatchEvent(new Event('triggerFullPdfBatch'));
                  }}
                  className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs"
                >
                  <Icon name="Layers" size={15} className="text-indigo-500" />
                  <span>{safeT('fileExportFullPdf', 'Gesamtreport als PDF')}</span>
                </button>
                <button
                  onClick={() => { setIsMobileMenuOpen(false); handleExportExcel(); }}
                  className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs"
                >
                  <Icon name="FileExcel" size={15} className="text-emerald-600" />
                  <span>{safeT('fileExportExcel', 'Als Excel (.xlsx) exportieren')}</span>
                </button>
                <button
                  onClick={() => { setIsMobileMenuOpen(false); handlePrint(); }}
                  className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs"
                >
                  <Icon name="Printer" size={15} className="text-slate-500" />
                  <span>{safeT('filePrint', 'Drucken')}</span>
                </button>
              </div>
            )}

            {mobileMenuSection === 'reports' && (
              <div className="space-y-3">
                {reportCategories.map((group, idx) => (
                  <div key={idx} className="space-y-1">
                    <div className="text-[9px] font-black uppercase tracking-wider text-gray-400 px-1.5">
                      {group.title}
                    </div>
                    {group.items.map(rep => (
                      <button
                        key={rep.id}
                        onClick={() => {
                          setViewMode('vermoegen');
                          handleSelectNode(null);
                          handleSelectReport(rep.id);
                        }}
                        className={`w-full flex items-center justify-between p-2.5 rounded-lg text-xs font-bold transition-colors ${
                          activeReport === rep.id && viewMode === 'vermoegen'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Icon name={rep.icon} size={14} />
                          <span>{rep.label}</span>
                        </div>
                        <Icon name="ChevronRight" size={13} className="opacity-60" />
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )}

            {mobileMenuSection === 'plugins' && (
              <div className="space-y-1.5">
                <button
                  onClick={() => {
                    setViewMode('ai');
                    handleSelectNode(null);
                    handleSelectReport(null);
                    setIsMobileMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-blue-600 text-white font-bold text-xs shadow-xs"
                >
                  <Icon name="PlusCircle" size={15} />
                  <span>{safeT('menuNewPluginCopilot', 'Neues Plugin (AI Copilot)...')}</span>
                </button>
                <button
                  onClick={() => {
                    setViewMode('managePlugins');
                    handleSelectNode(null);
                    handleSelectReport(null);
                    setIsMobileMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs"
                >
                  <Icon name="Settings" size={15} />
                  <span>{safeT('menuManagePlugins', 'Plugins verwalten...')}</span>
                </button>

                <hr className="border-gray-200 dark:border-slate-800 my-2" />

                {plugins.length === 0 ? (
                  <div className="p-4 text-center text-xs text-gray-400 italic">
                    {safeT('menuNoPluginsPresent', 'Keine Plugins vorhanden')}
                  </div>
                ) : (
                  plugins.map(p => (
                    <button
                      key={p.id}
                      onClick={() => {
                        setViewMode('plugin');
                        handleSelectReport(p.id);
                        handleSelectNode(null);
                        setIsMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between p-2.5 rounded-lg text-xs font-bold ${
                        viewMode === 'plugin' && activeReport === p.id
                          ? 'bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 border border-blue-200'
                          : 'bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <Icon name="Sparkles" size={14} className="text-amber-500 shrink-0" />
                        <span className="truncate">{p.title || p.name}</span>
                      </div>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-gray-200 dark:bg-slate-700 text-gray-600 dark:text-gray-300 shrink-0 ml-2">
                        {p.category || safeT('catGeneral', 'Allgemein')}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="p-2.5 bg-gray-50 dark:bg-slate-900 border-t border-gray-200 dark:border-slate-800 flex justify-between items-center text-[10px] text-gray-400">
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
              {safeT('labelAutoSave', 'Auto-Save')}: {lastModTime}
            </span>
            <span>v1.0.0 RC14</span>
          </div>
        </div>
      </div>
    );
  };

  // --- KOMPAKTES ANDROID BOTTOM SHEET FÜR SCHNELLE REPORT-AUSWAHL ---
  const renderMobileReportsSheet = () => {
    if (!isMobile || !isMobileReportsOpen) return null;
    return (
      <div className="fixed inset-0 z-[140] flex flex-col justify-end">
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setIsMobileReportsOpen(false)}
        />
        <div className="relative bg-white dark:bg-slate-900 rounded-t-2xl max-h-[82vh] flex flex-col z-10 shadow-2xl border-t border-gray-200 dark:border-slate-800 overflow-hidden">
          <div className="px-4 py-2.5 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between">
            <h3 className="font-black text-sm flex items-center gap-2">
              <Icon name="PieChart" className="text-blue-500" size={16} />
              <span>{safeT('menuReports', 'Reports & Analysen')}</span>
            </h3>
            <button
              onClick={() => setIsMobileReportsOpen(false)}
              className="p-1.5 rounded-lg bg-gray-100 dark:bg-slate-800 text-gray-500"
            >
              <Icon name="X" size={14} />
            </button>
          </div>
          <div className="p-3 overflow-y-auto space-y-3 finspa-scrollbar pb-5">
            {reportCategories.map((group, idx) => (
              <div key={idx}>
                <div className="text-[9px] font-black uppercase tracking-wider text-gray-400 mb-1.5 px-1">
                  {group.title}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {group.items.map(rep => (
                    <button
                      key={rep.id}
                      onClick={() => {
                        setViewMode('vermoegen');
                        handleSelectNode(null);
                        handleSelectReport(rep.id);
                      }}
                      className={`flex items-center gap-2 p-2.5 rounded-xl text-left text-xs font-bold border transition-all ${
                        activeReport === rep.id && viewMode === 'vermoegen'
                          ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                          : 'bg-gray-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 border-gray-200/60 dark:border-slate-700'
                      }`}
                    >
                      <Icon name={rep.icon} size={14} className="shrink-0" />
                      <span className="truncate">{rep.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  // --- MATERIAL-3 ANDROID BOTTOM NAVIGATION BAR (kompakt, mit Active-Pill-Indikator) ---
  const renderMobileBottomNav = () => {
    if (!isMobile) return null;
    const isTreeTab = isTreeVisible;
    const isWealthTab = viewMode === 'vermoegen' && !isTreeVisible && !isMobileReportsOpen && !(activeReport && !selectedNode);
    const isBudgetTab = viewMode === 'budget' && !isTreeVisible;
    const isReportsTab = isMobileReportsOpen || (viewMode === 'vermoegen' && Boolean(activeReport) && !selectedNode);
    const isAiTab = viewMode === 'ai' && !isTreeVisible;

    const pillCls = (active) => active
      ? 'px-3.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 transition-colors'
      : 'px-3.5 py-0.5 rounded-full text-slate-500 dark:text-slate-400 transition-colors';

    return (
      <div className="print-hide bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 flex justify-around items-center h-12 px-1.5 shrink-0 z-50 select-none shadow-[0_-2px_10px_rgba(15,23,42,0.05)]">
        <button
          type="button"
          onClick={() => setIsTreeVisible(!isTreeVisible)}
          className="flex flex-col items-center justify-center flex-1 h-full gap-0.5 cursor-pointer"
        >
          <span className={pillCls(isTreeTab)}><Icon name="FolderOpen" size={15} /></span>
          <span className={`text-[9.5px] tracking-tight leading-none ${isTreeTab ? 'text-blue-700 dark:text-blue-300 font-bold' : 'text-slate-500 dark:text-slate-400 font-medium'}`}>{safeT('tree', 'Strukturbaum')}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setViewMode('vermoegen');
            setIsTreeVisible(false);
            if (!selectedNode && !activeReport) handleSelectReport('allocation');
          }}
          className="flex flex-col items-center justify-center flex-1 h-full gap-0.5 cursor-pointer"
        >
          <span className={pillCls(isWealthTab)}><Icon name="Shield" size={15} /></span>
          <span className={`text-[9.5px] tracking-tight leading-none ${isWealthTab ? 'text-blue-700 dark:text-blue-300 font-bold' : 'text-slate-500 dark:text-slate-400 font-medium'}`}>{safeT('menuWealth', 'Vermögen')}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setViewMode('budget');
            handleSelectReport(null);
            handleSelectNode(null);
            setIsTreeVisible(false);
          }}
          className="flex flex-col items-center justify-center flex-1 h-full gap-0.5 cursor-pointer"
        >
          <span className={pillCls(isBudgetTab)}><Icon name="DollarSign" size={15} /></span>
          <span className={`text-[9.5px] tracking-tight leading-none ${isBudgetTab ? 'text-blue-700 dark:text-blue-300 font-bold' : 'text-slate-500 dark:text-slate-400 font-medium'}`}>{safeT('menuBudget', 'Budget')}</span>
        </button>

        <button
          type="button"
          onClick={() => setIsMobileReportsOpen(true)}
          className="flex flex-col items-center justify-center flex-1 h-full gap-0.5 cursor-pointer"
        >
          <span className={pillCls(isReportsTab)}><Icon name="PieChart" size={15} /></span>
          <span className={`text-[9.5px] tracking-tight leading-none ${isReportsTab ? 'text-blue-700 dark:text-blue-300 font-bold' : 'text-slate-500 dark:text-slate-400 font-medium'}`}>{safeT('menuReports', 'Reports')}</span>
        </button>

        {data?.settings?.aiEnabled !== false && (
          <button
            type="button"
            onClick={() => {
              setViewMode('ai');
              handleSelectReport(null);
              handleSelectNode(null);
              setIsTreeVisible(false);
            }}
            className="flex flex-col items-center justify-center flex-1 h-full gap-0.5 cursor-pointer"
          >
            <span className={pillCls(isAiTab)}><Icon name="Sparkles" size={15} /></span>
            <span className={`text-[9.5px] tracking-tight leading-none ${isAiTab ? 'text-blue-700 dark:text-blue-300 font-bold' : 'text-slate-500 dark:text-slate-400 font-medium'}`}>{safeT('flyInCopilotFooter', 'Copilot')}</span>
          </button>
        )}
      </div>
    );
  };

  return (
    <div id="app-container" className="h-screen w-screen flex flex-col font-sans bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-hidden">
      <style>{`
        .finspa-scrollbar {
          scrollbar-width: thin;
          scrollbar-color: #cbd5e1 transparent;
        }
        .dark .finspa-scrollbar {
          scrollbar-color: #475569 transparent;
        }
        .finspa-scrollbar::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        .finspa-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .finspa-scrollbar::-webkit-scrollbar-thumb {
          background-color: #cbd5e1;
          border-radius: 9999px;
        }
        .dark .finspa-scrollbar::-webkit-scrollbar-thumb {
          background-color: #475569;
        }
        .finspa-scrollbar::-webkit-scrollbar-thumb:hover {
          background-color: #94a3b8;
        }
        .dark .finspa-scrollbar::-webkit-scrollbar-thumb:hover {
          background-color: #64748b;
        }

        @keyframes pulseCircle {
          0%, 100% { transform: scale(1); opacity: 0.88; }
          50% { transform: scale(1.035); opacity: 1; }
        }
        @keyframes glowPath {
          0%, 100% { opacity: 0.86; }
          50% { opacity: 1; }
        }
        @keyframes float1 {
          0%, 100% { transform: translate3d(0, 0, 0); opacity: 0.9; }
          50% { transform: translate3d(0, -3.5px, 0); opacity: 1; }
        }
        @keyframes float2 {
          0%, 100% { transform: translate3d(0, 0, 0); opacity: 0.85; }
          50% { transform: translate3d(0, -5px, 0); opacity: 1; }
        }
        .logo-pulse-circle {
          transform-box: fill-box;
          transform-origin: center;
          animation: pulseCircle 3.4s cubic-bezier(0.45, 0, 0.55, 1) infinite;
          will-change: transform, opacity;
        }
        .logo-glow-path {
          animation: glowPath 2.8s cubic-bezier(0.45, 0, 0.55, 1) infinite;
          will-change: opacity;
        }
        .logo-float-rect1 {
          transform-box: fill-box;
          transform-origin: center;
          animation: float1 3.6s cubic-bezier(0.45, 0, 0.55, 1) infinite;
          will-change: transform, opacity;
        }
        .logo-float-rect2 {
          transform-box: fill-box;
          transform-origin: center;
          animation: float2 3.6s cubic-bezier(0.45, 0, 0.55, 1) infinite;
          animation-delay: -1.8s;
          will-change: transform, opacity;
        }

        @media print {
          @page { margin: 1cm; }
          body, html, #app-container, #app-container > div, #printable-editor {
            height: auto !important;
            min-height: auto !important;
            width: 100% !important;
            overflow: visible !important;
            display: block !important;
            position: static !important;
            background: white !important;
          }
          .print-hide, .print-hide * {
            display: none !important;
          }
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            color-adjust: exact !important;
          }
        }
      `}</style>

      {/* Desktop MenuBar bleibt immer gemountet (für globale Event-Listener), wird auf Android aber ausgeblendet */}
      <div className={isMobile ? "hidden" : "block w-full shrink-0"}>
        <MenuBar 
          data={data} 
          lang={lang} 
          setLang={handleSetLang} 
          viewMode={viewMode} 
          setViewMode={setViewMode} 
          activeReport={activeReport}
          setActiveReport={handleSelectReport} 
          setSelectedNode={handleSelectNode} 
          theme={theme} 
          setTheme={setTheme} 
          isPrivacyMode={isPrivacyMode}
          togglePrivacyMode={togglePrivacyMode}
          canUndo={undoRedoState.canUndo}
          canRedo={undoRedoState.canRedo}
          undoCount={undoRedoState.undoCount}
          redoCount={undoRedoState.redoCount}
          onUndo={handleUndo}
          onRedo={handleRedo}
          showRunningBar={showRunningBar}
          toggleRunningBar={toggleRunningBar}
          isPropsVisible={isPropsVisible}
          togglePropsVisible={togglePropsVisible}
          hideSparklines={isMobile}
          setModalObj={setModalObj} 
          updateTreeData={updateTreeData} 
          t={t} 
          handleNewProject={handleNewProject} 
          handleOpenProject={handleOpenProject} 
          handleSaveProject={handleSaveProject} 
          handleExportCSV={handleExportCSV} 
          handleImportCSV={handleImportCSV} 
          handleImportParqetCSV={handleImportParqetCSV} 
          handlePrint={handlePrint} 
          handleExportPDF={handleExportPDF} 
        />
      </div>

      {/* Mobile Top App Bar */}
      {renderMobileTopBar()}

      {/* Live Börsen-Laufband (Running-Bar): sowohl auf Desktop als auch auf Android/Tablet direkt unter der Top-Leiste */}
      <MarketRunningBar
        key={`mrb_${projectSessionKey}`}
        data={data}
        isVisible={showRunningBar}
        onClose={toggleRunningBar}
        onSelectAsset={(assetNode) => handleSelectNode({ ...assetNode, selectedBooking: null })}
        isPrivacyMode={isPrivacyMode}
        t={t}
      />
      {renderMobileMenuDrawer()}
      {renderMobileReportsSheet()}
      
      <div className="flex-1 flex overflow-hidden relative">
        
        {/* TreeView: Auf Desktop normal links angedockt, auf Android als Slide-Over Overlay */}
        {isMobile ? (
          isTreeVisible && (
            <div className="fixed inset-0 z-[120] flex">
              <div
                className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
                onClick={() => setIsTreeVisible(false)}
              />
              <div className="relative z-10 h-full bg-white dark:bg-slate-900 shadow-2xl flex">
                <TreeView 
                  key={`tvm_${projectSessionKey}`}
                  data={data} 
                  viewMode={viewMode} 
                  selectedNode={selectedNode} 
                  setSelectedNode={handleSelectNode} 
                  setActiveReport={handleSelectReport} 
                  isTreeVisible={true} 
                  setIsTreeVisible={setIsTreeVisible} 
                  showArchived={showArchived} 
                  setShowArchived={setShowArchived} 
                  expandedNodes={expandedNodes} 
                  setExpandedNodes={setExpandedNodes} 
                  toggleExpand={toggleExpand} 
                  deleteNode={requestDeleteNode} 
                  setModalObj={setModalObj} 
                  updateTreeData={updateTreeData}
                  t={t} 
                />
              </div>
            </div>
          )
        ) : (
          <TreeView 
            key={`tvd_${projectSessionKey}`}
            data={data} 
            viewMode={viewMode} 
            selectedNode={selectedNode} 
            setSelectedNode={handleSelectNode} 
            setActiveReport={handleSelectReport} 
            isTreeVisible={isTreeVisible} 
            setIsTreeVisible={setIsTreeVisible} 
            showArchived={showArchived} 
            setShowArchived={setShowArchived} 
            expandedNodes={expandedNodes} 
            setExpandedNodes={setExpandedNodes} 
            toggleExpand={toggleExpand} 
            deleteNode={requestDeleteNode} 
            setModalObj={setModalObj} 
            updateTreeData={updateTreeData}
            t={t} 
          />
        )}

        <div className="flex-1 min-w-0 relative overflow-auto" id="printable-editor">
          <EditorArea 
            key={`ea_${projectSessionKey}`}
            data={data} 
            lang={lang} 
            viewMode={viewMode} 
            setViewMode={setViewMode} 
            activeReport={activeReport} 
            setActiveReport={handleSelectReport} 
            selectedNode={selectedNode} 
            setSelectedNode={handleSelectNode} 
            isTreeVisible={isTreeVisible} 
            setIsTreeVisible={setIsTreeVisible} 
            showArchived={showArchived} 
            dateRange={dateRange} 
            setDateRange={setDateRange} 
            setModalObj={setModalObj} 
            updateTreeData={updateTreeData} 
            fCur={fCur} 
            t={t} 
            showToast={showToast} 
          />
        </div>

        {/* PropertyEditor: Auf Desktop rechts angedockt, auf Android als Slide-Over-Sheet über den Bearbeiten-Button in der Top-Bar */}
        {!activeReport && selectedNode && viewMode !== 'liveEditor' && viewMode !== 'tradingAgent' && viewMode !== 'ai' && (
          isMobile ? (
            <>
              {isMobilePropsOpen && (
                <div className="fixed inset-0 z-[130] flex justify-end">
                  <div
                    className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
                    onClick={() => setIsMobilePropsOpen(false)}
                  />
                  <div className="relative z-10 h-full w-[88vw] max-w-sm bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden">
                    <div className="px-3 py-2 bg-gray-100 dark:bg-slate-800 border-b border-gray-200 dark:border-slate-700 flex justify-between items-center shrink-0">
                      <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 truncate pr-2">
                        {selectedNode.name} – {safeT('labelDetails', 'Details')}
                      </span>
                      <button
                        onClick={() => setIsMobilePropsOpen(false)}
                        className="p-1 rounded-lg bg-gray-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200"
                      >
                        <Icon name="X" size={15} />
                      </button>
                    </div>
                    <div className="flex-1 min-h-0 flex w-full overflow-hidden">
                      <PropertyEditor 
                        key={`pem_${projectSessionKey}`}
                        data={data} 
                        activeReport={activeReport} 
                        selectedNode={selectedNode} 
                        setSelectedNode={handleSelectNode} 
                        updateTreeData={updateTreeData} 
                        syncExchangeRates={syncExchangeRates} 
                        isMobile={true}
                        onClose={() => setIsMobilePropsOpen(false)}
                        t={t} 
                      />
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : (
            isPropsVisible ? (
              <PropertyEditor 
                key={`ped_${projectSessionKey}`}
                data={data} 
                activeReport={activeReport} 
                selectedNode={selectedNode} 
                setSelectedNode={handleSelectNode} 
                updateTreeData={updateTreeData} 
                syncExchangeRates={syncExchangeRates} 
                isMobile={false}
                onClose={() => setPropsVisiblePersist(false)}
                t={t} 
              />
            ) : (
              <div className="print-hide w-9 border-l border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-900/60 flex flex-col items-center pt-2.5 gap-2 shrink-0 select-none">
                <button
                  type="button"
                  onClick={() => setPropsVisiblePersist(true)}
                  className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-blue-600 hover:border-blue-400 shadow-xs transition-colors cursor-pointer"
                  title={safeT('titleShowPropsPanel', 'Eigenschaften einblenden')}
                >
                  <Icon name="ChevronLeft" size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setPropsVisiblePersist(true)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title={safeT('titleShowPropsPanel', 'Eigenschaften einblenden')}
                >
                  <Icon name="Settings" size={14} />
                </button>
              </div>
            )
          )
        )}
      </div>

      {/* Android Bottom Navigation vs. Desktop Status Bar */}
      {isMobile ? (
        renderMobileBottomNav()
      ) : (
        <div className="print-hide flex justify-between items-center bg-gray-100 dark:bg-slate-900 border-t border-gray-300 dark:border-slate-800 px-4 py-1 text-[11px] text-gray-600 dark:text-gray-400 z-50 select-none">
            <div className="flex items-center gap-4 md:gap-6">
                <span className="flex items-center gap-1.5" title={t('titleReadySaveActive') || "System ist bereit & Auto-Save aktiv"}>
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                    {t('statusReady') || 'Bereit'}
                </span>
                <span className="hidden sm:inline-flex items-center gap-1" title={t('titleLastSaveTime') || "Uhrzeit des letzten Auto-Saves"}>
                    <Icon name="Save" size={10} className="opacity-70" /> {lastModTime}
                </span>
                <span className="hidden md:inline">
                    {t('statusBarMode') || 'Modus'}: <strong className="uppercase">{t(viewMode) || viewMode}</strong>
                </span>
            </div>

            <div className="hidden lg:flex items-center gap-4 opacity-90 relative">
                <span className="flex items-center gap-1" title={t('titleBankCatCount') || "Anzahl Banken / Hauptkategorien"}><Icon name="Shield" size={10} /> {banksCount}</span>
                <span className="flex items-center gap-1" title={t('titleAssetCount') || "Anzahl verwalteter Assets"}><Icon name="PieChart" size={10} /> {allAssetsCount} {safeT('assets', 'Assets')}</span>
                <span className="flex items-center gap-1" title={t('titleBaseCurrency') || "Basiswährung der Anwendung"}><Icon name="Globe" size={10} /> {baseCur}</span>

                {(() => {
                  const relevantItems = apiHealth.items.filter(it => !it.optional);
                  const errorItems = relevantItems.filter(it => it.status === 'error');
                  const warnItems = relevantItems.filter(it => it.status === 'warn');
                  const okCount = relevantItems.filter(it => it.status === 'ok').length;
                  const totalCount = relevantItems.length;
                  const pillCls = apiHealth.checking
                    ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                    : (errorItems.length > 0
                        ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-800'
                        : (warnItems.length > 0
                            ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                            : 'bg-emerald-100/80 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'));

                  const summaryLabel = apiHealth.checking
                    ? safeT('apiStatusChecking', 'APIs prüfen...')
                    : (errorItems.length > 0
                        ? `${safeT('apiStatusIssue', 'API-Problem')}: ${errorItems.map(i => i.name).join(', ')}`
                        : (warnItems.length > 0
                            ? `${safeT('apiStatusWarn', 'API-Hinweis')}: ${warnItems.map(i => i.name).join(', ')}`
                            : `${safeT('apiStatusAllOk', 'APIs OK')} (${okCount}/${totalCount})`));

                  return (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setIsApiStatusOpen(prev => !prev)}
                        className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10px] font-bold transition-colors cursor-pointer ${pillCls}`}
                        title={safeT('apiStatusTooltip', 'API-Verbindungsstatus anzeigen & erneut prüfen')}
                      >
                        <Icon
                          name={apiHealth.checking ? 'Loader' : (errorItems.length > 0 ? 'AlertTriangle' : (warnItems.length > 0 ? 'AlertCircle' : 'CheckCircle'))}
                          size={10}
                          className={apiHealth.checking ? 'animate-spin' : ''}
                        />
                        <span className="max-w-[220px] truncate">{summaryLabel}</span>
                      </button>

                      {isApiStatusOpen && (
                        <div className="absolute bottom-7 left-1/2 -translate-x-1/2 w-80 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl shadow-2xl p-3 z-[220] text-slate-800 dark:text-slate-100">
                          <div className="flex items-center justify-between border-b border-gray-100 dark:border-slate-800 pb-2 mb-2">
                            <span className="text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5">
                              <Icon name="Activity" size={12} className="text-blue-500" />
                              {safeT('apiStatusPanelTitle', 'API-Systemstatus')}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => runApiHealthCheck(data?.settings, true)}
                                disabled={apiHealth.checking}
                                className="px-2 py-0.5 rounded bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Icon name="RefreshCw" size={10} className={apiHealth.checking ? 'animate-spin' : ''} />
                                {safeT('btnRefresh', 'Prüfen')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setIsApiStatusOpen(false)}
                                className="text-gray-400 hover:text-gray-700 dark:hover:text-white p-0.5 cursor-pointer"
                              >
                                <Icon name="X" size={12} />
                              </button>
                            </div>
                          </div>
                          <div className="space-y-1.5 max-h-60 overflow-y-auto">
                            {apiHealth.items.map(it => (
                              <div key={it.id} className="flex items-center justify-between gap-2 text-[11px] py-1 px-2 rounded-lg bg-gray-50 dark:bg-slate-800/70">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className={`w-2 h-2 rounded-full shrink-0 ${
                                    it.status === 'ok' ? 'bg-emerald-500' : (it.status === 'warn' ? 'bg-amber-500' : (it.status === 'info' ? 'bg-slate-400' : 'bg-rose-500'))
                                  }`} />
                                  <span className="font-bold truncate">{it.name}</span>
                                </div>
                                <div className="flex items-center gap-1.5 font-mono text-[10px] shrink-0">
                                  <span className={it.status === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : (it.status === 'error' ? 'text-rose-600 dark:text-rose-400 font-bold' : 'text-amber-600 dark:text-amber-400')}>
                                    {it.detail}
                                  </span>
                                  {it.ms !== null && <span className="text-gray-400">{it.ms}ms</span>}
                                </div>
                              </div>
                            ))}
                          </div>
                          {apiHealth.checkedAt && (
                            <div className="mt-2 pt-1.5 border-t border-gray-100 dark:border-slate-800 text-[10px] text-gray-400 flex justify-between">
                              <span>{safeT('apiStatusLastCheck', 'Letzte Prüfung')}:</span>
                              <span className="font-mono">{apiHealth.checkedAt.toLocaleTimeString(lang === 'de' ? 'de-CH' : 'en-US')}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}
            </div>

            <div className="flex items-center gap-4 md:gap-6">
                {viewMode === 'vermoegen' && (
                    <span className="flex items-center gap-2 bg-gray-200 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-800 dark:text-slate-200" title={`${t('titleNetWealth') || "Aktuelles Nettovermögen in"} ${baseCur}`}>
                        <span className="font-bold uppercase tracking-wider text-[9px] opacity-70 mt-0.5">{t('labelTotalShort') || 'Total'}</span>
                        <strong className="font-mono tracking-tight text-xs">{fCur ? fCur(totalWealth, baseCur) : totalWealth}</strong>
                    </span>
                )}
                {viewMode === 'budget' && (
                    <span className={`flex items-center gap-2 px-2 py-0.5 rounded text-slate-800 dark:text-slate-200 ${budgetNet >= 0 ? 'bg-blue-100 dark:bg-blue-900/30' : 'bg-red-100 dark:bg-red-900/30'}`} title={`${t('titleNetCashflow') || "Monatlicher Net Cashflow in"} ${baseCur}`}>
                        <span className="font-bold uppercase tracking-wider text-[9px] opacity-70 mt-0.5">{t('labelCashflow') || 'Cashflow'}</span>
                        <strong className={`font-mono tracking-tight text-xs ${budgetNet >= 0 ? 'text-blue-700 dark:text-blue-400' : 'text-red-700 dark:text-red-400'}`}>
                            {isPrivacyMode ? `•••• ${baseCur}` : `${budgetNet >= 0 ? '+' : ''}${fCur ? fCur(budgetNet, baseCur) : budgetNet}`}
                        </strong>
                    </span>
                )}
                <span className="opacity-70">{t('version') || 'Version'}: 1.0.0 RC14</span>
            </div>
        </div>
      )}

      <FullPdfOrchestrator 
          data={data} 
          activeAssets={showArchived ? flatAssets.filter(a => !a?.isWatchlist) : flatAssets.filter(a => !a?.isArchived && !a?.isWatchlist)}
          dateRange={dateRange} 
          fCur={fCurRaw} 
          t={t} 
      />
      
      {ModalHandler()}
      
      <div className={`fixed ${isMobile ? 'bottom-14' : 'bottom-4'} right-4 z-[200] space-y-1.5 pointer-events-none`}>
          {toasts.map(toast => (
              <div key={toast.id} className="px-3.5 py-2 rounded-lg shadow-xl border bg-slate-800 text-white border-slate-700 text-xs font-medium">
                  {toast.message}
              </div>
          ))}
      </div>
    </div>
  );
};

module.exports = App;