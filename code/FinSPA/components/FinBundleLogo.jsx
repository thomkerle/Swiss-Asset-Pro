/**
 * @file FinBundleLogo.jsx
 * @description Zentrales, GPU-beschleunigtes FinBundle PRO Vektor-Logo (RC10).
 */

const React = require('react');

const FinBundleLogo = ({ className = "h-24 w-24", inverted = false }) => (
  <svg viewBox="0 0 100 100" className={`overflow-visible ${className}`}>
    <circle cx="50" cy="50" r="44" stroke={inverted ? "#ffffff" : "#2563eb"} strokeOpacity={inverted ? "0.9" : "1"} strokeWidth="5" fill="none" className="logo-pulse-circle" />
    <path d="M 28 62 L 42 72 L 68 42" stroke={inverted ? "#34d399" : "#10b981"} strokeWidth="6.5" fill="none" strokeLinecap="round" strokeLinejoin="round" className="logo-glow-path" />
    <path d="M 54 42 L 68 42 L 68 56" stroke={inverted ? "#34d399" : "#10b981"} strokeWidth="6.5" fill="none" strokeLinecap="round" strokeLinejoin="round" className="logo-glow-path" />
    <rect x="36" y="32" width="7.5" height="7.5" rx="2" fill={inverted ? "#34d399" : "#10b981"} className="logo-float-rect1" />
    <rect x="52" y="22" width="7.5" height="7.5" rx="2" fill={inverted ? "#6ee7b7" : "#10b981"} className="logo-float-rect2" />
  </svg>
);

module.exports = FinBundleLogo;
