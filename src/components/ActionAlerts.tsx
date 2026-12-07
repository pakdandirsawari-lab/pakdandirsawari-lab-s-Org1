import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  MessageCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Booking } from '../types';
import { getActionAlerts } from '../utils/calculations';
import { formatCurrency, formatDate } from '../utils/formatters';
import { StatusBadge } from './StatusBadge';
import { WhatsAppAlertModal } from './WhatsAppAlertModal';

export function ActionAlerts() {
  const { db, setActiveRoute, showToast, recordActivityLog } = useApp();
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'unpaid'>('all');
  const [modalBooking, setModalBooking] = useState<Booking | null>(null);

  const currency = db.settings.currencySymbol;
  const dateFormat = db.settings.dateFormat;

  const alerts = useMemo(
    () => getActionAlerts(db.bookings, db.payments, db.customers, db.settings),
    [db.bookings, db.payments, db.customers, db.settings]
  );

  const upcomingCount = useMemo(() => alerts.filter((a) => a.isUpcoming48h).length, [alerts]);
  const unpaidCount = useMemo(() => alerts.filter((a) => a.hasUnpaidBalance).length, [alerts]);

  const filtered = useMemo(() => {
    if (filter === 'upcoming') return alerts.filter((a) => a.isUpcoming48h);
    if (filter === 'unpaid') return alerts.filter((a) => a.hasUnpaidBalance);
    return alerts;
  }, [alerts, filter]);

  return (
    <section
      aria-label="Booking notifications and action alerts"
      className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 border-l-4 border-l-red-600 rounded-xl overflow-hidden"
    >
      <div className="px-5 py-3.5 border-b border-stone-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
            <BellRing className="w-4 h-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Action Alerts: Upcoming Tours (&lt;48h) &amp; Unpaid Balances
              </h3>
              {alerts.length > 0 && (
                <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-semibold rounded-md bg-red-600 text-white">
                  {alerts.length} active
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Send pre-departure &lt;48h WhatsApp alert messages or payment reminders directly to
              travellers
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 bg-stone-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filter === 'all'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              All ({alerts.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('upcoming')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filter === 'upcoming'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              &lt;48h Alert ({upcomingCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unpaid')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filter === 'unpaid'
                  ? 'bg-yellow-500 text-red-950 font-semibold shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              Unpaid ({unpaidCount})
            </button>
          </div>

          <button
            type="button"
            onClick={() => setActiveRoute('bookings')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400 hover:underline whitespace-nowrap ml-1"
          >
            <span>Open Bookings</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="px-5 py-6 flex items-center justify-center gap-2.5 text-xs text-green-700 dark:text-green-400 bg-green-50/40 dark:bg-green-950/20">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            {filter === 'upcoming'
              ? 'No active bookings are departing within the next 48 hours.'
              : filter === 'unpaid'
                ? 'All active bookings are fully settled with zero unpaid balances.'
                : 'All clear — no tours departing within 48 hours or pending unpaid balances.'}
          </span>
        </div>
      ) : (
        <div className="divide-y divide-stone-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
          {filtered.map((item) => {
            const { booking } = item;
            const rowClass = item.isUpcoming48h
              ? 'bg-red-50/40 dark:bg-red-950/15 hover:bg-red-50/75 dark:hover:bg-red-950/30'
              : 'bg-yellow-50/35 dark:bg-yellow-950/10 hover:bg-yellow-50/70 dark:hover:bg-yellow-950/25';

            return (
              <div
                key={booking.id}
                className={`px-5 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors ${rowClass}`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-red-600 dark:text-red-400">
                      {booking.id}
                    </span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {booking.customerName}
                    </span>
                    <StatusBadge status={booking.status} />
                    {item.isUpcoming48h && item.departureBadgeLabel && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-md bg-red-100 text-red-800 border border-red-300 dark:bg-red-950/70 dark:text-red-300 dark:border-red-800">
                        <CalendarClock className="w-3 h-3" />
                        <span>{item.departureBadgeLabel}</span>
                      </span>
                    )}
                    {item.hasUnpaidBalance && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold font-mono tabular-nums rounded-md bg-yellow-100 text-yellow-900 border border-yellow-300 dark:bg-yellow-950/70 dark:text-yellow-300 dark:border-yellow-800">
                        <CircleAlert className="w-3 h-3" />
                        <span>Due: {formatCurrency(item.remainingAmount, currency)}</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                    {booking.destination} · {booking.packageName} · Travel:{' '}
                    <span className="font-mono font-medium">
                      {formatDate(booking.travelStartDate, dateFormat)}
                    </span>{' '}
                    · Phone:{' '}
                    <span className="font-mono">{item.recipientPhone || 'No phone recorded'}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setModalBooking(booking)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    <CalendarClock className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                    <span>{item.isUpcoming48h ? 'Edit <48h Msg' : 'Preview Msg'}</span>
                  </button>

                  {item.whatsappUrl ? (
                    <a
                      href={item.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        recordActivityLog(
                          'Booking',
                          item.isUpcoming48h
                            ? 'WhatsApp <48h Alert Sent'
                            : 'WhatsApp Reminder Sent',
                          `Sent ${item.isUpcoming48h ? '<48h departure alert' : 'payment reminder'} via WhatsApp to ${booking.customerName} (${item.recipientPhone}).`,
                          'status',
                          booking.id
                        );
                        showToast(
                          'success',
                          'Opening WhatsApp',
                          `${item.isUpcoming48h ? '<48h departure alert' : 'Follow-up'} message ready for ${booking.customerName}.`
                        );
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-green-600 text-white hover:bg-green-700 transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{item.isUpcoming48h ? 'Send <48h WhatsApp' : 'Send WhatsApp'}</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        showToast(
                          'error',
                          'Valid phone number required',
                          `Add a valid phone number for ${booking.customerName} to contact via WhatsApp.`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-green-600/70 text-white hover:bg-green-700 transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{item.isUpcoming48h ? 'Send <48h WhatsApp' : 'Send WhatsApp'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <WhatsAppAlertModal booking={modalBooking} onClose={() => setModalBooking(null)} />
    </section>
  );
}
