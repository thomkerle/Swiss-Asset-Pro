/**
 * @file platform_linux.js
 * @description Dynamisches OS-Design-Skript für Linux Desktop (.AppImage / .deb / Browser).
 * GTK/Adwaita-nahe Klarheit, Strg-Shortcuts, saubere Fenstersteuerung je nach Frameless-Erkennung.
 */

const platformLinux = {
  id: 'linux',
  scriptName: 'platform_linux.js',
  version: '1.0.0',
  label: { de: 'Linux Desktop', en: 'Linux Desktop', fr: 'Linux Bureau', it: 'Linux Desktop' },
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
      '--fb-os-font': '"Inter", "Cantarell", "Ubuntu", "Noto Sans", system-ui, sans-serif',
      '--fb-os-radius': '0.75rem',
      '--fb-os-touch-min': '32px',
      '--fb-os-tile-gap': '0.75rem'
    },
    dark: {
      '--fb-os-font': '"Inter", "Cantarell", "Ubuntu", "Noto Sans", system-ui, sans-serif',
      '--fb-os-radius': '0.75rem',
      '--fb-os-touch-min': '32px',
      '--fb-os-tile-gap': '0.75rem'
    }
  },
  customCss: `
    html[data-os="linux"] body {
      font-family: var(--fb-os-font);
    }
  `
};

module.exports = platformLinux;
