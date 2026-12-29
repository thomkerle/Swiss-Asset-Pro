const React = require('react');

const PDF_ENGINE_I18N = {
  de: {
    createdFor: 'ERSTELLT FÜR',
    generatedAt: 'ZEITPUNKT DER GENERIERUNG',
    defaultOwner: 'Portfolio Inhaber',
    reportType: 'BERICHTSART',
    analysisPeriod: 'ANALYSE-ZEITRAUM',
    consolidatedTotal: 'KONSOLIDIERTES TOTAL',
    pageOf: 'Seite {page} von {total}',
    atTimeWord: 'um',
    clockSuffix: 'Uhr',
    locale: 'de-CH',
    errExportAborted: 'PDF-Erzeugung abgebrochen:',
    errCombinedAborted: 'Fehler beim Erstellen des Gesamtreports:'
  },
  en: {
    createdFor: 'PREPARED FOR',
    generatedAt: 'GENERATED AT',
    defaultOwner: 'Portfolio Owner',
    reportType: 'REPORT TYPE',
    analysisPeriod: 'ANALYSIS PERIOD',
    consolidatedTotal: 'CONSOLIDATED TOTAL',
    pageOf: 'Page {page} of {total}',
    atTimeWord: 'at',
    clockSuffix: '',
    locale: 'en-US',
    errExportAborted: 'PDF generation aborted:',
    errCombinedAborted: 'Combined report error:'
  },
  fr: {
    createdFor: 'PRÉPARÉ POUR',
    generatedAt: 'GÉNÉRÉ LE',
    defaultOwner: 'Titulaire du portefeuille',
    reportType: 'TYPE DE RAPPORT',
    analysisPeriod: 'PÉRIODE D\'ANALYSE',
    consolidatedTotal: 'TOTAL CONSOLIDÉ',
    pageOf: 'Page {page} sur {total}',
    atTimeWord: 'à',
    clockSuffix: '',
    locale: 'fr-CH',
    errExportAborted: 'Génération PDF interrompue :',
    errCombinedAborted: 'Erreur rapport complet :'
  },
  it: {
    createdFor: 'PREPARATO PER',
    generatedAt: 'GENERATO IL',
    defaultOwner: 'Titolare del portafoglio',
    reportType: 'TIPO DI RAPPORTO',
    analysisPeriod: 'PERIODO DI ANALISI',
    consolidatedTotal: 'TOTALE CONSOLIDATO',
    pageOf: 'Pagina {page} di {total}',
    atTimeWord: 'alle',
    clockSuffix: '',
    locale: 'it-CH',
    errExportAborted: 'Generazione PDF interrotta:',
    errCombinedAborted: 'Errore rapporto completo:'
  }
};

const getEngineLabels = (data) => {
  const raw = (typeof window !== 'undefined' && (window.__finbundleLang || window.__finspaLang)) || data?.settings?.language || 'de';
  const lang = String(raw).toLowerCase().slice(0, 2);
  return PDF_ENGINE_I18N[lang] || PDF_ENGINE_I18N.de;
};

const getLocalTodayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const sanitizeFileName = (raw) => {
  return String(raw || 'FinBundle_Report')
    .replace(/[^a-zA-Z0-9äöüÄÖÜß_-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '') || 'FinBundle_Report';
};

const loadScript = (url) => {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') return reject();
    const existing = document.querySelector(`script[src="${url}"]`);
    if (existing) { resolve(); return; }

    const script = document.createElement('script');
    script.src = url;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Fehler beim Laden von: ${url}`));
    document.head.appendChild(script);
  });
};

const getOwnerName = (data) => {
  const L = getEngineLabels(data);
  const name = data?.settings?.userName || data?.settings?.ownerName || data?.userName || data?.ownerName;
  return name && String(name).trim() !== '' ? String(name).trim() : L.defaultOwner;
};

const deliverPdfMakeDoc = (docDefinition, fileName) => {
  return new Promise((resolve, reject) => {
    try {
      const pdfDoc = window.pdfMake.createPdf(docDefinition);
      if (typeof window !== 'undefined' && typeof window.finbundleSaveOrShare === 'function') {
        pdfDoc.getBlob(async (blob) => {
          try {
            await window.finbundleSaveOrShare(blob, fileName, 'application/pdf');
            resolve(true);
          } catch (err) {
            reject(err);
          }
        });
      } else {
        pdfDoc.download(fileName);
        resolve(true);
      }
    } catch (err) {
      reject(err);
    }
  });
};

const buildTableBody = (body, colAligns = null) => {
  const safeBody = Array.isArray(body) ? body : [];

  return safeBody.map((row) => {
    if (!row) return [];

    let firstCellText = row[0];
    if (typeof firstCellText === 'object' && firstCellText !== null) firstCellText = firstCellText.text;
    const firstCellStr = String(firstCellText || '').toLowerCase();

    const isTotalRow = firstCellStr.includes('total') ||
                       firstCellStr.includes('gesamt') ||
                       firstCellStr.includes('summe') ||
                       firstCellStr.includes('volumen') ||
                       /^[a-e]\.\s/.test(firstCellStr);

    return row.map((cell, colIdx) => {
      let rawText = cell;
      let isCellBold = isTotalRow;
      let overrideColor = null;

      if (typeof cell === 'object' && cell !== null && cell.text !== undefined) {
        rawText = cell.text;
        if (cell.bold !== undefined) isCellBold = cell.bold || isTotalRow;
        if (cell.color !== undefined) overrideColor = cell.color;
      }

      const cellStr = String(rawText ?? '');
      const isNumeric = /^[-+−]?\s*(?:CHF|EUR|USD|GBP|€|\$)?\s*[-+−]?\s*\d[\d\s.,']*\s*(?:CHF|EUR|USD|GBP|€|\$|%)?\s*$/i.test(cellStr.trim());

      let textColor = overrideColor || '#334155';
      if (!overrideColor && isNumeric) {
        if (cellStr.includes('-') || cellStr.includes('−')) textColor = '#ef4444';
        else if (cellStr.includes('+') || cellStr.toLowerCase().includes('gewinn')) textColor = '#10b981';
      }

      const safeText = isNumeric ? cellStr.replace(/ /g, '\u00A0') : cellStr;
      const explicitAlign = Array.isArray(colAligns) && colAligns[colIdx] ? colAligns[colIdx] : (isNumeric ? 'right' : 'left');

      return {
        text: safeText,
        style: explicitAlign === 'right' ? 'tableCellRight' : 'tableCell',
        alignment: explicitAlign,
        bold: isCellBold,
        color: textColor
      };
    });
  });
};

const getTableLayoutConfig = (headerRows = 1) => ({
  fillColor: function (rowIndex, node) {
    if (rowIndex < headerRows) return '#0f172a';
    if (rowIndex === node.table.body.length - 1) {
      const firstCell = node.table.body[rowIndex][0];
      const firstCellText = String(firstCell && firstCell.text ? firstCell.text : '').toLowerCase();
      const isTotal = firstCellText.includes('total') || firstCellText.includes('gesamt') || firstCellText.includes('summe') || firstCellText.includes('volumen');
      if (isTotal) return '#f8fafc';
    }
    return (rowIndex % 2 === 0) ? '#f1f5f9' : null;
  },
  hLineWidth: function (i, node) {
    if (i === 0 || i <= headerRows) return 1;
    if (i === node.table.body.length) return 1;
    if (i === node.table.body.length - 1) {
      const lastCell = node.table.body[node.table.body.length - 1][0];
      const lastCellText = String(lastCell && lastCell.text ? lastCell.text : '').toLowerCase();
      if (lastCellText.includes('total') || lastCellText.includes('gesamt') || lastCellText.includes('summe')) return 1.5;
    }
    return 0.5;
  },
  vLineWidth: () => 0.5,
  hLineColor: function (i, node) {
    if (i === 0 || i <= headerRows) return '#334155';
    if (i === node.table.body.length - 1) {
      const lastCell = node.table.body[node.table.body.length - 1][0];
      const lastCellText = String(lastCell && lastCell.text ? lastCell.text : '').toLowerCase();
      if (lastCellText.includes('total') || lastCellText.includes('gesamt') || lastCellText.includes('summe')) return '#475569';
    }
    return '#e2e8f0';
  },
  vLineColor: () => '#f1f5f9'
});

const pdfStyles = {
  coverAppTitle: { fontSize: 26, font: 'Roboto', bold: true, color: '#0f172a', letterSpacing: 3 },
  coverAppSubtitle: { fontSize: 9, font: 'Roboto', bold: true, color: '#94a3b8', letterSpacing: 1.5 },
  coverReportTitle: { fontSize: 24, font: 'Roboto', bold: true, color: '#1e3a8a', letterSpacing: 1 },
  coverReportSubtitle: { fontSize: 12, font: 'Roboto', color: '#475569' },
  coverMetaLabel: { fontSize: 8, font: 'Roboto', bold: true, color: '#94a3b8', letterSpacing: 1 },
  coverMetaValue: { fontSize: 10, font: 'Roboto', color: '#334155', bold: true },
  kpiLabel: { fontSize: 8, font: 'Roboto', bold: true, color: '#94a3b8', letterSpacing: 1 },
  kpiValue: { fontSize: 12, font: 'Roboto', bold: true, color: '#0f172a', margin: [0, 2, 0, 0] },
  kpiSub: { fontSize: 7.5, font: 'Roboto', color: '#64748b', margin: [0, 2, 0, 0] },
  reportSectionTitle: { fontSize: 18, font: 'Roboto', bold: true, color: '#1e3a8a', margin: [0, 20, 0, 5] },
  reportSectionSubtitle: { fontSize: 10, font: 'Roboto', color: '#64748b', margin: [0, 0, 0, 15] },
  chartTitlePdf: { fontSize: 12, font: 'Roboto', bold: true, color: '#1e3a8a', margin: [0, 5, 0, 5] },
  tableHeader: { bold: true, fontSize: 7.5, color: '#ffffff', margin: [3, 4, 3, 4] },
  tableCell: { fontSize: 7.5, color: '#334155', margin: [3, 4, 3, 4] },
  tableCellRight: { fontSize: 7.5, color: '#334155', alignment: 'right', font: 'Roboto', margin: [3, 4, 3, 4] },
  tableStyle: { margin: [0, 5, 0, 15] }
};

const PdfExportEngine = {
  initLibraries: async () => {
    try {
      if (!window.echarts) {
        await loadScript('https://cdnjs.cloudflare.com/ajax/libs/echarts/5.5.0/echarts.min.js');
      }

      if (!window.pdfMake || typeof window.pdfMake.createPdf !== 'function') {
        if (window.pdfMake) window.pdfMake = undefined;

        const tempModule = window.module; const tempExports = window.exports; const tempDefine = window.define;
        window.module = undefined; window.exports = undefined; window.define = undefined;

        await loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.2.7/pdfmake.min.js');
        await loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.2.7/vfs_fonts.js');

        window.module = tempModule; window.exports = tempExports; window.define = tempDefine;
      }

      return true;
    } catch (error) {
      console.error('[FinBundle Pro PDF Engine] Fehler:', error);
      return false;
    }
  },

  /**
   * API-Parität mit PdfToolkit: Druckoptimiertes Chart-Capture (ECharts / Plotly / Chart.js)
   */
  captureCharts: async (containerRef) => {
    if (!containerRef) return [];
    const chartsData = [];
    const chartBlocks = containerRef.querySelectorAll('.chart-export-block');
    for (let i = 0; i < chartBlocks.length; i++) {
      const block = chartBlocks[i];
      const titleFallback = block.getAttribute('data-pdf-title') || '';
      const echartDiv = block.querySelector('div[_echarts_instance_], .universal-chart-wrapper > div');
      if (echartDiv && typeof window !== 'undefined' && window.echarts) {
        const inst = window.echarts.getInstanceByDom(echartDiv);
        if (inst) {
          const img = inst.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#ffffff' });
          chartsData.push({ title: titleFallback, image: img, fit: [360, 260] });
          continue;
        }
      }
      const canvas = block.querySelector('canvas');
      if (canvas && canvas.width > 0 && canvas.height > 0) {
        try {
          const tmp = document.createElement('canvas');
          tmp.width = canvas.width; tmp.height = canvas.height;
          const ctx = tmp.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, tmp.width, tmp.height);
          ctx.drawImage(canvas, 0, 0);
          chartsData.push({ title: titleFallback, image: tmp.toDataURL('image/png', 1.0), fit: [360, 260] });
        } catch (e) {}
      }
    }
    return chartsData;
  },

  exportReport: async ({ title, subtitle, tableHeaders, customHeaderRows, tableBody, colWidthsPct, colAligns, chartsData, data, kpis }) => {
    const L = getEngineLabels(data);
    try {
      const initialized = await PdfExportEngine.initLibraries();
      if (!initialized || !window.pdfMake) throw new Error('PDF-Bibliotheken nicht initialisiert.');

      const now = new Date();
      const timePart = now.toLocaleTimeString(L.locale, { hour: '2-digit', minute: '2-digit' });
      const fmtDateStr = (typeof window !== 'undefined' && window.FinBundleFormat?.formatDate) ? window.FinBundleFormat.formatDate(now, data?.settings || {}) : now.toLocaleDateString(L.locale);
                const timestampStr = `${fmtDateStr} ${L.atTimeWord} ${timePart}${L.clockSuffix ? ' ' + L.clockSuffix : ''}`;

      const safeSubtitle = String(subtitle || '');
      const parts = safeSubtitle.split('|');
      const subtitleMain = parts[0] ? parts[0].trim() : '';
      const hasFocusMetric = safeSubtitle.includes('|');

      const ownerName = getOwnerName(data);
      let pdfTitleStr = (data?.settings?.pdfCompanyName || 'FINBUNDLE PRO').toUpperCase();
      if (pdfTitleStr === 'FINSPA PRO') pdfTitleStr = 'FINBUNDLE PRO';
      const pdfSubtitleStr = (data?.settings?.pdfSubtitle || 'ENTERPRISE ASSET MANAGEMENT & REPORTING').toUpperCase();

      const docContent = [
        { text: pdfTitleStr, style: 'coverAppTitle', alignment: 'center', margin: [0, 80, 0, 5] },
        { text: pdfSubtitleStr, style: 'coverAppSubtitle', alignment: 'center', margin: [0, 0, 0, 40] },
        { canvas: [{ type: 'line', x1: 220, y1: 0, x2: 520, y2: 0, lineWidth: 1.5, lineColor: '#3b82f6' }], alignment: 'center' },
        { text: String(title || '').toUpperCase(), style: 'coverReportTitle', alignment: 'center', margin: [0, 60, 0, 10] },
        { text: subtitleMain, style: 'coverReportSubtitle', alignment: 'center', margin: [0, 0, 0, 120] },
        { text: L.createdFor, style: 'coverMetaLabel', alignment: 'center', margin: [0, 0, 0, 2] },
        { text: ownerName, style: 'coverMetaValue', alignment: 'center', margin: [0, 0, 0, 20] },
        { text: L.generatedAt, style: 'coverMetaLabel', alignment: 'center', margin: [0, 0, 0, 2] },
        { text: timestampStr, style: 'coverMetaValue', alignment: 'center' },
        { text: '', pageBreak: 'after' }
      ];

      if (kpis && kpis.length > 0) {
        const kpiColumns = kpis.slice(0, 6).map(kpi => ({
          stack: [
            { text: String(kpi.label || '').toUpperCase(), style: 'kpiLabel' },
            { text: String(kpi.value || ''), style: 'kpiValue', color: kpi.color || '#0f172a' },
            ...(kpi.sub ? [{ text: String(kpi.sub), style: 'kpiSub' }] : [])
          ],
          width: '*'
        }));
        docContent.push({ columns: kpiColumns, margin: [0, 10, 0, 15] });
      } else {
        docContent.push({
          columns: [
            { stack: [{ text: L.reportType, style: 'kpiLabel' }, { text: title, style: 'kpiValue' }], width: '*' },
            { stack: [{ text: L.analysisPeriod, style: 'kpiLabel' }, { text: safeSubtitle.split('|')[0].replace(/Stichtag:|per/gi, '').trim(), style: 'kpiValue' }], width: '*' },
            hasFocusMetric ? { stack: [{ text: L.consolidatedTotal, style: 'kpiLabel' }, { text: safeSubtitle.split('|')[1].replace(/Gesamtvolumen:|Anzahl Buchungen:/gi, '').trim(), style: 'kpiValue', color: '#1e40af' }], width: 'auto' } : { text: '', width: 'auto' }
          ],
          margin: [0, 10, 0, 15]
        });
      }

      docContent.push({ canvas: [{ type: 'line', x1: 0, y1: 0, x2: 760, y2: 0, lineWidth: 0.5, lineColor: '#cbd5e1' }], margin: [0, 0, 0, 20] });

      if (chartsData && chartsData.length > 0) {
        const chartColumns = [];
        chartsData.forEach((chartObj) => {
          if (chartObj.width === 760 || chartObj.fullWidth || !chartObj.fit) {
            if (chartColumns.length > 0) {
              docContent.push({ columns: [...chartColumns], columnGap: 24, margin: [0, 5, 0, 15], unbreakable: true });
              chartColumns.length = 0;
            }
            docContent.push({
              unbreakable: false,
              stack: [
                ...(chartObj.title ? [{ text: chartObj.title, style: 'chartTitlePdf' }] : []),
                chartObj.fit
                  ? { image: chartObj.image, fit: chartObj.fit, alignment: 'center', margin: [0, 5, 0, 20] }
                  : { image: chartObj.image, fit: [740, 340], alignment: 'center', margin: [0, 5, 0, 20] }
              ]
            });
          } else {
            chartColumns.push({
              stack: [
                { text: chartObj.title || '', style: 'chartTitlePdf', alignment: 'center', margin: [0, 0, 0, 6] },
                { image: chartObj.image, fit: chartObj.fit || [360, 260], alignment: 'center' }
              ],
              width: '*'
            });
            if (chartColumns.length === 2) {
              docContent.push({ columns: [...chartColumns], columnGap: 24, margin: [0, 5, 0, 15], unbreakable: true });
              chartColumns.length = 0;
            }
          }
        });
        if (chartColumns.length > 0) {
          docContent.push({ columns: [...chartColumns], columnGap: 24, margin: [0, 5, 0, 15], unbreakable: true });
        }
        if (tableBody && tableBody.length > 0) docContent.push({ text: '', pageBreak: 'after' });
      }

      const tableContent = [];
      let headerRowCount = 1;
      let columnCount = 0;

      if (customHeaderRows && customHeaderRows.length > 0) {
        tableContent.push(...customHeaderRows);
        headerRowCount = customHeaderRows.length;
        columnCount = customHeaderRows[0].length;
      } else if (tableHeaders && tableHeaders.length > 0) {
        tableContent.push(tableHeaders.map((h, idx) => ({
          text: h,
          style: 'tableHeader',
          alignment: Array.isArray(colAligns) && colAligns[idx] ? colAligns[idx] : 'left'
        })));
        columnCount = tableHeaders.length;
      }

      if (tableContent.length > 0 && tableBody && tableBody.length > 0) {
        tableContent.push(...buildTableBody(tableBody, colAligns));
        const dynamicWidths = Array.isArray(colWidthsPct) && colWidthsPct.length === columnCount
          ? colWidthsPct.map(p => `${Math.round(p * 100)}%`)
          : Array(columnCount).fill('*');

        docContent.push({
          style: 'tableStyle',
          table: { headerRows: headerRowCount, dontBreakRows: true, widths: dynamicWidths, body: tableContent },
          layout: getTableLayoutConfig(headerRowCount)
        });
      }

      const docDefinition = {
        pageSize: 'A4', pageOrientation: 'landscape', pageMargins: [20, 30, 20, 30],
        content: docContent, styles: pdfStyles,
        footer: function (currentPage, pageCount) {
          if (currentPage === 1) return null;
          const lbl = L.pageOf.replace('{page}', String(currentPage - 1)).replace('{total}', String(pageCount - 1));
          return { text: lbl, alignment: 'right', fontSize: 9, font: 'Roboto', color: '#94a3b8', margin: [0, 0, 20, 0] };
        }
      };

      await deliverPdfMakeDoc(docDefinition, `${sanitizeFileName(title)}_${getLocalTodayStr()}.pdf`);
    } catch (pdfError) {
      console.error('[FinBundle Pro PDF Engine] Fehler:', pdfError);
      const msg = `${L.errExportAborted} ${pdfError.message}`;
      if (typeof window !== 'undefined' && window.showToast) window.showToast(msg, 'error');
      else alert(msg);
    }
  },

  exportCombinedReport: async (mainTitle, reportsDataArray, data) => {
    const L = getEngineLabels(data);
    try {
      const initialized = await PdfExportEngine.initLibraries();
      if (!initialized || !window.pdfMake) throw new Error('PDF-Bibliotheken nicht initialisiert.');

      const now = new Date();
      const timePart = now.toLocaleTimeString(L.locale, { hour: '2-digit', minute: '2-digit' });
      const fmtDateStr = (typeof window !== 'undefined' && window.FinBundleFormat?.formatDate) ? window.FinBundleFormat.formatDate(now, data?.settings || {}) : now.toLocaleDateString(L.locale);
                const timestampStr = `${fmtDateStr} ${L.atTimeWord} ${timePart}${L.clockSuffix ? ' ' + L.clockSuffix : ''}`;

      const ownerName = getOwnerName(data);
      let pdfTitleStr = (data?.settings?.pdfCompanyName || 'FINBUNDLE PRO').toUpperCase();
      if (pdfTitleStr === 'FINSPA PRO') pdfTitleStr = 'FINBUNDLE PRO';
      const pdfSubtitleStr = (data?.settings?.pdfSubtitle || 'ENTERPRISE ASSET MANAGEMENT & REPORTING').toUpperCase();

      const docContent = [
        { text: pdfTitleStr, style: 'coverAppTitle', alignment: 'center', margin: [0, 80, 0, 5] },
        { text: pdfSubtitleStr, style: 'coverAppSubtitle', alignment: 'center', margin: [0, 0, 0, 40] },
        { canvas: [{ type: 'line', x1: 220, y1: 0, x2: 520, y2: 0, lineWidth: 1.5, lineColor: '#3b82f6' }], alignment: 'center' },
        { text: String(mainTitle || '').toUpperCase(), style: 'coverReportTitle', alignment: 'center', margin: [0, 60, 0, 10] },
        { text: L.createdFor, style: 'coverMetaLabel', alignment: 'center', margin: [0, 0, 0, 2] },
        { text: ownerName, style: 'coverMetaValue', alignment: 'center', margin: [0, 0, 0, 20] },
        { text: L.generatedAt, style: 'coverMetaLabel', alignment: 'center', margin: [0, 0, 0, 2] },
        { text: timestampStr, style: 'coverMetaValue', alignment: 'center' },
        { text: '', pageBreak: 'after' }
      ];

      (reportsDataArray || []).filter(Boolean).forEach((report, index) => {
        docContent.push({ text: report.title, style: 'reportSectionTitle', pageBreak: index > 0 ? 'before' : undefined });
        if (report.subtitle) docContent.push({ text: report.subtitle, style: 'reportSectionSubtitle' });

        if (report.kpis && report.kpis.length > 0) {
          docContent.push({
            columns: report.kpis.slice(0, 6).map(kpi => ({
              stack: [
                { text: String(kpi.label || '').toUpperCase(), style: 'kpiLabel' },
                { text: String(kpi.value || ''), style: 'kpiValue', color: kpi.color || '#0f172a' },
                ...(kpi.sub ? [{ text: String(kpi.sub), style: 'kpiSub' }] : [])
              ],
              width: '*'
            })),
            margin: [0, 4, 0, 12]
          });
        }

        if (report.chartsData && report.chartsData.length > 0) {
          const chartColumns = [];
          report.chartsData.forEach((chartObj) => {
            if (chartObj.width === 760 || chartObj.fullWidth || !chartObj.fit) {
              if (chartColumns.length > 0) {
                docContent.push({ columns: [...chartColumns], columnGap: 24, margin: [0, 5, 0, 15], unbreakable: true });
                chartColumns.length = 0;
              }
              docContent.push({
                unbreakable: false,
                stack: [
                  ...(chartObj.title ? [{ text: chartObj.title, style: 'chartTitlePdf' }] : []),
                  chartObj.fit
                    ? { image: chartObj.image, fit: chartObj.fit, alignment: 'center', margin: [0, 5, 0, 20] }
                    : { image: chartObj.image, fit: [740, 340], alignment: 'center', margin: [0, 5, 0, 20] }
                ]
              });
            } else {
              chartColumns.push({
                stack: [
                  { text: chartObj.title || '', style: 'chartTitlePdf', alignment: 'center', margin: [0, 0, 0, 6] },
                  { image: chartObj.image, fit: chartObj.fit || [360, 260], alignment: 'center' }
                ],
                width: '*'
              });
              if (chartColumns.length === 2) {
                docContent.push({ columns: [...chartColumns], columnGap: 24, margin: [0, 5, 0, 15], unbreakable: true });
                chartColumns.length = 0;
              }
            }
          });
          if (chartColumns.length > 0) {
            docContent.push({ columns: [...chartColumns], columnGap: 24, margin: [0, 5, 0, 15], unbreakable: true });
          }
        }

        const tableContent = [];
        let columnCount = 0;
        if (report.tableHeaders && report.tableHeaders.length > 0) {
          tableContent.push(report.tableHeaders.map((h, idx) => ({
            text: h,
            style: 'tableHeader',
            alignment: Array.isArray(report.colAligns) && report.colAligns[idx] ? report.colAligns[idx] : 'left'
          })));
          columnCount = report.tableHeaders.length;
        }
        if (tableContent.length > 0 && report.tableBody && report.tableBody.length > 0) {
          tableContent.push(...buildTableBody(report.tableBody, report.colAligns));
          const dynamicWidths = Array.isArray(report.colWidthsPct) && report.colWidthsPct.length === columnCount
            ? report.colWidthsPct.map(p => `${Math.round(p * 100)}%`)
            : Array(columnCount).fill('*');
          docContent.push({
            style: 'tableStyle',
            table: { headerRows: 1, dontBreakRows: true, widths: dynamicWidths, body: tableContent },
            layout: getTableLayoutConfig(1)
          });
        }
      });

      const docDefinition = {
        pageSize: 'A4', pageOrientation: 'landscape', pageMargins: [20, 30, 20, 30],
        content: docContent, styles: pdfStyles,
        footer: function (currentPage, pageCount) {
          if (currentPage === 1) return null;
          const lbl = L.pageOf.replace('{page}', String(currentPage - 1)).replace('{total}', String(pageCount - 1));
          return { text: lbl, alignment: 'right', fontSize: 9, font: 'Roboto', color: '#94a3b8', margin: [0, 0, 20, 0] };
        }
      };

      await deliverPdfMakeDoc(docDefinition, `FinBundle_Gesamtreport_${getLocalTodayStr()}.pdf`);
    } catch (error) {
      console.error('[FinBundle Pro PDF Engine] Fehler beim Gesamtexport:', error);
      const msg = `${L.errCombinedAborted} ${error.message}`;
      if (typeof window !== 'undefined' && window.showToast) window.showToast(msg, 'error');
      else alert(msg);
    }
  }
};

module.exports = PdfExportEngine;
