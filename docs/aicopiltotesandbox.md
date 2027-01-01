# AI Plugin Sandbox Architecture & FinSPA_API (v1.0.0)

Der AI Copilot (`AiDashboard.jsx`) und der Plugin-Host (`EditorArea.jsx`) verwandeln natürliche Sprache in interaktive, lokale HTML/SVG/JS-Finanz-Widgets — ohne dass ein externes KI-Modell jemals deine echten Kontostände oder personenbezogenen Daten zu Gesicht bekommt.

![Gehärtete Opaque-Origin-Sandbox, Quarantäne & Vollbild-Portal](./wiki-images/arch-opaque-sandbox-platform.svg)

## 1. Zero-Data-Leakage & Opaque-Origin-Härtung

Die Ausführung generierter KI-Widgets folgt einer mehrstufigen Defense-in-Depth-Architektur:

1. **Strikte Schema-Trennung beim Prompting:** `SystemPrompt.js` überträgt nur die abstrakte Struktur (Schema, konfigurierte Anlageklassen, anonymisierte Knoten-IDs wie `[BANK_1]`) sowie die Host-Plattform-Metadaten (`OS`, `FormFactor`, `Input`, `Viewport`) — niemals Kontostände, Einzelbuchungen, IBANs oder Klarnamen.
2. **Statischer Pre-Execution-Scanner (`ProjectSecurityGuard.js`):** Bevor generierter oder geladener HTML-Code gerendert wird, prüft `scanAiHtml()` auf Netzwerkaufrufe (`fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`), externe `<script src>`/`<img src="http...">`, Host-Ausbrüche (`window.parent`, `window.top`), Storage-Zugriffe und `eval()`/`new Function()`. Kritische Funde sperren das Widget sofort im **Quarantäne-Gate**.
3. **Opaque-Origin-Iframe (`sandbox="allow-scripts"`):** Das Iframe erhält bewusst **kein** `allow-same-origin` und startet mit strikter Content-Security-Policy (`connect-src 'none'`). Selbst im unwahrscheinlichen Fall eines übersehenen Skripts besitzt das Widget keinen Zugriff auf den Host-DOM, keine Cookies, kein `localStorage` und keinen Netzwerk-Egress.
4. **Eingefrorene Datenbrücke (`Object.freeze(window.FinSPA_API)`):** Erst lokal im Browser des Anwenders injiziert `FinSpaApiInject.js` eine tief eingefrorene Read-Only-API mit den echten (unredaktierten) Daten — eine Manipulation des Projektzustands aus dem Widget heraus ist technisch unmöglich.

## 2. Offline-Tailwind & Offline-sichere Inline-SVG-Charts

* **Pre-installed Offline Tailwind CSS:** `ProjectSecurityGuard.buildOfflineTailwindStyleBlock()` injiziert Tailwind-Utility-Klassen vollständig offline — Widgets laden niemals externe CSS-CDNs.
* **Inline-SVG als primäre Chart-Engine:** Da Opaque-Origin-Iframes in Offline-, Electron- und Android-Umgebungen externe Chart-CDNs blockieren können, generiert der Copilot standardmäßig selbstenthaltene Inline-`<svg>`-Charts mit `xmlns`, `viewBox`, `preserveAspectRatio`, `data-pdf-chart="true"` und expliziten Light/Dark-Hex-Farben. Dadurch funktionieren Widgets zu 100 % offline und lassen sich in 2× HiDPI als PDF drucken.
* **Live Dark-Mode-Sync ohne Reload:** Ein Theme-Wechsel in der Host-App sendet `{ type: 'FINSPA_SET_THEME', isDark }` per `postMessage` an alle Inline- und Vollbild-Iframes und löst `FinSPA_API.onThemeChange(cb)` aus.

## 3. Plattformadaptiver Code & Vollbild-Portal (v1.0.0)

Über die neue Plattform-API passen sich KI-Widgets und gespeicherte Plugins dynamisch an **Android Smartphone, Android Tablet, Windows, macOS, Linux und Web** an:

```javascript
const API = window.FinSPA_API || {};
const plat = API.getPlatform ? API.getPlatform() : {
  os: 'web', formFactor: 'desktop', isTouch: false,
  isAndroid: false, isMobile: false, isExpanded: false,
  viewportWidth: window.innerWidth, viewportHeight: window.innerHeight
};

if (API.onPlatformChange) {
  API.onPlatformChange((nextPlat) => {
    // Reagiert sofort auf Vollbild-Toggle, Fenster-Resize oder Tablet-Drehung
  });
}
```

### Optimiertes Vollbild-Portal (`ReactDOM.createPortal`)
Sowohl im Copilot als auch bei gespeicherten Plugins rendert der Vollbildmodus über `ReactDOM.createPortal(..., document.body)` — kein Clipping mehr durch Chat-Scrollcontainer oder CSS-Transforms:
* **Android Smartphone (`< 640 px`):** Randlose Vollbildfläche (`inset-0`) mit `fb-top-bar-safe` und `fb-bottom-nav-safe`.
* **Android Tablet:** Gerundetes Sheet (`inset-2`) mit touch-gerechten Bedienflächen (≥ 36–40 px).
* **Desktop (Windows/macOS/Linux/Web):** Zentriertes Theater-Overlay (`inset-3 lg:inset-5`) mit Backdrop-Klick, direktem **PDF-Export**, **Code-Ansicht-Umschalter**, **Reload** und Schliessen per **`Escape`** (bzw. Android-Zurück-Geste).

## 4. Plugin-Persistenz & Wiederverwendung

Jedes generierte Widget lässt sich per Klick auf **Als Plugin speichern** dauerhaft unter einer Kategorie im Projekt sichern, im Strukturbaum anheften (`★`) und über **Plugins verwalten** als eigenständige HTML-Datei exportieren oder zwischen Projekten austauschen.
