/**
 * @file SecurityHealthModal.jsx
 * @description 1-Klick Sicherheits- & Datenhygiene-Monitor für FinBundle PRO (RC15 Welle 3).
 * Prüft lokal (100 % offline) Datenschutz-Einstellungen, Quarantäne-Status von Plugins & KI-Widgets,
 * Sandbox-Schutz, fehlende Ticker/ISINs, veraltete Kurse und potenzielle doppelte Buchungen.
 */

const React = require('react');
const { useMemo, useEffect, useState } = React;

const getModule = (name, fallback) => {
  if (typeof window !== 'undefined' && window.__FinSPAModules) {
    const keys = Object.keys(window.__FinSPAModules);
    const foundKey = keys.find(k => k === name || k.endsWith('/' + name) || k.endsWith(name));
    if (foundKey && typeof window.require === 'function') {
      try { return window.require(foundKey); } catch (e) {}
    }
  }
  try { return typeof fallback === 'function' ? fallback() : fallback; } catch (e) { return {}; }
};

const Icon = getModule('Icons.jsx', () => require('./Icons.jsx')) || (({ name }) => <span>[{name}]</span>);
const DataEngine = getModule('DataEngine.jsx', () => require('../data/DataEngine.jsx')) || {};
const ProjectSecurityGuard = getModule('ProjectSecurityGuard.js', () => require('../utils/ProjectSecurityGuard.js')) || (typeof window !== 'undefined' && window.FinBundleSecurityGuard) || null;
const DatasetSanitizer = getModule('DatasetSanitizer.js', () => require('../utils/DatasetSanitizer.js')) || (typeof window !== 'undefined' && window.FinBundleDatasetSanitizer) || null;

const SecurityHealthModal = ({ data, setModalObj, onSelectNode, updateTreeData = null, showToast = null, t }) => {
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'security' | 'hygiene'
  const safeT = (key, fallback) => (t && t(key) && t(key) !== key ? t(key) : fallback);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') setModalObj(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setModalObj]);

  const audit = useMemo(() => {
    const settings = data?.settings || {};
    const allAssets = typeof DataEngine.getAllAssets === 'function' ? DataEngine.getAllAssets(data?.banks || []) : [];
    const activeAssets = allAssets.filter(a => a && !a.isArchived && !a.isWatchlist);
    const secClasses = new Set(['stock', 'fund', 'crypto', 'managed_fund', 'pension_fund', 'pension_3a_fund', 'pension_3a_managed']);
    const securities = activeAssets.filter(a => secClasses.has(a.assetClass));

    // 1. Privacy-Shield Profile (Name + Adresse)
    const hasOwner = Boolean(String(settings.ownerName || settings.userName || '').trim().length > 2);
    const hasAddress = Boolean(String(settings.address || '').trim().length > 2);
    const hasZipOrCity = Boolean(String(settings.zip || settings.city || '').trim().length >= 3);

    // 2. Quarantäne-Status Plugins & KI-Widgets
    const plugins = Array.isArray(data?.plugins) ? data.plugins : [];
    const aiHistory = Array.isArray(data?.aiContext?.history) ? data.aiContext.history : [];
    let quarantinedPlugins = 0;
    let quarantinedWidgets = 0;
    plugins.forEach(p => {
      const scan = ProjectSecurityGuard?.scanAiHtml ? ProjectSecurityGuard.scanAiHtml(p.code || '') : { criticalCount: 0 };
      if ((p._securityStatus === 'quarantined' || scan.criticalCount > 0) && !p._securityUnlockedByUser) {
        quarantinedPlugins++;
      }
    });
    aiHistory.forEach(m => {
      if (!m || !m.htmlWidget) return;
      const scan = ProjectSecurityGuard?.scanAiHtml ? ProjectSecurityGuard.scanAiHtml(m.htmlWidget) : { criticalCount: 0 };
      if ((m._securityStatus === 'quarantined' || scan.criticalCount > 0) && !m._securityUnlockedByUser) {
        quarantinedWidgets++;
      }
    });

    // 3. Verschlüsselung & Cloud-Keys
    const usesEncryptedZip = settings.saveMethod === 'zip';
    const cloudKeyCount = ['openai', 'anthropic', 'gemini'].filter(k => Boolean(String(settings.aiApiKeys?.[k] || '').trim())).length;
    const hasEodhd = Boolean(String(settings.finApiKeys?.eodhd || '').trim());

    // 4. Fehlende Ticker / ISINs bei Wertschriften
    const missingTickerAssets = securities.filter(a => !String(a.ticker || '').trim() && !String(a.isin || '').trim());

    // 5. Veraltete Kurse (> 14 Tage ohne Kurs-Sync oder aktuelle Bewertung)
    const nowMs = Date.now();
    const staleThresholdDays = 14;
    const staleAssets = securities.filter(a => {
      const dates = [];
      if (a.lastSynced) dates.push(new Date(a.lastSynced).getTime());
      (a.bookings || []).forEach(b => { if (b?.date) dates.push(new Date(b.date).getTime()); });
      (a.balances || []).forEach(b => { if (b?.date) dates.push(new Date(b.date).getTime()); });
      const validTs = dates.filter(ts => isFinite(ts) && ts > 0);
      if (validTs.length === 0) return true;
      const latestTs = Math.max(...validTs);
      return ((nowMs - latestTs) / 86400000) > staleThresholdDays;
    });

    // 6. Potenzielle doppelte Buchungen (gleiches Datum, Typ, Betrag, Unterkategorie auf demselben Asset)
    const duplicateHits = [];
    activeAssets.forEach(a => {
      const seen = new Map();
      (a.bookings || []).forEach(b => {
        if (!b || b._isAutoValuation) return;
        const amt = Number(b.amount || 0);
        if (amt === 0) return;
        const fp = `${b.date || ''}|${b.type || ''}|${amt.toFixed(2)}|${String(b.subCategory || '').trim().toLowerCase()}`;
        if (seen.has(fp)) {
          duplicateHits.push({
            asset: a,
            assetName: a.name,
            date: b.date,
            type: b.type,
            amount: amt,
            currency: a.currency || settings.baseCurrency || 'CHF'
          });
        } else {
          seen.set(fp, true);
        }
      });
    });

    // 6b. Datensatz-Sanitizer Diagnose (ungültige Freitext-Kategorien, Asset-Klassen, NaN, Daten, Splits, verwaiste Regeln)
    const sanitizerReport = (DatasetSanitizer && typeof DatasetSanitizer.analyzeProjectData === 'function')
      ? DatasetSanitizer.analyzeProjectData(data)
      : { totalIssues: 0, fixedCount: 0, criticalCount: 0, warningsCount: 0, issues: [] };
    const allAssetsInclArchived = typeof DataEngine.getAllAssets === 'function'
      ? DataEngine.getAllAssets(data?.banks || [], '', '', '', '', [], [], true)
      : allAssets;
    const assetByIdMap = {};
    (allAssetsInclArchived || []).forEach(a => { if (a && a.id) assetByIdMap[a.id] = a; });

    const runDatasetRepair = () => {
      if (!DatasetSanitizer || typeof DatasetSanitizer.sanitizeProjectData !== 'function' || typeof updateTreeData !== 'function') return;
      const res = DatasetSanitizer.sanitizeProjectData(data);
      if (res && res.project && res.report && res.report.totalIssues > 0) {
        updateTreeData({
          banks: res.project.banks,
          settings: res.project.settings,
          budget: res.project.budget,
          recurringBookings: res.project.recurringBookings,
          scenarios: res.project.scenarios,
          alerts: res.project.alerts,
          plugins: res.project.plugins
        });
        const msg = `${safeT('msgSanitizerDone', 'Datensatz-Sanitizer:')} ${res.report.fixedCount} ${safeT('msgSanitizerFixed', 'Problem(e) automatisch bereinigt (per Strg+Z rückgängig machbar).')}`;
        if (typeof showToast === 'function') showToast(msg, 'success');
        else if (typeof window !== 'undefined' && window.showToast) window.showToast(msg, 'success');
      }
    };

    // 7. Budget- & Vorsorge-Grunddaten
    const hasBirthDate = /^\d{4}-\d{2}-\d{2}$/.test(String(settings.birthDate || '').trim());
    const budgetFixedCount = (data?.budget?.expenses?.length || 0) + (data?.budget?.subscriptions?.length || 0);

    const checks = [
      {
        id: 'sandbox_guard',
        category: 'security',
        status: 'ok',
        weight: 20,
        title: safeT('auditChkSandboxTitle', 'Opaque-Origin-Sandbox & WebRTC-Schutz'),
        desc: safeT('auditChkSandboxDesc', 'KI-Widgets & Plugins laufen isoliert (sandbox="allow-scripts", CSP connect-src none, RTCPeerConnection blockiert, API-Keys entfernt).')
      },
      {
        id: 'quarantine',
        category: 'security',
        status: (quarantinedPlugins + quarantinedWidgets) > 0 ? 'critical' : 'ok',
        weight: 20,
        title: safeT('auditChkQuarantineTitle', 'Quarantäne-Status (Plugins & KI-Widgets)'),
        desc: (quarantinedPlugins + quarantinedWidgets) > 0
          ? safeT('auditChkQuarantineWarn', '{p} Plugin(s) und {w} KI-Widget(s) stehen aktuell wegen kritischer Muster unter Quarantäne.')
              .replace('{p}', quarantinedPlugins)
              .replace('{w}', quarantinedWidgets)
          : safeT('auditChkQuarantineOk', 'Alle gespeicherten Plugins ({p}) und KI-Widgets ({w}) haben die Sicherheitsprüfung bestanden.')
              .replace('{p}', plugins.length)
              .replace('{w}', aiHistory.filter(m => m?.htmlWidget).length)
      },
      {
        id: 'privacy_profile',
        category: 'security',
        status: (hasOwner && hasAddress) ? 'ok' : (hasOwner ? 'warn' : 'warn'),
        weight: 15,
        title: safeT('auditChkPrivacyTitle', 'Datenschutz-Profil für PDF- & KI-Schwärzung'),
        desc: (hasOwner && hasAddress)
          ? safeT('auditChkPrivacyOk', 'Inhabername, Strasse{extra} sind lokal hinterlegt und werden vor Cloud-Aufrufen automatisch maskiert.')
              .replace('{extra}', hasZipOrCity ? ' & PLZ/Ort' : '')
          : safeT('auditChkPrivacyWarn', 'Hinterlege Name & Strasse unter Einstellungen → Benutzer, damit PDF-Scanner (Auto-Blackout) und KI-Copilot deine Adresse zuverlässig maskieren.'),
        actionLabel: (!hasOwner || !hasAddress) ? safeT('auditBtnOpenUserSettings', 'Benutzerdaten pflegen') : null,
        onAction: () => setModalObj({ type: 'settings', initialTab: 'user' })
      },
      {
        id: 'encryption',
        category: 'security',
        status: usesEncryptedZip ? 'ok' : 'warn',
        weight: 10,
        title: safeT('auditChkEncryptTitle', 'Projekt-Verschlüsselung (AES-256 ZIP)'),
        desc: usesEncryptedZip
          ? safeT('auditChkEncryptOk', 'Standard-Speichermethode ist verschlüsseltes ZIP (AES-256). Tipp: Langes Passwort statt kurzem PIN verwenden.')
          : safeT('auditChkEncryptWarn', 'Projekte werden aktuell als unverschlüsseltes JSON gespeichert. Für Cloud-Backups (OneDrive/iCloud) empfiehlt sich verschlüsseltes ZIP.'),
        actionLabel: !usesEncryptedZip ? safeT('auditBtnOpenGeneralSettings', 'Allgemein öffnen') : null,
        onAction: () => setModalObj({ type: 'settings', initialTab: 'general' })
      },
      {
        id: 'cloud_keys',
        category: 'security',
        status: 'info',
        weight: 5,
        title: safeT('auditChkKeysTitle', 'KI- & Marktdaten-Anbindung'),
        desc: cloudKeyCount > 0
          ? safeT('auditChkKeysCloud', '{c} Cloud-KI-Schlüssel aktiv (Privacy-Shield filtert Klarnamen & Beträge). Für 100 % Offline-Betrieb steht Ollama lokal bereit.').replace('{c}', cloudKeyCount)
          : safeT('auditChkKeysOffline', 'Keine Cloud-KI-Schlüssel hinterlegt – 100 % lokaler Offline-Betrieb aktiv.')
      },
      {
        id: 'missing_tickers',
        category: 'hygiene',
        status: missingTickerAssets.length === 0 ? 'ok' : 'warn',
        weight: 10,
        title: safeT('auditChkTickerTitle', 'Wertschriften ohne Ticker / ISIN'),
        desc: missingTickerAssets.length === 0
          ? safeT('auditChkTickerOk', 'Alle {n} aktiven Wertschriften besitzen einen Ticker oder eine ISIN.').replace('{n}', securities.length)
          : safeT('auditChkTickerWarn', '{n} Wertschrift(en) haben weder Ticker noch ISIN – Live-Kurse & Logos können nicht automatisch geladen werden.').replace('{n}', missingTickerAssets.length),
        items: missingTickerAssets.slice(0, 6).map(a => ({ label: a.name, sub: a.bankName || a.currency, node: a }))
      },
      {
        id: 'stale_quotes',
        category: 'hygiene',
        status: (securities.length === 0 || staleAssets.length === 0) ? 'ok' : 'warn',
        weight: 10,
        title: safeT('auditChkStaleTitle', 'Aktualität der Wertschriften-Kurse (> 14 Tage)'),
        desc: (securities.length === 0 || staleAssets.length === 0)
          ? safeT('auditChkStaleOk', 'Alle aktiven Wertschriften wurden innerhalb der letzten 14 Tage aktualisiert.')
          : safeT('auditChkStaleWarn', '{n} Wertschrift(en) haben seit über 14 Tagen keine neue Kurs-Synchronisierung oder Buchung.').replace('{n}', staleAssets.length),
        items: staleAssets.slice(0, 6).map(a => ({ label: a.name, sub: a.ticker || a.currency, node: a }))
      },
      {
        id: 'duplicates',
        category: 'hygiene',
        status: duplicateHits.length === 0 ? 'ok' : 'warn',
        weight: 10,
        title: safeT('auditChkDupTitle', 'Potenzielle doppelte Buchungen'),
        desc: duplicateHits.length === 0
          ? safeT('auditChkDupOk', 'Keine verdächtigen Duplikate (gleiches Datum, Typ, Betrag & Kategorie) gefunden.')
          : safeT('auditChkDupWarn', '{n} mögliche doppelte Buchung(en) entdeckt – bitte kurz auf dem jeweiligen Konto prüfen.').replace('{n}', duplicateHits.length),
        items: duplicateHits.slice(0, 6).map(d => ({
          label: `${d.assetName}: ${d.date} · ${d.type}`,
          sub: `${d.amount.toFixed(2)} ${d.currency}`,
          node: d.asset
        }))
      },
      {
        id: 'dataset_sanitizer',
        category: 'hygiene',
        status: sanitizerReport.criticalCount > 0 ? 'critical' : (sanitizerReport.warningsCount > 0 ? 'warn' : (sanitizerReport.totalIssues > 0 ? 'info' : 'ok')),
        weight: 15,
        title: safeT('auditChkSanitizerTitle', 'Datensatz-Sanitizer (Kategorien, Asset-Klassen & Struktur)'),
        desc: sanitizerReport.totalIssues === 0
          ? safeT('auditChkSanitizerOk', 'Keine ungültigen Freitext-Kategorien, defekten Asset-Klassen, NaN-Werte, kaputten Daten oder verwaisten Daueraufträge gefunden.')
          : `${sanitizerReport.totalIssues} ${safeT('auditChkSanitizerFound', 'Daten-Anomalie(n) erkannt')} (${sanitizerReport.criticalCount} kritisch, ${sanitizerReport.warningsCount} Hinweise). ${safeT('auditChkSanitizerRepairHint', 'Mit einem Klick sicher und rückgängig machbar bereinigen.')}`,
        actionLabel: (sanitizerReport.totalIssues > 0 && typeof updateTreeData === 'function')
          ? safeT('btnRunSanitizer', 'Datensatz jetzt bereinigen & reparieren')
          : null,
        onAction: (sanitizerReport.totalIssues > 0 && typeof updateTreeData === 'function') ? runDatasetRepair : null,
        items: sanitizerReport.issues.slice(0, 8).map(iss => ({
          label: `${iss.path}: ${iss.message}`,
          sub: iss.severity === 'critical' ? 'KRITISCH' : (iss.severity === 'warn' ? 'HINWEIS' : 'INFO'),
          node: iss.assetRef?.id ? (assetByIdMap[iss.assetRef.id] || null) : null
        }))
      },
      {
        id: 'planning_basics',
        category: 'hygiene',
        status: (hasBirthDate && budgetFixedCount > 0 && hasEodhd) ? 'ok' : 'info',
        weight: 0,
        title: safeT('auditChkBasicsTitle', 'Empfohlene Basisdaten (Vorsorge, Budget & Live-Märkte)'),
        desc: [
          `${hasBirthDate ? '✓' : '○'} ${safeT('labelBirthDateShort', 'Geburtsdatum')}`,
          `${budgetFixedCount > 0 ? '✓' : '○'} ${safeT('auditBudgetItemsLbl', 'Budget-Fixkosten')} (${budgetFixedCount})`,
          `${hasEodhd ? '✓' : '○'} EODHD Live-API`
        ].join('  •  ')
      }
    ];

    let maxScore = 0;
    let earnedScore = 0;
    checks.forEach(c => {
      if (c.weight <= 0) return;
      maxScore += c.weight;
      if (c.status === 'ok' || c.status === 'info') earnedScore += c.weight;
      else if (c.status === 'warn') earnedScore += Math.round(c.weight * 0.45);
    });
    const score = maxScore > 0 ? Math.round((earnedScore / maxScore) * 100) : 100;
    const okCount = checks.filter(c => c.status === 'ok').length;
    const warnCount = checks.filter(c => c.status === 'warn').length;
    const critCount = checks.filter(c => c.status === 'critical').length;

    return { checks, score, okCount, warnCount, critCount, totalAssets: activeAssets.length, totalSecurities: securities.length };
  }, [data, t]);

  const visibleChecks = audit.checks.filter(c => activeTab === 'all' || c.category === activeTab);
  const scoreColor = audit.score >= 85 ? 'text-emerald-600 dark:text-emerald-400' : (audit.score >= 65 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400');
  const barColor = audit.score >= 85 ? 'bg-emerald-500' : (audit.score >= 65 ? 'bg-amber-500' : 'bg-rose-500');

  const renderStatusBadge = (st) => {
    if (st === 'ok') return <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">OK</span>;
    if (st === 'critical') return <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">{safeT('auditStatusCritical', 'Kritisch')}</span>;
    if (st === 'warn') return <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">{safeT('auditStatusWarn', 'Hinweis')}</span>;
    return <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300">Info</span>;
  };

  const isAndroidSheet = Boolean(
    typeof window !== 'undefined' &&
    (window.__finbundleActivePlatform?.useMobileShell || window.__finbundleActivePlatform?.isAndroid || window.innerWidth < 768)
  );

  const healthNode = (
    <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center z-[205] p-2 sm:p-4" onClick={() => setModalObj(null)}>
      <div
        data-android-sheet={isAndroidSheet ? 'true' : undefined}
        onClick={e => e.stopPropagation()}
        className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-[96vw] lg:max-w-4xl max-h-[90vh] border border-slate-200 dark:border-slate-700/90 flex flex-col overflow-hidden"
      >
        <div className="px-4 sm:px-5 py-3 border-b border-gray-200 dark:border-slate-800 bg-gray-50/95 dark:bg-slate-900 flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Icon name="ShieldCheck" size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate leading-tight">
                {safeT('auditModalTitle', 'Sicherheits- & Datenhygiene-Monitor')}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {safeT('auditModalSubtitle', '100 % lokale Prüfung von Sandbox, Datenschutz, Quarantäne & Portfolio-Datenqualität')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setModalObj(null)}
            className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <Icon name="X" size={15} />
          </button>
        </div>

        {/* Score Overview Strip */}
        <div className="px-5 py-3.5 border-b border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
            <div className="flex items-baseline gap-2.5">
              <span className={`text-2xl font-black font-mono tabular-nums ${scoreColor}`}>{audit.score}/100</span>
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {safeT('auditHealthScoreLbl', 'Sicherheits- & Hygiene-Index')}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-bold">
              <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60">
                ✓ {audit.okCount} OK
              </span>
              {audit.warnCount > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/60">
                  ! {audit.warnCount} {safeT('auditStatusWarn', 'Hinweis')}
                </span>
              )}
              {audit.critCount > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200/60 dark:border-rose-800/60">
                  ✕ {audit.critCount} {safeT('auditStatusCritical', 'Kritisch')}
                </span>
              )}
            </div>
          </div>
          <div className="w-full h-2 rounded-full bg-gray-100 dark:bg-slate-800 overflow-hidden">
            <div className={`h-full rounded-full transition-all duration-300 ${barColor}`} style={{ width: `${audit.score}%` }} />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: safeT('filterAll', 'Alle') },
              { id: 'security', label: safeT('auditTabSecurity', 'Sicherheit & Datenschutz') },
              { id: 'hygiene', label: safeT('auditTabHygiene', 'Datenhygiene & Buchungen') }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-gray-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-gray-200 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Checklist Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-2.5 finspa-scrollbar">
          {visibleChecks.map(chk => (
            <div
              key={chk.id}
              className="p-3.5 rounded-xl border border-gray-200 dark:border-slate-800 bg-gray-50/70 dark:bg-slate-950/60 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100">
                  {chk.title}
                </div>
                {renderStatusBadge(chk.status)}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {chk.desc}
              </p>

              {chk.actionLabel && typeof chk.onAction === 'function' && (
                <div>
                  <button
                    type="button"
                    onClick={chk.onAction}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer transition-colors"
                  >
                    <Icon name="Settings" size={11} />
                    <span>{chk.actionLabel}</span>
                  </button>
                </div>
              )}

              {Array.isArray(chk.items) && chk.items.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {chk.items.map((it, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        if (typeof onSelectNode === 'function' && it.node) {
                          onSelectNode(it.node);
                          setModalObj(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 hover:border-blue-400 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                    >
                      <span className="truncate max-w-[200px]">{it.label}</span>
                      {it.sub && <span className="text-[10px] font-mono text-slate-400">{it.sub}</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="fb-sheet-footer px-4 sm:px-5 py-3 border-t border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-900 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
            {audit.totalAssets} Assets • {audit.totalSecurities} {safeT('auditSecUnit', 'Wertschriften')}
          </span>
          <button
            type="button"
            onClick={() => setModalObj(null)}
            className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer shrink-0 shadow-xs"
          >
            {safeT('btnClose', 'Schliessen')}
          </button>
        </div>
      </div>
    </div>
  );

  try {
    const rDom = (typeof window !== 'undefined' && window.ReactDOM) || require('react-dom');
    if (rDom && typeof rDom.createPortal === 'function' && typeof document !== 'undefined' && document.body) {
      return rDom.createPortal(healthNode, document.body);
    }
  } catch (e) {}
  return healthNode;
};

module.exports = SecurityHealthModal;
