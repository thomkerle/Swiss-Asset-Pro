/**
 * @file FormattedDateInput.jsx
 * @description Einheitliches Datums-Eingabefeld für FinBundle PRO RC14.
 * Zeigt das Datum exakt gemäss Einstellungen (FormatUtils.formatDate) an — unabhängig
 * vom Browser-/OS-Gebietsschema — erlaubt direkte Texteingabe und öffnet über das
 * Kalender-Icon den nativen Datums-Picker.
 */

const React = require('react');
const { useState, useEffect, useRef } = React;

const loadFdiDep = (keySuffix, relPath) => {
  try {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const keys = Object.keys(window.__FinSPAModules);
      const found = keys.find(k => k === keySuffix || k.endsWith('/' + keySuffix));
      if (found && typeof window.require === 'function') return window.require(found);
    }
  } catch (e) {}
  try { return require(relPath); } catch (e) { return null; }
};

const rawIcon = loadFdiDep('components/Icons.jsx', './Icons.jsx');
const Icon = (typeof rawIcon === 'function' ? rawIcon : rawIcon?.default) || (() => <span>📅</span>);

const formatDisplay = (isoVal, settings) => {
  if (!isoVal) return '';
  const fmt = (typeof window !== 'undefined' && window.FinBundleFormat) || loadFdiDep('utils/FormatUtils.js', '../utils/FormatUtils.js');
  if (fmt && typeof fmt.formatDate === 'function') {
    const res = fmt.formatDate(isoVal, settings || null);
    return res === '-' ? '' : res;
  }
  const p = String(isoVal).split('-');
  return p.length === 3 ? `${p[2]}.${p[1]}.${p[0]}` : String(isoVal);
};

const parseInputToIso = (rawText, settings) => {
  const fmt = (typeof window !== 'undefined' && window.FinBundleFormat) || loadFdiDep('utils/FormatUtils.js', '../utils/FormatUtils.js');
  if (fmt && typeof fmt.parseUserDateInput === 'function') {
    return fmt.parseUserDateInput(rawText, settings || null);
  }
  const s = String(rawText || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
};

const FormattedDateInput = ({
  value = '',
  onChange,
  settings = null,
  className = '',
  wrapperClassName = '',
  disabled = false,
  placeholder = '',
  title = '',
  compact = false
}) => {
  const activeSettings = settings || (typeof window !== 'undefined' ? window.__finbundleFormatSettings : null) || {};
  const fmtKey = `${activeSettings.dateFormat || 'auto'}|${activeSettings.formatLocale || ''}`;

  const [textVal, setTextVal] = useState(() => formatDisplay(value, activeSettings));
  const [isFocused, setIsFocused] = useState(false);
  const nativeRef = useRef(null);

  useEffect(() => {
    if (!isFocused) {
      setTextVal(formatDisplay(value, activeSettings));
    }
  }, [value, fmtKey, isFocused]);

  const emitIso = (nextIso) => {
    if (typeof onChange === 'function') {
      onChange({ target: { value: nextIso } });
    }
  };

  const commitText = () => {
    const trimmed = String(textVal || '').trim();
    if (!trimmed) {
      if (value) emitIso('');
      return;
    }
    const parsed = parseInputToIso(trimmed, activeSettings);
    if (parsed && parsed !== value) {
      emitIso(parsed);
      setTextVal(formatDisplay(parsed, activeSettings));
    } else {
      setTextVal(formatDisplay(value, activeSettings));
    }
  };

  const openNativePicker = () => {
    if (disabled || !nativeRef.current) return;
    try {
      if (typeof nativeRef.current.showPicker === 'function') {
        nativeRef.current.showPicker();
        return;
      }
    } catch (e) {}
    try {
      nativeRef.current.focus();
      nativeRef.current.click();
    } catch (e) {}
  };

  const defaultInputCls = compact
    ? 'w-full pl-2 pr-6 py-1 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono tabular-nums outline-none focus:ring-2 focus:ring-blue-500'
    : 'w-full pl-2.5 pr-7 py-1.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs text-xs font-mono tabular-nums outline-none focus:ring-2 focus:ring-blue-500';

  const inputCls = className ? `${className} pr-7` : defaultInputCls;

  return (
    <div className={`relative inline-flex items-center ${wrapperClassName || 'w-full'}`}>
      <input
        type="text"
        inputMode="numeric"
        disabled={disabled}
        value={textVal}
        placeholder={placeholder || formatDisplay('2026-12-31', activeSettings)}
        title={title || (value ? `ISO: ${value}` : '')}
        className={inputCls}
        onFocus={() => setIsFocused(true)}
        onChange={(e) => setTextVal(e.target.value)}
        onBlur={() => {
          setIsFocused(false);
          commitText();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.currentTarget.blur();
          }
        }}
      />
      <input
        ref={nativeRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        disabled={disabled}
        value={value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : ''}
        onChange={(e) => {
          const iso = e.target.value || '';
          emitIso(iso);
          setTextVal(formatDisplay(iso, activeSettings));
        }}
        className="sr-only"
        style={{ position: 'absolute', right: '4px', bottom: '0px', width: '1px', height: '1px', opacity: 0, pointerEvents: 'none' }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={openNativePicker}
        tabIndex={-1}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 disabled:opacity-40 cursor-pointer transition-colors"
        title={title || 'Kalender öffnen'}
      >
        <Icon name="Calendar" size={compact ? 11 : 13} />
      </button>
    </div>
  );
};

module.exports = FormattedDateInput;
