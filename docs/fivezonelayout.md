FinBundle PRO verzichtet auf simple tabellarische Ansichten und nutzt stattdessen ein hochgradig modulares *Enterprise Multi-Pane Layout*. Dieses Design ermöglicht eine maximale Datendichte und Effizienz, ohne den Nutzer optisch zu überladen. 

Die Benutzeroberfläche gliedert sich in fünf interaktive Kernzonen:

### 🌐 Zone 1: Die Top MenuBar
Eine persistente, am oberen Bildschirmrand fixierte Navigationsleiste (`MenuBar.jsx`). 
* **Globale Steuerung:** Beinhaltet die Dropdowns für Datei-Aktionen, den Wechsel der Hauptansichten (Vermögen, Budget, Datensicht, API LiveEditor) und das Reporting.
* **Live-Metriken:** Integrierte `MiniSparkline`-SVG-Komponenten visualisieren hier kontinuierlich den konsolidierten Gesamtwert (Total Net Worth) über alle Assets hinweg sowie aktuelle Devisenkurse.

### 🌳 Zone 2: Der Hierarchiebaum (TreeView)
Die linke Seitenleiste ersetzt flache Tabellen durch ein dreistufiges Strukturmodell mit rekursiver Salden-Vererbung.
* **Stufe 1 (Bank / Institut):** Der rechtliche Verwahrort (z.B. UBS, Swissquote). Aggregiert alle Untersalden und bildet Risikoknoten für die Allokation.
* **Stufe 2 (Kategorie / Ordner):** Die logische Gliederung (z.B. Girokonten, Säule 3a), beliebig tief verschachtelbar.
* **Stufe 3 (Asset):** Das buchbare Finanzobjekt (z.B. Apple-Aktie, Sparkonto).

### 🖥️ Zone 3: Die Center Stage (EditorArea)
Das dynamische Herzstück der Applikation (`EditorArea.jsx`), das kontextsensitiv auf Auswahlen im Navigationsbaum reagiert.
* **Bei Asset-Auswahl:** Rendert das chronologische Transaktionsjournal, Sparkline-Graphen der Wertentwicklung und Buttons zur Schnellerfassung von Buchungen.
* **Bei Report-Auswahl:** Lädt spezialisierte Vollbild-Auswertungsmodule (z.B. den `WaterfallReport` oder `TopFlowReport`) inklusive der `UniversalChart`-Graphen.

### ⚙️ Zone 4: Der PropertyEditor
Ein reaktives Panel am rechten Rand (`PropertyEditor.jsx`), das die finanzmathematische DNA jedes Assets steuert.
* Erlaubt Inline-Anpassungen (z.B. Ticker-Symbole, ISIN, Steuerabzüge oder Forward Yields für Dividenden), ohne den Haupt-Workspace in der Mitte zu verdecken. 
* Alle Änderungen werden durch die Auto-Save-Funktion sofort persistiert.

### 🚀 Zone 5: Das Fly-In Cockpit (Command Palette)
Eine verdeckte, überlagernde Ebene für Power-User, die bei Bedarf in den Viewport gleitet.
* **Globaler Schnellzugriff:** Öffnet sich über `Strg + K` (Windows) bzw. `Cmd + K` (macOS).
* Bietet eine globale Suche über alle Assets, Berichte und Kategorien, Schnellaktionen (Beleg-Scanner, API-Sync) sowie direkten Zugriff auf angepinnte KI-Plugins.

---

## ⌨️ Tastatur-Shortcuts (Power-User)

Für eine schnelle und mausfreie Bedienung unterstützt FinBundle PRO folgende globale Tastenkombinationen:

| Windows / Linux | macOS | Aktion |
| :--- | :--- | :--- |
| `Ctrl` + `K` / `Space` | `Cmd` + `K` / `Space` | Fly-In Schnellzugriff (Cockpit) öffnen |
| `Ctrl` + `S` | `Cmd` + `S` | Sofortiger Festplatten-Flush (Save / Krypto-Vault schreiben) |
| `Ctrl` + `N` | `Cmd` + `N` | Neue Buchung im aktuell aktiven Asset anlegen |
| `Ctrl` + `Shift` + `P` | `Cmd` + `Shift` + `P` | Plugin-Verwaltung & KI-Copilot öffnen |
| `Ctrl` + `Shift` + `R` | `Cmd` + `Shift` + `R` | Reporting-Suite aufrufen |

### OS-adaptive Oberfläche & Android-Modus (v1.0.0)

Auf **Android-Smartphones und -Tablets** (sowie schmalen Viewports) schaltet `PlatformRegistry.js` automatisch in eine touch-optimierte Darstellung:

* **Kachel-Hub (`AndroidAccountTileHub.jsx`):** Übersichtliche Bank- und Kontokacheln mit direktem Schnellzugriff auf Buchungen, Berichte und Beleg-Scanner.
* **LocationTrailBar (`LocationTrailBar.jsx`):** Kompakte Navigations-Brotkrumen mit integriertem Strukturbaum-Popover und Berichtswahl.
* **System-Zurück-Integration (`finbundle-android-back`):** Alle Overlays, Drawer, Suche, Mitteilungszentrale und Vollbild-Widgets schliessen konsistent über die Android-Zurück-Geste.
