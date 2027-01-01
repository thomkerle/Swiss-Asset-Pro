/**
 * @file platform_web.js
 * @description Dynamisches OS-Design-Skript für reine Browser-Umgebungen (Fallback).
 */

const platformWeb = {
  id: 'web',
  scriptName: 'platform_web.js',
  version: '1.0.0',
  label: { de: 'Web Browser', en: 'Web Browser', fr: 'Navigateur Web', it: 'Browser Web' },
  navigationMode: 'desktop_tree',
  preferTileHub: false,
  defaultReport: null,
  shortcutStyle: 'ctrl',
  windowChrome: {
    showWindowControls: false,
    reserveMacTrafficLights: false,
    draggableTitleBar: false
  },
  interaction: {
    touchFirst: false,
    enableDragSort: true,
    minTouchPx: 34,
    tileGridClass: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
  },
  cssVars: {
    light: {
      '--fb-os-font': 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
      '--fb-os-radius': '0.8rem',
      '--fb-os-touch-min': '34px',
      '--fb-os-tile-gap': '0.75rem'
    },
    dark: {
      '--fb-os-font': 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
      '--fb-os-radius': '0.8rem',
      '--fb-os-touch-min': '34px',
      '--fb-os-tile-gap': '0.75rem'
    }
  },
  customCss: ''
};

module.exports = platformWeb;
