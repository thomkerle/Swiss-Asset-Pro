/**
 * @file AboutDialog.jsx
 * @description Ausgelagerter Über-/Lizenz-/Rechtsdialog für FinBundle Pro (RC10).
 */

const React = require('react');

const loadMod = (keySuffix, relPath) => {
  try {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const keys = Object.keys(window.__FinSPAModules);
      const found = keys.find(k => k === keySuffix || k.endsWith('/' + keySuffix));
      if (found && typeof window.require === 'function') return window.require(found);
    }
  } catch (e) {}
  try { return require(relPath); } catch (e) { return {}; }
};

const Icon = loadMod('components/Icons.jsx', './Icons.jsx');
const FinBundleLogo = loadMod('components/FinBundleLogo.jsx', './FinBundleLogo.jsx');
const EnvRuntime = loadMod('utils/EnvRuntime.js', '../utils/EnvRuntime.js') || {};
const Env = EnvRuntime.Env || {
  isCapacitor: () => false,
  isAndroid: () => false,
  isWebView: () => false,
  isElectron: () => false,
  isWeb: () => true
};

const AboutDialog = ({ setModalObj, t }) => {
    const [activeTab, setActiveTab] = React.useState('about');
    const tr = (k, fb) => (t && t(k) && t(k) !== k ? t(k) : fb);
    const [licenseQuery, setLicenseQuery] = React.useState('');

    React.useEffect(() => {
        const onKeyDown = (e) => {
            if (e.key === 'Escape') setModalObj(null);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [setModalObj]);

    const runtimeLabel = Env.isElectron()
        ? tr('aboutRuntimeElectron', 'Desktop (Electron)')
        : (Env.isWebView()
            ? tr('aboutRuntimeWebView', 'Desktop (WebView2)')
            : (Env.isCapacitor() || Env.isAndroid() ? tr('aboutRuntimeAndroid', 'Mobile (Android / Capacitor)') : tr('aboutRuntimeWeb', 'Web Browser')));

    const licenseGroups = [
        {
            id: 'core',
            title: tr('aboutLibCatCore', 'Core, UI & Plattform'),
            icon: 'Layers',
            items: [
                { name: 'React & React-DOM', detail: tr('aboutLibReact', 'UI-Framework (react.development.js / react-dom)'), license: 'MIT' },
                { name: 'Babel Standalone', detail: tr('aboutLibBabel', 'In-Browser JSX/ES6 Transpiler (babel.min.js)'), license: 'MIT' },
                { name: 'Tailwind CSS', detail: tr('aboutLibTailwind', 'Utility-First Styling-Framework'), license: 'MIT' },
                { name: 'Font Awesome Free', detail: tr('aboutLibFontAwesome', 'Icon-Toolkit & CSS (all.min.css)'), license: 'CC BY 4.0 / SIL OFL 1.1 / MIT' },
                { name: 'Poppins (Google Fonts)', detail: tr('aboutLibPoppins', 'UI-Schriftart (Indian Type Foundry)'), license: 'SIL OFL 1.1' },
                { name: 'Capacitor', detail: tr('aboutLibCapacitor', 'Native Android / Mobile Bridge'), license: 'MIT' },
                { name: 'Electron', detail: tr('aboutLibElectron', 'Cross-Platform Desktop Runtime'), license: 'MIT' }
            ]
        },
        {
            id: 'charts',
            title: tr('aboutLibCatCharts', 'Diagramme & Visualisierung'),
            icon: 'PieChart',
            items: [
                { name: 'Apache ECharts', detail: tr('aboutLibECharts', 'Interaktive Finanzcharts (echarts.min.js)'), license: 'Apache 2.0' },
                { name: 'Plotly.js', detail: tr('aboutLibPlotly', 'Wissenschaftliche & Finanz-Plots (v2.35.2 / v2.32.0)'), license: 'MIT' },
                { name: 'Chart.js', detail: tr('aboutLibChartJs', 'HTML5 Canvas Diagramme (chart.js)'), license: 'MIT' },
                { name: 'chartjs-adapter-date-fns', detail: tr('aboutLibDateFns', 'Zeitachsen-Adapter & date-fns'), license: 'MIT' }
            ]
        },
        {
            id: 'pdf_ocr',
            title: tr('aboutLibCatPdfOcr', 'PDF, OCR & Datenexport'),
            icon: 'FileText',
            items: [
                { name: 'PDF.js (Mozilla)', detail: tr('aboutLibPdfJs', 'Lokales PDF-Parsing & Rendering (pdf.min.js / pdf.worker.min.js)'), license: 'Apache 2.0' },
                { name: 'Tesseract.js', detail: tr('aboutLibTesseract', '100% lokales Browser-OCR (tesseract.min.js)'), license: 'Apache 2.0' },
                { name: 'pdfmake & Roboto VFS Fonts', detail: tr('aboutLibPdfMake', 'Strukturierte PDF-Berichte (pdfmake.min.js / vfs_fonts.js)'), license: 'MIT / Apache 2.0' },
                { name: 'PDFKit', detail: tr('aboutLibPdfKit', 'Vektor-PDF-Engine (pdfkit.standalone.js)'), license: 'MIT' },
                { name: 'html2canvas', detail: tr('aboutLibHtml2Canvas', 'Chart- & Report-Snapshots (html2canvas.min.js)'), license: 'MIT' },
                { name: 'ExcelJS', detail: tr('aboutLibExcelJs', 'Excel-Arbeitsmappen Export (.xlsx, exceljs.min.js)'), license: 'MIT' }
            ]
        },
        {
            id: 'security',
            title: tr('aboutLibCatSecurity', 'Verschlüsselung & Archive'),
            icon: 'Lock',
            items: [
                { name: 'CryptoJS', detail: tr('aboutLibCryptoJs', 'AES-256 Projektverschlüsselung (crypto-js.min.js)'), license: 'MIT' },
                { name: 'JSZip', detail: tr('aboutLibJsZip', 'Verschlüsselte ZIP-Projektarchive (jszip.min.js)'), license: 'MIT / GPLv3' }
            ]
        }
    ];

    const totalLibrariesCount = licenseGroups.reduce((sum, grp) => sum + grp.items.length, 0);

    const filteredLicenseGroups = licenseGroups
        .map(grp => {
            const q = licenseQuery.trim().toLowerCase();
            if (!q) return grp;
            const matched = grp.items.filter(it =>
                it.name.toLowerCase().includes(q) ||
                it.detail.toLowerCase().includes(q) ||
                it.license.toLowerCase().includes(q) ||
                grp.title.toLowerCase().includes(q)
            );
            return { ...grp, items: matched };
        })
        .filter(grp => grp.items.length > 0);

    const getLicenseBadgeClass = (lic) => {
        if (lic.includes('Apache')) return 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/70';
        if (lic.includes('OFL') || lic.includes('CC BY')) return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70';
        if (lic.includes('GPL')) return 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800/70';
        return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70';
    };

    const isAndroidSheet = Boolean(
        typeof window !== 'undefined' &&
        (window.__finbundleActivePlatform?.useMobileShell || window.__finbundleActivePlatform?.isAndroid || window.innerWidth < 768)
    );

    const aboutNode = (
        <div
            className={`fixed inset-0 bg-slate-950/65 backdrop-blur-xs flex z-[205] ${isAndroidSheet ? 'items-end justify-center p-0' : 'items-center justify-center p-3 sm:p-4 animate-fade-in'}`}
            onClick={() => setModalObj(null)}
        >
            <div
                data-android-sheet={isAndroidSheet ? 'true' : undefined}
                className={`bg-white dark:bg-slate-900 shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col ${
                    isAndroidSheet
                        ? 'rounded-t-3xl border-t border-slate-700/60 max-h-[90vh]'
                        : 'rounded-2xl border border-gray-200 dark:border-slate-700 max-h-[88vh]'
                }`}
                onClick={(e) => e.stopPropagation()}
            >
                <div className={isAndroidSheet
                    ? 'bg-slate-900 text-white px-4 pt-2.5 pb-3 border-b border-slate-800 shrink-0'
                    : 'flex justify-between items-center px-5 py-3.5 border-b border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/50 shrink-0'
                }>
                    {isAndroidSheet && (
                        <div className="flex justify-center mb-2">
                            <span className="w-10 h-1 rounded-full bg-slate-600/80" />
                        </div>
                    )}
                    <div className="flex justify-between items-center gap-2.5 w-full">
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                            <div className={`rounded-xl bg-blue-600 flex items-center justify-center shadow-xs p-1.5 shrink-0 ${isAndroidSheet ? 'w-8 h-8' : 'w-10 h-10'}`}>
                                <FinBundleLogo className="w-full h-full" inverted={true} />
                            </div>
                            <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h3 className={`font-extrabold tracking-tight leading-none ${isAndroidSheet ? 'text-sm text-white' : 'text-base sm:text-lg text-slate-900 dark:text-white'}`}>
                                        FinBundle <span className={isAndroidSheet ? 'text-sky-400' : 'text-blue-600 dark:text-blue-400'}>PRO</span>
                                    </h3>
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${isAndroidSheet ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60'}`}>
                                        v1.0.0 RC16
                                    </span>
                                </div>
                                <p className={`text-[10.5px] mt-0.5 truncate ${isAndroidSheet ? 'text-sky-300/90' : 'text-gray-500 dark:text-gray-400'}`}>
                                    {tr('helpAbout', 'Über FinBundle')} • Privacy-First Asset Management
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => setModalObj(null)}
                            className={isAndroidSheet
                                ? 'w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0'
                                : 'p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-200/70 dark:hover:bg-slate-700 transition-colors cursor-pointer shrink-0'
                            }
                            title={tr('btnClose', 'Schliessen')}
                        >
                            <Icon name="X" size={isAndroidSheet ? 15 : 18} />
                        </button>
                    </div>
                </div>

                {/* Einheitliche Underline-Tabs (analog SettingsModal) */}
                <div className="flex border-b border-gray-200 dark:border-slate-800 px-5 pt-2.5 gap-6 bg-white dark:bg-slate-900 shrink-0 overflow-x-auto">
                    {[
                        { id: 'about', label: tr('tabAbout', 'Über'), icon: 'Info' },
                        { id: 'licenses', label: tr('tabLicenses', 'Lizenzen'), icon: 'Box', badge: totalLibrariesCount },
                        { id: 'legal', label: tr('tabLegal', 'Rechtliches'), icon: 'Scale' }
                    ].map(tab => {
                        const active = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id)}
                                className={`pb-2.5 font-bold text-xs sm:text-sm flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                                    active
                                        ? 'border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400'
                                        : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
                                }`}
                            >
                                <Icon name={tab.icon} size={13} />
                                <span>{tab.label}</span>
                                {tab.badge !== undefined && (
                                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${active ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300' : 'bg-gray-100 dark:bg-slate-800 text-gray-500 dark:text-gray-400'}`}>
                                        {tab.badge}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>

                {/* Scrollable Body */}
                <div className="px-5 py-5 overflow-y-auto finspa-scrollbar flex-1 min-h-[300px] max-h-[56vh] bg-white dark:bg-slate-900">

                    {/* TAB 1: ÜBER */}
                    {activeTab === 'about' && (
                        <div className="space-y-4 animate-fade-in">
                            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                                {tr('aboutDesc', 'Ganzheitliche Finanzplanung für moderne Nutzer. Optimiert für Desktop, Tablet & Android mit einem konsequenten Privacy-First Ansatz.')}
                            </p>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-slate-800/50 border border-gray-200 dark:border-slate-700/80">
                                    <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-bold text-xs mb-1">
                                        <Icon name="ShieldCheck" size={14} />
                                        <span>{tr('aboutFeatPrivacyTitle', 'Privacy-First')}</span>
                                    </div>
                                    <p className="text-[11px] text-gray-600 dark:text-gray-400 leading-snug">
                                        {tr('aboutFeatPrivacyDesc', '100 % lokale Datenhaltung, AES-256 ZIP-Archiv, lokales OCR & PII-Filter.')}
                                    </p>
                                </div>

                                <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-slate-800/50 border border-gray-200 dark:border-slate-700/80">
                                    <div className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-bold text-xs mb-1">
                                        <Icon name="Monitor" size={14} />
                                        <span>{tr('aboutFeatPlatformTitle', 'Multi-Plattform')}</span>
                                    </div>
                                    <p className="text-[11px] text-gray-600 dark:text-gray-400 leading-snug">
                                        {tr('aboutFeatPlatformDesc', 'Windows, macOS, Web & Android mit einheitlichem Projektformat.')}
                                    </p>
                                </div>

                                <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-slate-800/50 border border-gray-200 dark:border-slate-700/80">
                                    <div className="flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400 font-bold text-xs mb-1">
                                        <Icon name="Globe" size={14} />
                                        <span>{tr('aboutFeatMultiCountryTitle', 'International & Vorsorge')}</span>
                                    </div>
                                    <p className="text-[11px] text-gray-600 dark:text-gray-400 leading-snug">
                                        {tr('aboutFeatMultiCountryDesc', '8 Länder (CH, DE, AT, ES, FR, IT, UK, US): lokale Renten, Steuern, Multi-Währung & KI-Scanner.')}
                                    </p>
                                </div>
                            </div>

                            <div className="rounded-xl border border-gray-200 dark:border-slate-800 bg-gray-50/70 dark:bg-slate-800/40 divide-y divide-gray-200/80 dark:divide-slate-800 text-xs">
                                <div className="flex items-center justify-between px-4 py-2.5">
                                    <span className="text-gray-500 dark:text-gray-400 font-semibold">{tr('version', 'Version')}</span>
                                    <span className="font-mono font-bold text-slate-800 dark:text-slate-100">1.0.0 RC16</span>
                                </div>
                                <div className="flex items-center justify-between px-4 py-2.5">
                                    <span className="text-gray-500 dark:text-gray-400 font-semibold">{tr('aboutMetaRuntime', 'Laufzeitumgebung')}</span>
                                    <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{runtimeLabel}</span>
                                </div>
                                <div className="flex items-center justify-between px-4 py-2.5">
                                    <span className="text-gray-500 dark:text-gray-400 font-semibold">{tr('aboutMetaAuthor', 'Autor & Copyright')}</span>
                                    <span className="font-bold text-slate-800 dark:text-slate-100">© 2026 – 2027 {tr('legalImprintTextName', 'Thomas Kerle')}</span>
                                </div>
                                <div className="flex items-center justify-between px-4 py-2.5">
                                    <span className="text-gray-500 dark:text-gray-400 font-semibold">{tr('aboutMetaOpenSource', 'Open-Source-Komponenten')}</span>
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('licenses')}
                                        className="font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                                    >
                                        {totalLibrariesCount} {tr('aboutShowLibraries', 'Bibliotheken anzeigen →')}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* TAB 2: LIZENZEN */}
                    {activeTab === 'licenses' && (
                        <div className="space-y-3.5 animate-fade-in">
                            <div className="relative">
                                <Icon name="Search" size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="text"
                                    value={licenseQuery}
                                    onChange={(e) => setLicenseQuery(e.target.value)}
                                    placeholder={tr('aboutSearchLibPlaceholder', 'Bibliothek oder Lizenz filtern (z.B. Apache, PDF, Tesseract, MIT)...')}
                                    className="w-full pl-8 pr-8 py-2 text-xs rounded-xl bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                                />
                                {licenseQuery && (
                                    <button
                                        type="button"
                                        onClick={() => setLicenseQuery('')}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
                                    >
                                        <Icon name="X" size={12} />
                                    </button>
                                )}
                            </div>

                            {filteredLicenseGroups.length === 0 ? (
                                <div className="py-8 text-center text-xs text-gray-400">
                                    {tr('aboutNoLibFound', 'Keine passende Bibliothek gefunden.')}
                                </div>
                            ) : (
                                filteredLicenseGroups.map(group => (
                                    <div key={group.id} className="space-y-1.5">
                                        <div className="flex items-center gap-1.5 px-1 text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                                            <Icon name={group.icon} size={11} className="text-blue-500" />
                                            <span>{group.title}</span>
                                        </div>
                                        <div className="rounded-xl border border-gray-200 dark:border-slate-800 divide-y divide-gray-100 dark:divide-slate-800/80 overflow-hidden bg-gray-50/40 dark:bg-slate-800/30">
                                            {group.items.map((lib, idx) => (
                                                <div
                                                    key={`${group.id}_${idx}`}
                                                    className="flex items-center justify-between gap-3 px-3 py-2 hover:bg-gray-100/70 dark:hover:bg-slate-800/70 transition-colors"
                                                >
                                                    <div className="min-w-0">
                                                        <div className="font-bold text-xs text-slate-800 dark:text-slate-100 truncate">
                                                            {lib.name}
                                                        </div>
                                                        <div className="text-[10px] text-gray-500 dark:text-gray-400 truncate">
                                                            {lib.detail}
                                                        </div>
                                                    </div>
                                                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border shrink-0 whitespace-nowrap ${getLicenseBadgeClass(lib.license)}`}>
                                                        {lib.license}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))
                            )}

                            <p className="text-[10px] text-gray-400 leading-relaxed pt-1">
                                {tr('aboutOpenSourceFooter', 'Alle verwendeten Drittanbieter-Bibliotheken unterliegen ihren jeweiligen Open-Source-Lizenzen (MIT, Apache 2.0, SIL OFL 1.1, CC BY 4.0 bzw. Dual-Lizenz MIT / GPLv3 — genutzt unter MIT).')}
                            </p>
                        </div>
                    )}

                    {/* TAB 3: RECHTLICHES & IMPRESSUM */}
                    {activeTab === 'legal' && (
                        <div className="space-y-3 text-xs text-gray-600 dark:text-gray-300 leading-relaxed animate-fade-in">
                            <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-xl">
                                <h4 className="font-bold text-amber-900 dark:text-amber-400 mb-1 flex items-center gap-1.5 text-xs">
                                    <Icon name="AlertTriangle" size={14} /> {tr('legalDisclaimerTitle', 'Haftungsausschluss / Disclaimer')}
                                </h4>
                                <p className="text-[11px] text-amber-800/90 dark:text-amber-300/90">
                                    {tr('legalDisclaimerIntro', 'Diese Software stellt explizit keine Finanz-, Steuer- oder Rechtsberatung dar.')}
                                </p>
                            </div>

                            <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-slate-800/40 border border-gray-200 dark:border-slate-800 space-y-2.5">
                                <div>
                                    <h4 className="font-bold text-slate-800 dark:text-slate-100 mb-0.5">{tr('legalSwissEuTitle', 'Schweizerisches & Europäisches Recht')}</h4>
                                    <p className="text-[11px]">{tr('legalSwissEuText', 'Die Nutzung von FinBundle Pro erfolgt ausschliesslich auf eigenes Risiko.')}</p>
                                </div>

                                <div>
                                    <h4 className="font-bold text-slate-800 dark:text-slate-100 mb-0.5">{tr('legalDataPrivacyTitle', 'Datenschutz & Externe APIs')}</h4>
                                    <p className="text-[11px]">
                                        {tr('legalDataPrivacyText1', 'FinBundle Pro ist als lokale Anwendung konzipiert.')}{' '}
                                        <strong>{tr('legalLiveRatesNote', 'Hinweis zu Live-Kursen:')}</strong>{' '}
                                        {tr('legalDataPrivacyText2', 'Externe Abrufe (Wechselkurse, Marktdaten, optionale Cloud-KI) erfolgen nur auf explizite Konfiguration.')}
                                    </p>
                                </div>

                                <div>
                                    <h4 className="font-bold text-slate-800 dark:text-slate-100 mb-0.5">{tr('legalMarketDataTitle', 'Marktdaten & Quellen')}</h4>
                                    <p className="text-[11px]">{tr('legalMarketDataText', 'Die bereitgestellten Markt- und Wechselkurse stammen von Drittanbietern ohne Gewähr auf Richtigkeit.')}</p>
                                </div>
                            </div>

                            <div>
                                <h4 className="font-bold text-slate-800 dark:text-slate-100 mb-1 text-[11px]">{tr('legalUsComplianceTitle', 'US Law Compliance')}</h4>
                                <p className="text-[10px] font-mono text-gray-500 dark:text-gray-400 uppercase leading-relaxed bg-gray-50 dark:bg-slate-950 p-2.5 rounded-xl border border-gray-200 dark:border-slate-800">
                                    {tr('legalUsComplianceText', 'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED.')}
                                </p>
                            </div>

                            <div className="p-3.5 rounded-xl bg-blue-50/50 dark:bg-slate-800/50 border border-blue-200/70 dark:border-slate-700/80">
                                <h4 className="font-bold text-slate-800 dark:text-slate-100 mb-1.5 flex items-center gap-1.5">
                                    <Icon name="User" size={13} className="text-blue-500" />
                                    {tr('legalImprintTitle', 'Impressum / Kontakt')}
                                </h4>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px]">
                                    <div>
                                        <div className="font-bold text-slate-800 dark:text-slate-100">{tr('legalImprintTextName', 'Thomas Kerle')}</div>
                                        <div>{tr('legalImprintTextStreet', 'Schlossmatten 15')}</div>
                                        <div>{tr('legalImprintTextCity', '3150 Schwarzenburg')}, {tr('legalImprintTextCountry', 'Schweiz')}</div>
                                    </div>
                                    <div className="sm:text-right flex flex-col justify-end">
                                        <div className="font-mono text-blue-600 dark:text-blue-400 font-semibold">{tr('legalImprintTextEmail', 'E-Mail: thomkerle@gmail.com')}</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="fb-sheet-footer px-4 sm:px-5 py-3 bg-gray-50 dark:bg-slate-900 border-t border-gray-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
                    <span className="text-[11px] text-gray-400 font-medium flex items-center gap-1.5 truncate">
                        <Icon name="ShieldCheck" size={13} className="text-emerald-500 shrink-0" />
                        <span className="truncate">© 2026 – 2027 {tr('legalImprintTextName', 'Thomas Kerle')}</span>
                    </span>
                    <button
                        type="button"
                        onClick={() => setModalObj(null)}
                        className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer shrink-0"
                    >
                        {tr('btnClose', 'Schliessen')}
                    </button>
                </div>
            </div>
        </div>
    );

    try {
        const rDom = (typeof window !== 'undefined' && window.ReactDOM) || require('react-dom');
        if (rDom && typeof rDom.createPortal === 'function' && typeof document !== 'undefined' && document.body) {
            return rDom.createPortal(aboutNode, document.body);
        }
    } catch (e) {}
    return aboutNode;
};

module.exports = AboutDialog;
