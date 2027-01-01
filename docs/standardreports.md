FinBundle PRO verfügt über eine native Reporting-Suite, die aus exakt 15 spezialisierten Auswertungsmodulen besteht. Diese sind in drei logische Hauptkategorien unterteilt, um Bestände, Cashflows und zukünftige Projektionen detailliert zu analysieren. 

### 📋 1. Bestandesreports (Vermögensstatus & Stichtage)
Diese Berichte fokussieren sich auf den statischen Wert und die Allokation des Portfolios zu einem bestimmten Zeitpunkt.

*   **Banken & Kategorien (Overview):** Zeigt die aggregierte Bestandsbilanz und listet das gesamte Nettovermögen strukturiert nach übergeordneten Bankinstituten und Unterkategorien auf. Der Report visualisiert prozentuale Anteile, nominale Salden in der Basiswährung sowie die Anzahl der enthaltenen Unterpositionen.
*   **Allokation nach Banken:** Überwacht das Gegenparteien- und Verwahrstellenrisiko (Counterparty Risk). Ein Donut-Diagramm visualisiert die Verteilung des Vermögens auf verschiedene Banken, Broker und Wallets, um Klumpenrisiken aufzudecken.
*   **Liquiditätsrisiko:** Stellt den sofort verfügbaren Notgroschen (liquide Mittel) den durchschnittlichen monatlichen Lebenshaltungskosten gegenüber. Der Report ermittelt die Liquiditätsreichweite in Monaten und warnt vor potenziellen finanziellen Engpässen.
*   **Historischer Verlauf:** Zeigt die Zeitreihen-Kurve des gesamten Portfolio-Net-Worth über den gewählten Zeitraum auf. Dieser Bericht ermöglicht zudem das Einblenden von Höchstständen (All-Time-Highs) und maximalen Drawdown-Phasen.
*   **Steuerreport (31.12.):** Dient als offizieller Nachweis für das kantonale Steueramt bzw. Finanzamt. Er fixiert die Stichtags-Salden aller Valoren, Bankkonten und Schulden per 31. Dezember des Steuerjahres und listet steuerbare Zins- und Brutto-/Nettodividendenerträge transparent auf.
*   **Säule 3a Performance:** Eine spezifische Analyse für die Schweizer Vorsorge. Dieser Report vergleicht zinsbasierte 3a-Sparkonten mit wertschriftenbasierten Fondslösungen, isoliert die jährlichen Maximalbeiträge und berechnet die kumulierte Rendite seit der ersten Einzahlung.
*   **Aktien & Fonds Performance:** Ein reines Wertpapier-Ranking. Der Bericht stellt Einzeltitel und ETFs in einer Matrix gegenüber: Einstandspreis (Cost Basis), aktueller Börsenwert, realisierte Kursgewinne, kumulierte Dividendenerträge und der Total Return. Die visuellen Spikes in den Zeilen stellen diesen ganzheitlichen Ertragsverlauf dar.

### 🌊 2. Bewegungsreports (Cashflow & Attribution)
Diese Gruppe analysiert, wie sich das Vermögen durch Transaktionen, Zuflüsse und Abflüsse verändert hat.

*   **Kategorienfluss:** Ein interaktives Sankey-Flussdiagramm. Es visualisiert bildhaft, aus welchen Einnahmequellen (wie Gehalt oder Dividenden) Liquidität zugeflossen ist und in welche Konsum- oder Sparkategorien diese weitergeleitet wurde.
*   **Wasserfallfluss:** Die ultimative finanzmathematische Attributionsanalyse. Der Report startet beim Anfangsvermögen einer Periode und visualisiert sequenziell Ersparnisse, Entnahmen, realisierte Gewinne, synthetische Marktschwankungen und Dividenden, um beim Endvermögen zu landen.
*   **Passives Einkommen:** Eine monatliche Balkenmatrix aller historisch gutgeschriebenen Dividenden und Festgeldzinsen im direkten Mehrjahresvergleich. Der Report weist Bruttobeträge, abgezogene Quellensteuern und finale Netto-Zahlungen transparent aus.
*   **Top Flow Assets:** Identifiziert die aktivsten Treiber im Portfolio und zeigt, welche Assets im Berichtszeitraum die größten absoluten Mittelzuflüsse oder Abflüsse verzeichneten.
*   **Buchungsanalyse:** Eine statistische Auswertung des gesamten Transaktionsjournals unterteilt nach Buchungstypen (Käufe, Verkäufe, Umbuchungen, Spesen). Der Bericht berechnet unter anderem durchschnittliche Transaktionsvolumina und kumulierte Bankgebühren.

### 🔮 3. Zukunftsreports (Projektionen & FIRE-Rechner)
Diese Analysen blicken in die Zukunft und simulieren die zukünftige Entwicklung des Portfolios und des passiven Einkommens.

*   **Dividenden-Kalender:** Eine zukunftsgerichtete 12-Monats-Projektion. Nutzt die in den Asset-Eigenschaften hinterlegten "Forward Yields" und "Zahlmonate" (z.B. Quartalszahler 3, 6, 9, 12), um den voraussichtlichen monatlichen Netto-Cashflow als Balkendiagramm auf den Kalender zu verteilen.
*   **Simulation & Regression:** Ermittelt mittels linearer Regression durch die Buchungshistorie die tatsächliche monatliche Sparrate. Anschließend wird der Portfoliowert über 1 bis 5 Jahre in drei Zinseszins-Szenarien projiziert: Linear (0%), Konservativ (3% p.a.) und Optimistisches Aktienwachstum (7% p.a.).
*   **Szenarien & FIRE (Financial Independence, Retire Early):** Berechnet das exakte Datum der finanziellen Freiheit auf Basis der Trinity-Studie und deren Safe Withdrawal Rate (typischerweise 3.5% bis 4.0%). Der Report vergleicht die laufenden Lebenshaltungskosten mit dem passiven Ertragspotenzial, simuliert das Renteneintrittsalter und deckt Deckungslücken auf.

### Bankübliche Kennzahlen & Performance-Engine (v1.0.0)

* **TWR & XIRR (Wertschriften & Vorsorge):** `PerformanceEngine.js` berechnet sowohl die zeitgewichtete Rendite (**TWR**, kumuliert und p.a., unabhängig von Ein-/Auszahlungen) als auch die geldgewichtete Jahresrendite (**XIRR p.a.** via Newton-Raphson + Bisektion).
* **Exakte Rendite-Attribution (Kurs vs. Währung vs. Dividenden):** Fremdwährungspositionen werden konsistent in reinen Börsenkurseffekt (in Lokalwährung), reinen Wechselkurseffekt (FX) und Dividenden zerlegt und als druckfähige Vektor-SVG-Charts (`ReportSvgCharts.jsx`) visualisiert.
* **High-Speed `O(log B)`-Evaluator:** Vorsortierte Präfix-Timelines und ein Devisen-Index in `DataEngine.jsx` sorgen dafür, dass selbst grosse Depots mit vielen monatlichen Ausschüttern auf Desktop und Android-Tablets flüssig laden.
