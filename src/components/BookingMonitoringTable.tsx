import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarClock,
  Eye,
  MapPin,
  MessageCircle,
  Search,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Booking, BookingStatus } from '../types';
import {
  getActionAlerts,
  getBookingPaidAmount,
  getBookingRemainingBalance,
} from '../utils/calculations';
import { formatCurrency, formatDate } from '../utils/formatters';
import { Modal } from './Modal';
import { StatusBadge } from './StatusBadge';
import { WhatsAppAlertModal } from './WhatsAppAlertModal';

const MONITOR_STATUSES: BookingStatus[] = ['Pending', 'Confirmed', 'Completed'];

type SortField =
  | 'id'
  | 'customerName'
  | 'destination'
  | 'travelStartDate'
  | 'totalCost'
  | 'paid'
  | 'balance'
  | 'status';

export function BookingMonitoringTable() {
  const { db, setActiveRoute, updateBooking, showToast } = useApp();
  const currency = db.settings.currencySymbol;
  const dateFormat = db.settings.dateFormat;

  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'Confirmed' | 'Completed'>(
    'All'
  );
  const [query, setQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('travelStartDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [inspectedBooking, setInspectedBooking] = useState<Booking | null>(null);
  const [whatsappBooking, setWhatsappBooking] = useState<Booking | null>(null);

  const alertMap = useMemo(() => {
    const alerts = getActionAlerts(db.bookings, db.payments, db.customers, db.settings);
    return new Map(alerts.map((a) => [a.booking.id, a]));
  }, [db.bookings, db.payments, db.customers, db.settings]);

  const rows = useMemo(
    () =>
      db.bookings
        .filter((b) => MONITOR_STATUSES.includes(b.status))
        .map((booking) => ({
          booking,
          paid: getBookingPaidAmount(booking.id, db.payments),
          balance: getBookingRemainingBalance(booking, db.payments),
        })),
    [db.bookings, db.payments]
  );

  const counts = useMemo(
    () => ({
      All: rows.length,
      Pending: rows.filter((r) => r.booking.status === 'Pending').length,
      Confirmed: rows.filter((r) => r.booking.status === 'Confirmed').length,
      Completed: rows.filter((r) => r.booking.status === 'Completed').length,
    }),
    [rows]
  );

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [
      ...rows.filter(({ booking }) => {
        if (statusFilter !== 'All' && booking.status !== statusFilter) return false;
        if (
          q &&
          !`${booking.id} ${booking.customerName} ${booking.customerPhone} ${booking.destination} ${booking.packageName}`
            .toLowerCase()
            .includes(q)
        ) {
          return false;
        }
        return true;
      }),
    ].sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'id':
          cmp = a.booking.id.localeCompare(b.booking.id);
          break;
        case 'customerName':
          cmp = a.booking.customerName.localeCompare(b.booking.customerName);
          break;
        case 'destination':
          cmp = a.booking.destination.localeCompare(b.booking.destination);
          break;
        case 'travelStartDate':
          cmp = a.booking.travelStartDate.localeCompare(b.booking.travelStartDate);
          break;
        case 'totalCost':
          cmp = a.booking.totalCost - b.booking.totalCost;
          break;
        case 'paid':
          cmp = a.paid - b.paid;
          break;
        case 'balance':
          cmp = a.balance - b.balance;
          break;
        case 'status':
          cmp = a.booking.status.localeCompare(b.booking.status);
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [rows, statusFilter, query, sortField, sortDir]);

  const totals = useMemo(
    () =>
      filteredRows.reduce(
        (acc, r) => ({
          totalCost: acc.totalCost + r.booking.totalCost,
          paid: acc.paid + r.paid,
          balance: acc.balance + r.balance,
        }),
        { totalCost: 0, paid: 0, balance: 0 }
      ),
    [filteredRows]
  );

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'totalCost' || field === 'paid' || field === 'balance' ? 'desc' : 'asc');
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField === field) {
      return sortDir === 'asc' ? (
        <ArrowUp className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
      ) : (
        <ArrowDown className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
      );
    }
    return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 opacity-70" />;
  };

  const activeBooking =
    (inspectedBooking && db.bookings.find((b) => b.id === inspectedBooking.id)) || null;

  return (
    <div className="xl:col-span-2 bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
      <div className="px-5 py-4 border-b border-stone-100 dark:border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Booking Monitoring Table
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pending, confirmed, and completed tours with sortable columns
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveRoute('bookings')}
            className="text-xs font-semibold text-red-600 dark:text-red-400 hover:underline whitespace-nowrap shrink-0"
          >
            Manage All Bookings
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="inline-flex items-center p-1 bg-stone-100 dark:bg-slate-800 rounded-lg self-start overflow-x-auto max-w-full">
            {(['All', 'Pending', 'Confirmed', 'Completed'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab} ({counts[tab]})
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter ID, customer, place..."
              aria-label="Filter booking table"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-red-500/30"
            />
          </div>
        </div>
      </div>

      <div className="overflow-x-auto flex-1">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <th
                className="py-2.5 px-4 whitespace-nowrap"
                aria-sort={
                  sortField === 'id' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'
                }
              >
                <button
                  type="button"
                  onClick={() => toggleSort('id')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-200 whitespace-nowrap"
                >
                  <span>Booking ID</span>
                  {renderSortIcon('id')}
                </button>
              </th>
              <th
                className="py-2.5 px-4 whitespace-nowrap"
                aria-sort={
                  sortField === 'customerName'
                    ? sortDir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                }
              >
                <button
                  type="button"
                  onClick={() => toggleSort('customerName')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-200 whitespace-nowrap"
                >
                  <span>Customer</span>
                  {renderSortIcon('customerName')}
                </button>
              </th>
              <th
                className="py-2.5 px-4 whitespace-nowrap"
                aria-sort={
                  sortField === 'destination'
                    ? sortDir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                }
              >
                <button
                  type="button"
                  onClick={() => toggleSort('destination')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-200 whitespace-nowrap"
                >
                  <span>Destination</span>
                  {renderSortIcon('destination')}
                </button>
              </th>
              <th
                className="py-2.5 px-4 whitespace-nowrap"
                aria-sort={
                  sortField === 'travelStartDate'
                    ? sortDir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                }
              >
                <button
                  type="button"
                  onClick={() => toggleSort('travelStartDate')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-200 whitespace-nowrap"
                >
                  <span>Travel Date</span>
                  {renderSortIcon('travelStartDate')}
                </button>
              </th>
              <th
                className="py-2.5 px-4 text-right whitespace-nowrap"
                aria-sort={
                  sortField === 'totalCost'
                    ? sortDir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                }
              >
                <button
                  type="button"
                  onClick={() => toggleSort('totalCost')}
                  className="inline-flex items-center justify-end gap-1 hover:text-slate-900 dark:hover:text-slate-200 whitespace-nowrap"
                >
                  <span>Total</span>
                  {renderSortIcon('totalCost')}
                </button>
              </th>
              <th
                className="py-2.5 px-4 text-right whitespace-nowrap"
                aria-sort={
                  sortField === 'paid' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'
                }
              >
                <button
                  type="button"
                  onClick={() => toggleSort('paid')}
                  className="inline-flex items-center justify-end gap-1 hover:text-slate-900 dark:hover:text-slate-200 whitespace-nowrap"
                >
                  <span>Paid</span>
                  {renderSortIcon('paid')}
                </button>
              </th>
              <th
                className="py-2.5 px-4 text-right whitespace-nowrap"
                aria-sort={
                  sortField === 'balance'
                    ? sortDir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                }
              >
                <button
                  type="button"
                  onClick={() => toggleSort('balance')}
                  className="inline-flex items-center justify-end gap-1 hover:text-slate-900 dark:hover:text-slate-200 whitespace-nowrap"
                >
                  <span>Balance</span>
                  {renderSortIcon('balance')}
                </button>
              </th>
              <th
                className="py-2.5 px-4 whitespace-nowrap"
                aria-sort={
                  sortField === 'status' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'
                }
              >
                <button
                  type="button"
                  onClick={() => toggleSort('status')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-200 whitespace-nowrap"
                >
                  <span>Status</span>
                  {renderSortIcon('status')}
                </button>
              </th>
              <th className="py-2.5 px-3 text-right whitespace-nowrap">View</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-10 text-center text-xs text-slate-400">
                  No bookings match the selected status or search filter.
                </td>
              </tr>
            ) : (
              filteredRows.map(({ booking, paid, balance }) => {
                const alert = alertMap.get(booking.id);
                const rowTone = alert?.isUpcoming48h
                  ? 'bg-red-50/40 dark:bg-red-950/15 hover:bg-red-50/70'
                  : alert?.hasUnpaidBalance
                    ? 'bg-yellow-50/30 dark:bg-yellow-950/10 hover:bg-yellow-50/60'
                    : 'hover:bg-yellow-50/50 dark:hover:bg-slate-800/40';

                return (
                  <tr
                    key={booking.id}
                    onClick={() => setInspectedBooking(booking)}
                    className={`${rowTone} cursor-pointer transition-colors`}
                  >
                    <td className="py-2.5 px-4 font-mono text-xs font-semibold text-red-600 dark:text-red-400 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span>{booking.id}</span>
                        {alert?.isUpcoming48h && (
                          <span
                            title="Upcoming within 48 hours"
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-sans font-semibold rounded bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300"
                          >
                            <CalendarClock className="w-2.5 h-2.5" />
                            ≤48h
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <p className="text-xs font-medium text-slate-900 dark:text-slate-100">
                        {booking.customerName}
                      </p>
                      <p className="text-[11px] font-mono text-slate-400">
                        {booking.adults}A{booking.children > 0 ? `+${booking.children}C` : ''} ·{' '}
                        {booking.rooms}R
                      </p>
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        {booking.destination}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate max-w-[160px]">
                        {booking.packageName}
                      </p>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {formatDate(booking.travelStartDate, dateFormat)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {formatCurrency(booking.totalCost, currency)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-green-600 dark:text-green-400 whitespace-nowrap">
                      {formatCurrency(paid, currency)}
                    </td>
                    <td
                      className={`py-2.5 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap ${
                        balance > 0
                          ? 'text-yellow-700 dark:text-yellow-400 font-semibold'
                          : 'text-slate-400'
                      }`}
                    >
                      {formatCurrency(balance, currency)}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <StatusBadge status={booking.status} />
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-0.5">
                        {alert && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setWhatsappBooking(booking);
                            }}
                            title={
                              alert.isUpcoming48h
                                ? 'Send <48h Alert WhatsApp Message'
                                : 'Send WhatsApp Reminder Message'
                            }
                            aria-label={`Open WhatsApp alert message for ${booking.customerName}`}
                            className={`p-1.5 rounded-lg transition-colors ${
                              alert.isUpcoming48h
                                ? 'text-red-600 bg-red-50 hover:bg-red-100 dark:text-red-400 dark:bg-red-950/50 dark:hover:bg-red-950'
                                : 'text-green-600 hover:bg-green-50 dark:text-green-400 dark:hover:bg-green-950/50'
                            }`}
                          >
                            <MessageCircle className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setInspectedBooking(booking);
                          }}
                          aria-label={`Inspect booking ${booking.id}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>

          {filteredRows.length > 0 && (
            <tfoot>
              <tr className="bg-stone-50 dark:bg-slate-800/60 border-t border-stone-200 dark:border-slate-800 text-xs font-semibold">
                <td colSpan={4} className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                  Showing {filteredRows.length} booking{filteredRows.length === 1 ? '' : 's'}
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  {formatCurrency(totals.totalCost, currency)}
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-green-600 dark:text-green-400 whitespace-nowrap">
                  {formatCurrency(totals.paid, currency)}
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-yellow-700 dark:text-yellow-400 whitespace-nowrap">
                  {formatCurrency(totals.balance, currency)}
                </td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <Modal
        open={!!activeBooking}
        onClose={() => setInspectedBooking(null)}
        title={activeBooking ? `Quick Monitor · ${activeBooking.id}` : ''}
        subtitle={
          activeBooking
            ? `${activeBooking.packageName} · Booked ${formatDate(activeBooking.bookingDate, dateFormat)}`
            : ''
        }
        maxWidthClass="max-w-xl"
      >
        {activeBooking &&
          (() => {
            const paid = getBookingPaidAmount(activeBooking.id, db.payments);
            const balance = getBookingRemainingBalance(activeBooking, db.payments);
            const alert = alertMap.get(activeBooking.id);
            return (
              <div className="space-y-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <StatusBadge status={activeBooking.status} />
                    <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" /> {activeBooking.destination}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" /> {activeBooking.adults}A +{' '}
                      {activeBooking.children}C
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-slate-500 dark:text-slate-400">
                      Update Status:
                    </label>
                    <select
                      value={activeBooking.status}
                      onChange={(e) =>
                        updateBooking(activeBooking.id, {
                          status: e.target.value as BookingStatus,
                        })
                      }
                      className="px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Confirmed">Confirmed</option>
                      <option value="Completed">Completed</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 space-y-1">
                    <p className="font-semibold text-slate-500">Customer</p>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {activeBooking.customerName}
                    </p>
                    <p className="font-mono text-slate-600 dark:text-slate-300">
                      {activeBooking.customerPhone}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 space-y-1">
                    <p className="font-semibold text-slate-500">Travel Window</p>
                    <p className="font-mono text-slate-800 dark:text-slate-200">
                      {formatDate(activeBooking.travelStartDate, dateFormat)} to{' '}
                      {formatDate(activeBooking.travelEndDate, dateFormat)}
                    </p>
                    <p className="text-slate-500 truncate">
                      Hotel: {activeBooking.hotelDetails || '—'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                    <p className="text-xs text-slate-500">Total Cost</p>
                    <p className="text-base font-bold font-mono tabular-nums mt-0.5">
                      {formatCurrency(activeBooking.totalCost, currency)}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg border border-stone-200 dark:border-slate-800">
                    <p className="text-xs text-slate-500">Paid</p>
                    <p className="text-base font-bold font-mono tabular-nums text-green-600 dark:text-green-400 mt-0.5">
                      {formatCurrency(paid, currency)}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg border border-stone-200 dark:border-slate-800">
                    <p className="text-xs text-slate-500">Balance</p>
                    <p className="text-base font-bold font-mono tabular-nums text-yellow-700 dark:text-yellow-400 mt-0.5">
                      {formatCurrency(balance, currency)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                  {alert?.whatsappUrl && (
                    <a
                      href={alert.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        showToast(
                          'success',
                          'Opening WhatsApp',
                          `Pre-filled message ready for ${activeBooking.customerName}.`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-green-600 text-white hover:bg-green-700"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Contact via WhatsApp</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setInspectedBooking(null)}
                    className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInspectedBooking(null);
                      setActiveRoute('bookings');
                    }}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700"
                  >
                    Open Full Bookings Module
                  </button>
                </div>
              </div>
            );
          })()}
      </Modal>

      <WhatsAppAlertModal booking={whatsappBooking} onClose={() => setWhatsappBooking(null)} />
    </div>
  );
}
