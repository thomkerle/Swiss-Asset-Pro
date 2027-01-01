# 5-Zonen-Layout-Architektur & Android-Oberfläche (v1.0.0)

FinBundle PRO verzichtet bewusst auf verschachtelte Untermenüs und überladene Buchhaltungs-Formulare. Stattdessen nutzt die Desktop-Oberfläche ein klares, ergonomisches **5-Zonen-Cockpit**, während auf **Android-Smartphones und -Tablets** automatisch eine touch-optimierte Kachel-Architektur greift.

![5-Zonen Desktop-Cockpit vs. Android Kachel-Hub](./wiki-images/arch-five-zones-and-android.svg)

## Die 5 Zonen auf Windows, macOS, Linux & Web

### Zone 1: Die Top MenuBar (`MenuBar.jsx`)
Die fixierte dunkle Kopfzeile (`#0f172a`) verankert alle globalen Steuerfunktionen ohne Scroll-Verlust:
* **Projekt- & Dateiaktionen:** Neues Projekt, Öffnen (`.json`/`.zip`), Speichern, Basisverzeichnis verbinden, Undo/Redo-Verlauf und Einstellungen.
* **Live-Vermögens- & FX-Sparklines:** Zeigt den 6-Monats-Verlauf deines Gesamtvermögens in der aktiven Basiswährung sowie ein frei wählbares Währungspaar (z. B. `USD/EUR`, `EUR/CHF`) mit 1-Klick-Refresh und Offline-Anzeige.
* **MarketPulse & Laufband:** Optionales Börsen-Laufband (`MarketRunningBar.jsx`) mit den konfigurierten Leitindizes (z. B. DAX & Euro Stoxx 50 für DE/AT, SMI für CH, S&P 500 für US) und deinen Watchlist-/Depot-Titeln.

### Zone 2: Der Hierarchiebaum (`TreeView.jsx`)
Am linken Bildschirmrand bildet der Strukturbaum dein gesamtes Finanzleben in drei klaren Ebenen ab (**Bank → Kategorie-Ordner → Asset**):
* **Zeitmaschine (Time Machine):** Ein Stichtags-Filter im Baum erlaubt es, das gesamte Vermögen auf jedes beliebige historische Datum zurückzurechnen.
* **Angeheftete Favoriten (`★`):** Häufig genutzte Konten, Depots oder gespeicherte KI-Plugins lassen sich ganz oben fixieren.
* **Drag & Drop & Archivierung:** Assets können per Ziehen zwischen Ordnern umsortiert werden; geschlossene Konten werden archiviert statt gelöscht, sodass historische Jahre 100 % konsistent bleiben.

![Strukturbaum mit Favoriten und Zeitmaschine](./wiki-images/mockup-tree-final.svg)

### Zone 3: Die Center Stage (`EditorArea.jsx`)
Der zentrale Arbeitsbereich passt sich kontextabhängig der Auswahl an:
* **Kontojournal:** Bei Auswahl eines Assets erscheinen Sparkline (Börsenkurs vs. Total Return inkl. Dividenden), Aktionsleiste (`+ Buchung`, `★ Fixstern-Saldo`, `↻ Kurs-Sync`, Mehrfachauswahl) und die chronologische Buchungstabelle.
* **Report-Suite:** Alle 15 Analyse-Reports rendern direkt in der Center Stage mit einheitlicher Druck- und PDF-Export-Steuerung.
* **Spezial-Workspaces:** KI Copilot (`AiDashboard.jsx`), FinBundle Trading Agent (`TradingAgentDashboard.jsx`), API LiveEditor (`ApiLiveEditorDashboard.jsx`), Budget-Dashboard und gespeicherte Plugins.

### Zone 4: Der PropertyEditor (`PropertyEditor.jsx`)
Die rechte Seitenleiste steuert die finanzmathematischen Metadaten des markierten Knotens:
* Anlageklasse (lokalisiert nach Länder-Pack), Währung (`1 : 1`-Badge bei Basiswährung, Live-FX-Feld bei Fremdwährungen), Liquiditäts-Flag, Ticker/ISIN, Dividendenprognose, Kurs-Alarme, Kreditkarten-Limite und IBAN mit 1-Klick-Kopierbutton.

### Zone 5: QuickAgentBar & Fly-In Command Center
* **QuickAgentBar (`QuickAgentBar.jsx`):** Dauerhaft erreichbare Eingabeleiste für Freitext-/Sprachbuchungen, lokale Slash-Befehle (`/privacy`, `/tax`, `/budget`, `/live`), globale Suche (`Ctrl+K`) und die Mitteilungszentrale.
* **Fly-In Drawer:** Über `Ctrl+Space` oder das Cockpit-Icon gleitet ein kompakter Schnellzugriff für zuletzt besuchte Assets, Top-Reports und Schnellsuche ein.

## OS-adaptive Android-Oberfläche (`AndroidAccountTileHub` & `LocationTrailBar`)

Auf Android-Smartphones und -Tablets (sowie schmalen Browser-Fenstern) schaltet `PlatformRegistry.js` automatisch in den mobilen Modus:
1. **AndroidAccountTileHub (`AndroidAccountTileHub.jsx`):** Gruppiert Banken und Konten als großflächige Touch-Kacheln mit direkten Kennzahlen und 1-Tap-Zugang zu Buchungen und Berichten.
2. **LocationTrailBar (`LocationTrailBar.jsx`):** Bietet eine platzsparende Breadcrumb-Navigation mit ausklappbarem Strukturbaum-Popover und Berichts-Schnellwahl.
3. **Safe-Areas & System-Zurück (`finbundle-android-back`):** Alle Dialoge, Sheets, Beleg-Scanner und Vollbild-KI-Widgets respektieren Statusleiste und Gesten-Balken (`fb-top-bar-safe`, `fb-bottom-nav-safe`) und schließen konsistent über die Android-Zurück-Taste.
