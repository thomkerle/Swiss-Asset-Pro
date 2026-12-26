/**
 * @file AssetLogo.jsx
 * @description Zentrale, offline-fähige Logo-Komponente für Aktien, ETFs, Krypto & Bankinstitute.
 * - Rendert gecachte 64x64 PNG-Logos in einer kontraststarken weissen Fassung (Light- & Dark-Mode tauglich).
 * - Fällt sauber auf das Standard-Icon (oder optional ein farbiges Monogramm) zurück, falls noch kein Logo geladen ist.
 */

const React = require('react');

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

const rawIcon = safeRequire('./Icons.jsx') || safeRequire('../Icons.jsx');
const Icon = (typeof rawIcon === 'function' ? rawIcon : null) || (({ name, className, size }) => <span className={className} style={{ fontSize: size }}>[{name}]</span>);
const LogoService = safeRequire('../api/LogoService.js') || safeRequire('../../api/LogoService.js') || (typeof window !== 'undefined' && window.LogoService) || null;

const MONOGRAM_PALETTE = [
  'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
  'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300',
  'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
  'bg-violet-100 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300',
  'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/70 dark:text-cyan-300'
];

const getInitials = (node) => {
  const tk = String(node?.ticker || '').trim().toUpperCase().split('.')[0];
  if (tk && tk.length <= 3) return tk;
  const words = String(node?.name || '?').trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return String(words[0] || '?').slice(0, 2).toUpperCase();
};

const hashCode = (str) => {
  let h = 0;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return Math.abs(h);
};

const AssetLogo = ({
  node,
  logoCache,
  enabled = true,
  size = 18,
  fallbackIcon = 'TrendingUp',
  fallbackColor = 'text-blue-500',
  fallbackIconSize = null,
  showMonogram = false,
  rounded = 'rounded-md',
  className = ''
}) => {
  const [imgBroken, setImgBroken] = React.useState(false);

  const resolved = (enabled && LogoService && typeof LogoService.resolveLogoFromCache === 'function')
    ? LogoService.resolveLogoFromCache(node, logoCache)
    : null;

  React.useEffect(() => {
    setImgBroken(false);
  }, [resolved?.src]);

  if (resolved && resolved.src && !imgBroken) {
    const padPx = size <= 18 ? 1 : (size <= 26 ? 2 : 3);
    return (
      <span
        className={`inline-flex items-center justify-center bg-white ${rounded} ring-1 ring-gray-200/90 dark:ring-slate-700 shadow-2xs shrink-0 overflow-hidden select-none ${className}`}
        style={{ width: `${size}px`, height: `${size}px`, padding: `${padPx}px` }}
        title={node?.name || node?.ticker || ''}
      >
        <img
          src={resolved.src}
          alt={node?.ticker || node?.name || 'Logo'}
          onError={() => setImgBroken(true)}
          className="w-full h-full object-contain block"
          draggable={false}
        />
      </span>
    );
  }

  if (showMonogram) {
    const initials = getInitials(node);
    const paletteCls = MONOGRAM_PALETTE[hashCode(node?.ticker || node?.name || '') % MONOGRAM_PALETTE.length];
    const fontSize = Math.max(8, Math.round(size * 0.42));
    return (
      <span
        className={`inline-flex items-center justify-center font-black font-mono ${rounded} ${paletteCls} ring-1 ring-black/5 dark:ring-white/10 shrink-0 select-none ${className}`}
        style={{ width: `${size}px`, height: `${size}px`, fontSize: `${fontSize}px`, lineHeight: 1 }}
        title={node?.name || ''}
      >
        {initials}
      </span>
    );
  }

  return (
    <Icon
      name={fallbackIcon}
      size={fallbackIconSize || Math.max(12, Math.round(size * 0.85))}
      className={`${fallbackColor} shrink-0 ${className}`}
    />
  );
};

if (typeof window !== 'undefined') {
  window.AssetLogo = AssetLogo;
}
module.exports = AssetLogo;
