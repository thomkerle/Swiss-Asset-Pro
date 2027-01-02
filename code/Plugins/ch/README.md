# FinBundle PRO — Official Plugin Suite (v1.0.0)

Offizielles, 100 % offline-fähiges, 4-sprachiges (DE / EN / FR / IT) und **Security-Check-verifiziertes** Plugin-Set für **FinBundle PRO v1.0.0**.

Alle Plugins laufen vollständig isoliert in der gehärteten **Opaque-Origin-Sandbox** (`sandbox="allow-scripts"`, `connect-src 'none'`), benötigen **keine externen CDNs**, passen sich automatisch an **Light- & Dark-Mode** sowie **Desktop, Tablet, Android & Vollbild** an und unterstützen den **1-Klick-PDF-Export** (`FinSPA_API.exportPdfReport`).

---

## Schnell-Import in FinBundle PRO (1 Klick)

1. Öffne in **FinBundle PRO** den Bereich **Berichte → Plugins & Add-Ins verwalten** (oder über das Menü **Plugins**).
2. Klicke oben rechts auf **«Plugin importieren»**.
3. Wähle entweder:
   - **`FinBundle_Pro_Official_Plugin_Bundle_v1.0.0.json`** → importiert **alle 8 Plugins in einem Klick** (`FINBUNDLE_PLUGIN_BUNDLE`), oder
   - eine beliebige Einzeldatei aus **`individual/*.finplugin.json`** (`FINBUNDLE_PLUGIN`).

---

## Enthaltene Plugins (8 Module)

| # | Datei | Plugin-Titel | Kategorie | Highlights & Interaktion |
|---|---|---|---|---|
| 1 | `01_FIRE_MonteCarlo_Simulator.finplugin.json` | **FIRE & Monte-Carlo Simulator** | FIRE & Zukunft | 500 stochastische Pfade (Geometrische Brownsche Bewegung), P10/P25/Median/P75/P90-Konfidenzband (SVG), Erfolgswahrscheinlichkeits-Gauge, Lean/Regular/Fat/Coast-FIRE, Inflation (Real/Nominal) & geplante Lebens-Szenarien |
| 2 | `02_Vorsorge_3Saeulen_Rentenplaner.finplugin.json` | **3-Säulen Vorsorge & Renten-Cockpit** | Vorsorge & Rente | 2. Säule (BVG/PK), Säule 3a (2027-Limits & Steuerersparnis-Rechner) & Privatvermögen/3b, gestapelter Kapitalaufbau, Umwandlungssatz, SWR & monatliche Rentenlücken-Analyse |
| 3 | `03_Dividenden_Cashflow_Schneeball.finplugin.json` | **Dividenden-Schneeball & Einkommens-Matrix** | Dividenden & Erträge | 12-Monats-Ausschüttungskalender (Brutto/Netto), DRIP-Schneeball-Simulation, Intervall-Filter (`monthly`/`quarterly`/`semi-annual`/`annual`) & echte Deckungs-Matrix deiner Budget-Fixkosten |
| 4 | `04_Portfolio_Stresstest_RisikoRadar.finplugin.json` | **Portfolio Stresstest & Risiko-Radar** | Risiko & Analyse | 1-Klick-Krisen-Presets (2008, 2020, Zinsschock, FX-Schock) + 4 Schock-Regler (Aktien, Krypto, Immobilien, FX), HHI-Diversifikations-Score, Klumpenrisiko-Radar & Vorher/Nachher-Vergleich |
| 5 | `05_Rebalancing_Sparplan_Autopilot.finplugin.json` | **Rebalancing & Sparplan-Autopilot** | Strategie & Allokation | 4 Strategie-Vorlagen + freie Zielgewicht-Regler (automatisch auf 100 % normiert), Umschaltung *«Nur Neugeld (steuerfrei)»* vs. *«Voll-Rebalancing»*, Ist/Ziel-Drift-SVG & konkreter Kauf-/Verkaufsplan |
| 6 | `06_Cashflow_Sparquote_AboDetektiv.finplugin.json` | **Cashflow, Sparquote & Abo-Detektiv** | Budget & Cashflow | 6/12/24-Monats-Cashflow-Historie, Top-Ausgabenkategorien, Kreditkarten-Limiten & interaktiver **Was-wäre-wenn Abo-Optimierer** (10-Jahres-Zinseszins-Potenzial bei 6 % p.a.) |
| 7 | `07_Gebuehren_Renditebremse_Audit.finplugin.json` | **Gebühren- & Renditebremsen-Audit** | Kosten & Performance | Auswertung aller verbuchten Courtage-/Stempelsteuer-/Depotgebühren, 30-Jahres-TER-Fee-Drag-Simulator (Low-Cost vs. hohe Gebühren) & Wertschriften-ROI-Effizienz-Tabelle |
| 8 | `08_Steuer_Jahresend_Cockpit.finplugin.json` | **Steuer- & Jahresend-Optimierer** | Steuern & Abschluss | Steuerbares Reinvermögen vs. steuerfreier Vorsorge-Schutzschild, Jahresauswahl, Grenzsteuer- & Vermögenssteuer-Schätzer, 3a-Restpotenzial & **Tax-Loss-Harvesting-Kandidaten** |

---

## Sicherheits- & Qualitätsgarantie

- **Status `clean` (0 kritische Funde, 0 Warnungen):** Geprüft gegen sämtliche Regeln von `FinSPA/utils/ProjectSecurityGuard.js`.
- **100 % Offline:** Keine externen `<script src>`-, `<link>`-, `fetch()`- oder Bild-Aufrufe — alle Diagramme sind selbsttragende Vektor-SVGs (`data-pdf-chart="true"`).
- **Keine Daten-Speicherung im Widget:** Kein Zugriff auf `localStorage`, `sessionStorage`, `window.parent` oder API-Keys; rein lesende `FinSPA_API`.
- **4 Sprachen & Multi-Plattform:** Automatische Umschaltung zwischen **Deutsch, Englisch, Französisch und Italienisch** sowie responsives Layout für Windows, macOS, Linux, Web, Android Smartphone & Tablet.

## Lizenz

Open Source (gleich wie das Haupt-Repository `thomkerle/Swiss-Asset-Pro`). Keine Finanz-, Anlage- oder Steuerberatung.
