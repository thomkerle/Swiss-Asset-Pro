/**
 * @file AiDashboard.jsx
 * @description FinBundle Pro KI Copilot Dashboard (RC8 / 2027-ready):
 * - Aktuelle Cloud-KI-Modelle (Gemini Helium / 4 / 3.8, OpenAI GPT-6, Anthropic Claude 5.5) + Live-Discovery (Ollama & Cloud-APIs)
 * - HTTP-400-Schutz für Reasoning-Modelle (Gemini thinkingLevel ohne temperature; GPT-6 & Claude 5.5 ohne temperature)
 * - Volle Integration des neuen 4-Sprachen-SystemPrompts (DE/EN/FR/IT, 2027 Säule 3a, Erwerbsstatus, ID-Privacy-Shield)
 * - Live Darkmode-Synchronisation per postMessage (FINSPA_SET_THEME) ohne Iframe-Reload
 * - Integrierte Hybrid-Spracheingabe (SpeechToTextButton), Widget-Vollbild-Modus, Regenerieren & Plugin-Speicherung
 */

const React = require('react');
const { useState, useEffect, useRef, useCallback, useMemo } = React;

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
const Icon = (typeof rawIcon === 'function' ? rawIcon : null) || (({ name, className, size }) => <span className={className} style={{ fontSize: size }}>[{name}]</span>);
const SpeechToTextButton = safeRequire('./SpeechToTextButton.jsx') || safeRequire('../ai/SpeechToTextButton.jsx');
const WorkspaceHeader = safeRequire('../WorkspaceHeader.jsx') || (typeof window !== 'undefined' && window.__FinSPAModules?.['components/WorkspaceHeader.jsx']?.exports) || null;
const ProjectSecurityGuard = safeRequire('../../utils/ProjectSecurityGuard.js') || safeRequire('../utils/ProjectSecurityGuard.js') || (typeof window !== 'undefined' && window.FinBundleSecurityGuard) || null;
const DataEngine = safeRequire('../../data/DataEngine.jsx') || safeRequire('../data/DataEngine.jsx') || (typeof window !== 'undefined' && window.__FinSPAModules?.['data/DataEngine.jsx']?.exports) || {};
const finspaSchema = safeRequire('../../schema/finspa-schema.json') || safeRequire('../schema/finspa-schema.json') || {};
const finSpaApiMod = safeRequire('../../api/FinSpaApiInject.js') || safeRequire('../api/FinSpaApiInject.js') || {};
const getFinSpaApiScript = typeof finSpaApiMod.getFinSpaApiScript === 'function'
    ? finSpaApiMod.getFinSpaApiScript
    : (typeof finSpaApiMod === 'function' ? finSpaApiMod : () => '');
const systemPromptMod = safeRequire('../../api/SystemPrompt.js') || safeRequire('../api/SystemPrompt.js') || {};
const getSystemPrompt = typeof systemPromptMod.getSystemPrompt === 'function'
    ? systemPromptMod.getSystemPrompt
    : (typeof systemPromptMod === 'function' ? systemPromptMod : () => '');

const safeT = (t, key, fallback) => (t && t(key) && t(key) !== key ? t(key) : fallback);

const getLocalTodayStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const extractCodeFromText = (inputText) => {
    if (!inputText) return null;
    try {
        const regex = new RegExp("\\u0060\\u0060\\u0060(?:html|xml)?\\s*([\\s\\S]*?)\\s*\\u0060\\u0060\\u0060", "i");
        const match = inputText.match(regex);
        let code = null;

        if (match && match[1]) {
            code = match[1].trim();
        } else {
            const doctypeIndex = inputText.toUpperCase().indexOf('<!DOCTYPE');
            const htmlIndex = inputText.toLowerCase().indexOf('<html');
            let startIndex = -1;
            if (doctypeIndex !== -1) startIndex = doctypeIndex;
            else if (htmlIndex !== -1) startIndex = htmlIndex;

            if (startIndex !== -1) {
                code = inputText.substring(startIndex).trim();
                // Eventuellen abschliessenden Code-Fence entfernen
                code = code.replace(/\u0060\u0060\u0060\s*$/, '').trim();
            } else {
                const openFence = inputText.match(new RegExp("\\u0060\\u0060\\u0060(?:html|xml)?\\s*([\\s\\S]+)$", "i"));
                if (openFence && openFence[1]) {
                    code = openFence[1].replace(/\u0060\u0060\u0060\s*$/, '').trim();
                }
            }
        }

        if (code) {
            const endIndex = code.toLowerCase().lastIndexOf('</html>');
            if (endIndex !== -1) {
                code = code.substring(0, endIndex + 7);
            }
            code = code.replace(/^<modus_.*?>/i, '').replace(/<\/modus_.*?>$/i, '').trim();

            if (!code.toLowerCase().includes('<html')) {
                // Nur als HTML-Widget verpacken, wenn es wirklich HTML-Markup enthält
                if (!/<[a-z][\s\S]*>/i.test(code)) return null;
                code = `<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body class="p-6 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100">${code}</body></html>`;
            }
            return code;
        }
        return null;
    } catch (e) {
        console.error('[AiDashboard] Fehler beim Extrahieren des Codes:', e);
        return null;
    }
};

const isTruncatedHtml = (code) => {
    if (!code || typeof code !== 'string') return false;
    const low = code.toLowerCase();
    const hasOpenScript = low.includes('<script');
    const lastOpenScript = low.lastIndexOf('<script');
    const lastCloseScript = low.lastIndexOf('</script>');
    if (hasOpenScript && lastCloseScript < lastOpenScript) return true;
    if (low.includes('<html') && !low.includes('</html>')) return true;
    if (low.includes('<body') && !low.includes('</body>')) return true;
    return false;
};

// Maximale Output-Token-Staffeln je Modellfamilie (mit automatischem HTTP-400 Step-Down-Fallback)
const getOpenAiMaxTokenTiers = (modelId) => {
    const id = String(modelId || '').toLowerCase();
    if (/^gpt-4(?!\.5)/.test(id)) return [16384, 8192];
    return [128000, 65536, 32768, 16384];
};

const getClaudeMaxTokenTiers = (modelId) => {
    const id = String(modelId || '').toLowerCase();
    if (/claude-3/.test(id)) return [16384, 8192];
    return [64000, 32000, 16384, 8192];
};

const getGeminiMaxTokenTiers = (modelId) => {
    const id = String(modelId || '').toLowerCase();
    // Gemini 4 Carbon non-streaming REST unterstützt 32'768/Hop; Neon/Argon/Hydrogen/Helium/3.8 unterstützen 65'536/Hop
    if (/carbon/.test(id)) return [32768, 16384];
    return [65536, 32768, 16384];
};

const formatTokenCount = (num) => {
    if (num >= 1000) return (num / 1000).toFixed(1) + 'k';
    return String(num);
};

// ============================================================================
// FINSPA PRIVACY SHIELD (ID-BASIERTE ANONYMISIERUNG FÜR KI-REQUESTS)
// Bankinstitute, Kategorien, Budget-Posten & Szenarien werden ausschliesslich
// über ihre IDs an die KI übermittelt; keine PII verlassen das Gerät.
// ============================================================================
const buildSanitizedTreeStructure = (banks) => {
    const collectSubtreeAssets = (node) => {
        let list = [];
        if (!node || node.isArchived) return list;
        if (node.type === 'asset') list.push(node);
        (node.children || []).forEach(ch => {
            list = list.concat(collectSubtreeAssets(ch));
        });
        return list;
    };

    const mapNode = (node, pathArr = []) => {
        if (!node || node.isArchived) return null;
        const safeId = node.id || 'unknown_id';
        const safeLabel = node.type === 'bank'
            ? `Bank [ID: ${safeId}]`
            : (node.type === 'category'
                ? `Kategorie [ID: ${safeId}]`
                : `Asset [ID: ${safeId}]`);

        const currentPath = [...pathArr, safeLabel];
        const directAssets = (node.children || []).filter(c => c.type === 'asset' && !c.isArchived);
        const subtreeAssets = collectSubtreeAssets(node);
        const childCategories = (node.children || [])
            .filter(c => c.type === 'category' && !c.isArchived)
            .map(c => mapNode(c, currentPath))
            .filter(Boolean);

        const assetClassesPresent = Array.from(new Set(subtreeAssets.map(a => a.assetClass || 'cash')));
        const currenciesPresent = Array.from(new Set(subtreeAssets.map(a => a.currency || 'CHF')));

        return {
            id: safeId,
            name: safeLabel,
            type: node.type,
            path: currentPath.join(' ➔ '),
            directAssetCount: directAssets.length,
            totalSubtreeAssetCount: subtreeAssets.length,
            assetClassesPresent,
            currenciesPresent,
            categories: childCategories
        };
    };
    return (banks || []).map(b => mapNode(b, [])).filter(Boolean);
};

const buildSanitizedBudget = (budget) => {
    if (!budget || typeof budget !== 'object') return {};
    // RC15 Privacy-Shield: Keine echten Budget-Beträge an Cloud-KI – Werte werden erst lokal via FinSPA_API.getBudgetItems() geladen!
    return {
        incomeSources: (budget.incomeSources || []).map((item, idx) => ({
            id: item.id || `inc_${idx + 1}`,
            name: `Einnahme [ID: ${item.id || ('inc_' + (idx + 1))}]`,
            frequency: item.frequency || 'monthly'
        })),
        expenses: (budget.expenses || []).map((item, idx) => ({
            id: item.id || `exp_${idx + 1}`,
            name: `Ausgabe [ID: ${item.id || ('exp_' + (idx + 1))}]`,
            frequency: item.frequency || 'monthly',
            ruleCategory: item.ruleCategory || 'needs'
        })),
        subscriptions: (budget.subscriptions || []).map((item, idx) => ({
            id: item.id || `sub_${idx + 1}`,
            name: `Abo [ID: ${item.id || ('sub_' + (idx + 1))}]`,
            frequency: item.frequency || 'monthly',
            ruleCategory: item.ruleCategory || 'wants'
        }))
    };
};

const buildSanitizedScenarios = (scenarios) => {
    if (!Array.isArray(scenarios)) return [];
    // RC15 Privacy-Shield: Keine echten Szenario-Beträge an Cloud-KI – Werte werden lokal via FinSPA_API.getScenarios() geladen!
    return scenarios.map((sc, idx) => ({
        id: sc.id || `scen_${idx + 1}`,
        name: `Szenario [ID: ${sc.id || ('scen_' + (idx + 1))}]`,
        date: sc.date || ''
    }));
};

const sanitizeOutboundText = (rawText, banks = [], settings = {}) => {
    if (!rawText || typeof rawText !== 'string') return '';
    let cleaned = rawText;

    // 1. IBAN, E-Mail & Schweizer AHV-Nummern maskieren
    cleaned = cleaned.replace(/\b[A-Z]{2}\d{2}[\sA-Z0-9]{11,30}\b/gi, '[IBAN_REDACTED]');
    cleaned = cleaned.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[EMAIL_REDACTED]');
    cleaned = cleaned.replace(/\b756\.\d{4}\.\d{4}\.\d{2}\b/g, '[AHV_REDACTED]');

    // 2. Sichere, RegExp-freie Ersetzung für Benutzer-, Bank-, Kategorie- und Asset-Namen
    const replaceIgnoreCase = (sourceText, searchStr, replaceWith) => {
        const src = String(sourceText || '');
        const needle = String(searchStr || '').trim();
        if (!src || needle.length < 2) return src;
        const lowerSrc = src.toLowerCase();
        const lowerNeedle = needle.toLowerCase();
        let res = '';
        let lastIdx = 0;
        let idx = lowerSrc.indexOf(lowerNeedle, lastIdx);
        while (idx !== -1) {
            res += src.slice(lastIdx, idx) + replaceWith;
            lastIdx = idx + needle.length;
            idx = lowerSrc.indexOf(lowerNeedle, lastIdx);
        }
        res += src.slice(lastIdx);
        return res;
    };

    const userName = String(settings?.ownerName || settings?.userName || '').trim();
    if (userName.length > 2) {
        cleaned = replaceIgnoreCase(cleaned, userName, '[USER_REDACTED]');
        if (userName.includes(' ')) {
            userName.split(/[\s,]+/).forEach(part => {
                if (part.trim().length >= 4) cleaned = replaceIgnoreCase(cleaned, part.trim(), '[USER_REDACTED]');
            });
        }
    }
    const rawAddr = String(settings?.address || '').trim();
    if (rawAddr.length > 2) {
        cleaned = replaceIgnoreCase(cleaned, rawAddr, '[ADDRESS_REDACTED]');
        const stem = rawAddr.replace(/\s+\d+[a-zA-Z]?(?:\s*[-/]\s*\d+[a-zA-Z]?)?\s*$/, '').trim();
        if (stem.length > 3) cleaned = replaceIgnoreCase(cleaned, stem, '[ADDRESS_REDACTED]');
        if (/strasse$/i.test(stem)) cleaned = replaceIgnoreCase(cleaned, stem.replace(/strasse$/i, 'str.'), '[ADDRESS_REDACTED]');
    }
    if (settings?.zip && String(settings.zip).trim().length >= 4) {
        cleaned = replaceIgnoreCase(cleaned, String(settings.zip).trim(), '[ZIP_REDACTED]');
    }
    if (settings?.city && String(settings.city).trim().length > 2) {
        cleaned = replaceIgnoreCase(cleaned, String(settings.city).trim(), '[CITY_REDACTED]');
    }
    if (settings?.employerName && String(settings.employerName).trim().length > 2) {
        cleaned = replaceIgnoreCase(cleaned, String(settings.employerName).trim(), '[EMPLOYER_REDACTED]');
    }
    if (settings?.customRedactionTerms && String(settings.customRedactionTerms).trim()) {
        String(settings.customRedactionTerms).split(/[,;\n]+/).forEach(term => {
            if (term.trim().length >= 3) cleaned = replaceIgnoreCase(cleaned, term.trim(), '[PRIVATE_REDACTED]');
        });
    }

    const replaceNodesRecursive = (nodes) => {
        (nodes || []).forEach(n => {
            if (n && n.name && String(n.name).trim().length >= 2) {
                if (n.type === 'bank') cleaned = replaceIgnoreCase(cleaned, n.name, `Bank [ID: ${n.id}]`);
                else if (n.type === 'category') cleaned = replaceIgnoreCase(cleaned, n.name, `Kategorie [ID: ${n.id}]`);
                else if (n.type === 'asset') cleaned = replaceIgnoreCase(cleaned, n.name, `Asset [ID: ${n.id}]`);
            }
            if (n && n.children) replaceNodesRecursive(n.children);
        });
    };
    replaceNodesRecursive(banks);
    return cleaned;
};


const getHostPlatformSnapshot = (isExpanded = false) => {
    const p = (typeof window !== 'undefined' && window.__finbundleActivePlatform) || {};
    const w = typeof window !== 'undefined' ? (window.innerWidth || 1280) : 1280;
    const h = typeof window !== 'undefined' ? (window.innerHeight || 800) : 800;
    const ua = typeof navigator !== 'undefined' ? String(navigator.userAgent || '') : '';
    const os = p.os || (/android/i.test(ua) ? 'android' : (/mac/i.test(ua) ? 'macos' : (/win/i.test(ua) ? 'windows' : (/linux/i.test(ua) ? 'linux' : 'web'))));
    const isAndroid = Boolean(p.isAndroid || os === 'android');
    const isTouch = Boolean(p.isTouch || isAndroid || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0));
    const formFactor = w < 640 ? 'phone' : (w < 1024 && isTouch ? 'tablet' : (p.formFactor || (w < 1024 ? 'tablet' : 'desktop')));
    return {
        os,
        formFactor,
        isTouch,
        isAndroid,
        useMobileShell: Boolean(p.useMobileShell || isAndroid || w < 768),
        isExpanded: Boolean(isExpanded),
        viewportWidth: w,
        viewportHeight: h
    };
};

// Memoisierte Widget-Iframe-Komponente (RC17): plattformadaptiv, live Theme- & Resize-Sync ohne Reload
const IsolatedWidgetFrame = React.memo(({ htmlContent, data, activeLang, isDarkMode, isExpanded, reloadTick, title }) => {
    const iframeRef = useRef(null);
    const dataFingerprint = useMemo(() => {
        try {
            return `${data?.lastModified || ''}|${(data?.banks || []).length}|${data?.settings?.baseCurrency || ''}|${data?.settings?.employmentStatus || ''}|${activeLang}`;
        } catch (e) { return activeLang; }
    }, [data?.lastModified, data?.banks, data?.settings?.baseCurrency, data?.settings?.employmentStatus, activeLang]);

    // Initiales Dark-Mode- & Plattform-Flag beim Aufbau; spätere Wechsel laufen ohne Reload über postMessage
    const initialDarkRef = useRef(isDarkMode);
    const initialExpandedRef = useRef(Boolean(isExpanded));

    useEffect(() => {
        const postPlat = () => {
            try {
                iframeRef.current?.contentWindow?.postMessage(
                    { type: 'FINSPA_SET_PLATFORM', platform: getHostPlatformSnapshot(isExpanded) },
                    '*'
                );
            } catch (e) {}
        };
        postPlat();
        const t1 = setTimeout(postPlat, 180);
        window.addEventListener('resize', postPlat);
        window.addEventListener('orientationchange', postPlat);
        return () => {
            clearTimeout(t1);
            window.removeEventListener('resize', postPlat);
            window.removeEventListener('orientationchange', postPlat);
        };
    }, [isExpanded, reloadTick]);

    const finalHtml = useMemo(() => {
        const apiScriptFn = (typeof window !== 'undefined' && typeof window.getFinSpaApiScript === 'function')
            ? window.getFinSpaApiScript
            : getFinSpaApiScript;

        const safeWidgetData = (ProjectSecurityGuard && typeof ProjectSecurityGuard.createSafeWidgetData === 'function')
            ? ProjectSecurityGuard.createSafeWidgetData(data)
            : data;
        const offlineTailwindBlock = (ProjectSecurityGuard && typeof ProjectSecurityGuard.buildOfflineTailwindStyleBlock === 'function')
            ? ProjectSecurityGuard.buildOfflineTailwindStyleBlock()
            : '';
        const securityPreamble = (ProjectSecurityGuard && typeof ProjectSecurityGuard.getIframeSecurityPreamble === 'function')
            ? ProjectSecurityGuard.getIframeSecurityPreamble()
            : '';
        const hostPlat = getHostPlatformSnapshot(initialExpandedRef.current);

        let doc = ProjectSecurityGuard?.sanitizeAiHtml ? ProjectSecurityGuard.sanitizeAiHtml(htmlContent || '') : String(htmlContent || '');
        const docLow = doc.toLowerCase();
        const hasViewportMeta = docLow.includes('name="viewport"') || docLow.includes("name='viewport'");
        const viewportMetaTag = hasViewportMeta ? '' : '<meta name="viewport" content="width=device-width, initial-scale=1.0">';

        const injectedScripts = `
        ${viewportMetaTag}
        ${securityPreamble}
        ${offlineTailwindBlock}
        <style>
            html {
                margin: 0;
                padding: 0;
                width: 100%;
                min-height: 100%;
                height: auto;
                overflow-x: clip;
                overflow-y: auto;
                -webkit-overflow-scrolling: touch;
                overscroll-behavior-y: auto;
            }
            body {
                margin: 0;
                padding: 12px;
                box-sizing: border-box;
                width: 100%;
                max-width: 100%;
                min-height: 100%;
                height: auto;
                overflow-x: clip;
                overflow-y: visible;
                font-family: system-ui, -apple-system, sans-serif;
            }
            * { box-sizing: inherit; }
            canvas {
                max-width: 100% !important;
                max-height: 440px !important;
                height: auto !important;
            }
        </style>
        <script src="https://cdn.jsdelivr.net/npm/chart.js"><\/script>
        <script src="https://cdn.plot.ly/plotly-2.32.0.min.js"><\/script>
        <script src="https://cdn.jsdelivr.net/npm/chartjs-adapter-date-fns"><\/script>
        <script src="https://cdn.jsdelivr.net/npm/echarts/dist/echarts.min.js"><\/script>
        <script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"><\/script>
        <script>
            (function(){
              var showWidgetErr = function(msg) {
                try {
                  var box = document.getElementById('__finbundle_widget_err');
                  if (!box) {
                    box = document.createElement('div');
                    box.id = '__finbundle_widget_err';
                    box.style.cssText = 'margin:12px;padding:12px 14px;border-radius:10px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font:600 12px/1.45 system-ui,sans-serif;white-space:pre-wrap;';
                    (document.body || document.documentElement).prepend(box);
                  }
                  box.textContent = (box.textContent ? box.textContent + '\\n' : '') + '⚠ Widget-Fehler: ' + msg;
                } catch(e) {}
              };
              window.addEventListener('error', function(ev) {
                showWidgetErr((ev && ev.message ? ev.message : 'Script-Fehler') + (ev && ev.lineno ? ' (Zeile ' + ev.lineno + ')' : ''));
              });
              window.addEventListener('unhandledrejection', function(ev) {
                showWidgetErr(ev && ev.reason ? String(ev.reason.message || ev.reason) : 'Unbehandelter Promise-Fehler');
              });
            })();
            if (window.Chart) {
                window.Chart.defaults.animation = false;
                window.Chart.defaults.responsiveAnimationDuration = 0;
            }
            if (window.echarts) {
                const originalInit = window.echarts.init;
                window.echarts.init = function() {
                    const chart = originalInit.apply(this, arguments);
                    const originalSetOption = chart.setOption;
                    chart.setOption = function(option) {
                        if (option) option.animation = false;
                        return originalSetOption.apply(this, arguments);
                    };
                    return chart;
                };
            }
        <\/script>
        ${apiScriptFn(activeLang, safeWidgetData, initialDarkRef.current, hostPlat)}
        `;

        if (initialDarkRef.current && /<html[^>]*>/i.test(doc)) {
            doc = doc.replace(/<html([^>]*)>/i, (match, attrs) => {
                if (/class\s*=\s*["'][^"']*["']/i.test(attrs)) {
                    return `<html${attrs.replace(/class\s*=\s*["']([^"']*)["']/i, 'class="$1 dark"')}>`;
                }
                return `<html class="dark"${attrs}>`;
            });
        }

        if (/<\/head>/i.test(doc)) {
            doc = doc.replace(/<\/head>/i, (m) => injectedScripts + '\n' + m);
        } else {
            doc = injectedScripts + doc;
        }
        return doc;
    }, [htmlContent, dataFingerprint, activeLang, reloadTick]);

    const isPhoneInline = typeof window !== 'undefined' && window.innerWidth < 640;

    return (
        <iframe
            ref={iframeRef}
            data-finbundle-ai-frame="true"
            data-expanded-frame={isExpanded ? 'true' : 'false'}
            key={`${reloadTick}_${activeLang}`}
            srcDoc={finalHtml}
            sandbox="allow-scripts"
            scrolling="yes"
            className={isExpanded ? 'absolute inset-0 w-full h-full border-none bg-transparent block' : 'w-full border-none bg-transparent block'}
            style={isExpanded ? { width: '100%', height: '100%', border: 'none' } : { width: '100%', minHeight: isPhoneInline ? '380px' : '480px', height: isPhoneInline ? '460px' : '540px', border: 'none' }}
            title={title}
        />
    );
});

const AiDashboard = ({ data, fCur, t, setModalObj, setSelectedNode, setActiveReport, setViewMode, updateTreeData, showToast, isTreeVisible, setIsTreeVisible }) => {
    // Strikte Unterscheidung lokaler Ollama-Modelle (z.B. gpt-oss:20b, qwen3-coder:30b) vs. Cloud-APIs
    const isOllamaLocal = (id) => String(id || '').includes(':') || String(id || '').toLowerCase().startsWith('gpt-oss');
    const isOpenAI = (id) => !isOllamaLocal(id) && /^(gpt-[4-9]|o[1-9]|chatgpt-)/i.test(String(id || ''));
    const isGemini = (id) => !isOllamaLocal(id) && /^gemini-/i.test(String(id || ''));
    const isClaude = (id) => !isOllamaLocal(id) && /^claude-/i.test(String(id || ''));
    const isCloudModelFn = (id) => isOpenAI(id) || isGemini(id) || isClaude(id);

    // Neue Reasoning-Modelle lehnen temperature ab (HTTP 400)
    const supportsTemperature = (id) => {
        if (!isCloudModelFn(id)) return true; // Lokales Ollama unterstützt temperature
        if (isGemini(id)) return false; // Gemini nutzt thinkingLevel
        if (isOpenAI(id)) return /^gpt-4/i.test(String(id || '')); // GPT-5/6/o-Serie lehnt temperature ab
        if (isClaude(id)) return /claude-3/i.test(String(id || '')); // Claude 5.x lehnt temperature ab
        return false;
    };

    // --- DARK MODE ERKENNUNG & LIVE-SYNC OHNE IFRAME-RELOAD ---
    const [isDarkMode, setIsDarkMode] = useState(() => {
        if (typeof document === 'undefined') return false;
        return document.documentElement.classList.contains('dark');
    });

    const chatContainerRef = useRef(null);
    const endOfMessagesRef = useRef(null);
    const textareaRef = useRef(null);

    useEffect(() => {
        if (typeof document === 'undefined') return;
        const syncDark = () => setIsDarkMode(document.documentElement.classList.contains('dark'));
        syncDark();
        const observer = new MutationObserver(syncDark);
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (typeof document === 'undefined') return;
        const iframes = document.querySelectorAll('iframe[data-finbundle-ai-frame="true"]');
        iframes.forEach(ifr => {
            try {
                ifr.contentWindow?.postMessage({ type: 'FINSPA_SET_THEME', isDark: isDarkMode }, '*');
            } catch (e) {}
        });
    }, [isDarkMode]);

    // --- DYNAMISCHE OLLAMA & CLOUD MODELL-ABFRAGE ---
    const [liveOllamaModels, setLiveOllamaModels] = useState([]);
    const [liveCloudModels, setLiveCloudModels] = useState([]);
    const [ollamaStatus, setOllamaStatus] = useState('idle'); // 'idle' | 'loading' | 'online' | 'offline'

    const fetchAllAvailableModels = useCallback(async (includeCloud = false) => {
        setOllamaStatus('loading');
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 3000);
            const res = await fetch('http://localhost:11434/api/tags', { signal: controller.signal });
            clearTimeout(timeoutId);
            if (!res.ok) throw new Error('Ollama HTTP ' + res.status);
            const json = await res.json();
            const list = Array.isArray(json?.models) ? json.models : [];
            const mapped = list.map(m => {
                const rawName = m.name || m.model;
                const paramSize = m.details?.parameter_size ? ` (${m.details.parameter_size})` : '';
                return { id: rawName, name: `${rawName}${paramSize}` };
            });
            setLiveOllamaModels(mapped);
            setOllamaStatus('online');
        } catch (err) {
            setOllamaStatus('offline');
        }

        if (!includeCloud) return;

        const keys = data?.settings?.aiApiKeys || {};
        const tCloud = safeT(t, 'suffixCloud', '(Cloud)');
        const discovered = [];

        if (keys.gemini) {
            try {
                const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${keys.gemini}`);
                if (r.ok) {
                    const j = await r.json();
                    (j.models || [])
                        .filter(m => m.supportedGenerationMethods?.includes('generateContent'))
                        .map(m => ({ id: m.name.replace('models/', ''), display: m.displayName }))
                        .filter(m => /^gemini-(3|4|helium|5)/i.test(m.id) && !/(tts|live|image|embedding|audio|robotics|aqa)/i.test(m.id))
                        .slice(0, 12)
                        .forEach(m => discovered.push({ id: m.id, name: `${m.display || m.id} ${tCloud}`, provider: 'gemini' }));
                }
            } catch (e) {}
        }

        if (keys.openai) {
            try {
                const r = await fetch('https://api.openai.com/v1/models', {
                    headers: { Authorization: `Bearer ${keys.openai}` }
                });
                if (r.ok) {
                    const j = await r.json();
                    (j.data || [])
                        .map(m => m.id)
                        .filter(id => /^gpt-(5\.6|6|7)/i.test(id) && !/(audio|realtime|transcribe|image|tts|whisper|embedding|live)/i.test(id))
                        .sort()
                        .reverse()
                        .slice(0, 8)
                        .forEach(id => discovered.push({ id, name: `${id} ${tCloud}`, provider: 'openai' }));
                }
            } catch (e) {}
        }

        if (keys.anthropic) {
            try {
                const r = await fetch('https://api.anthropic.com/v1/models', {
                    headers: {
                        'x-api-key': keys.anthropic,
                        'anthropic-version': '2023-06-01',
                        'anthropic-dangerous-direct-browser-access': 'true'
                    }
                });
                if (r.ok) {
                    const j = await r.json();
                    (j.data || [])
                        .slice(0, 8)
                        .forEach(m => discovered.push({ id: m.id, name: `${m.display_name || m.id} ${tCloud}`, provider: 'anthropic' }));
                }
            } catch (e) {}
        }

        if (discovered.length > 0) {
            setLiveCloudModels(discovered);
            const toastFn = showToast || (typeof window !== 'undefined' && window.showToast);
            if (toastFn) toastFn(`${discovered.length} ${safeT(t, 'msgModelsRefreshed', 'aktuelle Cloud-Modelle live geladen.')}`, 'info');
        }
    }, [data?.settings?.aiApiKeys, showToast, t]);

    useEffect(() => {
        fetchAllAvailableModels(false);
    }, [fetchAllAvailableModels]);

    const availableModels = useMemo(() => {
        const tLocal = safeT(t, 'suffixLocal', '(Lokal)');
        const tCloud = safeT(t, 'suffixCloud', '(Cloud)');
        const modelMap = new Map();

        // 1. Live gefundene lokale Ollama-Modelle priorisieren
        liveOllamaModels.forEach(m => {
            modelMap.set(m.id, {
                id: m.id,
                name: m.name.includes(tLocal) ? m.name : `${m.name} ${tLocal}`,
                provider: 'ollama'
            });
        });

        // 2. Konfigurierte lokale Modelle aus data.settings.aiModels ergänzen
        const configuredLocal = (data?.settings?.aiModels && data.settings.aiModels.length > 0)
            ? data.settings.aiModels
            : (liveOllamaModels.length === 0 ? [
                { id: 'qwen3-coder:30b', name: 'Qwen 3 Coder (30B)' },
                { id: 'gpt-oss:20b', name: 'GPT-OSS (20B)' },
                { id: 'qwen2.5-coder:14b', name: 'Qwen 2.5 Coder (14B)' }
            ] : []);

        configuredLocal.forEach(m => {
            if (!modelMap.has(m.id)) {
                modelMap.set(m.id, {
                    id: m.id,
                    name: m.name.includes(tLocal) ? m.name : `${m.name} ${tLocal}`,
                    provider: 'ollama'
                });
            }
        });

        const keys = data?.settings?.aiApiKeys || {};

        // 3. Aktuelle Google Gemini Modelle (Stand Ende 2026 / 2027-ready)
        if (keys.gemini) {
            [
                { id: 'gemini-3.8-flash', name: `Gemini 3.8 Flash ${tCloud}` },
                { id: 'gemini-helium', name: `Gemini Helium ${tCloud}` },
                { id: 'gemini-4-carbon', name: `Gemini 4 Carbon ${tCloud}` },
                { id: 'gemini-4-argon', name: `Gemini 4 Argon ${tCloud}` },
                { id: 'gemini-4-hydrogen', name: `Gemini 4 Hydrogen ${tCloud}` },
                { id: 'gemini-4-neon', name: `Gemini 4 Neon ${tCloud}` },
                { id: 'gemini-3.5-flash-lite', name: `Gemini 3.5 Flash-Lite ${tCloud}` }
            ].forEach(gm => modelMap.set(gm.id, { ...gm, provider: 'gemini' }));
        }

        // 4. Aktuelle OpenAI GPT-6 Modelle
        if (keys.openai) {
            [
                { id: 'gpt-6.2-sol', name: `GPT-6.2 Sol ${tCloud}` },
                { id: 'gpt-6.1-terra', name: `GPT-6.1 Terra ${tCloud}` },
                { id: 'gpt-6-luna', name: `GPT-6 Luna ${tCloud}` },
                { id: 'gpt-6.3-astra', name: `GPT-6.3 Astra ${tCloud}` }
            ].forEach(om => modelMap.set(om.id, { ...om, provider: 'openai' }));
        }

        // 5. Aktuelle Anthropic Claude 5.6 / 5.5 / Fable 5.2 Modelle
        if (keys.anthropic) {
            [
                { id: 'claude-sonnet-5-6', name: `Claude Sonnet 5.6 ${tCloud}` },
                { id: 'claude-opus-5-6', name: `Claude Opus 5.6 ${tCloud}` },
                { id: 'claude-sonnet-5-5', name: `Claude Sonnet 5.5 ${tCloud}` },
                { id: 'claude-haiku-5-5', name: `Claude Haiku 5.5 ${tCloud}` },
                { id: 'claude-opus-5-5', name: `Claude Opus 5.5 ${tCloud}` },
                { id: 'claude-fable-5-2', name: `Claude Fable 5.2 ${tCloud}` }
            ].forEach(cm => modelMap.set(cm.id, { ...cm, provider: 'anthropic' }));
        }

        // 6. Live über Provider-API entdeckte Modelle ergänzen
        liveCloudModels.forEach(lm => {
            if (!modelMap.has(lm.id)) modelMap.set(lm.id, lm);
        });

        return Array.from(modelMap.values());
    }, [liveOllamaModels, liveCloudModels, data?.settings?.aiModels, data?.settings?.aiApiKeys, t]);

    const PROMPT_LIBRARY = useMemo(() => [
        {
            category: safeT(t, 'aiCatPortfolio', 'Portfolio & Assets'),
            icon: 'PieChart',
            prompts: [
                { title: safeT(t, 'aiLibP1Title', 'Vorsorge & Rentenanalyse (2027)'), text: safeT(t, 'aiLibP1Text', 'Erstelle eine Auswertung, die mein liquides Vermögen der gebundenen Säule 3a (inkl. aktuellem Jahreslimit) und Pensionskasse gegenüberstellt und eine Rentenschätzung visualisiert.') },
                { title: safeT(t, 'aiLibP2Title', 'Dividenden-Cluster & Zahltage'), text: safeT(t, 'aiLibP2Text', 'Zeige mir eine Übersicht der Top-Dividendenzahler gruppiert nach Zahlungsintervallen und Währungen inkl. 12-Monats-Kalender.') },
                { title: safeT(t, 'aiLibP3Title', 'Vermögenskonzentration & Klumpenrisiko'), text: safeT(t, 'aiLibP3Text', 'Analysiere Klumpenrisiken nach Banken, Kategorien und Anlageklassen mit einer interaktiven Risikomatrix.') }
            ]
        },
        {
            category: safeT(t, 'aiCatBudget', 'Budget & Cashflow'),
            icon: 'TrendingDown',
            prompts: [
                { title: safeT(t, 'aiLibP4Title', 'Monatlicher Sparpuffer & Kreditkarten'), text: safeT(t, 'aiLibP4Text', 'Berechne meinen monatlichen freien Cashflow, zeige Fixkosten vs. Einnahmen sowie die aktuelle Kreditkartenauslastung.') },
                { title: safeT(t, 'aiLibP5Title', 'Historische Sparquote & Buchungskategorien'), text: safeT(t, 'aiLibP5Text', 'Analysiere meine Sparquote über die letzten 12 Monate und schlüssle die Ausgaben nach Buchungskategorien auf.') }
            ]
        },
        {
            category: safeT(t, 'aiCatFire', 'FIRE & Zukunftsplanung'),
            icon: 'Target',
            prompts: [
                { title: safeT(t, 'aiLibP6Title', 'Projizierte liquide Vermögensentwicklung'), text: safeT(t, 'aiLibP6Text', 'Erstelle einen Zukunfts-Report, der mein liquides Vermögen über 10 Jahre mit einer 4% und 7% Renditekurve extrapoliert.') },
                { title: safeT(t, 'aiLibP7Title', 'FIRE-Zielerreichung mit Szenarien'), text: safeT(t, 'aiLibP7Text', 'Berechne anhand meines Sparverhaltens das voraussichtliche Erreichen der finanziellen Freiheit unter Berücksichtigung geplanter Szenarien.') }
            ]
        }
    ], [t]);

    const [prompt, setPrompt] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [chatHistory, setChatHistory] = useState(data?.aiContext?.history || []);
    const [selectedModel, setSelectedModel] = useState(() => {
        try {
            const saved = localStorage.getItem('finbundle_copilot_model');
            if (saved && availableModels.some(m => m.id === saved)) return saved;
        } catch (e) {}
        return availableModels[0]?.id || 'qwen3-coder:30b';
    });
    const [expandedWidgetIdx, setExpandedWidgetIdx] = useState(null);
    const [showExpandedCode, setShowExpandedCode] = useState(false);
    const [viewportTick, setViewportTick] = useState(0);
    const [unlockedWidgets, setUnlockedWidgets] = useState({});

    useEffect(() => {
        if (expandedWidgetIdx === null) {
            setShowExpandedCode(false);
            return;
        }
        if (typeof window === 'undefined') return;
        const onKey = (e) => {
            if (e.key === 'Escape') setExpandedWidgetIdx(null);
        };
        const onBack = (ev) => {
            ev.preventDefault();
            setExpandedWidgetIdx(null);
        };
        const onResize = () => setViewportTick(c => c + 1);
        window.addEventListener('keydown', onKey);
        window.addEventListener('finbundle-android-back', onBack);
        window.addEventListener('resize', onResize);
        window.addEventListener('orientationchange', onResize);
        return () => {
            window.removeEventListener('keydown', onKey);
            window.removeEventListener('finbundle-android-back', onBack);
            window.removeEventListener('resize', onResize);
            window.removeEventListener('orientationchange', onResize);
        };
    }, [expandedWidgetIdx]);
    const [widgetReloadTicks, setWidgetReloadTicks] = useState({});
    const [editingMsgIdx, setEditingMsgIdx] = useState(null);
    const [promptPreviewModal, setPromptPreviewModal] = useState(null);
    const [promptPreviewTab, setPromptPreviewTab] = useState('user');

    // RC15: chatHistory sauber synchronisieren, falls Projekt-Hydration verzögert erfolgt
    useEffect(() => {
        if (isLoading) return;
        const incoming = Array.isArray(data?.aiContext?.history) ? data.aiContext.history : [];
        if (incoming.length > 0 && chatHistory.length === 0) {
            setChatHistory(incoming);
        }
    }, [data?.aiContext?.history]);

    useEffect(() => {
        if (availableModels.length > 0 && !availableModels.some(m => m.id === selectedModel)) {
            setSelectedModel(availableModels[0].id);
        }
    }, [availableModels, selectedModel]);

    useEffect(() => {
        try {
            if (selectedModel) localStorage.setItem('finbundle_copilot_model', selectedModel);
        } catch (e) {}
    }, [selectedModel]);

    // Sidebar State mit Tabs
    const [showSidebar, setShowSidebar] = useState(false);
    const [sidebarTab, setSidebarTab] = useState('prompts'); // 'prompts' | 'settings'
    const [aiTemperature, setAiTemperature] = useState(0.1);
    const [aiContextWindow, setAiContextWindow] = useState(32768);
    const [geminiThinkingLevel, setGeminiThinkingLevel] = useState('MEDIUM'); // 'LOW' | 'MEDIUM' | 'HIGH'

    // Modal State: Plugin Speichern
    const [pluginModal, setPluginModal] = useState(null);
    const [pluginTitle, setPluginTitle] = useState('');
    const [pluginCategory, setPluginCategory] = useState(() => safeT(t, 'aiPluginCatPension', 'Vorsorge'));

    const scrollToBottom = useCallback(() => {
        if (endOfMessagesRef.current) {
            endOfMessagesRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
        }
    }, []);

    useEffect(() => {
        if (chatHistory.length === 0 && !isLoading) return;
        scrollToBottom();
        const timer = setTimeout(scrollToBottom, 280);
        return () => clearTimeout(timer);
    }, [chatHistory.length, isLoading, scrollToBottom]);

    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
        }
    }, [prompt]);

    const [confirmClear, setConfirmClear] = useState(false);

    useEffect(() => {
        if (!confirmClear) return;
        const timer = setTimeout(() => setConfirmClear(false), 3500);
        return () => clearTimeout(timer);
    }, [confirmClear]);

    const handleClearChat = useCallback(() => {
        if (chatHistory.length === 0 && !isLoading) return;
        if (!confirmClear) {
            setConfirmClear(true);
            return;
        }

        setConfirmClear(false);
        setIsLoading(false);
        setPrompt('');
        setExpandedWidgetIdx(null);

        try {
            if (chatContainerRef.current) {
                chatContainerRef.current.querySelectorAll('iframe').forEach(ifr => {
                    try { ifr.srcdoc = ''; } catch (e) {}
                });
            }
        } catch (e) {}

        requestAnimationFrame(() => {
            setChatHistory([]);
            setTimeout(() => {
                if (typeof updateTreeData === 'function') {
                    const currentAiContext = (data && typeof data.aiContext === 'object') ? data.aiContext : {};
                    updateTreeData({
                        aiContext: {
                            ...currentAiContext,
                            history: [],
                            apiMessages: []
                        }
                    });
                }
            }, 60);
        });
    }, [chatHistory.length, isLoading, confirmClear, updateTreeData, data]);

    const handlePromptSelect = (predefinedText) => {
        setPrompt(predefinedText);
        setShowSidebar(false);
        if (textareaRef.current) textareaRef.current.focus();
    };

    const copyToClipboard = (text) => {
        navigator.clipboard?.writeText(text).catch(err => console.error('Fehler beim Kopieren:', err));
        const toastFn = showToast || (typeof window !== 'undefined' && window.showToast);
        if (toastFn) toastFn(safeT(t, 'msgCopied', 'In die Zwischenablage kopiert'), 'info');
    };

    const existingCategories = useMemo(() => {
        const cats = new Set([
            safeT(t, 'aiPluginCatPension', 'Vorsorge'),
            safeT(t, 'aiPluginCatWealth', 'Vermögen'),
            safeT(t, 'aiPluginCatPerformance', 'Performance'),
            safeT(t, 'aiPluginCatTaxes', 'Steuern'),
            safeT(t, 'aiPluginCatCashflow', 'Cashflow'),
            safeT(t, 'aiPluginCatBudget', 'Budget')
        ]);
        (data?.plugins || []).forEach(p => { if (p.category) cats.add(p.category); });
        return Array.from(cats);
    }, [data?.plugins, t]);

    const handleOpenSavePlugin = (htmlCode, lastUserPrompt = '', msgMeta = null) => {
        let suggestedTitle = safeT(t, 'aiNewReportDefaultTitle', 'Neuer Report');
        if (lastUserPrompt) {
            const clean = lastUserPrompt.replace(/^(erstelle|zeige|berechne|mache)\s+(mir\s+)?(einen\s+|eine\s+|das\s+)?/i, '').trim();
            suggestedTitle = clean.charAt(0).toUpperCase() + clean.slice(1);
            if (suggestedTitle.length > 35) suggestedTitle = suggestedTitle.substring(0, 32) + '...';
        }

        let suggestedCat = safeT(t, 'aiPluginCatWealth', 'Vermögen');
        const lower = (lastUserPrompt || '').toLowerCase();
        if (lower.includes('vorsorge') || lower.includes('3a') || lower.includes('rente') || lower.includes('pension')) suggestedCat = safeT(t, 'aiPluginCatPension', 'Vorsorge');
        else if (lower.includes('steuer')) suggestedCat = safeT(t, 'aiPluginCatTaxes', 'Steuern');
        else if (lower.includes('dividende') || lower.includes('rendite') || lower.includes('performance')) suggestedCat = safeT(t, 'aiPluginCatPerformance', 'Performance');
        else if (lower.includes('budget') || lower.includes('sparen') || lower.includes('ausgabe')) suggestedCat = safeT(t, 'aiPluginCatBudget', 'Budget');
        else if (lower.includes('cashflow') || lower.includes('fluss')) suggestedCat = safeT(t, 'aiPluginCatCashflow', 'Cashflow');

        setPluginTitle(suggestedTitle);
        setPluginCategory(suggestedCat);
        setPluginModal({ code: htmlCode, securityMeta: msgMeta || null });
    };

    const handleConfirmSavePlugin = () => {
        if (!pluginTitle.trim()) {
            const toastFn = showToast || (typeof window !== 'undefined' && window.showToast);
            if (toastFn) toastFn(safeT(t, 'msgPluginNameRequired', 'Bitte geben Sie einen Namen für das Plugin ein.'), 'warning');
            return;
        }

        const rawPlgCode = String(pluginModal.code || '');
        const prevMeta = pluginModal.securityMeta || null;
        const plgScan = ProjectSecurityGuard?.scanAiHtml ? ProjectSecurityGuard.scanAiHtml(rawPlgCode) : { status: 'clean', criticalCount: 0, findings: [] };
        const cleanPlgCode = ProjectSecurityGuard?.sanitizeAiHtml ? ProjectSecurityGuard.sanitizeAiHtml(rawPlgCode) : rawPlgCode;
        const prevFindings = Array.isArray(prevMeta?._securityFindings) ? prevMeta._securityFindings : [];
        const mergedFindings = [...prevFindings];
        (plgScan.findings || []).forEach(f => {
            if (!mergedFindings.some(x => x.id === f.id && x.label === f.label)) mergedFindings.push(f);
        });
        const hadCritical = plgScan.criticalCount > 0 || prevMeta?._securityStatus === 'quarantined' || mergedFindings.some(f => f && f.severity === 'critical');
        const wasUnlocked = Boolean(prevMeta?._securityUnlockedByUser) || prevMeta?._securityStatus === 'unlocked';
        const finalStatus = hadCritical ? (wasUnlocked ? 'unlocked' : 'quarantined') : plgScan.status;

        const newPlugin = {
            id: 'plug_' + Math.random().toString(36).substr(2, 9),
            title: pluginTitle.trim(),
            category: pluginCategory.trim() || safeT(t, 'catGeneral', 'Allgemein'),
            code: cleanPlgCode,
            _securityStatus: finalStatus,
            _securityUnlockedByUser: wasUnlocked && hadCritical ? true : undefined,
            _securityFindings: mergedFindings,
            createdAt: new Date().toISOString()
        };

        const updatedPlugins = [...(data?.plugins || []), newPlugin];
        if (updateTreeData) updateTreeData({ plugins: updatedPlugins });

        const toastFn = showToast || (typeof window !== 'undefined' && window.showToast);
        if (toastFn) {
            toastFn(
                safeT(t, 'aiPluginSavedToast', 'Plugin "{title}" im Menü unter "{category}" gespeichert!')
                    .replace('{title}', newPlugin.title)
                    .replace('{category}', newPlugin.category),
                'success'
            );
        }

        setPluginModal(null);
    };

    const buildPromptPayload = useCallback((promptText, baseHistoryList = chatHistory) => {
        const cleanUserText = String(promptText || '').trim();
        const budgetString = JSON.stringify(buildSanitizedBudget(data?.budget), null, 2);
        const schemaInfo = JSON.stringify(finspaSchema, null, 2);
        const todayDate = getLocalTodayStr();

        // RC15 Privacy-Shield: Keine echten FIRE-Zielbeträge oder Jahreseinkommen im Cloud-Prompt!
        const sanitizedGoals = {
            fire: {
                configured: Boolean(Number(data?.goals?.fire?.target || 0) > 0),
                targetYear: data?.goals?.fire?.year || (new Date().getFullYear() + 10)
            }
        };

        const extraContext = {
            baseCurrency: data?.settings?.baseCurrency || 'CHF',
            language: (typeof window !== 'undefined' && window.__finbundleLang) || data?.settings?.language || 'de',
            todayDate,
            currentYear: new Date().getFullYear(),
            employmentStatus: data?.settings?.employmentStatus || 'employed',
            platform: getHostPlatformSnapshot(false),
            assetClasses: data?.settings?.assetClasses || DataEngine.initialData?.settings?.assetClasses || [],
            bookingCategories: data?.settings?.bookingCategories || DataEngine.defaultBookingCategories || {},
            treeStructure: buildSanitizedTreeStructure(data?.banks || []),
            goalsAndScenarios: {
                goals: sanitizedGoals,
                scenarios: buildSanitizedScenarios(data?.scenarios)
            }
        };

        const systemPrompt = getSystemPrompt(schemaInfo, budgetString, extraContext);
        const candidateHistory = cleanUserText
            ? [...(baseHistoryList || []), { role: 'user', content: cleanUserText }]
            : [...(baseHistoryList || [])];

        const mappedHistory = candidateHistory
            .filter(h => !h.isError && (h.role === 'user' || h.htmlWidget))
            .slice(-4)
            .map(h => ({
                role: h.role === 'user' ? 'user' : 'assistant',
                content: sanitizeOutboundText(h.content || h.htmlWidget || h.text || '', data?.banks || [], data?.settings || {})
            }));

        const sanitizedUserPrompt = sanitizeOutboundText(cleanUserText, data?.banks || [], data?.settings || {});
        const totalChars = systemPrompt.length + mappedHistory.reduce((s, m) => s + (m.content?.length || 0), 0);
        const estimatedTokens = Math.max(1, Math.round(totalChars / 4));

        return { systemPrompt, mappedHistory, sanitizedUserPrompt, estimatedTokens };
    }, [chatHistory, data]);

    const handleOpenPromptPreview = () => {
        const trimmed = String(prompt || '').trim();
        const baseHist = editingMsgIdx !== null ? chatHistory.slice(0, editingMsgIdx) : chatHistory;
        const payload = buildPromptPayload(trimmed, baseHist);
        setPromptPreviewTab('user');
        setPromptPreviewModal({
            mode: 'draft',
            model: selectedModel,
            isCloud: isCloudModelFn(selectedModel),
            rawPrompt: trimmed,
            ...payload
        });
    };

    const handleEditUserMessage = (idx) => {
        const msg = chatHistory[idx];
        if (!msg || msg.role !== 'user' || isLoading) return;
        setEditingMsgIdx(idx);
        setPrompt(msg.content || '');
        setTimeout(() => {
            if (textareaRef.current) {
                textareaRef.current.focus();
                textareaRef.current.setSelectionRange(textareaRef.current.value.length, textareaRef.current.value.length);
            }
        }, 30);
    };

    const executePrompt = async (promptText, replaceFromIdx = null) => {
        let trimmed = String(promptText || '').trim();
        if (!trimmed || isLoading) return;

        if (ProjectSecurityGuard && typeof ProjectSecurityGuard.sanitizeUserPrompt === 'function') {
            const promptCheck = ProjectSecurityGuard.sanitizeUserPrompt(trimmed, 3000);
            if (promptCheck.blocked) {
                const toastFn = showToast || (typeof window !== 'undefined' && window.showToast);
                if (toastFn) toastFn(`${safeT(t, 'msgSecPromptSanitized', 'Sicherheitsfilter: Verdächtige Anweisung bereinigt')} (${promptCheck.warning})`, 'warning');
            }
            trimmed = promptCheck.safeText;
            if (!trimmed) return;
        }

        const effectiveReplaceIdx = replaceFromIdx !== null ? replaceFromIdx : editingMsgIdx;
        const baseHist = (typeof effectiveReplaceIdx === 'number' && effectiveReplaceIdx >= 0)
            ? chatHistory.slice(0, effectiveReplaceIdx)
            : chatHistory;

        const userMessage = { role: 'user', content: trimmed, timestamp: new Date().toISOString(), edited: effectiveReplaceIdx !== null };
        const newHistory = [...baseHist, userMessage];
        setChatHistory(newHistory);
        setEditingMsgIdx(null);
        setPrompt('');
        setIsLoading(true);

        if (textareaRef.current) textareaRef.current.style.height = '52px';

        const { systemPrompt, mappedHistory, sanitizedUserPrompt, estimatedTokens } = buildPromptPayload(trimmed, baseHist);
        const sentPromptMeta = {
            model: selectedModel,
            isCloud: isCloudModelFn(selectedModel),
            sanitizedUserPrompt,
            systemPrompt,
            mappedHistory,
            estimatedTokens
        };
        const apiKeys = data?.settings?.aiApiKeys || {};

        try {
            let textContent = '';
            let returnedModel = selectedModel;

            if (isOpenAI(selectedModel)) {
                const callOpenAiOnce = async (msgs) => {
                    const tiers = getOpenAiMaxTokenTiers(selectedModel);
                    let resp = null;
                    for (let ti = 0; ti < tiers.length; ti++) {
                        const openaiBody = {
                            model: selectedModel,
                            messages: [
                                { role: 'system', content: systemPrompt },
                                ...msgs
                            ]
                        };
                        if (supportsTemperature(selectedModel)) {
                            openaiBody.temperature = aiTemperature;
                            openaiBody.max_tokens = tiers[ti];
                        } else {
                            // GPT-5.6 / GPT-6 / o-Serie: bis 128K max_completion_tokens (mit automatischem HTTP-400 Step-Down)
                            openaiBody.max_completion_tokens = tiers[ti];
                        }
                        resp = await fetch('https://api.openai.com/v1/chat/completions', {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'Authorization': `Bearer ${apiKeys.openai}`
                            },
                            body: JSON.stringify(openaiBody)
                        });
                        if (resp.status !== 400 || ti === tiers.length - 1) break;
                    }
                    if (!resp.ok) {
                        const errData = await resp.json().catch(() => ({}));
                        throw new Error(`OpenAI API: ${errData.error?.message || resp.statusText}`);
                    }
                    const resJson = await resp.json();
                    const rawChoiceContent = resJson.choices?.[0]?.message?.content;
                    const txt = Array.isArray(rawChoiceContent)
                        ? rawChoiceContent.filter(p => p && (p.type === 'text' || typeof p.text === 'string')).map(p => p.text || '').join('\n')
                        : (rawChoiceContent || '');
                    return { text: txt, finishReason: resJson.choices?.[0]?.finish_reason || '', model: resJson.model || selectedModel };
                };

                let oaiRes = await callOpenAiOnce(mappedHistory);
                if (oaiRes.finishReason === 'length' || isTruncatedHtml(extractCodeFromText(oaiRes.text))) {
                    const retryMsgs = mappedHistory.map((m, idx) =>
                        idx === mappedHistory.length - 1
                            ? { ...m, content: `${m.content}\n\n[COMPLETE OUTPUT REQUIRED]: Previous HTML response was truncated before </html>. Regenerate a complete, concise HTML widget ending cleanly with </script></body></html> using inline <svg> charts.` }
                            : m
                    );
                    const retryOai = await callOpenAiOnce(retryMsgs);
                    if (retryOai.text.trim() && !isTruncatedHtml(extractCodeFromText(retryOai.text))) {
                        oaiRes = retryOai;
                        returnedModel = `${retryOai.model} (Compact Retry)`;
                    } else {
                        returnedModel = oaiRes.model;
                    }
                } else {
                    returnedModel = oaiRes.model;
                }
                textContent = oaiRes.text;

            } else if (isClaude(selectedModel)) {
                const callClaudeOnce = async (msgs) => {
                    const tiers = getClaudeMaxTokenTiers(selectedModel);
                    let resp = null;
                    for (let ti = 0; ti < tiers.length; ti++) {
                        const claudeBody = {
                            model: selectedModel,
                            system: systemPrompt,
                            messages: msgs,
                            max_tokens: tiers[ti]
                        };
                        if (supportsTemperature(selectedModel)) claudeBody.temperature = aiTemperature;

                        resp = await fetch('https://api.anthropic.com/v1/messages', {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'x-api-key': apiKeys.anthropic,
                                'anthropic-version': '2023-06-01',
                                'anthropic-dangerous-direct-browser-access': 'true'
                            },
                            body: JSON.stringify(claudeBody)
                        });
                        // Falls Anthropic für >32K Non-Streaming HTTP 400 meldet, sauber auf nächstes Maximum herunterstufen
                        if (resp.status !== 400 || ti === tiers.length - 1) break;
                    }
                    if (!resp.ok) {
                        const errData = await resp.json().catch(() => ({}));
                        throw new Error(`Anthropic API: ${errData.error?.message || resp.statusText}`);
                    }
                    const resJson = await resp.json();
                    const blocks = Array.isArray(resJson.content)
                        ? resJson.content.filter(b => b && b.type === 'text' && typeof b.text === 'string').map(b => b.text)
                        : [];
                    return { text: blocks.join('\n'), stopReason: resJson.stop_reason || '' };
                };

                let claudeRes = await callClaudeOnce(mappedHistory);
                const claudeCandidateCode = extractCodeFromText(claudeRes.text);
                if (claudeRes.stopReason === 'max_tokens' || isTruncatedHtml(claudeCandidateCode)) {
                    const compactDirective = '\n\n[COMPLETE OUTPUT REQUIRED]: Previous HTML output was truncated before </html>. Regenerate a COMPLETE HTML widget ending cleanly with </script></body></html> using concise I18N and inline <svg> charts.';
                    const retryMsgs = mappedHistory.map((m, idx) =>
                        idx === mappedHistory.length - 1 ? { ...m, content: `${m.content}${compactDirective}` } : m
                    );
                    const retryClaude = await callClaudeOnce(retryMsgs);
                    if (retryClaude.text.trim() && !isTruncatedHtml(extractCodeFromText(retryClaude.text))) {
                        claudeRes = retryClaude;
                        returnedModel = `${selectedModel} (Compact Retry)`;
                    }
                }
                textContent = claudeRes.text;

            } else if (isGemini(selectedModel)) {
                const baseGeminiMessages = mappedHistory.map(h => ({
                    role: h.role === 'user' ? 'user' : 'model',
                    parts: [{ text: h.content }]
                }));

                const executeGeminiCall = async (modelId, msgs, level, extraGenCfg = {}) => {
                    const postOnce = async (genCfg, continuationToken = null) => {
                        const body = {
                            system_instruction: { parts: [{ text: systemPrompt }] },
                            contents: msgs,
                            generationConfig: genCfg
                        };
                        if (continuationToken) {
                            body.continuationToken = continuationToken;
                        }
                        return await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${apiKeys.gemini}`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(body)
                        });
                    };

                    // Maximale Output-Tokens je Gemini-Modell (65'536 für Gemini 4 Neon/Argon/Hydrogen/Helium/3.8, 32'768 für Carbon) mit automatischem HTTP-400 Step-Down
                    const gemTiers = getGeminiMaxTokenTiers(modelId);
                    let activeCfg = {
                        maxOutputTokens: gemTiers[0],
                        thinkingConfig: { thinkingLevel: level },
                        ...extraGenCfg
                    };

                    let response = await postOnce(activeCfg);

                    // Falls optionale Sampling-Parameter (z.B. seed/topP) HTTP 400 erzeugen, sauber ohne sie wiederholen
                    if (response.status === 400 && Object.keys(extraGenCfg).length > 0) {
                        activeCfg = {
                            maxOutputTokens: gemTiers[0],
                            thinkingConfig: { thinkingLevel: level }
                        };
                        response = await postOnce(activeCfg);
                    }

                    // Schrittweises Fallback (z.B. 65536 -> 32768 -> 16384), zuerst mit thinkingConfig, dann ohne
                    for (let ti = 1; ti < gemTiers.length && response.status === 400; ti++) {
                        activeCfg = {
                            maxOutputTokens: gemTiers[ti],
                            thinkingConfig: { thinkingLevel: level }
                        };
                        response = await postOnce(activeCfg);
                    }
                    if (response.status === 400) {
                        activeCfg = { maxOutputTokens: gemTiers[gemTiers.length - 1] };
                        response = await postOnce(activeCfg);
                    }

                    if (!response.ok) {
                        const errData = await response.json().catch(() => ({}));
                        throw new Error(`Google Gemini API (${modelId}): ${errData.error?.message || response.statusText}`);
                    }

                    let result = await response.json();
                    let candidate = result.candidates?.[0];
                    let finishReason = candidate?.finishReason || result.promptFeedback?.blockReason || '';
                    const collectedParts = [];

                    const collectAnswerParts = (cand) => {
                        const pts = cand?.content?.parts || [];
                        pts.filter(p => !p.thought && typeof p.text === 'string' && p.text.trim())
                           .forEach(p => collectedParts.push(p.text));
                    };
                    collectAnswerParts(candidate);

                    // Gemini 4 Long-Decode CONTINUATION-Hops automatisch einsammeln (max. 5 Hops = bis >320K Tokens)
                    let contToken = candidate?.continuationToken || candidate?.continuation_token || result.continuationToken || result.continuation_token || null;
                    let hops = 0;
                    while (finishReason === 'CONTINUATION' && contToken && hops < 5) {
                        hops++;
                        const nextResp = await postOnce(activeCfg, contToken);
                        if (!nextResp.ok) break;
                        result = await nextResp.json();
                        candidate = result.candidates?.[0];
                        finishReason = candidate?.finishReason || result.promptFeedback?.blockReason || '';
                        collectAnswerParts(candidate);
                        contToken = candidate?.continuationToken || candidate?.continuation_token || result.continuationToken || result.continuation_token || null;
                    }

                    return {
                        text: collectedParts.join('\n'),
                        finishReason,
                        usedLevel: activeCfg.thinkingConfig?.thinkingLevel || level
                    };
                };

                // 1. Regulärer Aufruf auf gewähltem Modell
                let attempt = await executeGeminiCall(selectedModel, baseGeminiMessages, geminiThinkingLevel);
                let finalModelLabel = `${selectedModel} (${attempt.usedLevel})`;

                // 2. Automatische Recovery bei RECITATION / MAX_TOKENS / leerer ODER abgeschnittener HTML-Antwort!
                const extractedFirst = extractCodeFromText(attempt.text);
                const isTruncatedAttempt = attempt.finishReason === 'MAX_TOKENS' || isTruncatedHtml(extractedFirst);
                const isRetryableEmpty = !attempt.text.trim() && ['RECITATION', 'MAX_TOKENS', 'OTHER', 'MALFORMED_RESPONSE', 'STOP', ''].includes(attempt.finishReason);
                if (isRetryableEmpty || isTruncatedAttempt) {
                    const retryLevel = isTruncatedAttempt
                        ? 'LOW'
                        : (geminiThinkingLevel === 'HIGH' ? 'MEDIUM' : 'LOW');
                    const reqNonce = `fb_${Date.now().toString(36)}_${Math.floor(Math.random() * 10000)}`;
                    const antiRecitationSuffix = isTruncatedAttempt
                        ? [
                            '',
                            `[Complete Output Directive ${reqNonce}]:`,
                            'Die vorherige Antwort wurde wegen Token-Limit mitten im HTML/JS abgeschnitten!',
                            'Schreibe das gesamte Widget sauber, ohne unnötige Wiederholungen (kompaktes I18N, reine Inline-SVG-Grafiken ohne ECharts-Abhängigkeit) und stelle zwingend sicher, dass es vollständig mit </script></body></html> endet!'
                        ].join('\n')
                        : [
                            '',
                            `[Originality Directive ${reqNonce}]:`,
                            'Schreibe den gesamten HTML-, CSS- und JavaScript-Code vollständig frisch, kompakt und eigenständig.',
                            'Verwende eigene Funktions- und Variablennamen und kopiere keine Standard-Boilerplate-Vorlagen oder Beispiel-Snippets wörtlich.'
                        ].join('\n');

                    const retryMessages = baseGeminiMessages.map((m, idx) =>
                        idx === baseGeminiMessages.length - 1
                            ? { ...m, parts: [{ text: `${m.parts[0].text}\n${antiRecitationSuffix}` }] }
                            : m
                    );

                    const randomSeed = Math.floor(Math.random() * 2147483640) + 1;
                    const retryAttempt = await executeGeminiCall(selectedModel, retryMessages, retryLevel, {
                        seed: randomSeed,
                        topP: 0.95
                    });

                    const retryClean = extractCodeFromText(retryAttempt.text);
                    if (retryAttempt.text.trim() && !isTruncatedHtml(retryClean)) {
                        attempt = retryAttempt;
                        finalModelLabel = `${selectedModel} (${retryAttempt.usedLevel}, ${isTruncatedAttempt ? 'Complete Retry' : 'Retry'})`;
                    } else if (selectedModel !== 'gemini-3.8-flash') {
                        // 3. Transparenter Smart-Fallback auf gemini-3.8-flash, falls Gemini 4 weiterhin durch RECITATION blockiert wird
                        const prevReason = retryAttempt.finishReason || attempt.finishReason || 'EMPTY';
                        const fbLevel = geminiThinkingLevel === 'HIGH' ? 'MEDIUM' : geminiThinkingLevel;
                        const fallbackAttempt = await executeGeminiCall('gemini-3.8-flash', retryMessages, fbLevel);
                        if (fallbackAttempt.text.trim()) {
                            attempt = fallbackAttempt;
                            finalModelLabel = `gemini-3.8-flash (Fallback ← ${selectedModel}: ${prevReason})`;
                            const toastFn = showToast || (typeof window !== 'undefined' && window.showToast);
                            if (toastFn) {
                                toastFn(`${selectedModel} (${prevReason}) – automatisch via gemini-3.8-flash abgeschlossen.`, 'info');
                            }
                        } else {
                            attempt = retryAttempt;
                        }
                    } else {
                        attempt = retryAttempt;
                    }
                }

                textContent = attempt.text;
                if (!textContent.trim() && attempt.finishReason) {
                    const hint = attempt.finishReason === 'MAX_TOKENS'
                        ? ' (Token-Limit beim internen Reasoning erreicht – bitte Denkaufwand auf Gering/LOW setzen oder Gemini 3.8 Flash verwenden.)'
                        : (attempt.finishReason === 'RECITATION'
                            ? ' (Google Recitation-/Urheberrechtsfilter hat Standard-HTML-Boilerplate blockiert – bitte Prompt leicht umformulieren oder Gemini 3.8 Flash wählen.)'
                            : '');
                    throw new Error(`Google Gemini API (${selectedModel}): Leere Antwort – Status: ${attempt.finishReason}${hint}`);
                }
                returnedModel = finalModelLabel;

            } else {
                const response = await fetch('http://localhost:11434/api/chat', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        model: selectedModel,
                        messages: [
                            { role: 'system', content: systemPrompt },
                            ...mappedHistory
                        ],
                        stream: false,
                        options: { temperature: aiTemperature, num_ctx: aiContextWindow, num_predict: -1 }
                    })
                });
                if (!response.ok) throw new Error(`Ollama Error: ${response.status}`);
                const result = await response.json();
                textContent = result.message?.content || '';
                returnedModel = result.model || selectedModel;
            }

            const cleanCode = extractCodeFromText(textContent);
            const cleanCodeTruncated = isTruncatedHtml(cleanCode);
            if (cleanCodeTruncated) {
                const toastFn = showToast || (typeof window !== 'undefined' && window.showToast);
                if (toastFn) {
                    toastFn(
                        safeT(t, 'aiWarnTruncatedHtml', 'Hinweis: Der generierte KI-Code wurde vor </html> abgeschnitten (Token-Limit). Tipp: Denkaufwand auf Gering (LOW) stellen oder einfacher formulieren.'),
                        'warning'
                    );
                }
            }

            if (!cleanCode) {
                const safeFallbackText = (ProjectSecurityGuard && typeof ProjectSecurityGuard.sanitizePlainText === 'function')
                    ? ProjectSecurityGuard.sanitizePlainText(textContent.trim(), 8000).text
                    : textContent.trim();
                const fallbackMsg = {
                    role: 'assistant',
                    text: safeFallbackText || safeT(t, 'aiErrorNoHtml', 'Konnte keinen gültigen HTML/JS Code aus der Antwort extrahieren.'),
                    isError: !safeFallbackText,
                    userPrompt: userMessage.content,
                    modelUsed: returnedModel,
                    timestamp: new Date().toISOString()
                };
                const finalHistory = [...newHistory, fallbackMsg];
                setChatHistory(finalHistory);
                if (updateTreeData) updateTreeData({ aiContext: { history: finalHistory } });
                return;
            }

            // Sofortiger Security-Scan & Bereinigung des von der KI generierten HTML/JS-Codes VOR dem Speichern & Rendern!
            const htmlSecScan = (ProjectSecurityGuard && typeof ProjectSecurityGuard.scanAiHtml === 'function')
                ? ProjectSecurityGuard.scanAiHtml(cleanCode)
                : { status: 'clean', criticalCount: 0, warningCount: 0, findings: [] };
            const sanitizedWidgetCode = (ProjectSecurityGuard && typeof ProjectSecurityGuard.sanitizeAiHtml === 'function')
                ? ProjectSecurityGuard.sanitizeAiHtml(cleanCode)
                : cleanCode;

            if (htmlSecScan.criticalCount > 0) {
                const toastFn = showToast || (typeof window !== 'undefined' && window.showToast);
                if (toastFn) {
                    toastFn(
                        `${safeT(t, 'secWidgetBlockedTitle', 'KI-Code aus Sicherheitsgründen blockiert')} (${htmlSecScan.criticalCount})`,
                        'warning'
                    );
                }
            }

            const finalMessage = {
                role: 'assistant',
                htmlWidget: sanitizedWidgetCode,
                _securityStatus: htmlSecScan.status,
                _securityFindings: htmlSecScan.findings || [],
                userPrompt: userMessage.content,
                sentPromptPreview: {
                    model: returnedModel,
                    isCloud: sentPromptMeta.isCloud,
                    sanitizedUserPrompt: sentPromptMeta.sanitizedUserPrompt,
                    systemPrompt: sentPromptMeta.systemPrompt,
                    historyCount: sentPromptMeta.mappedHistory.length,
                    estimatedTokens: sentPromptMeta.estimatedTokens
                },
                timestamp: new Date().toISOString(),
                modelUsed: returnedModel
            };

            const finalHistory = [...newHistory, finalMessage];
            setChatHistory(finalHistory);
            if (updateTreeData) updateTreeData({ aiContext: { history: finalHistory } });

        } catch (error) {
            const isCloud = isCloudModelFn(selectedModel);
            const errorPrefix = isCloud ? '' : safeT(t, 'aiErrorConnection', 'Verbindungsfehler zur lokalen KI (Ollama): ');
            setChatHistory([...newHistory, {
                role: 'assistant',
                text: `${errorPrefix}${error.message}`.trim(),
                isError: true,
                userPrompt: userMessage.content,
                timestamp: new Date().toISOString()
            }]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleAskAI = () => executePrompt(prompt);

    const renderIframeWidget = (htmlContent, lastPrompt = '', msgIdx = 0, msgMeta = null) => {
        const activeLang = (typeof window !== 'undefined' && window.__finbundleLang) || data?.settings?.language || 'de';
        const isExpanded = expandedWidgetIdx === msgIdx;
        const reloadTick = widgetReloadTicks[msgIdx] || 0;

        const liveScan = ProjectSecurityGuard?.scanAiHtml ? ProjectSecurityGuard.scanAiHtml(htmlContent || '') : { status: 'clean', criticalCount: 0, findings: [] };
        const storedFindings = Array.isArray(msgMeta?._securityFindings) ? msgMeta._securityFindings : [];
        const mergedFindings = storedFindings.length > 0 ? storedFindings : (liveScan.findings || []);
        const hasCriticalIssue = msgMeta?._securityStatus === 'quarantined' || liveScan.criticalCount > 0;
        const secScan = { ...liveScan, findings: mergedFindings, criticalCount: Math.max(liveScan.criticalCount, storedFindings.filter(f => f.severity === 'critical').length) };
        const isQuarantinedWidget = hasCriticalIssue && !unlockedWidgets[msgIdx] && !msgMeta?._securityUnlockedByUser;

        // viewportTick sorgt bei Resize/Drehung im Vollbild für sofortige Neuberechnung
        const _vpTick = viewportTick;
        const hostPlat = getHostPlatformSnapshot(isExpanded);
        const isPhoneFs = hostPlat.viewportWidth < 640;
        const isTabletFs = hostPlat.isAndroid && !isPhoneFs;
        const showMacLights = hostPlat.os === 'macos' || (!hostPlat.isAndroid && !isPhoneFs);
        const btnPadCls = hostPlat.isTouch ? 'min-h-[36px] min-w-[36px] px-2.5 py-1.5' : 'p-1.5';

        const triggerExpandedPdf = () => {
            try {
                const frame = document.querySelector('iframe[data-finbundle-ai-frame="true"][data-expanded-frame="true"]');
                if (frame && frame.contentWindow) {
                    frame.contentWindow.postMessage({ type: 'TRIGGER_PLUGIN_PDF' }, '*');
                }
            } catch (e) {}
        };

        const renderQuarantineBox = () => (
            <div className="p-5 sm:p-6 max-w-xl mx-auto my-6 bg-rose-50/80 dark:bg-rose-950/30 border-2 border-rose-300 dark:border-rose-800 rounded-2xl space-y-3">
                <div className="flex items-start gap-3">
                    <div className="p-2 rounded-xl bg-rose-600 text-white shrink-0">
                        <Icon name="Shield" size={18} />
                    </div>
                    <div>
                        <h4 className="font-black text-sm text-rose-900 dark:text-rose-200">
                            {safeT(t, 'secWidgetBlockedTitle', 'KI-Code aus Sicherheitsgründen blockiert')}
                        </h4>
                        <p className="text-xs text-rose-800/90 dark:text-rose-300/90 mt-1">
                            {safeT(t, 'secWidgetBlockedDesc', 'Das KI-Modell hat verdächtige Befehle generiert (z. B. Netzwerkaufrufe, Host-Zugriffe oder unerlaubte Skripte). Das Widget wurde nicht ausgeführt.')}
                        </p>
                    </div>
                </div>
                <ul className="space-y-1 bg-white dark:bg-slate-900 p-3 rounded-xl border border-rose-200 dark:border-rose-900 text-xs">
                    {(secScan.findings || []).map((f, fi) => (
                        <li key={fi} className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase ${f.severity === 'critical' ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300' : 'bg-amber-100 text-amber-800'}`}>{f.severity}</span>
                            <span>{f.label}</span>
                        </li>
                    ))}
                </ul>
                <div className="flex flex-wrap gap-2 pt-1">
                    <button
                        type="button"
                        onClick={() => {
                            setUnlockedWidgets(prev => ({ ...prev, [msgIdx]: true }));
                            setChatHistory(prevHist => {
                                const nextHist = prevHist.map((m, i) => i === msgIdx ? { ...m, _securityStatus: 'unlocked', _securityUnlockedByUser: true } : m);
                                if (updateTreeData) updateTreeData({ aiContext: { history: nextHist } });
                                return nextHist;
                            });
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                    >
                        {safeT(t, 'btnUnlockSandbox', 'Bereinigt in strikter Sandbox öffnen (Netzwerk gesperrt)')}
                    </button>
                </div>
            </div>
        );

        const renderHeaderBar = (expandedMode) => (
            <div className={`bg-gray-50/95 dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 shrink-0 ${expandedMode && isPhoneFs ? 'fb-top-bar-safe' : ''}`}>
                <div className="px-3 sm:px-4 py-2 flex flex-wrap justify-between items-center gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                        {showMacLights && (
                            <div className="flex gap-1.5 opacity-75 shrink-0">
                                <button
                                    type="button"
                                    onClick={expandedMode ? () => setExpandedWidgetIdx(null) : undefined}
                                    className={`w-3 h-3 rounded-full bg-[#ff5f56] border border-[#e0443e] ${expandedMode ? 'cursor-pointer hover:brightness-90' : 'cursor-default'}`}
                                    title={expandedMode ? safeT(t, 'aiCollapseWidget', 'Vollbild schliessen') : ''}
                                />
                                <div className="w-3 h-3 rounded-full bg-[#ffbd2e] border border-[#dea123]"></div>
                                <button
                                    type="button"
                                    onClick={() => setExpandedWidgetIdx(expandedMode ? null : msgIdx)}
                                    className="w-3 h-3 rounded-full bg-[#27c93f] border border-[#1aab29] cursor-pointer hover:brightness-90"
                                    title={expandedMode ? safeT(t, 'aiCollapseWidget', 'Vollbild schliessen') : safeT(t, 'aiExpandWidget', 'Vollbild')}
                                />
                            </div>
                        )}
                        <span className="text-[11px] font-bold text-gray-600 dark:text-gray-300 tracking-wider uppercase truncate">
                            {safeT(t, 'aiWidgetTitle', 'FinBundle AI Widget')}
                        </span>
                        {expandedMode && (
                            <span className="hidden md:inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 shrink-0">
                                <Icon name={isPhoneFs ? 'Smartphone' : (isTabletFs ? 'Tablet' : 'Monitor')} size={10} />
                                <span>{hostPlat.os.toUpperCase()} · {hostPlat.formFactor}</span>
                            </span>
                        )}
                        {hasCriticalIssue ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 inline-flex items-center gap-1 shrink-0">
                                <Icon name="AlertTriangle" size={10} />
                                <span>{isQuarantinedWidget ? safeT(t, 'badgeSecurityQuarantine', 'Quarantäne') : safeT(t, 'badgeSecuritySandboxUnlocked', 'Sandbox aktiv')}</span>
                            </span>
                        ) : (
                            <span
                                className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 inline-flex items-center gap-1 shrink-0"
                                title={safeT(t, 'aiWidgetSecurityCheckedTooltip', 'Widget lokal auf Sicherheit geprüft (strikte Offline-Sandbox aktiv)')}
                            >
                                <Icon name="Shield" size={10} />
                                <span>{safeT(t, 'badgeSecTradingClean', 'Security-Check ✓')}</span>
                            </span>
                        )}
                    </div>

                    <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                        <button
                            type="button"
                            onClick={() => handleOpenSavePlugin(htmlContent, lastPrompt, msgMeta)}
                            className={`flex items-center justify-center gap-1.5 ${hostPlat.isTouch ? 'min-h-[36px] px-3 py-1.5' : 'px-3 py-1'} bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-all shadow-sm cursor-pointer`}
                            title={safeT(t, 'aiSaveAsPluginTooltip', 'Diesen Report dauerhaft im Menü unter Plugins speichern')}
                        >
                            <Icon name="FolderPlus" size={13} className="text-white" />
                            <span className="hidden sm:inline">{safeT(t, 'aiSaveAsPluginBtn', 'Als Plugin speichern')}</span>
                        </button>

                        {expandedMode && !isQuarantinedWidget && (
                            <button
                                type="button"
                                onClick={triggerExpandedPdf}
                                className={`${btnPadCls} rounded-lg text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-white dark:hover:bg-slate-800 border border-transparent hover:border-gray-200 dark:hover:border-slate-700 transition-colors cursor-pointer flex items-center justify-center gap-1 text-xs font-bold`}
                                title={safeT(t, 'btnExportPdf', 'Als PDF exportieren')}
                            >
                                <Icon name="FilePdf" size={14} />
                                <span className="hidden lg:inline">PDF</span>
                            </button>
                        )}

                        {expandedMode && (
                            <button
                                type="button"
                                onClick={() => setShowExpandedCode(v => !v)}
                                className={`${btnPadCls} rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1 text-xs font-bold ${
                                    showExpandedCode
                                        ? 'bg-slate-800 text-white dark:bg-blue-600'
                                        : 'text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-white dark:hover:bg-slate-800'
                                }`}
                                title={safeT(t, 'aiViewCode', 'Code anzeigen')}
                            >
                                <Icon name="Code" size={14} />
                                <span className="hidden lg:inline">Code</span>
                            </button>
                        )}

                        {lastPrompt && (
                            <button
                                type="button"
                                disabled={isLoading}
                                onClick={() => executePrompt(lastPrompt)}
                                className={`${btnPadCls} rounded-lg text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40 flex items-center justify-center`}
                                title={safeT(t, 'aiRegeneratePrompt', 'Antwort neu generieren')}
                            >
                                <Icon name="Sparkles" size={14} />
                            </button>
                        )}

                        {msgMeta?.sentPromptPreview && (
                            <button
                                type="button"
                                onClick={() => {
                                    setPromptPreviewTab('user');
                                    setPromptPreviewModal({ mode: 'sent', ...msgMeta.sentPromptPreview });
                                }}
                                className={`${btnPadCls} rounded-lg text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center justify-center`}
                                title={safeT(t, 'aiViewSentPrompt', 'Übermittelten Prompt einsehen')}
                            >
                                <Icon name="Eye" size={14} />
                            </button>
                        )}

                        <button
                            type="button"
                            className={`${btnPadCls} rounded-lg text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center justify-center`}
                            title={safeT(t, 'aiWidgetReload', 'Widget neu laden')}
                            onClick={() => setWidgetReloadTicks(prev => ({ ...prev, [msgIdx]: (prev[msgIdx] || 0) + 1 }))}
                        >
                            <Icon name="RefreshCw" size={14} />
                        </button>

                        <button
                            type="button"
                            onClick={() => setExpandedWidgetIdx(expandedMode ? null : msgIdx)}
                            className={`${btnPadCls} rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1 text-xs font-bold ${
                                expandedMode
                                    ? 'bg-slate-200/80 dark:bg-slate-800 text-slate-800 dark:text-white hover:bg-rose-600 hover:text-white'
                                    : 'text-gray-500 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-800'
                            }`}
                            title={expandedMode ? safeT(t, 'aiCollapseWidget', 'Vollbild schliessen') : safeT(t, 'aiExpandWidget', 'Vollbild')}
                        >
                            <Icon name={expandedMode ? 'Minimize2' : 'Maximize2'} size={14} />
                            {expandedMode && <span className="hidden sm:inline">{safeT(t, 'btnClose', 'Schliessen')}</span>}
                        </button>
                    </div>
                </div>
            </div>
        );

        const renderExpandedPortal = () => {
            const shellCls = isPhoneFs
                ? 'fixed inset-0 z-[240] flex flex-col bg-white dark:bg-slate-950 overflow-hidden'
                : (isTabletFs
                    ? 'fixed inset-2 z-[240] flex flex-col rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl'
                    : 'fixed inset-3 lg:inset-5 z-[240] flex flex-col rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl');

            const modalOverlay = (
                <div className="fixed inset-0 z-[235]" data-viewport-tick={_vpTick}>
                    {!isPhoneFs && (
                        <div
                            className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs animate-fade-in"
                            onClick={() => setExpandedWidgetIdx(null)}
                        />
                    )}
                    <div
                        data-android-sheet={hostPlat.isAndroid ? 'true' : undefined}
                        className={shellCls}
                    >
                        {renderHeaderBar(true)}

                        <div className="relative flex-1 min-h-0 w-full flex flex-col bg-white dark:bg-slate-950 overflow-hidden fb-bottom-nav-safe">
                            {showExpandedCode ? (
                                <div className="relative flex-1 min-h-0 overflow-auto p-3 sm:p-5 bg-[#0d1117]">
                                    <button
                                        type="button"
                                        onClick={() => copyToClipboard(htmlContent)}
                                        className="sticky top-2 float-right flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition-colors border border-slate-600 shadow-md z-10 cursor-pointer text-xs font-bold"
                                        title={safeT(t, 'aiCopyCode', 'Code kopieren')}
                                    >
                                        <Icon name="Copy" size={14} />
                                        <span>{safeT(t, 'aiCopyCode', 'Code kopieren')}</span>
                                    </button>
                                    <pre className="text-[#c9d1d9] text-xs font-mono leading-relaxed whitespace-pre-wrap break-words pr-4">
                                        {htmlContent}
                                    </pre>
                                </div>
                            ) : isQuarantinedWidget ? (
                                <div className="flex-1 overflow-auto p-4">{renderQuarantineBox()}</div>
                            ) : (
                                <div className="relative flex-1 min-h-0 w-full h-full">
                                    <IsolatedWidgetFrame
                                        htmlContent={htmlContent}
                                        data={data}
                                        activeLang={activeLang}
                                        isDarkMode={isDarkMode}
                                        isExpanded={true}
                                        reloadTick={reloadTick}
                                        title={safeT(t, 'aiIframeTitle', 'AI Generated Widget')}
                                    />
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            );

            try {
                const rDom = (typeof window !== 'undefined' && window.ReactDOM) || require('react-dom');
                if (rDom && typeof rDom.createPortal === 'function' && typeof document !== 'undefined' && document.body) {
                    return rDom.createPortal(modalOverlay, document.body);
                }
            } catch (e) {}
            return modalOverlay;
        };

        if (isExpanded) {
            return (
                <>
                    <div className="mt-3 p-3.5 rounded-2xl border border-blue-200 dark:border-blue-800/80 bg-blue-50/60 dark:bg-blue-950/30 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-xs font-bold text-blue-700 dark:text-blue-300 min-w-0">
                            <Icon name="Maximize2" size={14} className="shrink-0" />
                            <span className="truncate">{safeT(t, 'aiWidgetTitle', 'FinBundle AI Widget')} — {safeT(t, 'aiExpandWidget', 'Vollbild')}</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setExpandedWidgetIdx(null)}
                            className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                        >
                            {safeT(t, 'aiCollapseWidget', 'Vollbild schliessen')}
                        </button>
                    </div>
                    {renderExpandedPortal()}
                </>
            );
        }

        return (
            <div className="flex flex-col mt-3 w-full animate-fade-in-up">
                <div className="rounded-2xl overflow-hidden border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl transition-all flex flex-col">
                    {renderHeaderBar(false)}

                    <div className="relative bg-white dark:bg-slate-950">
                        {isQuarantinedWidget ? (
                            renderQuarantineBox()
                        ) : (
                            <IsolatedWidgetFrame
                                htmlContent={htmlContent}
                                data={data}
                                activeLang={activeLang}
                                isDarkMode={isDarkMode}
                                isExpanded={false}
                                reloadTick={reloadTick}
                                title={safeT(t, 'aiIframeTitle', 'AI Generated Widget')}
                            />
                        )}
                    </div>
                </div>

                <details className="mt-3 text-sm text-gray-500 dark:text-slate-400 group/code">
                    <summary className="cursor-pointer hover:text-blue-600 dark:hover:text-blue-400 transition-colors list-none flex items-center gap-2 font-medium bg-gray-50 dark:bg-slate-900/50 w-max px-3.5 py-1.5 rounded-xl border border-transparent hover:border-gray-200 dark:hover:border-slate-800 text-xs">
                        <Icon name="Code" size={14} /> {safeT(t, 'aiViewCode', 'Code anzeigen')}
                        <Icon name="ChevronDown" size={13} className="ml-1 group-open/code:rotate-180 transition-transform" />
                    </summary>
                    <div className="mt-2.5 relative animate-fade-in-up">
                        <button
                            type="button"
                            onClick={() => copyToClipboard(htmlContent)}
                            className="absolute top-3 right-3 p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-colors border border-slate-600 shadow-md z-10 cursor-pointer"
                            title={safeT(t, 'aiCopyCode', 'Code kopieren')}
                        >
                            <Icon name="Copy" size={15} />
                        </button>
                        <pre className="p-4 bg-[#0d1117] text-[#c9d1d9] rounded-2xl overflow-x-auto whitespace-pre-wrap border border-slate-800 shadow-inner text-xs font-mono leading-relaxed custom-scrollbar max-h-[380px]">
                            {htmlContent}
                        </pre>
                    </div>
                </details>
            </div>
        );
    };

    const isCurrentModelGemini = isGemini(selectedModel);
    const currentSupportsTemp = supportsTemperature(selectedModel);

    useEffect(() => {
        if (!showSidebar || typeof window === 'undefined') return;
        const onBack = (ev) => { ev.preventDefault(); setShowSidebar(false); };
        window.addEventListener('finbundle-android-back', onBack);
        return () => window.removeEventListener('finbundle-android-back', onBack);
    }, [showSidebar]);

    const renderSidebar = () => {
        if (!showSidebar) return null;
        const isMobileSheet = Boolean(
            typeof window !== 'undefined' &&
            (window.__finbundleActivePlatform?.useMobileShell || window.innerWidth < 768)
        );
        const sheetNode = (
            <div className={`fixed inset-0 z-[205] flex ${isMobileSheet ? 'items-center justify-center p-2 sm:p-4' : 'justify-end'} overflow-hidden`}>
                <div
                    className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
                    onClick={() => setShowSidebar(false)}
                />
                <div
                    data-android-sheet={isMobileSheet ? 'true' : undefined}
                    className={`relative z-10 bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden ${
                        isMobileSheet
                            ? 'w-full max-w-[96vw] sm:max-w-3xl max-h-[88vh] rounded-2xl border border-slate-200 dark:border-slate-700/90'
                            : 'w-96 max-w-full h-full border-l border-gray-200 dark:border-slate-800'
                    }`}
                >
                    <div className="bg-gray-50/95 dark:bg-slate-900 px-4 py-3 border-b border-gray-200 dark:border-slate-800 shrink-0">
                        <div className="flex justify-between items-center gap-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                                    <Icon name={sidebarTab === 'prompts' ? 'Bookmark' : 'Settings'} size={17} />
                                </div>
                                <h2 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate">
                                    {sidebarTab === 'prompts' ? safeT(t, 'aiPromptLibrary', 'Prompt Bibliothek') : safeT(t, 'aiAdvancedSettings', 'Erweiterte KI Settings')}
                                </h2>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowSidebar(false)}
                                className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                                title={safeT(t, 'btnClose', 'Schliessen')}
                            >
                                <Icon name="X" size={15} />
                            </button>
                        </div>
                    </div>

                    <div className="p-2 bg-gray-50 dark:bg-slate-800/50 border-b border-gray-200 dark:border-slate-800 shrink-0">
                        <div className="flex bg-white dark:bg-slate-900 p-1 rounded-xl border border-gray-200 dark:border-slate-700 gap-1">
                            <button
                                type="button"
                                onClick={() => setSidebarTab('prompts')}
                                className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${sidebarTab === 'prompts' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                            >
                                <Icon name="Bookmark" size={13} className={sidebarTab === 'prompts' ? 'text-white' : ''} />
                                <span>{safeT(t, 'aiTabPrompts', 'Prompts')}</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setSidebarTab('settings')}
                                className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${sidebarTab === 'settings' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                            >
                                <Icon name="Settings" size={13} className={sidebarTab === 'settings' ? 'text-white' : ''} />
                                <span className="truncate">
                                    {safeT(t, 'fileSettings', 'Einstellungen')} ({isCurrentModelGemini ? geminiThinkingLevel : (currentSupportsTemp ? aiTemperature : 'Auto')})
                                </span>
                            </button>
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 sm:p-5 pb-10 fb-bottom-nav-safe space-y-5 finspa-scrollbar">
                {sidebarTab === 'prompts' && (
                    <div className="space-y-6">
                        {PROMPT_LIBRARY.map((category, idx) => (
                            <div key={idx}>
                                <h3 className="text-xs font-black uppercase tracking-wider text-gray-400 mb-2.5 flex items-center gap-2">
                                    <Icon name={category.icon} size={13} /> {category.category}
                                </h3>
                                <div className="space-y-2">
                                    {category.prompts.map((p, pIdx) => (
                                        <div
                                            key={pIdx}
                                            onClick={() => handlePromptSelect(p.text)}
                                            className="p-3 rounded-xl border border-gray-100 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 hover:shadow-md bg-white dark:bg-slate-950 cursor-pointer transition-all group"
                                        >
                                            <div className="font-bold text-sm text-slate-700 dark:text-slate-200 mb-1 group-hover:text-blue-600 dark:group-hover:text-blue-400">{p.title}</div>
                                            <div className="text-xs text-gray-500 dark:text-slate-400 line-clamp-2">{p.text}</div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {sidebarTab === 'settings' && (
                    <div className="space-y-5 animate-fade-in-up">
                        <div className="bg-gray-50 dark:bg-slate-950 p-4 rounded-2xl border border-gray-200 dark:border-slate-800 space-y-2.5">
                            <div className="flex justify-between items-center">
                                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                                    <span className={`w-2 h-2 rounded-full ${ollamaStatus === 'online' ? 'bg-emerald-500' : (ollamaStatus === 'loading' ? 'bg-amber-400 animate-ping' : 'bg-rose-500')}`}></span>
                                    {safeT(t, 'aiModelDiscoveryTitle', 'Modelle live abfragen')}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => fetchAllAvailableModels(true)}
                                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:bg-blue-50 flex items-center gap-1 cursor-pointer"
                                >
                                    <Icon name="RefreshCw" size={11} className={ollamaStatus === 'loading' ? 'animate-spin' : ''} />
                                    <span>{safeT(t, 'btnRefresh', 'Abfragen')}</span>
                                </button>
                            </div>
                            <p className="text-[11px] text-gray-500 dark:text-slate-400 leading-relaxed">
                                {ollamaStatus === 'online'
                                    ? safeT(t, 'aiOllamaModelsFound', '{count} lokale Ollama-Modell(e) online + aktuelle Cloud-APIs (2026/2027).').replace('{count}', liveOllamaModels.length)
                                    : safeT(t, 'aiOllamaOfflineNotice', 'Ollama lokal nicht erreichbar. Hinterlegte Standard- & Cloud-Modelle sind aktiv.')}
                            </p>
                        </div>

                        {isCurrentModelGemini ? (
                            <div className="bg-gray-50 dark:bg-slate-950 p-4 rounded-2xl border border-gray-200 dark:border-slate-800 space-y-3">
                                <div className="flex justify-between items-center">
                                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                                        <Icon name="Sparkles" size={13} className="text-blue-500" />
                                        {safeT(t, 'aiThinkingEffort', 'Gemini Denkaufwand')}
                                    </span>
                                    <span className="font-mono text-xs font-black bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 px-2 py-0.5 rounded">
                                        {geminiThinkingLevel}
                                    </span>
                                </div>
                                <div className="grid grid-cols-3 gap-1.5 pt-1">
                                    {[
                                        { id: 'LOW', label: safeT(t, 'aiThinkingLow', 'Gering') },
                                        { id: 'MEDIUM', label: safeT(t, 'aiThinkingMedium', 'Mittel') },
                                        { id: 'HIGH', label: safeT(t, 'aiThinkingHigh', 'Hoch') }
                                    ].map(lvl => (
                                        <button
                                            key={lvl.id}
                                            type="button"
                                            onClick={() => setGeminiThinkingLevel(lvl.id)}
                                            className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                                                geminiThinkingLevel === lvl.id
                                                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-gray-200 dark:border-slate-700 hover:border-blue-400'
                                            }`}
                                        >
                                            {lvl.label}
                                        </button>
                                    ))}
                                </div>
                                <p className="text-[11px] text-gray-500 dark:text-slate-400 leading-relaxed">
                                    {safeT(t, 'aiThinkingDesc', 'Steuert thinkingLevel für Gemini Helium / 4 / 3.8 ohne Legacy-Temperaturparameter.')}
                                </p>
                            </div>
                        ) : currentSupportsTemp ? (
                            <div className="bg-gray-50 dark:bg-slate-950 p-4 rounded-2xl border border-gray-200 dark:border-slate-800 space-y-3">
                                <div className="flex justify-between items-center">
                                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                                        <Icon name="Zap" size={13} className="text-amber-500" />
                                        {safeT(t, 'aiTemp', 'Modell-Temperatur')}
                                    </span>
                                    <span className="font-mono text-xs font-black bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded">
                                        {aiTemperature.toFixed(1)}
                                    </span>
                                </div>
                                <input
                                    type="range"
                                    min="0.0"
                                    max="1.0"
                                    step="0.05"
                                    value={aiTemperature}
                                    onChange={(e) => setAiTemperature(parseFloat(e.target.value))}
                                    className="w-full accent-blue-600 cursor-pointer h-2 bg-gray-200 dark:bg-slate-800 rounded-lg"
                                />
                                <div className="flex justify-between text-[10px] text-gray-400 font-mono">
                                    <span>{safeT(t, 'aiTempFactual', '0.0 (Code)')}</span>
                                    <span>{safeT(t, 'aiTempBalanced', '0.5')}</span>
                                    <span>{safeT(t, 'aiTempCreative', '1.0 (Kreativ)')}</span>
                                </div>
                            </div>
                        ) : (
                            <div className="bg-gray-50 dark:bg-slate-950 p-4 rounded-2xl border border-gray-200 dark:border-slate-800 text-xs text-gray-500 dark:text-slate-400">
                                <div className="font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center gap-1.5">
                                    <Icon name="Sparkles" size={13} className="text-blue-500" />
                                    {safeT(t, 'aiAdaptiveReasoningTitle', 'Adaptives Reasoning aktiv')}
                                </div>
                                {safeT(t, 'aiAdaptiveReasoningDesc', 'GPT-6 und Claude 5.5 steuern die Präzision intern ohne Temperatur-Parameter.')}
                            </div>
                        )}

                        {!isCloudModelFn(selectedModel) && (
                            <div className="bg-gray-50 dark:bg-slate-950 p-4 rounded-2xl border border-gray-200 dark:border-slate-800 space-y-2.5">
                                <label className="flex justify-between text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                                    <span>{safeT(t, 'aiContext', 'Kontextfenster')}</span>
                                    <span className="font-mono text-xs font-black text-slate-600 dark:text-slate-400">{formatTokenCount(aiContextWindow)}</span>
                                </label>
                                <select
                                    value={aiContextWindow}
                                    onChange={(e) => setAiContextWindow(parseInt(e.target.value, 10))}
                                    className="w-full p-2.5 text-xs rounded-xl border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 outline-none font-semibold cursor-pointer"
                                >
                                    <option value={8192}>{safeT(t, 'aiCtxOpt8k', "8K Tokens")}</option>
                                    <option value={16384}>{safeT(t, 'aiCtxOpt16k', "16K Tokens (Empfohlen)")}</option>
                                    <option value={32768}>{safeT(t, 'aiCtxOpt32k', "32K Tokens (Empfohlen)")}</option>
                                    <option value={65536}>{safeT(t, 'aiCtxOpt64k', "64K Tokens")}</option>
                                    <option value={131072}>{safeT(t, 'aiCtxOpt128k', "128K Tokens (Max)")}</option>
                                </select>
                            </div>
                        )}

                        <div className="p-4 rounded-2xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/30 text-xs text-blue-900 dark:text-blue-300 space-y-1.5">
                            <div className="font-bold flex items-center gap-1.5">
                                <Icon name="Shield" size={14} className="text-emerald-600 dark:text-emerald-400" />
                                {safeT(t, 'aiPrivacyShieldActive', 'Privacy-Shield aktiv')}
                            </div>
                            <div className="text-[11px] text-blue-800/80 dark:text-blue-400/80 leading-relaxed">
                                {isCloudModelFn(selectedModel)
                                    ? safeT(t, 'aiModelInfoCloud', 'Nur anonymisierte IDs und Schemas werden an die Cloud gesendet. Echte Namen & Werte werden erst lokal im Browser via FinSPA_API aufgelöst.')
                                    : safeT(t, 'aiModelInfoLocal', 'Vollständig lokale Ausführung über Ollama. Keine Daten verlassen dieses Gerät.')}
                            </div>
                        </div>
                    </div>
                )}
                    </div>
                </div>
            </div>
        );

        try {
            const rDom = (typeof window !== 'undefined' && window.ReactDOM) || require('react-dom');
            if (rDom && typeof rDom.createPortal === 'function' && typeof document !== 'undefined' && document.body) {
                return rDom.createPortal(sheetNode, document.body);
            }
        } catch (e) {}
        return sheetNode;
    };

    return (
        <div className="h-full min-h-0 bg-gray-50/60 dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex flex-col relative overflow-hidden font-sans">
            {renderSidebar()}

            {WorkspaceHeader && (
                <WorkspaceHeader
                    data={data}
                    activeView="ai"
                    iconName="Cpu"
                    accentTitle="Copilot"
                    badge={ollamaStatus === 'online' ? 'Ollama • Cloud' : 'Cloud • Local'}
                    subtitle={safeT(t, 'aiCopilotSubtitle', '4-Sprachen Widget- & Report-Generator')}
                    isTreeVisible={isTreeVisible}
                    setIsTreeVisible={setIsTreeVisible}
                    setViewMode={setViewMode}
                    setActiveReport={setActiveReport}
                    setSelectedNode={setSelectedNode}
                    setModalObj={setModalObj}
                    t={t}
                    tabs={[
                        { id: 'chat', label: safeT(t, 'wsTabChat', 'Chat & Widgets'), icon: 'MessageSquare', active: !showSidebar, onClick: () => setShowSidebar(false) },
                        { id: 'prompts', label: safeT(t, 'aiTabPrompts', 'Prompts'), icon: 'Bookmark', active: showSidebar && sidebarTab === 'prompts', onClick: () => { setSidebarTab('prompts'); setShowSidebar(true); } },
                        { id: 'params', label: safeT(t, 'wsTabParams', 'Parameter'), icon: 'Sliders', active: showSidebar && sidebarTab === 'settings', onClick: () => { setSidebarTab('settings'); setShowSidebar(true); } }
                    ]}
                    controls={
                        <>
                            <div className="flex items-center bg-gray-100 dark:bg-slate-800 rounded-lg px-1 py-0.5 border border-gray-200 dark:border-slate-700">
                                <span
                                    className={`ml-1.5 w-2 h-2 rounded-full shrink-0 ${ollamaStatus === 'online' ? 'bg-emerald-500' : (ollamaStatus === 'loading' ? 'bg-amber-400 animate-ping' : 'bg-slate-400')}`}
                                    title={ollamaStatus === 'online' ? safeT(t, 'aiOllamaOnlineTooltip', 'Ollama online ({count} Modelle)').replace('{count}', liveOllamaModels.length) : safeT(t, 'aiOllamaStatusTooltip', 'Ollama Status')}
                                />
                                <select
                                    value={selectedModel}
                                    onChange={e => setSelectedModel(e.target.value)}
                                    className="text-xs py-1 px-2 bg-transparent text-slate-800 dark:text-slate-200 outline-none font-semibold cursor-pointer max-w-[180px] sm:max-w-[225px]"
                                >
                                    {availableModels.map(m => (
                                        <option key={m.id} value={m.id} className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200">
                                            {m.name}
                                        </option>
                                    ))}
                                </select>
                                <button
                                    type="button"
                                    onClick={() => fetchAllAvailableModels(true)}
                                    className="p-1 rounded-md text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
                                    title={safeT(t, 'aiRefreshModelsTooltip', 'Lokale Ollama- & aktuelle Cloud-Modelle live abfragen')}
                                >
                                    <Icon name="RefreshCw" size={12} className={ollamaStatus === 'loading' ? 'animate-spin text-blue-500' : ''} />
                                </button>
                            </div>

                            {isCurrentModelGemini && (
                                <div className="flex items-center bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg p-0.5 text-[11px] font-bold gap-0.5" title={safeT(t, 'aiThinkingEffort', 'Gemini Denkaufwand')}>
                                    {[
                                        { id: 'LOW', label: safeT(t, 'aiThinkingLow', 'Gering') },
                                        { id: 'MEDIUM', label: safeT(t, 'aiThinkingMedium', 'Mittel') },
                                        { id: 'HIGH', label: safeT(t, 'aiThinkingHigh', 'Hoch') }
                                    ].map(lvl => (
                                        <button
                                            key={lvl.id}
                                            type="button"
                                            onClick={() => setGeminiThinkingLevel(lvl.id)}
                                            className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                                                geminiThinkingLevel === lvl.id
                                                    ? 'bg-blue-600 text-white shadow-xs'
                                                    : 'text-gray-600 dark:text-gray-300 hover:text-slate-900 dark:hover:text-white'
                                            }`}
                                        >
                                            {lvl.label}
                                        </button>
                                    ))}
                                </div>
                            )}

                            <button
                                type="button"
                                onClick={handleClearChat}
                                disabled={chatHistory.length === 0 && !isLoading}
                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                    confirmClear
                                        ? 'bg-red-600 hover:bg-red-700 text-white border-red-600 shadow-xs'
                                        : 'bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400'
                                }`}
                            >
                                <Icon name={confirmClear ? 'Trash' : 'PlusCircle'} size={13} />
                                <span className="hidden sm:inline">
                                    {confirmClear ? safeT(t, 'aiConfirmClearBtn', 'Wirklich leeren?') : safeT(t, 'aiNewChat', 'Neuer Chat')}
                                </span>
                            </button>
                        </>
                    }
                />
            )}

            <main ref={chatContainerRef} className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden finspa-scrollbar relative bg-gray-50/60 dark:bg-slate-950" style={{ WebkitOverflowScrolling: 'touch' }}>
                <div className="p-4 md:p-8 pb-10 space-y-6 w-full max-w-6xl mx-auto">
                    {chatHistory.length === 0 && (
                        <div className="flex flex-col items-center justify-center h-full mt-8 md:mt-16 animate-fade-in-up px-4">
                            <div className="inline-flex justify-center items-center w-16 h-16 rounded-2xl bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 mb-5 shadow-lg">
                                <Icon name="Sparkles" size={32} />
                            </div>
                            <h2 className="text-2xl sm:text-3xl font-black mb-2.5 text-slate-800 dark:text-slate-100 text-center">
                                {safeT(t, 'aiHeroQuestion', 'Was möchtest du heute analysieren?')}
                            </h2>
                            <p className="text-slate-500 dark:text-slate-400 mb-7 text-center max-w-lg text-sm">
                                {safeT(t, 'aiHeroDesc', 'Stelle eine Finanzfrage oder wähle eine Vorlage. Der Copilot generiert 4-sprachige Widgets im Light- & Darkmode über die lokale FinSPA_API.')}
                            </p>

                            <div className="flex flex-wrap justify-center gap-2.5 max-w-2xl">
                                {PROMPT_LIBRARY[0].prompts.slice(0, 2).map((p, i) => (
                                    <button
                                        key={i}
                                        type="button"
                                        onClick={() => handlePromptSelect(p.text)}
                                        className="px-3.5 py-2 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-lg text-xs font-bold hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 shadow-xs transition-colors text-slate-700 dark:text-slate-200 cursor-pointer"
                                    >
                                        {p.title}
                                    </button>
                                ))}
                                <button
                                    type="button"
                                    onClick={() => { setSidebarTab('prompts'); setShowSidebar(true); }}
                                    className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 border border-blue-600 rounded-lg text-xs font-bold text-white shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                                >
                                    <Icon name="Menu" size={13} /> {safeT(t, 'aiShowAllPrompts', 'Alle Prompts')}
                                </button>
                            </div>
                        </div>
                    )}

                    {chatHistory.map((msg, idx) => {
                        const lastUserIdx = (() => {
                            for (let k = chatHistory.length - 1; k >= 0; k--) {
                                if (chatHistory[k]?.role === 'user') return k;
                            }
                            return -1;
                        })();
                        const isLastUserMsg = msg.role === 'user' && idx === lastUserIdx;
                        return (
                        <div key={idx} className={`flex w-full ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-fade-in-up`}>
                            {msg.role === 'user' ? (
                                <div className="group flex flex-col items-end gap-1 max-w-[85%] md:max-w-[72%]">
                                    <div className={`px-5 py-3.5 rounded-3xl rounded-tr-sm text-sm sm:text-[15px] leading-relaxed bg-gray-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 shadow-xs border transition-colors ${editingMsgIdx === idx ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-gray-200/60 dark:border-slate-700/60'}`}>
                                        {msg.content}
                                    </div>
                                    <div className={`flex items-center gap-1.5 pr-1 transition-opacity ${isLastUserMsg || editingMsgIdx === idx ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                                        <button
                                            type="button"
                                            disabled={isLoading}
                                            onClick={() => handleEditUserMessage(idx)}
                                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-white dark:hover:bg-slate-800 border border-transparent hover:border-gray-200 dark:hover:border-slate-700 transition-colors cursor-pointer disabled:opacity-40"
                                            title={safeT(t, 'aiEditPromptTooltip', 'Prompt korrigieren und neu senden')}
                                        >
                                            <Icon name="Edit" size={11} />
                                            <span>{safeT(t, 'aiEditPromptBtn', 'Korrigieren')}</span>
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="w-full max-w-5xl flex gap-3 md:gap-4">
                                    <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shrink-0 shadow-sm mt-1">
                                        <Icon name="Cpu" size={18} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-1.5 ml-1">
                                            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">FinBundle Copilot</span>
                                            {msg.modelUsed && (
                                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-gray-200 dark:bg-slate-800 text-gray-500 dark:text-gray-400 font-mono">
                                                    {msg.modelUsed}
                                                </span>
                                            )}
                                        </div>
                                        {msg.text && (
                                            <div className={`p-4 rounded-2xl rounded-tl-sm text-sm border shadow-xs whitespace-pre-wrap ${msg.isError ? 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-gray-200 dark:border-slate-800'}`}>
                                                {msg.text}
                                            </div>
                                        )}
                                        {msg.htmlWidget && renderIframeWidget(msg.htmlWidget, msg.userPrompt, idx, msg)}
                                    </div>
                                </div>
                            )}
                        </div>
                        );
                    })}

                    {isLoading && (
                        <div className="w-full max-w-5xl flex gap-3 md:gap-4 animate-fade-in-up">
                            <div className="w-9 h-9 rounded-full bg-blue-600 flex items-center justify-center text-white shrink-0 animate-pulse mt-1">
                                <Icon name="Cpu" size={18} />
                            </div>
                            <div className="flex items-center gap-3 px-5 py-3.5 rounded-3xl rounded-tl-sm bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 shadow-xs">
                                <Icon name="Loader" size={15} className="animate-spin text-blue-500" />
                                <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
                                    {safeT(t, 'aiIsTyping', 'Copilot generiert Analyse & 4-Sprachen-Widget...')}
                                </span>
                            </div>
                        </div>
                    )}
                    <div ref={endOfMessagesRef} className="h-6 w-full shrink-0"></div>
                </div>
            </main>

            <footer className="shrink-0 p-3 sm:p-4 md:px-8 bg-white/95 dark:bg-slate-900/95 border-t border-gray-200 dark:border-slate-800 relative z-20">
                {editingMsgIdx !== null && (
                    <div className="max-w-4xl mx-auto mb-2 px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 flex items-center justify-between gap-2 text-xs text-blue-800 dark:text-blue-200">
                        <span className="flex items-center gap-1.5 font-semibold">
                            <Icon name="Edit" size={12} className="text-blue-600 dark:text-blue-400" />
                            <span>{safeT(t, 'aiEditingPromptBanner', 'Prompt wird korrigiert – beim Absenden wird die bisherige Antwort ersetzt.')}</span>
                        </span>
                        <button
                            type="button"
                            onClick={() => { setEditingMsgIdx(null); setPrompt(''); }}
                            className="p-1 rounded-md hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 cursor-pointer"
                            title={safeT(t, 'btnCancel', 'Abbrechen')}
                        >
                            <Icon name="X" size={13} />
                        </button>
                    </div>
                )}
                <div className="max-w-4xl mx-auto relative flex items-center gap-2">
                    {SpeechToTextButton && (
                        <SpeechToTextButton
                            compact={true}
                            lang={(typeof window !== 'undefined' && window.__finbundleLang) || data?.settings?.language || 'de'}
                            isProcessing={isLoading}
                            data={data}
                            updateTreeData={updateTreeData}
                            showToast={showToast}
                            t={t}
                            onTranscript={(spoken) => {
                                setPrompt(prev => (prev ? `${prev} ${spoken}` : spoken));
                                textareaRef.current?.focus();
                            }}
                        />
                    )}
                    <div className="relative flex-1">
                        <textarea
                            ref={textareaRef}
                            className="w-full pl-5 pr-24 py-3.5 border border-gray-300 dark:border-slate-700 rounded-[26px] resize-none bg-gray-50 dark:bg-slate-900 focus:bg-white dark:focus:bg-slate-950 focus:border-blue-600 outline-none text-sm sm:text-[15px] min-h-[50px] max-h-[180px] transition-all text-slate-800 dark:text-slate-200 custom-scrollbar"
                            placeholder={safeT(t, 'aiInputPlaceholder', 'Beschreibe die gewünschte Auswertung...')}
                            value={prompt}
                            onChange={e => setPrompt(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleAskAI(); } }}
                            rows={1}
                        />
                        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                            <button
                                type="button"
                                onClick={handleOpenPromptPreview}
                                disabled={isLoading}
                                className="w-8 h-8 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 text-slate-500 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
                                title={safeT(t, 'aiInspectPromptTooltip', 'Übermittelten Prompt & Datenschutz-Filter vorab einsehen')}
                            >
                                <Icon name="Eye" size={15} />
                            </button>
                            <button
                                type="button"
                                onClick={handleAskAI}
                                disabled={isLoading || !prompt.trim()}
                                className="w-9 h-9 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-200 dark:disabled:bg-slate-800 disabled:text-gray-400 text-white rounded-xl flex items-center justify-center transition-colors shadow-xs cursor-pointer"
                                title={safeT(t, 'aiSendTooltip', 'Senden (Enter)')}
                            >
                                <Icon name="Send" size={16} />
                            </button>
                        </div>
                    </div>
                </div>
            </footer>

            {/* MODAL: ÜBERMITTELTEN PROMPT EINSEHEN (RC15) */}
            {promptPreviewModal && (
                <div className="fixed inset-0 bg-slate-900/65 backdrop-blur-sm flex items-center justify-center z-[260] p-4">
                    <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[86vh] border border-gray-200 dark:border-slate-700 flex flex-col overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/50 flex items-center justify-between gap-3 shrink-0">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 shrink-0">
                                    <Icon name="Shield" size={16} />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                                        {promptPreviewModal.mode === 'sent'
                                            ? safeT(t, 'aiSentPromptTitle', 'Übermittelter Prompt (Privacy-Shield geprüft)')
                                            : safeT(t, 'aiPreviewPromptTitle', 'Prompt-Vorschau vor dem Versand (Privacy-Shield)')}
                                    </h3>
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
                                        <span className="font-mono">{promptPreviewModal.model}</span>
                                        <span>•</span>
                                        <span>{promptPreviewModal.isCloud ? safeT(t, 'aiPromptModeCloud', 'Cloud-API (anonymisiert)') : safeT(t, 'aiPromptModeLocal', 'Lokal (Ollama)')}</span>
                                        <span>•</span>
                                        <span className="font-mono">~{formatTokenCount(promptPreviewModal.estimatedTokens || 0)} Tokens</span>
                                    </div>
                                </div>
                            </div>
                            <button type="button" onClick={() => setPromptPreviewModal(null)} className="p-1.5 rounded-lg text-gray-400 hover:text-slate-800 dark:hover:text-white hover:bg-gray-200/70 dark:hover:bg-slate-700 cursor-pointer">
                                <Icon name="X" size={16} />
                            </button>
                        </div>

                        <div className="px-5 pt-3 pb-2 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
                            <div className="inline-flex bg-gray-100 dark:bg-slate-800 p-0.5 rounded-lg text-xs font-bold">
                                <button
                                    type="button"
                                    onClick={() => setPromptPreviewTab('user')}
                                    className={`px-3 py-1 rounded-md cursor-pointer transition-colors ${promptPreviewTab === 'user' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-300 shadow-xs' : 'text-slate-500 dark:text-slate-400'}`}
                                >
                                    {safeT(t, 'aiTabUserPrompt', 'Anfrage & Verlauf (anonymisiert)')}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setPromptPreviewTab('system')}
                                    className={`px-3 py-1 rounded-md cursor-pointer transition-colors ${promptPreviewTab === 'system' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-300 shadow-xs' : 'text-slate-500 dark:text-slate-400'}`}
                                >
                                    {safeT(t, 'aiTabSystemPrompt', 'System-Prompt & Schema')}
                                </button>
                            </div>
                            <button
                                type="button"
                                onClick={() => copyToClipboard(promptPreviewTab === 'user' ? (promptPreviewModal.sanitizedUserPrompt || '') : (promptPreviewModal.systemPrompt || ''))}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                            >
                                <Icon name="Copy" size={12} />
                                <span>{safeT(t, 'aiCopyCode', 'Kopieren')}</span>
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-5 finspa-scrollbar space-y-4">
                            <div className="text-[11px] bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200 px-3 py-2 rounded-xl">
                                {safeT(t, 'aiPromptShieldHint', 'Privacy-Shield aktiv: Kontostände, Buchungen, Budget-/Szenario-Beträge, IBANs, Namen und hinterlegte Adressen werden nicht an Cloud-KIs übertragen – echte Werte löst erst dein Browser lokal über FinSPA_API auf.')}
                            </div>

                            {promptPreviewTab === 'user' ? (
                                <div className="space-y-3">
                                    <div>
                                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                                            {safeT(t, 'aiSanitizedUserPromptLbl', 'Anonymisierter User-Prompt')}
                                        </div>
                                        <pre className="p-3.5 rounded-xl bg-slate-950 text-slate-100 text-xs font-mono whitespace-pre-wrap break-words border border-slate-800">
                                            {promptPreviewModal.sanitizedUserPrompt || safeT(t, 'aiPromptEmptyPreview', '(Noch kein Prompt eingegeben – es wird nur der System-Prompt angezeigt.)')}
                                        </pre>
                                    </div>
                                    {Array.isArray(promptPreviewModal.mappedHistory) && promptPreviewModal.mappedHistory.length > 1 && (
                                        <div>
                                            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                                                {safeT(t, 'aiContextMessagesLbl', 'Mitgesendete Verlaufseinträge')} ({promptPreviewModal.mappedHistory.length})
                                            </div>
                                            <div className="space-y-2">
                                                {promptPreviewModal.mappedHistory.map((hm, hIdx) => (
                                                    <div key={hIdx} className="p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 border border-gray-200 dark:border-slate-700 text-xs">
                                                        <span className="font-mono font-bold uppercase text-[10px] text-blue-600 dark:text-blue-400 mr-2">{hm.role}</span>
                                                        <span className="text-slate-700 dark:text-slate-300 font-mono break-all">
                                                            {String(hm.content || '').length > 350 ? `${String(hm.content).slice(0, 350)}…` : hm.content}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <pre className="p-3.5 rounded-xl bg-slate-950 text-slate-100 text-xs font-mono whitespace-pre-wrap break-words border border-slate-800 leading-relaxed">
                                    {promptPreviewModal.systemPrompt || ''}
                                </pre>
                            )}
                        </div>

                        <div className="px-5 py-3 border-t border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/50 flex justify-end gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={() => setPromptPreviewModal(null)}
                                className="px-4 py-1.5 rounded-xl bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                            >
                                {safeT(t, 'btnClose', 'Schliessen')}
                            </button>
                            {promptPreviewModal.mode === 'draft' && promptPreviewModal.rawPrompt && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        const toSend = promptPreviewModal.rawPrompt;
                                        setPromptPreviewModal(null);
                                        executePrompt(toSend);
                                    }}
                                    className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                    <Icon name="Send" size={13} />
                                    <span>{safeT(t, 'aiSendNowBtn', 'Jetzt absenden')}</span>
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL: ALS PLUGIN SPEICHERN */}
            {pluginModal && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[250] p-4">
                    <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-md border border-gray-200 dark:border-slate-700 overflow-hidden">
                        <div className="p-5 border-b border-gray-100 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/40 flex justify-between items-center">
                            <h3 className="font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                                <Icon name="FolderPlus" className="text-blue-500" />
                                {safeT(t, 'aiModalSavePluginTitle', 'Report als Plugin speichern')}
                            </h3>
                            <button onClick={() => setPluginModal(null)} className="text-gray-400 hover:text-slate-800 dark:hover:text-white cursor-pointer">
                                <Icon name="X" size={18} />
                            </button>
                        </div>

                        <div className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">
                                    {safeT(t, 'colReportName', 'Name des Reports (im Menü)')}
                                </label>
                                <input
                                    type="text"
                                    value={pluginTitle}
                                    onChange={e => setPluginTitle(e.target.value)}
                                    onKeyDown={e => { if (e.key === 'Enter') handleConfirmSavePlugin(); if (e.key === 'Escape') setPluginModal(null); }}
                                    placeholder={safeT(t, 'aiPluginTitlePlaceholder', 'z.B. Vorsorge & Rentenanalyse')}
                                    className="w-full p-3 border border-gray-300 dark:border-slate-700 rounded-xl bg-gray-50 dark:bg-slate-800 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium"
                                    autoFocus
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">
                                    {safeT(t, 'aiPluginCategoryLabel', 'Menü-Kategorie (z.B. Vorsorge, Vermögen)')}
                                </label>
                                <div className="space-y-2">
                                    <input
                                        type="text"
                                        value={pluginCategory}
                                        onChange={e => setPluginCategory(e.target.value)}
                                        placeholder={safeT(t, 'aiPluginCategoryPlaceholder', 'Kategorie eingeben...')}
                                        className="w-full p-3 border border-gray-300 dark:border-slate-700 rounded-xl bg-gray-50 dark:bg-slate-800 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium"
                                    />
                                    <div className="flex flex-wrap gap-1.5 pt-1">
                                        {existingCategories.map((c, i) => (
                                            <button
                                                key={i}
                                                type="button"
                                                onClick={() => setPluginCategory(c)}
                                                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${pluginCategory === c ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-slate-700'}`}
                                            >
                                                {c}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="p-4 border-t border-gray-100 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/40 flex justify-end gap-3">
                            <button onClick={() => setPluginModal(null)} className="px-4 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 text-gray-700 dark:text-gray-200 rounded-xl text-xs font-bold cursor-pointer">
                                {safeT(t, 'btnCancel', 'Abbrechen')}
                            </button>
                            <button onClick={handleConfirmSavePlugin} className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md transition-colors cursor-pointer">
                                {safeT(t, 'aiSaveAsPluginBtn', 'Als Plugin speichern')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

if (typeof window !== 'undefined') {
    window.AiDashboard = AiDashboard;
}
module.exports = AiDashboard;
