/**
 * @file SpeechToTextButton.jsx
 * @description Hybride Mikrofon-Komponente für FinBundle Pro (Web Speech API mit DE/EN/FR/IT
 * sowie automatischer MediaRecorder + FinBundleAgentEngine Fallback für WebView2 / Electron / Firefox).
 */

const React = require('react');
const { useState, useEffect, useRef } = React;

const safeRequire = (modPath, fallback = null) => {
  try {
    if (typeof require === 'function') {
      const res = require(modPath);
      if (res && !(typeof res === 'object' && Object.keys(res).length === 0)) return res.default || res;
    }
  } catch (e) {}
  if (typeof window !== 'undefined' && typeof window.require === 'function') {
    try {
      const res = window.require(modPath);
      if (res && !(typeof res === 'object' && Object.keys(res).length === 0)) return res.default || res;
    } catch (e) {}
  }
  return fallback;
};

const rawIcon = safeRequire('../Icons.jsx') || safeRequire('./Icons.jsx');
const Icon = (typeof rawIcon === 'function' ? rawIcon : null) || (({ name, size = 16 }) => <span style={{ fontSize: size }}>[{name}]</span>);
const FinBundleAgentEngine = safeRequire('../../api/FinBundleAgentEngine.js') || safeRequire('../api/FinBundleAgentEngine.js') || (typeof window !== 'undefined' && window.FinBundleAgentEngine);
const ProjectSecurityGuard = safeRequire('../../utils/ProjectSecurityGuard.js') || safeRequire('../utils/ProjectSecurityGuard.js') || (typeof window !== 'undefined' && window.FinBundleSecurityGuard) || null;

const resolveLocale = (lang) => {
  const l = String(lang || 'de').toLowerCase().slice(0, 2);
  if (l === 'fr') return 'fr-CH';
  if (l === 'it') return 'it-CH';
  if (l === 'en') return 'en-US';
  return 'de-CH';
};

const SpeechToTextButton = ({
  onTranscript,
  lang = 'de',
  isProcessing = false,
  data = null,
  updateTreeData = null,
  showToast = null,
  t = null,
  compact = false
}) => {
  const safeT = (key, fallback) => (t && t(key) && t(key) !== key ? t(key) : fallback);
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);

  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  const notify = (msg, type = 'info') => {
    const fn = showToast || (typeof window !== 'undefined' && window.showToast);
    if (typeof fn === 'function') fn(msg, type);
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      recognitionRef.current = null;
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = resolveLocale(lang);

    recognition.onresult = (event) => {
      const rawTranscript = event.results?.[0]?.[0]?.transcript?.trim();
      setIsListening(false);
      if (!rawTranscript) return;
      const guard = ProjectSecurityGuard || (typeof window !== 'undefined' && window.FinBundleSecurityGuard);
      let finalTxt = rawTranscript;
      if (guard && typeof guard.sanitizeVoiceTranscript === 'function') {
        const check = guard.sanitizeVoiceTranscript(rawTranscript);
        if (check.blocked) {
          notify(`${safeT('msgMicSecBlocked', 'Mikrofon-Sicherheitsfilter: Verdächtiger Inhalt bereinigt')} (${check.warning})`, 'warning');
        }
        finalTxt = check.safeText;
      }
      if (onTranscript && finalTxt) {
        onTranscript(finalTxt, true);
      }
    };

    recognition.onerror = (event) => {
      console.warn('[SpeechToTextButton] Web Speech Fehler:', event.error);
      setIsListening(false);
      const hasCloudAudioKey = Boolean(data?.settings?.aiApiKeys?.gemini || data?.settings?.aiApiKeys?.openai);
      if (event.error === 'not-allowed') {
        notify(safeT('errMicPermissionDenied', 'Mikrofonzugriff verweigert. Bitte Browser-/Systemberechtigung prüfen.'), 'error');
      } else if ((event.error === 'network' || event.error === 'service-not-allowed') && hasCloudAudioKey) {
        startMediaRecorderFallback();
      }
    };

    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;

    return () => {
      try { recognition.abort(); } catch (e) {}
    };
  }, [lang, onTranscript]);

  const startMediaRecorderFallback = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        notify(safeT('errMicNotSupported', 'Spracheingabe wird in dieser Umgebung nicht unterstützt.'), 'error');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mimeType = (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm;codecs=opus'))
        ? 'audio/webm;codecs=opus'
        : ((typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm')) ? 'audio/webm' : 'audio/mp4');

      const recorder = new MediaRecorder(stream, { mimeType });
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach(tr => tr.stop());
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        if (blob.size < 800) {
          notify(safeT('msgRecordingTooShort', 'Aufnahme war zu kurz.'), 'info');
          return;
        }
        setIsTranscribing(true);
        try {
          if (!FinBundleAgentEngine) {
            throw new Error(safeT('errAgentEngineMissing', 'Audio-Transkription erfordert Gemini oder OpenAI API-Key.'));
          }
          const agent = new FinBundleAgentEngine(data || { banks: [], settings: {} }, updateTreeData);
          const text = await agent.transcribeAudio(blob);
          if (text && onTranscript) onTranscript(text, true);
        } catch (err) {
          console.error('[SpeechToTextButton] Fallback-Transkription fehlgeschlagen:', err);
          notify(err.message || safeT('errMicTranscribeFailed', 'Audio-Transkription fehlgeschlagen.'), 'error');
        } finally {
          setIsTranscribing(false);
        }
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsListening(true);
    } catch (err) {
      console.warn('[SpeechToTextButton] Mikrofon-Zugriff fehlgeschlagen:', err);
      notify(`${safeT('errMicPrefix', 'Mikrofon-Fehler: ')}${err.message}`, 'error');
      setIsListening(false);
    }
  };

  const toggleRecording = () => {
    if (isTranscribing || isProcessing) return;

    if (isListening) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      } else if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch (e) {}
      }
      setIsListening(false);
      return;
    }

    // Bevorzuge Cloud-STT (Gemini/OpenAI) falls Key hinterlegt & Electron/WebView2; sonst Web Speech API
    const hasCloudAudioKey = Boolean(data?.settings?.aiApiKeys?.gemini || data?.settings?.aiApiKeys?.openai);
    const isDesktopHost = typeof window !== 'undefined' && Boolean(window.finspaHostAPI || window.chrome?.webview || (navigator.userAgent && navigator.userAgent.includes('Electron')));
    if (hasCloudAudioKey && isDesktopHost) {
      startMediaRecorderFallback();
      return;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.lang = resolveLocale(lang);
        recognitionRef.current.start();
        setIsListening(true);
        return;
      } catch (err) {
        console.warn('[SpeechToTextButton] Web Speech Start fehlgeschlagen, nutze Audio-Fallback:', err);
      }
    }

    startMediaRecorderFallback();
  };

  const busy = isProcessing || isTranscribing;

  return (
    <button
      type="button"
      onClick={toggleRecording}
      disabled={busy}
      className={`${compact ? 'w-9 h-9 rounded-full' : 'p-2.5 rounded-xl'} flex items-center justify-center transition-all shadow-xs cursor-pointer shrink-0 ${
        isListening
          ? 'bg-red-600 text-white animate-pulse shadow-red-500/40 scale-105'
          : (busy
              ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
              : 'bg-gray-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-slate-700 dark:hover:text-blue-400')
      }`}
      title={
        isListening
          ? safeT('titleMicStop', 'Aufnahme stoppen')
          : (busy ? safeT('titleMicTranscribing', 'Transkribiere...') : safeT('titleMicStart', 'Per Spracheingabe diktieren'))
      }
    >
      <Icon name={busy ? 'Loader' : (isListening ? 'Square' : 'Activity')} size={compact ? 16 : 18} className={busy ? 'animate-spin' : ''} />
    </button>
  );
};

module.exports = SpeechToTextButton;
