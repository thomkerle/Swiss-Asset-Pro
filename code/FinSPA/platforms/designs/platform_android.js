/**
 * @file platform_android.js
 * @description Dynamisches OS-Design-Skript für Android (Smartphone & Tablet / Capacitor) — RC16 Welle 4.
 * Aktiviert konsequentes Kachel-Drilldown, Material-3 Touch-Ziele (>= 44px), 0ms Tap-Reaktion
 * (touch-action: manipulation), sichtbare Touch-Aktionen (kein Hover-Zwang) und Safe-Area-Insets.
 */

const platformAndroid = {
  id: 'android',
  scriptName: 'platform_android.js',
  version: '1.1.0',
  label: { de: 'Android (Touch & Kacheln)', en: 'Android (Touch & Tiles)', fr: 'Android (Tactile & Tuiles)', it: 'Android (Touch & Riquadri)' },
  navigationMode: 'tile_hub',
  preferTileHub: true,
  defaultReport: 'accountsHub',
  shortcutStyle: 'touch',
  windowChrome: {
    showWindowControls: false,
    reserveMacTrafficLights: false,
    draggableTitleBar: false
  },
  interaction: {
    touchFirst: true,
    enableDragSort: false,
    minTouchPx: 44,
    tileGridClass: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
  },
  cssVars: {
    light: {
      '--fb-os-font': '"Roboto", system-ui, -apple-system, sans-serif',
      '--fb-os-radius': '1.15rem',
      '--fb-os-touch-min': '44px',
      '--fb-os-tile-gap': '0.75rem',
      '--fb-os-surface-elev': '0 2px 10px rgba(15, 23, 42, 0.06)'
    },
    dark: {
      '--fb-os-font': '"Roboto", system-ui, -apple-system, sans-serif',
      '--fb-os-radius': '1.15rem',
      '--fb-os-touch-min': '44px',
      '--fb-os-tile-gap': '0.75rem',
      '--fb-os-surface-elev': '0 4px 16px rgba(2, 6, 23, 0.45)'
    }
  },
  customCss: `
    html[data-os="android"] body,
    html[data-nav-mode="tile_hub"] body {
      font-family: var(--fb-os-font);
      -webkit-tap-highlight-color: transparent;
      overscroll-behavior-y: contain;
    }
    html[data-os="android"] button,
    html[data-os="android"] a,
    html[data-os="android"] select,
    html[data-os="android"] input,
    html[data-input="touch"] button,
    html[data-input="touch"] select,
    html[data-input="touch"] input {
      touch-action: manipulation;
    }
    html[data-os="android"] .finspa-scrollbar,
    html[data-os="android"] .custom-tree-scrollbar,
    html[data-input="touch"] .finspa-scrollbar,
    html[data-input="touch"] .custom-tree-scrollbar {
      -webkit-overflow-scrolling: touch;
      scroll-behavior: smooth;
    }
    html[data-os="android"] .fb-android-tile,
    html[data-nav-mode="tile_hub"] .fb-android-tile {
      border-radius: var(--fb-os-radius, 1.15rem);
      box-shadow: var(--fb-os-surface-elev, 0 2px 10px rgba(15, 23, 42, 0.06));
      transition: transform 0.12s ease, box-shadow 0.15s ease, border-color 0.15s ease;
    }
    html[data-os="android"] .fb-android-tile:active,
    html[data-nav-mode="tile_hub"] .fb-android-tile:active {
      transform: scale(0.985);
    }
    /* Hover-only Buttons (Edit/Delete/Pin) auf Touch-Geräten & Android immer tippbar halten */
    @media (hover: none), (pointer: coarse) {
      .group .group-hover\:opacity-100 {
        opacity: 0.92 !important;
      }
      .group .group-hover\:opacity-60 {
        opacity: 0.55 !important;
      }
    }
    html[data-os="android"] .group .group-hover\:opacity-100 {
      opacity: 0.92 !important;
    }
    html[data-os="android"] .fb-touch-field,
    html[data-nav-mode="tile_hub"] .fb-touch-field {
      min-height: 42px;
      font-size: 14px;
    }
    html[data-os="android"] .fb-touch-btn,
    html[data-nav-mode="tile_hub"] .fb-touch-btn {
      min-height: 40px;
    }
    .fb-top-bar-safe {
      padding-top: var(--fb-safe-top, env(safe-area-inset-top, 0px));
    }
    .fb-modal-top-safe {
      padding-top: calc(var(--fb-safe-top, env(safe-area-inset-top, 0px)) + 0.75rem);
    }
    html[data-os="android"] .fb-bottom-nav-safe,
    .fb-bottom-nav-safe {
      padding-bottom: var(--fb-safe-bottom, env(safe-area-inset-bottom, 0px));
    }
    html[data-os="android"] .fb-fab-safe {
      bottom: calc(4.25rem + var(--fb-safe-bottom, env(safe-area-inset-bottom, 0px)));
    }
    /* Android Dialoge im einheitlichen Market-Pulse-Kartenstil (4 abgerundete Ecken, Touch-Formulare >= 42px) */
    @keyframes fbAndroidSheetUp {
      from { transform: scale(0.98) translateY(8px); opacity: 0.78; }
      to   { transform: scale(1) translateY(0); opacity: 1; }
    }
    [data-android-sheet="true"] {
      animation: fbAndroidSheetUp 0.16s cubic-bezier(0.2, 0.9, 0.3, 1);
    }
    [data-android-sheet="true"] input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]),
    [data-android-sheet="true"] select {
      min-height: 42px;
      font-size: 14px;
      border-radius: 0.75rem;
    }
    [data-android-sheet="true"] textarea {
      font-size: 14px;
      border-radius: 0.75rem;
    }
    [data-android-sheet="true"] input[type="checkbox"],
    [data-android-sheet="true"] input[type="radio"] {
      width: 1.125rem;
      height: 1.125rem;
    }
    [data-android-sheet="true"] .fb-sheet-footer {
      padding-bottom: max(0.85rem, var(--fb-safe-bottom, env(safe-area-inset-bottom, 0px)));
    }
    [data-android-sheet="true"] .fb-sheet-footer button {
      min-height: 42px;
      border-radius: 0.75rem;
    }
  `
};

module.exports = platformAndroid;
