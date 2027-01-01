Der AI Copilot (implementiert in der `AiDashboard.jsx`) ermöglicht die dynamische Generierung maßgeschneiderter Finanz-Auswertungen und interaktiver Dashboards per Texteingabe (Prompting). 

Anstatt auf starre Reports beschränkt zu sein, können Nutzer mit der KI eigene HTML/JS-Widgets generieren, die tief in die FinBundle-Architektur integriert sind.

### Zero-Data-Leak & Sandbox-Sicherheit
Das fundamentale Prinzip des Copiloten ist die strikte Trennung von Code-Generierung und Daten-Verarbeitung. 
* **Keine Exfiltration:** Cloud-LLMs erhalten über den System-Prompt lediglich die Struktur-Definitionen (Schnittstellen) der Applikation, aber **niemals** reale Salden, IBANs oder Transaktionsdetails.
* **Lokale Iframe-Sandbox:** Die KI liefert reinen Code zurück, der clientseitig in einem strikt isolierten `<iframe sandbox="allow-scripts">` gerendert wird.
* **Data Injektion:** Über das Modul `FinSpaApiInject.js` werden die echten Portfolio-Daten lokal auf dem Endgerät (im RAM) direkt in das Widget injiziert. 

### Unterstützte KI-Runtimes
Das System unterstützt eine hybride Modell-Architektur:
1. **Lokal & Autark (Ollama):** Maximale Privatsphäre durch lokale Ausführung von Modellen wie *Qwen 2.5 Coder* oder *Llama 3* auf der eigenen Hardware.
2. **Cloud-APIs:** Für komplexere Code-Generierungen können API-Keys für *OpenAI (GPT-4o)*, *Google Gemini (3.5 Flash)* oder *Anthropic (Claude 3.5 Sonnet)* in den Einstellungen hinterlegt werden. Anpassbare Parameter wie Modell-Temperatur und Kontextfenster (bis zu 32K Tokens) steuern die Ausgabe.

### Der System-Prompt Contract
Der `SystemPrompt.js` orchestriert die KI mit einem harten Regelwerk:
* **Vorinstallierte Bibliotheken:** Die KI wird angewiesen, nur die im System bereits gebündelten Bibliotheken (Tailwind CSS, ECharts, Chart.js, Plotly) zu nutzen.
* **Vielsprachigkeit:** Jedes generierte Widget muss nativ die vier Kernsprachen (Deutsch, Englisch, Französisch, Italienisch) über ein integriertes I18N-Wörterbuch unterstützen.
* **PDF-Fähigkeit:** Um mit der nativen `PdfToolkit`-Engine zu harmonieren, wird die KI gezwungen, spezifische Vektor-KPIs und Parameter-Arrays zurückzugeben anstatt verschwommene HTML-Screenshots zu generieren.
* **Temporäre Szenarien:** Die Sandbox erlaubt Was-wäre-wenn-Analysen durch virtuelle Buchungen oder Asset-Modifikationen, ohne den realen Portfolio-Status zu verändern.

### Plugin-Persistenz & Sharing
Einmal generierte und validierte Reports müssen nicht jedes Mal neu erzeugt werden.
* **Speichern:** Sie lassen sich dauerhaft als Plugin im System verankern und im "Fly-In Cockpit" anheften.
* **Teilen:** Über den Plugin-Manager können Nutzer ihre Add-Ins als `.finplugin.json` Dateien exportieren und sicher mit der Community teilen, da diese Dateien nur die Auswertungslogik, aber keine Nutzerdaten enthalten.

### Plattformadaptiver Code, Opaque-Origin-Härtung & Vollbild-Portal (v1.0.0)

* **Opaque-Origin-Sandbox & `ProjectSecurityGuard.js`:** Alle generierten Widgets und gespeicherten Plugins laufen mit `sandbox="allow-scripts"` (ohne `allow-same-origin`) und strikter CSP (`connect-src 'none'`). Verdächtiger Code (Netzwerkaufrufe, Host-Zugriffe, `eval`) wird automatisch unter Quarantäne gestellt.
* **Laufzeit-Plattform-API (`FinSPA_API.getPlatform()`):** Widgets lesen zur Laufzeit `os` (`android`, `windows`, `macos`, `linux`, `web`), `formFactor` (`phone`, `tablet`, `desktop`), `isTouch`, `isExpanded` und Viewport-Dimensionen aus und reagieren über `FinSPA_API.onPlatformChange(cb)` live auf Vollbildwechsel und Tablet-Drehungen.
* **Optimiertes Vollbild-Portal:** Sowohl im KI-Copilot als auch in gespeicherten Plugins öffnet das vergrösserte Widget über ein `ReactDOM.createPortal` — auf Smartphones randlos innerhalb der Safe-Areas, auf Tablets als gerundetes Overlay und auf Desktop als zentriertes Theater-Fenster (schliessbar per `Escape` oder Android-Zurück-Taste) inkl. direktem PDF-Export und Code-Umschalter.
* **Offline-Tailwind & Inline-SVG:** Tailwind CSS wird 100 % offline injiziert; Inline-SVG-Charts funktionieren auch ohne Internetverbindung und werden beim PDF-Export in 2× HiDPI gerastert.
