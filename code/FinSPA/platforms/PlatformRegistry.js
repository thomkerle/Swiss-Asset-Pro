/**
 * @file PlatformRegistry.js
 * @description Zentrale RC16 Betriebssystem-, Plattform- & Typografie-Engine für FinBundle PRO (Welle 1–5).
 * Erkennt automatisch Android, Windows, macOS, Linux & Web (inkl. Formfaktor Phone/Tablet/Desktop),
 * lädt das passende OS-Design-Skript dynamisch zur Laufzeit (platform_*.js), steuert den
 * Darstellungsmodus ('auto' | 'tiles' | 'desktop') und setzt eine einheitliche App-Schriftart
 * (settings.fontFamily + settings.numericFontMode) konsistent über die gesamte Anwendung durch.
 */

const loadEnvRuntime = () => {
  try {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const k = Object.keys(window.__FinSPAModules).find(x => x === 'utils/EnvRuntime.js' || x.endsWith('/EnvRuntime.js'));
      if (k && typeof window.require === 'function') {
        const mod = window.require(k);
        if (mod?.Env) return mod.Env;
      }
    }
  } catch (e) {}
  try {
    const mod = require('../utils/EnvRuntime.js');
    if (mod?.Env) return mod.Env;
  } catch (e) {}
  return {
    getOS: () => 'web',
    getFormFactor: () => 'desktop',
    isTouchDevice: () => false,
    isAndroid: () => false,
    isMac: () => false,
    isWindows: () => false,
    isLinux: () => false,
    isElectron: () => false,
    isWebView: () => false,
    isCapacitor: () => false,
    isWeb: () => true,
    getUrlOsOverride: () => null
  };
};

const PLATFORM_DESIGN_PATHS = {
  android: { rel: './designs/platform_android.js', suffix: 'platforms/designs/platform_android.js' },
  windows: { rel: './designs/platform_windows.js', suffix: 'platforms/designs/platform_windows.js' },
  macos: { rel: './designs/platform_macos.js', suffix: 'platforms/designs/platform_macos.js' },
  linux: { rel: './designs/platform_linux.js', suffix: 'platforms/designs/platform_linux.js' },
  web: { rel: './designs/platform_web.js', suffix: 'platforms/designs/platform_web.js' }
};

const FONT_PRESETS = [
  {
    id: 'auto',
    labelKey: 'fontPresetAuto',
    fallbackLabel: {
      de: 'System-Standard (OS-optimiert)',
      en: 'System Default (OS-optimized)',
      fr: 'Système par défaut (optimisé OS)',
      it: 'Predefinito di sistema (ottimizzato OS)'
    },
    stack: null // wird aus dem aktiven OS-Skript bezogen
  },
  {
    id: 'clean_sans',
    labelKey: 'fontPresetCleanSans',
    fallbackLabel: {
      de: 'Modern Fintech (Inter / Segoe UI / SF Pro)',
      en: 'Modern Fintech (Inter / Segoe UI / SF Pro)',
      fr: 'Fintech moderne (Inter / Segoe UI / SF Pro)',
      it: 'Fintech moderno (Inter / Segoe UI / SF Pro)'
    },
    stack: '"Inter", "Segoe UI Variable", "Segoe UI", -apple-system, BlinkMacSystemFont, "Roboto", system-ui, sans-serif'
  },
  {
    id: 'swiss_neo',
    labelKey: 'fontPresetSwissNeo',
    fallbackLabel: {
      de: 'Schweizer Präzision (Helvetica Neue / Arial)',
      en: 'Swiss Precision (Helvetica Neue / Arial)',
      fr: 'Précision suisse (Helvetica Neue / Arial)',
      it: 'Precisione svizzera (Helvetica Neue / Arial)'
    },
    stack: '"Helvetica Neue", "Arial", "Liberation Sans", system-ui, sans-serif'
  },
  {
    id: 'roboto',
    labelKey: 'fontPresetRoboto',
    fallbackLabel: {
      de: 'Android Material (Roboto / Noto Sans)',
      en: 'Android Material (Roboto / Noto Sans)',
      fr: 'Android Material (Roboto / Noto Sans)',
      it: 'Android Material (Roboto / Noto Sans)'
    },
    stack: '"Roboto", "Noto Sans", "Segoe UI", system-ui, sans-serif'
  },
  {
    id: 'humanist',
    labelKey: 'fontPresetHumanist',
    fallbackLabel: {
      de: 'Klare Lesbarkeit (Verdana / Tahoma)',
      en: 'High Readability (Verdana / Tahoma)',
      fr: 'Haute lisibilité (Verdana / Tahoma)',
      it: 'Alta leggibilità (Verdana / Tahoma)'
    },
    stack: '"Verdana", "Tahoma", "Geneva", system-ui, sans-serif'
  }
];

const CODE_MONO_STACK = 'ui-monospace, "SFMono-Regular", "Cascadia Mono", "Consolas", "Roboto Mono", monospace';

const OS_DISPLAY_META = {
  android: {
    id: 'android',
    icon: 'Smartphone',
    name: { de: 'Android', en: 'Android', fr: 'Android', it: 'Android' }
  },
  windows: {
    id: 'windows',
    icon: 'Monitor',
    name: { de: 'Windows', en: 'Windows', fr: 'Windows', it: 'Windows' }
  },
  macos: {
    id: 'macos',
    icon: 'Monitor',
    name: { de: 'macOS', en: 'macOS', fr: 'macOS', it: 'macOS' }
  },
  linux: {
    id: 'linux',
    icon: 'Terminal',
    name: { de: 'Linux', en: 'Linux', fr: 'Linux', it: 'Linux' }
  },
  web: {
    id: 'web',
    icon: 'Globe',
    name: { de: 'Web Browser', en: 'Web Browser', fr: 'Navigateur Web', it: 'Browser Web' }
  }
};

const FORM_FACTOR_LABELS = {
  phone: { de: 'Smartphone', en: 'Smartphone', fr: 'Smartphone', it: 'Smartphone' },
  tablet: { de: 'Tablet', en: 'Tablet', fr: 'Tablette', it: 'Tablet' },
  desktop: { de: 'Desktop', en: 'Desktop', fr: 'Bureau', it: 'Desktop' }
};

const PLATFORM_UI_MODES = [
  {
    id: 'auto',
    icon: 'Sparkles',
    titleKey: 'platformModeAutoTitle',
    descKey: 'platformModeAutoDesc',
    fallbackTitle: { de: 'Automatisch (OS-Erkennung)', en: 'Automatic (OS Detection)', fr: 'Automatique (Détection OS)', it: 'Automatico (Rilevamento OS)' },
    fallbackDesc: {
      de: 'Android nutzt automatisch Kachel-Hub & Touch-Navigation; Windows, macOS & Linux nutzen Menüleiste & Strukturbaum.',
      en: 'Android automatically uses the Tile Hub & touch navigation; Windows, macOS & Linux use the desktop menu bar & tree view.',
      fr: 'Android utilise automatiquement la vue en tuiles tactile ; Windows, macOS et Linux utilisent la barre de menus et l’arborescence.',
      it: 'Android usa automaticamente i riquadri touch; Windows, macOS e Linux usano la barra dei menu e la struttura ad albero.'
    }
  },
  {
    id: 'tiles',
    icon: 'LayoutGrid',
    titleKey: 'platformModeTilesTitle',
    descKey: 'platformModeTilesDesc',
    fallbackTitle: { de: 'Touch & Kacheln', en: 'Touch & Tiles', fr: 'Tactile & Tuiles', it: 'Touch & Riquadri' },
    fallbackDesc: {
      de: 'Konsequente Konten-Kachel-Übersicht mit + Schnellbuchung direkt auf jeder Kachel — ideal für Android, Tablets & Touch-Laptops.',
      en: 'Consistent account tile hub with instant + booking entry on every tile — ideal for Android, tablets & touch laptops.',
      fr: 'Vue cohérente en tuiles avec saisie rapide + sur chaque compte — idéal pour Android, tablettes et écrans tactiles.',
      it: 'Panoramica coerente a riquadri con registrazione rapida + su ogni conto — ideale per Android, tablet e schermi touch.'
    }
  },
  {
    id: 'desktop',
    icon: 'Monitor',
    titleKey: 'platformModeDesktopTitle',
    descKey: 'platformModeDesktopDesc',
    fallbackTitle: { de: 'Klassischer Desktop', en: 'Classic Desktop', fr: 'Bureau classique', it: 'Desktop classico' },
    fallbackDesc: {
      de: 'Volle Desktop-Menüleiste, dauerhaft angedockter Strukturbaum und kompakte Tabellenansicht (auch auf grossen Tablets).',
      en: 'Full desktop menu bar, docked navigation tree and compact table view (also usable on large tablets).',
      fr: 'Barre de menus complète, arborescence ancrée et tableaux compacts (également utilisable sur grandes tablettes).',
      it: 'Barra dei menu completa, albero ancorato e tabelle compatte (utilizzabile anche su tablet grandi).'
    }
  }
];

const FALLBACK_PLATFORM_DESIGN = {
  id: 'web',
  scriptName: 'platform_web.js',
  navigationMode: 'desktop_tree',
  preferTileHub: false,
  defaultReport: null,
  shortcutStyle: 'ctrl',
  windowChrome: {
    showWindowControls: false,
    reserveMacTrafficLights: false,
    draggableTitleBar: false
  },
  interaction: {
    touchFirst: false,
    enableDragSort: true,
    minTouchPx: 34,
    tileGridClass: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
  },
  cssVars: { light: {}, dark: {} },
  customCss: ''
};

const loadedPlatformCache = {};

const normalizeOsId = (rawId) => {
  const s = String(rawId || '').trim().toLowerCase();
  if (s === 'android') return 'android';
  if (s === 'macos' || s === 'mac' || s === 'darwin') return 'macos';
  if (s === 'windows' || s === 'win' || s === 'win32') return 'windows';
  if (s === 'linux') return 'linux';
  return 'web';
};

const normalizeUiMode = (rawMode) => {
  const s = String(rawMode || 'auto').trim().toLowerCase();
  if (s === 'tiles' || s === 'desktop') return s;
  return 'auto';
};

const normalizeFontPresetId = (rawFont) => {
  const s = String(rawFont || 'auto').trim().toLowerCase();
  if (FONT_PRESETS.some(p => p.id === s)) return s;
  return 'auto';
};

const normalizeNumericFontMode = (rawNumMode) => {
  const s = String(rawNumMode || 'unified').trim().toLowerCase();
  return s === 'mono' ? 'mono' : 'unified';
};

const getOsDisplayMeta = (osId, lang = 'de') => {
  const id = normalizeOsId(osId);
  const entry = OS_DISPLAY_META[id] || OS_DISPLAY_META.web;
  return {
    id,
    icon: entry.icon,
    name: entry.name[lang] || entry.name.de
  };
};

const getFormFactorLabel = (formFactor, lang = 'de') => {
  const ff = FORM_FACTOR_LABELS[formFactor] || FORM_FACTOR_LABELS.desktop;
  return ff[lang] || ff.de;
};

const loadPlatformDesignScript = (osId) => {
  const id = normalizeOsId(osId);
  if (loadedPlatformCache[id]) return loadedPlatformCache[id];

  const entry = PLATFORM_DESIGN_PATHS[id] || PLATFORM_DESIGN_PATHS.web;
  let design = null;

  try {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const keys = Object.keys(window.__FinSPAModules);
      const foundKey = keys.find(k => k === entry.suffix || k.endsWith('/' + entry.suffix) || k.endsWith('/platform_' + id + '.js'));
      if (foundKey && typeof window.require === 'function') {
        const mod = window.require(foundKey);
        if (mod && typeof mod === 'object') design = mod.default || mod;
      }
    }
  } catch (e) {}

  if (!design) {
    try {
      if (id === 'android') design = require('./designs/platform_android.js');
      else if (id === 'windows') design = require('./designs/platform_windows.js');
      else if (id === 'macos') design = require('./designs/platform_macos.js');
      else if (id === 'linux') design = require('./designs/platform_linux.js');
      else design = require('./designs/platform_web.js');
      if (design && design.default) design = design.default;
    } catch (e) {}
  }

  const resolved = {
    ...FALLBACK_PLATFORM_DESIGN,
    ...(design || {}),
    id,
    windowChrome: {
      ...FALLBACK_PLATFORM_DESIGN.windowChrome,
      ...(design?.windowChrome || {})
    },
    interaction: {
      ...FALLBACK_PLATFORM_DESIGN.interaction,
      ...(design?.interaction || {})
    },
    cssVars: {
      light: { ...(design?.cssVars?.light || {}) },
      dark: { ...(design?.cssVars?.dark || {}) }
    }
  };
  loadedPlatformCache[id] = resolved;
  return resolved;
};

const resolveFontStack = (fontFamilyId, design) => {
  const presetId = normalizeFontPresetId(fontFamilyId);
  const preset = FONT_PRESETS.find(p => p.id === presetId);
  if (preset && preset.stack) return preset.stack;
  return design?.cssVars?.light?.['--fb-os-font'] || 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
};

/**
 * Ermittelt die effektive Plattform- & Typografie-Konfiguration aus OS-Erkennung, URL-Override (?os=...)
 * und Nutzer-Einstellungen (platformUiMode, fontFamily, numericFontMode).
 */
const resolveEffectivePlatform = (settings = {}) => {
  const Env = loadEnvRuntime();
  const detectedOs = normalizeOsId(Env.getOS ? Env.getOS() : 'web');
  const formFactor = Env.getFormFactor ? Env.getFormFactor() : 'desktop';
  const isTouch = Env.isTouchDevice ? Env.isTouchDevice() : false;
  const urlOverride = Env.getUrlOsOverride ? Env.getUrlOsOverride() : null;

  const uiMode = normalizeUiMode(settings?.platformUiMode);
  const fontFamily = normalizeFontPresetId(settings?.fontFamily);
  const numericFontMode = normalizeNumericFontMode(settings?.numericFontMode);
  const effectiveOs = detectedOs;
  const design = loadPlatformDesignScript(effectiveOs);
  const resolvedFontStack = resolveFontStack(fontFamily, design);

  const isNarrowPhone = formFactor === 'phone';
  const isAndroidLike = effectiveOs === 'android' || isNarrowPhone;

  let preferTileHub = Boolean(design.preferTileHub || isNarrowPhone);
  let navigationMode = isAndroidLike ? 'tile_hub' : (design.navigationMode || 'desktop_tree');
  let useMobileShell = isAndroidLike;

  if (uiMode === 'tiles') {
    preferTileHub = true;
    navigationMode = 'tile_hub';
    useMobileShell = isAndroidLike;
  } else if (uiMode === 'desktop') {
    preferTileHub = false;
    navigationMode = 'desktop_tree';
    const widthNow = typeof window !== 'undefined' ? Number(window.innerWidth || 1280) : 1280;
    useMobileShell = widthNow < 600;
  }

  return {
    ...design,
    os: effectiveOs,
    detectedOs,
    urlOverride,
    uiMode,
    fontFamily,
    numericFontMode,
    resolvedFontStack,
    formFactor,
    isTouch: Boolean(isTouch || effectiveOs === 'android'),
    isAndroid: effectiveOs === 'android',
    isMac: effectiveOs === 'macos',
    isWindows: effectiveOs === 'windows',
    isLinux: effectiveOs === 'linux',
    isWeb: effectiveOs === 'web',
    isMobileLayout: useMobileShell,
    useMobileShell,
    preferTileHub,
    navigationMode,
    defaultReport: preferTileHub ? 'accountsHub' : (design.defaultReport || null)
  };
};

const applyPlatformDesignToDocument = (resolvedPlatform) => {
  if (typeof document === 'undefined' || !resolvedPlatform) return;
  const htmlEl = document.documentElement;
  htmlEl.setAttribute('data-os', resolvedPlatform.os || 'web');
  htmlEl.setAttribute('data-formfactor', resolvedPlatform.formFactor || 'desktop');
  htmlEl.setAttribute('data-input', resolvedPlatform.isTouch ? 'touch' : 'pointer');
  htmlEl.setAttribute('data-nav-mode', resolvedPlatform.navigationMode || 'desktop_tree');
  htmlEl.setAttribute('data-ui-mode', resolvedPlatform.uiMode || 'auto');
  htmlEl.setAttribute('data-font', resolvedPlatform.fontFamily || 'auto');
  htmlEl.setAttribute('data-num-font', resolvedPlatform.numericFontMode || 'unified');

  const fontStack = resolvedPlatform.resolvedFontStack || resolvedPlatform.cssVars?.light?.['--fb-os-font'] || 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const numFontStack = resolvedPlatform.numericFontMode === 'mono' ? CODE_MONO_STACK : fontStack;

  const lightVars = Object.entries({
    ...(resolvedPlatform.cssVars?.light || {}),
    '--fb-font-sans': fontStack,
    '--fb-font-num': numFontStack,
    '--fb-font-code': CODE_MONO_STACK
  })
    .map(([k, v]) => `  ${k}: ${v};`)
    .join('\n');

  const darkVars = Object.entries(resolvedPlatform.cssVars?.dark || {})
    .map(([k, v]) => `  ${k}: ${v};`)
    .join('\n');

  // Einheitliche App-Typografie + globales, theme-konformes Scrollbar-Design (Light & Dark, inkl. .no-scrollbar)
  const unifiedTypographyCss = `
    html:not(.dark) {
      color-scheme: light;
    }
    html.dark {
      color-scheme: dark;
    }
    html, body, #app-container, .font-sans,
    button, input, select, textarea, optgroup, option, table, th, td {
      font-family: var(--fb-font-sans) !important;
    }
    .font-mono {
      font-family: var(--fb-font-num) !important;
      font-variant-numeric: tabular-nums lining-nums;
      font-feature-settings: "tnum" 1, "lnum" 1;
    }
    code, pre, kbd, samp, .fb-code-mono {
      font-family: var(--fb-font-code) !important;
    }
    .tabular-nums {
      font-variant-numeric: tabular-nums lining-nums;
      font-feature-settings: "tnum" 1, "lnum" 1;
    }
    /* Globales, dezentes Scrollbar-Design für ALLE Container (nie mehr weisse Windows-Balken im Dark Mode!) */
    #app-container * {
      scrollbar-width: thin;
      scrollbar-color: rgba(148, 163, 184, 0.45) transparent;
    }
    html.dark #app-container * {
      scrollbar-color: rgba(71, 85, 105, 0.65) transparent;
    }
    #app-container *::-webkit-scrollbar {
      width: 6px;
      height: 6px;
    }
    #app-container *::-webkit-scrollbar-track {
      background: transparent;
    }
    #app-container *::-webkit-scrollbar-corner {
      background: transparent;
    }
    #app-container *::-webkit-scrollbar-thumb {
      background-color: rgba(148, 163, 184, 0.42);
      border-radius: 9999px;
      border: 1px solid transparent;
      background-clip: content-box;
    }
    html.dark #app-container *::-webkit-scrollbar-thumb {
      background-color: rgba(71, 85, 105, 0.62);
    }
    #app-container *::-webkit-scrollbar-thumb:hover {
      background-color: rgba(100, 116, 139, 0.72);
    }
    html.dark #app-container *::-webkit-scrollbar-thumb:hover {
      background-color: rgba(100, 116, 139, 0.88);
    }
    .finspa-scrollbar-thin {
      scrollbar-width: thin;
      scrollbar-color: rgba(148, 163, 184, 0.4) transparent;
    }
    html.dark .finspa-scrollbar-thin {
      scrollbar-color: rgba(71, 85, 105, 0.55) transparent;
    }
    .finspa-scrollbar-thin::-webkit-scrollbar {
      width: 4px;
      height: 4px;
    }
    .finspa-scrollbar-thin::-webkit-scrollbar-track {
      background: transparent;
    }
    .finspa-scrollbar-thin::-webkit-scrollbar-thumb {
      background-color: rgba(148, 163, 184, 0.38);
      border-radius: 9999px;
    }
    html.dark .finspa-scrollbar-thin::-webkit-scrollbar-thumb {
      background-color: rgba(71, 85, 105, 0.58);
    }
    .finspa-scrollbar-thin:hover::-webkit-scrollbar-thumb {
      background-color: rgba(100, 116, 139, 0.7);
    }
    .no-scrollbar {
      -ms-overflow-style: none !important;
      scrollbar-width: none !important;
    }
    .no-scrollbar::-webkit-scrollbar {
      display: none !important;
      width: 0 !important;
      height: 0 !important;
    }
  `;

  const sharedTileCss = (resolvedPlatform.preferTileHub || resolvedPlatform.isTouch)
    ? `
    html[data-nav-mode="tile_hub"] button,
    html[data-nav-mode="tile_hub"] select,
    html[data-nav-mode="tile_hub"] input,
    html[data-input="touch"] button,
    html[data-input="touch"] select,
    html[data-input="touch"] input {
      touch-action: manipulation;
    }
    html[data-nav-mode="tile_hub"] .fb-android-tile {
      border-radius: var(--fb-os-radius, 1.1rem);
      transition: transform 0.12s ease, box-shadow 0.15s ease, border-color 0.15s ease;
    }
    html[data-nav-mode="tile_hub"] .fb-android-tile:active {
      transform: scale(0.988);
    }
    html[data-nav-mode="tile_hub"] .fb-touch-field {
      min-height: 42px;
    }
    html[data-nav-mode="tile_hub"] .fb-touch-btn {
      min-height: 40px;
    }
    @media (hover: none), (pointer: coarse) {
      .group .group-hover\:opacity-100 {
        opacity: 0.92 !important;
      }
    }`
    : '';

  const cssText = [
    `/* FinBundle PRO Dynamic OS & Typography Design: ${resolvedPlatform.scriptName} (${resolvedPlatform.os}/${resolvedPlatform.formFactor}/${resolvedPlatform.uiMode}/${resolvedPlatform.fontFamily}) */`,
    lightVars ? `:root {\n${lightVars}\n}` : '',
    darkVars ? `html.dark {\n${darkVars}\n}` : '',
    resolvedPlatform.customCss || '',
    unifiedTypographyCss,
    sharedTileCss
  ].filter(Boolean).join('\n');

  let styleEl = document.getElementById('finbundle-platform-design');
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'finbundle-platform-design';
    document.head.appendChild(styleEl);
  }
  if (styleEl.textContent !== cssText) {
    styleEl.textContent = cssText;
  }

  // Android Edge-to-Edge Safe-Area Schutz (API 35+ / Emulator / Pixel Punch-Hole):
  // Stellt sicher, dass viewport-fit=cover gesetzt ist und berechnet einen sicheren Fallback,
  // falls Android WebView env(safe-area-inset-top) trotz überlagerter Statusleiste als 0px meldet.
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    try {
      const capPlatform = window.Capacitor && typeof window.Capacitor.getPlatform === 'function'
        ? window.Capacitor.getPlatform()
        : null;
      const isNativeAndroid = capPlatform === 'android' || (Boolean(window.Capacitor?.isNativePlatform?.()) && /android/i.test(navigator.userAgent || ''));
      const isRealAndroidUa = /android/i.test(navigator.userAgent || '') && !resolvedPlatform?.urlOverride;

      if (resolvedPlatform.isAndroid || isNativeAndroid || isRealAndroidUa) {
        let vpMeta = document.querySelector('meta[name="viewport"]');
        if (vpMeta) {
          const vpContent = vpMeta.getAttribute('content') || '';
          if (!/viewport-fit\s*=\s*cover/i.test(vpContent)) {
            vpMeta.setAttribute('content', vpContent ? `${vpContent}, viewport-fit=cover` : 'width=device-width, initial-scale=1.0, viewport-fit=cover');
          }
        }

        // Capacitor StatusBar lesbar (heller Text auf dunklem #0f172a TopBar-Hintergrund)
        try {
          const sb = window.Capacitor?.Plugins?.StatusBar;
          if (sb) {
            if (typeof sb.setStyle === 'function') sb.setStyle({ style: 'DARK' }).catch(() => {});
            if (typeof sb.setBackgroundColor === 'function') sb.setBackgroundColor({ color: '#0f172a' }).catch(() => {});
          }
        } catch (sbErr) {}

        // Messe reales env(safe-area-inset-top) & env(safe-area-inset-bottom)
        let envTopPx = 0;
        let envBottomPx = 0;
        if (document.body) {
          const probe = document.createElement('div');
          probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top, 0px);padding-bottom:env(safe-area-inset-bottom, 0px);';
          document.body.appendChild(probe);
          const cs = window.getComputedStyle(probe);
          envTopPx = parseFloat(cs.paddingTop) || 0;
          envBottomPx = parseFloat(cs.paddingBottom) || 0;
          document.body.removeChild(probe);
        }

        // Android-OS-Version & echte Edge-to-Edge-Erkennung:
        // Auf Android 13/14 (z.B. Teclast Tablet) setzt das System die WebView bereits sauber ZWISCHEN Status- und Navigationsleiste!
        // Ein pauschaler Fallback-Abstand erzeugt dort ungenutzte Lücken oben & unten.
        // Nur wenn Android >= 15 (API 35+ Edge-to-Edge) aktiv ist UND die WebView tatsächlich 100% der Bildschirmhöhe überlagert (osInsetDelta < 16px),
        // wird ein schlanker Fallback-Abstand angewandt.
        const uaStr = String(navigator.userAgent || '');
        const androidVerMatch = uaStr.match(/Android\s+(\d+)/i);
        const androidMajor = androidVerMatch ? parseInt(androidVerMatch[1], 10) : 0;
        const innerW = Number(window.innerWidth || 400);
        const innerH = Number(window.innerHeight || 800);
        const scrW = Number(window.screen?.width || 0);
        const scrH = Number(window.screen?.height || 0);
        const expectedAxisH = (scrW > 0 && scrH > 0)
          ? (innerW >= innerH ? Math.min(scrW, scrH) : Math.max(scrW, scrH))
          : 0;
        const osInsetDelta = expectedAxisH > 0 ? Math.max(0, expectedAxisH - innerH) : 99;
        const isEdgeToEdgeForced = isNativeAndroid && androidMajor >= 15 && osInsetDelta < 16;

        const isPhoneWidth = innerW < 720;
        const fallbackTop = isEdgeToEdgeForced ? (isPhoneWidth ? 38 : 24) : 0;
        const fallbackBottom = isEdgeToEdgeForced ? 16 : 0;

        htmlEl.style.setProperty('--fb-safe-top', envTopPx >= 12 ? `${Math.ceil(envTopPx)}px` : `${fallbackTop}px`);
        htmlEl.style.setProperty('--fb-safe-bottom', envBottomPx >= 12 ? `${Math.ceil(envBottomPx)}px` : `${fallbackBottom}px`);
      } else {
        htmlEl.style.setProperty('--fb-safe-top', '0px');
        htmlEl.style.setProperty('--fb-safe-bottom', '0px');
      }
    } catch (saErr) {}

    window.__finbundleActivePlatform = resolvedPlatform;
    try {
      window.dispatchEvent(new CustomEvent('finbundle-platform-changed', { detail: resolvedPlatform }));
    } catch (e) {}
  }
};

const resolveDefaultReport = (resolvedPlatform, resolvedProfile) => {
  if (resolvedPlatform?.preferTileHub) return 'accountsHub';
  return resolvedProfile?.defaultReport || 'allocation';
};

const PlatformRegistry = {
  PLATFORM_DESIGN_PATHS,
  PLATFORM_UI_MODES,
  FONT_PRESETS,
  OS_DISPLAY_META,
  normalizeOsId,
  normalizeUiMode,
  normalizeFontPresetId,
  normalizeNumericFontMode,
  getOsDisplayMeta,
  getFormFactorLabel,
  resolveFontStack,
  loadPlatformDesignScript,
  resolveEffectivePlatform,
  applyPlatformDesignToDocument,
  resolveDefaultReport
};

if (typeof window !== 'undefined') {
  window.FinBundlePlatform = PlatformRegistry;
}

module.exports = PlatformRegistry;
