import type {
  AgencySettings,
  Booking,
  BookingAlertItem,
  BookingLifecycleStat,
  Customer,
  DashboardData,
  DestinationBreakdownStat,
  Expense,
  MonthlyBookingStat,
  MonthlyCashflowStat,
  Payment,
  SummaryCardsMetrics,
  TourPackage,
  TourismDatabase,
} from '../types';
import { formatCurrency, formatDate, formatMonthLabel } from './formatters';
import { dbStore } from './storage';

export function getBookingPaidAmount(bookingId: string, payments: Payment[]): number {
  return payments
    .filter((p) => p.bookingId === bookingId)
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
}

export function getBookingRemainingBalance(booking: Booking, payments: Payment[]): number {
  if (booking.status === 'Cancelled') return 0;
  const paid = getBookingPaidAmount(booking.id, payments);
  return Math.max(0, (Number(booking.totalCost) || 0) - paid);
}

export function getExpensePaidAmount(expense: Expense): number {
  const total = Math.max(0, Number(expense.amount) || 0);
  if (expense.paidAmount === undefined || expense.paidAmount === null) {
    return total;
  }
  return Math.min(total, Math.max(0, Number(expense.paidAmount) || 0));
}

export function getExpenseDueAmount(expense: Expense): number {
  const total = Math.max(0, Number(expense.amount) || 0);
  return Math.max(0, total - getExpensePaidAmount(expense));
}

export function getExpenseSettlementStatus(expense: Expense): 'Paid' | 'Partial' | 'Unpaid' {
  const paid = getExpensePaidAmount(expense);
  if (getExpenseDueAmount(expense) <= 0) return 'Paid';
  if (paid > 0) return 'Partial';
  return 'Unpaid';
}

export function getCustomerFinancials(customerId: string, bookings: Booking[], payments: Payment[]) {
  const customerBookings = bookings.filter((b) => b.customerId === customerId);
  const bookingIds = new Set(customerBookings.map((b) => b.id));
  const customerPayments = payments.filter((p) => p.customerId === customerId || bookingIds.has(p.bookingId));
  const totalBookedValue = customerBookings
    .filter((b) => b.status !== 'Cancelled')
    .reduce((sum, b) => sum + b.totalCost, 0);
  const totalPaid = customerPayments.reduce((sum, p) => sum + p.amount, 0);
  const outstanding = customerBookings
    .filter((b) => b.status !== 'Cancelled')
    .reduce((sum, b) => sum + getBookingRemainingBalance(b, payments), 0);

  return {
    totalBookings: customerBookings.length,
    totalBookedValue,
    totalPaid,
    outstanding,
    customerBookings,
    customerPayments,
  };
}

export function getSummaryMetrics(bookings: Booking[], payments: Payment[], expenses: Expense[]) {
  const totalRevenue = payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const netProfit = totalRevenue - totalExpenses;
  const activeBookings = bookings.filter((b) => b.status !== 'Cancelled');
  const totalBookingValue = activeBookings.reduce((sum, b) => sum + (Number(b.totalCost) || 0), 0);
  const totalOutstanding = activeBookings.reduce(
    (sum, b) => sum + getBookingRemainingBalance(b, payments),
    0
  );

  return {
    totalBookings: bookings.length,
    confirmedBookings: bookings.filter((b) => b.status === 'Confirmed').length,
    pendingBookings: bookings.filter((b) => b.status === 'Pending').length,
    completedBookings: bookings.filter((b) => b.status === 'Completed').length,
    cancelledBookings: bookings.filter((b) => b.status === 'Cancelled').length,
    totalRevenue,
    totalExpenses,
    netProfit,
    totalBookingValue,
    totalOutstanding,
    profitMargin: totalRevenue > 0 ? Math.round((netProfit / totalRevenue) * 100) : 0,
  };
}

export function getMonthlyCashflow(payments: Payment[], expenses: Expense[]): MonthlyCashflowStat[] {
  const map = new Map<string, { monthKey: string; revenue: number; expenses: number }>();

  for (const p of payments) {
    const key = (p.paymentDate || '').slice(0, 7);
    if (!key) continue;
    const entry = map.get(key) || { monthKey: key, revenue: 0, expenses: 0 };
    entry.revenue += Number(p.amount) || 0;
    map.set(key, entry);
  }

  for (const e of expenses) {
    const key = (e.expenseDate || '').slice(0, 7);
    if (!key) continue;
    const entry = map.get(key) || { monthKey: key, revenue: 0, expenses: 0 };
    entry.expenses += Number(e.amount) || 0;
    map.set(key, entry);
  }

  return Array.from(map.values())
    .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
    .map((entry) => ({
      monthKey: entry.monthKey,
      month: formatMonthLabel(entry.monthKey),
      revenue: entry.revenue,
      expenses: entry.expenses,
      profit: entry.revenue - entry.expenses,
    }));
}

export function getDestinationBreakdown(bookings: Booking[], payments: Payment[]) {
  const map = new Map<
    string,
    { destination: string; bookings: number; bookedValue: number; received: number }
  >();

  for (const b of bookings) {
    const dest = b.destination || 'Other';
    const entry = map.get(dest) || { destination: dest, bookings: 0, bookedValue: 0, received: 0 };
    entry.bookings += 1;
    if (b.status !== 'Cancelled') {
      entry.bookedValue += b.totalCost;
    }
    entry.received += getBookingPaidAmount(b.id, payments);
    map.set(dest, entry);
  }

  return Array.from(map.values()).sort((a, b) => b.bookings - a.bookings);
}

export function getPackagePerformance(
  packages: TourPackage[],
  bookings: Booking[],
  payments: Payment[]
) {
  return packages
    .map((pkg) => {
      const matched = bookings.filter((b) => b.packageId === pkg.id || b.packageName === pkg.name);
      const bookedValue = matched
        .filter((b) => b.status !== 'Cancelled')
        .reduce((sum, b) => sum + b.totalCost, 0);
      const collected = matched.reduce((sum, b) => sum + getBookingPaidAmount(b.id, payments), 0);
      return {
        ...pkg,
        bookingCount: matched.length,
        bookedValue,
        collected,
      };
    })
    .sort((a, b) => b.bookingCount - a.bookingCount || b.bookedValue - a.bookedValue);
}

export function sanitizeWhatsAppPhone(phone: string): string {
  if (!phone) return '';
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = `91${digits.slice(1)}`;
  } else if (digits.length === 10) {
    digits = `91${digits}`;
  }
  if (digits.length < 7 || digits.length > 15) return '';
  return digits;
}

export function getBookingWhatsAppPhone(booking: Booking, customers: Customer[]): string {
  const customer = customers.find((c) => c.id === booking.customerId);
  if (
    customer?.whatsapp?.trim() &&
    (!booking.customerPhone?.trim() || booking.customerPhone.trim() === customer.phone.trim())
  ) {
    return customer.whatsapp.trim();
  }
  return booking.customerPhone?.trim() || customer?.whatsapp?.trim() || customer?.phone?.trim() || '';
}

export function buildUpcoming48hMessage({
  booking,
  paidAmount,
  remainingAmount,
  settings,
  hoursUntilStart = null,
  includeBalanceAlert = remainingAmount > 0,
}: {
  booking: Booking;
  paidAmount: number;
  remainingAmount: number;
  settings: AgencySettings;
  hoursUntilStart?: number | null;
  includeBalanceAlert?: boolean;
}): string {
  const sym = settings.currencySymbol || '₹';
  const df = settings.dateFormat || 'DD-MM-YYYY';
  const agency = settings.agencyName || 'Our Travel Desk';
  const paxText = `${booking.adults} Adult${booking.adults === 1 ? '' : 's'}${
    booking.children > 0 ? `, ${booking.children} Child${booking.children === 1 ? '' : 'ren'}` : ''
  } · ${booking.rooms} Room${booking.rooms === 1 ? '' : 's'}`;

  let header = '*<48 HOUR DEPARTURE ALERT*';
  if (hoursUntilStart !== null && hoursUntilStart <= 0) {
    header = '*URGENT: YOUR TOUR DEPARTS TODAY!*';
  } else if (hoursUntilStart !== null && hoursUntilStart <= 24) {
    header = '*<24 HOUR DEPARTURE ALERT — TOMORROW!*';
  }

  const lines: string[] = [
    header,
    '',
    `Namaste *${booking.customerName}*,`,
    `Warm greetings from *${agency}*! Your trip is less than 48 hours away. Please review your final departure & reporting details:`,
    '',
    '*Tour & Reporting Summary:*',
    `• *Booking ID:* ${booking.id}`,
    `• *Package:* ${booking.packageName || 'Custom Itinerary'}`,
    `• *Destination:* ${booking.destination}`,
    `• *Departure Date:* *${formatDate(booking.travelStartDate, df)}*`,
    `• *Return Date:* ${formatDate(booking.travelEndDate, df)}`,
    `• *Guests & Rooms:* ${paxText}`,
    `• *Hotel Allocation:* ${booking.hotelDetails || 'As per confirmed voucher'}`,
    `• *Pickup / Vehicle:* ${
      booking.vehicleDetails || 'Private transfer (driver details will be shared prior to pickup)'
    }`,
    '',
    '*Pre-Departure Checklist:*',
    '• Please carry original Photo IDs (Aadhaar / Passport / Voter ID) for all travellers.',
    '• Keep a copy of your booking voucher handy at hotel check-in.',
    '• Kindly be ready 15 minutes before scheduled pickup time.',
  ];

  if (includeBalanceAlert && remainingAmount > 0) {
    lines.push(
      '',
      '*PAYMENT BALANCE REMINDER:*',
      `• Total Tour Cost: ${formatCurrency(booking.totalCost, sym)}`,
      `• Paid So Far: ${formatCurrency(paidAmount, sym)}`,
      `• *Balance Due Before Departure:* *${formatCurrency(remainingAmount, sym)}*`,
      'Kindly settle the pending balance before check-in/pickup to ensure a smooth trip.'
    );
  } else {
    lines.push(
      '',
      `*Payment Status:* ${
        remainingAmount > 0
          ? `Balance Due ${formatCurrency(remainingAmount, sym)} (Paid ${formatCurrency(paidAmount, sym)})`
          : `Paid in Full (${formatCurrency(paidAmount, sym)})`
      }`
    );
  }

  if (booking.specialNotes) {
    lines.push('', `*Special Notes:* ${booking.specialNotes}`);
  }

  lines.push(
    '',
    `For immediate boarding or pickup assistance, reply here${
      settings.phone ? ` or call our desk at *${settings.phone}*` : ''
    }.`,
    'Wishing you a safe & memorable journey!',
    `*${agency}*`
  );

  return lines.join('\n');
}

export type WhatsAppPurpose =
  | 'details'
  | 'payment-reminder'
  | 'upcoming-48h'
  | 'urgent-departure-balance';

export function buildBookingWhatsAppMessage({
  booking,
  paidAmount,
  remainingAmount,
  settings,
  purpose = 'details',
  hoursUntilStart = null,
}: {
  booking: Booking;
  paidAmount: number;
  remainingAmount: number;
  settings: AgencySettings;
  purpose?: WhatsAppPurpose;
  hoursUntilStart?: number | null;
}): string {
  if (purpose === 'upcoming-48h' || purpose === 'urgent-departure-balance') {
    return buildUpcoming48hMessage({
      booking,
      paidAmount,
      remainingAmount,
      settings,
      hoursUntilStart,
      includeBalanceAlert: purpose === 'urgent-departure-balance' || remainingAmount > 0,
    });
  }

  const sym = settings.currencySymbol || '₹';
  const df = settings.dateFormat || 'DD-MM-YYYY';
  const agency = settings.agencyName || 'Our Travel Desk';
  const paxText = `${booking.adults} Adult${booking.adults === 1 ? '' : 's'}${
    booking.children > 0 ? `, ${booking.children} Child${booking.children === 1 ? '' : 'ren'}` : ''
  } · ${booking.rooms} Room${booking.rooms === 1 ? '' : 's'}`;

  let intro = 'Here are your tour booking details:';
  if (purpose === 'payment-reminder') {
    intro = `Friendly payment reminder regarding your upcoming tour booking (${booking.id}). Your current unpaid balance is *${formatCurrency(remainingAmount, sym)}*:`;
  }

  const lines: string[] = [
    `Namaste ${booking.customerName},`,
    `Greetings from *${agency}*!`,
    '',
    intro,
    `• *Booking ID:* ${booking.id}`,
    `• *Status:* ${booking.status}`,
    `• *Package:* ${booking.packageName || 'Custom Itinerary'}`,
    `• *Destination:* ${booking.destination}`,
    `• *Travel Dates:* ${formatDate(booking.travelStartDate, df)} to ${formatDate(booking.travelEndDate, df)}`,
    `• *Guests:* ${paxText}`,
  ];

  if (booking.hotelDetails) lines.push(`• *Hotel:* ${booking.hotelDetails}`);
  if (booking.vehicleDetails) lines.push(`• *Vehicle:* ${booking.vehicleDetails}`);

  lines.push(
    '',
    '*Payment Summary:*',
    `• Total Cost: ${formatCurrency(booking.totalCost, sym)}`,
    `• Amount Paid: ${formatCurrency(paidAmount, sym)}`,
    remainingAmount > 0
      ? `• *Balance Due:* ${formatCurrency(remainingAmount, sym)}`
      : `• *Balance Due:* ${formatCurrency(0, sym)} (Paid in Full)`
  );

  if (booking.specialNotes) {
    lines.push('', `*Special Notes:* ${booking.specialNotes}`);
  }

  lines.push(
    '',
    `For any assistance, please reply here${settings.phone ? ` or call us at ${settings.phone}` : ''}.`,
    'Warm regards,',
    `*${agency}*`
  );

  return lines.join('\n');
}

export function buildPaymentReceiptWhatsAppMessage({
  booking,
  payment,
  totalPaid,
  remainingAmount,
  settings,
}: {
  booking: Booking;
  payment: Payment;
  totalPaid: number;
  remainingAmount: number;
  settings: AgencySettings;
}): string {
  const sym = settings.currencySymbol || '₹';
  const df = settings.dateFormat || 'DD-MM-YYYY';
  const agency = settings.agencyName || 'Our Travel Desk';
  return [
    `Namaste ${booking.customerName},`,
    `Thank you for your payment to *${agency}*! Here is your official payment receipt:`,
    '',
    `*PAYMENT RECEIPT · ${payment.id}*`,
    `• *Receipt Date:* ${formatDate(payment.paymentDate, df)}`,
    `• *Booking ID:* ${booking.id}`,
    `• *Tour Package:* ${booking.packageName || 'Custom Itinerary'} (${booking.destination})`,
    `• *Amount Received:* *${formatCurrency(payment.amount, sym)}*`,
    `• *Payment Method:* ${payment.method}`,
    `• *Transaction Ref:* ${payment.transactionRef || '—'}`,
    '',
    '*Updated Account Summary:*',
    `• Total Package Cost: ${formatCurrency(booking.totalCost, sym)}`,
    `• Cumulative Paid: ${formatCurrency(totalPaid, sym)}`,
    remainingAmount > 0
      ? `• *Balance Remaining:* ${formatCurrency(remainingAmount, sym)}`
      : `• *Balance Remaining:* ${formatCurrency(0, sym)} (Paid in Full)`,
    '',
    `Thank you for travelling with us!${settings.phone ? ` For queries, reach us at ${settings.phone}.` : ''}`,
    'Warm regards,',
    `*${agency}*`,
  ].join('\n');
}

export function buildWhatsAppUrl(phone: string, message: string): string | null {
  const sanitized = sanitizeWhatsAppPhone(phone);
  return sanitized ? `https://api.whatsapp.com/send?phone=${sanitized}&text=${encodeURIComponent(message)}` : null;
}

function parseDateTimestamp(dateStr: string): number | null {
  if (!dateStr) return null;
  const parts = dateStr.split('T')[0].split('-');
  if (parts.length !== 3) return null;
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return null;
  return new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
}

export function getBookingDepartureAlertInfo(
  booking: Booking,
  now = new Date()
): { isUpcoming48h: boolean; hoursUntilStart: number | null; departureBadgeLabel: string | null } {
  if (booking.status === 'Cancelled' || booking.status === 'Completed') {
    return { isUpcoming48h: false, hoursUntilStart: null, departureBadgeLabel: null };
  }
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
  const startTs = parseDateTimestamp(booking.travelStartDate);
  if (startTs === null) {
    return { isUpcoming48h: false, hoursUntilStart: null, departureBadgeLabel: null };
  }
  const hours = Math.round((startTs - todayStart) / 3600000);
  if (hours >= 0 && hours <= 48) {
    let badge = '<48h Departure';
    if (hours === 0) badge = 'Departs Today';
    else if (hours <= 24) badge = '<24h Departure';
    return { isUpcoming48h: true, hoursUntilStart: hours, departureBadgeLabel: badge };
  }
  return { isUpcoming48h: false, hoursUntilStart: hours, departureBadgeLabel: null };
}

export function getActionAlerts(
  bookings: Booking[],
  payments: Payment[],
  customers: Customer[],
  settings: AgencySettings,
  now = new Date()
): BookingAlertItem[] {
  const alerts: BookingAlertItem[] = [];

  for (const booking of bookings) {
    if (booking.status === 'Cancelled') continue;
    const paidAmount = getBookingPaidAmount(booking.id, payments);
    const remainingAmount = getBookingRemainingBalance(booking, payments);
    const hasUnpaidBalance = remainingAmount > 0;
    const { isUpcoming48h, hoursUntilStart, departureBadgeLabel } = getBookingDepartureAlertInfo(
      booking,
      now
    );

    if (!isUpcoming48h && !hasUnpaidBalance) continue;

    let purpose: WhatsAppPurpose = 'details';
    if (isUpcoming48h && hasUnpaidBalance) purpose = 'urgent-departure-balance';
    else if (isUpcoming48h) purpose = 'upcoming-48h';
    else if (hasUnpaidBalance) purpose = 'payment-reminder';

    const recipientPhone = getBookingWhatsAppPhone(booking, customers);
    const whatsappMessage = buildBookingWhatsAppMessage({
      booking,
      paidAmount,
      remainingAmount,
      settings,
      purpose,
      hoursUntilStart,
    });
    const whatsappUrl = buildWhatsAppUrl(recipientPhone, whatsappMessage);
    const priorityScore =
      (isUpcoming48h && hasUnpaidBalance ? 300 : isUpcoming48h ? 200 : 100) +
      (hoursUntilStart !== null && hoursUntilStart >= 0 ? Math.max(0, 50 - hoursUntilStart) : 0);

    alerts.push({
      booking,
      isUpcoming48h,
      hasUnpaidBalance,
      hoursUntilStart,
      departureBadgeLabel,
      paidAmount,
      remainingAmount,
      recipientPhone,
      whatsappMessage,
      whatsappUrl,
      priorityScore,
    });
  }

  return alerts.sort(
    (a, b) =>
      b.priorityScore - a.priorityScore ||
      a.booking.travelStartDate.localeCompare(b.booking.travelStartDate) ||
      b.remainingAmount - a.remainingAmount
  );
}

function getSafeCollections(db?: TourismDatabase) {
  const source = db ?? dbStore.load();
  return {
    bookings: Array.isArray(source.bookings) ? source.bookings : [],
    payments: Array.isArray(source.payments) ? source.payments : [],
    expenses: Array.isArray(source.expenses) ? source.expenses : [],
    customers: Array.isArray(source.customers) ? source.customers : [],
    packages: Array.isArray(source.packages) ? source.packages : [],
    settings: source.settings,
  };
}

function sumLifecycleTotals(list: BookingLifecycleStat[]) {
  return list.reduce(
    (acc, item) => ({
      confirmed: acc.confirmed + item.confirmed,
      pending: acc.pending + item.pending,
      cancelled: acc.cancelled + item.cancelled,
    }),
    { confirmed: 0, pending: 0, cancelled: 0 }
  );
}

export function computeDashboardData(db?: TourismDatabase): DashboardData {
  const { bookings, payments, expenses, customers, packages, settings } = getSafeCollections(db);
  const summary = getSummaryMetrics(bookings, payments, expenses);

  let totalExpensesPaid = 0;
  let totalVendorDue = 0;
  for (const exp of expenses) {
    totalExpensesPaid += getExpensePaidAmount(exp);
    totalVendorDue += getExpenseDueAmount(exp);
  }

  const summaryCards: SummaryCardsMetrics = {
    totalBookings: summary.totalBookings,
    confirmedBookings: summary.confirmedBookings,
    pendingBookings: summary.pendingBookings,
    completedBookings: summary.completedBookings,
    cancelledBookings: summary.cancelledBookings,
    totalCustomers: customers.length,
    activePackages: packages.filter((p) => p.status === 'Active').length,
    totalRevenue: summary.totalRevenue,
    totalBookingValue: summary.totalBookingValue,
    totalOutstanding: summary.totalOutstanding,
    totalExpenses: summary.totalExpenses,
    totalExpensesPaid,
    totalVendorDue,
    expenseCount: expenses.length,
    netProfit: summary.netProfit,
    profitMargin: summary.profitMargin,
  };

  const monthlyBookingsMap = new Map<string, { monthKey: string; count: number; bookedValue: number }>();
  const lifecycleMap = new Map<string, BookingLifecycleStat>();

  for (const b of bookings) {
    const key = (b.bookingDate || b.travelStartDate || '').slice(0, 7);
    if (!key) continue;

    const bm = monthlyBookingsMap.get(key) || { monthKey: key, count: 0, bookedValue: 0 };
    bm.count += 1;
    if (b.status !== 'Cancelled') {
      bm.bookedValue += Number(b.totalCost) || 0;
    }
    monthlyBookingsMap.set(key, bm);

    const lc = lifecycleMap.get(key) || {
      monthKey: key,
      month: formatMonthLabel(key),
      confirmed: 0,
      pending: 0,
      cancelled: 0,
      total: 0,
    };
    if (b.status === 'Confirmed') {
      lc.confirmed += 1;
      lc.total += 1;
    } else if (b.status === 'Pending') {
      lc.pending += 1;
      lc.total += 1;
    } else if (b.status === 'Cancelled') {
      lc.cancelled += 1;
      lc.total += 1;
    }
    lifecycleMap.set(key, lc);
  }

  const monthlyBookingsAll: MonthlyBookingStat[] = Array.from(monthlyBookingsMap.values())
    .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
    .map((m) => ({
      monthKey: m.monthKey,
      month: formatMonthLabel(m.monthKey),
      count: m.count,
      bookedValue: m.bookedValue,
    }));

  const monthlyBookings6m = monthlyBookingsAll.slice(-6);
  const monthlyFinance6m = getMonthlyCashflow(payments, expenses).slice(-6);

  const bookingLifecycleAll = Array.from(lifecycleMap.values()).sort((a, b) =>
    a.monthKey.localeCompare(b.monthKey)
  );
  const bookingLifecycle6m = bookingLifecycleAll.slice(-6);

  const rawDest = getDestinationBreakdown(bookings, payments);
  const totalDestBookings = rawDest.reduce((sum, d) => sum + d.bookings, 0) || 1;
  const destinationBreakdown: DestinationBreakdownStat[] = rawDest.map((d) => ({
    ...d,
    share: Math.round((d.bookings / totalDestBookings) * 100),
  }));

  const alerts = getActionAlerts(bookings, payments, customers, settings);
  const alertByBookingId = new Map(alerts.map((a) => [a.booking.id, a]));
  const recentBookings = [...bookings]
    .sort((a, b) => (b.bookingDate || '').localeCompare(a.bookingDate || ''))
    .slice(0, 5);

  return {
    summaryCards,
    monthlyBookingsAll,
    monthlyBookings6m,
    monthlyFinance6m,
    bookingLifecycleAll,
    bookingLifecycle6m,
    bookingLifecycleTotalsAll: sumLifecycleTotals(bookingLifecycleAll),
    bookingLifecycleTotals6m: sumLifecycleTotals(bookingLifecycle6m),
    destinationBreakdown,
    alerts,
    alertByBookingId,
    recentBookings,
    lastRecalculatedAt: new Date().toISOString(),
  };
}
