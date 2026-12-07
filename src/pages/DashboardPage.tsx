import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CalendarCheck,
  ChartColumn,
  Clock,
  IndianRupee,
  MapPin,
  MessageCircle,
  Receipt,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ActionAlerts } from '../components/ActionAlerts';
import { BookingMonitoringTable } from '../components/BookingMonitoringTable';
import { BookingTrendsChart } from '../components/BookingTrendsChart';
import { StatusBadge } from '../components/StatusBadge';
import { TourScheduleCalendar } from '../components/TourScheduleCalendar';
import { useApp } from '../context/AppContext';
import { HERO_BANNER_IMAGE } from '../data/demoData';
import { formatCurrency, formatDate } from '../utils/formatters';

const MONTH_BAR_COLORS = ['#0EA5E9', '#14B8A6', '#F59E0B', '#84CC16', '#2563EB', '#9333EA'];

const DESTINATION_BAR_CLASSES = [
  'bg-gradient-to-r from-green-500 to-emerald-500',
  'bg-gradient-to-r from-sky-500 to-blue-600',
  'bg-gradient-to-r from-amber-400 to-orange-500',
  'bg-gradient-to-r from-purple-500 to-violet-600',
  'bg-gradient-to-r from-red-500 to-rose-600',
];

export function DashboardPage() {
  const { db, currentUser, dashboardData, setActiveRoute, showToast } = useApp();
  const currency = db.settings.currencySymbol;
  const dateFormat = db.settings.dateFormat;

  const [now, setNow] = useState(() => new Date());
  const [chartMode, setChartMode] = useState<'bookings6m' | 'bookingsAll' | 'finance'>(
    'bookings6m'
  );
  const [tableView, setTableView] = useState<'recent' | 'monitor'>('recent');
  const [heroError, setHeroError] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const {
    summaryCards,
    monthlyBookings6m,
    monthlyBookingsAll,
    monthlyFinance6m,
    destinationBreakdown,
    alertByBookingId,
    recentBookings,
  } = dashboardData;

  const bookingsChartData = chartMode === 'bookings6m' ? monthlyBookings6m : monthlyBookingsAll;
  const topDestinations = destinationBreakdown.slice(0, 4);

  const dateLabel = useMemo(
    () =>
      now.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
    [now]
  );

  const timeLabel = useMemo(
    () =>
      now.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }),
    [now]
  );

  return (
    <div className="space-y-6">
      <div>
        <section className="relative overflow-hidden rounded-2xl border border-emerald-900/20 dark:border-slate-800 shadow-md">
          {heroError ? (
            <div className="absolute inset-0 bg-gradient-to-r from-sky-800 via-emerald-800 to-teal-900" />
          ) : (
            <img
              src={HERO_BANNER_IMAGE}
              alt="Himalayan mountain vista and monastery"
              referrerPolicy="no-referrer"
              onError={() => setHeroError(true)}
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/80 via-sky-950/55 to-emerald-950/65" />
          <div className="relative z-10 px-6 pt-6 pb-14 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1 max-w-2xl">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Welcome Back{currentUser?.name ? `, ${currentUser.name.split(' ')[0]}` : ''}!
              </h2>
              <p className="text-sm sm:text-base font-medium text-amber-200">
                {db.settings.agencyName}
                {db.settings.agencyTagline ? ` · ${db.settings.agencyTagline}` : ''}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 self-start md:self-center">
              <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-50/95 text-slate-900 text-xs font-semibold shadow-sm border border-amber-200 whitespace-nowrap">
                <Calendar className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span className="tabular-nums">{dateLabel}</span>
                <span aria-hidden="true" className="text-slate-400">
                  |
                </span>
                <Clock className="w-3.5 h-3.5 text-red-600 shrink-0" />
                <span className="font-mono tabular-nums">{timeLabel}</span>
              </div>
            </div>
          </div>
        </section>

        <div className="-mt-8 px-2 sm:px-4 relative z-20 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <button
            type="button"
            onClick={() => setActiveRoute('bookings')}
            className="text-left rounded-2xl p-4 bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-semibold text-sky-100">Total Bookings</span>
              <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <CalendarCheck className="w-5 h-5 text-white" />
              </div>
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-bold font-mono tabular-nums">
              {summaryCards.totalBookings}
            </p>
            <p className="mt-1 text-xs text-sky-100/95 truncate">
              {summaryCards.confirmedBookings} confirmed · {summaryCards.pendingBookings} pending
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveRoute('customers')}
            className="text-left rounded-2xl p-4 bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-semibold text-amber-950">Total Customers</span>
              <div className="w-9 h-9 rounded-xl bg-white/35 flex items-center justify-center shrink-0">
                <Users className="w-5 h-5 text-amber-950" />
              </div>
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-bold font-mono tabular-nums">
              {summaryCards.totalCustomers}
            </p>
            <p className="mt-1 text-xs font-medium text-amber-950/90 truncate">
              {summaryCards.activePackages} active packages
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveRoute('payments')}
            className="text-left rounded-2xl p-4 bg-gradient-to-br from-emerald-500 to-green-600 text-white shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-semibold text-emerald-100">Total Revenue</span>
              <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <IndianRupee className="w-5 h-5 text-white" />
              </div>
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-bold font-mono tabular-nums truncate">
              {formatCurrency(summaryCards.totalRevenue, currency)}
            </p>
            <p className="mt-1 text-xs text-emerald-50 truncate tabular-nums">
              {formatCurrency(summaryCards.totalOutstanding, currency)} due balance
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveRoute('expenses')}
            className="text-left rounded-2xl p-4 bg-gradient-to-br from-red-500 to-rose-600 text-white shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-semibold text-red-100">Total Expenses</span>
              <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <Receipt className="w-5 h-5 text-white" />
              </div>
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-bold font-mono tabular-nums truncate">
              {formatCurrency(summaryCards.totalExpenses, currency)}
            </p>
            <p className="mt-1 text-xs text-red-100 truncate tabular-nums">
              {summaryCards.totalVendorDue > 0
                ? `${summaryCards.expenseCount} entries · ${formatCurrency(summaryCards.totalVendorDue, currency)} vendor due`
                : `${summaryCards.expenseCount} recorded entries`}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveRoute('reports')}
            className={`text-left rounded-2xl p-4 shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all sm:col-span-2 lg:col-span-1 text-white ${
              summaryCards.netProfit >= 0
                ? 'bg-gradient-to-br from-purple-600 to-violet-700'
                : 'bg-gradient-to-br from-red-700 to-rose-800'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-semibold text-purple-100">Net Profit</span>
              <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <TrendingUp className="w-5 h-5 text-white" />
              </div>
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-bold font-mono tabular-nums truncate">
              {formatCurrency(summaryCards.netProfit, currency)}
            </p>
            <p className="mt-1 text-xs text-purple-100 tabular-nums truncate">
              {summaryCards.profitMargin}% realized margin
            </p>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-green-100 dark:bg-green-950/60 text-green-700 dark:text-green-400 flex items-center justify-center">
                <ChartColumn className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {chartMode === 'finance' ? 'Revenue vs Expenses' : 'Bookings Overview'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {chartMode === 'finance'
                    ? 'Monthly collections compared with business expenses'
                    : 'Monthly tour booking volume from live records'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setChartMode('bookings6m')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  chartMode === 'bookings6m'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                Last 6 Months
              </button>
              <button
                type="button"
                onClick={() => setChartMode('bookingsAll')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  chartMode === 'bookingsAll'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                All Months
              </button>
              <button
                type="button"
                onClick={() => setChartMode('finance')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  chartMode === 'finance'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                P&amp;L View
              </button>
            </div>
          </div>

          <div className="h-72 w-full flex-1">
            {chartMode === 'finance' ? (
              monthlyFinance6m.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm text-slate-400">
                  Record payments or expenses to view P&amp;L analytics.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyFinance6m} margin={{ top: 12, right: 8, left: 4, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickFormatter={(val) => `${currency}${Math.round(Number(val) / 1000)}k`}
                    />
                    <Tooltip
                      formatter={(value) => formatCurrency(Number(value), currency)}
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="revenue" name="Revenue Received" fill="#16A34A" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="expenses" name="Business Expenses" fill="#DC2626" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )
            ) : bookingsChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                Create tour bookings to view monthly booking trends.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bookingsChartData} margin={{ top: 22, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    formatter={(val, _name, item) => [
                      `${val} bookings (${formatCurrency(
                        (item?.payload as { bookedValue?: number })?.bookedValue || 0,
                        currency
                      )})`,
                      'Tours',
                    ]}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" name="Bookings" radius={[8, 8, 0, 0]} maxBarSize={56}>
                    {bookingsChartData.map((entry, idx) => (
                      <Cell
                        key={entry.monthKey}
                        fill={MONTH_BAR_COLORS[idx % MONTH_BAR_COLORS.length]}
                      />
                    ))}
                    <LabelList
                      dataKey="count"
                      position="top"
                      style={{ fontSize: 12, fontWeight: 700, fill: '#0f172a' }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center">
                <MapPin className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Top Destinations
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setActiveRoute('reports')}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {destinationBreakdown.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-400 py-10">
              No destination bookings recorded yet.
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-center space-y-4">
              {topDestinations.map((dest, idx) => (
                <button
                  key={dest.destination}
                  type="button"
                  onClick={() => setActiveRoute('bookings')}
                  className="w-full text-left group"
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-slate-800 dark:text-slate-200 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 truncate pr-2">
                      {dest.destination}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                      {dest.bookings} tours · {formatCurrency(dest.received, currency)} ·{' '}
                      <strong className="text-slate-800 dark:text-slate-200">{dest.share}%</strong>
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        DESTINATION_BAR_CLASSES[idx % DESTINATION_BAR_CLASSES.length]
                      }`}
                      style={{ width: `${Math.max(8, dest.share)}%` }}
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <BookingTrendsChart />

      <ActionAlerts />

      <TourScheduleCalendar />

      <div>
        <div>
          {tableView === 'monitor' ? (
            <div className="space-y-2">
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => setTableView('recent')}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  Switch to Compact Recent Bookings
                </button>
              </div>
              <BookingMonitoringTable />
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
              <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                    <Users className="w-4 h-4" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Recent Bookings
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTableView('monitor')}
                    className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    Full Monitor
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveRoute('bookings')}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 whitespace-nowrap"
                  >
                    <span>View All</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#064e3b] text-white text-xs font-semibold">
                      <th className="py-3 px-4">#</th>
                      <th className="py-3 px-4">Customer Name</th>
                      <th className="py-3 px-4">Destination</th>
                      <th className="py-3 px-4">Travel Date</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Amount</th>
                      <th className="py-3 px-3 text-right">Contact</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm">
                    {recentBookings.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-xs text-slate-400">
                          No bookings found. Click Add Booking to create your first tour.
                        </td>
                      </tr>
                    ) : (
                      recentBookings.map((booking, idx) => {
                        const alert = alertByBookingId.get(booking.id);
                        const initials = booking.customerName
                          .split(' ')
                          .map((p) => p[0])
                          .join('')
                          .slice(0, 2)
                          .toUpperCase();
                        return (
                          <tr
                            key={booking.id}
                            onClick={() => setActiveRoute('bookings')}
                            className="hover:bg-emerald-50/40 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                          >
                            <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums">
                              {idx + 1}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="flex items-center gap-2.5">
                                <span className="w-7 h-7 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 text-[11px] font-bold flex items-center justify-center shrink-0">
                                  {initials || 'TR'}
                                </span>
                                <span className="font-semibold text-slate-900 dark:text-slate-100">
                                  {booking.customerName}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {booking.destination}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              {formatDate(booking.travelStartDate, dateFormat)}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <StatusBadge status={booking.status} />
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                              {formatCurrency(booking.totalCost, currency)}
                            </td>
                            <td className="py-3 px-3 text-right whitespace-nowrap">
                              {alert?.whatsappUrl ? (
                                <a
                                  href={alert.whatsappUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    showToast(
                                      'success',
                                      'Opening WhatsApp',
                                      `Pre-filled message ready for ${booking.customerName}.`
                                    );
                                  }}
                                  title="Send WhatsApp message"
                                  aria-label={`Send WhatsApp to ${booking.customerName}`}
                                  className="inline-flex items-center justify-center p-1.5 rounded-lg text-green-600 hover:bg-green-100 dark:text-green-400 dark:hover:bg-green-950/60"
                                >
                                  <MessageCircle className="w-4 h-4" />
                                </a>
                              ) : (
                                <span className="text-xs text-slate-300 dark:text-slate-700">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
