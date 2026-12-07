import { useMemo, useState, type FormEvent } from 'react';
import { Eye, Mail, MapPin, Pencil, Phone, Plus, Search, Trash2, Users } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import type { Customer } from '../types';
import { getBookingPaidAmount, getCustomerFinancials } from '../utils/calculations';
import { formatCurrency, formatDate, generateSequentialId } from '../utils/formatters';

const EMPTY_FORM = {
  fullName: '',
  phone: '',
  whatsapp: '',
  email: '',
  address: '',
  city: '',
  state: '',
  notes: '',
};

export function CustomersPage() {
  const { db, globalSearch, addCustomer, updateCustomer, deleteCustomer, showToast } = useApp();
  const currency = db.settings.currencySymbol;
  const dateFormat = db.settings.dateFormat;

  const [search, setSearch] = useState(globalSearch || '');
  const [formOpen, setFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [viewingCustomer, setViewingCustomer] = useState<Customer | null>(null);
  const [deletingCustomer, setDeletingCustomer] = useState<Customer | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const nextCustomerId = useMemo(
    () => generateSequentialId('CUST-', db.customers.map((c) => c.id), 3),
    [db.customers]
  );

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.customers.filter(
      (c) =>
        !q ||
        `${c.id} ${c.fullName} ${c.phone} ${c.whatsapp} ${c.email} ${c.city} ${c.state}`
          .toLowerCase()
          .includes(q)
    );
  }, [db.customers, search]);

  const openCreateModal = () => {
    setEditingCustomer(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEditModal = (customer: Customer) => {
    setEditingCustomer(customer);
    setForm({
      fullName: customer.fullName,
      phone: customer.phone,
      whatsapp: customer.whatsapp,
      email: customer.email,
      address: customer.address,
      city: customer.city,
      state: customer.state,
      notes: customer.notes,
    });
    setFormOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.phone.trim()) {
      showToast('error', 'Required fields missing', 'Full Name and Phone Number are required.');
      return;
    }
    const payload = {
      fullName: form.fullName.trim(),
      phone: form.phone.trim(),
      whatsapp: form.whatsapp.trim() || form.phone.trim(),
      email: form.email.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      notes: form.notes.trim(),
    };
    if (editingCustomer) {
      updateCustomer(editingCustomer.id, payload);
    } else {
      addCustomer(payload);
    }
    setFormOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, phone, email, city, or ID..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-red-100 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-red-500/30"
          />
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Add Customer</span>
        </button>
      </div>

      {filteredCustomers.length === 0 ? (
        <EmptyState
          icon={<Users className="w-6 h-6" />}
          title="No customers found"
          description="Add your first traveller or clear the current search filter."
          actionLabel="Add Customer"
          onAction={openCreateModal}
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <th className="py-3 px-4">Customer ID</th>
                  <th className="py-3 px-4">Full Name</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4 text-right">Bookings</th>
                  <th className="py-3 px-4 text-right">Total Spending</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filteredCustomers.map((customer) => {
                  const fin = getCustomerFinancials(customer.id, db.bookings, db.payments);
                  return (
                    <tr
                      key={customer.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-red-600 dark:text-red-400 whitespace-nowrap">
                        {customer.id}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {customer.fullName}
                        </p>
                        {customer.email && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">{customer.email}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        <p>{customer.phone}</p>
                        {customer.whatsapp && customer.whatsapp !== customer.phone && (
                          <p className="text-slate-400">WA: {customer.whatsapp}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {[customer.city, customer.state].filter(Boolean).join(', ') || '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {fin.totalBookings}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <p className="font-mono text-xs font-semibold tabular-nums text-green-600 dark:text-green-400">
                          {formatCurrency(fin.totalPaid, currency)}
                        </p>
                        {fin.outstanding > 0 && (
                          <p className="font-mono text-[11px] tabular-nums text-yellow-700 dark:text-yellow-400">
                            {formatCurrency(fin.outstanding, currency)} due
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingCustomer(customer)}
                            title="View Customer Profile"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-950/50"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(customer)}
                            title="Edit Customer"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-yellow-700 hover:bg-yellow-50 dark:hover:bg-yellow-950/50"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingCustomer(customer)}
                            title="Delete Customer"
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

      {/* Add / Edit Customer Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingCustomer ? `Edit Customer · ${editingCustomer.id}` : `Add Customer · ${nextCustomerId}`}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm((prev) => ({ ...prev, fullName: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Phone Number *
              </label>
              <input
                type="text"
                required
                value={form.phone}
                onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                placeholder="+91 98300 00000"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                WhatsApp Number
              </label>
              <input
                type="text"
                value={form.whatsapp}
                onChange={(e) => setForm((prev) => ({ ...prev, whatsapp: e.target.value }))}
                placeholder="Same as phone if blank"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Street Address
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                City
              </label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm((prev) => ({ ...prev, city: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                State
              </label>
              <input
                type="text"
                value={form.state}
                onChange={(e) => setForm((prev) => ({ ...prev, state: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Preferences &amp; Notes
              </label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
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
              {editingCustomer ? 'Save Changes' : 'Save Customer'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Customer Profile Dossier Modal */}
      <Modal
        open={!!viewingCustomer}
        onClose={() => setViewingCustomer(null)}
        title={viewingCustomer ? `${viewingCustomer.fullName} · ${viewingCustomer.id}` : ''}
        subtitle="Customer contact dossier, booking history, and payment ledger"
        maxWidthClass="max-w-3xl"
      >
        {viewingCustomer &&
          (() => {
            const fin = getCustomerFinancials(viewingCustomer.id, db.bookings, db.payments);
            return (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="p-4 rounded-xl bg-yellow-50/50 dark:bg-slate-800/50 border border-yellow-100 dark:border-slate-800 space-y-1.5">
                    <p className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <Phone className="w-3.5 h-3.5 text-red-600" />
                      <span className="font-mono">{viewingCustomer.phone}</span>
                      {viewingCustomer.whatsapp && (
                        <span className="text-slate-400">· WA {viewingCustomer.whatsapp}</span>
                      )}
                    </p>
                    {viewingCustomer.email && (
                      <p className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                        <Mail className="w-3.5 h-3.5 text-green-600" />
                        <span>{viewingCustomer.email}</span>
                      </p>
                    )}
                    <p className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <MapPin className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                      <span>
                        {[viewingCustomer.address, viewingCustomer.city, viewingCustomer.state]
                          .filter(Boolean)
                          .join(', ') || 'No address recorded'}
                      </span>
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="p-3 rounded-xl border border-red-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                      <p className="text-[11px] text-slate-500">Bookings</p>
                      <p className="text-lg font-bold font-mono tabular-nums text-red-600 dark:text-red-400 mt-1">
                        {fin.totalBookings}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl border border-green-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                      <p className="text-[11px] text-slate-500">Total Paid</p>
                      <p className="text-lg font-bold font-mono tabular-nums text-green-600 dark:text-green-400 mt-1">
                        {formatCurrency(fin.totalPaid, currency)}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl border border-yellow-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                      <p className="text-[11px] text-slate-500">Outstanding</p>
                      <p className="text-lg font-bold font-mono tabular-nums text-yellow-700 dark:text-yellow-400 mt-1">
                        {formatCurrency(fin.outstanding, currency)}
                      </p>
                    </div>
                  </div>
                </div>

                {viewingCustomer.notes && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/40 px-3.5 py-2.5 rounded-lg">
                    <strong>Notes:</strong> {viewingCustomer.notes}
                  </p>
                )}

                <div>
                  <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                    Booking History ({fin.customerBookings.length})
                  </h4>
                  {fin.customerBookings.length === 0 ? (
                    <p className="text-xs text-slate-400">No bookings recorded yet.</p>
                  ) : (
                    <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500">
                          <tr>
                            <th className="py-2 px-3">ID</th>
                            <th className="py-2 px-3">Destination</th>
                            <th className="py-2 px-3">Travel Date</th>
                            <th className="py-2 px-3 text-right">Total</th>
                            <th className="py-2 px-3 text-right">Paid</th>
                            <th className="py-2 px-3">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {fin.customerBookings.map((b) => (
                            <tr key={b.id}>
                              <td className="py-2 px-3 font-mono font-semibold">{b.id}</td>
                              <td className="py-2 px-3">{b.destination}</td>
                              <td className="py-2 px-3 font-mono">
                                {formatDate(b.travelStartDate, dateFormat)}
                              </td>
                              <td className="py-2 px-3 text-right font-mono">
                                {formatCurrency(b.totalCost, currency)}
                              </td>
                              <td className="py-2 px-3 text-right font-mono text-green-600 dark:text-green-400">
                                {formatCurrency(getBookingPaidAmount(b.id, db.payments), currency)}
                              </td>
                              <td className="py-2 px-3">
                                <StatusBadge status={b.status} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                    Payment History ({fin.customerPayments.length})
                  </h4>
                  {fin.customerPayments.length === 0 ? (
                    <p className="text-xs text-slate-400">No payments recorded yet.</p>
                  ) : (
                    <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500">
                          <tr>
                            <th className="py-2 px-3">Payment ID</th>
                            <th className="py-2 px-3">Booking</th>
                            <th className="py-2 px-3">Date</th>
                            <th className="py-2 px-3">Method</th>
                            <th className="py-2 px-3 text-right">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {fin.customerPayments.map((p) => (
                            <tr key={p.id}>
                              <td className="py-2 px-3 font-mono font-semibold">{p.id}</td>
                              <td className="py-2 px-3 font-mono">{p.bookingId}</td>
                              <td className="py-2 px-3 font-mono">
                                {formatDate(p.paymentDate, dateFormat)}
                              </td>
                              <td className="py-2 px-3">{p.method}</td>
                              <td className="py-2 px-3 text-right font-mono font-semibold text-green-600 dark:text-green-400">
                                {formatCurrency(p.amount, currency)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
      </Modal>

      <ConfirmDialog
        open={!!deletingCustomer}
        onClose={() => setDeletingCustomer(null)}
        onConfirm={() => {
          if (deletingCustomer) deleteCustomer(deletingCustomer.id);
        }}
        title="Delete Customer"
        message={
          deletingCustomer
            ? `Delete ${deletingCustomer.fullName} (${deletingCustomer.id})? Historical bookings and payment ledger entries will remain intact for accounting integrity.`
            : ''
        }
      />
    </div>
  );
}
