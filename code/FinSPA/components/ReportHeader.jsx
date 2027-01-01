const React = require('react');
const Icon = require('./Icons.jsx');

const ReportHeader = ({ 
    title, 
    subtitle, 
    isTreeVisible, 
    setIsTreeVisible, 
    onBackToHub = null,
    onOpenReportPicker = null,
    iconName, 
    iconColor = "text-blue-600 dark:text-blue-400",
    iconBg = "bg-blue-100 dark:bg-blue-900/30",
    t,
    children 
}) => {
  const safeT = (k, fb) => (t && t(k) && t(k) !== k ? t(k) : fb);
  const isTileHubMode = Boolean(typeof window !== 'undefined' && window.__finbundleActivePlatform?.preferTileHub);

  return (
    <div className="relative mb-3.5 md:mb-6 border-b border-gray-200 dark:border-slate-800 pb-3 md:pb-5 flex flex-col md:flex-row md:justify-between md:items-end gap-2.5 md:gap-4">
      <div className="flex items-start justify-between gap-2.5 md:gap-3.5 z-10 w-full md:w-auto min-w-0">
         <div className="flex items-start gap-2.5 min-w-0 flex-1">
           {typeof onBackToHub === 'function' ? (
               <button
                  type="button"
                  onClick={onBackToHub}
                  className="fb-touch-btn mt-0.5 shrink-0 px-3 py-1.5 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-600 text-blue-700 dark:text-blue-300 hover:text-white border border-blue-200 dark:border-blue-800 rounded-xl shadow-xs transition-colors flex items-center gap-1 text-xs font-bold print-hide cursor-pointer"
                  title={safeT('tileHubBackToAccounts', 'Zurück zur Kachel-Übersicht')}
               >
                  <Icon name="ChevronLeft" size={14} />
                  <span>{safeT('tileHubTabAccounts', 'Konten')}</span>
               </button>
           ) : (!isTreeVisible && !isTileHubMode) && (
               <button 
                  type="button"
                  onClick={() => setIsTreeVisible(true)} 
                  className="hidden md:flex mt-1 shrink-0 p-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl shadow-sm hover:shadow-md hover:border-blue-300 dark:hover:border-blue-600 transition-all group print-hide cursor-pointer"
                  title={safeT('titleShowTree', 'Seitenleiste einblenden')}
               >
                   <Icon name="ChevronRight" size={18} className="text-gray-400 group-hover:text-blue-500 transition-colors" />
               </button>
           )}
           
           <div className="flex flex-col min-w-0 flex-1">
              <h2 className="text-base sm:text-xl md:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2 md:gap-3 min-w-0">
                 {iconName && (
                    <div className={`p-1.5 md:p-2 rounded-xl shadow-xs border border-white/60 dark:border-slate-700/50 shrink-0 ${iconBg} ${iconColor}`}>
                       <Icon name={iconName} size={18} />
                    </div>
                 )}
                 <span className="line-clamp-2 leading-tight break-words">{title}</span>
              </h2>
              {subtitle && (
                  <p className="text-[11px] sm:text-xs font-medium text-gray-500 dark:text-gray-400 mt-1 max-w-2xl leading-snug">
                     {subtitle}
                  </p>
              )}
           </div>
         </div>

         {typeof onOpenReportPicker === 'function' && (
           <button
              type="button"
              onClick={onOpenReportPicker}
              className="print-hide shrink-0 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-400 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
           >
              <Icon name="PieChart" size={12} className="text-blue-500" />
              <span>{safeT('btnSwitchReport', 'Wechseln')}</span>
              <Icon name="ChevronDown" size={11} className="text-slate-400" />
           </button>
         )}
      </div>

      {/* Platz für Aktionen (DatePicker, Filter, Quick-Add) */}
      {children && (
          <div className="flex flex-wrap items-center gap-2 md:gap-3 z-10 print-hide w-full md:w-auto md:justify-end">
              {children}
          </div>
      )}
    </div>
  );
};

module.exports = ReportHeader;
