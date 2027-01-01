/**
 * @file QuickAgentBar.jsx
 * @description Ausgelagerte Schnellbefehl-, Sprach- und Notification-Leiste (RC10).
 */

const React = require('react');
const { useState, useEffect, useRef } = React;

const loadEditorDep = (keySuffix, relPath) => {
  try {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const keys = Object.keys(window.__FinSPAModules);
      const found = keys.find(k => k === keySuffix || k.endsWith('/' + keySuffix));
      if (found && typeof window.require === 'function') return window.require(found);
    }
  } catch (e) {}
  try { return require(relPath); } catch (e) { return null; }
};

const safeT = (t, key, fallback) => {
  if (!t) return fallback;
  const res = t(key);
  return (res && res !== key) ? res : fallback;
};
const Icon = loadEditorDep('components/Icons.jsx', '../Icons.jsx') || (({ name }) => <span>[{name}]</span>);
const FinBundleAgentEngine = loadEditorDep('api/FinBundleAgentEngine.js', '../../api/FinBundleAgentEngine.js') || (typeof window !== 'undefined' && window.FinBundleAgentEngine) || null;
const NotificationCenterDrawer = loadEditorDep('components/NotificationCenterDrawer.jsx', '../NotificationCenterDrawer.jsx') || null;
const ActivityNotificationEngine = loadEditorDep('api/ActivityNotificationEngine.js', '../../api/ActivityNotificationEngine.js') || null;
const ProjectSecurityGuard = loadEditorDep('utils/ProjectSecurityGuard.js', '../../utils/ProjectSecurityGuard.js') || (typeof window !== 'undefined' && window.FinBundleSecurityGuard) || null;

const SpeechToTextButton = ({ onTranscript, isProcessing = false, showToast, data, updateTreeData, t }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const mediaRecorderRef = useRef(null);
  const recognitionRef = useRef(null);
  const audioChunksRef = useRef([]);

  const hasCloudAudioKey = Boolean(data?.settings?.aiApiKeys?.gemini || data?.settings?.aiApiKeys?.openai);
  const langCode = String((typeof window !== 'undefined' && window.__finbundleLang) || data?.settings?.language || 'de').slice(0, 2).toLowerCase();
  const speechLocale = ({ de: 'de-CH', en: 'en-US', fr: 'fr-CH', it: 'it-CH' }[langCode] || 'de-CH');

  const startWebSpeech = () => {
    const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SR) return false;
    try {
      const rec = new SR();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = speechLocale;
      rec.onresult = (ev) => {
        const rawTxt = ev.results?.[0]?.[0]?.transcript?.trim();
        setIsRecording(false);
        if (!rawTxt) return;
        const guard = ProjectSecurityGuard || (typeof window !== 'undefined' && window.FinBundleSecurityGuard);
        let safeTxt = rawTxt;
        if (guard && typeof guard.sanitizeVoiceTranscript === 'function') {
          const check = guard.sanitizeVoiceTranscript(rawTxt);
          if (check.blocked && showToast) {
            showToast(`${safeT(t, 'msgMicSecBlocked', 'Mikrofon-Sicherheitsfilter: Verdächtiger Inhalt bereinigt')} (${check.warning})`, 'warning');
          }
          safeTxt = check.safeText;
        }
        if (safeTxt && onTranscript) onTranscript(safeTxt, true);
      };
      rec.onerror = (ev) => {
        setIsRecording(false);
        if (ev.error === 'not-allowed') {
          if (showToast) showToast(safeT(t, 'errMicPermissionDenied', 'Mikrofonzugriff verweigert.'), 'error');
        } else if (hasCloudAudioKey) {
          startCloudRecording();
        } else if (showToast) {
          showToast(safeT(t, 'errMicNeedsGeminiOrOpenAi', 'Browser-Spracherkennung nicht verfügbar. Bitte Gemini- oder OpenAI-API-Key hinterlegen (Anthropic bietet kein natives Audio).'), 'error');
        }
      };
      rec.onend = () => setIsRecording(false);
      recognitionRef.current = rec;
      rec.start();
      setIsRecording(true);
      return true;
    } catch (e) {
      return false;
    }
  };

  const startCloudRecording = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error(safeT(t, 'errMicNotSupported', 'getUserMedia wird in dieser Umgebung nicht unterstützt.'));
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : (MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4');

      const recorder = new MediaRecorder(stream, { mimeType });

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach(tr => tr.stop());

        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        if (audioBlob.size < 800) {
          if (showToast) showToast(safeT(t, 'msgRecordingTooShort', 'Aufnahme war zu kurz.'), 'info');
          return;
        }

        setIsTranscribing(true);
        try {
          if (!FinBundleAgentEngine) throw new Error(safeT(t, 'errAgentEngineMissing', 'Agent Engine nicht geladen.'));
          const agent = new FinBundleAgentEngine(data, updateTreeData);
          const transcript = await agent.transcribeAudio(audioBlob);

          if (transcript && onTranscript) {
            onTranscript(transcript, true);
          }
        } catch (err) {
          console.error('[Audio STT Fehler]', err);
          if (showToast) showToast(err.message, 'error');
        } finally {
          setIsTranscribing(false);
        }
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
    } catch (err) {
      console.warn('Mikrofon-Zugriff fehlgeschlagen:', err);
      if (showToast) {
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          showToast(safeT(t, 'errMicPermissionDenied', 'Mikrofonzugriff verweigert. Bitte Berechtigung in Windows/Host erteilen.'), 'error');
        } else {
          showToast(`${safeT(t, 'errMicPrefix', 'Mikrofon-Fehler: ')}${err.message}`, 'error');
        }
      }
      setIsRecording(false);
    }
  };

  const handleClick = () => {
    if (isRecording) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      } else if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch (e) {}
      }
      setIsRecording(false);
      return;
    }

    // Cloud-STT (Gemini oder OpenAI) falls Key konfiguriert; sonst Web Speech API Fallback!
    if (hasCloudAudioKey) {
      startCloudRecording();
    } else if (!startWebSpeech()) {
      if (showToast) {
        showToast(
          safeT(t, 'errMicNeedsGeminiOrOpenAi', 'Für die Mikrofon-Transkription bitte einen Google Gemini oder OpenAI API-Key hinterlegen (Anthropic bietet kein natives Audio).'),
          'info'
        );
      }
    }
  };

  const busy = isProcessing || isTranscribing;
  const providerHint = data?.settings?.aiApiKeys?.gemini
    ? 'Gemini'
    : (data?.settings?.aiApiKeys?.openai ? 'OpenAI' : 'Browser Web Speech');

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={busy}
      className={`p-1.5 rounded-lg flex items-center justify-center transition-all cursor-pointer shrink-0 ${
        isRecording
          ? 'bg-red-600 text-white animate-pulse shadow-md shadow-red-500/50 scale-105'
          : (busy
              ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
              : 'bg-blue-50 dark:bg-slate-800 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-slate-700')
      }`}
      title={isRecording
        ? safeT(t, 'titleMicStop', 'Aufnahme stoppen & transkribieren')
        : (busy ? safeT(t, 'titleMicTranscribing', 'Transkribiere...') : `${safeT(t, 'titleMicStart', 'Spracheingabe starten (Mikrofon)')} (${providerHint})`)}
    >
      <Icon name={busy ? "Loader" : (isRecording ? "Square" : "Mic")} size={13} className={busy ? "animate-spin" : ""} />
    </button>
  );
};

// --- GLOBALE SUCHE MODAL (OHNE 20er-LIMIT, MIT SORTIERUNG, PAGINIERUNG & SUMMENBALKAN) ---

const QuickAgentBar = ({ data, allAssets, updateTreeData, showToast, t, selectedNode, setSelectedNode, setActiveReport, setViewMode, fCur, onOpenGlobalSearch, isPrivacyMode, onTogglePrivacy, onQuickSyncActive }) => {
  const [prompt, setPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const isAndroidOrCompact = (() => {
    if (typeof window === 'undefined') return false;
    try {
      const ua = navigator.userAgent || navigator.vendor || '';
      const capAndroid = window.Capacitor && typeof window.Capacitor.getPlatform === 'function' && window.Capacitor.getPlatform() === 'android';
      const urlForce = new URLSearchParams(window.location.search).get('android') === 'true';
      return /android/i.test(ua) || Boolean(capAndroid) || urlForce || window.innerWidth < 768;
    } catch (e) { return false; }
  })();
  const [isExpanded, setIsExpanded] = useState(() => !isAndroidOrCompact);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => {
      if (window.innerWidth < 768) setIsExpanded(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const [isCenterOpen, setIsCenterOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [agentProvider, setAgentProvider] = useState(() => {
    try { return localStorage.getItem('finbundle_agent_provider') || 'auto'; } catch (e) { return 'auto'; }
  });
  const handleProviderChange = (val) => {
    setAgentProvider(val);
    try { localStorage.setItem('finbundle_agent_provider', val); } catch (e) {}
  };
  const hasGeminiKey = Boolean(data?.settings?.aiApiKeys?.gemini);
  const hasOpenAiKey = Boolean(data?.settings?.aiApiKeys?.openai);
  const hasClaudeKey = Boolean(data?.settings?.aiApiKeys?.anthropic);
  const hasOllamaModel = Array.isArray(data?.settings?.aiModels) && data.settings.aiModels.length > 0;

  const inputRef = useRef(null);

  useEffect(() => {
    const checkBadge = async () => {
      try {
        if (ActivityNotificationEngine) {
          const engine = new ActivityNotificationEngine(data, updateTreeData);
          const dataPack = await engine.compileCenterData();
          const signalCount = typeof dataPack.actionCount === 'number'
            ? dataPack.actionCount
            : (dataPack.movers || []).filter(m => m.requiresAction).length;
          setUnreadCount(signalCount + (dataPack.recentBookings?.length || 0));
        }
      } catch (e) {}
    };
    checkBadge();
    const interval = setInterval(checkBadge, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [data?.banks]);

  const handleExecute = async () => {
    const raw = (prompt || '').trim();
    if (!raw) return;

    // Slash-Commands für schnelle App-Aktionen
    if (raw.startsWith('/')) {
      const cmd = raw.toLowerCase().split(/\s+/)[0];
      setPrompt('');
      if (cmd === '/privacy' || cmd === '/diskret') {
        if (onTogglePrivacy) onTogglePrivacy();
        return;
      }
      if (cmd === '/tax' || cmd === '/steuern') {
        if (setViewMode) setViewMode('vermoegen');
        if (setSelectedNode) setSelectedNode(null);
        if (setActiveReport) setActiveReport('tax');
        if (showToast) showToast(safeT(t, 'repTaxTitle', 'Steuer-Report geöffnet'), 'info');
        return;
      }
      if (cmd === '/budget') {
        if (setViewMode) setViewMode('budget');
        if (setSelectedNode) setSelectedNode(null);
        if (setActiveReport) setActiveReport(null);
        return;
      }
      if (cmd === '/live') {
        if (setViewMode) setViewMode('liveEditor');
        if (setSelectedNode) setSelectedNode(null);
        if (setActiveReport) setActiveReport(null);
        return;
      }
      if (cmd === '/ai' || cmd === '/ask') {
        if (setViewMode) setViewMode('ai');
        if (setSelectedNode) setSelectedNode(null);
        if (setActiveReport) setActiveReport(null);
        return;
      }
      if (cmd === '/agent' || cmd === '/trade') {
        if (!data?.settings?.tradingAgentEnabled) {
          if (showToast) showToast(safeT(t, 'msgEnableTradingAgentFirst', 'Bitte den Trading Agent zuerst unter Einstellungen → KI-Assistent aktivieren.'), 'warning');
          return;
        }
        if (setViewMode) setViewMode('tradingAgent');
        if (setSelectedNode) setSelectedNode(null);
        if (setActiveReport) setActiveReport(null);
        return;
      }
      if (cmd === '/overview') {
        if (setViewMode) setViewMode('vermoegen');
        if (setSelectedNode) setSelectedNode(null);
        if (setActiveReport) setActiveReport('overview');
        return;
      }
      if (cmd === '/sync') {
        if (onQuickSyncActive) onQuickSyncActive();
        return;
      }
      if (showToast) showToast(safeT(t, 'msgSlashCommandsHelp', 'Befehle: /sync, /tax, /budget, /live, /ai, /overview, /privacy'), 'info');
      return;
    }

    setIsLoading(true);
    try {
      if (!FinBundleAgentEngine) throw new Error(safeT(t, 'errAgentEngineMissing', "Agent Engine nicht bereit."));
      const agent = new FinBundleAgentEngine(data, updateTreeData);
      const res = await agent.processUserPrompt(raw, agentProvider);
      if (showToast) showToast(res.textResponse, 'success');
      setPrompt('');
    } catch (err) {
      if (showToast) showToast(err.message, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <div className={`print-hide border-b border-gray-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-2 sm:px-4 ${isExpanded ? "py-1.5" : "py-1"} z-30 transition-all shadow-xs shrink-0 relative`}>
        <div className="flex items-center justify-between gap-2">
          
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="p-1 rounded-lg bg-blue-600 text-white shadow-xs">
              <Icon name="Sparkles" size={12} className="text-amber-300" />
            </div>
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 hidden md:inline">
              Copilot
            </span>
          </div>

          {isExpanded ? (
            <div className="flex-1 max-w-4xl flex items-center gap-1.5">
              {(hasGeminiKey || hasOpenAiKey || hasClaudeKey || hasOllamaModel) && (
                <select
                  value={agentProvider}
                  onChange={e => handleProviderChange(e.target.value)}
                  className="hidden sm:block h-7 px-2 rounded-lg border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-[10px] font-bold text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer shrink-0"
                  title={safeT(t, 'titleAgentProviderSelect', 'KI-Modell für Schnellbuchungen & Spracheingabe wählen')}
                >
                  <option value="auto">Auto</option>
                  {hasGeminiKey && <option value="gemini">Gemini</option>}
                  {hasOpenAiKey && <option value="openai">OpenAI</option>}
                  {hasClaudeKey && <option value="anthropic">Claude</option>}
                  {hasOllamaModel && <option value="ollama">Ollama</option>}
                </select>
              )}
              <SpeechToTextButton 
                onTranscript={(spokenText, isFinal) => {
                  setPrompt(spokenText);
                  if (isFinal) {
                    inputRef.current?.focus();
                    if (showToast) showToast(safeT(t, 'msgSpeechRecognized', 'Text erkannt! Bitte kurz prüfen und mit Enter oder Buchen bestätigen.'), 'info');
                  }
                }}
                isProcessing={isLoading}
                lang={data?.settings?.language || 'de'}
                showToast={showToast}
                data={data}
                updateTreeData={updateTreeData}
                t={t}
              />

              <div className="relative flex-1">
                <input 
                  ref={inputRef}
                  type="text"
                  value={prompt}
                  onChange={e => setPrompt(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleExecute()}
                  placeholder={safeT(t, 'quickAgentPlaceholderShort', "Schnellbuchung: Migros 75.50  oder  /tax  /budget  /sync  /privacy")}
                  className="w-full pl-2.5 pr-7 py-1 text-xs bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                />
                {prompt && (
                  <button onClick={() => setPrompt('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    <Icon name="X" size={11} />
                  </button>
                )}
              </div>

              <button
                onClick={handleExecute}
                disabled={isLoading || !prompt.trim()}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 shrink-0 ${
                  prompt.trim()
                    ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs cursor-pointer'
                    : 'bg-gray-200 dark:bg-slate-800 text-gray-400 cursor-not-allowed'
                }`}
              >
                <Icon name={isLoading ? "Loader" : "Send"} size={11} className={isLoading ? "animate-spin" : ""} />
                <span className="hidden sm:inline">{isLoading ? safeT(t, 'btnBookingInProgress', "Bucht...") : safeT(t, 'btnBookAction', "Buchen")}</span>
              </button>
            </div>
          ) : (
            <div className="flex-1 flex items-center gap-1.5 min-w-0">
              <SpeechToTextButton 
                onTranscript={(spokenText, isFinal) => {
                  setIsExpanded(true);
                  setPrompt(spokenText);
                  if (isFinal) {
                    setTimeout(() => inputRef.current?.focus(), 40);
                    if (showToast) showToast(safeT(t, 'msgSpeechRecognized', 'Text erkannt! Bitte kurz prüfen und mit Enter oder Buchen bestätigen.'), 'info');
                  }
                }}
                isProcessing={isLoading}
                lang={data?.settings?.language || 'de'}
                showToast={showToast}
                data={data}
                updateTreeData={updateTreeData}
                t={t}
              />
              <button
                type="button"
                onClick={() => { setIsExpanded(true); setTimeout(() => inputRef.current?.focus(), 40); }}
                className="flex-1 min-w-0 text-left px-2.5 py-1 rounded-full bg-gray-100/90 dark:bg-slate-800/80 border border-gray-200/80 dark:border-slate-700/80 text-[11px] text-slate-500 dark:text-slate-400 truncate cursor-pointer hover:border-blue-400 transition-colors"
              >
                {safeT(t, 'lblTapForCopilot', 'Schnellbuchung oder /Befehl tippen...')}
              </button>
            </div>
          )}

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onTogglePrivacy}
              className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                isPrivacyMode
                  ? 'bg-slate-900 text-amber-400 border-slate-700 shadow-xs'
                  : 'bg-gray-100 hover:bg-gray-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-gray-500 dark:text-gray-300 border-gray-200/80 dark:border-slate-700'
              }`}
              title={isPrivacyMode ? safeT(t, 'titlePrivacyOff', 'Diskret-Modus deaktivieren (Strg+Shift+P)') : safeT(t, 'titlePrivacyOn', 'Diskret-Modus: Beträge maskieren (Strg+Shift+P)')}
            >
              <Icon name={isPrivacyMode ? "Lock" : "Shield"} size={13} />
            </button>

            <button
              type="button"
              onClick={onOpenGlobalSearch}
              className="px-2 py-1 rounded-lg bg-gray-100 hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center gap-1.5 text-xs font-bold border border-gray-200/80 dark:border-slate-700 transition-colors cursor-pointer"
              title={safeT(t, 'titleGlobalSearch', "Globale Suche über alle Assets & Buchungen (Strg + K)")}
            >
              <Icon name="Search" size={12} className="text-blue-500" />
              <span className="hidden sm:inline-block text-[10px] font-mono px-1 py-0.2 bg-white dark:bg-slate-900 rounded text-gray-500 dark:text-gray-300 border border-gray-200 dark:border-slate-700">
                Ctrl+K
              </span>
            </button>

            <button 
              onClick={() => setIsCenterOpen(true)}
              className={`p-1.5 rounded-lg relative cursor-pointer transition-all ${
                unreadCount > 0
                  ? 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 shadow-xs'
                  : 'text-gray-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-800'
              }`}
              title={unreadCount > 0 ? `${unreadCount} ${safeT(t, 'titleUnreadNotifications', 'aktive Mitteilung(en) / Kurssignale')}` : safeT(t, 'titleOpenNotifications', "Mitteilungszentrale öffnen")}
            >
              <Icon 
                name="Bell" 
                size={14} 
                className={unreadCount > 0 ? "text-amber-500 dark:text-amber-400" : "text-gray-500 dark:text-gray-400"} 
              />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[9px] font-black w-3.5 h-3.5 rounded-full flex items-center justify-center ring-1 ring-white dark:ring-slate-900">
                  {unreadCount}
                </span>
              )}
            </button>

            <button 
              onClick={() => setIsExpanded(!isExpanded)}
              className="p-1 rounded-lg text-gray-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title={isExpanded ? safeT(t, 'titleMinimizeToolbar', "Toolbar minimieren") : safeT(t, 'titleExpandToolbar', "Agent Toolbar anzeigen")}
            >
              <Icon name={isExpanded ? "ChevronUp" : "ChevronDown"} size={12} />
            </button>
          </div>

        </div>
      </div>

      {NotificationCenterDrawer && (
        <NotificationCenterDrawer 
          data={data}
          updateTreeData={updateTreeData}
          setSelectedNode={setSelectedNode}
          setActiveReport={setActiveReport}
          setViewMode={setViewMode}
          isOpen={isCenterOpen}
          onClose={() => setIsCenterOpen(false)}
          fCur={fCur}
          t={t}
        />
      )}
    </>
  );
};


module.exports = QuickAgentBar;
