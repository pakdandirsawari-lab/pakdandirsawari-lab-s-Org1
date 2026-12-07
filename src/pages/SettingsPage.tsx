import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Building2,
  Check,
  Copy,
  Database,
  Download,
  FileText,
  History,
  Lock,
  Moon,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MonthlyPdfModal } from '../components/MonthlyPdfModal';
import { useApp } from '../context/AppContext';
import type { AgencySettings } from '../types';
import { getTodayISO } from '../utils/formatters';
import { ActivityLogsSection } from './ActivityLogsSection';

export function SettingsPage() {
  const {
    db,
    currentUser,
    updateSettings,
    updateUserProfile,
    updateUserPassword,
    exportBackup,
    importBackup,
    resetDemoData,
    clearDemoData,
    showToast,
  } = useApp();

  const [agencyForm, setAgencyForm] = useState<AgencySettings>({ ...db.settings });
  const [profileForm, setProfileForm] = useState({
    name: currentUser?.name || '',
    email: currentUser?.email || '',
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [activeTab, setActiveTab] = useState<'general' | 'logs'>('general');
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'reset' | 'clear' | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);
  const [lastBackupInfo, setLastBackupInfo] = useState<{
    fileName: string;
    sizeKb: string;
    totalRecords: number;
  } | null>(null);

  const handleAgencySubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!agencyForm.agencyName.trim()) {
      showToast('error', 'Agency Name is required.');
      return;
    }
    updateSettings(agencyForm);
  };

  const handleLogoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1048576) {
      showToast('error', 'Logo too large', 'Please upload an image smaller than 1 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const url = reader.result;
        setAgencyForm((prev) => ({ ...prev, agencyLogoUrl: url }));
        updateSettings({ agencyLogoUrl: url });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleProfileSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!profileForm.name.trim() || !profileForm.email.trim()) {
      showToast('error', 'Name and Email are required.');
      return;
    }
    updateUserProfile(profileForm.name, profileForm.email);
  };

  const handlePasswordSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (passwordForm.newPassword.length < 6) {
      showToast('error', 'Password too short', 'Minimum 6 characters required.');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      showToast('error', 'Passwords do not match');
      return;
    }
    if (updateUserPassword(passwordForm.currentPassword, passwordForm.newPassword)) {
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    }
  };

  const totalRecords =
    db.bookings.length +
    db.customers.length +
    db.payments.length +
    db.expenses.length +
    db.packages.length +
    db.staff.length +
    db.staffPayments.length +
    db.partners.length +
    db.users.length;

  const handleExportJson = () => {
    const json = exportBackup();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const sizeKb = (blob.size / 1024).toFixed(1);
    const fileName = `yatraledger-backup-${getTodayISO()}.json`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setLastBackupInfo({ fileName, sizeKb, totalRecords });
    showToast('success', 'Full JSON backup exported', `${totalRecords} records (${sizeKb} KB) downloaded to ${fileName}.`);
  };

  const handleCopyJson = async () => {
    try {
      const json = exportBackup();
      await navigator.clipboard.writeText(json);
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 2000);
      showToast('success', 'JSON copied to clipboard', `${totalRecords} records ready to paste.`);
    } catch {
      showToast('error', 'Clipboard unavailable', 'Please use Export JSON Backup to download the file.');
    }
  };

  const handleRestoreJson = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        importBackup(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setActiveTab('general')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
              activeTab === 'general'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>General &amp; Backup</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('logs')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
              activeTab === 'logs'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Logs</span>
            <span className="px-1.5 py-0.5 text-[10px] font-bold tabular-nums rounded bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
              {(db.activityLogs || []).length}
            </span>
          </button>
        </div>
      </div>

      {activeTab === 'logs' ? (
        <ActivityLogsSection />
      ) : (
        <>
          {/* Agency Profile & Localization */}
          <form
            onSubmit={handleAgencySubmit}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <Building2 className="w-5 h-5 text-red-600" />
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Agency Profile &amp; Localization
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Appears in the sidebar, payment receipts, and printable booking vouchers
                  </p>
                </div>
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700"
              >
                Save Agency Details
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              {agencyForm.agencyLogoUrl ? (
                <img
                  src={agencyForm.agencyLogoUrl}
                  alt="Agency logo"
                  className="w-14 h-14 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                />
              ) : (
                <div className="w-14 h-14 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs text-slate-400">
                  Logo
                </div>
              )}
              <div className="flex items-center gap-2.5">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Agency Logo</span>
                  <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                </label>
                {agencyForm.agencyLogoUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setAgencyForm((prev) => ({ ...prev, agencyLogoUrl: '' }));
                      updateSettings({ agencyLogoUrl: '' });
                    }}
                    className="px-3 py-1.5 text-xs text-red-600 hover:underline"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Agency Name *
                </label>
                <input
                  type="text"
                  required
                  value={agencyForm.agencyName}
                  onChange={(e) => setAgencyForm((prev) => ({ ...prev, agencyName: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  GST Number
                </label>
                <input
                  type="text"
                  value={agencyForm.gstNumber}
                  onChange={(e) => setAgencyForm((prev) => ({ ...prev, gstNumber: e.target.value }))}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={agencyForm.phone}
                  onChange={(e) => setAgencyForm((prev) => ({ ...prev, phone: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  WhatsApp Number
                </label>
                <input
                  type="text"
                  value={agencyForm.whatsapp}
                  onChange={(e) => setAgencyForm((prev) => ({ ...prev, whatsapp: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Official Email
                </label>
                <input
                  type="email"
                  value={agencyForm.email}
                  onChange={(e) => setAgencyForm((prev) => ({ ...prev, email: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Currency Symbol
                  </label>
                  <select
                    value={agencyForm.currencySymbol}
                    onChange={(e) =>
                      setAgencyForm((prev) => ({
                        ...prev,
                        currencySymbol: e.target.value,
                        currencyCode: e.target.value === '₹' ? 'INR' : 'USD',
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="₹">₹ (INR)</option>
                    <option value="$">$ (USD)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Date Format
                  </label>
                  <select
                    value={agencyForm.dateFormat}
                    onChange={(e) =>
                      setAgencyForm((prev) => ({
                        ...prev,
                        dateFormat: e.target.value as AgencySettings['dateFormat'],
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="DD-MM-YYYY">DD-MM-YYYY</option>
                    <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                    <option value="MM-DD-YYYY">MM-DD-YYYY</option>
                  </select>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Office Address
                </label>
                <input
                  type="text"
                  value={agencyForm.address}
                  onChange={(e) => setAgencyForm((prev) => ({ ...prev, address: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            </div>
          </form>

          {/* Profile & Password Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={handleProfileSubmit}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
                <User className="w-5 h-5 text-green-600" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  User Profile &amp; Theme
                </h3>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  value={profileForm.name}
                  onChange={(e) => setProfileForm((prev) => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Login Email
                </label>
                <input
                  type="email"
                  required
                  value={profileForm.email}
                  onChange={(e) => setProfileForm((prev) => ({ ...prev, email: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Interface Theme
                </span>
                <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => updateSettings({ theme: 'light' })}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md ${
                      db.settings.theme === 'light'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" /> Light
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSettings({ theme: 'dark' })}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md ${
                      db.settings.theme === 'dark'
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'text-slate-500'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" /> Dark
                  </button>
                </div>
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700"
              >
                Update Profile
              </button>
            </form>

            <form
              onSubmit={handlePasswordSubmit}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
                <Lock className="w-5 h-5 text-yellow-600" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Change Password
                </h3>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={passwordForm.currentPassword}
                  onChange={(e) =>
                    setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={passwordForm.newPassword}
                  onChange={(e) =>
                    setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={passwordForm.confirmPassword}
                  onChange={(e) =>
                    setPasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-green-600 text-white hover:bg-green-700"
              >
                Update Password
              </button>
            </form>
          </div>

          {/* Data Storage & Backup */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <Database className="w-5 h-5 text-green-600 shrink-0" />
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Data Storage &amp; Full JSON Backup
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Download a complete, structured JSON snapshot of all agency collections, user
                    accounts, and settings for local backup or restore.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800">
                {totalRecords} Total Records
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {[
                { label: 'Bookings', count: db.bookings.length, accent: 'border-l-red-500' },
                { label: 'Customers', count: db.customers.length, accent: 'border-l-green-500' },
                { label: 'Payments', count: db.payments.length, accent: 'border-l-green-600' },
                { label: 'Expenses', count: db.expenses.length, accent: 'border-l-yellow-500' },
                { label: 'Tour Packages', count: db.packages.length, accent: 'border-l-red-600' },
                { label: 'Staff Members', count: db.staff.length, accent: 'border-l-yellow-600' },
                { label: 'Salary Payouts', count: db.staffPayments.length, accent: 'border-l-green-500' },
                { label: 'Partners', count: db.partners.length, accent: 'border-l-yellow-500' },
                { label: 'Admin Users', count: db.users.length, accent: 'border-l-red-500' },
                { label: 'Activity Logs', count: (db.activityLogs || []).length, accent: 'border-l-blue-500' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className={`px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 border-l-4 ${stat.accent} flex items-center justify-between gap-2`}
                >
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
                    {stat.label}
                  </span>
                  <span className="text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {stat.count}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setPdfModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors"
              >
                <FileText className="w-4 h-4" />
                <span>Month-wise PDF Export</span>
              </button>

              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-green-600 text-white hover:bg-green-700 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Export Full JSON Backup</span>
              </button>

              <button
                type="button"
                onClick={handleCopyJson}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg border border-green-300 dark:border-green-800 text-green-700 dark:text-green-300 bg-green-50/70 hover:bg-green-100 dark:bg-green-950/30 dark:hover:bg-green-950/50 transition-colors"
              >
                {copiedJson ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedJson ? 'Copied JSON' : 'Copy JSON'}</span>
              </button>

              <label className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                <Upload className="w-4 h-4 text-red-600" />
                <span>Restore JSON Backup</span>
                <input type="file" accept="application/json" onChange={handleRestoreJson} className="hidden" />
              </label>

              <button
                type="button"
                onClick={() => setConfirmAction('clear')}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-yellow-300 dark:border-yellow-800 text-yellow-800 dark:text-yellow-300 bg-yellow-50/70 hover:bg-yellow-100 dark:bg-yellow-950/30 dark:hover:bg-yellow-950/50"
              >
                <Trash2 className="w-4 h-4" />
                <span>Clear Demo Records</span>
              </button>

              <button
                type="button"
                onClick={() => setConfirmAction('reset')}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset to Demo Data</span>
              </button>
            </div>

            {lastBackupInfo && (
              <p className="text-xs text-green-700 dark:text-green-300 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 rounded-lg px-3 py-2">
                Downloaded <span className="font-mono font-semibold">{lastBackupInfo.fileName}</span> (
                {lastBackupInfo.sizeKb} KB, {lastBackupInfo.totalRecords} records across all
                collections + agency settings).
              </p>
            )}
          </div>

          <ConfirmDialog
            open={confirmAction !== null}
            onClose={() => setConfirmAction(null)}
            onConfirm={() => {
              if (confirmAction === 'reset') resetDemoData();
              if (confirmAction === 'clear') clearDemoData();
            }}
            title={
              confirmAction === 'reset' ? 'Reset All Data to Demo' : 'Clear Demo Sample Data'
            }
            confirmLabel={confirmAction === 'reset' ? 'Reset All Data' : 'Clear Demo Records'}
            message={
              confirmAction === 'reset'
                ? 'This will replace all current browser data with the original Indian travel agency demo dataset.'
                : 'This will remove all initial sample demo records while keeping any real customers, bookings, payments, expenses, or packages you added.'
            }
          />
        </>
      )}

      <MonthlyPdfModal open={pdfModalOpen} onClose={() => setPdfModalOpen(false)} />
    </div>
  );
}
