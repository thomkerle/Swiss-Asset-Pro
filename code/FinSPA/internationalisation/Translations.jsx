/**
 * @file Translations.jsx
 * @description Schlanker RC10-Loader für die 4 ausgelagerten JSON-Sprachpakete (DE, EN, FR, IT).
 * Verhindert die 500-KB Babel-Deoptimierung und beschleunigt den App-Start.
 */

const loadLangJson = (relPath, keySuffix) => {
  try {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const keys = Object.keys(window.__FinSPAModules);
      const found = keys.find(k => k === keySuffix || k.endsWith('/' + keySuffix));
      if (found && typeof window.require === 'function') return window.require(found);
    }
  } catch (e) {}
  try {
    return require(relPath);
  } catch (e) {
    console.error('[Translations] Sprachpaket konnte nicht geladen werden:', relPath, e);
    return {};
  }
};

const i18n = {
  de: loadLangJson('./i18n/translations_de.json', 'internationalisation/i18n/translations_de.json'),
  en: loadLangJson('./i18n/translations_en.json', 'internationalisation/i18n/translations_en.json'),
  fr: loadLangJson('./i18n/translations_fr.json', 'internationalisation/i18n/translations_fr.json'),
  it: loadLangJson('./i18n/translations_it.json', 'internationalisation/i18n/translations_it.json')
};

module.exports = i18n;
