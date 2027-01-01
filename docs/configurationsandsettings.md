Der zentrale Einstellungsdialog lässt sich im Hauptmenü unter `Datei ➔ Einstellungen` oder über das Fly-In Cockpit aufrufen. FinBundle PRO speichert diese Konfigurationen zusammen mit den Portfoliodaten sicher im verschlüsselten AES-256 Vault.

Folgende Einstellungsbereiche stehen aktuell zur Verfügung:

### 🌍 Allgemein & Lokalisierung
*   **Basiswährung (`baseCurrency`):** Legt die primäre Leitwährung des gesamten Portfolios fest (Standardmäßig auf `CHF` voreingestellt). Sämtliche konsolidierten Berechnungen (Total Wealth) und Fremdwährungen werden in diesen Wert umgerechnet.
*   **Sprache (`language`):** Steuert die Vielsprachigkeit der Applikation und der generierten KI-Widgets. Unterstützt werden Deutsch (`de`), Englisch (`en`), Französisch (`fr`) und Italienisch (`it`).
*   **PDF-Metadaten:** Konfiguration von `userName` (bzw. `ownerName`), `pdfCompanyName` und dem `pdfSubtitle` für personalisierte Deckblätter beim PDF-Export.

### ☁️ API & Marktdaten (finApiKeys)
*   **EODHD API-Key:** Notwendig für den Abruf detaillierter historischer EOD-Kurse, Intraday-Live-Metriken und Fundamentaldaten (Dividendenrendite, KGV, EPS).
*   **Alpha Vantage API-Key:** Dient als Fallback-Schnittstelle für den Abruf von Echtzeitkursen und Basis-Unternehmensdaten.
*   **Statische Wechselkurse (`exchangeRates`):** Definition von Fallback-Werten für Währungspaare, falls die Live-Synchronisation über die Frankfurter API fehlschlägt oder offline gearbeitet wird.

### 🤖 KI & Copilot (aiApiKeys & aiModels)
*   **Copilot Aktivierung (`aiEnabled`):** Globaler Schalter, um die KI-Funktionalitäten und das PDF-Scanner PII-Gate ein- oder auszublenden.
*   **Cloud LLM Keys:** Hinterlegung individueller API-Keys für *OpenAI* (GPT-4o), *Google Gemini* (z.B. Gemini 3.5 Flash) oder *Anthropic* (Claude 3.5 Sonnet).
*   **Lokale Modelle:** Verwaltung eigener Modelle für die Offline-Ausführung (z.B. Registrierung von lokalen Ollama-Runtimes wie `qwen2.5-coder:14b` oder `llama3:latest`).

### 🏷️ System & Kategorisierung
*   **Säule 3a Limit (`pillar3aMaxLimit`):** Festlegung des steuerlich abzugsfähigen Maximalbetrags für das aktuelle Jahr (z.B. 7'258 CHF), um den Ausschöpfungsgrad im Vorsorge-Report präzise zu berechnen.
*   **Asset-Klassen (`assetClasses`):** Verwaltung und Erweiterung der unterstützten Anlageklassen für den Strukturbaum.
*   **Buchungskategorien (`bookingCategories`):** Individualisierung der Dropdown-Auswahlmöglichkeiten für Transaktionen (z.B. Unterkategorien für Einzahlungen oder Abzahlungen).
*   **Chart-Engine (`chartEngine`):** Globale Auswahl der Rendering-Bibliothek (Standard: `echarts`, mit Fallbacks zu `chartjs` oder `plotly`) für die Darstellung in den Standard-Reports und im API LiveEditor.

### Länder-Systeme, Basiswährung & Konten-Migration (v1.0.0)

* **Heimatland / Steuersystem (`homeCountry`):** Auswahl aus **8 Länder-Packs** (`CH`, `DE`, `AT`, `FR`, `IT`, `ES`, `UK`, `US`). Beim Wechsel des Landes werden Basiswährung (`CHF`, `EUR`, `GBP`, `USD`), Erwerbs-/Veranlagungsstatus (z. B. *Alleinstehend / Verheiratet* in DE) und Regionsformat automatisch angepasst.
* **Interaktive Währungs-Migration:** Bestehen bereits Konten in der bisherigen Basiswährung (z. B. Umstieg von `CH/CHF` auf `DE/EUR`), bietet der Einstellungsdialog direkt zwei Optionen:
  1. **Konten auf neue Basiswährung umstellen (1:1):** Setzt bestehende Konten auf die neue Basiswährung (`exchangeRate = 1`), sodass bei jeder Erfassung keine unnötige `CHF ⇄ EUR`-Umrechnung mehr erscheint.
  2. **Als Fremdwährung behalten:** Behält bestehende Konten als echte Fremdwährung (z. B. für Grenzgänger) und passt die Cross-Rates automatisch an.
* **Datums- & Währungsformat:** Im Standardmodus *Auto* richtet sich die Zahlen- und Datumsformatierung direkt nach dem gewählten Heimatland (`de-DE` → `1.234,56 €`, `de-CH` → `CHF 1'234.56`, `en-US` → `$1,234.56`) und kann jederzeit manuell übersteuert werden.

### Nutzerprofile & Plattform-Design

* **3 vordefinierte Profile:** *Basis · Kontoführung* (`design_bookkeeper.js`), *Smart KI · Analyse* (`design_ai.js`) und *PRO · Investor* (`design_pro.js`) — verlustfrei umschaltbar inkl. feingranularer Modul-Overrides.
* **Plattform-Modus:** Automatische Erkennung von Windows, macOS, Linux, Web und Android (Smartphone/Tablet) mit optionaler Umschaltung zwischen Kachel-Hub und Desktop-Strukturbaum.
