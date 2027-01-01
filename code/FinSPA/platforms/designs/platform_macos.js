/**
 * @file platform_macos.js
 * @description Dynamisches OS-Design-Skript für macOS (Apple Silicon & Intel / Electron / Safari).
 * Reserviert 76px links für macOS-Ampelbuttons im Frameless-Modus, zeigt ⌘-Shortcuts und Apple-Systemtypografie.
 */

const platformMacOS = {
  id: 'macos',
  scriptName: 'platform_macos.js',
  version: '1.0.0',
  label: { de: 'macOS Desktop', en: 'macOS Desktop', fr: 'macOS Bureau', it: 'macOS Desktop' },
  navigationMode: 'desktop_tree',
  preferTileHub: false,
  defaultReport: null,
  shortcutStyle: 'cmd',
  windowChrome: {
    showWindowControls: false,
    reserveMacTrafficLights: true,
    draggableTitleBar: true
  },
  interaction: {
    touchFirst: false,
    enableDragSort: true,
    minTouchPx: 30,
    tileGridClass: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
  },
  cssVars: {
    light: {
      '--fb-os-font': '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", system-ui, sans-serif',
      '--fb-os-radius': '0.85rem',
      '--fb-os-touch-min': '30px',
      '--fb-os-tile-gap': '0.75rem'
    },
    dark: {
      '--fb-os-font': '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", system-ui, sans-serif',
      '--fb-os-radius': '0.85rem',
      '--fb-os-touch-min': '30px',
      '--fb-os-tile-gap': '0.75rem'
    }
  },
  customCss: `
    html[data-os="macos"] body {
      font-family: var(--fb-os-font);
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }
  `
};

module.exports = platformMacOS;
