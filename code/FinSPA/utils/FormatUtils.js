/**
 * @file FormatUtils.js
 * @description Zentrale Formatierungs-Engine für Datum, Zahlen und Währungen (RC14).
 * Lädt automatisch den Betriebssystem-/Browser-Standard (Intl) und respektiert
 * optionale benutzerdefinierte Overrides aus data.settings:
 * - formatLocale: '' (auto) | 'de-CH' | 'de-DE' | 'de-AT' | 'fr-CH' | 'fr-FR' | 'it-CH' | 'it-IT' | 'es-ES' | 'en-GB' | 'en-US'
 * - dateFormat: 'auto' | 'DD.MM.YYYY' | 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'D. MMM YYYY'
 * - currencyFormat: 'auto' | 'apos_dot' | 'dot_comma' | 'comma_dot' | 'space_comma' | 'space_dot'
 * - currencyDisplay: 'auto' | 'code' | 'symbol'
 * - currencyPosition: 'auto' | 'prefix' | 'suffix'
 * - currencyDecimals: '2' | '0' | 'auto'
 */

const CURRENCY_SYMBOLS = {
  CHF: 'Fr.',
  EUR: '€',
  USD: '$',
  GBP: '£',
  JPY: '¥',
  CAD: 'CA$',
  AUD: 'A$',
  SEK: 'kr',
  NOK: 'kr',
  DKK: 'kr'
};

const SEPARATOR_PRESETS = {
  apos_dot:    { thousands: "'", decimal: '.' },
  dot_comma:   { thousands: '.', decimal: ',' },
  comma_dot:   { thousands: ',', decimal: '.' },
  space_comma: { thousands: ' ', decimal: ',' },
  space_dot:   { thousands: ' ', decimal: '.' }
};

let _activeSettings = {};
let _activeLang = 'de';

const getSystemLocale = () => {
  try {
    const loc = Intl.DateTimeFormat().resolvedOptions().locale;
    if (loc && typeof loc === 'string') return loc;
  } catch (e) {}
  try {
    if (typeof navigator !== 'undefined' && navigator.language) return navigator.language;
  } catch (e) {}
  return 'de-CH';
};

const syncFromSettings = (settings = {}, lang = null) => {
  _activeSettings = settings && typeof settings === 'object' ? settings : {};
  if (lang) _activeLang = String(lang).toLowerCase().slice(0, 2);
  else if (_activeSettings.language) _activeLang = String(_activeSettings.language).toLowerCase().slice(0, 2);
  if (typeof window !== 'undefined') {
    window.__finbundleFormatSettings = _activeSettings;
  }
};

const resolveSettings = (settingsArg) => {
  if (settingsArg && typeof settingsArg === 'object' && Object.keys(settingsArg).length > 0) return settingsArg;
  if (typeof window !== 'undefined' && window.__finbundleFormatSettings) return window.__finbundleFormatSettings;
  return _activeSettings || {};
};

const COUNTRY_LOCALE_BY_CODE = {
  DE: 'de-DE',
  AT: 'de-AT',
  FR: 'fr-FR',
  IT: 'it-IT',
  ES: 'es-ES',
  UK: 'en-GB',
  GB: 'en-GB',
  US: 'en-US'
};

const getEffectiveLocale = (settingsArg = null, fallbackLang = null) => {
  const s = resolveSettings(settingsArg);
  if (s.formatLocale && String(s.formatLocale).trim() && s.formatLocale !== 'auto') {
    return String(s.formatLocale).trim();
  }
  const l = String(fallbackLang || s.language || _activeLang || 'de').toLowerCase().slice(0, 2);
  const hc = String(s.homeCountry || '').trim().toUpperCase();
  if (hc) {
    if (hc === 'CH') {
      return ({ de: 'de-CH', fr: 'fr-CH', it: 'it-CH', en: 'en-CH' }[l] || 'de-CH');
    }
    if (COUNTRY_LOCALE_BY_CODE[hc]) {
      return COUNTRY_LOCALE_BY_CODE[hc];
    }
  }
  const sysLoc = getSystemLocale();
  if (sysLoc) return sysLoc;
  return ({ de: 'de-DE', en: 'en-US', fr: 'fr-FR', it: 'it-IT', es: 'es-ES' }[l] || 'de-CH');
};

const formatWithManualSeparators = (num, presetKey, minFrac, maxFrac) => {
  const preset = SEPARATOR_PRESETS[presetKey];
  if (!preset) return null;
  const isNeg = num < 0;
  const absVal = Math.abs(num);
  const fixed = absVal.toFixed(maxFrac);
  const parts = fixed.split('.');
  let intPart = parts[0];
  let fracPart = parts[1] || '';
  if (minFrac < maxFrac && fracPart.length > 0) {
    while (fracPart.length > minFrac && fracPart.endsWith('0')) {
      fracPart = fracPart.slice(0, -1);
    }
  }
  intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, preset.thousands);
  const formatted = fracPart.length > 0 ? `${intPart}${preset.decimal}${fracPart}` : intPart;
  return isNeg ? `-${formatted}` : formatted;
};

const getCurrencyToken = (curCode, displayMode) => {
  const c = String(curCode || 'CHF').toUpperCase();
  if (displayMode === 'symbol') return CURRENCY_SYMBOLS[c] || c;
  return c;
};

const formatNumber = (val, settingsArg = null, opts = {}) => {
  const num = Number(val);
  if (val === null || val === undefined || val === '' || isNaN(num)) return val === 0 ? '0' : String(val ?? '');
  const s = resolveSettings(settingsArg);
  const decSetting = opts.decimals !== undefined ? String(opts.decimals) : String(s.currencyDecimals ?? '2');
  const minFrac = opts.minimumFractionDigits !== undefined
    ? opts.minimumFractionDigits
    : (decSetting === '0' ? 0 : (decSetting === 'auto' ? 0 : 2));
  const maxFrac = opts.maximumFractionDigits !== undefined
    ? opts.maximumFractionDigits
    : (decSetting === '0' ? 0 : 2);

  const curFmt = s.currencyFormat || 'auto';
  if (curFmt && curFmt !== 'auto' && SEPARATOR_PRESETS[curFmt]) {
    return formatWithManualSeparators(num, curFmt, minFrac, maxFrac);
  }
  const loc = getEffectiveLocale(s, opts.lang);
  try {
    return new Intl.NumberFormat(loc, {
      minimumFractionDigits: minFrac,
      maximumFractionDigits: maxFrac
    }).format(num);
  } catch (e) {
    return num.toFixed(maxFrac);
  }
};

const formatCurrency = (val, currency = null, settingsArg = null, opts = {}) => {
  if (val === null || val === undefined || val === '' || isNaN(Number(val))) return val;
  const num = Number(val);
  const s = resolveSettings(settingsArg);
  const cur = String(currency || s.baseCurrency || 'CHF').toUpperCase();
  const loc = getEffectiveLocale(s, opts.lang);
  const curFmt = s.currencyFormat || 'auto';
  const curDisp = s.currencyDisplay || 'auto';
  const curPos = s.currencyPosition || 'auto';
  const decSetting = opts.decimals !== undefined ? String(opts.decimals) : String(s.currencyDecimals ?? '2');
  const minFrac = opts.minimumFractionDigits !== undefined
    ? opts.minimumFractionDigits
    : (decSetting === '0' ? 0 : (decSetting === 'auto' ? 0 : 2));
  const maxFrac = opts.maximumFractionDigits !== undefined
    ? opts.maximumFractionDigits
    : (decSetting === '0' ? 0 : 2);

  if (curFmt === 'auto' && curDisp === 'auto' && curPos === 'auto') {
    try {
      return new Intl.NumberFormat(loc, {
        style: 'currency',
        currency: cur,
        minimumFractionDigits: minFrac,
        maximumFractionDigits: maxFrac
      }).format(num);
    } catch (e) {
      return `${num.toFixed(maxFrac)} ${cur}`;
    }
  }

  let numStr;
  if (curFmt !== 'auto' && SEPARATOR_PRESETS[curFmt]) {
    numStr = formatWithManualSeparators(num, curFmt, minFrac, maxFrac);
  } else {
    try {
      numStr = new Intl.NumberFormat(loc, {
        minimumFractionDigits: minFrac,
        maximumFractionDigits: maxFrac
      }).format(num);
    } catch (e) {
      numStr = num.toFixed(maxFrac);
    }
  }

  const token = curDisp === 'auto' ? cur : getCurrencyToken(cur, curDisp);
  const isNeg = numStr.startsWith('-');
  const absStr = isNeg ? numStr.slice(1) : numStr;

  let effPos = curPos;
  if (effPos === 'auto') {
    effPos = (loc.startsWith('en') || (cur === 'CHF' && loc.startsWith('de-CH'))) ? 'prefix' : 'suffix';
  }
  const body = effPos === 'prefix' ? `${token} ${absStr}` : `${absStr} ${token}`;
  return isNeg ? `-${body}` : body;
};

const parseDateParts = (input) => {
  if (!input) return null;
  if (input instanceof Date) {
    if (isNaN(input.getTime())) return null;
    return { y: input.getFullYear(), m: input.getMonth() + 1, d: input.getDate(), dateObj: input };
  }
  const s = String(input).trim();
  if (!s || s === '-') return null;
  const isoMatch = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    return { y, m, d, dateObj: new Date(y, m - 1, d) };
  }
  const chMatch = s.match(/^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})$/);
  if (chMatch) {
    const d = Number(chMatch[1]);
    const m = Number(chMatch[2]);
    const y = Number(chMatch[3]);
    return { y, m, d, dateObj: new Date(y, m - 1, d) };
  }
  const fallbackDate = new Date(s);
  if (isNaN(fallbackDate.getTime())) return null;
  return { y: fallbackDate.getFullYear(), m: fallbackDate.getMonth() + 1, d: fallbackDate.getDate(), dateObj: fallbackDate };
};

const pad2 = (n) => String(n).padStart(2, '0');

const formatDate = (input, settingsArg = null, fallbackLang = null) => {
  if (!input || input === '-') return '-';
  const parts = parseDateParts(input);
  if (!parts) return String(input);
  const s = resolveSettings(settingsArg);
  const fmt = s.dateFormat || 'auto';
  const dd = pad2(parts.d);
  const mm = pad2(parts.m);
  const yyyy = String(parts.y);

  if (fmt === 'DD.MM.YYYY') return `${dd}.${mm}.${yyyy}`;
  if (fmt === 'YYYY-MM-DD') return `${yyyy}-${mm}-${dd}`;
  if (fmt === 'DD/MM/YYYY') return `${dd}/${mm}/${yyyy}`;
  if (fmt === 'MM/DD/YYYY') return `${mm}/${dd}/${yyyy}`;
  if (fmt === 'D. MMM YYYY') {
    const loc = getEffectiveLocale(s, fallbackLang);
    try {
      const monthShort = parts.dateObj.toLocaleDateString(loc, { month: 'short' });
      return `${parts.d}. ${monthShort} ${yyyy}`;
    } catch (e) {
      return `${dd}.${mm}.${yyyy}`;
    }
  }

  const loc = getEffectiveLocale(s, fallbackLang);
  try {
    return parts.dateObj.toLocaleDateString(loc);
  } catch (e) {
    return `${dd}.${mm}.${yyyy}`;
  }
};

const formatMonthYear = (isoOrYM, settingsArg = null, fallbackLang = null) => {
  if (!isoOrYM || isoOrYM === '-') return '-';
  const s = String(isoOrYM).trim();
  const m = s.match(/^(\d{4})-(\d{1,2})/);
  const dt = m ? new Date(Number(m[1]), Number(m[2]) - 1, 1) : new Date(s);
  if (isNaN(dt.getTime())) return s;
  const loc = getEffectiveLocale(settingsArg, fallbackLang);
  try {
    return dt.toLocaleDateString(loc, { month: 'short', year: 'numeric' });
  } catch (e) {
    return `${pad2(dt.getMonth() + 1)}.${dt.getFullYear()}`;
  }
};

const parseUserDateInput = (rawStr, settingsArg = null) => {
  if (!rawStr) return '';
  const s = String(rawStr).trim();
  if (!s) return '';
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) {
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    const dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d) {
      return `${y}-${pad2(mo)}-${pad2(d)}`;
    }
    return null;
  }
  m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (m) {
    const d = Number(m[1]), mo = Number(m[2]), y = Number(m[3]);
    const dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d) {
      return `${y}-${pad2(mo)}-${pad2(d)}`;
    }
    return null;
  }
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    const sObj = resolveSettings(settingsArg);
    const isUs = sObj.dateFormat === 'MM/DD/YYYY' || (sObj.dateFormat === 'auto' && getEffectiveLocale(sObj).toLowerCase().startsWith('en-us'));
    const a = Number(m[1]), b = Number(m[2]), y = Number(m[3]);
    const mo = isUs ? a : b;
    const d = isUs ? b : a;
    const dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d) {
      return `${y}-${pad2(mo)}-${pad2(d)}`;
    }
    return null;
  }
  return null;
};

const FormatUtils = {
  getSystemLocale,
  syncFromSettings,
  getEffectiveLocale,
  formatNumber,
  formatCurrency,
  formatDate,
  formatMonthYear,
  parseUserDateInput,
  CURRENCY_SYMBOLS,
  SEPARATOR_PRESETS
};

if (typeof window !== 'undefined') {
  window.FinBundleFormat = FormatUtils;
}

module.exports = FormatUtils;
