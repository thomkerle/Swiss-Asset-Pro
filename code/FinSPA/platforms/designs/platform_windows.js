/**
 * @file platform_windows.js
 * @description Dynamisches OS-Design-Skript für Windows 10/11 (Electron / WebView2 / Browser).
 * Fluent-inspirierte Typografie (Segoe UI Variable), rechte Fenster-Buttons (— □ ×) im Frameless-Modus, Strg-Shortcuts.
 */

const platformWindows = {
  id: 'windows',
  scriptName: 'platform_windows.js',
  version: '1.0.0',
  label: { de: 'Windows Desktop', en: 'Windows Desktop', fr: 'Windows Bureau', it: 'Windows Desktop' },
  navigationMode: 'desktop_tree',
  preferTileHub: false,
  defaultReport: null,
  shortcutStyle: 'ctrl',
  windowChrome: {
    showWindowControls: true,
    reserveMacTrafficLights: false,
    draggableTitleBar: true
  },
  interaction: {
    touchFirst: false,
    enableDragSort: true,
    minTouchPx: 32,
    tileGridClass: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
  },
  cssVars: {
    light: {
      '--fb-os-font': '"Segoe UI Variable", "Segoe UI", system-ui, -apple-system, sans-serif',
      '--fb-os-radius': '0.75rem',
      '--fb-os-touch-min': '32px',
      '--fb-os-tile-gap': '0.75rem'
    },
    dark: {
      '--fb-os-font': '"Segoe UI Variable", "Segoe UI", system-ui, -apple-system, sans-serif',
      '--fb-os-radius': '0.75rem',
      '--fb-os-touch-min': '32px',
      '--fb-os-tile-gap': '0.75rem'
    }
  },
  customCss: `
    html[data-os="windows"] body {
      font-family: var(--fb-os-font);
    }
  `
};

module.exports = platformWindows;
