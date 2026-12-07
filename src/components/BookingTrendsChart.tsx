import { useState } from 'react';
import { Layers } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';

export function BookingTrendsChart() {
  const { dashboardData } = useApp();
  const [range, setRange] = useState<'6m' | 'all'>('6m');

  const data =
    range === '6m' ? dashboardData.bookingLifecycle6m : dashboardData.bookingLifecycleAll;
  const totals =
    range === '6m'
      ? dashboardData.bookingLifecycleTotals6m
      : dashboardData.bookingLifecycleTotalsAll;

  return (
    <section
      aria-label="Booking Trends"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-400 flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Booking Trends
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Confirmed, pending, and cancelled booking lifecycle breakdown by month
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-900 text-green-800 dark:text-green-300 font-semibold font-mono tabular-nums">
              <span className="w-2 h-2 rounded-full bg-green-600" />
              Confirmed: {totals.confirmed}
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300 font-semibold font-mono tabular-nums">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              Pending: {totals.pending}
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-300 font-semibold font-mono tabular-nums">
              <span className="w-2 h-2 rounded-full bg-red-600" />
              Cancelled: {totals.cancelled}
            </span>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setRange('6m')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                range === '6m'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Last 6 Months
            </button>
            <button
              type="button"
              onClick={() => setRange('all')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                range === 'all'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              All Months
            </button>
          </div>
        </div>
      </div>

      <div className="h-72 w-full">
        {data.length === 0 ? (
          <div className="h-full flex items-center justify-center text-sm text-slate-400">
            Create bookings to visualize confirmed, pending, and cancelled booking trends.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip
                contentStyle={{
                  borderRadius: '10px',
                  border: '1px solid #e2e8f0',
                  fontSize: '12px',
                }}
                formatter={(value, name) => [`${value} bookings`, String(name)]}
              />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} iconType="circle" />
              <Bar
                dataKey="confirmed"
                name="Confirmed"
                stackId="lifecycle"
                fill="#16A34A"
                maxBarSize={52}
              />
              <Bar
                dataKey="pending"
                name="Pending"
                stackId="lifecycle"
                fill="#F59E0B"
                maxBarSize={52}
              />
              <Bar
                dataKey="cancelled"
                name="Cancelled"
                stackId="lifecycle"
                fill="#DC2626"
                radius={[6, 6, 0, 0]}
                maxBarSize={52}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
