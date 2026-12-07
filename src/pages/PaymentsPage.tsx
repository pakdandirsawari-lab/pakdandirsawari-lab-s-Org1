import { useMemo, useState, type FormEvent } from 'react';
import { IndianRupee, Pencil, Plane, Plus, Printer, Search, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { useApp } from '../context/AppContext';
import type { Payment, PaymentMethod } from '../types';
import { getBookingPaidAmount, getBookingRemainingBalance } from '../utils/calculations';
import {
  amountToWordsIndian,
  formatCurrency,
  formatDate,
  generateSequentialId,
  getTodayISO,
} from '../utils/formatters';

const PAYMENT_METHODS: PaymentMethod[] = ['UPI', 'Bank Transfer', 'Cash', 'Card', 'Other'];

export function PaymentsPage() {
  const { db, addPayment, updatePayment, deletePayment, showToast } = useApp();
  const currency = db.settings.currencySymbol;
  const dateFormat = db.settings.dateFormat;

  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState<string>('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);
  const [deletingPayment, setDeletingPayment] = useState<Payment | null>(null);

  const nextPaymentId = useMemo(
    () => generateSequentialId('PAY-', db.payments.map((p) => p.id), 3),
    [db.payments]
  );

  const activeBookings = useMemo(
    () => db.bookings.filter((b) => b.status !== 'Cancelled'),
    [db.bookings]
  );

  const [form, setForm] = useState({
    bookingId: activeBookings[0]?.id || '',
    paymentDate: getTodayISO(),
    amount: 0,
    method: 'UPI' as PaymentMethod,
    transactionRef: '',
    notes: '',
  });

  const selectedBooking = db.bookings.find((b) => b.id === form.bookingId);

  const maxPayable = useMemo(() => {
    if (!selectedBooking) return 0;
    const paidExcludingCurrent = db.payments
      .filter((p) => p.bookingId === selectedBooking.id && p.id !== editingPayment?.id)
      .reduce((sum, p) => sum + p.amount, 0);
    return Math.max(0, selectedBooking.totalCost - paidExcludingCurrent);
  }, [selectedBooking, db.payments, editingPayment]);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.payments
      .filter((p) => {
        if (methodFilter !== 'All' && p.method !== methodFilter) return false;
        if (dateFrom && p.paymentDate < dateFrom) return false;
        if (dateTo && p.paymentDate > dateTo) return false;
        if (
          q &&
          !`${p.id} ${p.bookingId} ${p.customerName} ${p.transactionRef} ${p.notes}`
            .toLowerCase()
            .includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
  }, [db.payments, search, methodFilter, dateFrom, dateTo]);

  const filteredTotal = useMemo(
    () => filteredPayments.reduce((sum, p) => sum + p.amount, 0),
    [filteredPayments]
  );

  const openCreateModal = () => {
    setEditingPayment(null);
    const defaultBooking =
      activeBookings.find((b) => getBookingRemainingBalance(b, db.payments) > 0) || activeBookings[0];
    const defaultRemaining = defaultBooking ? getBookingRemainingBalance(defaultBooking, db.payments) : 0;
    setForm({
      bookingId: defaultBooking?.id || '',
      paymentDate: getTodayISO(),
      amount: defaultRemaining,
      method: 'UPI',
      transactionRef: '',
      notes: '',
    });
    setFormOpen(true);
  };

  const openEditModal = (payment: Payment) => {
    setEditingPayment(payment);
    setForm({
      bookingId: payment.bookingId,
      paymentDate: payment.paymentDate,
      amount: payment.amount,
      method: payment.method,
      transactionRef: payment.transactionRef,
      notes: payment.notes,
    });
    setFormOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedBooking) {
      showToast('error', 'Select a valid booking');
      return;
    }
    if (form.amount <= 0) {
      showToast('error', 'Amount must be greater than zero');
      return;
    }
    if (form.amount > maxPayable) {
      showToast(
        'error',
        'Overpayment blocked',
        `Maximum remaining balance for ${selectedBooking.id} is ${formatCurrency(maxPayable, currency)}.`
      );
      return;
    }

    const payload = {
      bookingId: selectedBooking.id,
      customerId: selectedBooking.customerId,
      customerName: selectedBooking.customerName,
      paymentDate: form.paymentDate,
      amount: Number(form.amount),
      method: form.method,
      transactionRef: form.transactionRef.trim() || `REF-${Date.now().toString().slice(-6)}`,
      notes: form.notes.trim(),
    };

    if (editingPayment) {
      updatePayment(editingPayment.id, payload);
    } else {
      addPayment(payload);
    }
    setFormOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 no-print">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 border-t-2 border-t-green-600 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Filtered Collections</p>
          <p className="text-xl font-bold font-mono tabular-nums text-green-600 dark:text-green-400 mt-1">
            {formatCurrency(filteredTotal, currency)}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 border-t-2 border-t-red-600 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Payment Transactions</p>
          <p className="text-xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400 mt-1">
            {filteredPayments.length}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 border-t-2 border-t-yellow-500 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Outstanding Receivables</p>
          <p className="text-xl font-bold font-mono tabular-nums text-yellow-700 dark:text-yellow-400 mt-1">
            {formatCurrency(
              activeBookings.reduce((sum, b) => sum + getBookingRemainingBalance(b, db.payments), 0),
              currency
            )}
          </p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative flex-1 min-w-[210px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, booking, customer, ref..."
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>

            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              aria-label="Filter by payment method"
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="All">All Methods</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <span>From</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
              <span>To</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Record Payment</span>
          </button>
        </div>
      </div>

      {filteredPayments.length === 0 ? (
        <EmptyState
          icon={<IndianRupee className="w-6 h-6" />}
          title="No payments found"
          description="Record customer tour advances or installments to track agency revenue."
          actionLabel="Record Payment"
          onAction={openCreateModal}
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden no-print">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <th className="py-3 px-4">Payment ID</th>
                  <th className="py-3 px-4">Booking ID</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Method &amp; Ref</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filteredPayments.map((payment) => (
                  <tr
                    key={payment.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-red-600 dark:text-red-400 whitespace-nowrap">
                      {payment.id}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {payment.bookingId}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {payment.customerName}
                      </p>
                      {payment.notes && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[220px]">
                          {payment.notes}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {formatDate(payment.paymentDate, dateFormat)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                        {payment.method}
                      </p>
                      <p className="text-[11px] font-mono text-slate-400">{payment.transactionRef}</p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-sm font-semibold tabular-nums text-green-600 dark:text-green-400 whitespace-nowrap">
                      {formatCurrency(payment.amount, currency)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setReceiptPayment(payment)}
                          title="Print Payment Receipt"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-green-600 hover:bg-green-50 dark:hover:text-green-400 dark:hover:bg-green-950/50"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(payment)}
                          title="Edit Payment"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-yellow-700 hover:bg-yellow-50 dark:hover:bg-yellow-950/50"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingPayment(payment)}
                          title="Delete Payment"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Record / Edit Payment Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingPayment ? `Edit Payment · ${editingPayment.id}` : `Record Payment · ${nextPaymentId}`}
        subtitle="Automatically recalculates booking paid amount and outstanding balance."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Select Booking *
            </label>
            <select
              required
              value={form.bookingId}
              onChange={(e) => {
                const chosen = db.bookings.find((b) => b.id === e.target.value);
                const rem = chosen ? getBookingRemainingBalance(chosen, db.payments) : 0;
                setForm((prev) => ({
                  ...prev,
                  bookingId: e.target.value,
                  amount: editingPayment ? prev.amount : rem,
                }));
              }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              {activeBookings.map((b) => {
                const rem = getBookingRemainingBalance(b, db.payments);
                return (
                  <option key={b.id} value={b.id}>
                    {b.id} · {b.customerName} ({b.destination}) — Bal: {formatCurrency(rem, currency)}
                  </option>
                );
              })}
            </select>
          </div>

          {selectedBooking && (
            <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs">
              <div>
                <span className="text-slate-500">Booking Total</span>
                <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {formatCurrency(selectedBooking.totalCost, currency)}
                </p>
              </div>
              <div>
                <span className="text-slate-500">Already Paid</span>
                <p className="font-mono font-semibold text-green-600 dark:text-green-400">
                  {formatCurrency(getBookingPaidAmount(selectedBooking.id, db.payments), currency)}
                </p>
              </div>
              <div>
                <span className="text-slate-500">Max Payable Now</span>
                <p className="font-mono font-semibold text-yellow-700 dark:text-yellow-400">
                  {formatCurrency(maxPayable, currency)}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Payment Date *
              </label>
              <input
                type="date"
                required
                value={form.paymentDate}
                onChange={(e) => setForm((prev) => ({ ...prev, paymentDate: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Amount ({currency}) *
              </label>
              <input
                type="number"
                min={1}
                max={maxPayable > 0 ? maxPayable : undefined}
                required
                value={form.amount || ''}
                onChange={(e) => setForm((prev) => ({ ...prev, amount: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm font-mono font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Payment Method *
              </label>
              <select
                value={form.method}
                onChange={(e) => setForm((prev) => ({ ...prev, method: e.target.value as PaymentMethod }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Transaction Reference
              </label>
              <input
                type="text"
                value={form.transactionRef}
                onChange={(e) => setForm((prev) => ({ ...prev, transactionRef: e.target.value }))}
                placeholder="UPI ID / NEFT / UTR / Receipt #"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Payment Notes
              </label>
              <input
                type="text"
                value={form.notes}
                onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
                placeholder="Advance, second installment, final settlement..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700"
            >
              {editingPayment ? 'Save Payment' : 'Record Payment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Printable Payment Receipt */}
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

      <ConfirmDialog
        open={!!deletingPayment}
        onClose={() => setDeletingPayment(null)}
        onConfirm={() => {
          if (deletingPayment) deletePayment(deletingPayment.id);
        }}
        title="Delete Payment"
        message={
          deletingPayment
            ? `Delete payment ${deletingPayment.id} (${formatCurrency(deletingPayment.amount, currency)})? This will increase the outstanding balance on booking ${deletingPayment.bookingId} and update Total Revenue.`
            : ''
        }
      />
    </div>
  );
}
