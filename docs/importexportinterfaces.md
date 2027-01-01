# Import- & Export-Schnittstellen (v1.0.0)

FinBundle PRO vermeidet jeden Vendor Lock-in: Sämtliche Daten lassen sich in offenen Standardformaten importieren, lokal sichern und für Steuerberater, Treuhänder oder die eigene Archivierung in druckfertiger Qualität exportieren.

![Multimodaler 2-Pass Beleg-Scanner und Import-Pipeline](./wiki-images/arch-2pass-scanner-blackout.svg)

## 1. Datenimport (Migration & laufende Erfassung)

| Schnittstelle | Modul | Typischer Einsatzzweck | Datenschutz-Stufe |
|---|---|---|---|
| **Standard CSV-Wizard** | `CsvImportWizard.jsx` | Kontoauszüge & Broker-Exporte beliebiger Banken inkl. Spalten-Mapping, Datums-/Zahlenformat-Erkennung, Multiset-Duplikatprüfung & Broker-Presets (`BrokerCsvPresets.js`) | **100 % Lokal (Offline)** |
| **CAMT.053 / ISO-20022 XML** | `CsvImportWizard.jsx` | Strukturierte elektronische Bankauszüge (CH/DE/AT/EU-Banken) inkl. Sammelbuchungs-Aufschlüsselung | **100 % Lokal (Offline)** |
| **Parqet CSV-Import** | `ParqetCsvImport.jsx` | Schnelle Depot-Migration aus Parqet (Käufe, Verkäufe, Dividenden, Gebühren, Steuern & Bankzuordnung) | **100 % Lokal (Offline)** |
| **2-Pass Beleg-Scanner (PDF/Bild/Kamera)** | `PdfScanner.jsx` | Dividendenabrechnungen, Börsenbelege, Kreditkartenrechnungen & PK-Ausweise (Weg A: 100 % lokales Tesseract-OCR + Ollama; Weg B: Vision-KI mit Visual Blackout Canvas) | **Lokal oder PII-geschwärzt** |
| **Projekt-Import (`.json` / `.zip`)** | `ProjectStorageEngine.js` | Wiederherstellung verschlüsselter AES-256-ZIP-Vaults oder Klartext-JSON-Projekte inkl. automatischer Schema-Migration & `ProjectSecurityGuard`-Prüfung | **100 % Lokal** |

## 2. Datenexport & Reporting

| Export-Format | Modul | Funktionsumfang |
|---|---|---|
| **AES-256 ZIP Vault (`.zip`)** | `ProjectStorageEngine.js` | Vollständiges, komprimiertes und mit PBKDF2 + AES-256 verschlüsseltes Projekt-Backup inkl. Plugins, Szenarien und Logo-Cache |
| **Offenes Projekt-JSON (`.json`)** | `ProjectStorageEngine.js` | Menschenlesbare, vollständige Projektdatei (ideal für Versionskontrolle oder eigene Skripte) |
| **PDF-Einzelreport & Gesamtreport** | `PdfToolkit.jsx`, `PdfExportEngine.jsx`, `FullPdfOrchestrator.jsx` | Druckfertiges A4-Reporting mit Deckblatt, KPI-Kopfzeilen, 2× HiDPI gerasterten SVG-/ECharts-Grafiken, Tabellen und automatischen Seitenumbrüchen — auch direkt aus KI-Widgets (`FinSPA_API.exportPdfReport`) |
| **Formatierte Excel-Arbeitsmappe (`.xlsx`)** | `ExcelExportEngine.jsx` | Mehrblättrige ExcelJS-Arbeitsmappe mit Vermögensübersicht, Buchungsjournal, Dividenden-Auswertung, Wertschriften-Performance und Steuer-Zusammenfassung |
| **Kontojournal CSV / PDF** | `FormModal.jsx` | Zeitraum-gefilterter Export einzelner Konten inkl. Summenzeilen (Ein, Aus, Netto) |
| **Plugin-Export (`.html`)** | `EditorArea.jsx` | Export selbst generierter KI-Widgets als eigenständige, wiederverwendbare Plugin-Dateien |

## 3. Empfohlene Backup-Strategie (3-2-1-Regel)

1. **Basisverzeichnis aktivieren:** Verbinde unter *Einstellungen → Allgemein* einen lokalen Ordner (oder ein verschlüsselt synchronisiertes NAS-Verzeichnis) und belasse **Auto-Backup beim Speichern (max. 10 Versionen)** aktiv.
2. **AES-256-Vault für Cloud/USB:** Nutze als Speichermethode **ZIP (AES-256)**, wenn die Projektdatei auf einem USB-Stick, einem NAS oder einem privaten Sync-Ordner abgelegt wird.
3. **Jahresabschluss archivieren:** Exportiere nach jeder Steuererklärung einmal den **PDF-Gesamtreport** und die **Excel-Arbeitsmappe** als unveränderlichen Jahresbeleg.
