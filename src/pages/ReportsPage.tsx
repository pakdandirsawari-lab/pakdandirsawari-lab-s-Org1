import { useMemo, useState, type ReactNode } from 'react';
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
import {
  Download,
  FileSpreadsheet,
  FileText,
  Layers,
  Lock,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { Modal } from '../components/Modal';
import { MonthlyPdfModal } from '../components/MonthlyPdfModal';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import {
  getBookingPaidAmount,
  getBookingRemainingBalance,
  getCustomerFinancials,
  getDestinationBreakdown,
  getExpenseDueAmount,
  getExpensePaidAmount,
  getExpenseSettlementStatus,
  getMonthlyCashflow,
  getPackagePerformance,
  getSummaryMetrics,
} from '../utils/calculations';
import { exportToCsv, formatCurrency, formatDate, formatMonthLabel, getTodayISO } from '../utils/formatters';

type ReportTab =
  | 'profit-loss'
  | 'financial-ledger'
  | 'revenue'
  | 'expense'
  | 'booking-expenses'
  | 'bookings-register'
  | 'daily-booking'
  | 'monthly-booking'
  | 'yearly-booking'
  | 'destination'
  | 'package'
  | 'customer'
  | 'outstanding';

const REPORT_TABS: { id: ReportTab; label: string }[] = [
  { id: 'profit-loss', label: 'Profit & Loss Report' },
  { id: 'financial-ledger', label: 'Financial Cashflow Ledger' },
  { id: 'revenue', label: 'Revenue Report' },
  { id: 'expense', label: 'Expense Report' },
  { id: 'booking-expenses', label: 'Booking-wise Expenses Report' },
  { id: 'bookings-register', label: 'Detailed Bookings Register' },
  { id: 'daily-booking', label: 'Daily Booking Report' },
  { id: 'monthly-booking', label: 'Monthly Booking Report' },
  { id: 'yearly-booking', label: 'Yearly Booking Report' },
  { id: 'destination', label: 'Destination-wise Report' },
  { id: 'package', label: 'Package-wise Report' },
  { id: 'customer', label: 'Customer Report' },
  { id: 'outstanding', label: 'Outstanding Payment Report' },
];

export function ReportsPage() {
  const { db, currentUser, showToast } = useApp();
  const currency = db.settings.currencySymbol;
  const dateFormat = db.settings.dateFormat;
  const isAdmin = currentUser?.role === 'Administrator';

  const [activeTab, setActiveTab] = useState<ReportTab>('profit-loss');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [bookingExpenseFilter, setBookingExpenseFilter] = useState('ALL');
  const [csvCenterOpen, setCsvCenterOpen] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);

  const [csvDateFormat, setCsvDateFormat] = useState<'YYYY-MM-DD' | 'DD-MM-YYYY'>('YYYY-MM-DD');
  const [csvBom, setCsvBom] = useState(true);
  const [csvIncludeCancelled, setCsvIncludeCancelled] = useState(true);
  const [downloadingAllCsv, setDownloadingAllCsv] = useState(false);

  const applyPresetRange = (preset: 'all' | 'this-month' | 'last-30' | 'this-year') => {
    const now = new Date();
    const today = getTodayISO();
    if (preset === 'all') {
      setDateFrom('');
      setDateTo('');
    } else if (preset === 'this-month') {
      setDateFrom(`${today.slice(0, 7)}-01`);
      setDateTo(today);
    } else if (preset === 'this-year') {
      setDateFrom(`${now.getFullYear()}-01-01`);
      setDateTo(today);
    } else {
      const prev = new Date(now.getTime() - 30 * 24 * 3600 * 1000);
      const y = prev.getFullYear();
      const m = String(prev.getMonth() + 1).padStart(2, '0');
      const d = String(prev.getDate()).padStart(2, '0');
      setDateFrom(`${y}-${m}-${d}`);
      setDateTo(today);
    }
  };

  const filteredBookings = useMemo(
    () =>
      db.bookings.filter((b) => {
        if (dateFrom && b.bookingDate < dateFrom) return false;
        if (dateTo && b.bookingDate > dateTo) return false;
        return true;
      }),
    [db.bookings, dateFrom, dateTo]
  );

  const filteredPayments = useMemo(
    () =>
      db.payments.filter((p) => {
        if (dateFrom && p.paymentDate < dateFrom) return false;
        if (dateTo && p.paymentDate > dateTo) return false;
        return true;
      }),
    [db.payments, dateFrom, dateTo]
  );

  const filteredExpenses = useMemo(
    () =>
      db.expenses.filter((e) => {
        if (dateFrom && e.expenseDate < dateFrom) return false;
        if (dateTo && e.expenseDate > dateTo) return false;
        return true;
      }),
    [db.expenses, dateFrom, dateTo]
  );

  const summary = useMemo(
    () => getSummaryMetrics(filteredBookings, filteredPayments, filteredExpenses),
    [filteredBookings, filteredPayments, filteredExpenses]
  );

  const cashflowLedger = useMemo(() => {
    const entries = [
      ...filteredPayments.map((p) => ({
        date: p.paymentDate,
        entryType: 'Inflow (Payment)',
        refId: p.id,
        bookingId: p.bookingId,
        party: p.customerName,
        categoryOrMethod: p.method,
        referenceOrNotes: p.transactionRef || p.notes || '',
        inflow: p.amount,
        outflow: 0,
        signedAmount: p.amount,
      })),
      ...filteredExpenses.map((e) => ({
        date: e.expenseDate,
        entryType: 'Outflow (Expense)',
        refId: e.id,
        bookingId: e.relatedBookingId || '',
        party: e.vendorName,
        categoryOrMethod: `${e.category} (${e.paymentMethod})`,
        referenceOrNotes: e.description,
        inflow: 0,
        outflow: e.amount,
        signedAmount: -e.amount,
      })),
    ];
    entries.sort((a, b) => a.date.localeCompare(b.date) || a.refId.localeCompare(b.refId));
    let runningBalance = 0;
    return entries.map((item) => {
      runningBalance += item.signedAmount;
      return { ...item, runningBalance };
    });
  }, [filteredPayments, filteredExpenses]);

  const bookingExpensesData = useMemo(() => {
    const byBooking = new Map<string, typeof filteredExpenses>();
    const unassignedExpenses: typeof filteredExpenses = [];
    for (const exp of filteredExpenses) {
      const bId = exp.relatedBookingId?.trim();
      if (bId) {
        const list = byBooking.get(bId) || [];
        list.push(exp);
        byBooking.set(bId, list);
      } else {
        unassignedExpenses.push(exp);
      }
    }

    const bookingIds = new Set(filteredBookings.map((b) => b.id));
    for (const key of byBooking.keys()) bookingIds.add(key);

    const bookingMap = new Map(db.bookings.map((b) => [b.id, b]));
    const rows = Array.from(bookingIds)
      .map((bookingId) => {
        const booking = bookingMap.get(bookingId);
        const linkedExpenses = byBooking.get(bookingId) || [];
        const totalExpenses = linkedExpenses.reduce((sum, e) => sum + e.amount, 0);
        const vendorPaid = linkedExpenses.reduce((sum, e) => sum + getExpensePaidAmount(e), 0);
        const vendorDue = linkedExpenses.reduce((sum, e) => sum + getExpenseDueAmount(e), 0);
        const collected = booking ? getBookingPaidAmount(booking.id, db.payments) : 0;
        const bookedValue = booking && booking.status !== 'Cancelled' ? booking.totalCost : 0;
        const netMargin = collected - totalExpenses;

        const catMap = new Map<string, number>();
        for (const exp of linkedExpenses) {
          catMap.set(exp.category, (catMap.get(exp.category) || 0) + exp.amount);
        }
        const categoriesSummary =
          catMap.size > 0
            ? Array.from(catMap.entries())
                .sort((a, b) => b[1] - a[1])
                .map(([cat, amt]) => `${cat} (${formatCurrency(amt, currency)})`)
                .join(', ')
            : 'No linked expenses';

        return {
          bookingId,
          bookingDate: booking?.bookingDate || '',
          travelStartDate: booking?.travelStartDate || '',
          customerName: booking?.customerName || 'Removed / External Booking',
          destination: booking?.destination || '—',
          status: booking?.status || 'Completed',
          bookedValue,
          collected,
          expenseCount: linkedExpenses.length,
          totalExpenses,
          vendorPaid,
          vendorDue,
          netMargin,
          categoriesSummary,
          linkedExpenses,
        };
      })
      .sort(
        (a, b) =>
          b.vendorDue - a.vendorDue ||
          b.totalExpenses - a.totalExpenses ||
          b.bookingDate.localeCompare(a.bookingDate)
      );

    return {
      rows,
      unassignedExpenses,
      allLinkedItems: filteredExpenses
        .filter((e) => !!e.relatedBookingId?.trim())
        .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate)),
      totalLinkedExpenses: rows.reduce((sum, r) => sum + r.totalExpenses, 0),
      totalLinkedPaid: rows.reduce((sum, r) => sum + r.vendorPaid, 0),
      totalLinkedDue: rows.reduce((sum, r) => sum + r.vendorDue, 0),
      totalUnassignedExpenses: unassignedExpenses.reduce((sum, e) => sum + e.amount, 0),
    };
  }, [filteredBookings, filteredExpenses, db.bookings, db.payments, currency]);

  const activeReport = useMemo<{
    title: string;
    subtitle: string;
    headers: string[];
    rows: ReactNode[][];
    csvRows: (string | number)[][];
    chartData: { month: string; revenue: number; expenses: number; profit?: number }[];
  }>(() => {
    switch (activeTab) {
      case 'profit-loss': {
        const data = getMonthlyCashflow(filteredPayments, filteredExpenses);
        return {
          title: 'Profit & Loss Statement',
          subtitle: 'Net Profit = Actual Payments Received - Recorded Business Expenses',
          headers: ['Month', 'Actual Revenue', 'Business Expenses', 'Net Profit / Loss', 'Margin %'],
          rows: data.map((d) => [
            d.month,
            formatCurrency(d.revenue, currency),
            formatCurrency(d.expenses, currency),
            formatCurrency(d.profit, currency),
            d.revenue > 0 ? `${Math.round((d.profit / d.revenue) * 100)}%` : '0%',
          ]),
          csvRows: data.map((d) => [
            d.month,
            d.revenue,
            d.expenses,
            d.profit,
            d.revenue > 0 ? Math.round((d.profit / d.revenue) * 100) : 0,
          ]),
          chartData: data,
        };
      }
      case 'financial-ledger':
        return {
          title: 'Unified Financial Cashflow Ledger',
          subtitle: 'Chronological inflows (payments) and outflows (expenses) with running net balance',
          headers: [
            'Date',
            'Type',
            'Entry ID',
            'Booking ID',
            'Customer / Vendor',
            'Category / Method',
            'Inflow',
            'Outflow',
            'Running Net Balance',
          ],
          rows: [...cashflowLedger]
            .reverse()
            .map((e) => [
              formatDate(e.date, dateFormat),
              e.entryType,
              e.refId,
              e.bookingId || '—',
              e.party,
              e.categoryOrMethod,
              e.inflow > 0 ? formatCurrency(e.inflow, currency) : '—',
              e.outflow > 0 ? formatCurrency(e.outflow, currency) : '—',
              formatCurrency(e.runningBalance, currency),
            ]),
          csvRows: cashflowLedger.map((e) => [
            formatDate(e.date, csvDateFormat),
            e.entryType,
            e.refId,
            e.bookingId,
            e.party,
            e.categoryOrMethod,
            e.inflow,
            e.outflow,
            e.runningBalance,
          ]),
          chartData: getMonthlyCashflow(filteredPayments, filteredExpenses),
        };
      case 'revenue': {
        const sorted = [...filteredPayments].sort((a, b) =>
          b.paymentDate.localeCompare(a.paymentDate)
        );
        return {
          title: 'Actual Revenue Collection Report',
          subtitle: 'Includes only realized payments received (excludes unpaid balances)',
          headers: ['Payment ID', 'Date', 'Booking ID', 'Customer', 'Method', 'Reference', 'Amount'],
          rows: sorted.map((p) => [
            p.id,
            formatDate(p.paymentDate, dateFormat),
            p.bookingId,
            p.customerName,
            p.method,
            p.transactionRef,
            formatCurrency(p.amount, currency),
          ]),
          csvRows: sorted.map((p) => [
            p.id,
            formatDate(p.paymentDate, dateFormat),
            p.bookingId,
            p.customerName,
            p.method,
            p.transactionRef,
            p.amount,
          ]),
          chartData: getMonthlyCashflow(filteredPayments, []),
        };
      }
      case 'expense': {
        const sorted = [...filteredExpenses].sort((a, b) =>
          b.expenseDate.localeCompare(a.expenseDate)
        );
        return {
          title: 'Business Expense Ledger Report',
          subtitle: 'All vendor payouts, permits, fleet costs, rent, and staff salaries',
          headers: ['Expense ID', 'Date', 'Category', 'Vendor', 'Description', 'Method', 'Amount'],
          rows: sorted.map((e) => [
            e.id,
            formatDate(e.expenseDate, dateFormat),
            e.category,
            e.vendorName,
            e.description,
            e.paymentMethod,
            formatCurrency(e.amount, currency),
          ]),
          csvRows: sorted.map((e) => [
            e.id,
            formatDate(e.expenseDate, dateFormat),
            e.category,
            e.vendorName,
            e.description,
            e.paymentMethod,
            e.amount,
          ]),
          chartData: getMonthlyCashflow([], filteredExpenses),
        };
      }
      case 'booking-expenses': {
        const rows = bookingExpensesData.rows;
        return {
          title: 'Booking-wise Expenses, Vendor Paid & Due Report',
          subtitle:
            'Hotel, vehicle/car, and vendor bills linked to each Booking ID with paid amounts and due payments',
          headers: [
            'Booking ID',
            'Travel Date',
            'Customer',
            'Destination',
            'Entries',
            'Categories Breakdown',
            'Collected',
            'Total Expenses',
            'Vendor Paid',
            'Vendor Due',
            'Net Margin',
          ],
          rows: rows.map((r) => [
            r.bookingId,
            r.travelStartDate ? formatDate(r.travelStartDate, dateFormat) : '—',
            r.customerName,
            r.destination,
            r.expenseCount,
            r.categoriesSummary,
            formatCurrency(r.collected, currency),
            formatCurrency(r.totalExpenses, currency),
            formatCurrency(r.vendorPaid, currency),
            formatCurrency(r.vendorDue, currency),
            formatCurrency(r.netMargin, currency),
          ]),
          csvRows: rows.map((r) => [
            r.bookingId,
            r.travelStartDate ? formatDate(r.travelStartDate, csvDateFormat) : '',
            r.customerName,
            r.destination,
            r.expenseCount,
            r.categoriesSummary,
            r.collected,
            r.totalExpenses,
            r.vendorPaid,
            r.vendorDue,
            r.netMargin,
          ]),
          chartData: [],
        };
      }
      case 'bookings-register': {
        const sorted = [...filteredBookings].sort((a, b) =>
          b.bookingDate.localeCompare(a.bookingDate)
        );
        return {
          title: 'Detailed Bookings Register',
          subtitle: 'Complete booking-level operational & financial breakdown for external analysis',
          headers: [
            'Booking ID',
            'Booking Date',
            'Customer',
            'Destination',
            'Package',
            'Travel Dates',
            'Pax',
            'Total Cost',
            'Paid',
            'Balance Due',
            'Status',
          ],
          rows: sorted.map((b) => {
            const paid = getBookingPaidAmount(b.id, db.payments);
            const rem = getBookingRemainingBalance(b, db.payments);
            return [
              b.id,
              formatDate(b.bookingDate, dateFormat),
              b.customerName,
              b.destination,
              b.packageName,
              `${formatDate(b.travelStartDate, dateFormat)} → ${formatDate(b.travelEndDate, dateFormat)}`,
              `${b.adults}A${b.children > 0 ? ` + ${b.children}C` : ''}`,
              formatCurrency(b.totalCost, currency),
              formatCurrency(paid, currency),
              formatCurrency(rem, currency),
              <StatusBadge key={b.id} status={b.status} />,
            ];
          }),
          csvRows: sorted.map((b) => {
            const paid = getBookingPaidAmount(b.id, db.payments);
            const rem = getBookingRemainingBalance(b, db.payments);
            return [
              b.id,
              formatDate(b.bookingDate, dateFormat),
              b.customerName,
              b.destination,
              b.packageName,
              `${formatDate(b.travelStartDate, dateFormat)} to ${formatDate(b.travelEndDate, dateFormat)}`,
              `${b.adults}A${b.children > 0 ? ` + ${b.children}C` : ''}`,
              b.totalCost,
              paid,
              rem,
              b.status,
            ];
          }),
          chartData: [],
        };
      }
      case 'daily-booking': {
        const map = new Map<string, { date: string; count: number; totalCost: number }>();
        filteredBookings.forEach((b) => {
          const entry = map.get(b.bookingDate) || { date: b.bookingDate, count: 0, totalCost: 0 };
          entry.count += 1;
          if (b.status !== 'Cancelled') entry.totalCost += b.totalCost;
          map.set(b.bookingDate, entry);
        });
        const list = Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
        return {
          title: 'Daily Booking Report',
          subtitle: 'Bookings grouped by booking date',
          headers: ['Booking Date', 'Bookings Count', 'Active Booked Value'],
          rows: list.map((d) => [
            formatDate(d.date, dateFormat),
            d.count,
            formatCurrency(d.totalCost, currency),
          ]),
          csvRows: list.map((d) => [formatDate(d.date, dateFormat), d.count, d.totalCost]),
          chartData: [],
        };
      }
      case 'monthly-booking': {
        const map = new Map<string, { month: string; count: number; totalCost: number }>();
        filteredBookings.forEach((b) => {
          const key = b.bookingDate.slice(0, 7);
          const entry = map.get(key) || { month: key, count: 0, totalCost: 0 };
          entry.count += 1;
          if (b.status !== 'Cancelled') entry.totalCost += b.totalCost;
          map.set(key, entry);
        });
        const list = Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
        return {
          title: 'Monthly Booking Report',
          subtitle: 'Monthly booking volume and gross tour value',
          headers: ['Month', 'Bookings Count', 'Active Booked Value'],
          rows: list.map((d) => [
            formatMonthLabel(d.month),
            d.count,
            formatCurrency(d.totalCost, currency),
          ]),
          csvRows: list.map((d) => [formatMonthLabel(d.month), d.count, d.totalCost]),
          chartData: [],
        };
      }
      case 'yearly-booking': {
        const map = new Map<string, { year: string; count: number; totalCost: number }>();
        filteredBookings.forEach((b) => {
          const key = b.bookingDate.slice(0, 4);
          const entry = map.get(key) || { year: key, count: 0, totalCost: 0 };
          entry.count += 1;
          if (b.status !== 'Cancelled') entry.totalCost += b.totalCost;
          map.set(key, entry);
        });
        const list = Array.from(map.values()).sort((a, b) => b.year.localeCompare(a.year));
        return {
          title: 'Yearly Booking Report',
          subtitle: 'Annual booking volume and contracted value',
          headers: ['Year', 'Bookings Count', 'Active Booked Value'],
          rows: list.map((d) => [d.year, d.count, formatCurrency(d.totalCost, currency)]),
          csvRows: list.map((d) => [d.year, d.count, d.totalCost]),
          chartData: [],
        };
      }
      case 'destination': {
        const list = getDestinationBreakdown(filteredBookings, db.payments);
        return {
          title: 'Destination-wise Booking Report',
          subtitle: 'Bookings, contracted tour value, and payments collected per destination',
          headers: ['Destination', 'Bookings', 'Contracted Value', 'Payments Received'],
          rows: list.map((d) => [
            d.destination,
            d.bookings,
            formatCurrency(d.bookedValue, currency),
            formatCurrency(d.received, currency),
          ]),
          csvRows: list.map((d) => [d.destination, d.bookings, d.bookedValue, d.received]),
          chartData: [],
        };
      }
      case 'package': {
        const list = getPackagePerformance(db.packages, filteredBookings, db.payments);
        return {
          title: 'Package-wise Booking Report',
          subtitle: 'Package utilization, contracted value, and actual collections',
          headers: ['Package ID', 'Package Name', 'Destination', 'Bookings', 'Booked Value', 'Collected'],
          rows: list.map((p) => [
            p.id,
            p.name,
            p.destination,
            p.bookingCount,
            formatCurrency(p.bookedValue, currency),
            formatCurrency(p.collected, currency),
          ]),
          csvRows: list.map((p) => [
            p.id,
            p.name,
            p.destination,
            p.bookingCount,
            p.bookedValue,
            p.collected,
          ]),
          chartData: [],
        };
      }
      case 'customer': {
        const list = db.customers.map((c) => ({
          c,
          fin: getCustomerFinancials(c.id, filteredBookings, db.payments),
        }));
        return {
          title: 'Customer Spending & Balance Report',
          subtitle: 'Customer bookings, actual payments received, and remaining dues',
          headers: ['Customer ID', 'Name', 'City', 'Bookings', 'Total Paid', 'Outstanding'],
          rows: list.map(({ c, fin }) => [
            c.id,
            c.fullName,
            c.city || '—',
            fin.totalBookings,
            formatCurrency(fin.totalPaid, currency),
            formatCurrency(fin.outstanding, currency),
          ]),
          csvRows: list.map(({ c, fin }) => [
            c.id,
            c.fullName,
            c.city,
            fin.totalBookings,
            fin.totalPaid,
            fin.outstanding,
          ]),
          chartData: [],
        };
      }
      case 'outstanding': {
        const list = filteredBookings
          .filter((b) => b.status !== 'Cancelled')
          .map((b) => ({
            b,
            paid: getBookingPaidAmount(b.id, db.payments),
            remaining: getBookingRemainingBalance(b, db.payments),
          }))
          .filter((x) => x.remaining > 0)
          .sort((a, b) => b.remaining - a.remaining);
        return {
          title: 'Outstanding Payment Report',
          subtitle: 'Active bookings with unpaid balances pending collection',
          headers: [
            'Booking ID',
            'Customer',
            'Phone',
            'Travel Date',
            'Status',
            'Total Cost',
            'Paid',
            'Balance Due',
          ],
          rows: list.map(({ b, paid, remaining }) => [
            b.id,
            b.customerName,
            b.customerPhone,
            formatDate(b.travelStartDate, dateFormat),
            <StatusBadge key={b.id} status={b.status} />,
            formatCurrency(b.totalCost, currency),
            formatCurrency(paid, currency),
            formatCurrency(remaining, currency),
          ]),
          csvRows: list.map(({ b, paid, remaining }) => [
            b.id,
            b.customerName,
            b.customerPhone,
            formatDate(b.travelStartDate, dateFormat),
            b.status,
            b.totalCost,
            paid,
            remaining,
          ]),
          chartData: [],
        };
      }
    }
  }, [
    activeTab,
    filteredPayments,
    filteredExpenses,
    filteredBookings,
    cashflowLedger,
    bookingExpensesData,
    db.packages,
    db.customers,
    db.payments,
    currency,
    dateFormat,
    csvDateFormat,
  ]);

  const csvDatasets = useMemo(() => {
    const today = getTodayISO();
    const rangeTag = dateFrom || dateTo ? `${dateFrom || 'start'}_to_${dateTo || today}` : today;
    const fmt = (d: string) => formatDate(d, csvDateFormat);

    const bookingsScoped = [...filteredBookings]
      .filter((b) => csvIncludeCancelled || b.status !== 'Cancelled')
      .sort((a, b) => b.bookingDate.localeCompare(a.bookingDate));

    const activeBookedTotal = bookingsScoped
      .filter((b) => b.status !== 'Cancelled')
      .reduce((sum, b) => sum + b.totalCost, 0);

    const paymentsSorted = [...filteredPayments].sort((a, b) =>
      b.paymentDate.localeCompare(a.paymentDate)
    );
    const expensesSorted = [...filteredExpenses].sort((a, b) =>
      b.expenseDate.localeCompare(a.expenseDate)
    );
    const plRows = getMonthlyCashflow(filteredPayments, filteredExpenses);
    const outstandingRows = filteredBookings
      .filter((b) => b.status !== 'Cancelled')
      .map((b) => ({
        b,
        paid: getBookingPaidAmount(b.id, db.payments),
        remaining: getBookingRemainingBalance(b, db.payments),
      }))
      .filter((x) => x.remaining > 0)
      .sort((a, b) => b.remaining - a.remaining);
    const totalDueAmount = outstandingRows.reduce((sum, x) => sum + x.remaining, 0);
    const customerSummaryRows = db.customers.map((c) => ({
      c,
      fin: getCustomerFinancials(c.id, filteredBookings, db.payments),
    }));

    return [
      {
        id: 'bookings-register',
        group: 'booking' as const,
        title: 'Bookings Register (Full Operational Data)',
        description:
          'Complete booking records with customer contacts, travel dates, pax, vehicle, hotel, tour cost, paid amount, and balance due.',
        filename: `bookings-register-${rangeTag}.csv`,
        rowCount: bookingsScoped.length,
        summaryMetric: `Active Value: ${formatCurrency(activeBookedTotal, currency)}`,
        headers: [
          'Booking ID',
          'Booking Date',
          'Customer ID',
          'Customer Name',
          'Customer Phone',
          'Customer Email',
          'Destination',
          'Package ID',
          'Package Name',
          'Travel Start Date',
          'Travel End Date',
          'Adults',
          'Children',
          'Rooms',
          'Vehicle Details',
          'Hotel Details',
          'Total Cost (INR)',
          'Paid Amount (INR)',
          'Remaining Balance (INR)',
          'Status',
          'Special Notes',
        ],
        rows: bookingsScoped.map((b) => {
          const paid = getBookingPaidAmount(b.id, db.payments);
          const rem = getBookingRemainingBalance(b, db.payments);
          return [
            b.id,
            fmt(b.bookingDate),
            b.customerId,
            b.customerName,
            b.customerPhone,
            b.customerEmail,
            b.destination,
            b.packageId,
            b.packageName,
            fmt(b.travelStartDate),
            fmt(b.travelEndDate),
            b.adults,
            b.children,
            b.rooms,
            b.vehicleDetails,
            b.hotelDetails,
            b.totalCost,
            paid,
            rem,
            b.status,
            b.specialNotes,
          ];
        }),
      },
      {
        id: 'financial-ledger',
        group: 'financial' as const,
        title: 'Unified Financial Cashflow Ledger',
        description:
          'Chronological accounting ledger combining all payment inflows and business expense outflows with running net balance.',
        filename: `financial-ledger-${rangeTag}.csv`,
        rowCount: cashflowLedger.length,
        summaryMetric: `Net Cashflow: ${formatCurrency(summary.netProfit, currency)}`,
        headers: [
          'Date',
          'Entry Type',
          'Entry ID',
          'Booking ID',
          'Customer / Vendor',
          'Category / Method',
          'Reference / Description',
          'Inflow (INR)',
          'Outflow (INR)',
          'Signed Amount (INR)',
          'Running Balance (INR)',
        ],
        rows: cashflowLedger.map((e) => [
          fmt(e.date),
          e.entryType,
          e.refId,
          e.bookingId,
          e.party,
          e.categoryOrMethod,
          e.referenceOrNotes,
          e.inflow,
          e.outflow,
          e.signedAmount,
          e.runningBalance,
        ]),
      },
      {
        id: 'payments-revenue',
        group: 'financial' as const,
        title: 'Payments & Realized Revenue',
        description:
          'All customer payment collections linked to Booking ID, payment method, and transaction reference.',
        filename: `payments-revenue-${rangeTag}.csv`,
        rowCount: paymentsSorted.length,
        summaryMetric: `Total Collected: ${formatCurrency(summary.totalRevenue, currency)}`,
        headers: [
          'Payment ID',
          'Payment Date',
          'Booking ID',
          'Customer ID',
          'Customer Name',
          'Payment Method',
          'Transaction Reference',
          'Amount (INR)',
          'Notes',
        ],
        rows: paymentsSorted.map((p) => [
          p.id,
          fmt(p.paymentDate),
          p.bookingId,
          p.customerId,
          p.customerName,
          p.method,
          p.transactionRef,
          p.amount,
          p.notes,
        ]),
      },
      {
        id: 'expenses-ledger',
        group: 'financial' as const,
        title: 'Business Expenses Ledger',
        description:
          'All hotel, fleet, driver, guide, permit, marketing, rent, and salary payouts with vendor and booking tags.',
        filename: `expenses-ledger-${rangeTag}.csv`,
        rowCount: expensesSorted.length,
        summaryMetric: `Total Expenses: ${formatCurrency(summary.totalExpenses, currency)}`,
        headers: [
          'Expense ID',
          'Expense Date',
          'Category',
          'Vendor Name',
          'Description',
          'Related Booking ID',
          'Related Staff ID',
          'Payment Method',
          'Amount (INR)',
          'Notes',
        ],
        rows: expensesSorted.map((e) => [
          e.id,
          fmt(e.expenseDate),
          e.category,
          e.vendorName,
          e.description,
          e.relatedBookingId || '',
          e.relatedStaffId || '',
          e.paymentMethod,
          e.amount,
          e.notes,
        ]),
      },
      {
        id: 'booking-wise-expenses',
        group: 'financial' as const,
        title: 'Booking-wise Expenses, Paid & Due',
        description:
          'Per-booking hotel, car & vendor cost rollup with paid amounts, due balances, and net margin.',
        filename: `booking-wise-expenses-${rangeTag}.csv`,
        rowCount: bookingExpensesData.rows.length,
        summaryMetric: `Vendor Due: ${formatCurrency(bookingExpensesData.totalLinkedDue, currency)}`,
        headers: [
          'Booking ID',
          'Travel Date',
          'Customer Name',
          'Destination',
          'Status',
          'Expense Entries',
          'Categories Breakdown',
          'Booked Value (INR)',
          'Collected (INR)',
          'Booking Expenses (INR)',
          'Vendor Paid (INR)',
          'Vendor Due (INR)',
          'Net Margin (INR)',
        ],
        rows: bookingExpensesData.rows.map((r) => [
          r.bookingId,
          r.travelStartDate ? fmt(r.travelStartDate) : '',
          r.customerName,
          r.destination,
          r.status,
          r.expenseCount,
          r.categoriesSummary,
          r.bookedValue,
          r.collected,
          r.totalExpenses,
          r.vendorPaid,
          r.vendorDue,
          r.netMargin,
        ]),
      },
      {
        id: 'profit-loss',
        group: 'financial' as const,
        title: 'Monthly Profit & Loss Statement',
        description:
          'Month-by-month realized revenue vs. recorded expenses, net profit/loss, and margin percentage.',
        filename: `profit-loss-${rangeTag}.csv`,
        rowCount: plRows.length,
        summaryMetric: `Net Profit: ${formatCurrency(summary.netProfit, currency)}`,
        headers: [
          'Month',
          'Actual Revenue (INR)',
          'Business Expenses (INR)',
          'Net Profit / Loss (INR)',
          'Profit Margin (%)',
        ],
        rows: plRows.map((d) => [
          d.month,
          d.revenue,
          d.expenses,
          d.profit,
          d.revenue > 0 ? Math.round((d.profit / d.revenue) * 100) : 0,
        ]),
      },
      {
        id: 'outstanding-dues',
        group: 'financial' as const,
        title: 'Outstanding Receivables',
        description: 'Active non-cancelled bookings with unpaid balance due for collection follow-up.',
        filename: `outstanding-dues-${rangeTag}.csv`,
        rowCount: outstandingRows.length,
        summaryMetric: `Total Due: ${formatCurrency(totalDueAmount, currency)}`,
        headers: [
          'Booking ID',
          'Booking Date',
          'Travel Start Date',
          'Customer Name',
          'Phone',
          'Destination',
          'Status',
          'Total Cost (INR)',
          'Paid (INR)',
          'Balance Due (INR)',
        ],
        rows: outstandingRows.map(({ b, paid, remaining }) => [
          b.id,
          fmt(b.bookingDate),
          fmt(b.travelStartDate),
          b.customerName,
          b.customerPhone,
          b.destination,
          b.status,
          b.totalCost,
          paid,
          remaining,
        ]),
      },
      {
        id: 'customers-summary',
        group: 'booking' as const,
        title: 'Customer Financial Summary',
        description: 'Customer directory enriched with total bookings, realized spend, and outstanding dues.',
        filename: `customers-summary-${rangeTag}.csv`,
        rowCount: customerSummaryRows.length,
        summaryMetric: `${customerSummaryRows.length} Customers`,
        headers: [
          'Customer ID',
          'Full Name',
          'Phone',
          'Email',
          'City',
          'State',
          'Total Bookings',
          'Total Paid (INR)',
          'Outstanding Due (INR)',
        ],
        rows: customerSummaryRows.map(({ c, fin }) => [
          c.id,
          c.fullName,
          c.phone,
          c.email,
          c.city,
          c.state,
          fin.totalBookings,
          fin.totalPaid,
          fin.outstanding,
        ]),
      },
    ];
  }, [
    filteredBookings,
    filteredPayments,
    filteredExpenses,
    cashflowLedger,
    bookingExpensesData,
    summary.netProfit,
    summary.totalRevenue,
    summary.totalExpenses,
    db.payments,
    db.customers,
    dateFrom,
    dateTo,
    csvDateFormat,
    csvIncludeCancelled,
    currency,
  ]);

  const checkAdminPermission = () => {
    if (isAdmin) return true;
    showToast(
      'error',
      'Administrator access required',
      'Only users with the Administrator role can export financial and booking CSV files.'
    );
    return false;
  };

  const handleExportCurrentCsv = () => {
    if (!checkAdminPermission()) return;
    exportToCsv(`${activeTab}-report-${getTodayISO()}.csv`, activeReport.headers, activeReport.csvRows, csvBom);
    showToast('success', 'CSV exported', `${activeReport.title} downloaded.`);
  };

  const handleDownloadDatasetCsv = (dataset: (typeof csvDatasets)[number]) => {
    if (!checkAdminPermission()) return;
    exportToCsv(dataset.filename, dataset.headers, dataset.rows, csvBom);
    showToast('success', 'CSV dataset downloaded', `${dataset.title} (${dataset.rowCount} rows)`);
  };

  const handleDownloadAllCsvs = () => {
    if (!checkAdminPermission() || downloadingAllCsv) return;
    const targetIds = [
      'bookings-register',
      'payments-revenue',
      'expenses-ledger',
      'financial-ledger',
      'profit-loss',
    ];
    const selected = csvDatasets.filter((d) => targetIds.includes(d.id));
    setDownloadingAllCsv(true);
    selected.forEach((ds, idx) => {
      setTimeout(() => {
        exportToCsv(ds.filename, ds.headers, ds.rows, csvBom);
        if (idx === selected.length - 1) {
          setDownloadingAllCsv(false);
          showToast(
            'success',
            'All 5 CSV datasets exported',
            'Bookings, Payments, Expenses, Cashflow Ledger, and P&L downloaded.'
          );
        }
      }, idx * 220);
    });
  };

  const itemizedLinkedExpenses = useMemo(
    () =>
      bookingExpenseFilter === 'ALL'
        ? bookingExpensesData.allLinkedItems
        : bookingExpensesData.allLinkedItems.filter(
            (e) => e.relatedBookingId === bookingExpenseFilter
          ),
    [bookingExpenseFilter, bookingExpensesData.allLinkedItems]
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 border-t-2 border-t-green-600 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Realized Revenue (Payments)</p>
          <p className="text-xl font-bold font-mono tabular-nums text-green-600 dark:text-green-400 mt-1">
            {formatCurrency(summary.totalRevenue, currency)}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 border-t-2 border-t-red-600 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Recorded Expenses</p>
          <p className="text-xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400 mt-1">
            {formatCurrency(summary.totalExpenses, currency)}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 border-t-2 border-t-green-600 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Net Profit / Loss</p>
          <p
            className={`text-xl font-bold font-mono tabular-nums mt-1 ${
              summary.netProfit >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatCurrency(summary.netProfit, currency)}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 border-t-2 border-t-yellow-400 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Outstanding Receivables</p>
          <p className="text-xl font-bold font-mono tabular-nums text-yellow-700 dark:text-yellow-400 mt-1">
            {formatCurrency(summary.totalOutstanding, currency)}
          </p>
        </div>
      </div>

      {/* Report Tab Selector + Date Filter + Export Controls */}
      <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-4 space-y-3 no-print">
        <div className="flex flex-wrap gap-1.5">
          {REPORT_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-red-600 text-white border-red-600'
                  : 'bg-stone-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-stone-200 dark:border-slate-700 hover:bg-yellow-50 dark:hover:bg-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500">Date Range:</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <button
              type="button"
              onClick={() => applyPresetRange('this-month')}
              className="px-2.5 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => applyPresetRange('last-30')}
              className="px-2.5 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              Last 30 Days
            </button>
            <button
              type="button"
              onClick={() => applyPresetRange('this-year')}
              className="px-2.5 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              This Year
            </button>
            <button
              type="button"
              onClick={() => applyPresetRange('all')}
              className="px-2.5 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              All Time
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (checkAdminPermission()) setCsvCenterOpen(true);
              }}
              title={
                isAdmin
                  ? 'Open Administrator CSV Export Center'
                  : 'Administrator role required for CSV exports'
              }
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                isAdmin
                  ? 'border-green-300 dark:border-green-800/70 bg-green-50 dark:bg-green-950/40 text-green-800 dark:text-green-300 hover:bg-green-100 dark:hover:bg-green-900/50'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
              }`}
            >
              {isAdmin ? <FileSpreadsheet className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              <span>CSV Export Center</span>
            </button>

            <button
              type="button"
              onClick={handleExportCurrentCsv}
              title={
                isAdmin
                  ? 'Download current report table as CSV'
                  : 'Administrator role required for CSV exports'
              }
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                isAdmin
                  ? 'border-yellow-300 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-950/30 hover:bg-yellow-100 dark:hover:bg-slate-800 text-yellow-900 dark:text-yellow-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Current CSV</span>
            </button>

            <button
              type="button"
              onClick={() => setPdfModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/60 transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Month-wise PDF</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Report</span>
            </button>
          </div>
        </div>
      </div>

      {activeReport.chartData.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Monthly Cashflow Comparison
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activeReport.chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickFormatter={(val) => `${currency}${Math.round(val / 1000)}k`}
                />
                <Tooltip formatter={(val) => formatCurrency(Number(val), currency)} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                {activeTab !== 'expense' && (
                  <Bar dataKey="revenue" name="Revenue" fill="#16A34A" radius={[4, 4, 0, 0]} />
                )}
                {activeTab !== 'revenue' && (
                  <Bar dataKey="expenses" name="Expenses" fill="#DC2626" radius={[4, 4, 0, 0]} />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {activeTab === 'booking-expenses' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Booking-Linked Expenses</p>
              <p className="text-lg font-bold font-mono tabular-nums text-red-600 dark:text-red-400 mt-1">
                {formatCurrency(bookingExpensesData.totalLinkedExpenses, currency)}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Across {bookingExpensesData.allLinkedItems.length} linked entries
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Paid to Vendors (Tours)</p>
              <p className="text-lg font-bold font-mono tabular-nums text-green-600 dark:text-green-400 mt-1">
                {formatCurrency(bookingExpensesData.totalLinkedPaid, currency)}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">Settled hotel, car &amp; guide bills</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Vendor Due Payment (Tours)</p>
              <p className="text-lg font-bold font-mono tabular-nums text-yellow-700 dark:text-yellow-400 mt-1">
                {formatCurrency(bookingExpensesData.totalLinkedDue, currency)}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">Pending payable to hotels / fleet</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Unassigned / Office Overhead</p>
              <p className="text-lg font-bold font-mono tabular-nums text-slate-700 dark:text-slate-200 mt-1">
                {formatCurrency(bookingExpensesData.totalUnassignedExpenses, currency)}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {bookingExpensesData.unassignedExpenses.length} general entries
              </p>
            </div>
          </div>

          {bookingExpensesData.rows.some((r) => r.totalExpenses > 0 || r.collected > 0) && (
            <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
                Collected Revenue vs Booking Expenses (Top Tours)
              </h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={bookingExpensesData.rows
                      .filter((r) => r.totalExpenses > 0 || r.collected > 0)
                      .slice(0, 8)}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="bookingId" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickFormatter={(val) => `${currency}${Math.round(val / 1000)}k`}
                    />
                    <Tooltip formatter={(val) => formatCurrency(Number(val), currency)} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="collected" name="Collected" fill="#16A34A" radius={[4, 4, 0, 0]} />
                    <Bar
                      dataKey="totalExpenses"
                      name="Booking Expenses"
                      fill="#DC2626"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Report Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {activeReport.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {activeReport.subtitle}
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {activeReport.rows.length} {activeReport.rows.length === 1 ? 'record' : 'records'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                {activeReport.headers.map((header) => (
                  <th key={header} className="py-3 px-4 whitespace-nowrap">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {activeReport.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={activeReport.headers.length}
                    className="py-10 text-center text-sm text-slate-400"
                  >
                    No records match the selected date range.
                  </td>
                </tr>
              ) : (
                activeReport.rows.map((row, rowIdx) => (
                  <tr
                    key={rowIdx}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    {row.map((cell, cellIdx) => (
                      <td
                        key={cellIdx}
                        className="py-2.5 px-4 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap"
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Itemized Booking Expense Entries */}
      {activeTab === 'booking-expenses' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Itemized Booking Expense Entries
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Filter individual vendor payouts, hotel bills, and vehicle costs by Booking ID
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label
                htmlFor="booking-expense-filter"
                className="text-xs text-slate-500 dark:text-slate-400"
              >
                Filter Booking:
              </label>
              <select
                id="booking-expense-filter"
                value={bookingExpenseFilter}
                onChange={(e) => setBookingExpenseFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
              >
                <option value="ALL">
                  All Linked Bookings ({bookingExpensesData.allLinkedItems.length})
                </option>
                {bookingExpensesData.rows
                  .filter((r) => r.expenseCount > 0)
                  .map((r) => (
                    <option key={r.bookingId} value={r.bookingId}>
                      {r.bookingId} · {r.customerName} ({r.expenseCount})
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2.5 px-4 whitespace-nowrap">Expense ID</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Date</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Booking ID</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Category</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Vendor</th>
                  <th className="py-2.5 px-4">Description</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Bill</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Paid</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Due</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {itemizedLinkedExpenses.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-8 text-center text-slate-400">
                      No booking-linked expense entries recorded in the selected date range.
                    </td>
                  </tr>
                ) : (
                  itemizedLinkedExpenses.map((exp) => {
                    const paid = getExpensePaidAmount(exp);
                    const due = getExpenseDueAmount(exp);
                    const status = getExpenseSettlementStatus(exp);
                    return (
                      <tr
                        key={exp.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-2.5 px-4 font-mono font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                          {exp.id}
                        </td>
                        <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {formatDate(exp.expenseDate, dateFormat)}
                        </td>
                        <td className="py-2.5 px-4 font-mono font-semibold text-red-600 dark:text-red-400 whitespace-nowrap">
                          {exp.relatedBookingId}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap text-slate-700 dark:text-slate-200">
                          {exp.category === 'Vehicle' ? 'Vehicle / Car' : exp.category}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap text-slate-700 dark:text-slate-200">
                          {exp.vendorName}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                          {exp.description}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {formatCurrency(exp.amount, currency)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums text-green-600 dark:text-green-400 whitespace-nowrap">
                          {formatCurrency(paid, currency)}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                            due > 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-400'
                          }`}
                        >
                          {formatCurrency(due, currency)}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              status === 'Paid'
                                ? 'bg-green-100 text-green-800 dark:bg-green-950/60 dark:text-green-300'
                                : status === 'Partial'
                                  ? 'bg-yellow-100 text-yellow-900 dark:bg-yellow-950/60 dark:text-yellow-300'
                                  : 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                            }`}
                          >
                            {status}
                          </span>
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

      {/* Administrator CSV Export Center Modal */}
      <Modal
        open={csvCenterOpen}
        onClose={() => setCsvCenterOpen(false)}
        title="Administrator CSV Export Center"
        subtitle="Download structured financial and booking datasets for Excel, Google Sheets, Tally, or external BI analysis"
        maxWidthClass="max-w-4xl"
      >
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Authorized Administrator Export · {currentUser?.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Active Date Scope:{' '}
                  <span className="font-mono font-medium text-slate-700 dark:text-slate-200">
                    {dateFrom || dateTo
                      ? `${dateFrom ? formatDate(dateFrom, dateFormat) : 'Beginning'} → ${
                          dateTo ? formatDate(dateTo, dateFormat) : 'Today'
                        }`
                      : 'All Time Records'}
                  </span>
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={downloadingAllCsv}
              onClick={handleDownloadAllCsvs}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-60 transition-colors"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>
                {downloadingAllCsv
                  ? 'Downloading CSVs...'
                  : 'Download All Financial & Booking CSVs (5 Files)'}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                CSV Date Column Format
              </label>
              <select
                value={csvDateFormat}
                onChange={(e) => setCsvDateFormat(e.target.value as 'YYYY-MM-DD' | 'DD-MM-YYYY')}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
              >
                <option value="YYYY-MM-DD">YYYY-MM-DD (ISO — Best for Excel/BI)</option>
                <option value="DD-MM-YYYY">DD-MM-YYYY (Indian Display Format)</option>
              </select>
            </div>
            <label className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer">
              <input
                type="checkbox"
                checked={csvBom}
                onChange={(e) => setCsvBom(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-red-600 focus:ring-red-500"
              />
              <div>
                <span className="block text-xs font-medium text-slate-800 dark:text-slate-200">
                  Excel UTF-8 BOM Header
                </span>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  Prevents character encoding issues in Microsoft Excel
                </span>
              </div>
            </label>
            <label className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer">
              <input
                type="checkbox"
                checked={csvIncludeCancelled}
                onChange={(e) => setCsvIncludeCancelled(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-red-600 focus:ring-red-500"
              />
              <div>
                <span className="block text-xs font-medium text-slate-800 dark:text-slate-200">
                  Include Cancelled Bookings
                </span>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  Keep cancelled tours in Bookings Register CSV
                </span>
              </div>
            </label>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Financial &amp; Accounting CSVs
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {csvDatasets
                .filter((d) => d.group === 'financial')
                .map((ds) => (
                  <div
                    key={ds.id}
                    className="flex flex-col justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-red-300 dark:hover:border-red-700 transition-colors"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {ds.title}
                        </h4>
                        <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                          {ds.rowCount} rows
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {ds.description}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <span className="text-xs font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                        {ds.summaryMetric}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDownloadDatasetCsv(ds)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-green-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                      >
                        <Download className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
                        <span>Download CSV</span>
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Booking &amp; Customer Operations CSVs
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {csvDatasets
                .filter((d) => d.group === 'booking')
                .map((ds) => (
                  <div
                    key={ds.id}
                    className="flex flex-col justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-red-300 dark:hover:border-red-700 transition-colors"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {ds.title}
                        </h4>
                        <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                          {ds.rowCount} rows
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {ds.description}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <span className="text-xs font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                        {ds.summaryMetric}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDownloadDatasetCsv(ds)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-green-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                      >
                        <Download className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
                        <span>Download CSV</span>
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </Modal>

      <MonthlyPdfModal open={pdfModalOpen} onClose={() => setPdfModalOpen(false)} />
    </div>
  );
}
