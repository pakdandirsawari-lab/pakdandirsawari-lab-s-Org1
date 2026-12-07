import { useMemo, useState, type FormEvent } from 'react';
import { IndianRupee, Pencil, Plus, Receipt, Search, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { useApp } from '../context/AppContext';
import type { Expense, ExpenseCategory, PaymentMethod } from '../types';
import {
  getExpenseDueAmount,
  getExpensePaidAmount,
  getExpenseSettlementStatus,
} from '../utils/calculations';
import {
  formatCurrency,
  formatDate,
  formatMonthLabel,
  generateSequentialId,
  getTodayISO,
} from '../utils/formatters';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Hotel',
  'Vehicle',
  'Food',
  'Driver',
  'Guide',
  'Permit',
  'Marketing',
  'Office Rent',
  'Staff Salary',
  'Other',
];

const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  Hotel: 'Hotel',
  Vehicle: 'Vehicle / Car',
  Food: 'Food',
  Driver: 'Driver',
  Guide: 'Guide',
  Permit: 'Permit',
  Marketing: 'Marketing',
  'Office Rent': 'Office Rent',
  'Staff Salary': 'Staff Salary',
  Other: 'Other',
};

const PAYMENT_METHODS: PaymentMethod[] = ['Bank Transfer', 'UPI', 'Cash', 'Card', 'Other'];

export function ExpensesPage() {
  const { db, addExpense, updateExpense, deleteExpense, showToast } = useApp();
  const currency = db.settings.currencySymbol;
  const dateFormat = db.settings.dateFormat;

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [bookingFilter, setBookingFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [monthFilter, setMonthFilter] = useState<string>('All');

  const [formOpen, setFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [deletingExpense, setDeletingExpense] = useState<Expense | null>(null);

  const [payDueTarget, setPayDueTarget] = useState<Expense | null>(null);
  const [payDueAmount, setPayDueAmount] = useState(0);
  const [payDueDate, setPayDueDate] = useState(getTodayISO());
  const [payDueMethod, setPayDueMethod] = useState<PaymentMethod>('Bank Transfer');
  const [payDueNote, setPayDueNote] = useState('');

  const nextExpenseId = useMemo(
    () => generateSequentialId('EXP-', db.expenses.map((e) => e.id), 3),
    [db.expenses]
  );

  const [form, setForm] = useState({
    expenseDate: getTodayISO(),
    category: 'Hotel' as ExpenseCategory,
    description: '',
    vendorName: '',
    relatedBookingId: '',
    amount: 0,
    paidAmount: 0,
    paymentMethod: 'Bank Transfer' as PaymentMethod,
    notes: '',
  });
  const [paidTouched, setPaidTouched] = useState(false);

  const months = useMemo(() => {
    const set = new Set(db.expenses.map((e) => e.expenseDate.slice(0, 7)).filter(Boolean));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [db.expenses]);

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.expenses
      .filter((e) => {
        if (categoryFilter !== 'All' && e.category !== categoryFilter) return false;
        if (bookingFilter === 'UNASSIGNED' && e.relatedBookingId) return false;
        if (
          bookingFilter !== 'All' &&
          bookingFilter !== 'UNASSIGNED' &&
          e.relatedBookingId !== bookingFilter
        ) {
          return false;
        }
        const due = getExpenseDueAmount(e);
        if (statusFilter === 'Due' && due <= 0) return false;
        if (statusFilter === 'Paid' && due > 0) return false;
        if (monthFilter !== 'All' && !e.expenseDate.startsWith(monthFilter)) return false;
        if (
          q &&
          !`${e.id} ${e.category} ${e.description} ${e.vendorName} ${e.relatedBookingId || ''}`
            .toLowerCase()
            .includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate));
  }, [db.expenses, search, categoryFilter, bookingFilter, statusFilter, monthFilter]);

  const totals = useMemo(() => {
    let totalBilled = 0;
    let totalPaid = 0;
    let totalDue = 0;
    let dueCount = 0;
    for (const exp of filteredExpenses) {
      const paid = getExpensePaidAmount(exp);
      const due = getExpenseDueAmount(exp);
      totalBilled += Number(exp.amount) || 0;
      totalPaid += paid;
      totalDue += due;
      if (due > 0) dueCount += 1;
    }
    return { totalBilled, totalPaid, totalDue, dueCount };
  }, [filteredExpenses]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { amount: number; due: number }>();
    for (const exp of filteredExpenses) {
      const entry = map.get(exp.category) || { amount: 0, due: 0 };
      entry.amount += Number(exp.amount) || 0;
      entry.due += getExpenseDueAmount(exp);
      map.set(exp.category, entry);
    }
    return Array.from(map.entries())
      .map(([category, vals]) => ({ category, amount: vals.amount, due: vals.due }))
      .sort((a, b) => b.amount - a.amount);
  }, [filteredExpenses]);

  const openCreateModal = () => {
    setEditingExpense(null);
    setPaidTouched(false);
    setForm({
      expenseDate: getTodayISO(),
      category: 'Hotel',
      description: '',
      vendorName: '',
      relatedBookingId:
        bookingFilter !== 'All' && bookingFilter !== 'UNASSIGNED' ? bookingFilter : '',
      amount: 0,
      paidAmount: 0,
      paymentMethod: 'Bank Transfer',
      notes: '',
    });
    setFormOpen(true);
  };

  const openEditModal = (exp: Expense) => {
    setEditingExpense(exp);
    setPaidTouched(true);
    setForm({
      expenseDate: exp.expenseDate,
      category: exp.category,
      description: exp.description,
      vendorName: exp.vendorName,
      relatedBookingId: exp.relatedBookingId || '',
      amount: exp.amount,
      paidAmount: getExpensePaidAmount(exp),
      paymentMethod: exp.paymentMethod,
      notes: exp.notes,
    });
    setFormOpen(true);
  };

  const openPayDueModal = (exp: Expense) => {
    const due = getExpenseDueAmount(exp);
    setPayDueTarget(exp);
    setPayDueAmount(due);
    setPayDueDate(getTodayISO());
    setPayDueMethod(exp.paymentMethod || 'Bank Transfer');
    setPayDueNote('');
  };

  const handlePayDueSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!payDueTarget) return;
    const due = getExpenseDueAmount(payDueTarget);
    const amount = Number(payDueAmount) || 0;
    if (amount <= 0 || amount > due) {
      showToast(
        'error',
        'Invalid payment amount',
        `Enter an amount between ${currency}1 and ${formatCurrency(due, currency)}.`
      );
      return;
    }
    const newPaid = getExpensePaidAmount(payDueTarget) + amount;
    const entryNote = `Paid ${formatCurrency(amount, currency)} on ${formatDate(
      payDueDate,
      dateFormat
    )} via ${payDueMethod}${payDueNote.trim() ? ` (${payDueNote.trim()})` : ''}`;
    const mergedNotes = payDueTarget.notes ? `${payDueTarget.notes} | ${entryNote}` : entryNote;
    updateExpense(payDueTarget.id, {
      paidAmount: newPaid,
      paymentMethod: payDueMethod,
      notes: mergedNotes,
    });
    setPayDueTarget(null);
  };

  const handleExpenseSubmit = (e: FormEvent) => {
    e.preventDefault();
    const total = Number(form.amount) || 0;
    const paid = Math.min(total, Math.max(0, Number(form.paidAmount) || 0));
    if (!form.description.trim() || !form.vendorName.trim() || total <= 0) {
      showToast(
        'error',
        'Invalid expense entry',
        'Description, Vendor Name, and a positive Total Bill Amount are required.'
      );
      return;
    }
    const payload = {
      expenseDate: form.expenseDate,
      category: form.category,
      description: form.description.trim(),
      vendorName: form.vendorName.trim(),
      relatedBookingId: form.relatedBookingId || undefined,
      amount: total,
      paidAmount: paid,
      paymentMethod: form.paymentMethod,
      notes: form.notes.trim(),
    };
    if (editingExpense) {
      updateExpense(editingExpense.id, payload);
    } else {
      addExpense(payload);
    }
    setFormOpen(false);
  };

  const formDue = Math.max(
    0,
    (Number(form.amount) || 0) -
      Math.min(Number(form.amount) || 0, Math.max(0, Number(form.paidAmount) || 0))
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 border-t-2 border-t-red-600 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Billed Expenses</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400 mt-1">
            {formatCurrency(totals.totalBilled, currency)}
          </p>
          <p className="text-xs text-slate-400 mt-1">{filteredExpenses.length} expense voucher(s)</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 border-t-2 border-t-green-600 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Paid to Vendors</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-green-600 dark:text-green-400 mt-1">
            {formatCurrency(totals.totalPaid, currency)}
          </p>
          <p className="text-xs text-slate-400 mt-1">Settled hotel, car &amp; vendor payouts</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 border-t-2 border-t-yellow-500 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Vendor Due Payment</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-yellow-700 dark:text-yellow-400 mt-1">
            {formatCurrency(totals.totalDue, currency)}
          </p>
          <p className="text-xs text-slate-400 mt-1">{totals.dueCount} pending bill(s) awaiting settlement</p>
        </div>
      </div>

      {categoryBreakdown.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 border-t-2 border-t-yellow-500 dark:border-slate-800 rounded-xl p-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
            {categoryBreakdown.map((item) => (
              <div
                key={item.category}
                className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700"
              >
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                  {EXPENSE_CATEGORY_LABELS[item.category as ExpenseCategory] || item.category}
                </p>
                <p className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {formatCurrency(item.amount, currency)}
                </p>
                {item.due > 0 && (
                  <p className="text-[11px] font-mono tabular-nums text-red-600 dark:text-red-400 mt-0.5">
                    Due: {formatCurrency(item.due, currency)}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search vendor, description, booking ID..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="All">All Categories</option>
            {EXPENSE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {EXPENSE_CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>

          <select
            value={bookingFilter}
            onChange={(e) => setBookingFilter(e.target.value)}
            aria-label="Filter by Booking ID"
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 max-w-[220px]"
          >
            <option value="All">All Bookings</option>
            <option value="UNASSIGNED">General Overhead (No Booking)</option>
            {db.bookings.map((b) => (
              <option key={b.id} value={b.id}>
                {b.id} · {b.customerName}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by payment status"
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="All">All Payment Status</option>
            <option value="Due">Due Payment Pending</option>
            <option value="Paid">Fully Paid</option>
          </select>

          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            aria-label="Filter by month"
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="All">All Months</option>
            {months.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Expense</span>
        </button>
      </div>

      {filteredExpenses.length === 0 ? (
        <EmptyState
          icon={<Receipt className="w-6 h-6" />}
          title="No expenses found"
          description="Log hotel payouts, car/vehicle bills, permits, or office overhead and track paid vs due amounts."
          actionLabel="Add Expense"
          onAction={openCreateModal}
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <th className="py-3 px-4">Expense ID</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Vendor &amp; Description</th>
                  <th className="py-3 px-4">Booking ID</th>
                  <th className="py-3 px-4 text-right">Total Bill</th>
                  <th className="py-3 px-4 text-right">Paid</th>
                  <th className="py-3 px-4 text-right">Due Payment</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filteredExpenses.map((exp) => {
                  const paid = getExpensePaidAmount(exp);
                  const due = getExpenseDueAmount(exp);
                  const status = getExpenseSettlementStatus(exp);
                  const badgeCls =
                    status === 'Paid'
                      ? 'bg-green-100 text-green-800 dark:bg-green-950/60 dark:text-green-300'
                      : status === 'Partial'
                        ? 'bg-yellow-100 text-yellow-900 dark:bg-yellow-950/60 dark:text-yellow-300'
                        : 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300';

                  return (
                    <tr
                      key={exp.id}
                      className={`${
                        due > 0
                          ? 'bg-yellow-50/35 dark:bg-yellow-950/10 hover:bg-yellow-50/70'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                      } transition-colors`}
                    >
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-red-600 dark:text-red-400 whitespace-nowrap">
                        {exp.id}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {formatDate(exp.expenseDate, dateFormat)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-block px-2 py-0.5 text-xs font-medium rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                          {EXPENSE_CATEGORY_LABELS[exp.category] || exp.category}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {exp.vendorName}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs truncate">
                          {exp.description}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {exp.relatedBookingId || '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {formatCurrency(exp.amount, currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums text-green-600 dark:text-green-400 whitespace-nowrap">
                        {formatCurrency(paid, currency)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono text-xs font-bold tabular-nums whitespace-nowrap ${
                          due > 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-400'
                        }`}
                      >
                        {formatCurrency(due, currency)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${badgeCls}`}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {due > 0 && (
                            <button
                              type="button"
                              onClick={() => openPayDueModal(exp)}
                              title="Record Vendor Payment"
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-lg bg-green-600 text-white hover:bg-green-700 transition-colors"
                            >
                              <IndianRupee className="w-3 h-3" />
                              <span>Pay Due</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(exp)}
                            title="Edit Expense"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-yellow-700 hover:bg-yellow-50 dark:hover:bg-yellow-950/50"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingExpense(exp)}
                            title="Delete Expense"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50"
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

      {/* Add / Edit Expense Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingExpense ? `Edit Expense · ${editingExpense.id}` : `Add Expense · ${nextExpenseId}`}
        subtitle="Track Hotel, Vehicle/Car, Driver, Guide, and other vendor bills with Paid & Due Payment"
      >
        <form onSubmit={handleExpenseSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Expense Date *
              </label>
              <input
                type="date"
                required
                value={form.expenseDate}
                onChange={(e) => setForm((prev) => ({ ...prev, expenseDate: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Category *
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, category: e.target.value as ExpenseCategory }))
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {EXPENSE_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Vendor / Payee Name *
              </label>
              <input
                type="text"
                required
                value={form.vendorName}
                onChange={(e) => setForm((prev) => ({ ...prev, vendorName: e.target.value }))}
                placeholder="Hotel, car owner, driver, guide..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Related Booking ID
              </label>
              <select
                value={form.relatedBookingId}
                onChange={(e) => setForm((prev) => ({ ...prev, relatedBookingId: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="">General Agency Expense</option>
                {db.bookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.id} · {b.customerName} ({b.destination})
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Description *
              </label>
              <input
                type="text"
                required
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="e.g. Hotel room block, Innova 5-day car rental, driver allowance"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>

            <div className="sm:col-span-2 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Total Bill Amount ({currency}) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.amount || ''}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      setForm((prev) => ({
                        ...prev,
                        amount: val,
                        paidAmount: paidTouched ? Math.min(prev.paidAmount, val) : val,
                      }));
                    }}
                    className="w-full px-3 py-2 text-sm font-mono font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Paid Amount ({currency})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={form.amount || undefined}
                    value={form.paidAmount}
                    onChange={(e) => {
                      setPaidTouched(true);
                      const val = Math.max(0, Number(e.target.value) || 0);
                      setForm((prev) => ({
                        ...prev,
                        paidAmount: prev.amount > 0 ? Math.min(prev.amount, val) : val,
                      }));
                    }}
                    className="w-full px-3 py-2 text-sm font-mono font-semibold text-green-700 dark:text-green-400 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Due Payment ({currency})
                  </label>
                  <div
                    className={`w-full px-3 py-2 text-sm font-mono font-bold rounded-lg border ${
                      formDue > 0
                        ? 'border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300'
                        : 'border-green-300 bg-green-50 text-green-700 dark:border-green-800 dark:bg-green-950/40 dark:text-green-300'
                    }`}
                  >
                    {formatCurrency(formDue, currency)}
                  </div>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Payment Method
              </label>
              <select
                value={form.paymentMethod}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, paymentMethod: e.target.value as PaymentMethod }))
                }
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
                Notes
              </label>
              <input
                type="text"
                value={form.notes}
                onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
                placeholder="Voucher # or settlement remark"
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
              {editingExpense ? 'Save Expense' : 'Add Expense'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Pay Vendor Due Modal */}
      <Modal
        open={!!payDueTarget}
        onClose={() => setPayDueTarget(null)}
        title={payDueTarget ? `Pay Vendor Due · ${payDueTarget.id}` : ''}
        subtitle={
          payDueTarget
            ? `${EXPENSE_CATEGORY_LABELS[payDueTarget.category] || payDueTarget.category} · ${
                payDueTarget.vendorName
              }${payDueTarget.relatedBookingId ? ` · Booking ${payDueTarget.relatedBookingId}` : ''}`
            : ''
        }
        maxWidthClass="max-w-md"
      >
        {payDueTarget &&
          (() => {
            const paid = getExpensePaidAmount(payDueTarget);
            const due = getExpenseDueAmount(payDueTarget);
            return (
              <form onSubmit={handlePayDueSubmit} className="space-y-4">
                <div className="grid grid-cols-3 gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
                  <div>
                    <span className="text-slate-500">Total Bill</span>
                    <p className="font-mono font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                      {formatCurrency(payDueTarget.amount, currency)}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Paid</span>
                    <p className="font-mono font-bold text-green-600 dark:text-green-400 mt-0.5">
                      {formatCurrency(paid, currency)}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Due Balance</span>
                    <p className="font-mono font-bold text-red-600 dark:text-red-400 mt-0.5">
                      {formatCurrency(due, currency)}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Pay Amount ({currency}) *
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={due}
                      required
                      value={payDueAmount || ''}
                      onChange={(e) => setPayDueAmount(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 text-sm font-mono font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Payment Date
                    </label>
                    <input
                      type="date"
                      required
                      value={payDueDate}
                      onChange={(e) => setPayDueDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Payment Method
                    </label>
                    <select
                      value={payDueMethod}
                      onChange={(e) => setPayDueMethod(e.target.value as PaymentMethod)}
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
                      Reference / Note
                    </label>
                    <input
                      type="text"
                      value={payDueNote}
                      onChange={(e) => setPayDueNote(e.target.value)}
                      placeholder="UTR / Cash receipt"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setPayDueTarget(null)}
                    className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-green-600 text-white hover:bg-green-700"
                  >
                    Record Vendor Payment
                  </button>
                </div>
              </form>
            );
          })()}
      </Modal>

      <ConfirmDialog
        open={!!deletingExpense}
        onClose={() => setDeletingExpense(null)}
        onConfirm={() => {
          if (deletingExpense) deleteExpense(deletingExpense.id);
        }}
        title="Delete Expense"
        message={
          deletingExpense
            ? `Delete expense ${deletingExpense.id} (${formatCurrency(deletingExpense.amount, currency)} to ${deletingExpense.vendorName})?`
            : ''
        }
      />
    </div>
  );
}
