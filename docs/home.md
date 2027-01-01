# FinBundle PRO (Version 1.0.0) — Architektur & Dokumentations-Startseite

**FinBundle PRO (Version 1.0.0, 2027-ready)** ist eine autarke, offline-first Enterprise-Wealth-Management-Anwendung zur ganzheitlichen Verwaltung von Bankkonten, Kreditkarten, Wertschriftendepots (Aktien, ETFs, Fonds, Krypto), Immobilien, Hypotheken, gesetzlicher/privater Altersvorsorge sowie Haushaltsbudgets.

![FinBundle PRO Zero-Cloud Architektur](./wiki-images/arch-local-first-ecosystem.svg)

## 1. Kernarchitektur (Zero-Cloud & Local-First)

Im Gegensatz zu cloudbasierten Finanzportalen, die Bank-Logins per Aggregator abgreifen oder Vermögensdaten auf fremden Servern speichern, verbleibt die vollständige Datenhoheit bei FinBundle PRO jederzeit auf dem lokalen Endgerät:

| Schicht | Modul | Technische Aufgabe |
|---|---|---|
| **Persistenz & Vault** | `ProjectStorageEngine.js` | Lokale JSON-Dateien, passwortgeschützte **AES-256-ZIP-Vaults** (PBKDF2-HMAC-SHA256, 100'000 Iterationen), W3C File System Access API & 10-fach Backup-Rotation |
| **Rechenkern & Zeitmaschine** | `DataEngine.jsx` | Epochen-isolierter **Fixsternpunkt-Kern**, Split-bereinigte Wertschriftenbestände, `$O(\log B)$` Präfix-Timelines (`createPortfolioEvaluator`) und Devisen-Index |
| **Performance-Engine** | `PerformanceEngine.js` | Bankübliche **TWR** (zeitgewichtet), **XIRR p.a.** (Newton-Raphson + Bisektion) und exakte Zerlegung in Kurseffekt, Währungseffekt (FX) und Dividenden |
| **Länder-Engine (8 Packs)** | `JurisdictionRegistry.js` | Steuersysteme, Vorsorgelimiten, Transaktionskosten-Presets, Broker-Gebühren und PII-Muster für **CH, DE, AT, FR, IT, ES, UK und US** |
| **Profil- & OS-Adapter** | `ProfileRegistry.js`, `PlatformRegistry.js` | 3 dynamische Nutzerprofile (`Basis`, `Smart KI`, `PRO`) und 5 Plattform-Layouts (**Windows, macOS, Linux, Android, Web**) |
| **Sicherheits- & KI-Gate** | `ProjectSecurityGuard.js`, `FinSpaApiInject.js` | Gehärtete Opaque-Origin-Sandbox (`connect-src 'none'`), Quarantäne-Scanner, 8-Länder-PII-Filter, Visual Blackout Canvas & 2nd-Order-Prompt-Injection-Schutz |

## 2. Drei Profile für jeden Anspruch

![Die 3 modularen Nutzerprofile](./wiki-images/arch-five-zones-and-android.svg)

1. **Basis · Kontoführung (`design_bookkeeper.js`):** Konzentriertes Haushalts- und Konten-Cockpit für Girokonten, Sparkonten, Kreditkarten, Daueraufträge, 50/30/20-Budget und CSV/CAMT-Import — ohne Börsen- oder KI-Überladung.
2. **Smart KI · Analyse (`design_ai.js`):** Erweitert die Basis um den **KI-Copilot**, den **multimodalen 2-Pass Beleg-Scanner** (inkl. lokalem Tesseract-OCR & Visual Blackout Canvas) sowie eigene KI-Widgets und Plugins.
3. **PRO · Investor (`design_pro.js`):** Aktiviert das vollständige Enterprise-Ökosystem inkl. aller **15 Standard-Reports**, **API LiveEditor** (EODHD / Alpha Vantage), **Mitteilungszentrale & Börsen-Radar**, **FinBundle Trading Agent** und Watchlist-Simulationen.

## 3. Wichtige Tastatur-Shortcuts (Desktop)

| Tastenkombination | Funktion |
|---|---|
| `Ctrl+K` / `⌘+K` | **Globale Suche** über Banken, Konten, Ticker, ISIN, Buchungskommentare und Budgets |
| `Ctrl+Space` / `Alt+Space` | **Fly-In Command Center** öffnen/schliessen |
| `Ctrl+Z` / `Ctrl+Y` | **Undo / Redo** (mehrstufige Verlaufshistorie über Struktur, Buchungen & Einstellungen) |
| `Ctrl+S` / `⌘+S` | Projekt sofort im verknüpften Basisverzeichnis oder als AES-256-ZIP speichern |
| `Escape` | Aktiven Dialog, Suche, Mitteilungszentrale oder Vollbild-KI-Widget schliessen (auf Android: System-Zurück-Geste) |

## 4. Weiterführende Handbücher

* **Für neue Anwender:** [Einsteiger-Handbuch (HTML Edition)](./finbundle_pro_einsteiger_handbuch.html)
* **Für Power-User & Entwickler:** [Vollständiges Referenzhandbuch (HTML Edition)](./FinbundlePro_Referenzhandbuch.html)
* **Für Datenschutz & Compliance:** [KI-Sicherheits- & Datenschutzaudit](./KI-Sicherheitsaudit.html)
