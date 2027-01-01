# Die 15 Standard-Reports & High-Speed Performance-Engine (v1.0.0)

FinBundle PRO enthält 15 spezialisierte Analyseberichte, die alle 100 % lokal aus deinem Projektbaum berechnet werden, die eingestellte `baseCurrency` respektieren und sowohl einzeln als auch gebündelt im **PDF-Gesamtreport** (`FullPdfOrchestrator.jsx`) oder als formatierte **Excel-Arbeitsmappe** (`ExcelExportEngine.jsx`) exportiert werden können.

![O(log B) Performance-Engine, TWR/XIRR und Rendite-Attribution](./wiki-images/arch-performance-twr-xirr.svg)

## 1. Bestandesreports (Vermögensstatus & Stichtage)

| Report | Kernfrage | Wichtige Kennzahlen & Visualisierungen |
|---|---|---|
| **Vermögensübersicht** (`AssetOverviewReport`) | Wie setzt sich mein gesamtes Nettovermögen per Stichtag zusammen? | Hierarchische Bank-/Kategorie-Aufstellung, Bruttovermögen minus Schulden/Hypotheken, Liquiditätsanteil |
| **Asset-Allokation** (`AllocationReport`) | Wo bestehen Klumpenrisiken nach Klasse, Bank oder Währung? | Verteilungs-Charts nach Anlageklasse, Bank (Gegenparteienrisiko), Währungsexposure & Konzentrations-Gauge |
| **Liquiditätsplanung** (`LiquidityReport`) | Wie viele Monate deckt mein sofort verfügbarer Notgroschen? | Liquide Mittel (`isAssetLiquid`), Notgroschen-Reichweite gegen monatliche Fixkosten, Semi-Gauge-Anzeige |
| **Historische Entwicklung** (`HistoryReport`) | Wie hat sich mein Gesamtvermögen über Monate und Jahre entwickelt? | Monatsend-Zeitreihe (Gesamt vs. Liquide vs. Investiert), Trendlinien & Drawdown-Analyse |
| **Steuerreport** (`TaxReport`) | Welche Zahlen gehören in die jährliche Steuererklärung? | Länderspezifisches Steuerjahr (CH/DE/AT/FR/IT/ES/US 31.12., UK 05.04.), steuerbares Vermögen, steuerfreie Vorsorge, Brutto-Dividenden, anrechenbare Quellensteuern & Zinserträge |

## 2. Bewegungs-, Performance- & Ertragsreports

| Report | Kernfrage | Wichtige Kennzahlen & Visualisierungen |
|---|---|---|
| **Wertschriften Performance** (`SecuritiesPerformanceReport`) | Wie hoch ist meine reale Depotrendite — getrennt nach Kurs, FX und Dividenden? | **O(log B)-Evaluator**, **TWR** (kumuliert & p.a.), **XIRR p.a.**, **Rendite-Attribution** (Kurseffekt + FX-Effekt + Dividenden = Total Return), Gewinner/Verlierer-Chart, Einzelpositions-Ranking & Monatshistorie |
| **Vorsorge Performance** (`PensionPerformanceReport`) | Wie entwickeln sich 2. Säule, Säule 3a / Rürup / ISA / 401(k) & 3b? | Multi-Ring-Fortschritt gegen länderspezifische Jahreslimiten (inkl. CH 2027-Erhöhung 7'373 / 36'864), Einzahlungs-Tracker, Nachzahlungs-Potenzial, TWR/XIRR & Renten-Hochrechnung |
| **Dividendenkalender** (`DividendCalendarReport`) | Wann fliessen in den nächsten 12 Monaten welche Ausschüttungen? | 12-Monats-Zahltage-Kalender (Brutto & Netto nach Quellensteuer), Gruppierung nach Intervall (`monthly`, `quarterly`, `semi-annual`, `annual`) und Währung |
| **Passives Einkommen** (`PassiveIncomeReport`) | Wie hoch ist mein realer passiver Cashflow aus Dividenden, Zinsen & Mieten? | 12-Monats-Heatmap (Saisonalität), Jahresvergleich (YoY), monatlicher Durchschnitt & Deckungsgrad der Fixkosten |
| **Kategorie-Flow** (`CategoryFlowReport`) | Wie haben sich einzelne Ordner und Anlageklassen im Zeitraum verändert? | Startwert vs. Endwert je Kategorie, Zu-/Abflüsse und Netto-Veränderung |
| **Wasserfall-Analyse** (`WaterfallReport`) | Was genau erklärt den Vermögenssprung von Startdatum zu Enddatum? | Vermögensbrücke: Startvermögen + Einnahmen − Ausgaben + Marktperformance/Bewertung = Endvermögen |
| **Buchungsanalyse** (`BookingAnalysisReport`) | Wohin fliesst mein Geld nach Buchungskategorien? | Einnahmen vs. Ausgaben nach Kategorie, Sparquote und Monatsvergleich (ohne interne Umbuchungen) |
| **Top Transaktionen** (`TopFlowReport`) | Welches waren die größten Einzelbewegungen im Zeitraum? | Ranking der größten Zu- und Abflüsse mit direktem Konto-Bezug |

## 3. Zukunfts- & Planungsreports

| Report | Kernfrage | Wichtige Kennzahlen & Visualisierungen |
|---|---|---|
| **Zukunftsprognose** (`FutureReport`) | Wie wächst mein Vermögen in 5, 10, 15 oder 20 Jahren? | Extrapolation aus historischer Sparrate (oder manueller Vorgabe) mit konservativer, moderater und dynamischer Renditekurve |
| **Szenarien & FIRE** (`ScenariosReport`) | Wann erreiche ich finanzielle Unabhängigkeit trotz grosser Lebensereignisse? | FIRE-Zielbetrag & 4 %-SWR-Monatsrente, Semi-Gauge-Fortschritt und Integration geplanter Einmal-Szenarien (z. B. Immobilienkauf, PK-Einkauf, Sabbatical) |

## 4. Technische Besonderheiten der Performance-Engine (v1.0.0)

* **O(log B)-Beschleunigung (`createPortfolioEvaluator`):** Alle Buchungen, Splits, Salden und Devisenkurse werden pro Report-Aufruf genau einmal in vorsortierte Präfix-Arrays kompiliert. Selbst Depots mit hunderten Positionen und monatlichen Ausschüttern öffnen auf Desktop und Android-Tablets nahezu verzögerungsfrei.
* **Überschneidungsfreie Vektor-SVG-Charts (`ReportSvgCharts.jsx`):** Attributions- und Gewinner/Verlierer-Balkendiagramme berechnen links und rechts dynamische Wert-Spaltenbreiten anhand der tatsächlichen Textlänge — negative Beträge kollidieren niemals mit den Positionsnamen und drucken gestochen scharf in 2× HiDPI PDF.
