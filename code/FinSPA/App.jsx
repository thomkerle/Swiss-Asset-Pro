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
const ProjectStorageEngine = getModule('ProjectStorageEngine.js', () => safeRequire('./utils/ProjectStorageEngine.js')) || null;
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
const SecurityHealthModal = getModule('SecurityHealthModal.jsx', () => safeRequire('./components/SecurityHealthModal.jsx')) || (() => null);
const OnboardingWizard = getModule('OnboardingWizard.jsx', () => safeRequire('./components/OnboardingWizard.jsx')) || (() => null);
const ProjectMigration = getModule('ProjectMigration.js', () => safeRequire('./data/ProjectMigration.js')) || {};
const migrateProjectData = ProjectMigration.migrateProjectData || ((raw) => raw);
const computeDefaultDateRange = ProjectMigration.computeDefaultDateRange || (() => ({ from: `${new Date().getFullYear() - 1}-01-01`, to: new Date().toISOString().split('T')[0] }));
const JurisdictionRegistry = getModule('JurisdictionRegistry.js', () => safeRequire('./jurisdictions/JurisdictionRegistry.js')) || null;
const ProfileRegistry = getModule('ProfileRegistry.js', () => safeRequire('./profiles/ProfileRegistry.js')) || null;
const PlatformRegistry = getModule('PlatformRegistry.js', () => safeRequire('./platforms/PlatformRegistry.js')) || null;
const PlatformShell = getModule('PlatformShell.jsx', () => safeRequire('./components/platform/PlatformShell.jsx')) || {};
const LocationTrailBar = getModule('LocationTrailBar.jsx', () => safeRequire('./components/platform/LocationTrailBar.jsx')) || null;

const App = () => {
  const [fileHandle, setFileHandle] = useState(null);
  const [activeProjectFileName, setActiveProjectFileName] = useState(() => (
    ProjectStorageEngine?.getRememberedFileName ? ProjectStorageEngine.getRememberedFileName() : ''
  ));
  const sessionAutosaveBackupDoneRef = useRef(false);

  // Beim Start gespeicherten letzten FileHandle wiederherstellen (falls Browser/Desktop dies unterstützt)
  useEffect(() => {
    let cancelled = false;
    if (!ProjectStorageEngine?.getSavedLastFileHandle) return;
    ProjectStorageEngine.getSavedLastFileHandle().then((h) => {
      if (!cancelled && h && h.name) {
        setFileHandle(prev => prev || h);
        setActiveProjectFileName(prev => prev || h.name);
      }
    }).catch(() => {});
    return () => { cancelled = true; };
  }, []);
  const [projectSessionKey, setProjectSessionKey] = useState(() => {
    if (typeof window !== 'undefined' && !window.__finbundleProjectSessionId) {
      window.__finbundleProjectSessionId = `proj_${Date.now()}_init`;
    }
    return 1;
  });
  
  const hadCachedAutosaveRef = useRef(false);
  const [data, setData] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const localData = localStorage.getItem('finbundle_pro_autosave') || localStorage.getItem('finspa_pro_autosave');
        if (localData) {
          const parsed = JSON.parse(localData);
          if (parsed && parsed.version) {
            hadCachedAutosaveRef.current = true;
            return migrateProjectData(parsed);
          }
        }
      } catch (e) {
        console.error("[FinBundle] Autosave konnte nicht geladen werden:", e);
      }
    }
    return migrateProjectData(initialData);
  });

  // RC16 Welle 2: Erststart-Einrichtungsassistent erscheint nur, wenn noch kein Cache & keine Konten vorliegen
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(() => (
    !hadCachedAutosaveRef.current &&
    (!Array.isArray(data?.banks) || data.banks.length === 0) &&
    !data?.settings?.onboardingCompleted
  ));
  const [onboardingManualReopen, setOnboardingManualReopen] = useState(false);

  // --- RESPONSIVE & MULTI-OS RUNTIME DETECTION (RC16 OS-Switcher) ---
  const [viewportTick, setViewportTick] = useState(0);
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
  const [activeReport, setActiveReport] = useState(() => {
    const initProf = ProfileRegistry?.resolveEffectiveProfile
      ? ProfileRegistry.resolveEffectiveProfile(data?.settings || {})
      : null;
    const initPlat = PlatformRegistry?.resolveEffectivePlatform
      ? PlatformRegistry.resolveEffectivePlatform(data?.settings || {})
      : null;
    if (PlatformRegistry?.resolveDefaultReport) {
      return PlatformRegistry.resolveDefaultReport(initPlat, initProf);
    }
    if (typeof window !== 'undefined' && (Env.isAndroid() || window.innerWidth < 768)) return 'accountsHub';
    return initProf?.defaultReport || 'allocation';
  });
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
  // Tiefgeklonte, unveränderliche Baseline: schützt Undo/Redo und Aktions-Diffing selbst bei In-Place-Mutationen!
  const cleanStateBaselineRef = useRef(null);
  if (!cleanStateBaselineRef.current && UndoRedoEngine?.extractTrackedState) {
    cleanStateBaselineRef.current = UndoRedoEngine.extractTrackedState(data);
  }
  const syncUndoBaseline = (stateObj) => {
    if (UndoRedoEngine?.extractTrackedState && stateObj) {
      cleanStateBaselineRef.current = UndoRedoEngine.extractTrackedState(stateObj);
    }
  };
  const [undoRedoState, setUndoRedoState] = useState({
    canUndo: false, canRedo: false, undoCount: 0, redoCount: 0, lastUndoLabel: '', lastRedoLabel: '', undoEntries: [], redoEntries: []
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
      : (() => { const _d = new Date(); return `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, '0')}-${String(_d.getDate()).padStart(2, '0')}`; })()
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const interval = setInterval(() => {
      const nowStr = typeof RecurringBookingEngine.getLocalTodayStr === 'function'
        ? RecurringBookingEngine.getLocalTodayStr()
        : (() => { const _d = new Date(); return `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, '0')}-${String(_d.getDate()).padStart(2, '0')}`; })();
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
      syncUndoBaseline({
        ...(cleanStateBaselineRef.current || data || {}),
        banks: res.nextBanks,
        recurringBookings: res.nextRecurringBookings
      });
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
      setViewportTick(t => t + 1);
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
    if (useMobileShell && node) {
      setIsTreeVisible(false);
      if (node.selectedBooking) {
        setIsMobilePropsOpen(true);
      }
    } else if (!useMobileShell && node && node.selectedBooking) {
      setPropsVisiblePersist(true);
    }
  };

  const handleSelectReport = (rep) => {
    setActiveReport(rep);
    if (useMobileShell && rep) {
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
  const activeProfile = React.useMemo(() => {
    if (ProfileRegistry && typeof ProfileRegistry.resolveEffectiveProfile === 'function') {
      return ProfileRegistry.resolveEffectiveProfile(data?.settings || {});
    }
    return { id: 'pro_investor', scriptName: 'design_pro.js', density: 'compact', features: {}, allowedAssetClasses: 'all', allowedReports: 'all' };
  }, [
    data?.settings?.appProfile,
    JSON.stringify(data?.settings?.profileOverrides || {}),
    data?.settings?.aiEnabled,
    data?.settings?.tradingAgentEnabled,
    data?.settings?.showMarketPulse,
    data?.settings?.showAssetLogos,
    JSON.stringify(data?.settings?.investorProfile || {})
  ]);

  const activePlatform = React.useMemo(() => {
    if (PlatformRegistry && typeof PlatformRegistry.resolveEffectivePlatform === 'function') {
      return PlatformRegistry.resolveEffectivePlatform(data?.settings || {});
    }
    const androidNow = Env.isAndroid();
    return {
      id: androidNow ? 'android' : 'web',
      os: androidNow ? 'android' : 'web',
      formFactor: androidNow ? 'phone' : 'desktop',
      isAndroid: androidNow,
      isMac: Env.isMac ? Env.isMac() : false,
      isMobileLayout: androidNow || isMobile,
      preferTileHub: androidNow || isMobile,
      navigationMode: (androidNow || isMobile) ? 'tile_hub' : 'desktop_tree',
      defaultReport: (androidNow || isMobile) ? 'accountsHub' : null
    };
  }, [data?.settings?.platformUiMode, data?.settings?.fontFamily, data?.settings?.numericFontMode, isMobile, viewportTick]);

  const useMobileShell = Boolean(
    activePlatform && typeof activePlatform.useMobileShell === 'boolean'
      ? activePlatform.useMobileShell
      : isMobile
  );

  const defaultHomeReport = PlatformRegistry?.resolveDefaultReport
    ? PlatformRegistry.resolveDefaultReport(activePlatform, activeProfile)
    : (activePlatform?.preferTileHub ? 'accountsHub' : (activeProfile?.defaultReport || 'allocation'));

  useEffect(() => {
    if (PlatformRegistry && typeof PlatformRegistry.applyPlatformDesignToDocument === 'function') {
      PlatformRegistry.applyPlatformDesignToDocument(activePlatform);
    }
  }, [activePlatform]);

  // Im Kachel-Modus (Android / Tablet / Touch & Kacheln) bleibt der klassische Strukturbaum beim Editor-Wechsel konsequent ausgeblendet
  useEffect(() => {
    if (activePlatform?.preferTileHub && isTreeVisible) {
      setIsTreeVisible(false);
    }
  }, [activePlatform?.preferTileHub, viewMode, activeReport]);

  // =========================================================================
  // ANDROID & MOBILE ZURÜCK-NAVIGATION (Welle 16):
  // Verhindert versehentliches Schliessen der App bei Android '<' / Wischgeste:
  // 1) Schliesst offene Dialoge/Overlays  2) Schritt zurück im Verlauf  3) Doppel-Tippen zum Beenden
  // =========================================================================
  const navHistoryRef = useRef([]);
  const prevNavSnapRef = useRef(null);
  const isRestoringNavRef = useRef(false);
  const lastBackExitPressRef = useRef(0);

  useEffect(() => {
    const snap = {
      viewMode,
      activeReport: activeReport || null,
      selectedNodeId: selectedNode?.id || null,
      selectedBudgetType: selectedNode?.budgetType || null
    };
    const prev = prevNavSnapRef.current;
    if (prev && !isRestoringNavRef.current) {
      const changed =
        prev.viewMode !== snap.viewMode ||
        prev.activeReport !== snap.activeReport ||
        prev.selectedNodeId !== snap.selectedNodeId ||
        prev.selectedBudgetType !== snap.selectedBudgetType;
      if (changed) {
        navHistoryRef.current = [...navHistoryRef.current.slice(-39), prev];
      }
    }
    isRestoringNavRef.current = false;
    prevNavSnapRef.current = snap;
  }, [viewMode, activeReport, selectedNode?.id, selectedNode?.budgetType]);

  const androidBackHandlerRef = useRef(null);
  androidBackHandlerRef.current = () => {
    // 1) Selbstverwaltete Overlays / Modals (Struktur, Mitteilungen, Suche, Fly-In, MarketPulse, KI-Sidebar, Watchlist)
    if (typeof window !== 'undefined') {
      const ev = new CustomEvent('finbundle-android-back', { cancelable: true });
      window.dispatchEvent(ev);
      if (ev.defaultPrevented) return true;
    }

    // 2) App-Level-Dialoge & Sheets schliessen
    if (modalObj) { setModalObj(null); return true; }
    if (isMobilePropsOpen) { setIsMobilePropsOpen(false); return true; }
    if (isMobileReportsOpen) { setIsMobileReportsOpen(false); return true; }
    if (isMobileMenuOpen) { setIsMobileMenuOpen(false); return true; }
    if (isTreeVisible && useMobileShell) { setIsTreeVisible(false); return true; }
    if (isOnboardingOpen) { setIsOnboardingOpen(false); return true; }

    // 3) Geöffnete Einzelbuchung im Asset-Kontext schliessen
    if (selectedNode?.selectedBooking) {
      setSelectedNode(prev => (prev ? { ...prev, selectedBooking: null } : null));
      return true;
    }

    // 4) Bank-/Kategorie-Drilldown im Kachel-Hub eine Ebene zurück
    if (viewMode === 'vermoegen' && activeReport === 'accountsHub' && !selectedNode && typeof window !== 'undefined') {
      const hubEv = new CustomEvent('finbundle-tilehub-back', { cancelable: true });
      window.dispatchEvent(hubEv);
      if (hubEv.defaultPrevented) return true;
    }

    // 5) Vorherigen Screen aus dem In-App-Verlauf wiederherstellen
    if (navHistoryRef.current.length > 0) {
      const prevSnap = navHistoryRef.current.pop();
      isRestoringNavRef.current = true;
      setViewMode(prevSnap.viewMode || 'vermoegen');
      setActiveReport(prevSnap.activeReport || null);
      if (prevSnap.selectedNodeId) {
        if (prevSnap.selectedBudgetType) {
          const bList = data?.budget?.[prevSnap.selectedBudgetType] || [];
          const bItem = bList.find(it => it.id === prevSnap.selectedNodeId);
          setSelectedNode(bItem ? { ...bItem, budgetType: prevSnap.selectedBudgetType } : null);
        } else {
          const allA = typeof getAllAssets === 'function' ? getAllAssets(data?.banks || []) : [];
          const foundAsset = allA.find(a => a.id === prevSnap.selectedNodeId);
          const foundBank = !foundAsset ? (data?.banks || []).find(b => b.id === prevSnap.selectedNodeId) : null;
          setSelectedNode(foundAsset || foundBank || null);
        }
      } else {
        setSelectedNode(null);
      }
      return true;
    }

    // 6) Falls nicht auf dem Startscreen: sauber auf Startscreen (Konten) zurückkehren
    const isAtHome = viewMode === 'vermoegen' && !selectedNode && (activeReport === defaultHomeReport || activeReport === 'accountsHub');
    if (!isAtHome) {
      isRestoringNavRef.current = true;
      setViewMode('vermoegen');
      setSelectedNode(null);
      setActiveReport(defaultHomeReport);
      return true;
    }

    // 7) Auf Startscreen: Doppel-Zurück-Schutz (legt App in Hintergrund via minimizeApp, sonst exitApp)
    const now = Date.now();
    if (now - lastBackExitPressRef.current < 2500) {
      try {
        const capApp = window?.Capacitor?.Plugins?.App;
        if (capApp && typeof capApp.minimizeApp === 'function') {
          capApp.minimizeApp();
        } else if (capApp && typeof capApp.exitApp === 'function') {
          capApp.exitApp();
        }
      } catch (e) {}
      return false;
    }
    lastBackExitPressRef.current = now;
    showToast(safeT('msgPressBackAgainToExit', 'Erneut Zurück drücken zum Beenden'), 'info');
    return true;
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let capHandle = null;
    let popGuardActive = false;
    let removed = false;
    const isNativeCap = Boolean(Env.isCapacitor && Env.isCapacitor());
    const isAndroidOrMobile = Boolean(isNativeCap || activePlatform?.isAndroid || activePlatform?.useMobileShell || /android/i.test(navigator.userAgent || ''));

    const onPopState = () => {
      if (androidBackHandlerRef.current) {
        const handled = androidBackHandlerRef.current();
        if (handled) {
          try { window.history.pushState({ finbundleBackGuard: true }, ''); } catch (e) {}
        }
      }
    };

    const enablePopGuardFallback = () => {
      if (removed || popGuardActive || !isAndroidOrMobile) return;
      popGuardActive = true;
      try {
        if (!window.history.state?.finbundleBackGuard) {
          window.history.pushState({ finbundleBackGuard: true }, '');
        }
      } catch (e) {}
      window.addEventListener('popstate', onPopState);
    };

    const attachBackNavigation = async () => {
      let nativeAttached = false;
      try {
        let capApp = window?.Capacitor?.Plugins?.App || null;
        if (!capApp && isNativeCap) {
          try {
            const mod = require('@capacitor/app');
            capApp = mod?.App || mod?.default || null;
          } catch (e) {}
        }
        if (capApp && typeof capApp.addListener === 'function') {
          const handle = await capApp.addListener('backButton', () => {
            if (androidBackHandlerRef.current) androidBackHandlerRef.current();
          });
          if (removed) {
            if (handle?.remove) handle.remove();
            return;
          }
          capHandle = handle;
          nativeAttached = true;
        }
      } catch (e) {}

      // Falls @capacitor/app NICHT installiert ist (oder im mobilen Browser), sauber auf WebView/History popstate-Fallback umschalten!
      // Dadurch funktioniert '<' in JEDER Android-APK (mit oder ohne @capacitor/app) und kollidiert niemals doppelt.
      if (!nativeAttached) {
        enablePopGuardFallback();
      }
    };
    attachBackNavigation();

    return () => {
      removed = true;
      if (capHandle && typeof capHandle.remove === 'function') {
        try { capHandle.remove(); } catch (e) {}
      }
      if (popGuardActive) {
        window.removeEventListener('popstate', onPopState);
      }
    };
  }, [activePlatform?.isAndroid, activePlatform?.useMobileShell]);

  // Reagiert live auf Wechsel des Darstellungsmodus (Automatisch / Touch-Kacheln / Desktop) aus Einstellungen oder Mobile-Drawer
  const prevUiModeRef = useRef(data?.settings?.platformUiMode || 'auto');
  useEffect(() => {
    const curMode = data?.settings?.platformUiMode || 'auto';
    if (prevUiModeRef.current === curMode) return;
    prevUiModeRef.current = curMode;
    if (activePlatform?.preferTileHub) {
      setIsTreeVisible(false);
      if (viewMode === 'vermoegen' && !selectedNode) {
        setActiveReport('accountsHub');
      }
    } else {
      if (!useMobileShell) setIsTreeVisible(true);
      if (viewMode === 'vermoegen' && activeReport === 'accountsHub') {
        setActiveReport(activeProfile?.defaultReport || 'allocation');
      }
    }
  }, [data?.settings?.platformUiMode, activePlatform?.preferTileHub, useMobileShell]);

  const handleChangePlatformUiMode = (nextMode) => {
    const cleanMode = PlatformRegistry?.normalizeUiMode ? PlatformRegistry.normalizeUiMode(nextMode) : (nextMode || 'auto');
    updateTreeData({
      settings: {
        ...(data?.settings || {}),
        platformUiMode: cleanMode
      }
    }, { skipHistory: true });
    const modeLabels = {
      auto: safeT('platformModeAutoShort', 'Auto'),
      tiles: safeT('platformModeTilesShort', 'Kacheln'),
      desktop: safeT('platformModeDesktopShort', 'Desktop')
    };
    showToast(`${safeT('platformUiModeShortLabel', 'Darstellungsmodus')}: ${modeLabels[cleanMode] || cleanMode}`, 'info');
  };

  const hasProfileFeature = (featKey) => {
    if (ProfileRegistry && typeof ProfileRegistry.isFeatureEnabled === 'function') {
      return ProfileRegistry.isFeatureEnabled(activeProfile, featKey);
    }
    return true;
  };
  const isProfileReportAllowed = (repId) => {
    if (ProfileRegistry && typeof ProfileRegistry.isReportAllowed === 'function') {
      return ProfileRegistry.isReportAllowed(activeProfile, repId);
    }
    return true;
  };

  useEffect(() => {
    if (ProfileRegistry && typeof ProfileRegistry.applyProfileDesignToDocument === 'function') {
      ProfileRegistry.applyProfileDesignToDocument(activeProfile);
    }
    // Laufband sauber ausblenden, falls das gewählte Profil kein Laufband aktiviert
    if (activeProfile?.features?.runningBar === false && showRunningBar) {
      setShowRunningBar(false);
    }
    // Safety-Redirect: Falls aktuelle Ansicht oder Report im neuen Profil deaktiviert ist, sauber auf Profil-Standard wechseln
    const viewBlocked =
      (viewMode === 'ai' && !hasProfileFeature('aiCopilot')) ||
      (viewMode === 'tradingAgent' && !hasProfileFeature('tradingAgent')) ||
      (viewMode === 'liveEditor' && !hasProfileFeature('liveEditor')) ||
      (viewMode === 'datensicht' && !hasProfileFeature('dataView')) ||
      ((viewMode === 'plugin' || viewMode === 'managePlugins') && !hasProfileFeature('plugins'));
    if (viewBlocked) {
      setViewMode(activeProfile?.defaultView || 'vermoegen');
      setActiveReport(defaultHomeReport);
      setSelectedNode(null);
    } else if (viewMode === 'vermoegen' && activeReport && !isProfileReportAllowed(activeReport)) {
      setActiveReport(defaultHomeReport);
    }
    if (mobileMenuSection === 'plugins' && !hasProfileFeature('plugins')) {
      setMobileMenuSection('main');
    }
  }, [activeProfile, viewMode, activeReport]);

  if (typeof window !== 'undefined') {
    window.__finbundleLang = lang;
    window.__finbundleHomeCountry = data?.settings?.homeCountry || 'CH';
    window.__finbundleJurisdiction = activeJurisdiction;
    window.__finbundleActiveProfile = activeProfile;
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
          // Im Hintergrund nur queryPermission prüfen (kein unerlaubtes requestPermission ohne Klick)
          if (typeof fileHandle.queryPermission === 'function' && (await fileHandle.queryPermission(opts)) === 'granted') {
            if (!sessionAutosaveBackupDoneRef.current && data?.settings?.autoBackupOnSave !== false && ProjectStorageEngine) {
              sessionAutosaveBackupDoneRef.current = true;
              try {
                const prevFile = await fileHandle.getFile();
                if (prevFile && prevFile.size > 0) {
                  const prevBuf = await prevFile.arrayBuffer();
                  await ProjectStorageEngine.saveLocalIndexedDbBackup({
                    fileName: fileHandle.name,
                    content: prevBuf,
                    isZip: false,
                    maxBackups: data?.settings?.maxBackupCount || 10,
                    source: 'pre-autosave'
                  });
                }
              } catch (bakErr) {}
            }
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
      if (!foundNode) return null;
      return {
        ...foundNode,
        bookings: Array.isArray(foundNode.bookings) ? [...foundNode.bookings] : foundNode.bookings,
        balances: Array.isArray(foundNode.balances) ? [...foundNode.balances] : foundNode.balances,
        selectedBooking: null
      };
    });
  };

  const handleUndo = React.useCallback(() => {
    if (!undoStackRef.current) return;
    const currentSnapshotSource = cleanStateBaselineRef.current || latestDataRef.current;
    const res = undoStackRef.current.undo(currentSnapshotSource);
    if (!res) return;

    const restored = res.snapshot || {};
    syncUndoBaseline(restored);
    setUndoRedoState(res.state);

    setData(prev => ({
      ...prev,
      ...restored,
      lastModified: new Date().toISOString()
    }));
    syncSelectedAfterRestore(restored.banks, restored.budget);
    showToast(`${safeT('msgUndone', 'Rückgängig')}: ${res.label}`, 'info');
  }, [lang]);

  const handleRedo = React.useCallback(() => {
    if (!undoStackRef.current) return;
    const currentSnapshotSource = cleanStateBaselineRef.current || latestDataRef.current;
    const res = undoStackRef.current.redo(currentSnapshotSource, lang);
    if (!res) return;

    const restored = res.snapshot || {};
    syncUndoBaseline(restored);
    setUndoRedoState(res.state);

    setData(prev => ({
      ...prev,
      ...restored,
      lastModified: new Date().toISOString()
    }));
    syncSelectedAfterRestore(restored.banks, restored.budget);
    showToast(`${safeT('msgRedone', 'Wiederhergestellt')}: ${res.label}`, 'info');
  }, [lang]);

  const handleUndoTo = React.useCallback((steps) => {
    if (!undoStackRef.current || typeof undoStackRef.current.undoTo !== 'function') return;
    const currentSnapshotSource = cleanStateBaselineRef.current || latestDataRef.current;
    const res = undoStackRef.current.undoTo(steps, currentSnapshotSource);
    if (!res) return;

    const restored = res.snapshot || {};
    syncUndoBaseline(restored);
    setUndoRedoState(res.state);

    setData(prev => ({
      ...prev,
      ...restored,
      lastModified: new Date().toISOString()
    }));
    syncSelectedAfterRestore(restored.banks, restored.budget);
    showToast(`${safeT('msgUndone', 'Rückgängig')} (${res.steps}×): ${res.label}`, 'info');
  }, [lang]);

  const handleRedoTo = React.useCallback((steps) => {
    if (!undoStackRef.current || typeof undoStackRef.current.redoTo !== 'function') return;
    const currentSnapshotSource = cleanStateBaselineRef.current || latestDataRef.current;
    const res = undoStackRef.current.redoTo(steps, currentSnapshotSource, lang);
    if (!res) return;

    const restored = res.snapshot || {};
    syncUndoBaseline(restored);
    setUndoRedoState(res.state);

    setData(prev => ({
      ...prev,
      ...restored,
      lastModified: new Date().toISOString()
    }));
    syncSelectedAfterRestore(restored.banks, restored.budget);
    showToast(`${safeT('msgRedone', 'Wiederhergestellt')} (${res.steps}×): ${res.label}`, 'info');
  }, [lang]);

  const handleSelectiveUndo = React.useCallback((entryId) => {
    if (!undoStackRef.current || typeof undoStackRef.current.selectiveUndo !== 'function') return;
    const currentSnapshotSource = cleanStateBaselineRef.current || latestDataRef.current;
    const res = undoStackRef.current.selectiveUndo(entryId, currentSnapshotSource, lang);
    if (!res) return;
    if (!res.applied) {
      showToast(safeT('msgSelectiveUndoNotFound', 'Diese Buchung wurde bereits geändert oder entfernt.'), 'warning');
      return;
    }

    const restored = res.snapshot || {};
    syncUndoBaseline(restored);
    setUndoRedoState(res.state);

    setData(prev => ({
      ...prev,
      ...restored,
      lastModified: new Date().toISOString()
    }));
    syncSelectedAfterRestore(restored.banks, restored.budget);
    showToast(`${safeT('msgSelectiveUndone', 'Einzelne Buchung rückgängig')}: ${res.label}`, 'success');
  }, [lang]);

  const handleSelectiveRedo = React.useCallback((entryId) => {
    if (!undoStackRef.current || typeof undoStackRef.current.selectiveRedo !== 'function') return;
    const currentSnapshotSource = cleanStateBaselineRef.current || latestDataRef.current;
    const res = undoStackRef.current.selectiveRedo(entryId, currentSnapshotSource, lang);
    if (!res) return;
    if (!res.applied) {
      showToast(safeT('msgSelectiveUndoNotFound', 'Diese Buchung wurde bereits geändert oder entfernt.'), 'warning');
      return;
    }

    const restored = res.snapshot || {};
    syncUndoBaseline(restored);
    setUndoRedoState(res.state);

    setData(prev => ({
      ...prev,
      ...restored,
      lastModified: new Date().toISOString()
    }));
    syncSelectedAfterRestore(restored.banks, restored.budget);
    showToast(`${safeT('msgSelectiveRedone', 'Einzelne Buchung wiederhergestellt')}: ${res.label}`, 'success');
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
      setIsOnboardingOpen(false);
      setOnboardingManualReopen(false);
      setIsMobileMenuOpen(false);
      setIsMobilePropsOpen(false);
      setIsMobileReportsOpen(false);
      setActiveReport(defaultHomeReport);
      setViewMode('vermoegen');
      setProjectSessionKey(k => k + 1);
  };

  const handleNewProject = () => {
      if (window.confirm(t('msgNewProjectWarning') || 'Achtung: Alle nicht gespeicherten Änderungen gehen verloren. Neues Projekt starten?')) {
          resetProjectRuntimeCaches();
          setFileHandle(null);
          setActiveProjectFileName('');
          sessionAutosaveBackupDoneRef.current = false;
          if (ProjectStorageEngine?.clearLastFileHandle) ProjectStorageEngine.clearLastFileHandle().catch(() => {});
          const freshProject = {
              version: "Version 1.0.0 RC17", lastModified: new Date().toISOString(), settings: data.settings, 
              banks: [], recurringBookings: [], budget: { incomeSources: [], expenses: [], subscriptions: [] },
              goals: { fire: { target: 0, year: new Date().getFullYear() + 15 } }, scenarios: [],
              alerts: [], logoCache: {}, plugins: [], tradingAgentLog: [], tradingAgentHistory: [],
              aiContext: { history: [], apiMessages: [] }
          };
          setData(freshProject); syncUndoBaseline(freshProject);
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

  const applyLoadedProject = (imported, fileName, handle = null) => {
    if (!imported || (!imported.version && !Array.isArray(imported.banks))) {
      throw new Error(t('msgInvalidVersion') || "Ungültige FinBundle Projektdatei.");
    }
    imported.budget = {
      incomeSources: imported.budget?.incomeSources || [],
      expenses: imported.budget?.expenses || [],
      subscriptions: imported.budget?.subscriptions || []
    };
    imported.settings = {
      ...(imported.settings || {}),
      onboardingCompleted: true
    };
    resetProjectRuntimeCaches();
    sessionAutosaveBackupDoneRef.current = false;
    setFileHandle(handle);
    if (fileName) setActiveProjectFileName(fileName);
    if (handle && ProjectStorageEngine?.saveLastFileHandle) {
      ProjectStorageEngine.saveLastFileHandle(handle).catch(() => {});
    } else if (fileName && ProjectStorageEngine?.setRememberedFileName) {
      ProjectStorageEngine.setRememberedFileName(fileName);
    }
    const mig = migrateProjectData(imported);
    mig.settings = { ...(mig.settings || {}), onboardingCompleted: true };
    setData(mig);
    syncUndoBaseline(mig);
    setDateRange(computeDefaultDateRange(mig?.settings));
    runApiHealthCheck(mig?.settings, true);
    if (mig.settings?.language) setLang(mig.settings.language);
    // Erststart-Assistent sofort sauber schliessen und auf passende Startansicht springen
    setIsOnboardingOpen(false);
    setOnboardingManualReopen(false);
    setViewMode('vermoegen');
    setSelectedNode(null);
    const resolvedPlatAfter = PlatformRegistry?.resolveEffectivePlatform ? PlatformRegistry.resolveEffectivePlatform(mig?.settings || {}) : activePlatform;
    const resolvedProfAfter = ProfileRegistry?.resolveEffectiveProfile ? ProfileRegistry.resolveEffectiveProfile(mig?.settings || {}) : activeProfile;
    const nextRep = PlatformRegistry?.resolveDefaultReport
      ? PlatformRegistry.resolveDefaultReport(resolvedPlatAfter, resolvedProfAfter)
      : (resolvedPlatAfter?.preferTileHub ? 'accountsHub' : (resolvedProfAfter?.defaultReport || 'allocation'));
    setActiveReport(nextRep);
    showToast(t('msgOpenSuccess') || "Erfolgreich geöffnet", "success");
    try {
      const sanRep = typeof window !== 'undefined' ? window.__finbundleLastSanitizeReport : null;
      if (sanRep && sanRep.fixedCount > 0) {
        setTimeout(() => {
          showToast(`Datensatz-Sanitizer: ${sanRep.fixedCount} ungültige Kategorie-/Struktur-Einträge beim Laden automatisch repariert.`, 'info');
        }, 650);
      }
    } catch (e) {}
    notifyProjectSecurityAudit();
  };

  const openProjectFromArrayBuffer = async (arrayBuffer, fileName, handle = null) => {
    const headerBytes = new Uint8Array(arrayBuffer.slice(0, 4));
    const hasZipMagic = headerBytes.length >= 2 && headerBytes[0] === 0x50 && headerBytes[1] === 0x4B;
    const isZip = hasZipMagic || String(fileName || '').toLowerCase().endsWith('.zip');

    if (isZip) {
      setModalObj({
        type: 'pinPrompt',
        action: 'open',
        onConfirm: async (pin) => {
          try {
            if (typeof window.CryptoJS === 'undefined') throw new Error(t('msgCryptoNotLoaded') || "CryptoJS ist nicht geladen.");
            if (typeof window.JSZip === 'undefined') throw new Error(t('msgZipNotLoaded') || "JSZip ist nicht geladen.");

            const zip = await window.JSZip.loadAsync(arrayBuffer);
            const encEntry = zip.file("project.data.enc") || Object.values(zip.files || {}).find(f => !f.dir && f.name.endsWith('.enc'));
            const jsonEntry = !encEntry ? Object.values(zip.files || {}).find(f => !f.dir && f.name.toLowerCase().endsWith('.json')) : null;

            let content = '';
            if (encEntry) {
              const encryptedData = await encEntry.async("string");
              const bytes = window.CryptoJS.AES.decrypt(encryptedData, pin);
              content = bytes.toString(window.CryptoJS.enc.Utf8);
              if (!content) throw new Error(t('msgWrongPin') || "Falscher PIN oder beschädigte Datei.");
            } else if (jsonEntry) {
              content = await jsonEntry.async("string");
            } else {
              throw new Error(t('msgInvalidVersion') || "Keine gültige Projektdatei im ZIP gefunden.");
            }

            const imported = JSON.parse(content);
            applyLoadedProject(imported, fileName, handle);
          } catch (err) {
            showToast((t('msgOpenError') || "Fehler beim Öffnen: ") + err.message, "error");
          }
        }
      });
      return;
    }

    const rawText = new TextDecoder('utf-8').decode(arrayBuffer).replace(/^﻿/, '').trim();
    const imported = JSON.parse(rawText);
    applyLoadedProject(imported, fileName, handle);
  };

  const handleOpenProject = async (e) => {
    if (typeof window.showOpenFilePicker === 'function' && !Env.isAndroid() && (!e || !e.target || !e.target.files)) {
      try {
        const openOpts = {
          id: 'finbundle-project-io',
          types: [{ description: safeT('fileDescProject', 'FinBundle Projekt'), accept: { 'application/json': ['.json'], 'application/zip': ['.zip'] } }],
          multiple: false
        };
        try {
          const savedBaseDir = ProjectStorageEngine?.getSavedBaseDirHandle ? await ProjectStorageEngine.getSavedBaseDirHandle() : null;
          openOpts.startIn = savedBaseDir || fileHandle || 'documents';
        } catch (dirErr) {
          openOpts.startIn = 'documents';
        }
        const [handle] = await window.showOpenFilePicker(openOpts);
        const file = await handle.getFile();
        const buffer = await file.arrayBuffer();
        await openProjectFromArrayBuffer(buffer, file.name, handle);
      } catch (err) {
        if (err && err.name !== 'AbortError') showToast((t('msgOpenError') || "Fehler beim Öffnen: ") + err.message, "error");
      }
      return;
    }

    const file = e?.target?.files?.[0];
    if (!file) return;
    if (e?.target) {
      try { e.target.value = ''; } catch (clrErr) {}
    }

    try {
      const buffer = typeof file.arrayBuffer === 'function'
        ? await file.arrayBuffer()
        : await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (ev) => resolve(ev.target.result);
            reader.onerror = () => reject(new Error(t('msgOpenError') || 'Datei konnte nicht gelesen werden.'));
            reader.readAsArrayBuffer(file);
          });
      await openProjectFromArrayBuffer(buffer, file.name || 'FinBundle_Projekt.json', null);
    } catch (err) {
      showToast((t('msgError') || "Fehler: ") + err.message, "error");
    }
  };

  const handleSaveProject = async (saveAs = false) => {
    const autoBackup = data?.settings?.autoBackupOnSave !== false;
    const maxBackups = Math.max(1, Math.min(50, Number(data?.settings?.maxBackupCount) || 10));

    let isZip = false;
    if (!saveAs && fileHandle && fileHandle.name) {
        isZip = fileHandle.name.endsWith('.zip');
    } else if (!saveAs && activeProjectFileName && data?.settings?.saveMethod === undefined) {
        isZip = activeProjectFileName.endsWith('.zip');
    } else {
        isZip = data.settings?.saveMethod === 'zip';
    }

    const rawDesiredName = (!saveAs && (fileHandle?.name || activeProjectFileName))
        || data?.settings?.defaultProjectFileName
        || `FinBundle_Projekt_${new Date().toISOString().split('T')[0]}`;
    const preferredFileName = ProjectStorageEngine?.sanitizeFileName
        ? ProjectStorageEngine.sanitizeFileName(rawDesiredName, isZip)
        : `FinBundle_Projekt_${new Date().toISOString().split('T')[0]}.${isZip ? 'zip' : 'json'}`;

    // 1. Prüfen, ob ein Basisverzeichnis in den Einstellungen hinterlegt & erreichbar ist
    let activeBaseDirHandle = null;
    let baseDirFallbackTriggered = false;
    if (!Env.isAndroid() && ProjectStorageEngine?.getSavedBaseDirHandle) {
        try {
            const savedDir = await ProjectStorageEngine.getSavedBaseDirHandle();
            if (savedDir) {
                const check = await ProjectStorageEngine.verifyDirectoryAccessible(savedDir, !saveAs);
                if (check.ok) {
                    activeBaseDirHandle = savedDir;
                } else if (!saveAs) {
                    baseDirFallbackTriggered = true;
                }
            }
        } catch (dirErr) {
            if (!saveAs) baseDirFallbackTriggered = true;
        }
    }

    let targetHandle = saveAs ? null : fileHandle;
    let useBaseDirDirectly = Boolean(!saveAs && activeBaseDirHandle && !Env.isAndroid());

    // Falls ein direkter fileHandle existiert (ohne Basisverzeichnis), prüfen ob die Datei noch erreichbar ist
    if (!useBaseDirDirectly && targetHandle && !Env.isAndroid()) {
        try {
            const permOk = ProjectStorageEngine?.verifyHandlePermission
                ? await ProjectStorageEngine.verifyHandlePermission(targetHandle, 'readwrite', true)
                : true;
            if (!permOk) targetHandle = null;
        } catch (e) {
            targetHandle = null;
        }
    }

    // 2. Nur wenn weder Basisverzeichnis noch gültiger fileHandle vorliegt (oder "Speichern unter"), den Dateidialog öffnen
    if (!useBaseDirDirectly && (saveAs || !targetHandle) && window.showSaveFilePicker && !Env.isAndroid()) {
        if (baseDirFallbackTriggered) {
            showToast(
                safeT('msgBaseDirFallback', 'Basisverzeichnis nicht erreichbar – weiche auf Standardverzeichnis aus.'),
                'warning'
            );
        }
        const pickerOpts = {
            id: 'finbundle-project-io',
            suggestedName: preferredFileName,
            types: isZip
                ? [{ description: safeT('fileDescEncrypted', 'FinBundle Verschlüsselt'), accept: { 'application/zip': ['.zip'] } }]
                : [{ description: safeT('fileDescProject', 'FinBundle Projekt'), accept: { 'application/json': ['.json'] } }]
        };
        try {
            pickerOpts.startIn = activeBaseDirHandle || fileHandle || 'documents';
            targetHandle = await window.showSaveFilePicker(pickerOpts);
        } catch (err) {
            if (err && err.name === 'AbortError') return;
            // Falls startIn wegen verschobenem Verzeichnis scheitert, sauber mit 'documents' (Standardverzeichnis) wiederholen
            try {
                pickerOpts.startIn = 'documents';
                targetHandle = await window.showSaveFilePicker(pickerOpts);
            } catch (err2) {
                if (err2 && err2.name !== 'AbortError') {
                    console.error("[FinBundle Diagnose] FilePicker Fehler:", err2);
                    showToast((t('msgSaveError') || "Fehler beim Dateidialog: ") + err2.message, "error");
                }
                return;
            }
        }
    }

    const jsonStr = JSON.stringify(data, null, 2);

    const triggerBrowserDownload = async (content, zipped) => {
        const mime = zipped ? "application/zip" : "application/json";
        const fileName = preferredFileName || `FinBundle_Projekt_${new Date().toISOString().split('T')[0]}.${zipped ? 'zip' : 'json'}`;
        if (autoBackup && ProjectStorageEngine?.saveLocalIndexedDbBackup) {
            try {
                const prevAuto = localStorage.getItem('finbundle_pro_autosave');
                if (prevAuto) {
                    await ProjectStorageEngine.saveLocalIndexedDbBackup({
                        fileName: activeProjectFileName || fileName,
                        content: prevAuto,
                        isZip: false,
                        maxBackups,
                        source: 'pre-download'
                    });
                }
            } catch (e) {}
        }
        const blob = new Blob([content], { type: mime });
        if (typeof window !== 'undefined' && typeof window.finbundleSaveOrShare === 'function') {
            await window.finbundleSaveOrShare(blob, fileName, mime);
        } else {
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = fileName;
            a.click();
        }
        setActiveProjectFileName(fileName);
        if (ProjectStorageEngine?.setRememberedFileName) ProjectStorageEngine.setRememberedFileName(fileName);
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
                return;
            }

            // A) Direktes Speichern ins konfigurierte Basisverzeichnis (+ physisches Backup im Unterordner backups/)
            if (useBaseDirDirectly && activeBaseDirHandle && ProjectStorageEngine?.writeProjectToBaseDirectory) {
                const res = await ProjectStorageEngine.writeProjectToBaseDirectory(
                    activeBaseDirHandle,
                    preferredFileName,
                    isZip ? finalContent : jsonStr,
                    { autoBackup, maxBackups }
                );
                if (res.ok) {
                    // Zusätzlich lokale IndexedDB-Kopie sichern, falls Backup erzeugt wurde
                    if (autoBackup && ProjectStorageEngine?.saveLocalIndexedDbBackup) {
                        try {
                            const prevAuto = localStorage.getItem('finbundle_pro_autosave');
                            if (prevAuto) {
                                await ProjectStorageEngine.saveLocalIndexedDbBackup({
                                    fileName: preferredFileName,
                                    content: prevAuto,
                                    isZip: false,
                                    maxBackups,
                                    source: 'pre-save'
                                });
                            }
                        } catch (e) {}
                    }
                    setFileHandle(res.fileHandle);
                    setActiveProjectFileName(res.fileName);
                    sessionAutosaveBackupDoneRef.current = true;
                    setLastAutoSave(new Date());

                    const baseMsg = isZip
                        ? safeT('msgSavedInBaseDirZip', 'Verschlüsselt in „{dir}“ gespeichert').replace('{dir}', res.dirName || 'Basisverzeichnis')
                        : safeT('msgSavedInBaseDir', 'In „{dir}“ gespeichert').replace('{dir}', res.dirName || 'Basisverzeichnis');
                    const backupSuffix = res.backupInfo?.created
                        ? ` (${safeT('msgBackupCreatedShort', 'Backup erstellt')})`
                        : '';
                    showToast(`${baseMsg}: ${res.fileName}${backupSuffix}`, 'success');
                    return;
                }

                // Basisverzeichnis unerwartet nicht mehr erreichbar -> Fallback auf Standard-SavePicker!
                showToast(
                    safeT('msgBaseDirFallback', 'Basisverzeichnis nicht erreichbar – weiche auf Standardverzeichnis aus.'),
                    'warning'
                );
                if (window.showSaveFilePicker) {
                    try {
                        targetHandle = await window.showSaveFilePicker({
                            id: 'finbundle-project-io',
                            startIn: 'documents',
                            suggestedName: preferredFileName,
                            types: isZip
                                ? [{ description: safeT('fileDescEncrypted', 'FinBundle Verschlüsselt'), accept: { 'application/zip': ['.zip'] } }]
                                : [{ description: safeT('fileDescProject', 'FinBundle Projekt'), accept: { 'application/json': ['.json'] } }]
                        });
                    } catch (fbErr) {
                        if (fbErr && fbErr.name === 'AbortError') return;
                        throw fbErr;
                    }
                }
            }

            // B) Direktes Speichern über targetHandle (mit automatischem Backup der vorherigen Dateiversion)
            if (targetHandle && window.showSaveFilePicker) {
                const opts = { mode: 'readwrite' };
                if ((await targetHandle.queryPermission(opts)) !== 'granted') {
                    if ((await targetHandle.requestPermission(opts)) !== 'granted') {
                        throw new Error(t('msgPermissionDenied') || "Keine Schreibberechtigung für die Datei.");
                    }
                }

                let backupCreated = false;
                if (autoBackup && ProjectStorageEngine) {
                    try {
                        const existingFile = await targetHandle.getFile();
                        if (existingFile && existingFile.size > 0) {
                            const oldBuf = await existingFile.arrayBuffer();
                            await ProjectStorageEngine.saveLocalIndexedDbBackup({
                                fileName: targetHandle.name,
                                content: oldBuf,
                                isZip: targetHandle.name.endsWith('.zip'),
                                maxBackups,
                                source: 'pre-save'
                            });
                            backupCreated = true;
                        }
                    } catch (readOldErr) {}

                    // Falls zusätzlich ein Basisverzeichnis erreichbar ist, das alte Backup dort physisch in backups/ ablegen
                    if (activeBaseDirHandle && ProjectStorageEngine.writeBackupInDirectory) {
                        try {
                            const dirBak = await ProjectStorageEngine.writeBackupInDirectory(activeBaseDirHandle, targetHandle.name, maxBackups);
                            if (dirBak?.created) backupCreated = true;
                        } catch (e) {}
                    }
                }

                const writable = await targetHandle.createWritable();
                await writable.write(isZip ? finalContent : jsonStr);
                await writable.close();
                
                setFileHandle(targetHandle);
                setActiveProjectFileName(targetHandle.name);
                sessionAutosaveBackupDoneRef.current = true;
                if (ProjectStorageEngine?.saveLastFileHandle) {
                    ProjectStorageEngine.saveLastFileHandle(targetHandle).catch(() => {});
                }
                const mainMsg = isZip
                    ? (t('msgZipExportSuccess') || "Projekt verschlüsselt gespeichert")
                    : (t('msgSaveSuccess2') || "Projekt erfolgreich gespeichert");
                showToast(backupCreated ? `${mainMsg} (${safeT('msgBackupCreatedShort', 'Backup erstellt')})` : mainMsg, "success");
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

  const updateTreeData = (newData, options = {}) => {
      const skipHistory = Boolean(options?.skipHistory);
      const tracksChange = Boolean(undoStackRef.current && UndoRedoEngine?.hasTrackedKeys?.(newData));

      if (!skipHistory && tracksChange) {
          const baseline = cleanStateBaselineRef.current || latestDataRef.current;
          const meta = typeof UndoRedoEngine.inferChangeMeta === 'function'
              ? UndoRedoEngine.inferChangeMeta(newData, baseline, lang)
              : { label: UndoRedoEngine.inferChangeLabel(newData, baseline, lang), delta: null };
          const label = options?.historyLabel || meta.label;
          const nextState = undoStackRef.current.push(baseline, label, options?.coalesce !== false, meta.delta || null);
          setUndoRedoState(nextState);
      }

      if (tracksChange) {
          const mergedForBaseline = {
              ...(cleanStateBaselineRef.current || latestDataRef.current || {}),
              ...newData
          };
          syncUndoBaseline(mergedForBaseline);
      }

      setData(prev => ({
          ...prev,
          lastModified: new Date().toISOString(),
          ...newData
      }));
  };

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
              <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center z-[250] p-3 sm:p-4" onClick={() => setModalObj(null)}>
                  <div
                      data-android-sheet={useMobileShell ? 'true' : undefined}
                      onClick={e => e.stopPropagation()}
                      className="bg-white dark:bg-slate-900 shadow-2xl w-full max-w-[96vw] sm:max-w-md rounded-2xl border border-slate-200 dark:border-slate-700/90 overflow-hidden"
                  >
                      <div className="px-4 py-3 border-b border-gray-200 dark:border-slate-800 bg-gray-50/95 dark:bg-slate-900 flex items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                                  <Icon name="Lock" size={16} />
                              </div>
                              <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate">
                                  {modalObj.action === 'save' ? (t('titleZipEncrypt') || 'Projekt verschlüsseln') : (t('titleZipDecrypt') || 'Projekt entschlüsseln')}
                              </h3>
                          </div>
                          <button type="button" onClick={() => setModalObj(null)} className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center cursor-pointer shrink-0">
                              <Icon name="X" size={14} />
                          </button>
                      </div>
                      <div className="p-5">
                          <p className="text-xs text-gray-700 dark:text-gray-300 mb-2.5">{t('labelEnterPin') || 'Bitte PIN eingeben:'}</p>
                          <input 
                              type="password" 
                              id="zip-pin-input"
                              autoFocus
                              className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-xl dark:bg-slate-800 bg-transparent text-sm outline-none focus:ring-2 focus:ring-blue-500" 
                              onKeyDown={(e) => {
                                  if (e.key === 'Enter') document.getElementById('btn-submit-pin').click();
                              }}
                          />
                      </div>
                      <div className="fb-sheet-footer p-3.5 border-t border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-900 flex justify-end gap-2">
                          <button type="button" onClick={() => setModalObj(null)} className="px-4 py-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl transition-colors text-xs cursor-pointer">
                              {t('btnCancel') || 'Abbrechen'}
                          </button>
                          <button 
                              type="button"
                              id="btn-submit-pin"
                              onClick={() => {
                                  const pin = document.getElementById('zip-pin-input').value;
                                  if (pin) {
                                      setModalObj(null);
                                      modalObj.onConfirm(pin); 
                                  }
                              }} 
                              className={`px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-colors text-xs cursor-pointer ${useMobileShell ? 'flex-1' : ''}`}>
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
          return <SettingsModal data={data} updateTreeData={updateTreeData} setModalObj={setModalObj} showToast={showToast} defaultBookingCategories={defaultBookingCategories} initialTab={modalObj.initialTab} activeProfile={activeProfile} activePlatform={activePlatform} t={t} />;
      }
      
      if (modalObj.type === 'help') {
          return <HelpViewer setModalObj={setModalObj} lang={lang} />;
      }

      if (modalObj.type === 'about') {
          return <AboutDialog setModalObj={setModalObj} t={t} />;
      }

      if (modalObj.type === 'onboarding') {
          setTimeout(() => {
              setModalObj(null);
              setOnboardingManualReopen(true);
              setIsOnboardingOpen(true);
          }, 0);
          return null;
      }

      if (modalObj.type === 'securityHealth') {
          return (
              <SecurityHealthModal
                  data={data}
                  setModalObj={setModalObj}
                  onSelectNode={(node) => { setViewMode('vermoegen'); handleSelectReport(null); handleSelectNode(node); }}
                  updateTreeData={updateTreeData}
                  showToast={showToast}
                  t={t}
              />
          );
      }

      if (modalObj.type === 'promoteWatchlist') {
          const wAsset = modalObj.asset;
          if (!wAsset) return null;
          const bksCount = Array.isArray(wAsset.bookings) ? wAsset.bookings.filter(b => b && !b._isAutoValuation).length : 0;
          const balsCount = Array.isArray(wAsset.balances) ? wAsset.balances.length : 0;
          const hasSimData = bksCount > 0 || balsCount > 0 || Number(wAsset.shares || 0) > 0;

          const executePromote = (clearSimHistory, openBuyAfter) => {
              const promoteRec = (nodes) => (nodes || []).map(n => {
                  if (n.id === wAsset.id) {
                      if (clearSimHistory) {
                          return {
                              ...n,
                              isWatchlist: false,
                              bookings: [],
                              balances: [],
                              shares: 0
                          };
                      }
                      return { ...n, isWatchlist: false };
                  }
                  if (n.children) return { ...n, children: promoteRec(n.children) };
                  return n;
              });
              const nextBanks = promoteRec(data.banks || []);
              updateTreeData({ banks: nextBanks });
              const updatedAsset = clearSimHistory
                ? { ...wAsset, isWatchlist: false, bookings: [], balances: [], shares: 0, selectedBooking: null }
                : { ...wAsset, isWatchlist: false };
              if (selectedNode && selectedNode.id === wAsset.id) {
                  setSelectedNode(updatedAsset);
              }
              if (openBuyAfter) {
                  const isSecPromo = ['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'].includes(String(wAsset.assetClass || '').toLowerCase());
                  const promoInitType = isSecPromo ? 'Kauf' : 'Einzahlung';
                  setModalObj({
                      type: 'addBooking',
                      assetId: wAsset.id,
                      defaultType: promoInitType,
                      prefill: {
                          type: promoInitType,
                          date: appTodayStr,
                          price: isSecPromo && Number(wAsset.price) > 0 ? Number(wAsset.price) : '',
                          bookingExchangeRate: (wAsset.currency && wAsset.currency !== (data?.settings?.baseCurrency || 'CHF'))
                            ? (Number(wAsset.exchangeRate) || 1)
                            : 1,
                          comment: safeT('watchlistInitialBuyComment', 'Erst-Kauf (aus Watchlist übernommen)')
                      }
                  });
                  showToast(safeT('watchlistPromotedCleanBuyToast', 'Watchlist bereinigt – bitte echten Erst-Kauf erfassen.'), 'info');
              } else {
                  setModalObj(null);
                  showToast(
                    clearSimHistory
                      ? safeT('watchlistPromotedCleanToast', 'Asset sauber ins echte Depot übernommen (Simulationsdaten zurückgesetzt).')
                      : safeT('watchlistPromotedToast', 'Asset wurde ins echte Depot übernommen.'),
                    'success'
                  );
              }
          };

          return (
              <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center z-[210] p-3 sm:p-4" onClick={() => setModalObj(null)}>
                  <div
                      data-android-sheet={useMobileShell ? 'true' : undefined}
                      onClick={e => e.stopPropagation()}
                      className="bg-white dark:bg-slate-900 shadow-2xl w-full max-w-[96vw] sm:max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700/90 overflow-hidden"
                  >
                      <div className="px-4 py-3 border-b border-gray-200 dark:border-slate-800 bg-gray-50/95 dark:bg-slate-900 flex items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                                  <Icon name="TrendingUp" size={16} />
                              </div>
                              <div className="min-w-0">
                                  <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate">
                                      {safeT('watchlistPromoteTitle', 'Watchlist → Echtes Depot übernehmen')}
                                  </h3>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                      {wAsset.name}{wAsset.ticker ? ` (${wAsset.ticker})` : ''}
                                  </p>
                              </div>
                          </div>
                          <button type="button" onClick={() => setModalObj(null)} className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center cursor-pointer shrink-0">
                              <Icon name="X" size={14} />
                          </button>
                      </div>

                      <div className="p-4 sm:p-5 space-y-3 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                          <p className="leading-relaxed">
                              {safeT('watchlistPromoteDesc', 'Alle Stammdaten (Ticker, ISIN, Logo, Kurs-Alarme, Dividenden-Prognose & aktueller Börsenkurs) bleiben vollständig erhalten.')}
                          </p>
                          {hasSimData && (
                              <div className="p-3 rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                                  <div className="font-bold flex items-center gap-1.5">
                                      <Icon name="AlertTriangle" size={14} className="text-amber-600 dark:text-amber-400 shrink-0" />
                                      <span>{safeT('watchlistPromoteSimFound', 'Vorhandene Watchlist-/Simulationsdaten erkannt:')}</span>
                                  </div>
                                  <div className="font-mono text-[11px]">
                                      {bksCount} {safeT('bookingsLabel', 'Buchung(en)')} • {balsCount} {safeT('balancesLabel', 'Stichtags-Saldo/Salden')}
                                      {Number(wAsset.price) > 0 ? ` • Kurs: ${Number(wAsset.price).toFixed(2)} ${wAsset.currency || baseCur}` : ''}
                                  </div>
                                  <p className="text-[11px] opacity-90">
                                      {safeT('watchlistPromoteSimHint', 'Empfehlung: Simulationsdaten löschen, damit dein reales Nettovermögen und die Performance (TWR/XIRR) exakt beim echten Erst-Kauf starten.')}
                                  </p>
                              </div>
                          )}
                      </div>

                      <div className="fb-sheet-footer p-3.5 border-t border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-900 flex flex-col gap-2">
                          <button
                              type="button"
                              onClick={() => executePromote(true, true)}
                              className="w-full py-2.5 px-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-colors text-xs cursor-pointer flex items-center justify-center gap-1.5"
                          >
                              <Icon name="PlusCircle" size={14} />
                              <span>{safeT('btnPromoteCleanAndBuy', 'Sauber starten (Simulation löschen) & Erst-Kauf erfassen')}</span>
                          </button>
                          <button
                              type="button"
                              onClick={() => executePromote(true, false)}
                              className="w-full py-2.5 px-3 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 font-bold rounded-xl transition-colors text-xs cursor-pointer"
                          >
                              {safeT('btnPromoteCleanOnly', 'Sauber übernehmen (ohne sofortige Kaufbuchung)')}
                          </button>
                          {hasSimData && (
                              <button
                                  type="button"
                                  onClick={() => executePromote(false, false)}
                                  className="w-full py-2 px-3 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold rounded-xl transition-colors text-xs cursor-pointer"
                              >
                                  {safeT('btnPromoteKeepHistory', 'Nur Watchlist-Flag entfernen (bestehende Buchungen behalten)')}
                              </button>
                          )}
                          <button
                              type="button"
                              onClick={() => setModalObj(null)}
                              className="w-full py-2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-semibold text-xs cursor-pointer"
                          >
                              {safeT('btnCancel', 'Abbrechen')}
                          </button>
                      </div>
                  </div>
              </div>
          );
      }

      if (modalObj.type === 'deleteNode') {
          const node = modalObj.node;
          return (
              <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center z-[210] p-3 sm:p-4" onClick={() => setModalObj(null)}>
                  <div
                      data-android-sheet={useMobileShell ? 'true' : undefined}
                      onClick={e => e.stopPropagation()}
                      className="bg-white dark:bg-slate-900 shadow-2xl w-full max-w-[96vw] sm:max-w-md rounded-2xl border border-slate-200 dark:border-slate-700/90 overflow-hidden"
                  >
                      <div className="px-4 py-3 border-b border-gray-200 dark:border-slate-800 bg-gray-50/95 dark:bg-slate-900 flex items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200/80 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                                  <Icon name="Trash" size={16} />
                              </div>
                              <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate">{t('deleteNodeTitle') || 'Löschen'}</h3>
                          </div>
                          <button type="button" onClick={() => setModalObj(null)} className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center cursor-pointer shrink-0">
                              <Icon name="X" size={14} />
                          </button>
                      </div>
                      <div className="p-5 text-xs sm:text-sm text-gray-700 dark:text-gray-300">
                          <p>{t('deleteNodeConfirmPrefix') || 'Möchten Sie'} <strong className="text-slate-900 dark:text-white">{node.name}</strong> {t('deleteNodeConfirmSuffix') || 'wirklich löschen?'}</p>
                      </div>
                      <div className="fb-sheet-footer p-3.5 border-t border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-900 flex flex-col gap-2">
                          {!node.isArchived && !node.budgetType && (
                              <button type="button" onClick={() => { handlePropChangeTree(node.id, 'isArchived', true); setModalObj(null); showToast(t('msgArchived') || 'Archiviert', "success"); }} className="w-full py-2.5 bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/60 dark:text-amber-300 text-amber-900 font-bold rounded-xl transition-colors text-xs cursor-pointer">
                                  {t('btnArchiveOnly') || 'Archivieren'}
                              </button>
                          )}
                          <button type="button" onClick={() => { actuallyDeleteNode(node); setModalObj(null); showToast(t('msgDeletedPermanent') || 'Gelöscht', "success"); }} className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl transition-colors text-xs cursor-pointer">
                              {t('btnDeletePermanent') || 'Löschen'}
                          </button>
                          <button type="button" onClick={() => setModalObj(null)} className="w-full py-2.5 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl transition-colors text-xs cursor-pointer">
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
          activeProfile={activeProfile}
      />;
  };

  const baseCur = data?.settings?.baseCurrency || 'CHF';
  
  const flatAssets = typeof getAllAssets === 'function' ? getAllAssets(data?.banks || []) : [];
  const allAssetsCount = flatAssets.filter(a => !a.isArchived && !a.isWatchlist).length;
  const banksCount = (data?.banks || []).filter(b => b && !b.isArchived).length;

  const todayStr = appTodayStr;
  const totalWealth = flatAssets.reduce((sum, asset) => {
      if (asset.isArchived || asset.isWatchlist) return sum; 
      const val = typeof getAssetValueAtDate === 'function' ? getAssetValueAtDate(asset, todayStr, flatAssets, baseCur) : 0;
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
        ...(activePlatform?.preferTileHub ? [{ id: 'accountsHub', label: safeT('repAccountsHubTitle', 'Konten · Kachel-Übersicht'), icon: 'LayoutGrid' }] : []),
        ...(activeProfile?.id === 'bookkeeper' ? [{ id: 'bookkeeperHome', label: safeT('repBookkeeperHomeTitle', 'Konten & Budget · Übersicht'), icon: 'Wallet' }] : []),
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
  ].map(group => ({
    ...group,
    items: group.items.filter(rep => isProfileReportAllowed(rep.id))
  })).filter(group => group.items.length > 0);

  // --- MOBILE / TOUCH SHELL AUSGELAGERT IN components/platform/PlatformShell.jsx (RC16 Welle 3) ---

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
        .no-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
        .no-scrollbar::-webkit-scrollbar {
          display: none;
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

      {/* Desktop MenuBar bleibt immer gemountet (für globale Event-Listener), wird in der Mobile-Shell ausgeblendet */}
      <div className={useMobileShell ? "hidden" : "block w-full shrink-0"}>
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
          undoLabel={undoRedoState.lastUndoLabel}
          redoLabel={undoRedoState.lastRedoLabel}
          undoEntries={undoRedoState.undoEntries || []}
          redoEntries={undoRedoState.redoEntries || []}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onUndoTo={handleUndoTo}
          onRedoTo={handleRedoTo}
          onSelectiveUndo={handleSelectiveUndo}
          onSelectiveRedo={handleSelectiveRedo}
          showRunningBar={showRunningBar}
          toggleRunningBar={toggleRunningBar}
          isPropsVisible={isPropsVisible}
          togglePropsVisible={togglePropsVisible}
          hideSparklines={isMobile}
          activeProfile={activeProfile}
          activePlatform={activePlatform}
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

      {/* Mobile Top App Bar (ausgelagert in PlatformShell.jsx) */}
      {PlatformShell.MobileTopBar && (
        <PlatformShell.MobileTopBar
          visible={useMobileShell}
          data={data}
          lang={lang}
          viewMode={viewMode}
          setViewMode={setViewMode}
          activeReport={activeReport}
          selectedNode={selectedNode}
          isTreeVisible={isTreeVisible}
          setIsTreeVisible={setIsTreeVisible}
          activeProfile={activeProfile}
          activePlatform={activePlatform}
          ProfileRegistry={ProfileRegistry}
          MenuBar={MenuBar}
          defaultHomeReport={defaultHomeReport}
          handleSelectNode={handleSelectNode}
          handleSelectReport={handleSelectReport}
          setMobileMenuSection={setMobileMenuSection}
          setIsMobileMenuOpen={setIsMobileMenuOpen}
          setIsMobilePropsOpen={setIsMobilePropsOpen}
          hasProfileFeature={hasProfileFeature}
          isPrivacyMode={isPrivacyMode}
          togglePrivacyMode={togglePrivacyMode}
          showRunningBar={showRunningBar}
          toggleRunningBar={toggleRunningBar}
          theme={theme}
          setTheme={setTheme}
          undoRedoState={undoRedoState}
          handleUndo={handleUndo}
          handleRedo={handleRedo}
          handleUndoTo={handleUndoTo}
          handleRedoTo={handleRedoTo}
          handleSelectiveUndo={handleSelectiveUndo}
          handleSelectiveRedo={handleSelectiveRedo}
          setModalObj={setModalObj}
          totalWealth={totalWealth}
          budgetNet={budgetNet}
          baseCur={baseCur}
          fCur={fCur}
          t={t}
          safeT={safeT}
        />
      )}

      {/* Live Börsen-Laufband (Running-Bar): nur wenn im aktiven Profil aktiviert */}
      {hasProfileFeature('runningBar') && (
        <MarketRunningBar
          key={`mrb_${projectSessionKey}`}
          data={data}
          isVisible={showRunningBar}
          onClose={toggleRunningBar}
          onSelectAsset={(assetNode) => handleSelectNode({ ...assetNode, selectedBooking: null })}
          isPrivacyMode={isPrivacyMode}
          t={t}
        />
      )}
      {PlatformShell.MobileMenuDrawer && (
        <PlatformShell.MobileMenuDrawer
          visible={useMobileShell}
          isOpen={isMobileMenuOpen}
          onClose={() => setIsMobileMenuOpen(false)}
          data={data}
          lang={lang}
          handleSetLang={handleSetLang}
          viewMode={viewMode}
          setViewMode={setViewMode}
          activeReport={activeReport}
          activePlatform={activePlatform}
          defaultHomeReport={defaultHomeReport}
          handleSelectNode={handleSelectNode}
          handleSelectReport={handleSelectReport}
          mobileMenuSection={mobileMenuSection}
          setMobileMenuSection={setMobileMenuSection}
          hasProfileFeature={hasProfileFeature}
          showRunningBar={showRunningBar}
          toggleRunningBar={toggleRunningBar}
          isPrivacyMode={isPrivacyMode}
          togglePrivacyMode={togglePrivacyMode}
          setModalObj={setModalObj}
          setOnboardingManualReopen={setOnboardingManualReopen}
          setIsOnboardingOpen={setIsOnboardingOpen}
          onChangePlatformUiMode={handleChangePlatformUiMode}
          handleNewProject={handleNewProject}
          handleOpenProject={handleOpenProject}
          handleSaveProject={handleSaveProject}
          handleImportParqetCSV={handleImportParqetCSV}
          handleExportCSV={handleExportCSV}
          handleExportPDF={handleExportPDF}
          handleExportExcel={handleExportExcel}
          handlePrint={handlePrint}
          reportCategories={reportCategories}
          totalWealth={totalWealth}
          baseCur={baseCur}
          lastModTime={lastModTime}
          fCur={fCur}
          showToast={showToast}
          safeT={safeT}
        />
      )}
      {PlatformShell.MobileReportsSheet && (
        <PlatformShell.MobileReportsSheet
          visible={useMobileShell}
          isOpen={isMobileReportsOpen}
          onClose={() => setIsMobileReportsOpen(false)}
          reportCategories={reportCategories}
          activeReport={activeReport}
          viewMode={viewMode}
          setViewMode={setViewMode}
          handleSelectNode={handleSelectNode}
          handleSelectReport={handleSelectReport}
          safeT={safeT}
        />
      )}
      
      {/* Standort- & Mini-Baum-Übersicht (ersetzt die schwere Baum-Seitenleiste im Kachel-Modus konsequent) */}
      {LocationTrailBar && activePlatform?.preferTileHub && (
        <LocationTrailBar
          visible={true}
          useMobileShell={useMobileShell}
          onOpenReportsSheet={() => setIsMobileReportsOpen(true)}
          reportCategories={reportCategories}
          data={data}
          viewMode={viewMode}
          setViewMode={setViewMode}
          activeReport={activeReport}
          selectedNode={selectedNode}
          handleSelectNode={handleSelectNode}
          handleSelectReport={handleSelectReport}
          hasProfileFeature={hasProfileFeature}
          showArchived={showArchived}
          setShowArchived={setShowArchived}
          setModalObj={setModalObj}
          updateTreeData={updateTreeData}
          deleteNode={requestDeleteNode}
          fCur={fCur}
          t={t}
        />
      )}

      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        
        {/* TreeView: Im Kachel-Modus komplett ausgeblendet (Standort-Übersicht via LocationTrailBar); sonst Desktop angedockt / Mobile Overlay */}
        {activePlatform?.preferTileHub ? null : useMobileShell ? (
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
                  activeProfile={activeProfile}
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
            activeProfile={activeProfile}
            t={t} 
          />
        )}

        <div className="flex-1 min-w-0 min-h-0 h-full relative overflow-auto" id="printable-editor">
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
            setShowArchived={setShowArchived}
            deleteNode={requestDeleteNode}
            dateRange={dateRange} 
            setDateRange={setDateRange} 
            setModalObj={setModalObj} 
            updateTreeData={updateTreeData} 
            activeProfile={activeProfile}
            activePlatform={activePlatform}
            onOpenReportsSheet={useMobileShell ? () => setIsMobileReportsOpen(true) : null}
            fCur={fCur} 
            t={t} 
            showToast={showToast} 
          />
        </div>

        {/* PropertyEditor: Auf Desktop rechts angedockt, in der Mobile-Shell als Slide-Over-Sheet (bei Budget-Posten übernimmt der volle inline BudgetEditor) */}
        {!activeReport && selectedNode && !selectedNode.budgetType && viewMode !== 'liveEditor' && viewMode !== 'tradingAgent' && viewMode !== 'ai' && (
          useMobileShell ? (
            <>
              {isMobilePropsOpen && (
                <div className="fixed inset-0 z-[205] flex items-center justify-center p-2 sm:p-4">
                  <div
                    className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
                    onClick={() => setIsMobilePropsOpen(false)}
                  />
                  <div
                    data-android-sheet="true"
                    className="relative z-10 w-full max-w-[96vw] sm:max-w-3xl h-[88vh] max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/90 shadow-2xl flex flex-col overflow-hidden"
                  >
                    <div className="px-4 py-3 bg-gray-50/95 dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 flex items-center justify-between gap-2.5 shrink-0">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                          <Icon name={selectedNode.selectedBooking ? 'Edit' : (selectedNode.type === 'bank' ? 'Building' : 'Settings')} size={17} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white leading-tight truncate">
                              {selectedNode.selectedBooking
                                ? (selectedNode.selectedBooking._isBal ? safeT('editBalance', 'Saldo bearbeiten') : safeT('editBooking', 'Buchung bearbeiten'))
                                : (selectedNode.type === 'bank' ? safeT('propBankTitle', 'Institut & Gebühren') : (selectedNode.type === 'category' ? safeT('category', 'Kategorie') : safeT('propEditorTitle', 'Eigenschaften')))}
                            </h3>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60 text-[9.5px] font-bold uppercase shrink-0">
                              {safeT('labelAutoSave', 'Auto-Save')}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {selectedNode.bankName ? `${selectedNode.bankName} · ` : ''}{selectedNode.name}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsMobilePropsOpen(false)}
                        className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                        title={safeT('btnClose', 'Schliessen')}
                      >
                        <Icon name="X" size={15} />
                      </button>
                    </div>
                    <div className="flex-1 min-h-0 flex flex-col w-full overflow-hidden">
                      <PropertyEditor 
                        key={`pem_${projectSessionKey}`}
                        data={data} 
                        activeReport={activeReport} 
                        selectedNode={selectedNode} 
                        setSelectedNode={handleSelectNode} 
                        updateTreeData={updateTreeData} 
                        syncExchangeRates={syncExchangeRates} 
                        setModalObj={setModalObj}
                        isMobile={true}
                        activeProfile={activeProfile}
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
                setModalObj={setModalObj}
                isMobile={false}
                activeProfile={activeProfile}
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

      {/* Android Bottom Navigation (PlatformShell) vs. Desktop Status Bar */}
      {useMobileShell ? (
        PlatformShell.MobileBottomNav ? (
          <PlatformShell.MobileBottomNav
            visible={true}
            viewMode={viewMode}
            setViewMode={setViewMode}
            activeReport={activeReport}
            selectedNode={selectedNode}
            isTreeVisible={isTreeVisible}
            setIsTreeVisible={setIsTreeVisible}
            isMobileReportsOpen={isMobileReportsOpen}
            setIsMobileReportsOpen={setIsMobileReportsOpen}
            activePlatform={activePlatform}
            defaultHomeReport={defaultHomeReport}
            handleSelectNode={handleSelectNode}
            handleSelectReport={handleSelectReport}
            hasProfileFeature={hasProfileFeature}
            safeT={safeT}
          />
        ) : null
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
                <button
                    type="button"
                    onClick={() => setModalObj({ type: 'settings', initialTab: 'profile' })}
                    className="hidden lg:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-200/80 dark:bg-slate-800 hover:bg-indigo-100 dark:hover:bg-indigo-950/60 hover:text-indigo-700 dark:hover:text-indigo-300 text-[10px] font-bold transition-colors cursor-pointer"
                    title={safeT('statusBarOsTooltip', 'Aktives Betriebssystem & Darstellungsmodus (Klicken zum Anpassen)')}
                >
                    <Icon name={PlatformRegistry?.getOsDisplayMeta ? PlatformRegistry.getOsDisplayMeta(activePlatform?.os, lang).icon : 'Monitor'} size={10} />
                    <span>
                        {PlatformRegistry?.getOsDisplayMeta ? PlatformRegistry.getOsDisplayMeta(activePlatform?.os, lang).name : (activePlatform?.os || 'Web')}
                        {activePlatform?.preferTileHub ? ` · ${safeT('platformModeTilesShort', 'Kacheln')}` : ''}
                    </span>
                </button>
            </div>

            <div className="hidden lg:flex items-center gap-4 opacity-90 relative">
                <span className="flex items-center gap-1" title={t('titleBankCatCount') || "Anzahl Banken / Hauptkategorien"}><Icon name="Building" size={10} /> {banksCount}</span>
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
                <span className="opacity-70">{t('version') || 'Version'}: 1.0.0 RC17</span>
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
      
      {isOnboardingOpen && OnboardingWizard && (
        <OnboardingWizard
          data={data}
          lang={lang}
          setLang={handleSetLang}
          theme={theme}
          setTheme={setTheme}
          isManualReopen={onboardingManualReopen}
          onImportProject={(ev) => handleOpenProject(ev)}
          onSkip={() => {
            setIsOnboardingOpen(false);
            setOnboardingManualReopen(false);
            if (!data?.settings?.onboardingCompleted) {
              updateTreeData({ settings: { ...(data.settings || {}), onboardingCompleted: true } }, { skipHistory: true });
            }
          }}
          onComplete={({ settings: nextSettings, starterBanks, enableRunningBar }) => {
            const patch = { settings: nextSettings };
            if (Array.isArray(starterBanks) && starterBanks.length > 0 && (!data?.banks || data.banks.length === 0)) {
              patch.banks = starterBanks;
            }
            const resolvedNext = ProfileRegistry?.resolveEffectiveProfile
              ? ProfileRegistry.resolveEffectiveProfile(nextSettings)
              : null;
            updateTreeData(patch, { skipHistory: true });
            if (nextSettings?.language && nextSettings.language !== lang) setLang(nextSettings.language);
            if (resolvedNext?.defaultView) setViewMode(resolvedNext.defaultView);
            const nextDefaultRep = PlatformRegistry?.resolveDefaultReport
              ? PlatformRegistry.resolveDefaultReport(activePlatform, resolvedNext)
              : (resolvedNext?.defaultReport || 'allocation');
            if (nextDefaultRep) setActiveReport(nextDefaultRep);
            setSelectedNode(null);
            if (typeof enableRunningBar === 'boolean') {
              setShowRunningBar(enableRunningBar);
              try { localStorage.setItem('finbundle_running_bar', enableRunningBar ? '1' : '0'); } catch (e) {}
            }
            setIsOnboardingOpen(false);
            setOnboardingManualReopen(false);
            const profMeta = ProfileRegistry?.getProfileMeta ? ProfileRegistry.getProfileMeta(nextSettings.appProfile, nextSettings.language || lang) : null;
            showToast(
              `${safeT('msgOnboardingComplete', 'Einrichtung abgeschlossen')}: ${profMeta?.name || nextSettings.appProfile}`,
              'success'
            );
          }}
          showToast={showToast}
          t={t}
        />
      )}

      {ModalHandler()}
      
      <div className={`fixed ${useMobileShell ? 'bottom-16' : 'bottom-4'} right-4 z-[260] space-y-1.5 pointer-events-none`}>
          {toasts.map(toast => (
              <div key={toast.id} className="px-3.5 py-2 rounded-lg shadow-xl border bg-slate-800 text-white border-slate-700 text-xs font-medium">
                  {toast.message}
              </div>
          ))}
      </div>
    </div>
  );
};

class FinBundleErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMsg: '', stack: '' };
  }
  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMsg: error && error.message ? String(error.message) : String(error || 'Unbekannter Laufzeitfehler'),
      stack: error && error.stack ? String(error.stack) : ''
    };
  }
  componentDidCatch(error, info) {
    try {
      console.error('[FinBundle ErrorBoundary]', error, info);
    } catch (e) {}
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-slate-950 text-slate-100 flex items-center justify-center p-4 fb-top-bar-safe fb-bottom-nav-safe">
          <div className="max-w-lg w-full bg-slate-900 border border-rose-500/40 rounded-2xl shadow-2xl p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-400 flex items-center justify-center font-black text-lg shrink-0">
                !
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-extrabold text-white">FinBundle PRO — Laufzeitfehler</h2>
                <p className="text-xs text-slate-400">Die Ansicht konnte nicht gerendert werden (deine gespeicherten Daten sind sicher).</p>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs text-rose-300 overflow-auto max-h-40 whitespace-pre-wrap break-words">
              {this.state.errorMsg}
            </div>
            <div className="flex flex-wrap gap-2 justify-end">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, errorMsg: '', stack: '' })}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                Erneut versuchen
              </button>
              <button
                type="button"
                onClick={() => { if (typeof window !== 'undefined' && window.location) window.location.reload(); }}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
              >
                App neu laden
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const SafeApp = (props) => (
  <FinBundleErrorBoundary>
    <App {...props} />
  </FinBundleErrorBoundary>
);

module.exports = SafeApp;