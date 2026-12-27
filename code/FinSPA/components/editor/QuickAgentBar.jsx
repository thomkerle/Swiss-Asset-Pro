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

const SpeechToTextButton = ({ onTranscript, isProcessing = false, showToast, data, updateTreeData, t }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  const startRecording = async () => {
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
        stream.getTracks().forEach(t => t.stop());

        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        if (audioBlob.size < 1000) {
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

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleClick = () => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  const busy = isProcessing || isTranscribing;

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
      title={isRecording ? safeT(t, 'titleMicStop', "Aufnahme stoppen & transkribieren") : (busy ? safeT(t, 'titleMicTranscribing', "Transkribiere...") : safeT(t, 'titleMicStart', "Spracheingabe starten (Mikrofon)"))}
    >
      <Icon name={busy ? "Loader" : (isRecording ? "Square" : "Mic")} size={13} className={busy ? "animate-spin" : ""} />
    </button>
  );
};

// --- GLOBALE SUCHE MODAL (OHNE 20er-LIMIT, MIT SORTIERUNG, PAGINIERUNG & SUMMENBALKAN) ---

const QuickAgentBar = ({ data, allAssets, updateTreeData, showToast, t, selectedNode, setSelectedNode, setActiveReport, setViewMode, fCur, onOpenGlobalSearch, isPrivacyMode, onTogglePrivacy, onQuickSyncActive }) => {
  const [prompt, setPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(true);
  const [isCenterOpen, setIsCenterOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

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
      const res = await agent.processUserPrompt(raw);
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
      <div className="print-hide border-b border-gray-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-2.5 sm:px-4 py-1.5 z-30 transition-all shadow-xs shrink-0 relative">
        <div className="flex items-center justify-between gap-2">
          
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="p-1 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-xs">
              <Icon name="Sparkles" size={12} className="text-amber-300" />
            </div>
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 hidden md:inline">
              Copilot
            </span>
          </div>

          {isExpanded ? (
            <div className="flex-1 max-w-4xl flex items-center gap-1.5">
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
            <div className="flex-1 text-[11px] text-gray-400 italic truncate">
              {safeT(t, 'msgCopilotReady', 'Copilot bereit...')}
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
