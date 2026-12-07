import { useMemo, useState, type FormEvent } from 'react';
import {
  Briefcase,
  Building2,
  Eye,
  IndianRupee,
  Mail,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import type { Partner, PartnerType, PaymentMethod, StaffDesignation, StaffMember, StaffStatus } from '../types';
import { formatCurrency, formatDate, formatMonthLabel, generateSequentialId, getTodayISO } from '../utils/formatters';

const STAFF_DESIGNATIONS: StaffDesignation[] = [
  'Tour Manager',
  'Tour Guide',
  'Driver',
  'Booking Staff',
  'Accountant',
  'Office Manager',
];
const STAFF_STATUSES: StaffStatus[] = ['Active', 'On Leave', 'Inactive'];
const PARTNER_TYPES: PartnerType[] = ['Hotel', 'Vehicle Provider', 'Tour Operator', 'Local Agent'];
const PAYMENT_METHODS: PaymentMethod[] = ['Bank Transfer', 'UPI', 'Cash', 'Card', 'Other'];

export function StaffPartnersPage() {
  const {
    db,
    addStaff,
    updateStaff,
    deleteStaff,
    payStaffSalary,
    addPartner,
    updatePartner,
    deletePartner,
    showToast,
  } = useApp();

  const currency = db.settings.currencySymbol;
  const dateFormat = db.settings.dateFormat;

  const [activeTab, setActiveTab] = useState<'staff' | 'partners'>('staff');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('All');
  const [partnerTypeFilter, setPartnerTypeFilter] = useState<string>('All');

  const [staffFormOpen, setStaffFormOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [viewingStaff, setViewingStaff] = useState<StaffMember | null>(null);
  const [paySalaryStaff, setPaySalaryStaff] = useState<StaffMember | null>(null);
  const [deletingStaff, setDeletingStaff] = useState<StaffMember | null>(null);

  const [partnerFormOpen, setPartnerFormOpen] = useState(false);
  const [editingPartner, setEditingPartner] = useState<Partner | null>(null);
  const [deletingPartner, setDeletingPartner] = useState<Partner | null>(null);

  const nextStaffId = useMemo(
    () => generateSequentialId('STF-', db.staff.map((s) => s.id), 3),
    [db.staff]
  );
  const nextPartnerId = useMemo(
    () => generateSequentialId('PRT-', db.partners.map((p) => p.id), 3),
    [db.partners]
  );

  const [staffForm, setStaffForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    address: '',
    designation: 'Tour Guide' as StaffDesignation,
    joiningDate: getTodayISO(),
    monthlySalary: 20000,
    status: 'Active' as StaffStatus,
    notes: '',
  });

  const [salaryForm, setSalaryForm] = useState({
    paymentDate: getTodayISO(),
    salaryMonth: getTodayISO().slice(0, 7),
    amount: 0,
    method: 'Bank Transfer' as PaymentMethod,
    notes: '',
  });

  const [partnerForm, setPartnerForm] = useState({
    name: '',
    type: 'Hotel' as PartnerType,
    destination: '',
    contactPerson: '',
    phone: '',
    email: '',
    address: '',
    rateNotes: '',
    status: 'Active' as 'Active' | 'Inactive',
  });

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.staff.filter((s) => {
      if (roleFilter !== 'All' && s.designation !== roleFilter) return false;
      if (q && !`${s.id} ${s.fullName} ${s.phone} ${s.designation} ${s.email}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [db.staff, search, roleFilter]);

  const filteredPartners = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.partners.filter((p) => {
      if (partnerTypeFilter !== 'All' && p.type !== partnerTypeFilter) return false;
      if (
        q &&
        !`${p.id} ${p.name} ${p.type} ${p.destination} ${p.contactPerson} ${p.phone}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [db.partners, search, partnerTypeFilter]);

  const openAddStaffModal = () => {
    setEditingStaff(null);
    setStaffForm({
      fullName: '',
      phone: '',
      email: '',
      address: '',
      designation: 'Tour Guide',
      joiningDate: getTodayISO(),
      monthlySalary: 20000,
      status: 'Active',
      notes: '',
    });
    setStaffFormOpen(true);
  };

  const openEditStaffModal = (member: StaffMember) => {
    setEditingStaff(member);
    setStaffForm({
      fullName: member.fullName,
      phone: member.phone,
      email: member.email,
      address: member.address,
      designation: member.designation,
      joiningDate: member.joiningDate,
      monthlySalary: member.monthlySalary,
      status: member.status,
      notes: member.notes,
    });
    setStaffFormOpen(true);
  };

  const handleStaffSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!staffForm.fullName.trim() || !staffForm.phone.trim()) {
      showToast('error', 'Name and Phone are required.');
      return;
    }
    const payload = {
      ...staffForm,
      fullName: staffForm.fullName.trim(),
      phone: staffForm.phone.trim(),
      email: staffForm.email.trim(),
      address: staffForm.address.trim(),
      monthlySalary: Number(staffForm.monthlySalary) || 0,
      notes: staffForm.notes.trim(),
    };
    if (editingStaff) {
      updateStaff(editingStaff.id, payload);
    } else {
      addStaff(payload);
    }
    setStaffFormOpen(false);
  };

  const openPaySalaryModal = (member: StaffMember) => {
    setPaySalaryStaff(member);
    setSalaryForm({
      paymentDate: getTodayISO(),
      salaryMonth: getTodayISO().slice(0, 7),
      amount: member.monthlySalary,
      method: 'Bank Transfer',
      notes: '',
    });
  };

  const handleSalarySubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!paySalaryStaff || salaryForm.amount <= 0) {
      showToast('error', 'Enter a valid salary amount.');
      return;
    }
    payStaffSalary({
      staffId: paySalaryStaff.id,
      paymentDate: salaryForm.paymentDate,
      salaryMonth: salaryForm.salaryMonth,
      amount: Number(salaryForm.amount),
      method: salaryForm.method,
      notes: salaryForm.notes.trim(),
    });
    setPaySalaryStaff(null);
  };

  const openAddPartnerModal = () => {
    setEditingPartner(null);
    setPartnerForm({
      name: '',
      type: 'Hotel',
      destination: '',
      contactPerson: '',
      phone: '',
      email: '',
      address: '',
      rateNotes: '',
      status: 'Active',
    });
    setPartnerFormOpen(true);
  };

  const openEditPartnerModal = (partner: Partner) => {
    setEditingPartner(partner);
    setPartnerForm({
      name: partner.name,
      type: partner.type,
      destination: partner.destination,
      contactPerson: partner.contactPerson,
      phone: partner.phone,
      email: partner.email,
      address: partner.address,
      rateNotes: partner.rateNotes,
      status: partner.status,
    });
    setPartnerFormOpen(true);
  };

  const handlePartnerSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!partnerForm.name.trim() || !partnerForm.phone.trim()) {
      showToast('error', 'Partner Name and Phone are required.');
      return;
    }
    const payload = {
      ...partnerForm,
      name: partnerForm.name.trim(),
      destination: partnerForm.destination.trim(),
      contactPerson: partnerForm.contactPerson.trim(),
      phone: partnerForm.phone.trim(),
      email: partnerForm.email.trim(),
      address: partnerForm.address.trim(),
      rateNotes: partnerForm.rateNotes.trim(),
    };
    if (editingPartner) {
      updatePartner(editingPartner.id, payload);
    } else {
      addPartner(payload);
    }
    setPartnerFormOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setActiveTab('staff');
                setSearch('');
              }}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'staff'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Staff Members ({db.staff.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('partners');
                setSearch('');
              }}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'partners'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Partners &amp; Vendors ({db.partners.length})
            </button>
          </div>

          <div className="relative min-w-[210px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={activeTab === 'staff' ? 'Search staff...' : 'Search hotels, fleet, agents...'}
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>

          {activeTab === 'staff' ? (
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              aria-label="Filter by role"
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="All">All Designations</option>
              {STAFF_DESIGNATIONS.map((des) => (
                <option key={des} value={des}>
                  {des}
                </option>
              ))}
            </select>
          ) : (
            <select
              value={partnerTypeFilter}
              onChange={(e) => setPartnerTypeFilter(e.target.value)}
              aria-label="Filter by partner type"
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="All">All Partner Types</option>
              {PARTNER_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          )}
        </div>

        <button
          type="button"
          onClick={activeTab === 'staff' ? openAddStaffModal : openAddPartnerModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>{activeTab === 'staff' ? 'Add Staff' : 'Add Partner'}</span>
        </button>
      </div>

      {activeTab === 'staff' &&
        (filteredStaff.length === 0 ? (
          <EmptyState
            icon={<Briefcase className="w-6 h-6" />}
            title="No staff members found"
            description="Add tour managers, guides, drivers, and office staff to manage roles and salary payouts."
            actionLabel="Add Staff"
            onAction={openAddStaffModal}
          />
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <th className="py-3 px-4">Staff ID</th>
                    <th className="py-3 px-4">Full Name</th>
                    <th className="py-3 px-4">Designation</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Joined</th>
                    <th className="py-3 px-4 text-right">Monthly Salary</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {filteredStaff.map((member) => (
                    <tr
                      key={member.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-red-600 dark:text-red-400 whitespace-nowrap">
                        {member.id}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {member.fullName}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {member.designation}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        <p>{member.phone}</p>
                        {member.email && <p className="text-slate-400 font-sans">{member.email}</p>}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {formatDate(member.joiningDate, dateFormat)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {formatCurrency(member.monthlySalary, currency)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusBadge status={member.status} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openPaySalaryModal(member)}
                            title="Pay Salary"
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md bg-green-50 dark:bg-green-950/50 text-green-700 dark:text-green-300 hover:bg-green-100"
                          >
                            <IndianRupee className="w-3 h-3" />
                            <span>Pay</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setViewingStaff(member)}
                            title="View Profile & Salary History"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-950/50"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditStaffModal(member)}
                            title="Edit Staff"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-yellow-700 hover:bg-yellow-50 dark:hover:bg-yellow-950/50"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingStaff(member)}
                            title="Delete Staff"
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
        ))}

      {activeTab === 'partners' &&
        (filteredPartners.length === 0 ? (
          <EmptyState
            icon={<Building2 className="w-6 h-6" />}
            title="No partners found"
            description="Add contracted hotels, vehicle providers, tour operators, and local destination agents."
            actionLabel="Add Partner"
            onAction={openAddPartnerModal}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredPartners.map((partner) => (
              <div
                key={partner.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-mono text-slate-400">
                        {partner.id} · {partner.type}
                      </p>
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                        {partner.name}
                      </h3>
                      <p className="text-xs text-green-700 dark:text-green-400 font-medium">
                        {partner.destination}
                      </p>
                    </div>
                    <StatusBadge status={partner.status} />
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                    <p>
                      <strong>Contact:</strong> {partner.contactPerson || '—'}
                    </p>
                    <p className="flex items-center gap-1.5 font-mono">
                      <Phone className="w-3.5 h-3.5 text-slate-400" /> {partner.phone}
                    </p>
                    {partner.email && (
                      <p className="flex items-center gap-1.5 truncate">
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" /> {partner.email}
                      </p>
                    )}
                    {partner.rateNotes && (
                      <p className="text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
                        {partner.rateNotes}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => openEditPartnerModal(partner)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingPartner(partner)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        ))}

      {/* Add / Edit Staff Modal */}
      <Modal
        open={staffFormOpen}
        onClose={() => setStaffFormOpen(false)}
        title={editingStaff ? `Edit Staff · ${editingStaff.id}` : `Add Staff Member · ${nextStaffId}`}
      >
        <form onSubmit={handleStaffSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={staffForm.fullName}
                onChange={(e) => setStaffForm((prev) => ({ ...prev, fullName: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Designation *
              </label>
              <select
                value={staffForm.designation}
                onChange={(e) =>
                  setStaffForm((prev) => ({
                    ...prev,
                    designation: e.target.value as StaffDesignation,
                  }))
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                {STAFF_DESIGNATIONS.map((des) => (
                  <option key={des} value={des}>
                    {des}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Phone Number *
              </label>
              <input
                type="text"
                required
                value={staffForm.phone}
                onChange={(e) => setStaffForm((prev) => ({ ...prev, phone: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Email
              </label>
              <input
                type="email"
                value={staffForm.email}
                onChange={(e) => setStaffForm((prev) => ({ ...prev, email: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Joining Date
              </label>
              <input
                type="date"
                value={staffForm.joiningDate}
                onChange={(e) => setStaffForm((prev) => ({ ...prev, joiningDate: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Monthly Salary ({currency}) *
              </label>
              <input
                type="number"
                min={0}
                required
                value={staffForm.monthlySalary}
                onChange={(e) =>
                  setStaffForm((prev) => ({ ...prev, monthlySalary: Number(e.target.value) }))
                }
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Status
              </label>
              <select
                value={staffForm.status}
                onChange={(e) =>
                  setStaffForm((prev) => ({ ...prev, status: e.target.value as StaffStatus }))
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                {STAFF_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Address
              </label>
              <input
                type="text"
                value={staffForm.address}
                onChange={(e) => setStaffForm((prev) => ({ ...prev, address: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Notes
              </label>
              <input
                type="text"
                value={staffForm.notes}
                onChange={(e) => setStaffForm((prev) => ({ ...prev, notes: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setStaffFormOpen(false)}
              className="px-4 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700"
            >
              {editingStaff ? 'Save Changes' : 'Add Staff'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Pay Salary Modal */}
      <Modal
        open={!!paySalaryStaff}
        onClose={() => setPaySalaryStaff(null)}
        title={paySalaryStaff ? `Pay Salary · ${paySalaryStaff.fullName}` : ''}
        subtitle="Automatically creates a linked Staff Salary entry in Business Expenses."
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSalarySubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Salary Month
              </label>
              <input
                type="month"
                required
                value={salaryForm.salaryMonth}
                onChange={(e) => setSalaryForm((prev) => ({ ...prev, salaryMonth: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Payment Date
              </label>
              <input
                type="date"
                required
                value={salaryForm.paymentDate}
                onChange={(e) => setSalaryForm((prev) => ({ ...prev, paymentDate: e.target.value }))}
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
                required
                value={salaryForm.amount}
                onChange={(e) =>
                  setSalaryForm((prev) => ({ ...prev, amount: Number(e.target.value) }))
                }
                className="w-full px-3 py-2 text-sm font-mono font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Payment Method
              </label>
              <select
                value={salaryForm.method}
                onChange={(e) =>
                  setSalaryForm((prev) => ({ ...prev, method: e.target.value as PaymentMethod }))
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
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Notes
              </label>
              <input
                type="text"
                value={salaryForm.notes}
                onChange={(e) => setSalaryForm((prev) => ({ ...prev, notes: e.target.value }))}
                placeholder="NEFT ref, bonus, advance deduction..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setPaySalaryStaff(null)}
              className="px-4 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold rounded-lg bg-green-600 text-white hover:bg-green-700"
            >
              Confirm Salary Payout
            </button>
          </div>
        </form>
      </Modal>

      {/* Staff Profile & Salary History Modal */}
      <Modal
        open={!!viewingStaff}
        onClose={() => setViewingStaff(null)}
        title={viewingStaff ? `${viewingStaff.fullName} · ${viewingStaff.id}` : ''}
        subtitle={
          viewingStaff
            ? `${viewingStaff.designation} · Joined ${formatDate(viewingStaff.joiningDate, dateFormat)}`
            : ''
        }
      >
        {viewingStaff &&
          (() => {
            const history = db.staffPayments.filter((sp) => sp.staffId === viewingStaff.id);
            return (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs">
                  <div>
                    <p className="text-slate-500">Contact</p>
                    <p className="font-mono font-semibold mt-0.5">{viewingStaff.phone}</p>
                    <p className="text-slate-600 dark:text-slate-300">{viewingStaff.email}</p>
                    <p className="text-slate-500 mt-1">{viewingStaff.address}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Compensation &amp; Status</p>
                    <p className="text-base font-bold font-mono mt-0.5">
                      {formatCurrency(viewingStaff.monthlySalary, currency)} / mo
                    </p>
                    <div className="mt-1.5">
                      <StatusBadge status={viewingStaff.status} />
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Salary Payment History ({history.length})
                    </h4>
                    <button
                      type="button"
                      onClick={() => {
                        const member = viewingStaff;
                        setViewingStaff(null);
                        openPaySalaryModal(member);
                      }}
                      className="text-xs font-semibold text-red-600 dark:text-red-400 hover:underline"
                    >
                      + Pay Salary
                    </button>
                  </div>
                  {history.length === 0 ? (
                    <p className="text-xs text-slate-400">No salary payouts logged yet.</p>
                  ) : (
                    <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500">
                          <tr>
                            <th className="py-2 px-3">ID</th>
                            <th className="py-2 px-3">Month</th>
                            <th className="py-2 px-3">Paid Date</th>
                            <th className="py-2 px-3">Method</th>
                            <th className="py-2 px-3 text-right">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {history.map((sp) => (
                            <tr key={sp.id}>
                              <td className="py-2 px-3 font-mono">{sp.id}</td>
                              <td className="py-2 px-3">{formatMonthLabel(sp.salaryMonth)}</td>
                              <td className="py-2 px-3 font-mono">
                                {formatDate(sp.paymentDate, dateFormat)}
                              </td>
                              <td className="py-2 px-3">{sp.method}</td>
                              <td className="py-2 px-3 text-right font-mono font-semibold text-green-600 dark:text-green-400">
                                {formatCurrency(sp.amount, currency)}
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

      {/* Add / Edit Partner Modal */}
      <Modal
        open={partnerFormOpen}
        onClose={() => setPartnerFormOpen(false)}
        title={editingPartner ? `Edit Partner · ${editingPartner.id}` : `Add Partner · ${nextPartnerId}`}
      >
        <form onSubmit={handlePartnerSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Partner / Company Name *
              </label>
              <input
                type="text"
                required
                value={partnerForm.name}
                onChange={(e) => setPartnerForm((prev) => ({ ...prev, name: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Partner Type *
              </label>
              <select
                value={partnerForm.type}
                onChange={(e) =>
                  setPartnerForm((prev) => ({ ...prev, type: e.target.value as PartnerType }))
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                {PARTNER_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Destination / City
              </label>
              <input
                type="text"
                value={partnerForm.destination}
                onChange={(e) => setPartnerForm((prev) => ({ ...prev, destination: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Contact Person
              </label>
              <input
                type="text"
                value={partnerForm.contactPerson}
                onChange={(e) =>
                  setPartnerForm((prev) => ({ ...prev, contactPerson: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Phone *
              </label>
              <input
                type="text"
                required
                value={partnerForm.phone}
                onChange={(e) => setPartnerForm((prev) => ({ ...prev, phone: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Email
              </label>
              <input
                type="email"
                value={partnerForm.email}
                onChange={(e) => setPartnerForm((prev) => ({ ...prev, email: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Contracted Rates &amp; Notes
              </label>
              <textarea
                rows={2}
                value={partnerForm.rateNotes}
                onChange={(e) => setPartnerForm((prev) => ({ ...prev, rateNotes: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setPartnerFormOpen(false)}
              className="px-4 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700"
            >
              {editingPartner ? 'Save Partner' : 'Add Partner'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deletingStaff}
        onClose={() => setDeletingStaff(null)}
        onConfirm={() => {
          if (deletingStaff) deleteStaff(deletingStaff.id);
        }}
        title="Remove Staff Member"
        message={
          deletingStaff ? `Remove ${deletingStaff.fullName} (${deletingStaff.id}) from active staff roster?` : ''
        }
      />

      <ConfirmDialog
        open={!!deletingPartner}
        onClose={() => setDeletingPartner(null)}
        onConfirm={() => {
          if (deletingPartner) deletePartner(deletingPartner.id);
        }}
        title="Delete Partner"
        message={deletingPartner ? `Remove partner "${deletingPartner.name}" (${deletingPartner.id})?` : ''}
      />
    </div>
  );
}
