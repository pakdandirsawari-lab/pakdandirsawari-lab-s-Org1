import { useMemo, useState } from 'react';
import { Calendar, Download, FileText, Layers, SquareCheckBig } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCurrency, formatMonthLabel, getTodayISO } from '../utils/formatters';
import {
  DEFAULT_MONTHLY_SCOPE,
  generateMonthlyDataPdf,
  getMonthlyDataSummaries,
  type MonthlyPdfScope,
} from '../utils/pdfExport';
import { Modal } from './Modal';

interface MonthlyPdfModalProps {
  open: boolean;
  onClose: () => void;
}

export function MonthlyPdfModal({ open, onClose }: MonthlyPdfModalProps) {
  const { db, currentUser, showToast, recordActivityLog } = useApp();
  const currency = db.settings.currencySymbol;
  const summaries = useMemo(() => getMonthlyDataSummaries(db), [db]);

  const [mode, setMode] = useState<'single' | 'all'>('single');
  const [selectedMonth, setSelectedMonth] = useState(
    () => summaries.find((s) => s.totalRecords > 0)?.monthKey || getTodayISO().slice(0, 7)
  );
  const [scope, setScope] = useState<MonthlyPdfScope>(DEFAULT_MONTHLY_SCOPE);
  const [generating, setGenerating] = useState(false);

  const singleSummary = useMemo(
    () =>
      summaries.find((s) => s.monthKey === selectedMonth) || {
        monthKey: selectedMonth,
        label: formatMonthLabel(selectedMonth),
        bookingsCount: 0,
        paymentsCount: 0,
        expensesCount: 0,
        salaryCount: 0,
        customersCount: 0,
        logsCount: 0,
        totalRecords: 0,
        revenue: 0,
        expenses: 0,
        netProfit: 0,
      },
    [summaries, selectedMonth]
  );

  const allSummary = useMemo(() => {
    const active = summaries.filter((s) => s.totalRecords > 0);
    return {
      monthsCount: active.length,
      bookingsCount: active.reduce((sum, s) => sum + s.bookingsCount, 0),
      paymentsCount: active.reduce((sum, s) => sum + s.paymentsCount, 0),
      expensesCount: active.reduce((sum, s) => sum + s.expensesCount, 0),
      salaryCount: active.reduce((sum, s) => sum + s.salaryCount, 0),
      customersCount: active.reduce((sum, s) => sum + s.customersCount, 0),
      revenue: active.reduce((sum, s) => sum + s.revenue, 0),
      expenses: active.reduce((sum, s) => sum + s.expenses, 0),
      netProfit: active.reduce((sum, s) => sum + s.netProfit, 0),
    };
  }, [summaries]);

  const activeSummary = mode === 'single' ? singleSummary : allSummary;

  const hasSelectedSection =
    scope.includeBookings ||
    scope.includePayments ||
    scope.includeExpenses ||
    scope.includeSalaries ||
    scope.includeCustomers ||
    scope.includeActivityLogs;

  const toggleScope = (key: keyof MonthlyPdfScope) => {
    setScope((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Month-wise All Data PDF Export"
      subtitle="Generate a clean, printable A4 landscape PDF containing monthly bookings, payments, expenses, salaries, and customers"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setMode('single')}
            className={`text-left p-3.5 rounded-xl border transition-colors ${
              mode === 'single'
                ? 'border-red-500 bg-red-50/70 dark:bg-red-950/30 dark:border-red-700'
                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
            }`}
          >
            <div className="flex items-center gap-2">
              <Calendar
                className={`w-4 h-4 ${
                  mode === 'single' ? 'text-red-600 dark:text-red-400' : 'text-slate-400'
                }`}
              />
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Specific Month PDF
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Download all records and financial totals for one selected month.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setMode('all')}
            className={`text-left p-3.5 rounded-xl border transition-colors ${
              mode === 'all'
                ? 'border-red-500 bg-red-50/70 dark:bg-red-950/30 dark:border-red-700'
                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
            }`}
          >
            <div className="flex items-center gap-2">
              <Layers
                className={`w-4 h-4 ${
                  mode === 'all' ? 'text-red-600 dark:text-red-400' : 'text-slate-400'
                }`}
              />
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                All Months (Month-by-Month Book)
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Combined PDF with master month-wise summary plus separate pages for every month.
            </p>
          </button>
        </div>

        {mode === 'single' && (
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <label
                  htmlFor="monthly-pdf-picker"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  Select Month
                </label>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Pick from recorded months below or choose any calendar month
                </p>
              </div>
              <input
                id="monthly-pdf-picker"
                type="month"
                value={selectedMonth}
                onChange={(e) => {
                  if (e.target.value) setSelectedMonth(e.target.value);
                }}
                className="px-3 py-1.5 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>

            {summaries.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {summaries.slice(0, 8).map((s) => (
                  <button
                    key={s.monthKey}
                    type="button"
                    onClick={() => setSelectedMonth(s.monthKey)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                      selectedMonth === s.monthKey
                        ? 'bg-red-600 text-white border-red-600'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {s.label} ({s.totalRecords})
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {mode === 'single'
                ? `${singleSummary.label} (${selectedMonth}) Summary`
                : `All Months Summary (${allSummary.monthsCount} Active Months)`}
            </span>
            <span className="text-xs font-mono font-semibold text-slate-700 dark:text-slate-300">
              Net Profit: {formatCurrency(activeSummary.netProfit, currency)}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Bookings</p>
              <p className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {activeSummary.bookingsCount}
              </p>
            </div>
            <div className="px-3 py-2 rounded-lg bg-green-50/70 dark:bg-green-950/30 border border-green-200 dark:border-green-900/60">
              <p className="text-[11px] text-green-700 dark:text-green-300">
                Revenue ({activeSummary.paymentsCount})
              </p>
              <p className="text-sm font-bold font-mono tabular-nums text-green-700 dark:text-green-300">
                {formatCurrency(activeSummary.revenue, currency)}
              </p>
            </div>
            <div className="px-3 py-2 rounded-lg bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60">
              <p className="text-[11px] text-red-700 dark:text-red-300">
                Expenses ({activeSummary.expensesCount})
              </p>
              <p className="text-sm font-bold font-mono tabular-nums text-red-700 dark:text-red-300">
                {formatCurrency(activeSummary.expenses, currency)}
              </p>
            </div>
            <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Salaries & Cust.</p>
              <p className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {activeSummary.salaryCount} / {activeSummary.customersCount}
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <SquareCheckBig className="w-3.5 h-3.5 text-red-600" />
            <span>Sections Included in PDF</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {(
              [
                { key: 'includeBookings', label: 'Bookings Register' },
                { key: 'includePayments', label: 'Payments Collected' },
                { key: 'includeExpenses', label: 'Business Expenses' },
                { key: 'includeSalaries', label: 'Staff Salary Payouts' },
                { key: 'includeCustomers', label: 'New Customers' },
                { key: 'includeActivityLogs', label: 'Activity Logs' },
                { key: 'includeCancelledBookings', label: 'Include Cancelled Tours' },
              ] as const
            ).map((opt) => (
              <label
                key={opt.key}
                className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer text-xs text-slate-700 dark:text-slate-200"
              >
                <input
                  type="checkbox"
                  checked={scope[opt.key]}
                  onChange={() => toggleScope(opt.key)}
                  className="rounded border-slate-300 text-red-600 focus:ring-red-500"
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={generating || !hasSelectedSection}
            onClick={() => {
              if (!hasSelectedSection) {
                showToast('error', 'Select at least one data section to export.');
                return;
              }
              setGenerating(true);
              try {
                const res = generateMonthlyDataPdf({
                  db,
                  mode,
                  monthKey: selectedMonth,
                  generatedBy: currentUser?.name || 'Administrator',
                  scope,
                });
                recordActivityLog(
                  'Backup',
                  'Monthly PDF Exported',
                  mode === 'single'
                    ? `Downloaded complete monthly data PDF (${formatMonthLabel(selectedMonth)}) as ${res.filename}.`
                    : `Downloaded month-wise all data PDF across ${res.monthsCount} month(s) as ${res.filename}.`,
                  'system'
                );
                showToast(
                  'success',
                  'Monthly PDF downloaded',
                  `${res.filename} saved (${mode === 'single' ? formatMonthLabel(selectedMonth) : `${res.monthsCount} months`}).`
                );
                onClose();
              } catch (err) {
                showToast(
                  'error',
                  'PDF generation failed',
                  err instanceof Error ? err.message : 'Unable to generate PDF document.'
                );
              } finally {
                setGenerating(false);
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 transition-colors"
          >
            <FileText className="w-3.5 h-3.5" />
            <Download className="w-3.5 h-3.5" />
            <span>
              {generating
                ? 'Generating PDF...'
                : mode === 'single'
                  ? `Download ${singleSummary.label} PDF`
                  : 'Download Month-wise All Data PDF'}
            </span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
