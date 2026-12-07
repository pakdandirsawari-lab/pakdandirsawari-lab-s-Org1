import { Fragment, useMemo, useState, type FormEvent } from 'react';
import {
  Calendar,
  CalendarClock,
  CheckCircle2,
  Download,
  Eye,
  IndianRupee,
  MapPin,
  MessageCircle,
  Pencil,
  Plane,
  Plus,
  Printer,
  Receipt,
  Search,
  SlidersHorizontal,
  Trash2,
  Users,
  Zap,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';
import { WhatsAppAlertModal } from '../components/WhatsAppAlertModal';
import { useApp } from '../context/AppContext';
import type { Booking, BookingStatus, ExpenseCategory, Payment, PaymentMethod } from '../types';
import {
  buildBookingWhatsAppMessage,
  buildPaymentReceiptWhatsAppMessage,
  buildWhatsAppUrl,
  getBookingDepartureAlertInfo,
  getBookingPaidAmount,
  getBookingRemainingBalance,
  getExpenseDueAmount,
  getExpensePaidAmount,
  getExpenseSettlementStatus,
} from '../utils/calculations';
import {
  amountToWordsIndian,
  formatCurrency,
  formatDate,
  generateMonthlyBookingId,
  getTodayISO,
  parseBookingMonthPrefix,
} from '../utils/formatters';
import { generateBookingVoucherPdf } from '../utils/pdfExport';
import { getKnownBookingIdsForSequence } from '../utils/storage';

const BOOKING_STATUSES: BookingStatus[] = ['Confirmed', 'Pending', 'Completed', 'Cancelled'];
const PAYMENT_METHODS: PaymentMethod[] = ['UPI', 'Bank Transfer', 'Cash', 'Card', 'Other'];
const BOOKING_EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: 'Hotel', label: 'Hotel' },
  { value: 'Vehicle', label: 'Vehicle / Car' },
  { value: 'Driver', label: 'Driver' },
  { value: 'Guide', label: 'Guide' },
  { value: 'Permit', label: 'Permit' },
  { value: 'Food', label: 'Food' },
  { value: 'Other', label: 'Other' },
];

export function BookingsPage() {
  const {
    db,
    globalSearch,
    addBooking,
    updateBooking,
    deleteBooking,
    addPayment,
    addExpense,
    updateExpense,
    addCustomer,
    showToast,
  } = useApp();

  const currency = db.settings.currencySymbol;
  const dateFormat = db.settings.dateFormat;

  const [search, setSearch] = useState(globalSearch || '');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [destinationFilter, setDestinationFilter] = useState<string>('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null);
  const [detailBookingRef, setDetailBookingRef] = useState<Booking | null>(null);
  const [statusDrawerOpen, setStatusDrawerOpen] = useState(false);
  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);
  const [voucherBooking, setVoucherBooking] = useState<Booking | null>(null);
  const [whatsappBooking, setWhatsappBooking] = useState<Booking | null>(null);
  const [deletingBooking, setDeletingBooking] = useState<Booking | null>(null);

  const detailBooking = useMemo(
    () => (detailBookingRef ? db.bookings.find((b) => b.id === detailBookingRef.id) ?? detailBookingRef : null),
    [detailBookingRef, db.bookings]
  );

  // Quick-add customer state inside booking form
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickName, setQuickName] = useState('');
  const [quickPhone, setQuickPhone] = useState('');
  const [quickCity, setQuickCity] = useState('');

  // Quick installment payment inside detail modal
  const [instAmount, setInstAmount] = useState(0);
  const [instMethod, setInstMethod] = useState<PaymentMethod>('UPI');
  const [instRef, setInstRef] = useState('');
  const [instNotes, setInstNotes] = useState('');

  // Linked vendor cost form inside detail modal
  const [vendorFormOpen, setVendorFormOpen] = useState(false);
  const [vendorCategory, setVendorCategory] = useState<ExpenseCategory>('Hotel');
  const [vendorName, setVendorName] = useState('');
  const [vendorDesc, setVendorDesc] = useState('');
  const [vendorBillAmount, setVendorBillAmount] = useState(0);
  const [vendorPaidAmount, setVendorPaidAmount] = useState(0);
  const [vendorMethod, setVendorMethod] = useState<PaymentMethod>('Bank Transfer');

  // Inline vendor due settlement state
  const [payingExpenseId, setPayingExpenseId] = useState<string | null>(null);
  const [payDueAmount, setPayDueAmount] = useState(0);
  const [payDueMethod, setPayDueMethod] = useState<PaymentMethod>('Bank Transfer');

  const buildDefaultForm = () => {
    const firstCust = db.customers[0];
    const firstPkg = db.packages[0];
    return {
      bookingDate: getTodayISO(),
      customerId: firstCust?.id || '',
      customerName: firstCust?.fullName || '',
      customerPhone: firstCust?.phone || '',
      customerEmail: firstCust?.email || '',
      destination: firstPkg?.destination || '',
      packageId: firstPkg?.id || '',
      packageName: firstPkg?.name || '',
      travelStartDate: getTodayISO(),
      travelEndDate: getTodayISO(),
      adults: 2,
      children: 0,
      rooms: 1,
      vehicleDetails: firstPkg?.vehicleDetails || '',
      hotelDetails: firstPkg?.hotelDetails || '',
      totalCost: firstPkg ? firstPkg.pricePerPerson * 2 : 0,
      advancePayment: 0,
      advanceMethod: 'UPI' as PaymentMethod,
      advanceRef: '',
      status: 'Confirmed' as BookingStatus,
      specialNotes: '',
    };
  };

  const [form, setForm] = useState(buildDefaultForm);

  const knownBookingIds = useMemo(() => getKnownBookingIdsForSequence(db), [db]);

  const nextBookingId = useMemo(
    () =>
      form.bookingDate.trim()
        ? generateMonthlyBookingId(form.bookingDate, knownBookingIds, 3)
        : '',
    [form.bookingDate, knownBookingIds]
  );

  const destinations = useMemo(() => {
    const set = new Set(db.bookings.map((b) => b.destination).filter(Boolean));
    db.packages.forEach((p) => {
      if (p.destination) set.add(p.destination);
    });
    return Array.from(set).sort();
  }, [db.bookings, db.packages]);

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.bookings
      .filter((b) => {
        if (statusFilter !== 'All' && b.status !== statusFilter) return false;
        if (destinationFilter !== 'All' && b.destination !== destinationFilter) return false;
        if (dateFrom && b.travelStartDate < dateFrom) return false;
        if (dateTo && b.travelStartDate > dateTo) return false;
        if (
          q &&
          !`${b.id} ${b.customerName} ${b.customerPhone} ${b.destination} ${b.packageName} ${b.hotelDetails}`
            .toLowerCase()
            .includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.bookingDate.localeCompare(a.bookingDate));
  }, [db.bookings, search, statusFilter, destinationFilter, dateFrom, dateTo]);

  const openCreateModal = () => {
    setEditingBooking(null);
    setForm(buildDefaultForm());
    setQuickAddOpen(false);
    setFormModalOpen(true);
  };

  const openEditModal = (booking: Booking) => {
    setEditingBooking(booking);
    setForm({
      bookingDate: booking.bookingDate,
      customerId: booking.customerId,
      customerName: booking.customerName,
      customerPhone: booking.customerPhone,
      customerEmail: booking.customerEmail,
      destination: booking.destination,
      packageId: booking.packageId,
      packageName: booking.packageName,
      travelStartDate: booking.travelStartDate,
      travelEndDate: booking.travelEndDate,
      adults: booking.adults,
      children: booking.children,
      rooms: booking.rooms,
      vehicleDetails: booking.vehicleDetails,
      hotelDetails: booking.hotelDetails,
      totalCost: booking.totalCost,
      advancePayment: 0,
      advanceMethod: 'UPI',
      advanceRef: '',
      status: booking.status,
      specialNotes: booking.specialNotes,
    });
    setQuickAddOpen(false);
    setFormModalOpen(true);
  };

  const handleCustomerChange = (customerId: string) => {
    const found = db.customers.find((c) => c.id === customerId);
    if (found) {
      setForm((prev) => ({
        ...prev,
        customerId: found.id,
        customerName: found.fullName,
        customerPhone: found.phone,
        customerEmail: found.email,
      }));
    }
  };

  const handlePackageChange = (packageId: string) => {
    const pkg = db.packages.find((p) => p.id === packageId);
    if (!pkg) {
      setForm((prev) => ({ ...prev, packageId: '', packageName: 'Custom Tour' }));
      return;
    }
    const estimatedTotal =
      pkg.pricePerPerson * Math.max(1, form.adults) + Math.round(pkg.pricePerPerson * 0.5 * form.children);
    setForm((prev) => ({
      ...prev,
      packageId: pkg.id,
      packageName: pkg.name,
      destination: pkg.destination,
      hotelDetails: pkg.hotelDetails,
      vehicleDetails: pkg.vehicleDetails,
      totalCost: estimatedTotal,
    }));
  };

  const handleQuickAddCustomer = () => {
    if (!quickName.trim() || !quickPhone.trim()) {
      showToast('error', 'Name and Phone are required to add a customer.');
      return;
    }
    const created = addCustomer({
      fullName: quickName.trim(),
      phone: quickPhone.trim(),
      whatsapp: quickPhone.trim(),
      email: '',
      address: '',
      city: quickCity.trim() || 'Siliguri',
      state: 'West Bengal',
      notes: 'Added during booking entry',
    });
    setForm((prev) => ({
      ...prev,
      customerId: created.id,
      customerName: created.fullName,
      customerPhone: created.phone,
      customerEmail: created.email,
    }));
    setQuickName('');
    setQuickPhone('');
    setQuickCity('');
    setQuickAddOpen(false);
  };

  const handleBookingSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.bookingDate.trim() || !parseBookingMonthPrefix(form.bookingDate)) {
      showToast('error', 'Booking Date required', 'Select a valid Booking Date to generate a Booking ID.');
      return;
    }
    if (!form.customerName.trim() || !form.destination.trim()) {
      showToast('error', 'Validation error', 'Customer and Destination are required.');
      return;
    }
    if (form.travelEndDate < form.travelStartDate) {
      showToast('error', 'Invalid travel dates', 'End date cannot be earlier than start date.');
      return;
    }
    if (form.totalCost <= 0) {
      showToast('error', 'Invalid cost', 'Total tour cost must be greater than zero.');
      return;
    }
    if (!editingBooking && form.advancePayment > form.totalCost) {
      showToast('error', 'Invalid advance', 'Advance payment cannot exceed total tour cost.');
      return;
    }

    const payload: Omit<Booking, 'id' | 'createdAt' | 'isDemo'> = {
      bookingDate: form.bookingDate,
      customerId: form.customerId || 'WALK-IN',
      customerName: form.customerName.trim(),
      customerPhone: form.customerPhone.trim(),
      customerEmail: form.customerEmail.trim(),
      destination: form.destination.trim(),
      packageId: form.packageId,
      packageName: form.packageName.trim() || 'Custom Itinerary',
      travelStartDate: form.travelStartDate,
      travelEndDate: form.travelEndDate,
      adults: Number(form.adults) || 1,
      children: Number(form.children) || 0,
      rooms: Number(form.rooms) || 1,
      vehicleDetails: form.vehicleDetails.trim(),
      hotelDetails: form.hotelDetails.trim(),
      totalCost: Number(form.totalCost),
      status: form.status,
      specialNotes: form.specialNotes.trim(),
    };

    if (editingBooking) {
      updateBooking(editingBooking.id, payload);
    } else {
      addBooking({
        booking: payload,
        advancePayment: Number(form.advancePayment) || 0,
        advanceMethod: form.advanceMethod,
        advanceRef: form.advanceRef.trim(),
      });
    }
    setFormModalOpen(false);
  };

  const handleInstallmentSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!detailBooking) return;
    const balance = getBookingRemainingBalance(detailBooking, db.payments);
    if (instAmount <= 0) {
      showToast('error', 'Enter a positive payment amount.');
      return;
    }
    if (instAmount > balance) {
      showToast('error', 'Exceeds balance', `Outstanding balance is ${formatCurrency(balance, currency)}.`);
      return;
    }
    addPayment({
      bookingId: detailBooking.id,
      customerId: detailBooking.customerId,
      customerName: detailBooking.customerName,
      paymentDate: getTodayISO(),
      amount: Number(instAmount),
      method: instMethod,
      transactionRef: instRef.trim() || `TXN-${Date.now().toString().slice(-6)}`,
      notes: instNotes.trim() || 'Installment received',
    });
    setInstAmount(0);
    setInstRef('');
    setInstNotes('');
  };

  const handleAddVendorExpense = (e: FormEvent) => {
    e.preventDefault();
    if (!detailBooking) return;
    const total = Number(vendorBillAmount) || 0;
    const paid = Math.min(total, Math.max(0, Number(vendorPaidAmount) || 0));
    if (!vendorName.trim() || total <= 0) {
      showToast('error', 'Vendor Name and positive Bill Amount are required.');
      return;
    }
    addExpense({
      expenseDate: getTodayISO(),
      category: vendorCategory,
      vendorName: vendorName.trim(),
      description: vendorDesc.trim() || `${vendorCategory} charge for ${detailBooking.id} (${detailBooking.destination})`,
      relatedBookingId: detailBooking.id,
      amount: total,
      paidAmount: paid,
      paymentMethod: vendorMethod,
      notes: '',
    });
    setVendorName('');
    setVendorDesc('');
    setVendorBillAmount(0);
    setVendorPaidAmount(0);
    setVendorFormOpen(false);
  };

  const handlePayVendorDue = (expenseId: string) => {
    const exp = db.expenses.find((e) => e.id === expenseId);
    if (!exp) return;
    const due = getExpenseDueAmount(exp);
    const amount = Number(payDueAmount) || 0;
    if (amount <= 0 || amount > due) {
      showToast(
        'error',
        'Invalid payment amount',
        `Enter between ${currency}1 and ${formatCurrency(due, currency)}.`
      );
      return;
    }
    const newPaid = getExpensePaidAmount(exp) + amount;
    const noteEntry = `Paid ${formatCurrency(amount, currency)} on ${formatDate(
      getTodayISO(),
      dateFormat
    )} via ${payDueMethod}`;
    updateExpense(exp.id, {
      paidAmount: newPaid,
      paymentMethod: payDueMethod,
      notes: exp.notes ? `${exp.notes} | ${noteEntry}` : noteEntry,
    });
    setPayingExpenseId(null);
    setPayDueAmount(0);
  };

  const editingPaidAmount = editingBooking ? getBookingPaidAmount(editingBooking.id, db.payments) : 0;

  const handleDownloadPdf = (booking: Booking) => {
    try {
      const pkg = db.packages.find((p) => p.id === booking.packageId);
      const filename = generateBookingVoucherPdf({
        booking,
        payments: db.payments,
        settings: db.settings,
        tourPackage: pkg,
      });
      showToast('success', 'PDF downloaded', `${filename} is ready to print.`);
    } catch (err) {
      showToast('error', 'PDF generation failed', err instanceof Error ? err.message : 'Unable to generate PDF.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, customer, destination..."
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-red-500/30"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
            >
              <option value="All">All Statuses</option>
              {BOOKING_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              value={destinationFilter}
              onChange={(e) => setDestinationFilter(e.target.value)}
              aria-label="Filter by destination"
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
            >
              <option value="All">All Destinations</option>
              {destinations.map((dest) => (
                <option key={dest} value={dest}>
                  {dest}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <span>From</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
              />
              <span>To</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Booking</span>
          </button>
        </div>
      </div>

      {filteredBookings.length === 0 ? (
        <EmptyState
          icon={<Calendar className="w-6 h-6" />}
          title="No matching bookings found"
          description="Try clearing your date or status filters, or create a new tour booking."
          actionLabel="Add New Booking"
          onAction={openCreateModal}
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden no-print">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <th className="py-3 px-4">Booking ID</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Destination &amp; Package</th>
                  <th className="py-3 px-4">Travel Dates</th>
                  <th className="py-3 px-4 text-right">Total Cost</th>
                  <th className="py-3 px-4 text-right">Paid</th>
                  <th className="py-3 px-4 text-right">Remaining</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filteredBookings.map((booking) => {
                  const paid = getBookingPaidAmount(booking.id, db.payments);
                  const remaining = getBookingRemainingBalance(booking, db.payments);
                  const alertInfo = getBookingDepartureAlertInfo(booking);

                  return (
                    <tr
                      key={booking.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <p className="font-mono text-xs font-semibold text-red-600 dark:text-red-400">
                          {booking.id}
                        </p>
                        <p className="text-[11px] font-mono text-slate-400">
                          {formatDate(booking.bookingDate, dateFormat)}
                        </p>
                      </td>
                      <td className="py-3 px-4 align-top">
                        <p className="font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {booking.customerName}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                          {booking.customerPhone}
                        </p>
                      </td>
                      <td className="py-3 px-4 align-top">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {booking.destination}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[210px]">
                          {booking.packageName}
                        </p>
                      </td>
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <p className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatDate(booking.travelStartDate, dateFormat)}
                        </p>
                        <p className="text-[11px] font-mono tabular-nums text-slate-400">
                          to {formatDate(booking.travelEndDate, dateFormat)} · {booking.adults}A
                          {booking.children > 0 ? `+${booking.children}C` : ''}
                        </p>
                        {alertInfo.isUpcoming48h && alertInfo.departureBadgeLabel && (
                          <span className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold rounded bg-red-100 text-red-800 border border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800">
                            <CalendarClock className="w-2.5 h-2.5" />
                            <span>{alertInfo.departureBadgeLabel}</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {formatCurrency(booking.totalCost, currency)}
                      </td>
                      <td className="py-3 px-4 align-top text-right font-mono text-xs tabular-nums text-green-600 dark:text-green-400 whitespace-nowrap">
                        {formatCurrency(paid, currency)}
                      </td>
                      <td
                        className={`py-3 px-4 align-top text-right font-mono text-xs tabular-nums whitespace-nowrap ${
                          remaining > 0 ? 'text-yellow-700 dark:text-yellow-400 font-semibold' : 'text-slate-400'
                        }`}
                      >
                        {formatCurrency(remaining, currency)}
                      </td>
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <StatusBadge status={booking.status} />
                      </td>
                      <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setWhatsappBooking(booking)}
                            title={
                              alertInfo.isUpcoming48h
                                ? 'Send <48h Alert WhatsApp Message'
                                : 'Open WhatsApp Alert / Message Composer'
                            }
                            className={`p-1.5 rounded-lg transition-colors ${
                              alertInfo.isUpcoming48h
                                ? 'text-red-600 bg-red-50 hover:bg-red-100 dark:text-red-400 dark:bg-red-950/50 dark:hover:bg-red-950'
                                : 'text-green-600 hover:bg-green-50 dark:text-green-400 dark:hover:bg-green-950/50'
                            }`}
                          >
                            <MessageCircle className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDetailBookingRef(booking);
                              setStatusDrawerOpen(false);
                              setInstAmount(getBookingRemainingBalance(booking, db.payments));
                            }}
                            title="View Details & Payments"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setVoucherBooking(booking)}
                            title="Print Booking Voucher"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-green-700 hover:bg-green-50 dark:hover:text-white dark:hover:bg-slate-800 transition-colors"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(booking)}
                            title="Edit Booking"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-yellow-700 hover:bg-yellow-50 dark:hover:bg-yellow-950/50 transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingBooking(booking)}
                            title="Delete Booking"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Booking Modal */}
      <Modal
        open={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={
          editingBooking
            ? `Edit Booking · ${editingBooking.id}`
            : nextBookingId
              ? `New Booking · ${nextBookingId}`
              : 'New Booking'
        }
        subtitle="Select customer & package to auto-populate defaults; remaining balance updates dynamically."
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleBookingSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Booking ID
              </label>
              <input
                type="text"
                value={editingBooking ? editingBooking.id : nextBookingId}
                placeholder="Select Booking Date to generate ID"
                disabled
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Booking Date *
              </label>
              <input
                type="date"
                required
                value={form.bookingDate}
                onChange={(e) => setForm((prev) => ({ ...prev, bookingDate: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Booking Status *
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value as BookingStatus }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              >
                {BOOKING_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Customer Details
              </label>
              <button
                type="button"
                onClick={() => setQuickAddOpen((v) => !v)}
                className="text-xs font-semibold text-red-600 dark:text-red-400 hover:underline"
              >
                {quickAddOpen ? 'Cancel Quick Add' : '+ Quick Add Customer'}
              </button>
            </div>

            {quickAddOpen && (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 p-3 rounded-lg bg-white dark:bg-slate-900 border border-yellow-300 dark:border-yellow-900">
                <input
                  type="text"
                  placeholder="Full Name *"
                  value={quickName}
                  onChange={(e) => setQuickName(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                <input
                  type="text"
                  placeholder="Phone *"
                  value={quickPhone}
                  onChange={(e) => setQuickPhone(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                <input
                  type="text"
                  placeholder="City"
                  value={quickCity}
                  onChange={(e) => setQuickCity(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                <button
                  type="button"
                  onClick={handleQuickAddCustomer}
                  className="px-3 py-1.5 text-xs font-semibold bg-green-600 text-white rounded-md hover:bg-green-700"
                >
                  Save &amp; Select
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  Select Customer
                </label>
                <select
                  value={form.customerId}
                  onChange={(e) => handleCustomerChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  <option value="">-- Custom / Walk-in --</option>
                  {db.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName} ({c.city})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  Customer Phone *
                </label>
                <input
                  type="text"
                  required
                  value={form.customerPhone}
                  onChange={(e) => setForm((prev) => ({ ...prev, customerPhone: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  Customer Email
                </label>
                <input
                  type="email"
                  value={form.customerEmail}
                  onChange={(e) => setForm((prev) => ({ ...prev, customerEmail: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Tour Package
              </label>
              <select
                value={form.packageId}
                onChange={(e) => handlePackageChange(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              >
                <option value="">Custom Tour Package</option>
                {db.packages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatCurrency(p.pricePerPerson, currency)}/pax)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Tour Destination *
              </label>
              <input
                type="text"
                required
                value={form.destination}
                onChange={(e) => setForm((prev) => ({ ...prev, destination: e.target.value }))}
                placeholder="e.g. Darjeeling, Gangtok, Dooars"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="col-span-1 sm:col-span-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Start Date *
              </label>
              <input
                type="date"
                required
                value={form.travelStartDate}
                onChange={(e) => setForm((prev) => ({ ...prev, travelStartDate: e.target.value }))}
                className="w-full px-2.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="col-span-1 sm:col-span-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                End Date *
              </label>
              <input
                type="date"
                required
                value={form.travelEndDate}
                onChange={(e) => setForm((prev) => ({ ...prev, travelEndDate: e.target.value }))}
                className="w-full px-2.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Adults
              </label>
              <input
                type="number"
                min={1}
                value={form.adults}
                onChange={(e) => setForm((prev) => ({ ...prev, adults: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Children
              </label>
              <input
                type="number"
                min={0}
                value={form.children}
                onChange={(e) => setForm((prev) => ({ ...prev, children: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Rooms
              </label>
              <input
                type="number"
                min={1}
                value={form.rooms}
                onChange={(e) => setForm((prev) => ({ ...prev, rooms: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Hotel Details
              </label>
              <input
                type="text"
                value={form.hotelDetails}
                onChange={(e) => setForm((prev) => ({ ...prev, hotelDetails: e.target.value }))}
                placeholder="Hotel name & room plan"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Vehicle Details
              </label>
              <input
                type="text"
                value={form.vehicleDetails}
                onChange={(e) => setForm((prev) => ({ ...prev, vehicleDetails: e.target.value }))}
                placeholder="e.g. Innova Crysta / Tempo Traveller"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Total Tour Cost ({currency}) *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={form.totalCost}
                  onChange={(e) => setForm((prev) => ({ ...prev, totalCost: Number(e.target.value) }))}
                  className="w-full px-3 py-2 text-sm font-mono font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              {editingBooking ? (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Paid So Far (from Payments)
                  </label>
                  <input
                    type="text"
                    disabled
                    value={formatCurrency(editingPaidAmount, currency)}
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-emerald-600 dark:text-emerald-400"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Initial Advance Payment ({currency})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={form.totalCost}
                    value={form.advancePayment}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, advancePayment: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Remaining Payment
                </label>
                <input
                  type="text"
                  disabled
                  value={formatCurrency(
                    Math.max(
                      0,
                      form.totalCost - (editingBooking ? editingPaidAmount : form.advancePayment || 0)
                    ),
                    currency
                  )}
                  className="w-full px-3 py-2 text-sm font-mono font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-amber-600 dark:text-amber-400"
                />
              </div>
            </div>

            {!editingBooking && form.advancePayment > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                    Advance Payment Method
                  </label>
                  <select
                    value={form.advanceMethod}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, advanceMethod: e.target.value as PaymentMethod }))
                    }
                    className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                    Transaction Reference
                  </label>
                  <input
                    type="text"
                    placeholder="UPI / NEFT / Cash Ref"
                    value={form.advanceRef}
                    onChange={(e) => setForm((prev) => ({ ...prev, advanceRef: e.target.value }))}
                    className="w-full px-3 py-1.5 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Special Notes
            </label>
            <textarea
              rows={2}
              value={form.specialNotes}
              onChange={(e) => setForm((prev) => ({ ...prev, specialNotes: e.target.value }))}
              placeholder="Meal preferences, pickup timings, permit remarks..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setFormModalOpen(false)}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors"
            >
              {editingBooking ? 'Save Changes' : 'Create Booking'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Booking Details Modal */}
      <Modal
        open={!!detailBooking && !formModalOpen && !voucherBooking && !receiptPayment}
        onClose={() => {
          setDetailBookingRef(null);
          setStatusDrawerOpen(false);
        }}
        title={detailBooking ? `Booking Details · ${detailBooking.id}` : ''}
        subtitle={
          detailBooking
            ? `${detailBooking.packageName} · Booked on ${formatDate(detailBooking.bookingDate, dateFormat)}`
            : ''
        }
        maxWidthClass="max-w-3xl"
      >
        {detailBooking &&
          (() => {
            const matchedPayments = db.payments
              .filter((p) => p.bookingId === detailBooking.id)
              .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
            const latestPayment = matchedPayments[0] || null;
            const paid = getBookingPaidAmount(detailBooking.id, db.payments);
            const remaining = getBookingRemainingBalance(detailBooking, db.payments);
            const cust = db.customers.find((c) => c.id === detailBooking.customerId);
            const phone =
              cust?.whatsapp?.trim() &&
              (!detailBooking.customerPhone?.trim() ||
                detailBooking.customerPhone.trim() === cust.phone.trim())
                ? cust.whatsapp.trim()
                : detailBooking.customerPhone?.trim() ||
                  cust?.whatsapp?.trim() ||
                  cust?.phone?.trim() ||
                  '';

            const waBookingUrl = buildWhatsAppUrl(
              phone,
              buildBookingWhatsAppMessage({
                booking: detailBooking,
                paidAmount: paid,
                remainingAmount: remaining,
                settings: db.settings,
              })
            );
            const waReceiptUrl = latestPayment
              ? buildWhatsAppUrl(
                  phone,
                  buildPaymentReceiptWhatsAppMessage({
                    booking: detailBooking,
                    payment: latestPayment,
                    totalPaid: paid,
                    remainingAmount: remaining,
                    settings: db.settings,
                  })
                )
              : null;

            const linkedExpenses = db.expenses.filter(
              (e) => e.relatedBookingId === detailBooking.id
            );
            const totalVendorBilled = linkedExpenses.reduce((sum, e) => sum + e.amount, 0);
            const totalVendorPaid = linkedExpenses.reduce(
              (sum, e) => sum + getExpensePaidAmount(e),
              0
            );
            const totalVendorDue = linkedExpenses.reduce((sum, e) => sum + getExpenseDueAmount(e), 0);

            return (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-3">
                    <StatusBadge status={detailBooking.status} />
                    <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" /> {detailBooking.destination}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" /> {detailBooking.adults} Adults,{' '}
                      {detailBooking.children} Children · {detailBooking.rooms} Room(s)
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {waBookingUrl ? (
                      <a
                        href={waBookingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          showToast(
                            'success',
                            'Opening WhatsApp',
                            `Pre-filled booking message prepared for ${detailBooking.customerName}.`
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-green-600 text-white hover:bg-green-700 transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Send WhatsApp Message</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          showToast(
                            'error',
                            'Valid phone number required',
                            'Add a valid customer phone number to send a WhatsApp message.'
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-green-600/70 text-white hover:bg-green-700 transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Send WhatsApp Message</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDownloadPdf(detailBooking)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download PDF</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setVoucherBooking(detailBooking)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-yellow-500 bg-yellow-50 text-yellow-900 hover:bg-yellow-100 dark:border-yellow-600 dark:bg-yellow-950/40 dark:text-yellow-300 dark:hover:bg-yellow-950/60 transition-colors"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print Voucher</span>
                    </button>
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/70 bg-gradient-to-r from-emerald-50/80 via-white to-amber-50/70 dark:from-emerald-950/30 dark:via-slate-900 dark:to-amber-950/20 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-md bg-emerald-600 text-white flex items-center justify-center">
                        <Zap className="w-3.5 h-3.5" />
                      </span>
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          Quick Actions
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          One-click workflow triggers for {detailBooking.id}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={detailBooking.status} />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    <button
                      type="button"
                      disabled={detailBooking.status === 'Completed'}
                      onClick={() => {
                        updateBooking(detailBooking.id, { status: 'Completed' });
                        setStatusDrawerOpen(false);
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                        detailBooking.status === 'Completed'
                          ? 'bg-emerald-100 border-emerald-200 text-emerald-700 dark:bg-emerald-950/50 dark:border-emerald-800 dark:text-emerald-300 cursor-default'
                          : 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {detailBooking.status === 'Completed' ? 'Completed' : 'Mark as Completed'}
                      </span>
                    </button>

                    {latestPayment && waReceiptUrl ? (
                      <a
                        href={waReceiptUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          showToast(
                            'success',
                            'Opening WhatsApp Receipt',
                            `Payment receipt ${latestPayment.id} prepared for ${detailBooking.customerName}.`
                          )
                        }
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-green-600 bg-white dark:bg-slate-900 text-green-700 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-950/40 transition-colors"
                      >
                        <Receipt className="w-3.5 h-3.5 shrink-0" />
                        <span>Send Payment Receipt</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (latestPayment) {
                            setReceiptPayment(latestPayment);
                            showToast(
                              'info',
                              'Phone number missing for WhatsApp',
                              'Opened printable payment receipt instead.'
                            );
                          } else {
                            showToast(
                              'info',
                              'No payments recorded yet',
                              'Record a customer payment below first to send a payment receipt.'
                            );
                          }
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-green-600/70 bg-white dark:bg-slate-900 text-green-700 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-950/40 transition-colors"
                      >
                        <Receipt className="w-3.5 h-3.5 shrink-0" />
                        <span>Send Payment Receipt</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setStatusDrawerOpen((v) => !v)}
                      className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                        statusDrawerOpen
                          ? 'bg-amber-500 border-amber-500 text-white'
                          : 'bg-white dark:bg-slate-900 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                      <span>Edit Booking Status</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setWhatsappBooking(detailBooking)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/70 transition-colors"
                    >
                      <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                      <span>&lt;48h Alert WhatsApp</span>
                    </button>
                  </div>

                  {statusDrawerOpen && (
                    <div className="pt-2.5 border-t border-emerald-200/70 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                        Select new status:
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {BOOKING_STATUSES.map((st) => {
                          const isCurr = detailBooking.status === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              disabled={isCurr}
                              onClick={() => {
                                updateBooking(detailBooking.id, { status: st });
                                setStatusDrawerOpen(false);
                              }}
                              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors ${
                                isCurr
                                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 cursor-default'
                                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-red-500 hover:text-red-600'
                              }`}
                            >
                              {st}
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => openEditModal(detailBooking)}
                          className="ml-1 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Full Edit</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Customer & Itinerary info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 space-y-1">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Customer</p>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      {detailBooking.customerName}
                    </p>
                    <p className="text-xs font-mono text-slate-600 dark:text-slate-300">
                      {detailBooking.customerPhone}
                    </p>
                    {detailBooking.customerEmail && (
                      <p className="text-xs text-slate-500">{detailBooking.customerEmail}</p>
                    )}
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 space-y-1">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Itinerary Logistics
                    </p>
                    <p className="text-xs font-mono text-slate-700 dark:text-slate-200">
                      Travel: {formatDate(detailBooking.travelStartDate, dateFormat)} to{' '}
                      {formatDate(detailBooking.travelEndDate, dateFormat)}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Hotel: {detailBooking.hotelDetails || '—'}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Vehicle: {detailBooking.vehicleDetails || '—'}
                    </p>
                  </div>
                </div>

                {detailBooking.specialNotes && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900 px-3.5 py-2.5 rounded-lg">
                    <strong>Notes:</strong> {detailBooking.specialNotes}
                  </p>
                )}

                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Total Cost</p>
                    <p className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                      {formatCurrency(detailBooking.totalCost, currency)}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg border border-stone-200 dark:border-slate-800">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Total Received</p>
                    <p className="text-base font-bold font-mono tabular-nums text-green-600 dark:text-green-400 mt-0.5">
                      {formatCurrency(paid, currency)}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg border border-stone-200 dark:border-slate-800">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Remaining Balance</p>
                    <p className="text-base font-bold font-mono tabular-nums text-yellow-700 dark:text-yellow-400 mt-0.5">
                      {formatCurrency(remaining, currency)}
                    </p>
                  </div>
                </div>

                {/* Customer Payments */}
                <div>
                  <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                    Payments Recorded ({matchedPayments.length})
                  </h4>
                  {matchedPayments.length === 0 ? (
                    <p className="text-xs text-slate-400 py-2">
                      No payments recorded for this booking yet.
                    </p>
                  ) : (
                    <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500">
                          <tr>
                            <th className="py-2 px-3">Payment ID</th>
                            <th className="py-2 px-3">Date</th>
                            <th className="py-2 px-3">Method</th>
                            <th className="py-2 px-3">Reference</th>
                            <th className="py-2 px-3 text-right">Amount</th>
                            <th className="py-2 px-3 text-right">Receipt</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {matchedPayments.map((p) => (
                            <tr key={p.id}>
                              <td className="py-2 px-3 font-mono font-medium">{p.id}</td>
                              <td className="py-2 px-3 font-mono">
                                {formatDate(p.paymentDate, dateFormat)}
                              </td>
                              <td className="py-2 px-3">{p.method}</td>
                              <td className="py-2 px-3 font-mono text-slate-500">
                                {p.transactionRef}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-semibold text-green-600 dark:text-green-400">
                                {formatCurrency(p.amount, currency)}
                              </td>
                              <td className="py-2 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => setReceiptPayment(p)}
                                  title={`Print Receipt ${p.id}`}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                  <Receipt className="w-3 h-3" />
                                  <span>Receipt</span>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {remaining > 0 && detailBooking.status !== 'Cancelled' && (
                  <form
                    onSubmit={handleInstallmentSubmit}
                    className="p-3.5 rounded-xl bg-yellow-50/70 dark:bg-yellow-950/30 border border-yellow-200 dark:border-yellow-900 space-y-2.5"
                  >
                    <p className="text-xs font-semibold text-red-800 dark:text-yellow-300 flex items-center gap-1.5">
                      <IndianRupee className="w-3.5 h-3.5" /> Record Additional Customer Payment
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                      <input
                        type="number"
                        min={1}
                        max={remaining}
                        value={instAmount || ''}
                        onChange={(e) => setInstAmount(Number(e.target.value))}
                        placeholder={`Amount (max ${remaining})`}
                        className="px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                      <select
                        value={instMethod}
                        onChange={(e) => setInstMethod(e.target.value as PaymentMethod)}
                        className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        {PAYMENT_METHODS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={instRef}
                        onChange={(e) => setInstRef(e.target.value)}
                        placeholder="Txn Ref"
                        className="px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 text-xs font-semibold bg-green-600 text-white rounded-lg hover:bg-green-700"
                      >
                        Add Payment
                      </button>
                    </div>
                  </form>
                )}

                {/* Hotel, Car & Vendor Payments */}
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        Hotel, Car &amp; Vendor Payments ({linkedExpenses.length})
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Track vendor bills, paid amounts, and due payments for {detailBooking.id}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setVendorFormOpen((v) => !v);
                        if (!vendorFormOpen) {
                          setVendorCategory('Hotel');
                          setVendorName(detailBooking.hotelDetails || '');
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{vendorFormOpen ? 'Close Form' : 'Add Hotel / Car Cost'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5 text-xs">
                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                      <span className="text-slate-500">Vendor Billed</span>
                      <p className="font-mono font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                        {formatCurrency(totalVendorBilled, currency)}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-green-50/60 dark:bg-green-950/20 border border-green-200 dark:border-green-900">
                      <span className="text-green-700 dark:text-green-400">Paid to Vendors</span>
                      <p className="font-mono font-bold text-green-700 dark:text-green-400 mt-0.5">
                        {formatCurrency(totalVendorPaid, currency)}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-yellow-50/70 dark:bg-yellow-950/20 border border-yellow-200 dark:border-yellow-900">
                      <span className="text-yellow-800 dark:text-yellow-400">Vendor Due</span>
                      <p
                        className={`font-mono font-bold mt-0.5 ${
                          totalVendorDue > 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-500'
                        }`}
                      >
                        {formatCurrency(totalVendorDue, currency)}
                      </p>
                    </div>
                  </div>

                  {vendorFormOpen && (
                    <form
                      onSubmit={handleAddVendorExpense}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <select
                          value={vendorCategory}
                          onChange={(e) => {
                            const cat = e.target.value as ExpenseCategory;
                            setVendorCategory(cat);
                            if (cat === 'Hotel' && !vendorName) {
                              setVendorName(detailBooking.hotelDetails || '');
                            } else if (cat === 'Vehicle' && !vendorName) {
                              setVendorName(detailBooking.vehicleDetails || '');
                            }
                          }}
                          className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        >
                          {BOOKING_EXPENSE_CATEGORIES.map((c) => (
                            <option key={c.value} value={c.value}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          required
                          value={vendorName}
                          onChange={(e) => setVendorName(e.target.value)}
                          placeholder="Hotel / Car Vendor Name *"
                          className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 sm:col-span-2"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                        <input
                          type="text"
                          value={vendorDesc}
                          onChange={(e) => setVendorDesc(e.target.value)}
                          placeholder="Details (rooms / days)"
                          className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                        <input
                          type="number"
                          min={1}
                          required
                          value={vendorBillAmount || ''}
                          onChange={(e) => setVendorBillAmount(Number(e.target.value) || 0)}
                          placeholder={`Total Bill (${currency}) *`}
                          className="px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                        <input
                          type="number"
                          min={0}
                          max={vendorBillAmount || undefined}
                          value={vendorPaidAmount}
                          onChange={(e) => setVendorPaidAmount(Number(e.target.value) || 0)}
                          placeholder={`Paid Now (${currency})`}
                          className="px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                        <select
                          value={vendorMethod}
                          onChange={(e) => setVendorMethod(e.target.value as PaymentMethod)}
                          className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        >
                          {PAYMENT_METHODS.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono text-red-600 dark:text-red-400 font-semibold">
                          Due Payment:{' '}
                          {formatCurrency(
                            Math.max(
                              0,
                              (Number(vendorBillAmount) || 0) -
                                Math.min(Number(vendorBillAmount) || 0, Math.max(0, Number(vendorPaidAmount) || 0))
                            ),
                            currency
                          )}
                        </span>
                        <button
                          type="submit"
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-green-600 text-white hover:bg-green-700"
                        >
                          Save Vendor Cost
                        </button>
                      </div>
                    </form>
                  )}

                  {linkedExpenses.length === 0 ? (
                    <p className="text-xs text-slate-400 py-1">
                      No Hotel, Car, or vendor costs logged for this Booking ID yet.
                    </p>
                  ) : (
                    <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500">
                          <tr>
                            <th className="py-2 px-3">Category</th>
                            <th className="py-2 px-3">Vendor</th>
                            <th className="py-2 px-3 text-right">Bill</th>
                            <th className="py-2 px-3 text-right">Paid</th>
                            <th className="py-2 px-3 text-right">Due</th>
                            <th className="py-2 px-3">Status</th>
                            <th className="py-2 px-3 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {linkedExpenses.map((exp) => {
                            const expPaid = getExpensePaidAmount(exp);
                            const expDue = getExpenseDueAmount(exp);
                            const expStatus = getExpenseSettlementStatus(exp);
                            return (
                              <Fragment key={exp.id}>
                                <tr>
                                  <td className="py-2 px-3 font-medium">
                                    {exp.category === 'Vehicle' ? 'Vehicle / Car' : exp.category}
                                  </td>
                                  <td className="py-2 px-3">{exp.vendorName}</td>
                                  <td className="py-2 px-3 text-right font-mono">
                                    {formatCurrency(exp.amount, currency)}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono text-green-600 dark:text-green-400">
                                    {formatCurrency(expPaid, currency)}
                                  </td>
                                  <td
                                    className={`py-2 px-3 text-right font-mono font-semibold ${
                                      expDue > 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-400'
                                    }`}
                                  >
                                    {formatCurrency(expDue, currency)}
                                  </td>
                                  <td className="py-2 px-3">
                                    <span
                                      className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                        expStatus === 'Paid'
                                          ? 'bg-green-100 text-green-800 dark:bg-green-950/60 dark:text-green-300'
                                          : expStatus === 'Partial'
                                            ? 'bg-yellow-100 text-yellow-900 dark:bg-yellow-950/60 dark:text-yellow-300'
                                            : 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                                      }`}
                                    >
                                      {expStatus}
                                    </span>
                                  </td>
                                  <td className="py-2 px-3 text-right">
                                    {expDue > 0 ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setPayingExpenseId(payingExpenseId === exp.id ? null : exp.id);
                                          setPayDueAmount(expDue);
                                          setPayDueMethod(exp.paymentMethod);
                                        }}
                                        className="px-2 py-0.5 text-[11px] font-semibold rounded bg-green-600 text-white hover:bg-green-700"
                                      >
                                        Pay Due
                                      </button>
                                    ) : (
                                      <span className="text-[11px] text-slate-400">Settled</span>
                                    )}
                                  </td>
                                </tr>
                                {payingExpenseId === exp.id && expDue > 0 && (
                                  <tr className="bg-green-50/60 dark:bg-green-950/20">
                                    <td colSpan={7} className="px-3 py-2">
                                      <div className="flex flex-wrap items-center justify-end gap-2">
                                        <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                          Pay {exp.vendorName}:
                                        </span>
                                        <input
                                          type="number"
                                          min={1}
                                          max={expDue}
                                          value={payDueAmount || ''}
                                          onChange={(e) => setPayDueAmount(Number(e.target.value) || 0)}
                                          className="w-28 px-2 py-1 text-xs font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                                        />
                                        <select
                                          value={payDueMethod}
                                          onChange={(e) =>
                                            setPayDueMethod(e.target.value as PaymentMethod)
                                          }
                                          className="px-2 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                                        >
                                          {PAYMENT_METHODS.map((m) => (
                                            <option key={m} value={m}>
                                              {m}
                                            </option>
                                          ))}
                                        </select>
                                        <button
                                          type="button"
                                          onClick={() => handlePayVendorDue(exp.id)}
                                          className="px-2.5 py-1 text-xs font-semibold rounded bg-green-600 text-white hover:bg-green-700"
                                        >
                                          Confirm
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
      </Modal>

      {/* Printable Booking Voucher */}
      {voucherBooking && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white text-slate-900 w-full max-w-2xl rounded-xl shadow-2xl p-8 print:shadow-none print:rounded-none">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">{db.settings.agencyName}</h2>
                <p className="text-xs text-slate-500 mt-0.5">{db.settings.address}</p>
                <p className="text-xs text-slate-500">
                  Phone: {db.settings.phone} · Email: {db.settings.email}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold text-red-700">TOUR BOOKING VOUCHER</p>
                <p className="text-sm font-mono font-bold mt-0.5">{voucherBooking.id}</p>
                <p className="text-xs font-mono text-slate-500">
                  Date: {formatDate(voucherBooking.bookingDate, dateFormat)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6 py-5 text-sm border-b border-slate-200">
              <div>
                <p className="text-xs font-semibold text-slate-500">GUEST DETAILS</p>
                <p className="font-semibold mt-1">{voucherBooking.customerName}</p>
                <p className="text-xs font-mono text-slate-600">{voucherBooking.customerPhone}</p>
                <p className="text-xs text-slate-600">{voucherBooking.customerEmail}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">TOUR SUMMARY</p>
                <p className="font-semibold mt-1">{voucherBooking.packageName}</p>
                <p className="text-xs text-slate-600">Destination: {voucherBooking.destination}</p>
                <p className="text-xs font-mono text-slate-600">
                  {formatDate(voucherBooking.travelStartDate, dateFormat)} to{' '}
                  {formatDate(voucherBooking.travelEndDate, dateFormat)}
                </p>
              </div>
            </div>

            <div className="py-4 space-y-2 text-xs border-b border-slate-200">
              <p>
                <strong>Travellers &amp; Rooms:</strong> {voucherBooking.adults} Adults,{' '}
                {voucherBooking.children} Children · {voucherBooking.rooms} Room(s)
              </p>
              <p>
                <strong>Hotel Allocation:</strong> {voucherBooking.hotelDetails || 'As per itinerary'}
              </p>
              <p>
                <strong>Vehicle Allocation:</strong> {voucherBooking.vehicleDetails || 'Private transfer'}
              </p>
              {voucherBooking.specialNotes && (
                <p>
                  <strong>Special Notes:</strong> {voucherBooking.specialNotes}
                </p>
              )}
            </div>

            <div className="py-4 flex justify-end">
              <div className="w-64 space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Package Cost</span>
                  <span className="font-mono font-semibold">
                    {formatCurrency(voucherBooking.totalCost, currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Paid</span>
                  <span className="font-mono text-green-700 font-semibold">
                    {formatCurrency(getBookingPaidAmount(voucherBooking.id, db.payments), currency)}
                  </span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-slate-200 font-bold">
                  <span>Balance Due</span>
                  <span className="font-mono text-yellow-700">
                    {formatCurrency(getBookingRemainingBalance(voucherBooking, db.payments), currency)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 no-print">
              <button
                type="button"
                onClick={() => setVoucherBooking(null)}
                className="px-4 py-2 text-sm rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handleDownloadPdf(voucherBooking)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg border border-green-600 text-green-700 hover:bg-green-50"
              >
                <Download className="w-4 h-4" />
                <span>Download PDF</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700"
              >
                <Printer className="w-4 h-4" />
                <span>Print Voucher</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Payment Receipt Modal */}
      {receiptPayment &&
        (() => {
          const booking = db.bookings.find((b) => b.id === receiptPayment.bookingId);
          const cumulativePaid = booking
            ? getBookingPaidAmount(booking.id, db.payments)
            : receiptPayment.amount;
          const remaining = booking ? getBookingRemainingBalance(booking, db.payments) : 0;

          return (
            <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
              <div className="bg-white text-slate-900 w-full max-w-2xl rounded-xl shadow-2xl p-8 print:shadow-none print:rounded-none">
                <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
                  <div className="flex items-center gap-3">
                    {db.settings.agencyLogoUrl ? (
                      <img
                        src={db.settings.agencyLogoUrl}
                        alt={db.settings.agencyName}
                        className="w-12 h-12 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-red-700 text-yellow-300 flex items-center justify-center">
                        <Plane className="w-6 h-6" />
                      </div>
                    )}
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">{db.settings.agencyName}</h2>
                      <p className="text-xs text-slate-600">{db.settings.address}</p>
                      <p className="text-xs text-slate-600">
                        {db.settings.phone} · {db.settings.email}
                        {db.settings.gstNumber ? ` · GSTIN: ${db.settings.gstNumber}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold tracking-wider text-red-700">PAYMENT RECEIPT</p>
                    <p className="text-base font-mono font-bold mt-0.5">{receiptPayment.id}</p>
                    <p className="text-xs font-mono text-slate-500">
                      Date: {formatDate(receiptPayment.paymentDate, dateFormat)}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6 py-5 text-sm border-b border-slate-200">
                  <div>
                    <p className="text-xs font-semibold text-slate-500">RECEIVED FROM</p>
                    <p className="font-bold text-base mt-1">{receiptPayment.customerName}</p>
                    {booking && (
                      <p className="text-xs font-mono text-slate-600">{booking.customerPhone}</p>
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-500">BOOKING REFERENCE</p>
                    <p className="font-mono font-semibold mt-1">{receiptPayment.bookingId}</p>
                    {booking && (
                      <p className="text-xs text-slate-600">
                        {booking.packageName} ({booking.destination})
                      </p>
                    )}
                  </div>
                </div>

                <div className="py-5 border-b border-slate-200 space-y-3">
                  <div className="flex items-center justify-between bg-slate-50 p-4 rounded-lg border border-slate-200">
                    <div>
                      <p className="text-xs text-slate-500">Amount Received</p>
                      <p className="text-xs text-slate-700 mt-0.5 italic">
                        {amountToWordsIndian(receiptPayment.amount)}
                      </p>
                    </div>
                    <p className="text-2xl font-bold font-mono tabular-nums text-green-700">
                      {formatCurrency(receiptPayment.amount, currency, true)}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <p>
                      <strong>Payment Method:</strong> {receiptPayment.method}
                    </p>
                    <p>
                      <strong>Transaction Ref:</strong>{' '}
                      <span className="font-mono">{receiptPayment.transactionRef}</span>
                    </p>
                    {receiptPayment.notes && (
                      <p className="col-span-2">
                        <strong>Remarks:</strong> {receiptPayment.notes}
                      </p>
                    )}
                  </div>
                </div>

                {booking && (
                  <div className="py-4 flex justify-between items-center text-xs text-slate-600">
                    <span>Total Tour Value: {formatCurrency(booking.totalCost, currency)}</span>
                    <span>Cumulative Paid: {formatCurrency(cumulativePaid, currency)}</span>
                    <span className="font-semibold text-slate-900">
                      Balance Remaining: {formatCurrency(remaining, currency)}
                    </span>
                  </div>
                )}

                <div className="pt-8 flex items-end justify-between text-xs text-slate-500">
                  <p>Computer-generated receipt · Valid without physical stamp.</p>
                  <div className="text-right">
                    <div className="w-40 border-t border-slate-400 pt-1 font-semibold text-slate-700">
                      Authorized Signatory
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-slate-200 no-print">
                  <button
                    type="button"
                    onClick={() => setReceiptPayment(null)}
                    className="px-4 py-2 text-sm rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print Receipt</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

      <WhatsAppAlertModal booking={whatsappBooking} onClose={() => setWhatsappBooking(null)} />

      <ConfirmDialog
        open={!!deletingBooking}
        onClose={() => setDeletingBooking(null)}
        onConfirm={() => {
          if (deletingBooking) deleteBooking(deletingBooking.id);
        }}
        title="Delete Booking"
        message={
          deletingBooking
            ? `Are you sure you want to delete booking ${deletingBooking.id} (${deletingBooking.customerName})? Any payments linked exclusively to this booking will also be removed so revenue calculations stay accurate.`
            : ''
        }
      />
    </div>
  );
}
