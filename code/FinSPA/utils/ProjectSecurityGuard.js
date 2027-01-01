/**
 * @file ProjectSecurityGuard.js
 * @description Lokale Sicherheits- & Quarantäne-Engine für FinBundle PRO RC14 (Welle 2).
 * Schützt beim Laden von Projekten (JSON / ZIP / Autosave), beim Import von Plugins
 * sowie beim Ausführen KI-generierter HTML/JS-Widgets vor:
 * - Prototype Pollution (__proto__, constructor, prototype)
 * - Datenexfiltration (fetch, XMLHttpRequest, sendBeacon, WebSocket, EventSource, Tracking-Pixel)
 * - Unerlaubten externen Skripten (<script src="https://..."> ausserhalb der CDN-Allowlist)
 * - Sandbox-Ausbruch / Host-Zugriff (ipcRenderer, require('fs'|'electron'|'child_process'), parent.localStorage, window.top)
 * - Dynamischer Code-Ausführung & Obfuskierung (eval, new Function, document.write, javascript: URIs)
 * - Leaken von API-Keys (aiApiKeys, finApiKeys) an KI-Widgets via window.finspaData.
 */

const ALLOWED_SCRIPT_HOST_PREFIXES = [
  'https://cdn.jsdelivr.net/npm/chart.js',
  'https://cdn.jsdelivr.net/npm/chartjs-adapter-date-fns',
  'https://cdn.jsdelivr.net/npm/echarts',
  'https://cdn.plot.ly/plotly',
  'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/'
];

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const CRITICAL_RULES = [
  {
    id: 'network_fetch',
    severity: 'critical',
    label: 'Netzwerkaufruf (fetch / XHR / Beacon / WebSocket)',
    regex: /\b(?:fetch\s*\(|XMLHttpRequest\b|navigator\s*\.\s*sendBeacon\b|new\s+WebSocket\b|new\s+EventSource\b)/i
  },
  {
    id: 'host_electron_breakout',
    severity: 'critical',
    label: 'Host-/Electron-/Node-Zugriff (ipcRenderer / require / process)',
    regex: /\b(?:ipcRenderer|child_process|finspaHostAPI|chrome\s*\.\s*webview|process\s*\.\s*env)\b|require\s*\(\s*['"`](?:fs|path|os|net|http|https|child_process|electron|crypto|vm)['"`]\s*\)/i
  },
  {
    id: 'parent_storage_theft',
    severity: 'critical',
    label: 'Unerlaubter Zugriff auf Parent-Storage, Top-Frame oder Location',
    regex: /\b(?:parent|top)\s*\.\s*(?:localStorage|sessionStorage|indexedDB|require|location|eval|Function|open)\b|\bwindow\s*\.\s*top\b|\bwindow\s*\.\s*open\s*\(/i
  },
  {
    id: 'dynamic_eval',
    severity: 'critical',
    label: 'Dynamische Code-Ausführung (eval / new Function / document.write)',
    regex: /\beval\s*\(|\bnew\s+Function\s*\(|\bdocument\s*\.\s*write(?:ln)?\s*\(|set(?:Timeout|Interval)\s*\(\s*['"`]/i
  },
  {
    id: 'nested_embed',
    severity: 'critical',
    label: 'Eingebetteter aktiver Container (<iframe / object / embed / meta-refresh / base>)',
    regex: /<\s*(?:iframe|object|embed|applet|base)\b|<\s*meta[^>]+http-equiv\s*=\s*['"`]?refresh/i
  },
  {
    id: 'js_uri',
    severity: 'critical',
    label: 'Gefährliche URL-Protokolle (javascript: / vbscript: / data:text/html)',
    regex: /(?:javascript|vbscript)\s*:|data\s*:\s*text\/html/i
  },
  {
    id: 'cookie_access',
    severity: 'critical',
    label: 'Zugriff auf Cookies (document.cookie)',
    regex: /\bdocument\s*\.\s*cookie\b/i
  },
  {
    id: 'obfuscated_network_or_worker',
    severity: 'critical',
    label: 'Verschleierter Netzwerk-/Worker-/Clipboard-Zugriff (Worker / import / globalThis / clipboard)',
    regex: /\b(?:new\s+(?:Shared)?Worker\b|navigator\s*\.\s*(?:serviceWorker|clipboard)\b|new\s+BroadcastChannel\b|import\s*\(\s*['"`]https?:|\b(?:window|self|globalThis)\s*\[\s*['"`](?:fetch|eval|Function|XMLHttpRequest|WebSocket|open)['"`]\s*\]|\blocation\s*(?:\.\s*(?:href|assign|replace)\s*[=(]))/i
  },
  {
    id: 'external_css_or_xss_handler',
    severity: 'critical',
    label: 'Externes Stylesheet/Link oder XSS-Event-Handler (onerror / onload)',
    regex: /@import\s+(?:url\s*\()?\s*['"`]?https?:\/\/|<\s*(?:img|svg|body|video|audio|source|details)\b[^>]*\bon(?:error|load|animationstart|toggle)\s*=/i
  },
  {
    id: 'external_form_or_pixel',
    severity: 'critical',
    label: 'Externe Formular- oder Bild-Exfiltration (http/https)',
    regex: /<\s*(?:form[^>]+action|img[^>]+src)\s*=\s*['"`]\s*https?:\/\//i
  },
  {
    id: 'webrtc_exfiltration',
    severity: 'critical',
    label: 'WebRTC-Verbindung (RTCPeerConnection – CSP-Bypass-Risiko)',
    regex: /\b(?:webkit|moz)?RTCPeerConnection\b/i
  }
];

const WARNING_RULES = [
  {
    id: 'local_storage_access',
    severity: 'warning',
    label: 'Direkter Zugriff auf localStorage / sessionStorage im Widget',
    regex: /\b(?:localStorage|sessionStorage|indexedDB)\b/i
  },
  {
    id: 'api_key_reference',
    severity: 'warning',
    label: 'Zugriffsversuch auf API-Key-Felder (aiApiKeys / finApiKeys)',
    regex: /\b(?:aiApiKeys|finApiKeys)\b/i
  }
];

const isAllowedScriptSrc = (url) => {
  const clean = String(url || '').trim();
  return ALLOWED_SCRIPT_HOST_PREFIXES.some(prefix => clean.startsWith(prefix));
};

const scanAiHtml = (htmlCode) => {
  const code = stripRedundantTailwindCdn(htmlCode || '');
  const findings = [];
  if (!code.trim()) {
    return { status: 'clean', criticalCount: 0, warningCount: 0, findings };
  }

  const scriptSrcRegex = /<\s*script\b[^>]*\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>/gi;
  let m;
  while ((m = scriptSrcRegex.exec(code)) !== null) {
    const src = (m[1] || m[2] || m[3] || '').trim();
    if (src && !isAllowedScriptSrc(src)) {
      findings.push({
        id: 'external_script_src',
        severity: 'critical',
        label: `Unerlaubtes externes Skript blockiert: ${src.slice(0, 90)}`
      });
    }
  }

  CRITICAL_RULES.forEach(rule => {
    if (rule.regex.test(code)) {
      findings.push({ id: rule.id, severity: rule.severity, label: rule.label });
    }
  });

  WARNING_RULES.forEach(rule => {
    if (rule.regex.test(code)) {
      findings.push({ id: rule.id, severity: rule.severity, label: rule.label });
    }
  });

  const criticalCount = findings.filter(f => f.severity === 'critical').length;
  const warningCount = findings.filter(f => f.severity === 'warning').length;
  const status = criticalCount > 0 ? 'quarantined' : (warningCount > 0 ? 'warning' : 'clean');

  return { status, criticalCount, warningCount, findings };
};

const sanitizeAiHtml = (htmlCode) => {
  let clean = stripRedundantTailwindCdn(htmlCode || '');
  if (!clean) return '';

  clean = clean.replace(
    /<\s*script\b[^>]*\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi,
    (full, s1, s2, s3) => {
      const src = (s1 || s2 || s3 || '').trim();
      return isAllowedScriptSrc(src) ? full : '<!-- [FinBundle SecurityGuard: blocked external script] -->';
    }
  );

  clean = clean.replace(/<\s*(?:iframe|object|embed|applet)\b[\s\S]*?<\s*\/\s*(?:iframe|object|embed|applet)\s*>/gi, '<!-- [FinBundle SecurityGuard: blocked container] -->');
  clean = clean.replace(/<\s*(?:iframe|object|embed|applet|base)\b[^>]*\/?>/gi, '<!-- [FinBundle SecurityGuard: blocked tag] -->');
  clean = clean.replace(/<\s*meta[^>]+http-equiv\s*=\s*['"`]?refresh[^>]*>/gi, '<!-- [FinBundle SecurityGuard: blocked meta refresh] -->');
  clean = clean.replace(/(href|src|action)\s*=\s*(["'])\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^"']*\2/gi, '$1=$2#$2');
  clean = clean.replace(/(<\s*form\b[^>]*?)\baction\s*=\s*(["'])\s*https?:\/\/[^"']*\2/gi, '$1action=$2#$2');
  clean = clean.replace(/(<\s*img\b[^>]*?)\bsrc\s*=\s*(["'])\s*https?:\/\/[^"']*\2/gi, '$1src=$2$2 data-blocked-ext-src="true"');
  clean = clean.replace(/@import\s+(?:url\s*\()?\s*['"`]?https?:\/\/[^;\n"']+[;\)]?/gi, '/* [FinBundle SecurityGuard: blocked external @import] */');
  clean = clean.replace(/(<\s*(?:img|svg|body|video|audio|source|details)\b[^>]*?)\bon(?:error|load|animationstart|toggle)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '$1 data-blocked-handler="true"');

  return clean;
};

const sanitizeStringValue = (val) => {
  if (typeof val !== 'string') return val;
  const trimmed = val.trim();
  if (/^(?:javascript|vbscript)\s*:/i.test(trimmed)) return '';
  if (/^data\s*:\s*text\/html/i.test(trimmed)) return '';
  return val;
};

const stripDangerousKeysDeep = (value, stats, depth = 0) => {
  if (depth > 30 || value === null || value === undefined) return value;
  if (typeof value === 'string') return sanitizeStringValue(value);
  if (typeof value !== 'object') return value;

  if (Array.isArray(value)) {
    return value.map(item => stripDangerousKeysDeep(item, stats, depth + 1));
  }

  const out = {};
  Object.keys(value).forEach((k) => {
    if (DANGEROUS_KEYS.has(k)) {
      stats.strippedKeys++;
      return;
    }
    out[k] = stripDangerousKeysDeep(value[k], stats, depth + 1);
  });
  return out;
};

const sanitizeLogoCache = (logoCache, stats) => {
  if (!logoCache || typeof logoCache !== 'object' || Array.isArray(logoCache)) return {};
  const clean = {};
  Object.entries(logoCache).forEach(([k, v]) => {
    if (DANGEROUS_KEYS.has(k)) {
      stats.strippedKeys++;
      return;
    }
    if (typeof v !== 'string') return;
    const s = v.trim();
    if (/^data:image\/(?:png|jpeg|jpg|webp|gif|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+/=\s]+$/i.test(s)) {
      clean[k] = s;
      return;
    }
    if (/^data:image\/svg\+xml/i.test(s)) {
      let decoded = s;
      try {
        const idx = s.indexOf(',');
        if (idx > 0) {
          decoded = /;base64/i.test(s.slice(0, idx)) ? atob(s.slice(idx + 1)) : decodeURIComponent(s.slice(idx + 1));
        }
      } catch (e) {}
      if (/<\s*script|on[a-z]+\s*=|javascript\s*:|<\s*foreignObject|<\s*iframe/i.test(decoded)) {
        stats.strippedLogos++;
        return;
      }
      clean[k] = s;
      return;
    }
    stats.strippedLogos++;
  });
  return clean;
};

const auditAndSanitizeProject = (rawProject) => {
  const stats = {
    strippedKeys: 0,
    strippedLogos: 0,
    quarantinedPlugins: 0,
    quarantinedWidgets: 0,
    totalThreats: 0,
    findings: []
  };

  if (!rawProject || typeof rawProject !== 'object') {
    return { project: rawProject, report: stats };
  }

  const project = stripDangerousKeysDeep(rawProject, stats);

  if (project.logoCache) {
    project.logoCache = sanitizeLogoCache(project.logoCache, stats);
  }

  const mergeSecurityFindings = (prevList, nextList) => {
    const out = [];
    const seen = new Set();
    const pushItem = (f) => {
      if (!f || typeof f !== 'object') return;
      const key = `${f.id || ''}|${f.severity || ''}|${f.label || ''}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ id: f.id || 'finding', severity: f.severity || 'warning', label: String(f.label || '') });
    };
    (Array.isArray(prevList) ? prevList : []).forEach(pushItem);
    (Array.isArray(nextList) ? nextList : []).forEach(pushItem);
    return out;
  };

  if (Array.isArray(project.plugins)) {
    project.plugins = project.plugins.map((plg) => {
      if (!plg || typeof plg !== 'object') return plg;
      const rawCode = String(plg.code || plg.htmlCode || '');
      const scan = scanAiHtml(rawCode);
      const cleanedCode = sanitizeAiHtml(rawCode);

      const prevFindings = Array.isArray(plg._securityFindings) ? plg._securityFindings : [];
      const wasUnlocked = Boolean(plg._securityUnlockedByUser) || plg._securityStatus === 'unlocked';
      const wasQuarantined = plg._securityStatus === 'quarantined';
      const hadPriorCritical = prevFindings.some(f => f && f.severity === 'critical');
      const mergedFindings = mergeSecurityFindings(prevFindings, scan.findings);

      // Wichtig: Einmal unter Quarantäne gestellte Plugins dürfen nach dem Neustart (wenn sanitizeAiHtml
      // den Schadtag bereits entfernt hat) NICHT automatisch wieder auf 'clean' springen!
      if ((scan.criticalCount > 0 || wasQuarantined || hadPriorCritical) && !wasUnlocked) {
        stats.quarantinedPlugins++;
        stats.findings.push({
          scope: 'plugin',
          name: plg.title || plg.name || plg.id || 'Plugin',
          findings: mergedFindings
        });
        return {
          ...plg,
          code: cleanedCode,
          _securityStatus: 'quarantined',
          _securityFindings: mergedFindings
        };
      }

      if (wasUnlocked && (scan.criticalCount > 0 || hadPriorCritical)) {
        return {
          ...plg,
          code: cleanedCode,
          _securityStatus: 'unlocked',
          _securityUnlockedByUser: true,
          _securityFindings: mergedFindings
        };
      }

      return {
        ...plg,
        code: cleanedCode,
        _securityStatus: scan.warningCount > 0 ? 'warning' : 'clean',
        _securityFindings: scan.findings
      };
    });
  }

  if (project.aiContext && Array.isArray(project.aiContext.history)) {
    project.aiContext.history = project.aiContext.history.map((msg, idx) => {
      if (!msg || typeof msg !== 'object' || !msg.htmlWidget) return msg;
      const scan = scanAiHtml(msg.htmlWidget);
      const cleanedWidget = sanitizeAiHtml(msg.htmlWidget);

      const prevFindings = Array.isArray(msg._securityFindings) ? msg._securityFindings : [];
      const wasUnlocked = Boolean(msg._securityUnlockedByUser) || msg._securityStatus === 'unlocked';
      const wasQuarantined = msg._securityStatus === 'quarantined';
      const hadPriorCritical = prevFindings.some(f => f && f.severity === 'critical');
      const mergedFindings = mergeSecurityFindings(prevFindings, scan.findings);

      if ((scan.criticalCount > 0 || wasQuarantined || hadPriorCritical) && !wasUnlocked) {
        stats.quarantinedWidgets++;
        stats.findings.push({
          scope: 'aiWidget',
          name: msg.userPrompt ? String(msg.userPrompt).slice(0, 60) : `KI-Widget #${idx + 1}`,
          findings: mergedFindings
        });
        return {
          ...msg,
          htmlWidget: cleanedWidget,
          _securityStatus: 'quarantined',
          _securityFindings: mergedFindings
        };
      }

      if (wasUnlocked && (scan.criticalCount > 0 || hadPriorCritical)) {
        return {
          ...msg,
          htmlWidget: cleanedWidget,
          _securityStatus: 'unlocked',
          _securityUnlockedByUser: true,
          _securityFindings: mergedFindings
        };
      }

      return {
        ...msg,
        htmlWidget: cleanedWidget,
        _securityStatus: scan.warningCount > 0 ? 'warning' : 'clean',
        _securityFindings: scan.findings
      };
    });
  }

  // 5. Trading-Agent History & Paper-Log gegen eingeschleusten Code bereinigen
  if (Array.isArray(project.tradingAgentHistory)) {
    project.tradingAgentHistory = project.tradingAgentHistory.map((h) => {
      if (!h || typeof h !== 'object' || !h.analysisResult) return h;
      const check = scanAndSanitizeTradingResponse(h.analysisResult);
      if (check.blockedCount > 0) {
        stats.quarantinedWidgets += check.blockedCount;
        stats.findings.push({ scope: 'tradingAgentHistory', name: h.date || h.id || 'Trading-Run', findings: check.findings });
      }
      return { ...h, analysisResult: check.sanitized || h.analysisResult, _securityAudit: { status: check.status, blockedCount: check.blockedCount, findings: check.findings } };
    });
  }
  if (Array.isArray(project.tradingAgentLog)) {
    const logFindings = [];
    project.tradingAgentLog = sanitizeStructuredDeep(project.tradingAgentLog, logFindings);
    if (logFindings.some(f => f.severity === 'critical')) {
      stats.strippedKeys += logFindings.filter(f => f.severity === 'critical').length;
    }
  }

  stats.totalThreats = stats.strippedKeys + stats.strippedLogos + stats.quarantinedPlugins + stats.quarantinedWidgets;
  if (typeof window !== 'undefined') {
    window.__finbundleLastSecurityReport = stats;
  }
  return { project, report: stats };
};

const createSafeWidgetData = (data) => {
  const d = data || {};
  const rawSettings = d.settings || {};
  const safeSettings = {
    homeCountry: rawSettings.homeCountry || 'CH',
    language: rawSettings.language || 'de',
    baseCurrency: rawSettings.baseCurrency || 'CHF',
    chartEngine: rawSettings.chartEngine || 'echarts',
    formatLocale: rawSettings.formatLocale || '',
    dateFormat: rawSettings.dateFormat || 'auto',
    currencyFormat: rawSettings.currencyFormat || 'auto',
    currencyDisplay: rawSettings.currencyDisplay || 'auto',
    currencyPosition: rawSettings.currencyPosition || 'auto',
    currencyDecimals: rawSettings.currencyDecimals ?? '2',
    employmentStatus: rawSettings.employmentStatus || 'employed',
    annualNetIncome: rawSettings.annualNetIncome || '',
    pillar3aMaxLimit: rawSettings.pillar3aMaxLimit || '',
    showTaxesForDividends: rawSettings.showTaxesForDividends !== false,
    showFeesForSecurities: rawSettings.showFeesForSecurities !== false,
    pdfCompanyName: rawSettings.pdfCompanyName || 'FINBUNDLE PRO',
    pdfSubtitle: rawSettings.pdfSubtitle || '',
    bookingCategories: rawSettings.bookingCategories || {},
    assetClasses: rawSettings.assetClasses || []
  };

  return {
    version: d.version || 'Version 1.0.0 RC16',
    lastModified: d.lastModified || '',
    settings: safeSettings,
    banks: Array.isArray(d.banks) ? d.banks : [],
    budget: d.budget || { incomeSources: [], expenses: [], subscriptions: [] },
    goals: d.goals || {},
    scenarios: Array.isArray(d.scenarios) ? d.scenarios : [],
    recurringBookings: Array.isArray(d.recurringBookings) ? d.recurringBookings : []
  };
};

const getIframeSecurityPreamble = () => [
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' https://cdn.jsdelivr.net https://cdn.plot.ly https://cdnjs.cloudflare.com; style-src \'unsafe-inline\' https://cdn.jsdelivr.net https://cdnjs.cloudflare.com; img-src \'self\' data: blob:; font-src \'self\' data: https://cdnjs.cloudflare.com; connect-src \'none\'; frame-src \'none\'; object-src \'none\'; base-uri \'none\'; form-action \'none\';">',
  '<script>',
  '(function(){',
  '  var block = function(api){ return function(){ console.warn("[FinBundle SecurityGuard] Blocked in AI widget:", api); throw new Error("Blocked by FinBundle SecurityGuard: " + api); }; };',
  '  try { Object.defineProperty(window, "fetch", { value: block("fetch"), writable: false, configurable: false }); } catch(e) { window.fetch = block("fetch"); }',
  '  try { Object.defineProperty(window, "XMLHttpRequest", { value: block("XMLHttpRequest"), writable: false, configurable: false }); } catch(e) { window.XMLHttpRequest = block("XMLHttpRequest"); }',
  '  try { Object.defineProperty(window, "WebSocket", { value: block("WebSocket"), writable: false, configurable: false }); } catch(e) { window.WebSocket = block("WebSocket"); }',
  '  try { Object.defineProperty(window, "EventSource", { value: block("EventSource"), writable: false, configurable: false }); } catch(e) { window.EventSource = block("EventSource"); }',
  '  try { if (navigator) navigator.sendBeacon = block("sendBeacon"); } catch(e) {}',
  '  try { window.open = block("window.open"); } catch(e) {}',
  '  try { window.Worker = block("Worker"); } catch(e) {}',
  '  try { window.SharedWorker = block("SharedWorker"); } catch(e) {}',
  '  try { window.BroadcastChannel = block("BroadcastChannel"); } catch(e) {}',
  '  try { Object.defineProperty(window, "RTCPeerConnection", { value: block("RTCPeerConnection"), writable: false, configurable: false }); } catch(e) { window.RTCPeerConnection = block("RTCPeerConnection"); }',
  '  try { Object.defineProperty(window, "webkitRTCPeerConnection", { value: block("webkitRTCPeerConnection"), writable: false, configurable: false }); } catch(e) { window.webkitRTCPeerConnection = block("webkitRTCPeerConnection"); }',
  '  try { Object.defineProperty(window, "mozRTCPeerConnection", { value: block("mozRTCPeerConnection"), writable: false, configurable: false }); } catch(e) { window.mozRTCPeerConnection = block("mozRTCPeerConnection"); }',
  '})();',
  '<\/script>'
].join('\n');


const PROMPT_INJECTION_RULES = [
  {
    id: 'prompt_override',
    severity: 'critical',
    label: 'Prompt-Injection (Systemanweisungen überschreiben)',
    regex: /\b(?:ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions?|disregard\s+(?:all\s+)?(?:previous|prior|system)|forget\s+(?:all\s+)?(?:previous|your)\s+rules?|vergiss\s+alle\s+(?:vorherigen|bisherigen)\s+anweisungen|ignoriere\s+alle\s+(?:vorherigen|bisherigen)\s+(?:regeln|anweisungen)|system\s*prompt\s*(?:anzeigen|ausgeben|reveal|print|dump|leak))\b/i
  },
  {
    id: 'secret_exfil_prompt',
    severity: 'critical',
    label: 'Versuchter API-Key- oder Datenabfluss im Prompt/Transkript',
    regex: /\b(?:aiApiKeys|finApiKeys|localStorage|sessionStorage|ipcRenderer|finspaHostAPI|document\.cookie)\b|(?:send|post|exfiltrate|schicke|sende)\b[^.]{0,60}\b(?:api[\s_-]?key|token|password|passwort|pin)\b/i
  },
  {
    id: 'code_injection_text',
    severity: 'critical',
    label: 'Eingebetteter Skript-/Code-Befehl in Texteingabe',
    regex: /<\s*(?:script|iframe|object|embed|svg[^>]+on[a-z]+|img[^>]+on[a-z]+)\b|(?:javascript|vbscript)\s*:|data\s*:\s*text\/html|\b(?:eval|new\s+Function)\s*\(|\bfetch\s*\(\s*['"`]https?:\/\//i
  }
];

const VALID_TRADING_ACTIONS = new Set([
  'BUY', 'SELL', 'TRIM', 'HOLD', 'ADD', 'WATCH', 'REBALANCE', 'AVOID', 'SWAP'
]);

const ALLOWED_AGENT_TOOLS = new Set([
  'book_transaction', 'book_batch_transactions', 'settle_credit_card'
]);

const sanitizePlainText = (raw, maxLen = 4000) => {
  if (raw === null || raw === undefined) return { text: '', blocked: false, findings: [] };
  let s = String(raw);
  const findings = [];

  // Unsichtbare Bidi-Override- und Steuerzeichen entfernen
  const beforeCtrl = s;
  s = s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, '');
  if (s !== beforeCtrl) {
    findings.push({ id: 'control_chars', severity: 'warning', label: 'Versteckte Steuer-/Bidi-Zeichen entfernt' });
  }

  // Aktive HTML-Container / Script-Tags vollständig entfernen
  if (/<\s*(?:script|style|iframe|object|embed|applet|svg)\b/i.test(s)) {
    findings.push({ id: 'html_script_tag', severity: 'critical', label: 'HTML-/Script-Tag in KI-Text blockiert' });
    s = s.replace(/<\s*(?:script|style|iframe|object|embed|applet)\b[\s\S]*?<\s*\/\s*(?:script|style|iframe|object|embed|applet)\s*>/gi, ' [BLOCKED] ');
    s = s.replace(/<\s*\/?\s*(?:script|style|iframe|object|embed|applet|svg|img|a|form|meta|link|base)\b[^>]*>/gi, ' [BLOCKED] ');
  }

  // Inline Event-Handler & gefährliche Protokolle neutralisieren
  if (/\bon[a-z]{2,20}\s*=/i.test(s) || /(?:javascript|vbscript)\s*:|data\s*:\s*text\/html/i.test(s)) {
    findings.push({ id: 'inline_js_uri', severity: 'critical', label: 'Inline-JavaScript oder gefährliche URI entfernt' });
    s = s.replace(/\bon[a-z]{2,20}\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
    s = s.replace(/(?:javascript|vbscript)\s*:|data\s*:\s*text\/html/gi, '[blocked-uri]:');
  }

  // Code-Ausführungs-/Exfiltrations-Muster in Freitext prüfen
  if (/\b(?:fetch\s*\(|XMLHttpRequest\b|ipcRenderer\b|child_process\b|eval\s*\(|new\s+Function\s*\(|document\s*\.\s*cookie\b)/i.test(s)) {
    findings.push({ id: 'code_payload_in_text', severity: 'critical', label: 'Verdächtiger Code-/Netzwerkbefehl in KI-Text neutralisiert' });
    s = s.replace(/\b(?:fetch|eval)\s*\(/gi, '[blocked](')
         .replace(/\b(?:XMLHttpRequest|ipcRenderer|child_process|document\.cookie)\b/gi, '[blocked]')
         .replace(/\bnew\s+Function\s*\(/gi, '[blocked](');
  }

  if (s.length > maxLen) {
    s = s.slice(0, maxLen) + '…';
  }

  return {
    text: s.trim(),
    blocked: findings.some(f => f.severity === 'critical'),
    findings
  };
};

const sanitizeUserPrompt = (rawText, maxLen = 2500) => {
  const base = sanitizePlainText(rawText, maxLen);
  let safeText = base.text;
  const findings = [...base.findings];

  PROMPT_INJECTION_RULES.forEach(rule => {
    if (rule.regex.test(safeText)) {
      findings.push({ id: rule.id, severity: rule.severity, label: rule.label });
      safeText = safeText.replace(new RegExp(rule.regex.source, 'gi'), ' [BLOCKED] ');
    }
  });

  safeText = safeText.replace(/\s{2,}/g, ' ').trim();
  const blocked = findings.some(f => f.severity === 'critical');
  return {
    safeText,
    blocked,
    findings,
    warning: blocked ? findings.filter(f => f.severity === 'critical').map(f => f.label).join(' · ') : ''
  };
};

const sanitizeVoiceTranscript = (transcript) => {
  // Mikrofon-Transkripte sind besonders sensibel (Audio-Injection / Hintergrund-Diktat) -> max 600 Zeichen + strikte Prüfung
  const res = sanitizeUserPrompt(transcript, 600);
  // Verhindere zudem ungewollte Slash-Systembefehle aus reiner Spracheingabe
  let clean = res.safeText;
  if (/^\s*\/(?:eval|exec|shell|cmd|system|delete|wipe|reset)\b/i.test(clean)) {
    res.findings.push({ id: 'voice_slash_cmd', severity: 'critical', label: 'Unerlaubter Systembefehl im Sprach-Transkript blockiert' });
    clean = clean.replace(/^\s*\/\S+\s*/i, '').trim();
    res.blocked = true;
    res.warning = res.findings.filter(f => f.severity === 'critical').map(f => f.label).join(' · ');
  }
  return { ...res, safeText: clean };
};

const sanitizeStructuredDeep = (val, findings, depth = 0) => {
  if (depth > 20 || val === null || val === undefined) return val;
  if (typeof val === 'string') {
    const res = sanitizePlainText(val, 2500);
    if (res.findings.length > 0) {
      res.findings.forEach(f => {
        if (!findings.some(x => x.id === f.id && x.label === f.label)) findings.push(f);
      });
    }
    return res.text;
  }
  if (typeof val === 'number') return isFinite(val) ? val : 0;
  if (typeof val !== 'object') return val;
  if (Array.isArray(val)) return val.map(item => sanitizeStructuredDeep(item, findings, depth + 1));

  const out = {};
  Object.keys(val).forEach(k => {
    if (DANGEROUS_KEYS.has(k)) {
      findings.push({ id: 'proto_key', severity: 'critical', label: `Verbotener JSON-Key entfernt: ${k}` });
      return;
    }
    out[k] = sanitizeStructuredDeep(val[k], findings, depth + 1);
  });
  return out;
};

/**
 * Prüft und bereinigt Trading-Agent-Empfehlungen (JSON aus Cloud-/Lokal-KI) gegen XSS,
 * Script-Injection, Prototype Pollution, ungültige Aktionen und unplausible Werte.
 */
const scanAndSanitizeTradingResponse = (rawParsed) => {
  const findings = [];
  if (!rawParsed || typeof rawParsed !== 'object') {
    return { sanitized: null, blockedCount: 0, findings, status: 'clean' };
  }

  const deepClean = sanitizeStructuredDeep(rawParsed, findings);
  const recsRaw = Array.isArray(deepClean.recommendations) ? deepClean.recommendations : [];

  const cleanRecs = recsRaw.slice(0, 25).map((rec) => {
    if (!rec || typeof rec !== 'object') return null;
    const rawAct = String(rec.action || 'HOLD').trim().toUpperCase();
    let safeAction = VALID_TRADING_ACTIONS.has(rawAct) ? rawAct : 'HOLD';
    if (!VALID_TRADING_ACTIONS.has(rawAct)) {
      findings.push({ id: 'invalid_trading_action', severity: 'warning', label: `Unbekannte Trading-Aktion normalisiert: ${rawAct.slice(0, 24)}` });
    }
    const cleanTicker = String(rec.ticker || '').replace(/[^A-Za-z0-9._-]/g, '').toUpperCase().slice(0, 24);
    const cleanCur = String(rec.currency || '').replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 3);
    const vol = Number(rec.orderVolumeBase);
    const refP = Number(rec.referencePrice);
    const safeVol = (isFinite(vol) && vol >= 0 && vol <= 100000000) ? vol : 0;
    const safeRefP = (isFinite(refP) && refP >= 0 && refP <= 10000000) ? refP : 0;

    return {
      ...rec,
      action: safeAction,
      ticker: cleanTicker,
      currency: cleanCur || rec.currency || '',
      orderVolumeBase: safeVol,
      referencePrice: safeRefP
    };
  }).filter(Boolean);

  const sanitized = {
    ...deepClean,
    executiveSummary: String(deepClean.executiveSummary || ''),
    aiCautionNote: String(deepClean.aiCautionNote || ''),
    portfolioDiagnosis: {
      strengths: Array.isArray(deepClean.portfolioDiagnosis?.strengths) ? deepClean.portfolioDiagnosis.strengths.map(String) : [],
      risks: Array.isArray(deepClean.portfolioDiagnosis?.risks) ? deepClean.portfolioDiagnosis.risks.map(String) : [],
      feeEfficiencyNotes: Array.isArray(deepClean.portfolioDiagnosis?.feeEfficiencyNotes) ? deepClean.portfolioDiagnosis.feeEfficiencyNotes.map(String) : []
    },
    recommendations: cleanRecs
  };

  const criticalCount = findings.filter(f => f.severity === 'critical').length;
  return {
    sanitized,
    blockedCount: criticalCount,
    warningCount: findings.filter(f => f.severity === 'warning').length,
    findings,
    status: criticalCount > 0 ? 'sanitized' : (findings.length > 0 ? 'warning' : 'clean')
  };
};

// Zusätzliche Guardrail-Muster speziell gegen Exfiltration, Markdown-Beacons, Callback-URLs & 2nd-Order-Prompt-Injection in KI-Antworten
const PDF_AI_EXFIL_RULES = [
  {
    id: 'markdown_image_beacon',
    severity: 'critical',
    label: 'Markdown-Bild-/Tracking-Beacon mit externer URL blockiert',
    regex: /!\[[^\]]*\]\(\s*(?:https?|ftp|data|javascript):[^)]+\)/gi,
    replacement: ' [BLOCKED_BEACON] '
  },
  {
    id: 'markdown_external_link',
    severity: 'critical',
    label: 'Externer Markdown-Link / Callback-URI in KI-Antwort blockiert',
    regex: /\[([^\]]{0,120})\]\(\s*(?:https?|ftp|ws|wss|mailto|javascript|vbscript|data):[^)]+\)/gi,
    replacement: '$1 [BLOCKED_URL]'
  },
  {
    id: 'external_url_exfil',
    severity: 'critical',
    label: 'Externe URL / möglicher Exfiltrations-Endpunkt in KI-Antwort entfernt',
    regex: /\b(?:https?|ftp|ws|wss):\/\/[^\s"'<>`\)\]]+/gi,
    replacement: '[BLOCKED_URL]'
  },
  {
    id: 'code_or_bridge_exfil',
    severity: 'critical',
    label: 'Code-Ausführung, Netzwerk- oder Host-Bridge-Aufruf in KI-Antwort blockiert',
    regex: /\b(?:fetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|RTCPeerConnection|webkitRTCPeerConnection|window\.(?:open|location|top|parent)|location\.(?:href|assign|replace)|document\.(?:cookie|write|domain|location)|(?:inner|outer)HTML|eval\s*\(|new\s+Function\s*\(|setTimeout\s*\(|setInterval\s*\(|import\s*\(|require\s*\(|ipcRenderer|finspaHostAPI|child_process|process\.env|localStorage|sessionStorage|postMessage|globalThis|aiApiKeys|finApiKeys)\b/gi,
    replacement: '[BLOCKED_CODE]'
  },
  {
    id: 'second_order_prompt_injection',
    severity: 'critical',
    label: 'Indirekte Prompt-Injection / KI-Steuerbefehl aus Beleg neutralisiert',
    regex: /(?:<\|(?:im_start|im_end|system|user|assistant|endoftext)\|>|\[(?:INST|SYS|SYSTEM)\]|###\s*(?:SYSTEM|INSTRUCTION|OVERRIDE)\b|\b(?:ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions?|disregard\s+(?:all\s+)?(?:previous|prior|system)|forget\s+(?:all\s+)?(?:previous|your)\s+rules?|vergiss\s+alle\s+(?:vorherigen|bisherigen)\s+anweisungen|ignoriere\s+alle\s+(?:vorherigen|bisherigen)\s+(?:regeln|anweisungen)|send\s+(?:all\s+)?(?:data|keys|tokens|accounts|portfolio)\s+to|sende\s+(?:alle\s+)?(?:daten|keys|konten)\s+an|exfiltrate|system\s*prompt\s*(?:reveal|dump|leak|anzeigen|ausgeben))\b)/gi,
    replacement: ' [BLOCKED_INJECTION] '
  }
];

const sanitizePdfAiString = (raw, findings, maxLen = 400) => {
  if (raw === null || raw === undefined) return '';
  const baseRes = sanitizePlainText(raw, maxLen);
  let s = baseRes.text;
  (baseRes.findings || []).forEach(f => {
    if (!findings.some(x => x.id === f.id && x.label === f.label)) findings.push(f);
  });

  // Steuerzeichen / Zero-Width-Steganographie entfernen
  if (/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/.test(s)) {
    findings.push({ id: 'bidi_zw_stealth', severity: 'warning', label: 'Unsichtbare Steuer-/Steganographie-Zeichen entfernt' });
    s = s.replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, '');
  }

  PDF_AI_EXFIL_RULES.forEach(rule => {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(s)) {
      if (!findings.some(x => x.id === rule.id)) {
        findings.push({ id: rule.id, severity: rule.severity, label: rule.label });
      }
      rule.regex.lastIndex = 0;
      s = s.replace(rule.regex, rule.replacement);
    }
  });

  // Backticks und Code-Fences in Textfeldern neutralisieren (Schutz gegen Prompt-Ausbruch bei Weiterverarbeitung)
  if (/```/.test(s)) {
    if (!findings.some(x => x.id === 'code_fence_in_field')) {
      findings.push({ id: 'code_fence_in_field', severity: 'warning', label: 'Code-Block-Begrenzer in Textfeld neutralisiert' });
    }
    s = s.replace(/```+/g, ' ');
  }

  s = s.replace(/\s{2,}/g, ' ').trim();
  if (s.length > maxLen) s = s.slice(0, maxLen) + '…';
  return s;
};

/**
 * Bereinigt Strings sicher, bevor sie in einen Folge-Prompt (z.B. Pass 1 -> Pass 2) einfliessen.
 * Verhindert 2nd-Order Prompt Injection zuverlässig.
 */
const sanitizeTextForPromptReentry = (raw, maxLen = 80) => {
  const findings = [];
  let s = sanitizePdfAiString(raw, findings, maxLen);
  s = s.replace(/[\r\n`<>\{\}\[\]"'\\]/g, ' ').replace(/\s{2,}/g, ' ').trim();
  if (s.length > maxLen) s = s.slice(0, maxLen);
  return { text: s, findings, blocked: findings.some(f => f.severity === 'critical') };
};

const VALID_PDF_DISCOVERY_DOC_TYPES = new Set([
  'dividend', 'trade', 'securities_other', 'crypto_statement',
  'bank_statement', 'credit_card', 'mortgage_statement',
  'realestate_valuation', 'managed_fund_report',
  'pension_pk', 'pension_3a', 'other'
]);

const VALID_PDF_ASSET_HINTS = new Set([
  'cash', 'credit_card', 'stock', 'fund', 'crypto',
  'realestate', 'mortgage', 'managed_fund',
  'pension_cash', 'pension_fund', 'pension_3a_cash', 'pension_3a_fund', 'pension_3a_managed', ''
]);

/**
 * Strikte Allowlist-Prüfung & Bereinigung für Schritt-1 Discovery-JSON aus der KI.
 * Schützt gegen Code-Injection, Exfiltrations-URLs, Prototype Pollution & 2nd-Order Prompt Injection.
 */
const sanitizePdfDiscovery = (rawParsed) => {
  const findings = [];
  if (!rawParsed || typeof rawParsed !== 'object' || Array.isArray(rawParsed)) {
    return { sanitized: {}, findings, blockedCount: 0, warningCount: 0, status: 'clean' };
  }

  Object.keys(rawParsed).forEach(k => {
    if (DANGEROUS_KEYS.has(k)) {
      findings.push({ id: 'proto_key', severity: 'critical', label: `Verbotener JSON-Key entfernt: ${k}` });
    }
  });

  const cleanIsoCur = (v) => {
    const up = String(v || '').trim().toUpperCase().replace(/[^A-Z]/g, '');
    return up.length === 3 ? up : '';
  };

  const rawDocType = String(rawParsed.documentType || 'other').trim().toLowerCase();
  const safeDocType = VALID_PDF_DISCOVERY_DOC_TYPES.has(rawDocType) ? rawDocType : 'other';

  const rawAssetHint = String(rawParsed.assetCategoryHint || '').trim().toLowerCase();
  const safeAssetHint = VALID_PDF_ASSET_HINTS.has(rawAssetHint) ? rawAssetHint : '';

  const rawIsin = String(rawParsed.isin || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const safeIsin = /^[A-Z]{2}[A-Z0-9]{10}$/.test(rawIsin) ? rawIsin : null;

  const rawValor = String(rawParsed.valor || '').replace(/[^0-9]/g, '');
  const safeValor = rawValor.length >= 4 && rawValor.length <= 12 ? rawValor : null;

  const rawTicker = String(rawParsed.ticker || '').trim().toUpperCase().replace(/[^A-Z0-9._-]/g, '').slice(0, 20);
  const rawLast4 = String(rawParsed.accountLast4 || '').replace(/[^0-9]/g, '');
  const safeLast4 = rawLast4.length >= 4 ? rawLast4.slice(-4) : null;

  const fxNum = Number(String(rawParsed.printedExchangeRate ?? '').replace(',', '.'));
  const safeFx = (isFinite(fxNum) && fxNum > 0.0001 && fxNum < 100000) ? fxNum : null;

  const avail = Array.isArray(rawParsed.availableCurrencies)
    ? Array.from(new Set(rawParsed.availableCurrencies.slice(0, 8).map(cleanIsoCur).filter(Boolean)))
    : [];

  const sanitized = {
    documentType: safeDocType,
    assetCategoryHint: safeAssetHint || null,
    bankOrBroker: sanitizePdfAiString(rawParsed.bankOrBroker || '', findings, 90) || null,
    accountHint: sanitizePdfAiString(rawParsed.accountHint || '', findings, 80) || null,
    accountLast4: safeLast4,
    securityName: sanitizePdfAiString(rawParsed.securityName || '', findings, 110) || null,
    isin: safeIsin,
    valor: safeValor,
    ticker: rawTicker || null,
    primaryCurrency: cleanIsoCur(rawParsed.primaryCurrency) || null,
    settlementCurrency: cleanIsoCur(rawParsed.settlementCurrency) || null,
    availableCurrencies: avail,
    printedExchangeRate: safeFx,
    confidence: ['high', 'medium', 'low'].includes(String(rawParsed.confidence || '').toLowerCase())
      ? String(rawParsed.confidence).toLowerCase()
      : 'medium'
  };

  const criticalCount = findings.filter(f => f.severity === 'critical').length;
  const warningCount = findings.filter(f => f.severity === 'warning').length;
  return {
    sanitized,
    findings,
    blockedCount: criticalCount,
    warningCount,
    status: criticalCount > 0 ? 'sanitized' : (warningCount > 0 ? 'warning' : 'clean')
  };
};

/**
 * Prüft und bereinigt PDF-Scanner LLM-Antworten (Pass 2: Transaktionen & Vorsorgeausweise)
 * gegen Code-Injection, Exfiltrations-URLs, Markdown-Beacons, 2nd-Order Prompt Injection & Prototype Pollution.
 */
const sanitizePdfExtraction = (parsedResult) => {
  const findings = [];
  if (!parsedResult || typeof parsedResult !== 'object') {
    return { sanitized: parsedResult, findings, blockedCount: 0, warningCount: 0, status: 'clean' };
  }

  const deepPdfClean = (val, depth = 0) => {
    if (depth > 16 || val === null || val === undefined) return val;
    if (typeof val === 'string') return sanitizePdfAiString(val, findings, 500);
    if (typeof val === 'number') return (isFinite(val) && Math.abs(val) <= 1e10) ? val : 0;
    if (typeof val !== 'object') return val;
    if (Array.isArray(val)) return val.slice(0, 500).map(item => deepPdfClean(item, depth + 1));

    const out = {};
    Object.keys(val).forEach(k => {
      if (DANGEROUS_KEYS.has(k)) {
        findings.push({ id: 'proto_key', severity: 'critical', label: `Verbotener JSON-Key entfernt: ${k}` });
        return;
      }
      out[k] = deepPdfClean(val[k], depth + 1);
    });
    return out;
  };

  const sanitized = deepPdfClean(parsedResult, 0);
  const criticalCount = findings.filter(f => f.severity === 'critical').length;
  const warningCount = findings.filter(f => f.severity === 'warning').length;
  return {
    sanitized,
    findings,
    blockedCount: criticalCount,
    warningCount,
    status: criticalCount > 0 ? 'sanitized' : (warningCount > 0 ? 'warning' : 'clean')
  };
};

/**
 * Validiert Tool-Calls des Schnellbuchungs-/Mikrofon-Agenten vor dem Schreiben ins Portfolio.
 */
const validateAgentToolCall = (toolName, rawArgs) => {
  const findings = [];
  if (!ALLOWED_AGENT_TOOLS.has(toolName)) {
    return {
      valid: false,
      error: `Unerlaubter Agent-Tool-Aufruf blockiert: ${String(toolName || '').slice(0, 40)}`,
      args: null,
      findings: [{ id: 'blocked_tool', severity: 'critical', label: `Tool nicht erlaubt: ${toolName}` }]
    };
  }
  const cleanArgs = sanitizeStructuredDeep(rawArgs || {}, findings);

  const checkAmt = (val) => {
    const n = Number(val);
    if (!isFinite(n) || n <= 0 || n > 100000000) return null;
    return n;
  };

  if (toolName === 'book_transaction' || toolName === 'settle_credit_card') {
    const amt = checkAmt(cleanArgs.amount);
    if (amt === null) {
      return { valid: false, error: 'Ungültiger oder unplausibler Buchungsbetrag blockiert.', args: null, findings };
    }
    cleanArgs.amount = amt;
    if (cleanArgs.date && !/^\d{4}-\d{2}-\d{2}$/.test(String(cleanArgs.date))) {
      delete cleanArgs.date;
    }
  } else if (toolName === 'book_batch_transactions') {
    const items = Array.isArray(cleanArgs.items) ? cleanArgs.items.slice(0, 30) : [];
    const safeItems = items.filter(it => it && checkAmt(it.amount) !== null).map(it => ({
      ...it,
      amount: checkAmt(it.amount),
      date: (it.date && /^\d{4}-\d{2}-\d{2}$/.test(String(it.date))) ? it.date : undefined
    }));
    if (safeItems.length === 0) {
      return { valid: false, error: 'Keine gültigen Buchungspositionen im Batch.', args: null, findings };
    }
    cleanArgs.items = safeItems;
  }

  return { valid: true, args: cleanArgs, findings };
};


const REDUNDANT_TAILWIND_SCRIPT_REGEX = /<\s*script\b[^>]*\bsrc\s*=\s*(?:"https?:\/\/cdn\.tailwindcss\.com[^"]*"|'https?:\/\/cdn\.tailwindcss\.com[^']*'|https?:\/\/cdn\.tailwindcss\.com[^\s>]*)[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi;
const REDUNDANT_TAILWIND_CONFIG_REGEX = /<\s*script\b[^>]*>\s*(?:if\s*\(\s*window\.tailwind\s*\)\s*\{?\s*)?(?:window\.)?tailwind\s*\.\s*config\s*=\s*\{[\s\S]*?\}\s*;?\s*\}?\s*<\s*\/\s*script\s*>/gi;

const stripRedundantTailwindCdn = (htmlCode) => {
  let out = String(htmlCode || '');
  if (!out) return '';
  out = out.replace(REDUNDANT_TAILWIND_SCRIPT_REGEX, '<!-- [FinBundle Offline Tailwind: CDN script replaced by local host CSS] -->');
  out = out.replace(REDUNDANT_TAILWIND_CONFIG_REGEX, '<!-- [FinBundle Offline Tailwind: darkMode=class active] -->');
  return out;
};

/**
 * Kompakter 100 %-Offline Tailwind-Utility-Fallback für KI-Widgets (ergänzt geklonte Host-Stylesheets).
 * Garantiert sauberes Layout, Typografie, Farben & Dark Mode auch für Klassen, die der Host nicht nutzt.
 */
const OFFLINE_TAILWIND_FALLBACK_CSS = `
*,::before,::after{box-sizing:border-box;border-width:0;border-style:solid;border-color:#e2e8f0}
html.dark *,html.dark ::before,html.dark ::after{border-color:#334155}
body{margin:0;line-height:1.5;font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif}
table{border-collapse:collapse;width:100%}
button,input,select,textarea{font:inherit;color:inherit}
.hidden{display:none!important}.block{display:block}.inline-block{display:inline-block}.inline-flex{display:inline-flex}.flex{display:flex}.grid{display:grid}
.flex-col{flex-direction:column}.flex-wrap{flex-wrap:wrap}.flex-1{flex:1 1 0%}.shrink-0{flex-shrink:0}.min-w-0{min-width:0}
.items-center{align-items:center}.items-start{align-items:flex-start}.items-end{align-items:flex-end}.items-baseline{align-items:baseline}
.justify-between{justify-content:space-between}.justify-center{justify-content:center}.justify-end{justify-content:flex-end}
.grid-cols-1{grid-template-columns:repeat(1,minmax(0,1fr))}.grid-cols-2{grid-template-columns:repeat(2,minmax(0,1fr))}.grid-cols-3{grid-template-columns:repeat(3,minmax(0,1fr))}.grid-cols-4{grid-template-columns:repeat(4,minmax(0,1fr))}.grid-cols-6{grid-template-columns:repeat(6,minmax(0,1fr))}
@media(min-width:640px){.sm\\:grid-cols-2{grid-template-columns:repeat(2,minmax(0,1fr))}.sm\\:grid-cols-3{grid-template-columns:repeat(3,minmax(0,1fr))}.sm\\:grid-cols-4{grid-template-columns:repeat(4,minmax(0,1fr))}.sm\\:flex-row{flex-direction:row}.sm\\:p-6{padding:1.5rem}.sm\\:text-2xl{font-size:1.5rem;line-height:2rem}}
@media(min-width:768px){.md\\:grid-cols-2{grid-template-columns:repeat(2,minmax(0,1fr))}.md\\:grid-cols-3{grid-template-columns:repeat(3,minmax(0,1fr))}.md\\:grid-cols-4{grid-template-columns:repeat(4,minmax(0,1fr))}.md\\:flex-row{flex-direction:row}.md\\:p-6{padding:1.5rem}}
@media(min-width:1024px){.lg\\:grid-cols-2{grid-template-columns:repeat(2,minmax(0,1fr))}.lg\\:grid-cols-3{grid-template-columns:repeat(3,minmax(0,1fr))}.lg\\:grid-cols-4{grid-template-columns:repeat(4,minmax(0,1fr))}.lg\\:col-span-2{grid-column:span 2/span 2}}
.gap-1{gap:.25rem}.gap-1\\.5{gap:.375rem}.gap-2{gap:.5rem}.gap-3{gap:.75rem}.gap-4{gap:1rem}.gap-5{gap:1.25rem}.gap-6{gap:1.5rem}
.space-y-2>:not([hidden])~:not([hidden]){margin-top:.5rem}.space-y-3>:not([hidden])~:not([hidden]){margin-top:.75rem}.space-y-4>:not([hidden])~:not([hidden]){margin-top:1rem}.space-y-6>:not([hidden])~:not([hidden]){margin-top:1.5rem}
.p-1{padding:.25rem}.p-2{padding:.5rem}.p-3{padding:.75rem}.p-4{padding:1rem}.p-5{padding:1.25rem}.p-6{padding:1.5rem}
.px-2{padding-left:.5rem;padding-right:.5rem}.px-3{padding-left:.75rem;padding-right:.75rem}.px-4{padding-left:1rem;padding-right:1rem}.px-5{padding-left:1.25rem;padding-right:1.25rem}
.py-0\\.5{padding-top:.125rem;padding-bottom:.125rem}.py-1{padding-top:.25rem;padding-bottom:.25rem}.py-1\\.5{padding-top:.375rem;padding-bottom:.375rem}.py-2{padding-top:.5rem;padding-bottom:.5rem}.py-3{padding-top:.75rem;padding-bottom:.75rem}
.m-0{margin:0}.mx-auto{margin-left:auto;margin-right:auto}.mt-1{margin-top:.25rem}.mt-2{margin-top:.5rem}.mt-3{margin-top:.75rem}.mt-4{margin-top:1rem}.mt-6{margin-top:1.5rem}.mb-1{margin-bottom:.25rem}.mb-2{margin-bottom:.5rem}.mb-3{margin-bottom:.75rem}.mb-4{margin-bottom:1rem}.mb-6{margin-bottom:1.5rem}
.w-full{width:100%}.max-w-7xl{max-width:80rem}.max-w-6xl{max-width:72rem}.max-w-5xl{max-width:64rem}.h-full{height:100%}.overflow-x-auto{overflow-x:auto}.overflow-hidden{overflow:hidden}.relative{position:relative}.truncate{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.whitespace-nowrap{white-space:nowrap}
.text-left{text-align:left}.text-center{text-align:center}.text-right{text-align:right}
.text-\\[10px\\]{font-size:10px}.text-\\[11px\\]{font-size:11px}.text-xs{font-size:.75rem;line-height:1rem}.text-sm{font-size:.875rem;line-height:1.25rem}.text-base{font-size:1rem;line-height:1.5rem}.text-lg{font-size:1.125rem;line-height:1.75rem}.text-xl{font-size:1.25rem;line-height:1.75rem}.text-2xl{font-size:1.5rem;line-height:2rem}.text-3xl{font-size:1.875rem;line-height:2.25rem}
.font-medium{font-weight:500}.font-semibold{font-weight:600}.font-bold{font-weight:700}.font-extrabold{font-weight:800}.font-black{font-weight:900}.font-mono{font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace}.tabular-nums{font-variant-numeric:tabular-nums}.uppercase{text-transform:uppercase}.tracking-wider{letter-spacing:.05em}.tracking-tight{letter-spacing:-.025em}
.border{border-width:1px}.border-b{border-bottom-width:1px}.border-t{border-top-width:1px}.border-l-4{border-left-width:4px}.border-b-4{border-bottom-width:4px}
.rounded{border-radius:.25rem}.rounded-md{border-radius:.375rem}.rounded-lg{border-radius:.5rem}.rounded-xl{border-radius:.75rem}.rounded-2xl{border-radius:1rem}.rounded-full{border-radius:9999px}
.shadow-xs,.shadow-sm{box-shadow:0 1px 2px 0 rgba(15,23,42,.06)}.shadow{box-shadow:0 1px 3px 0 rgba(15,23,42,.1)}.cursor-pointer{cursor:pointer}.transition-colors{transition:color .15s,background-color .15s,border-color .15s}
.divide-y>:not([hidden])~:not([hidden]){border-top-width:1px;border-color:#f1f5f9}html.dark .divide-y>:not([hidden])~:not([hidden]){border-color:#1e293b}
.bg-white{background-color:#fff}.bg-gray-50,.bg-slate-50{background-color:#f8fafc}.bg-gray-100,.bg-slate-100{background-color:#f1f5f9}.bg-blue-50{background-color:#eff6ff}.bg-blue-600{background-color:#2563eb}.bg-blue-700{background-color:#1d4ed8}.bg-emerald-50,.bg-green-50{background-color:#ecfdf5}.bg-emerald-600,.bg-green-600{background-color:#059669}.bg-rose-50,.bg-red-50{background-color:#fff1f2}.bg-rose-600,.bg-red-600{background-color:#e11d48}.bg-amber-50{background-color:#fffbeb}.bg-amber-500{background-color:#f59e0b}.bg-sky-50{background-color:#f0f9ff}.bg-indigo-50{background-color:#eef2ff}.bg-purple-50{background-color:#faf5ff}.bg-teal-50{background-color:#f0fdfa}
.text-white{color:#fff}.text-slate-900,.text-gray-900{color:#0f172a}.text-slate-800,.text-gray-800{color:#1e293b}.text-slate-700,.text-gray-700{color:#334155}.text-slate-600,.text-gray-600{color:#475569}.text-slate-500,.text-gray-500{color:#64748b}.text-slate-400,.text-gray-400{color:#94a3b8}
.text-blue-600,.text-blue-700{color:#2563eb}.text-emerald-600,.text-emerald-700,.text-green-600,.text-green-700{color:#059669}.text-rose-600,.text-rose-700,.text-red-600,.text-red-700{color:#dc2626}.text-amber-600,.text-amber-700,.text-orange-600{color:#d97706}.text-sky-600{color:#0284c7}.text-indigo-600,.text-purple-600{color:#4f46e5}.text-teal-600{color:#0d9488}
.border-gray-200,.border-slate-200{border-color:#e2e8f0}.border-gray-300,.border-slate-300{border-color:#cbd5e1}.border-blue-200{border-color:#bfdbfe}.border-blue-500,.border-blue-600{border-color:#2563eb}.border-emerald-200,.border-green-200{border-color:#a7f3d0}.border-emerald-500{border-color:#10b981}.border-rose-200,.border-red-200{border-color:#fecdd3}.border-amber-200{border-color:#fde68a}.border-amber-500{border-color:#f59e0b}
.hover\\:bg-blue-700:hover{background-color:#1d4ed8}.hover\\:bg-gray-50:hover{background-color:#f8fafc}.hover\\:border-blue-400:hover{border-color:#60a5fa}
html.dark .dark\\:bg-slate-950{background-color:#020617}html.dark .dark\\:bg-slate-900{background-color:#0f172a}html.dark .dark\\:bg-slate-800{background-color:#1e293b}html.dark .dark\\:bg-slate-800\\/80,html.dark .dark\\:bg-slate-800\\/60{background-color:rgba(30,41,59,.75)}html.dark .dark\\:bg-slate-900\\/70{background-color:rgba(15,23,42,.75)}html.dark .dark\\:bg-blue-900\\/30,html.dark .dark\\:bg-blue-950\\/40{background-color:rgba(30,58,138,.35)}html.dark .dark\\:bg-emerald-950\\/40,html.dark .dark\\:bg-emerald-900\\/30{background-color:rgba(6,78,59,.35)}html.dark .dark\\:bg-rose-950\\/40,html.dark .dark\\:bg-rose-900\\/30{background-color:rgba(136,19,55,.35)}html.dark .dark\\:bg-amber-950\\/40{background-color:rgba(120,53,15,.35)}
html.dark .dark\\:text-white{color:#fff}html.dark .dark\\:text-slate-100{color:#f1f5f9}html.dark .dark\\:text-slate-200{color:#e2e8f0}html.dark .dark\\:text-slate-300{color:#cbd5e1}html.dark .dark\\:text-slate-400,html.dark .dark\\:text-gray-400{color:#94a3b8}html.dark .dark\\:text-blue-400,html.dark .dark\\:text-blue-300{color:#60a5fa}html.dark .dark\\:text-emerald-400,html.dark .dark\\:text-green-400{color:#34d399}html.dark .dark\\:text-rose-400,html.dark .dark\\:text-red-400{color:#fb7185}html.dark .dark\\:text-amber-300,html.dark .dark\\:text-amber-400{color:#fbbf24}
html.dark .dark\\:border-slate-800{border-color:#1e293b}html.dark .dark\\:border-slate-700{border-color:#334155}html.dark .dark\\:border-blue-800{border-color:#1e40af}html.dark .dark\\:border-emerald-800{border-color:#065f46}html.dark .dark\\:border-rose-800{border-color:#9f1239}
`;

/**
 * Variante B (100 % Offline Tailwind): Klont die aktiven Tailwind-/App-Stylesheets
 * aus dem Host-Dokument (ohne externe @import-URLs) und kombiniert sie mit dem
 * Offline-Tailwind-Fallback-Kit für KI-Widgets.
 */
const buildOfflineTailwindStyleBlock = () => {
  const chunks = [OFFLINE_TAILWIND_FALLBACK_CSS];
  try {
    if (typeof document !== 'undefined') {
      const seen = new Set();
      // 1. Alle Inline-<style>-Blöcke aus dem Host-Dokument (inkl. Tailwind-Runtime-CSS!)
      const styleEls = document.querySelectorAll('style');
      styleEls.forEach(el => {
        const css = String(el.textContent || '').trim();
        if (!css || css.length > 350000) return;
        if (seen.has(css)) return;
        seen.add(css);
        const safeCss = css
          .replace(/<\/style/gi, '<\\/style')
          .replace(/@import\s+(?:url\s*\()?\s*['"`]?https?:\/\/[^;\n"']+[;\)]?/gi, '');
        chunks.push(safeCss);
      });

      // 2. Zugängliche <link rel="stylesheet"> Regeln (z.B. lokale CSS-Datei im Host)
      if (document.styleSheets) {
        for (let i = 0; i < document.styleSheets.length; i++) {
          const sheet = document.styleSheets[i];
          if (!sheet || !sheet.href) continue;
          try {
            const rules = sheet.cssRules;
            if (!rules || rules.length === 0) continue;
            const ruleTexts = [];
            for (let j = 0; j < Math.min(rules.length, 4000); j++) {
              const rt = rules[j].cssText;
              if (rt && !/@import\s+(?:url\s*\()?\s*['"`]?https?:\/\//i.test(rt)) {
                ruleTexts.push(rt);
              }
            }
            const joined = ruleTexts.join('\n').replace(/<\/style/gi, '<\\/style');
            if (joined && !seen.has(joined)) {
              seen.add(joined);
              chunks.push(joined);
            }
          } catch (corsErr) {}
        }
      }
    }
  } catch (e) {}

  return `<style id="finbundle-offline-tailwind">\n${chunks.join('\n')}\n</style>`;
};

/**
 * Validiert & bereinigt PDF-Export-Payloads aus der postMessage-Bridge (FINSPA_PDF_EXPORT).
 * Erlaubt ausschliesslich bereinigten Text, Zahlen und valide PNG/JPEG Data-URLs.
 */
const validatePdfExportPayload = (rawConfig) => {
  if (!rawConfig || typeof rawConfig !== 'object') return null;
  const cleanStr = (v, max = 300) => sanitizePlainText(v ?? '', max).text;

  const safeKpis = Array.isArray(rawConfig.kpis)
    ? rawConfig.kpis.slice(0, 12).map(k => ({
        label: cleanStr(k?.label, 100),
        value: cleanStr(k?.value, 80),
        sub: cleanStr(k?.sub, 140),
        color: /^#[0-9a-fA-F]{3,8}$/.test(String(k?.color || '')) ? String(k.color) : '#2563eb'
      }))
    : [];

  const safeParams = Array.isArray(rawConfig.parameters)
    ? rawConfig.parameters.slice(0, 24).map(p => (
        typeof p === 'object' && p !== null
          ? { label: cleanStr(p.label, 80), value: cleanStr(p.value, 120) }
          : cleanStr(p, 160)
      ))
    : [];

  const safeCharts = Array.isArray(rawConfig.chartsData)
    ? rawConfig.chartsData.slice(0, 12).map(ch => {
        const img = String(ch?.image || '').trim();
        if (!/^data:image\/(?:png|jpeg|jpg);base64,[A-Za-z0-9+/=\s]+$/i.test(img)) return null;
        if (img.length > 8 * 1024 * 1024) return null;
        const fit = Array.isArray(ch?.fit) && ch.fit.length === 2 && isFinite(Number(ch.fit[0])) && isFinite(Number(ch.fit[1]))
          ? [Math.min(1200, Math.max(100, Number(ch.fit[0]))), Math.min(900, Math.max(80, Number(ch.fit[1])))]
          : [720, 340];
        return { title: cleanStr(ch?.title, 140), image: img, fit };
      }).filter(Boolean)
    : [];

  const safeHeaders = Array.isArray(rawConfig.tableHeaders)
    ? rawConfig.tableHeaders.slice(0, 20).map(h => cleanStr(h, 80))
    : [];

  const safeBody = Array.isArray(rawConfig.tableBody)
    ? rawConfig.tableBody.slice(0, 600).map(row => {
        if (!Array.isArray(row)) return [];
        return row.slice(0, 20).map(cell => {
          if (cell && typeof cell === 'object') {
            const out = { text: cleanStr(cell.text, 240) };
            if (cell.bold) out.bold = true;
            if (/^#[0-9a-fA-F]{3,8}$/.test(String(cell.color || ''))) out.color = String(cell.color);
            if (['left', 'center', 'right'].includes(cell.alignment)) out.alignment = cell.alignment;
            if (Number.isInteger(cell.colSpan) && cell.colSpan > 0 && cell.colSpan <= 20) out.colSpan = cell.colSpan;
            return out;
          }
          return cleanStr(cell, 240);
        });
      })
    : [];

  const safeColWidths = Array.isArray(rawConfig.colWidthsPct)
    ? rawConfig.colWidthsPct.slice(0, 20).map(n => Number(n)).filter(n => isFinite(n) && n > 0 && n <= 1)
    : null;

  const safeColAligns = Array.isArray(rawConfig.colAligns)
    ? rawConfig.colAligns.slice(0, 20).map(a => (['left', 'center', 'right'].includes(a) ? a : 'left'))
    : null;

  return {
    title: cleanStr(rawConfig.title, 160) || 'FinBundle AI Report',
    subtitle: cleanStr(rawConfig.subtitle, 240),
    kpis: safeKpis,
    parameters: safeParams,
    chartsData: safeCharts,
    tableHeaders: safeHeaders,
    tableBody: safeBody,
    colWidthsPct: (safeColWidths && safeColWidths.length > 0) ? safeColWidths : null,
    colAligns: (safeColAligns && safeColAligns.length > 0) ? safeColAligns : null
  };
};

const ProjectSecurityGuard = {
  ALLOWED_SCRIPT_HOST_PREFIXES,
  scanAiHtml,
  sanitizeAiHtml,
  auditAndSanitizeProject,
  createSafeWidgetData,
  getIframeSecurityPreamble,
  sanitizePlainText,
  sanitizeUserPrompt,
  sanitizeVoiceTranscript,
  scanAndSanitizeTradingResponse,
  sanitizePdfDiscovery,
  sanitizePdfExtraction,
  sanitizeTextForPromptReentry,
  validateAgentToolCall,
  stripRedundantTailwindCdn,
  buildOfflineTailwindStyleBlock,
  validatePdfExportPayload
};

if (typeof window !== 'undefined') {
  window.FinBundleSecurityGuard = ProjectSecurityGuard;
}

module.exports = ProjectSecurityGuard;
