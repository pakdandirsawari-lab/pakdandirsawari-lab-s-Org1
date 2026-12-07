import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Check,
  Clock,
  Eye,
  Map as MapIcon,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { PACKAGE_IMAGE_PRESETS } from '../data/demoData';
import type { PackageStatus, TourPackage } from '../types';
import { formatCurrency, generateSequentialId } from '../utils/formatters';

const PACKAGE_STATUSES: PackageStatus[] = ['Active', 'Seasonal', 'Inactive'];

export function PackagesPage() {
  const { db, globalSearch, addPackage, updatePackage, deletePackage, showToast } = useApp();
  const currency = db.settings.currencySymbol;

  const [search, setSearch] = useState(globalSearch || '');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [destinationFilter, setDestinationFilter] = useState<string>('All');

  const [formOpen, setFormOpen] = useState(false);
  const [editingPackage, setEditingPackage] = useState<TourPackage | null>(null);
  const [viewingPackage, setViewingPackage] = useState<TourPackage | null>(null);
  const [deletingPackage, setDeletingPackage] = useState<TourPackage | null>(null);

  const nextPackageId = useMemo(
    () => generateSequentialId('PKG-', db.packages.map((p) => p.id), 3),
    [db.packages]
  );

  const [form, setForm] = useState({
    name: '',
    destination: 'Darjeeling',
    days: 4,
    nights: 3,
    description: '',
    itineraryText: '',
    hotelDetails: '',
    vehicleDetails: '',
    pricePerPerson: 15000,
    minPersons: 2,
    maxPersons: 10,
    includedText: '',
    excludedText: '',
    imageUrl: PACKAGE_IMAGE_PRESETS[0].url,
    status: 'Active' as PackageStatus,
  });

  const destinations = useMemo(() => {
    const set = new Set(db.packages.map((p) => p.destination).filter(Boolean));
    return Array.from(set).sort();
  }, [db.packages]);

  const filteredPackages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.packages.filter((p) => {
      if (statusFilter !== 'All' && p.status !== statusFilter) return false;
      if (destinationFilter !== 'All' && p.destination !== destinationFilter) return false;
      if (
        q &&
        !`${p.id} ${p.name} ${p.destination} ${p.description}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [db.packages, search, statusFilter, destinationFilter]);

  const openCreateModal = () => {
    setEditingPackage(null);
    setForm({
      name: '',
      destination: 'Darjeeling',
      days: 4,
      nights: 3,
      description: '',
      itineraryText: 'Day 1: Arrival & hotel check-in.\nDay 2: Full-day sightseeing.\nDay 3: Departure.',
      hotelDetails: '',
      vehicleDetails: 'Private Toyota Innova',
      pricePerPerson: 15000,
      minPersons: 2,
      maxPersons: 10,
      includedText: 'Hotel Accommodation\nBreakfast & Dinner\nPrivate Transfers',
      excludedText: 'Personal Expenses\nEntry Tickets',
      imageUrl: PACKAGE_IMAGE_PRESETS[0].url,
      status: 'Active',
    });
    setFormOpen(true);
  };

  const openEditModal = (pkg: TourPackage) => {
    setEditingPackage(pkg);
    setForm({
      name: pkg.name,
      destination: pkg.destination,
      days: pkg.days,
      nights: pkg.nights,
      description: pkg.description,
      itineraryText: pkg.itinerary.join('\n'),
      hotelDetails: pkg.hotelDetails,
      vehicleDetails: pkg.vehicleDetails,
      pricePerPerson: pkg.pricePerPerson,
      minPersons: pkg.minPersons,
      maxPersons: pkg.maxPersons,
      includedText: pkg.includedServices.join('\n'),
      excludedText: pkg.excludedServices.join('\n'),
      imageUrl: pkg.imageUrl,
      status: pkg.status,
    });
    setFormOpen(true);
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1572864) {
      showToast('error', 'Image too large', 'Please select an image under 1.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const result = reader.result;
        setForm((prev) => ({ ...prev, imageUrl: result }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.destination.trim() || form.pricePerPerson <= 0) {
      showToast('error', 'Required fields missing', 'Package Name, Destination, and Price are required.');
      return;
    }
    const payload = {
      name: form.name.trim(),
      destination: form.destination.trim(),
      days: Number(form.days) || 1,
      nights: Number(form.nights) || 0,
      description: form.description.trim(),
      itinerary: form.itineraryText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      hotelDetails: form.hotelDetails.trim(),
      vehicleDetails: form.vehicleDetails.trim(),
      pricePerPerson: Number(form.pricePerPerson),
      minPersons: Number(form.minPersons) || 1,
      maxPersons: Number(form.maxPersons) || 10,
      includedServices: form.includedText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      excludedServices: form.excludedText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      imageUrl: form.imageUrl || PACKAGE_IMAGE_PRESETS[0].url,
      status: form.status,
    };

    if (editingPackage) {
      updatePackage(editingPackage.id, payload);
    } else {
      addPackage(payload);
    }
    setFormOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[210px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search packages or destinations..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>

          <select
            value={destinationFilter}
            onChange={(e) => setDestinationFilter(e.target.value)}
            aria-label="Filter by destination"
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="All">All Destinations</option>
            {destinations.map((dest) => (
              <option key={dest} value={dest}>
                {dest}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="All">All Statuses</option>
            {PACKAGE_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Add Package</span>
        </button>
      </div>

      {filteredPackages.length === 0 ? (
        <EmptyState
          icon={<MapIcon className="w-6 h-6" />}
          title="No tour packages found"
          description="Create your first curated itinerary with pricing, hotels, and destination photos."
          actionLabel="Add Package"
          onAction={openCreateModal}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredPackages.map((pkg) => (
            <div
              key={pkg.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col"
            >
              <div className="relative aspect-[4/3] bg-slate-100 dark:bg-slate-800 overflow-hidden">
                {pkg.imageUrl ? (
                  <img
                    src={pkg.imageUrl}
                    alt={`${pkg.name} - ${pkg.destination}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-400">
                    <MapPin className="w-10 h-10" />
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/75 to-transparent" />
                <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between text-white">
                  <span className="text-xs font-medium flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {pkg.destination}
                  </span>
                  <span className="text-xs font-mono">
                    {pkg.days}D / {pkg.nights}N
                  </span>
                </div>
              </div>

              <div className="p-5 flex-1 flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-mono text-slate-400">{pkg.id}</p>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                      {pkg.name}
                    </h3>
                  </div>
                  <StatusBadge status={pkg.status} />
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 line-clamp-2 flex-1">
                  {pkg.description}
                </p>

                <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] text-slate-500">Per Person</p>
                    <p className="text-lg font-bold font-mono tabular-nums text-green-600 dark:text-green-400">
                      {formatCurrency(pkg.pricePerPerson, currency)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setViewingPackage(pkg)}
                      title="View Itinerary"
                      className="p-2 rounded-lg text-slate-500 hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-950/50"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(pkg)}
                      title="Edit Package"
                      className="p-2 rounded-lg text-slate-500 hover:text-yellow-700 hover:bg-yellow-50 dark:hover:bg-yellow-950/50"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingPackage(pkg)}
                      title="Delete Package"
                      className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Package Details Modal */}
      <Modal
        open={!!viewingPackage}
        onClose={() => setViewingPackage(null)}
        title={viewingPackage ? viewingPackage.name : ''}
        subtitle={
          viewingPackage
            ? `${viewingPackage.id} · ${viewingPackage.destination} · ${viewingPackage.days} Days / ${viewingPackage.nights} Nights`
            : ''
        }
        maxWidthClass="max-w-3xl"
      >
        {viewingPackage && (
          <div className="space-y-5">
            <div className="aspect-[16/9] max-h-64 w-full rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800">
              <img
                src={viewingPackage.imageUrl}
                alt={viewingPackage.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-red-600" /> {viewingPackage.days}D /{' '}
                  {viewingPackage.nights}N
                </span>
                <span className="flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-green-600" /> {viewingPackage.minPersons}–
                  {viewingPackage.maxPersons} Persons
                </span>
                <StatusBadge status={viewingPackage.status} />
              </div>
              <p className="text-lg font-bold font-mono tabular-nums text-green-600 dark:text-green-400">
                {formatCurrency(viewingPackage.pricePerPerson, currency)} / person
              </p>
            </div>

            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {viewingPackage.description}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <p className="font-semibold text-slate-700 dark:text-slate-200">Hotel Details</p>
                <p className="text-slate-600 dark:text-slate-400 mt-1">
                  {viewingPackage.hotelDetails || '—'}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <p className="font-semibold text-slate-700 dark:text-slate-200">Vehicle Details</p>
                <p className="text-slate-600 dark:text-slate-400 mt-1">
                  {viewingPackage.vehicleDetails || '—'}
                </p>
              </div>
            </div>

            {viewingPackage.itinerary.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                  Day-by-Day Itinerary
                </h4>
                <ol className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {viewingPackage.itinerary.map((step, idx) => (
                    <li
                      key={idx}
                      className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800"
                    >
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <h4 className="font-semibold text-green-700 dark:text-green-400 mb-1.5">
                  Included Services
                </h4>
                <ul className="space-y-1">
                  {viewingPackage.includedServices.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-1.5 text-slate-600 dark:text-slate-300"
                    >
                      <Check className="w-3.5 h-3.5 text-green-600 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="font-semibold text-red-700 dark:text-red-400 mb-1.5">
                  Excluded Services
                </h4>
                <ul className="space-y-1">
                  {viewingPackage.excludedServices.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-1.5 text-slate-600 dark:text-slate-300"
                    >
                      <X className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Add / Edit Package Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={
          editingPackage ? `Edit Package · ${editingPackage.id}` : `Add Tour Package · ${nextPackageId}`
        }
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Package Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Destination *
              </label>
              <input
                type="text"
                required
                value={form.destination}
                onChange={(e) => setForm((prev) => ({ ...prev, destination: e.target.value }))}
                placeholder="e.g. Darjeeling, Gangtok"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Days
              </label>
              <input
                type="number"
                min={1}
                value={form.days}
                onChange={(e) => setForm((prev) => ({ ...prev, days: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nights
              </label>
              <input
                type="number"
                min={0}
                value={form.nights}
                onChange={(e) => setForm((prev) => ({ ...prev, nights: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Price/Pax ({currency}) *
              </label>
              <input
                type="number"
                min={1}
                required
                value={form.pricePerPerson}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, pricePerPerson: Number(e.target.value) }))
                }
                className="w-full px-3 py-2 text-sm font-mono font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Min Pax
              </label>
              <input
                type="number"
                min={1}
                value={form.minPersons}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, minPersons: Number(e.target.value) }))
                }
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Max Pax
              </label>
              <input
                type="number"
                min={1}
                value={form.maxPersons}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, maxPersons: Number(e.target.value) }))
                }
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, status: e.target.value as PackageStatus }))
                }
                className="w-full px-2.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                {PACKAGE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Package Image
              </span>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
                <Upload className="w-3.5 h-3.5 text-red-600" />
                <span>Upload Image</span>
                <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              {PACKAGE_IMAGE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, imageUrl: preset.url }))}
                  className={`flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md border transition-colors ${
                    form.imageUrl === preset.url
                      ? 'border-red-600 bg-yellow-50 dark:bg-red-950/60 text-red-700 dark:text-yellow-300 font-semibold'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <img src={preset.url} alt={preset.label} className="w-5 h-5 rounded object-cover" />
                  <span>{preset.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Package Description
            </label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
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
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Day-by-Day Itinerary (one day per line)
            </label>
            <textarea
              rows={3}
              value={form.itineraryText}
              onChange={(e) => setForm((prev) => ({ ...prev, itineraryText: e.target.value }))}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Included Services (one per line)
              </label>
              <textarea
                rows={3}
                value={form.includedText}
                onChange={(e) => setForm((prev) => ({ ...prev, includedText: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Excluded Services (one per line)
              </label>
              <textarea
                rows={3}
                value={form.excludedText}
                onChange={(e) => setForm((prev) => ({ ...prev, excludedText: e.target.value }))}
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
              {editingPackage ? 'Save Package' : 'Create Package'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deletingPackage}
        onClose={() => setDeletingPackage(null)}
        onConfirm={() => {
          if (deletingPackage) deletePackage(deletingPackage.id);
        }}
        title="Delete Tour Package"
        message={
          deletingPackage
            ? `Delete package "${deletingPackage.name}" (${deletingPackage.id})? Existing bookings referencing this package will retain their itinerary details.`
            : ''
        }
      />
    </div>
  );
}
