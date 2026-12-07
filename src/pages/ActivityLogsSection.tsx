import { useMemo, useState } from 'react';
import { Download, Filter, History, Search, Trash2, UserCheck } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { useApp } from '../context/AppContext';
import type { ActivitySeverity } from '../types';
import { exportToCsv, formatDate } from '../utils/formatters';

const MODULE_OPTIONS = [
  'All',
  'Booking',
  'Payment',
  'Expense',
  'Customer',
  'Package',
  'Staff',
  'Partner',
  'Settings',
  'Security',
  'Backup',
];

const SEVERITY_OPTIONS = [
  { value: 'All', label: 'All Actions' },
  { value: 'status', label: 'Status Changes' },
  { value: 'create', label: 'Created / Added' },
  { value: 'update', label: 'Updated' },
  { value: 'delete', label: 'Deleted' },
  { value: 'system', label: 'System / Backup' },
];

function getSeverityBadgeClass(severity: ActivitySeverity): string {
  switch (severity) {
    case 'create':
      return 'bg-green-50 text-green-700 border-green-200 dark:bg-green-950/40 dark:text-green-300 dark:border-green-800';
    case 'status':
      return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800';
    case 'delete':
      return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800';
    case 'system':
      return 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
    default:
      return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800';
  }
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function ActivityLogsSection() {
  const { db, clearActivityLogs, showToast } = useApp();
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('All');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const sortedLogs = useMemo(
    () =>
      [...(Array.isArray(db.activityLogs) ? db.activityLogs : [])].sort((a, b) =>
        b.timestamp.localeCompare(a.timestamp)
      ),
    [db.activityLogs]
  );

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedLogs.filter((log) => {
      if (moduleFilter !== 'All' && log.entity !== moduleFilter) return false;
      if (severityFilter !== 'All' && log.severity !== severityFilter) return false;
      if (!q) return true;
      return (
        log.action.toLowerCase().includes(q) ||
        log.details.toLowerCase().includes(q) ||
        log.actorName.toLowerCase().includes(q) ||
        log.entity.toLowerCase().includes(q) ||
        (log.entityId || '').toLowerCase().includes(q)
      );
    });
  }, [sortedLogs, search, moduleFilter, severityFilter]);

  const stats = useMemo(
    () => ({
      total: sortedLogs.length,
      status: sortedLogs.filter((l) => l.severity === 'status').length,
      create: sortedLogs.filter((l) => l.severity === 'create').length,
      delete: sortedLogs.filter((l) => l.severity === 'delete').length,
    }),
    [sortedLogs]
  );

  const handleExportLogs = () => {
    if (filteredLogs.length === 0) {
      showToast('info', 'Nothing to export', 'No activity log entries match your current filter.');
      return;
    }
    exportToCsv(
      `activity-logs-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Log ID', 'Timestamp', 'Actor', 'Role', 'Module', 'Record ID', 'Action', 'Details'],
      filteredLogs.map((l) => [
        l.id,
        l.timestamp,
        l.actorName,
        l.actorRole,
        l.entity,
        l.entityId || '',
        l.action,
        l.details,
      ])
    );
    showToast('success', 'Activity logs exported', `${filteredLogs.length} entries saved to CSV.`);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Administrative Activity Log
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Audit trail of critical actions including booking status updates, payment entries,
                expense deletions, and configuration changes.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportLogs}
              disabled={filteredLogs.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              disabled={sortedLogs.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-40 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Logs</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total Events</p>
            <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
              {stats.total}
            </p>
          </div>
          <div className="px-3.5 py-2.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/60">
            <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
              Status Changes
            </p>
            <p className="text-lg font-bold tabular-nums text-amber-800 dark:text-amber-200 mt-0.5">
              {stats.status}
            </p>
          </div>
          <div className="px-3.5 py-2.5 rounded-lg bg-green-50/70 dark:bg-green-950/20 border border-green-200 dark:border-green-900/60">
            <p className="text-[11px] font-medium text-green-700 dark:text-green-300">Additions</p>
            <p className="text-lg font-bold tabular-nums text-green-800 dark:text-green-200 mt-0.5">
              {stats.create}
            </p>
          </div>
          <div className="px-3.5 py-2.5 rounded-lg bg-red-50/70 dark:bg-red-950/20 border border-red-200 dark:border-red-900/60">
            <p className="text-[11px] font-medium text-red-700 dark:text-red-300">Deletions</p>
            <p className="text-lg font-bold tabular-nums text-red-800 dark:text-red-200 mt-0.5">
              {stats.delete}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by action, booking/payment ID, actor, or details..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="md:col-span-3 relative">
            <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              aria-label="Filter by module"
              className="w-full pl-8 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              {MODULE_OPTIONS.map((mod) => (
                <option key={mod} value={mod}>
                  {mod === 'All' ? 'All Modules' : mod}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              aria-label="Filter by action type"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              {SEVERITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {filteredLogs.length === 0 ? (
        <EmptyState
          icon={<History className="w-6 h-6" />}
          title={
            sortedLogs.length === 0 ? 'No activity logs recorded yet' : 'No matching log entries'
          }
          description={
            sortedLogs.length === 0
              ? 'Actions such as booking status changes, payment additions, and expense deletions will automatically appear here.'
              : 'Try adjusting your search query or module filter to view older administrative records.'
          }
          actionLabel={
            sortedLogs.length > 0 && (search || moduleFilter !== 'All' || severityFilter !== 'All')
              ? 'Reset Filters'
              : undefined
          }
          onAction={
            sortedLogs.length > 0 && (search || moduleFilter !== 'All' || severityFilter !== 'All')
              ? () => {
                  setSearch('');
                  setModuleFilter('All');
                  setSeverityFilter('All');
                }
              : undefined
          }
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 whitespace-nowrap">Date &amp; Time</th>
                  <th className="py-3 px-4 whitespace-nowrap">Action</th>
                  <th className="py-3 px-4 whitespace-nowrap">Module / ID</th>
                  <th className="py-3 px-4">Details</th>
                  <th className="py-3 px-4 whitespace-nowrap">Performed By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filteredLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors align-top"
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {formatDate(log.timestamp, db.settings.dateFormat)}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formatTime(log.timestamp)}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold border ${getSeverityBadgeClass(
                          log.severity
                        )}`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {log.entity}
                      </div>
                      {log.entityId && (
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                          {log.entityId}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300 max-w-md leading-relaxed">
                      {log.details}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800 dark:text-slate-200">
                        <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                        <span>{log.actorName}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 pl-5">
                        {log.actorRole}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        onConfirm={clearActivityLogs}
        title="Clear All Activity Logs"
        confirmLabel="Clear Logs"
        message="This will permanently remove all recorded audit log entries from local storage and your synced database. Business records (bookings, payments, expenses) will not be affected."
      />
    </div>
  );
}
