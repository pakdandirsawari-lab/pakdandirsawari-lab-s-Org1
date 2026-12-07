import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CalendarClock,
  Car,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Compass,
  Hotel,
  MessageCircle,
  Sparkles,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Booking } from '../types';
import {
  getBookingDepartureAlertInfo,
  getBookingPaidAmount,
  getBookingRemainingBalance,
} from '../utils/calculations';
import { formatCurrency, formatDate, getTodayISO } from '../utils/formatters';
import { StatusBadge } from './StatusBadge';
import { WhatsAppAlertModal } from './WhatsAppAlertModal';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function parseISODate(iso: string): Date | null {
  if (!iso) return null;
  const parts = iso.split('T')[0].split('-');
  if (parts.length !== 3) return null;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  const dt = new Date(year, month - 1, day, 0, 0, 0, 0);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) {
    return null;
  }
  return dt;
}

function getDayCount(start: Date, end: Date): number {
  const diff = Math.round((end.getTime() - start.getTime()) / 86400000);
  return Math.max(1, diff + 1);
}

function formatSelectedHeading(iso: string): string {
  const d = parseISODate(iso);
  return d
    ? d.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : iso;
}

function getCalendarPillClasses(
  status: Booking['status'],
  isStart: boolean,
  isUpcoming48h: boolean
): string {
  if (isUpcoming48h && isStart) {
    return 'bg-red-100 text-red-900 border-red-300 dark:bg-red-950/70 dark:text-red-200 dark:border-red-800';
  }
  switch (status) {
    case 'Confirmed':
      return isStart
        ? 'bg-emerald-600 text-white border-emerald-700 dark:bg-emerald-700 dark:border-emerald-600'
        : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900';
    case 'Pending':
      return isStart
        ? 'bg-amber-500 text-slate-950 border-amber-600 dark:bg-amber-600 dark:text-white dark:border-amber-500'
        : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900';
    case 'Completed':
      return isStart
        ? 'bg-sky-600 text-white border-sky-700 dark:bg-sky-700 dark:border-sky-600'
        : 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-900';
    case 'Cancelled':
      return 'bg-rose-50 text-rose-700 border-rose-200 line-through opacity-75 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  }
}

interface CalendarBookingEntry {
  booking: Booking;
  isStart: boolean;
  isEnd: boolean;
  dayNumber: number;
  totalDays: number;
  isUpcoming48h: boolean;
  departureBadgeLabel: string | null;
}

export function TourScheduleCalendar() {
  const { db, setActiveRoute } = useApp();
  const currency = db.settings.currencySymbol;
  const dateFormat = db.settings.dateFormat;
  const todayISO = getTodayISO();
  const todayDate = useMemo(() => parseISODate(todayISO) ?? new Date(), [todayISO]);

  const [viewYear, setViewYear] = useState(() => todayDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => todayDate.getMonth());
  const [selectedISO, setSelectedISO] = useState(todayISO);
  const [statusFilter, setStatusFilter] = useState<
    'upcomingActive' | 'Confirmed' | 'Pending' | 'All'
  >('upcomingActive');
  const [spanMode, setSpanMode] = useState<'span' | 'departures'>('span');
  const [whatsappBooking, setWhatsappBooking] = useState<Booking | null>(null);

  const visibleBookings = useMemo(
    () =>
      db.bookings.filter((b) => {
        if (statusFilter === 'upcomingActive') {
          return b.status === 'Confirmed' || b.status === 'Pending';
        }
        if (statusFilter === 'Confirmed') return b.status === 'Confirmed';
        if (statusFilter === 'Pending') return b.status === 'Pending';
        return true;
      }),
    [db.bookings, statusFilter]
  );

  const calendarDays = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cellCount = firstWeekday + daysInMonth > 35 ? 42 : 35;
    const gridStart = new Date(viewYear, viewMonth, 1 - firstWeekday);
    const cells: Array<{ date: Date; dateISO: string; inCurrentMonth: boolean }> = [];
    for (let i = 0; i < cellCount; i += 1) {
      const dt = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      cells.push({
        date: dt,
        dateISO: toISODate(dt),
        inCurrentMonth: dt.getMonth() === viewMonth && dt.getFullYear() === viewYear,
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const entriesByDate = useMemo(() => {
    const map = new Map<string, CalendarBookingEntry[]>();
    if (calendarDays.length === 0) return map;
    const rangeStart = calendarDays[0].date;
    const rangeEnd = calendarDays[calendarDays.length - 1].date;

    for (const booking of visibleBookings) {
      const startDt = parseISODate(booking.travelStartDate);
      if (!startDt) continue;
      const parsedEnd = parseISODate(booking.travelEndDate);
      const endDt = parsedEnd && parsedEnd >= startDt ? parsedEnd : startDt;
      const startKey = toISODate(startDt);
      const endKey = toISODate(endDt);
      const totalDays = getDayCount(startDt, endDt);
      const { isUpcoming48h, departureBadgeLabel } = getBookingDepartureAlertInfo(booking);

      if (spanMode === 'departures') {
        if (startDt >= rangeStart && startDt <= rangeEnd) {
          const list = map.get(startKey) || [];
          list.push({
            booking,
            isStart: true,
            isEnd: startKey === endKey,
            dayNumber: 1,
            totalDays,
            isUpcoming48h,
            departureBadgeLabel,
          });
          map.set(startKey, list);
        }
        continue;
      }

      if (endDt < rangeStart || startDt > rangeEnd) continue;
      const cursor = new Date(Math.max(startDt.getTime(), rangeStart.getTime()));
      const limit = new Date(Math.min(endDt.getTime(), rangeEnd.getTime()));
      while (cursor <= limit) {
        const key = toISODate(cursor);
        const dayNumber = getDayCount(startDt, cursor);
        const list = map.get(key) || [];
        list.push({
          booking,
          isStart: key === startKey,
          isEnd: key === endKey,
          dayNumber,
          totalDays,
          isUpcoming48h,
          departureBadgeLabel,
        });
        map.set(key, list);
        cursor.setDate(cursor.getDate() + 1);
      }
    }

    for (const [key, list] of map.entries()) {
      list.sort((a, b) => {
        if (a.isStart !== b.isStart) return a.isStart ? -1 : 1;
        if (a.isUpcoming48h !== b.isUpcoming48h) return a.isUpcoming48h ? -1 : 1;
        if (a.booking.status !== b.booking.status) {
          const rank = (s: Booking['status']) =>
            s === 'Confirmed' ? 0 : s === 'Pending' ? 1 : s === 'Completed' ? 2 : 3;
          return rank(a.booking.status) - rank(b.booking.status);
        }
        return a.booking.id.localeCompare(b.booking.id);
      });
      map.set(key, list);
    }

    return map;
  }, [calendarDays, visibleBookings, spanMode]);

  const monthStats = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
    const monthStart = new Date(viewYear, viewMonth, 1);
    const monthEnd = new Date(viewYear, viewMonth + 1, 0);
    let departures = 0;
    let activeTours = 0;
    let guests = 0;

    for (const booking of visibleBookings) {
      const startDt = parseISODate(booking.travelStartDate);
      if (!startDt) continue;
      const parsedEnd = parseISODate(booking.travelEndDate);
      const endDt = parsedEnd && parsedEnd >= startDt ? parsedEnd : startDt;

      if (booking.travelStartDate.startsWith(prefix)) departures += 1;
      if (startDt <= monthEnd && endDt >= monthStart) {
        activeTours += 1;
        guests += (booking.adults || 0) + (booking.children || 0);
      }
    }
    return { departures, activeTours, guests };
  }, [visibleBookings, viewYear, viewMonth]);

  const upcomingQueue = useMemo(
    () =>
      db.bookings
        .filter((b) => {
          if (b.status === 'Cancelled' || b.status === 'Completed') return false;
          return (b.travelStartDate || '').split('T')[0] >= todayISO;
        })
        .sort((a, b) => a.travelStartDate.localeCompare(b.travelStartDate))
        .slice(0, 6),
    [db.bookings, todayISO]
  );

  const selectedEntries = useMemo(() => {
    const existing = entriesByDate.get(selectedISO);
    if (existing) return existing;
    const selectedDt = parseISODate(selectedISO);
    if (!selectedDt) return [];
    const entries: CalendarBookingEntry[] = [];
    for (const booking of visibleBookings) {
      const startDt = parseISODate(booking.travelStartDate);
      if (!startDt) continue;
      const parsedEnd = parseISODate(booking.travelEndDate);
      const endDt = parsedEnd && parsedEnd >= startDt ? parsedEnd : startDt;
      const startKey = toISODate(startDt);
      const endKey = toISODate(endDt);
      const match =
        spanMode === 'departures'
          ? selectedISO === startKey
          : selectedISO >= startKey && selectedISO <= endKey;
      if (!match) continue;
      const { isUpcoming48h, departureBadgeLabel } = getBookingDepartureAlertInfo(booking);
      entries.push({
        booking,
        isStart: selectedISO === startKey,
        isEnd: selectedISO === endKey,
        dayNumber: getDayCount(startDt, selectedDt),
        totalDays: getDayCount(startDt, endDt),
        isUpcoming48h,
        departureBadgeLabel,
      });
    }
    return entries;
  }, [entriesByDate, selectedISO, visibleBookings, spanMode]);

  const monthHeading = useMemo(
    () =>
      new Date(viewYear, viewMonth, 1).toLocaleDateString('en-IN', {
        month: 'long',
        year: 'numeric',
      }),
    [viewYear, viewMonth]
  );

  const shiftMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  const jumpToToday = () => {
    setViewYear(todayDate.getFullYear());
    setViewMonth(todayDate.getMonth());
    setSelectedISO(todayISO);
  };

  const jumpToBooking = (booking: Booking) => {
    const dt = parseISODate(booking.travelStartDate);
    if (dt) {
      setViewYear(dt.getFullYear());
      setViewMonth(dt.getMonth());
      setSelectedISO(toISODate(dt));
    }
  };

  return (
    <section
      aria-label="Upcoming Tours Calendar"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-5"
    >
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Tour Schedule Calendar
              </h3>
              <span className="text-[11px] font-semibold font-mono tabular-nums px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900">
                {monthStats.departures} departures · {monthStats.activeTours} tours ·{' '}
                {monthStats.guests} guests
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Click any date to inspect tour departures, active itineraries, hotel/vehicle
              readiness, and balance alerts
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            {(
              [
                { id: 'upcomingActive', label: 'Active' },
                { id: 'Confirmed', label: 'Confirmed' },
                { id: 'Pending', label: 'Pending' },
                { id: 'All', label: 'All' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  statusFilter === opt.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setSpanMode('span')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                spanMode === 'span'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Tour Span
            </button>
            <button
              type="button"
              onClick={() => setSpanMode('departures')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                spanMode === 'departures'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Departures Only
            </button>
          </div>

          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-1">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2.5 text-xs font-bold text-slate-900 dark:text-slate-100 min-w-[116px] text-center">
              {monthHeading}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={jumpToToday}
              className="ml-0.5 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 border border-slate-200 dark:border-slate-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
            >
              Today
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8 space-y-3">
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="grid grid-cols-7 bg-[#064e3b] text-white text-[11px] font-semibold tracking-wide">
              {WEEKDAYS.map((day) => (
                <div key={day} className="py-2 px-2 text-center">
                  {day}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 divide-x divide-y divide-slate-200 dark:divide-slate-800 bg-slate-200 dark:bg-slate-800">
              {calendarDays.map(({ date, dateISO, inCurrentMonth }) => {
                const entries = entriesByDate.get(dateISO) || [];
                const isToday = dateISO === todayISO;
                const isSelected = dateISO === selectedISO;
                const depCount = entries.filter((e) => e.isStart).length;
                const hasUrgent = entries.some((e) => e.isUpcoming48h && e.isStart);

                return (
                  <button
                    key={dateISO}
                    type="button"
                    onClick={() => {
                      setSelectedISO(dateISO);
                      if (!inCurrentMonth) {
                        setViewYear(date.getFullYear());
                        setViewMonth(date.getMonth());
                      }
                    }}
                    className={`min-h-[88px] sm:min-h-[104px] p-1.5 text-left flex flex-col justify-between transition-colors focus:outline-none ${
                      isSelected
                        ? 'bg-emerald-50/90 dark:bg-emerald-950/40 ring-2 ring-inset ring-emerald-600 dark:ring-emerald-400'
                        : inCurrentMonth
                          ? 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                          : 'bg-slate-50/80 dark:bg-slate-950/60 text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-900/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 w-full">
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 text-xs font-mono font-bold rounded-full ${
                          isToday
                            ? 'bg-red-600 text-white shadow-sm'
                            : isSelected
                              ? 'bg-emerald-700 text-white'
                              : inCurrentMonth
                                ? 'text-slate-800 dark:text-slate-200'
                                : 'text-slate-400 dark:text-slate-600'
                        }`}
                      >
                        {date.getDate()}
                      </span>
                      <div className="flex items-center gap-1">
                        {hasUrgent && (
                          <span
                            title="Departure within 48 hours"
                            className="w-2 h-2 rounded-full bg-red-600 animate-pulse"
                          />
                        )}
                        {depCount > 0 && (
                          <span className="hidden sm:inline-block px-1.5 py-0.5 text-[9px] font-bold rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
                            {depCount} dep
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-1 space-y-1 w-full overflow-hidden">
                      {entries.slice(0, 2).map((entry) => {
                        const firstName = entry.booking.customerName.split(' ')[0];
                        return (
                          <div
                            key={`${dateISO}-${entry.booking.id}`}
                            title={`${entry.booking.id} · ${entry.booking.customerName} (${entry.booking.destination}) — Day ${entry.dayNumber}/${entry.totalDays}`}
                            className={`px-1.5 py-0.5 rounded border text-[10px] leading-tight font-medium truncate flex items-center gap-1 ${getCalendarPillClasses(
                              entry.booking.status,
                              entry.isStart,
                              entry.isUpcoming48h
                            )}`}
                          >
                            {entry.isStart && (
                              <span className="font-bold shrink-0">
                                {entry.isUpcoming48h ? '!' : '▶'}
                              </span>
                            )}
                            <span className="truncate">
                              {entry.booking.destination} · {firstName}
                            </span>
                          </div>
                        );
                      })}
                      {entries.length > 2 && (
                        <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 pl-1">
                          +{entries.length - 2} more
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 px-1">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600" />
                Confirmed (Solid = Departure)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
                Pending Confirmation
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-red-500" />
                &lt;48h Urgent Departure
              </span>
              {statusFilter === 'All' && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-sky-600" />
                  Completed
                </span>
              )}
            </div>
            <span className="font-mono text-[10px]">Today: {formatDate(todayISO, dateFormat)}</span>
          </div>
        </div>

        <div className="xl:col-span-4 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-3">
            <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-700">
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {formatSelectedHeading(selectedISO)}
                  </h4>
                  {selectedISO === todayISO && (
                    <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300">
                      Today
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {selectedEntries.length === 0
                    ? 'No scheduled tours on this date'
                    : `${selectedEntries.length} scheduled tour${
                        selectedEntries.length === 1 ? '' : 's'
                      } · ${selectedEntries.filter((e) => e.isStart).length} departure${
                        selectedEntries.filter((e) => e.isStart).length === 1 ? '' : 's'
                      }`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveRoute('bookings')}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline shrink-0"
              >
                <span>Bookings</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {selectedEntries.length === 0 ? (
              <div className="py-6 text-center space-y-2">
                <Compass className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No active tours match this date under the current filter.
                </p>
                {upcomingQueue.length > 0 && (
                  <button
                    type="button"
                    onClick={() => jumpToBooking(upcomingQueue[0])}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      Jump to Next Departure (
                      {formatDate(upcomingQueue[0].travelStartDate, dateFormat)})
                    </span>
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-0.5">
                {selectedEntries.map((entry) => {
                  const b = entry.booking;
                  const paid = getBookingPaidAmount(b.id, db.payments);
                  const balance = getBookingRemainingBalance(b, db.payments);

                  return (
                    <div
                      key={`${selectedISO}-detail-${b.id}`}
                      className={`p-3 rounded-xl border bg-white dark:bg-slate-900 space-y-2 ${
                        entry.isUpcoming48h
                          ? 'border-red-300 dark:border-red-900'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-[11px] font-bold text-slate-600 dark:text-slate-300">
                              {b.id}
                            </span>
                            <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {entry.isStart
                                ? 'Departure Day'
                                : entry.isEnd
                                  ? `Return · Day ${entry.dayNumber}/${entry.totalDays}`
                                  : `Day ${entry.dayNumber}/${entry.totalDays}`}
                            </span>
                            {entry.isUpcoming48h && entry.departureBadgeLabel && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-bold rounded bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300">
                                <CalendarClock className="w-2.5 h-2.5" />
                                {entry.departureBadgeLabel}
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-1 truncate">
                            {b.customerName}
                          </p>
                          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 truncate">
                            {b.destination} · {b.packageName}
                          </p>
                        </div>
                        <StatusBadge status={b.status} />
                      </div>

                      <div className="grid grid-cols-1 gap-1 text-[11px] text-slate-600 dark:text-slate-400">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1">
                            <Users className="w-3 h-3 text-slate-400" />
                            {b.adults}A{b.children > 0 ? ` + ${b.children}C` : ''} · {b.rooms} Room
                            {b.rooms === 1 ? '' : 's'}
                          </span>
                          <span className="font-mono tabular-nums">
                            {formatDate(b.travelStartDate, dateFormat)} →{' '}
                            {formatDate(b.travelEndDate, dateFormat)}
                          </span>
                        </div>
                        {b.hotelDetails && (
                          <div className="flex items-center gap-1 truncate">
                            <Hotel className="w-3 h-3 text-slate-400 shrink-0" />
                            <span className="truncate">{b.hotelDetails}</span>
                          </div>
                        )}
                        {b.vehicleDetails && (
                          <div className="flex items-center gap-1 truncate">
                            <Car className="w-3 h-3 text-slate-400 shrink-0" />
                            <span className="truncate">{b.vehicleDetails}</span>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="text-[11px] font-mono tabular-nums">
                          <span className="text-slate-500">Paid:</span>{' '}
                          <strong className="text-green-600 dark:text-green-400">
                            {formatCurrency(paid, currency)}
                          </strong>
                          {balance > 0 ? (
                            <span className="ml-2 inline-flex items-center gap-0.5 text-amber-700 dark:text-amber-400 font-semibold">
                              <CircleAlert className="w-3 h-3" />
                              Due {formatCurrency(balance, currency)}
                            </span>
                          ) : (
                            <span className="ml-2 text-emerald-600 dark:text-emerald-400 font-semibold">
                              Settled
                            </span>
                          )}
                        </div>
                        {b.status !== 'Cancelled' && (
                          <button
                            type="button"
                            onClick={() => setWhatsappBooking(b)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors ${
                              entry.isUpcoming48h
                                ? 'bg-red-600 text-white hover:bg-red-700'
                                : 'bg-green-600 text-white hover:bg-green-700'
                            }`}
                          >
                            <MessageCircle className="w-3 h-3" />
                            <span>{entry.isUpcoming48h ? '<48h Alert' : 'WhatsApp'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Upcoming Departures Queue
              </h4>
              <span className="text-[11px] font-mono font-semibold text-slate-500">
                Next {upcomingQueue.length}
              </span>
            </div>

            {upcomingQueue.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">
                No upcoming departures scheduled from today onward.
              </p>
            ) : (
              <div className="space-y-1.5">
                {upcomingQueue.map((booking) => {
                  const alertInfo = getBookingDepartureAlertInfo(booking);
                  const active = (booking.travelStartDate || '').split('T')[0] === selectedISO;
                  return (
                    <button
                      key={`queue-${booking.id}`}
                      type="button"
                      onClick={() => jumpToBooking(booking)}
                      className={`w-full text-left px-3 py-2 rounded-lg border transition-colors flex items-center justify-between gap-2 ${
                        active
                          ? 'bg-emerald-50 border-emerald-300 dark:bg-emerald-950/50 dark:border-emerald-800'
                          : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800 hover:bg-emerald-50/60 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {booking.customerName}
                          </span>
                          {alertInfo.isUpcoming48h && alertInfo.departureBadgeLabel && (
                            <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300 shrink-0">
                              {alertInfo.departureBadgeLabel}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {booking.destination} · {booking.adults + booking.children} guests
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="block font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                          {formatDate(booking.travelStartDate, dateFormat)}
                        </span>
                        <span className="text-[10px] text-slate-400">{booking.status}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <WhatsAppAlertModal booking={whatsappBooking} onClose={() => setWhatsappBooking(null)} />
    </section>
  );
}
