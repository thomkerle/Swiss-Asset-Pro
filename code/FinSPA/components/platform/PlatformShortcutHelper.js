/**
 * @file PlatformShortcutHelper.js
 * @description Einheitliche OS-sensitive Tastenkürzel-Darstellung (macOS ⌘ vs. Windows/Linux Strg/Ctrl vs. Android Touch).
 */

const getShortcutStyle = (activePlatform = null) => {
  if (activePlatform?.shortcutStyle) return activePlatform.shortcutStyle;
  if (typeof window !== 'undefined' && window.__finbundleActivePlatform?.shortcutStyle) {
    return window.__finbundleActivePlatform.shortcutStyle;
  }
  if (typeof navigator !== 'undefined') {
    const p = String(navigator.userAgentData?.platform || navigator.platform || navigator.userAgent || '');
    if (/mac|darwin/i.test(p) && !/iphone|ipad|ipod/i.test(p)) return 'cmd';
  }
  return 'ctrl';
};

const formatShortcut = (actionKey, { activePlatform = null, lang = 'de' } = {}) => {
  const style = getShortcutStyle(activePlatform);
  if (style === 'touch') return '';
  const isMac = style === 'cmd';
  const ctrlLabel = lang === 'de' ? 'Strg' : 'Ctrl';

  const map = {
    save: isMac ? '⌘S' : `${ctrlLabel}+S`,
    print: isMac ? '⌘P' : `${ctrlLabel}+P`,
    undo: isMac ? '⌘Z' : `${ctrlLabel}+Z`,
    redo: isMac ? '⌘⇧Z' : `${ctrlLabel}+Y`,
    search: isMac ? '⌘K' : `${ctrlLabel}+K`,
    privacy: isMac ? '⌘⇧P' : `${ctrlLabel}+Shift+P`,
    newBooking: isMac ? '⌘N' : `${ctrlLabel}+N`
  };
  return map[actionKey] || '';
};

const PlatformShortcutHelper = {
  getShortcutStyle,
  formatShortcut
};

if (typeof window !== 'undefined') {
  window.FinBundleShortcuts = PlatformShortcutHelper;
}

module.exports = PlatformShortcutHelper;
