import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type {
  ActivityEntity,
  ActivityLog,
  ActivitySeverity,
  AgencySettings,
  AppRoute,
  Booking,
  Customer,
  DashboardData,
  Expense,
  Partner,
  Payment,
  PaymentMethod,
  StaffMember,
  StaffPayment,
  ToastMessage,
  TourPackage,
  TourismDatabase,
  User,
} from '../types';
import { computeDashboardData } from '../utils/calculations';
import {
  generateMonthlyBookingId,
  generateSequentialId,
  getTodayISO,
  parseBookingMonthPrefix,
} from '../utils/formatters';
import {
  dbStore,
  extractDbBookingIds,
  getKnownBookingIdsForSequence,
  getSavedSessionUserId,
  migrateLegacyBookingIds,
  recordBookingIdsToHighWater,
  saveSessionUserId,
} from '../utils/storage';
import { loadDatabaseFromSupabase, supabaseSync } from '../utils/supabaseSync';

export interface AppContextValue {
  db: TourismDatabase;
  currentUser: User | null;
  activeRoute: AppRoute;
  setActiveRoute: (route: AppRoute) => void;
  globalSearch: string;
  setGlobalSearch: (search: string) => void;
  isLoading: boolean;
  dashboardData: DashboardData;
  refreshDashboardData: () => void;
  toasts: ToastMessage[];
  showToast: (type: ToastMessage['type'], title: string, description?: string) => void;
  dismissToast: (id: string) => void;
  login: (email: string, password: string) => boolean;
  logout: () => void;
  updateUserProfile: (name: string, email: string) => void;
  updateUserPassword: (currentPassword: string, newPassword: string) => boolean;
  addCustomer: (data: Omit<Customer, 'id' | 'createdAt' | 'isDemo'>) => Customer;
  updateCustomer: (id: string, patch: Partial<Customer>) => void;
  deleteCustomer: (id: string) => void;
  addBooking: (params: {
    booking: Omit<Booking, 'id' | 'createdAt' | 'isDemo'>;
    advancePayment?: number;
    advanceMethod?: PaymentMethod;
    advanceRef?: string;
  }) => Booking | null;
  updateBooking: (id: string, patch: Partial<Booking>) => void;
  deleteBooking: (id: string) => void;
  addPayment: (data: Omit<Payment, 'id' | 'createdAt' | 'isDemo'>) => Payment;
  updatePayment: (id: string, patch: Partial<Payment>) => void;
  deletePayment: (id: string) => void;
  addExpense: (data: Omit<Expense, 'id' | 'createdAt' | 'isDemo'>) => Expense;
  updateExpense: (id: string, patch: Partial<Expense>) => void;
  deleteExpense: (id: string) => void;
  addPackage: (data: Omit<TourPackage, 'id' | 'createdAt' | 'isDemo'>) => TourPackage;
  updatePackage: (id: string, patch: Partial<TourPackage>) => void;
  deletePackage: (id: string) => void;
  addStaff: (data: Omit<StaffMember, 'id' | 'createdAt' | 'isDemo'>) => StaffMember;
  updateStaff: (id: string, patch: Partial<StaffMember>) => void;
  deleteStaff: (id: string) => void;
  payStaffSalary: (data: {
    staffId: string;
    paymentDate: string;
    salaryMonth: string;
    amount: number;
    method: PaymentMethod;
    notes: string;
  }) => StaffPayment;
  addPartner: (data: Omit<Partner, 'id' | 'createdAt' | 'isDemo'>) => Partner;
  updatePartner: (id: string, patch: Partial<Partner>) => void;
  deletePartner: (id: string) => void;
  updateSettings: (patch: Partial<AgencySettings>) => void;
  recordActivityLog: (
    entity: ActivityEntity,
    action: string,
    details: string,
    severity?: ActivitySeverity,
    entityId?: string
  ) => void;
  clearActivityLogs: () => void;
  resetDemoData: () => void;
  clearDemoData: () => void;
  exportBackup: () => string;
  importBackup: (jsonStr: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<TourismDatabase>(() => dbStore.load());
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    const saved = getSavedSessionUserId();
    if (saved === '__signed_out__') return null;
    return saved || 'USR-001';
  });
  const [activeRoute, setActiveRoute] = useState<AppRoute>('dashboard');
  const [globalSearch, setGlobalSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await loadDatabaseFromSupabase(db.settings, db.users);
        if (!active) return;
        if (res.status === 'ok' && res.data) {
          const { db: migrated, changed, idMap } = migrateLegacyBookingIds(res.data);
          recordBookingIdsToHighWater(extractDbBookingIds(migrated));
          setDb(migrated);
          dbStore.save(migrated);
          if (changed) {
            void supabaseSync.syncRenamedBookings(idMap, migrated);
          }
        } else if (res.status === 'empty') {
          await supabaseSync.syncFullDatabase(db);
        } else if (res.status === 'schema_missing') {
          console.info(
            '[Supabase] Tables not found yet. Run supabase/schema.sql in your Supabase SQL Editor to enable cloud persistence.'
          );
        } else if (res.status === 'error') {
          console.warn('[Supabase] Sync warning:', res.errorMessage);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const isDark = db.settings.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
  }, [db.settings.theme]);

  const mutateDb = useCallback((updater: (prev: TourismDatabase) => TourismDatabase) => {
    setDb((prev) => {
      const next = updater(prev);
      dbStore.save(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'yatraledger_tourism_db_v1') {
        setDb(dbStore.load());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const refreshDashboardData = useCallback(() => {
    const loaded = dbStore.load();
    setDb(loaded);
    loadDatabaseFromSupabase(loaded.settings, loaded.users).then((res) => {
      if (res.status === 'ok' && res.data) {
        const { db: migrated, changed, idMap } = migrateLegacyBookingIds(res.data);
        recordBookingIdsToHighWater(extractDbBookingIds(migrated));
        setDb(migrated);
        dbStore.save(migrated);
        if (changed) {
          void supabaseSync.syncRenamedBookings(idMap, migrated);
        }
      }
    });
  }, []);

  const dashboardData = useMemo(() => computeDashboardData(db), [db]);

  const showToast = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, title, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const currentUser = db.users.find((u) => u.id === currentUserId) || null;

  const createLogEntry = useCallback(
    (
      entity: ActivityEntity,
      action: string,
      details: string,
      severity: ActivitySeverity,
      entityId?: string,
      actorOverride?: { name: string; role: string }
    ): ActivityLog => {
      const actor = actorOverride || {
        name: currentUser?.name || 'Administrator',
        role: currentUser?.role || 'Administrator',
      };
      return {
        id: `LOG-${Date.now().toString(36).toUpperCase()}-${Math.random()
          .toString(36)
          .slice(2, 6)
          .toUpperCase()}`,
        timestamp: new Date().toISOString(),
        actorName: actor.name,
        actorRole: actor.role,
        entity,
        entityId,
        action,
        details,
        severity,
        isDemo: false,
      };
    },
    [currentUser]
  );

  const login = useCallback(
    (email: string, password: string) => {
      const user = db.users.find(
        (u) => u.email.trim().toLowerCase() === email.trim().toLowerCase() && u.passwordHash === password
      );
      if (!user) {
        showToast('error', 'Invalid credentials', 'Please check your email and password.');
        return false;
      }
      setCurrentUserId(user.id);
      saveSessionUserId(user.id);
      const updatedUser: User = { ...user, lastLoginAt: getTodayISO() };
      mutateDb((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === user.id ? updatedUser : u)),
      }));
      supabaseSync.upsertUser(updatedUser);
      showToast('success', `Welcome back, ${user.name}`);
      return true;
    },
    [db.users, mutateDb, showToast]
  );

  const logout = useCallback(() => {
    setCurrentUserId(null);
    saveSessionUserId('__signed_out__');
    showToast('info', 'Signed out', 'Your session has been locked.');
  }, [showToast]);

  const updateUserProfile = useCallback(
    (name: string, email: string) => {
      if (!currentUserId) return;
      const initials = name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join('');
      const existing = db.users.find((u) => u.id === currentUserId);
      const updatedUser = existing
        ? { ...existing, name: name.trim(), email: email.trim(), avatarInitials: initials || 'AD' }
        : null;
      const log = createLogEntry(
        'Security',
        'Profile Updated',
        `Updated admin profile to ${name.trim()} (${email.trim()}).`,
        'update',
        currentUserId
      );
      mutateDb((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUserId
            ? { ...u, name: name.trim(), email: email.trim(), avatarInitials: initials || 'AD' }
            : u
        ),
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      if (updatedUser) supabaseSync.upsertUser(updatedUser);
      supabaseSync.upsertActivityLog(log);
      showToast('success', 'Profile updated');
    },
    [createLogEntry, currentUserId, db.users, mutateDb, showToast]
  );

  const updateUserPassword = useCallback(
    (currentPassword: string, newPassword: string) => {
      if (!currentUserId) return false;
      const user = db.users.find((u) => u.id === currentUserId);
      if (!user || user.passwordHash !== currentPassword) {
        showToast('error', 'Current password incorrect');
        return false;
      }
      const updatedUser: User = { ...user, passwordHash: newPassword };
      const log = createLogEntry(
        'Security',
        'Password Changed',
        `Password updated for account ${user.email}.`,
        'system',
        user.id
      );
      mutateDb((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === currentUserId ? { ...u, passwordHash: newPassword } : u)),
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      supabaseSync.upsertUser(updatedUser);
      supabaseSync.upsertActivityLog(log);
      showToast('success', 'Password changed successfully');
      return true;
    },
    [createLogEntry, currentUserId, db.users, mutateDb, showToast]
  );

  const addCustomer = useCallback(
    (data: Omit<Customer, 'id' | 'createdAt' | 'isDemo'>) => {
      const id = generateSequentialId('CUST-', db.customers.map((c) => c.id), 3);
      const record: Customer = { ...data, id, createdAt: getTodayISO(), isDemo: false };
      const log = createLogEntry(
        'Customer',
        'Customer Added',
        `Added customer ${record.fullName}${record.city ? ` (${record.city})` : ''}.`,
        'create',
        id
      );
      mutateDb((prev) => ({
        ...prev,
        customers: [record, ...prev.customers],
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      supabaseSync.upsertCustomer(record);
      supabaseSync.upsertActivityLog(log);
      showToast('success', 'Customer added', `${record.fullName} (${record.id})`);
      return record;
    },
    [createLogEntry, db.customers, mutateDb, showToast]
  );

  const updateCustomer = useCallback(
    (id: string, patch: Partial<Customer>) => {
      const existing = db.customers.find((c) => c.id === id);
      const updated = existing ? { ...existing, ...patch } : null;
      const syncedBookings = db.bookings
        .filter((b) => b.customerId === id)
        .map((b) => ({
          ...b,
          customerName: patch.fullName ?? b.customerName,
          customerPhone: patch.phone ?? b.customerPhone,
          customerEmail: patch.email ?? b.customerEmail,
        }));
      const syncedPayments = db.payments
        .filter((p) => p.customerId === id)
        .map((p) => ({
          ...p,
          customerName: patch.fullName ?? p.customerName,
        }));
      const log = createLogEntry(
        'Customer',
        'Customer Updated',
        `Updated customer profile for ${updated?.fullName || id}.`,
        'update',
        id
      );
      mutateDb((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        bookings: prev.bookings.map((b) =>
          b.customerId === id
            ? {
                ...b,
                customerName: patch.fullName ?? b.customerName,
                customerPhone: patch.phone ?? b.customerPhone,
                customerEmail: patch.email ?? b.customerEmail,
              }
            : b
        ),
        payments: prev.payments.map((p) =>
          p.customerId === id ? { ...p, customerName: patch.fullName ?? p.customerName } : p
        ),
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      if (updated) supabaseSync.upsertCustomer(updated);
      if (syncedBookings.length > 0) supabaseSync.upsertBookings(syncedBookings);
      if (syncedPayments.length > 0) supabaseSync.upsertPayments(syncedPayments);
      supabaseSync.upsertActivityLog(log);
      showToast('success', 'Customer updated');
    },
    [createLogEntry, db.bookings, db.customers, db.payments, mutateDb, showToast]
  );

  const deleteCustomer = useCallback(
    (id: string) => {
      const existing = db.customers.find((c) => c.id === id);
      const log = createLogEntry(
        'Customer',
        'Customer Deleted',
        `Deleted customer ${existing?.fullName || id} (${id}).`,
        'delete',
        id
      );
      mutateDb((prev) => ({
        ...prev,
        customers: prev.customers.filter((c) => c.id !== id),
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      supabaseSync.deleteCustomer(id);
      supabaseSync.upsertActivityLog(log);
      showToast('success', 'Customer deleted');
    },
    [createLogEntry, db.customers, mutateDb, showToast]
  );

  const addBooking = useCallback(
    ({
      booking,
      advancePayment = 0,
      advanceMethod = 'UPI' as PaymentMethod,
      advanceRef = '',
    }: {
      booking: Omit<Booking, 'id' | 'createdAt' | 'isDemo'>;
      advancePayment?: number;
      advanceMethod?: PaymentMethod;
      advanceRef?: string;
    }) => {
      if (
        !booking.bookingDate?.trim() ||
        !parseBookingMonthPrefix(booking.bookingDate) ||
        (!booking.customerName?.trim() && !booking.destination?.trim())
      ) {
        showToast(
          'error',
          'Booking Date required',
          'Blank booking rows or missing Booking Dates cannot generate a Booking ID.'
        );
        return null;
      }
      const id = generateMonthlyBookingId(
        booking.bookingDate,
        getKnownBookingIdsForSequence(db),
        3
      );
      if (!id) {
        showToast('error', 'Invalid Booking Date', 'Could not generate Booking ID.');
        return null;
      }
      recordBookingIdsToHighWater([id]);
      const record: Booking = { ...booking, id, createdAt: getTodayISO(), isDemo: false };
      let paymentRecord: Payment | null = null;
      if (advancePayment > 0) {
        paymentRecord = {
          id: generateSequentialId('PAY-', db.payments.map((p) => p.id), 3),
          bookingId: id,
          customerId: booking.customerId,
          customerName: booking.customerName,
          paymentDate: booking.bookingDate || getTodayISO(),
          amount: advancePayment,
          method: advanceMethod,
          transactionRef: advanceRef || `ADV-${id}`,
          notes: 'Advance payment recorded at booking creation',
          createdAt: getTodayISO(),
          isDemo: false,
        };
      }
      const logs: ActivityLog[] = [
        createLogEntry(
          'Booking',
          'Booking Created',
          `Created booking ${id} for ${booking.customerName} (${booking.destination}, ${
            db.settings.currencySymbol
          }${booking.totalCost.toLocaleString('en-IN')}, Status: ${booking.status}).`,
          'create',
          id
        ),
      ];
      if (paymentRecord) {
        logs.unshift(
          createLogEntry(
            'Payment',
            'Payment Added',
            `Recorded advance payment of ${db.settings.currencySymbol}${paymentRecord.amount.toLocaleString(
              'en-IN'
            )} via ${paymentRecord.method} for booking ${id}.`,
            'create',
            paymentRecord.id
          )
        );
      }
      mutateDb((prev) => ({
        ...prev,
        bookings: [record, ...prev.bookings],
        payments: paymentRecord ? [paymentRecord, ...prev.payments] : prev.payments,
        activityLogs: [...logs, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      supabaseSync.upsertBooking(record);
      if (paymentRecord) supabaseSync.upsertPayment(paymentRecord);
      logs.forEach((l) => void supabaseSync.upsertActivityLog(l));
      showToast(
        'success',
        'Booking created',
        paymentRecord
          ? `${id} created with advance payment ${db.settings.currencySymbol}${advancePayment.toLocaleString('en-IN')}`
          : `${id} created successfully`
      );
      return record;
    },
    [createLogEntry, db, mutateDb, showToast]
  );

  const updateBooking = useCallback(
    (id: string, patch: Partial<Booking>) => {
      const existing = db.bookings.find((b) => b.id === id);
      const updated = existing ? { ...existing, ...patch } : null;
      const log =
        existing && patch.status && patch.status !== existing.status
          ? createLogEntry(
              'Booking',
              'Booking Status Changed',
              `${id} (${existing.customerName}) status changed from ${existing.status} to ${patch.status}.`,
              'status',
              id
            )
          : createLogEntry(
              'Booking',
              'Booking Updated',
              `Updated details for booking ${id}${existing ? ` (${existing.customerName})` : ''}.`,
              'update',
              id
            );
      mutateDb((prev) => ({
        ...prev,
        bookings: prev.bookings.map((b) => (b.id === id ? { ...b, ...patch } : b)),
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      if (updated) supabaseSync.upsertBooking(updated);
      supabaseSync.upsertActivityLog(log);
      showToast('success', 'Booking updated', id);
    },
    [createLogEntry, db.bookings, mutateDb, showToast]
  );

  const deleteBooking = useCallback(
    (id: string) => {
      const existing = db.bookings.find((b) => b.id === id);
      const linkedPaymentsCount = db.payments.filter((p) => p.bookingId === id).length;
      const log = createLogEntry(
        'Booking',
        'Booking Deleted',
        `Deleted booking ${id}${existing ? ` (${existing.customerName} — ${existing.destination})` : ''}${
          linkedPaymentsCount > 0 ? ` along with ${linkedPaymentsCount} linked payment(s)` : ''
        }.`,
        'delete',
        id
      );
      mutateDb((prev) => ({
        ...prev,
        bookings: prev.bookings.filter((b) => b.id !== id),
        payments: prev.payments.filter((p) => p.bookingId !== id),
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      supabaseSync.deleteBookingAndPayments(id);
      supabaseSync.upsertActivityLog(log);
      showToast('success', 'Booking deleted', `${id} and its linked payment records were removed.`);
    },
    [createLogEntry, db.bookings, db.payments, mutateDb, showToast]
  );

  const addPayment = useCallback(
    (data: Omit<Payment, 'id' | 'createdAt' | 'isDemo'>) => {
      const id = generateSequentialId('PAY-', db.payments.map((p) => p.id), 3);
      const record: Payment = { ...data, id, createdAt: getTodayISO(), isDemo: false };
      const log = createLogEntry(
        'Payment',
        'Payment Added',
        `Recorded ${db.settings.currencySymbol}${record.amount.toLocaleString('en-IN')} via ${
          record.method
        } for booking ${record.bookingId} (${record.customerName}).`,
        'create',
        id
      );
      mutateDb((prev) => ({
        ...prev,
        payments: [record, ...prev.payments],
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      supabaseSync.upsertPayment(record);
      supabaseSync.upsertActivityLog(log);
      showToast(
        'success',
        'Payment recorded',
        `${id} · ${db.settings.currencySymbol}${record.amount.toLocaleString('en-IN')}`
      );
      return record;
    },
    [createLogEntry, db.payments, db.settings.currencySymbol, mutateDb, showToast]
  );

  const updatePayment = useCallback(
    (id: string, patch: Partial<Payment>) => {
      const existing = db.payments.find((p) => p.id === id);
      const updated = existing ? { ...existing, ...patch } : null;
      const log = createLogEntry(
        'Payment',
        'Payment Updated',
        `Updated payment ${id}${
          updated
            ? ` (${db.settings.currencySymbol}${updated.amount.toLocaleString('en-IN')} · ${
                updated.bookingId
              })`
            : ''
        }.`,
        'update',
        id
      );
      mutateDb((prev) => ({
        ...prev,
        payments: prev.payments.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      if (updated) supabaseSync.upsertPayment(updated);
      supabaseSync.upsertActivityLog(log);
      showToast('success', 'Payment updated', id);
    },
    [createLogEntry, db.payments, db.settings.currencySymbol, mutateDb, showToast]
  );

  const deletePayment = useCallback(
    (id: string) => {
      const existing = db.payments.find((p) => p.id === id);
      const log = createLogEntry(
        'Payment',
        'Payment Deleted',
        `Deleted payment ${id}${
          existing
            ? ` (${db.settings.currencySymbol}${existing.amount.toLocaleString('en-IN')} from ${
                existing.customerName
              } for booking ${existing.bookingId})`
            : ''
        }.`,
        'delete',
        id
      );
      mutateDb((prev) => ({
        ...prev,
        payments: prev.payments.filter((p) => p.id !== id),
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      supabaseSync.deletePayment(id);
      supabaseSync.upsertActivityLog(log);
      showToast('success', 'Payment deleted');
    },
    [createLogEntry, db.payments, db.settings.currencySymbol, mutateDb, showToast]
  );

  const addExpense = useCallback(
    (data: Omit<Expense, 'id' | 'createdAt' | 'isDemo'>) => {
      const id = generateSequentialId('EXP-', db.expenses.map((e) => e.id), 3);
      const record: Expense = { ...data, id, createdAt: getTodayISO(), isDemo: false };
      const log = createLogEntry(
        'Expense',
        'Expense Added',
        `Logged ${record.category} expense of ${db.settings.currencySymbol}${record.amount.toLocaleString(
          'en-IN'
        )} for ${record.vendorName}${
          record.relatedBookingId ? ` (Booking ${record.relatedBookingId})` : ''
        }.`,
        'create',
        id
      );
      mutateDb((prev) => ({
        ...prev,
        expenses: [record, ...prev.expenses],
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      supabaseSync.upsertExpense(record);
      supabaseSync.upsertActivityLog(log);
      showToast(
        'success',
        'Expense logged',
        `${id} · ${db.settings.currencySymbol}${record.amount.toLocaleString('en-IN')}`
      );
      return record;
    },
    [createLogEntry, db.expenses, db.settings.currencySymbol, mutateDb, showToast]
  );

  const updateExpense = useCallback(
    (id: string, patch: Partial<Expense>) => {
      const existing = db.expenses.find((e) => e.id === id);
      const updated = existing ? { ...existing, ...patch } : null;
      const log =
        existing && patch.paidAmount !== undefined && patch.paidAmount !== (existing.paidAmount ?? existing.amount)
          ? createLogEntry(
              'Expense',
              'Vendor Settlement Updated',
              `Updated paid amount on ${id} (${existing.vendorName}) to ${
                db.settings.currencySymbol
              }${Number(patch.paidAmount).toLocaleString('en-IN')} of ${
                db.settings.currencySymbol
              }${(patch.amount ?? existing.amount).toLocaleString('en-IN')}.`,
              'status',
              id
            )
          : createLogEntry(
              'Expense',
              'Expense Updated',
              `Updated expense ${id}${existing ? ` (${existing.vendorName} — ${existing.category})` : ''}.`,
              'update',
              id
            );
      mutateDb((prev) => ({
        ...prev,
        expenses: prev.expenses.map((e) => (e.id === id ? { ...e, ...patch } : e)),
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      if (updated) supabaseSync.upsertExpense(updated);
      supabaseSync.upsertActivityLog(log);
      showToast('success', 'Expense updated', id);
    },
    [createLogEntry, db.expenses, db.settings.currencySymbol, mutateDb, showToast]
  );

  const deleteExpense = useCallback(
    (id: string) => {
      const existing = db.expenses.find((e) => e.id === id);
      const log = createLogEntry(
        'Expense',
        'Expense Deleted',
        `Deleted ${existing?.category || ''} expense ${id}${
          existing
            ? ` (${existing.vendorName} — ${db.settings.currencySymbol}${existing.amount.toLocaleString(
                'en-IN'
              )}${existing.relatedBookingId ? `, Booking ${existing.relatedBookingId}` : ''})`
            : ''
        }.`,
        'delete',
        id
      );
      mutateDb((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== id),
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      supabaseSync.deleteExpense(id);
      supabaseSync.upsertActivityLog(log);
      showToast('success', 'Expense deleted');
    },
    [createLogEntry, db.expenses, db.settings.currencySymbol, mutateDb, showToast]
  );

  const addPackage = useCallback(
    (data: Omit<TourPackage, 'id' | 'createdAt' | 'isDemo'>) => {
      const id = generateSequentialId('PKG-', db.packages.map((p) => p.id), 3);
      const record: TourPackage = { ...data, id, createdAt: getTodayISO(), isDemo: false };
      const log = createLogEntry(
        'Package',
        'Package Added',
        `Created tour package ${record.name} (${record.destination}, ${record.days}D/${record.nights}N).`,
        'create',
        id
      );
      mutateDb((prev) => ({
        ...prev,
        packages: [record, ...prev.packages],
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      supabaseSync.upsertPackage(record);
      supabaseSync.upsertActivityLog(log);
      showToast('success', 'Package added', `${record.name} (${id})`);
      return record;
    },
    [createLogEntry, db.packages, mutateDb, showToast]
  );

  const updatePackage = useCallback(
    (id: string, patch: Partial<TourPackage>) => {
      const existing = db.packages.find((p) => p.id === id);
      const updated = existing ? { ...existing, ...patch } : null;
      const log = createLogEntry(
        'Package',
        'Package Updated',
        `Updated tour package ${updated?.name || id}.`,
        'update',
        id
      );
      mutateDb((prev) => ({
        ...prev,
        packages: prev.packages.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      if (updated) supabaseSync.upsertPackage(updated);
      supabaseSync.upsertActivityLog(log);
      showToast('success', 'Package updated');
    },
    [createLogEntry, db.packages, mutateDb, showToast]
  );

  const deletePackage = useCallback(
    (id: string) => {
      const existing = db.packages.find((p) => p.id === id);
      const log = createLogEntry(
        'Package',
        'Package Deleted',
        `Deleted tour package ${existing?.name || id} (${id}).`,
        'delete',
        id
      );
      mutateDb((prev) => ({
        ...prev,
        packages: prev.packages.filter((p) => p.id !== id),
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      supabaseSync.deletePackage(id);
      supabaseSync.upsertActivityLog(log);
      showToast('success', 'Package deleted');
    },
    [createLogEntry, db.packages, mutateDb, showToast]
  );

  const addStaff = useCallback(
    (data: Omit<StaffMember, 'id' | 'createdAt' | 'isDemo'>) => {
      const id = generateSequentialId('STF-', db.staff.map((s) => s.id), 3);
      const record: StaffMember = { ...data, id, createdAt: getTodayISO(), isDemo: false };
      const log = createLogEntry(
        'Staff',
        'Staff Added',
        `Added staff member ${record.fullName} (${record.designation}).`,
        'create',
        id
      );
      mutateDb((prev) => ({
        ...prev,
        staff: [record, ...prev.staff],
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      supabaseSync.upsertStaff(record);
      supabaseSync.upsertActivityLog(log);
      showToast('success', 'Staff member added', record.fullName);
      return record;
    },
    [createLogEntry, db.staff, mutateDb, showToast]
  );

  const updateStaff = useCallback(
    (id: string, patch: Partial<StaffMember>) => {
      const existing = db.staff.find((s) => s.id === id);
      const updated = existing ? { ...existing, ...patch } : null;
      const log = createLogEntry(
        'Staff',
        'Staff Updated',
        `Updated staff record for ${updated?.fullName || id}.`,
        'update',
        id
      );
      mutateDb((prev) => ({
        ...prev,
        staff: prev.staff.map((s) => (s.id === id ? { ...s, ...patch } : s)),
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      if (updated) supabaseSync.upsertStaff(updated);
      supabaseSync.upsertActivityLog(log);
      showToast('success', 'Staff member updated');
    },
    [createLogEntry, db.staff, mutateDb, showToast]
  );

  const deleteStaff = useCallback(
    (id: string) => {
      const existing = db.staff.find((s) => s.id === id);
      const log = createLogEntry(
        'Staff',
        'Staff Removed',
        `Removed staff member ${existing?.fullName || id} (${id}).`,
        'delete',
        id
      );
      mutateDb((prev) => ({
        ...prev,
        staff: prev.staff.filter((s) => s.id !== id),
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      supabaseSync.deleteStaff(id);
      supabaseSync.upsertActivityLog(log);
      showToast('success', 'Staff member removed');
    },
    [createLogEntry, db.staff, mutateDb, showToast]
  );

  const payStaffSalary = useCallback(
    (data: {
      staffId: string;
      paymentDate: string;
      salaryMonth: string;
      amount: number;
      method: PaymentMethod;
      notes: string;
    }) => {
      const staffName = db.staff.find((s) => s.id === data.staffId)?.fullName || 'Staff Member';
      const expId = generateSequentialId('EXP-', db.expenses.map((e) => e.id), 3);
      const spayId = generateSequentialId('SPAY-', db.staffPayments.map((sp) => sp.id), 3);
      const expenseRecord: Expense = {
        id: expId,
        expenseDate: data.paymentDate,
        category: 'Staff Salary',
        description: `Salary Payout (${data.salaryMonth}) — ${staffName}`,
        vendorName: staffName,
        relatedStaffId: data.staffId,
        amount: data.amount,
        paymentMethod: data.method,
        notes: data.notes || 'Staff salary payout',
        createdAt: getTodayISO(),
        isDemo: false,
      };
      const staffPayRecord: StaffPayment = {
        id: spayId,
        staffId: data.staffId,
        staffName,
        paymentDate: data.paymentDate,
        salaryMonth: data.salaryMonth,
        amount: data.amount,
        method: data.method,
        expenseId: expId,
        notes: data.notes,
        createdAt: getTodayISO(),
        isDemo: false,
      };
      const log = createLogEntry(
        'Staff',
        'Salary Paid',
        `Paid ${db.settings.currencySymbol}${data.amount.toLocaleString('en-IN')} salary for ${
          data.salaryMonth
        } to ${staffName} via ${data.method} (linked expense ${expId}).`,
        'create',
        spayId
      );
      mutateDb((prev) => ({
        ...prev,
        staffPayments: [staffPayRecord, ...prev.staffPayments],
        expenses: [expenseRecord, ...prev.expenses],
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      supabaseSync.upsertExpense(expenseRecord);
      supabaseSync.upsertStaffPayment(staffPayRecord);
      supabaseSync.upsertActivityLog(log);
      showToast(
        'success',
        'Salary paid & expense recorded',
        `${staffName} · ${db.settings.currencySymbol}${data.amount.toLocaleString('en-IN')}`
      );
      return staffPayRecord;
    },
    [createLogEntry, db.expenses, db.settings.currencySymbol, db.staff, db.staffPayments, mutateDb, showToast]
  );

  const addPartner = useCallback(
    (data: Omit<Partner, 'id' | 'createdAt' | 'isDemo'>) => {
      const id = generateSequentialId('PRT-', db.partners.map((p) => p.id), 3);
      const record: Partner = { ...data, id, createdAt: getTodayISO(), isDemo: false };
      const log = createLogEntry(
        'Partner',
        'Partner Added',
        `Added ${record.type} partner ${record.name} (${record.destination}).`,
        'create',
        id
      );
      mutateDb((prev) => ({
        ...prev,
        partners: [record, ...prev.partners],
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      supabaseSync.upsertPartner(record);
      supabaseSync.upsertActivityLog(log);
      showToast('success', 'Partner added', record.name);
      return record;
    },
    [createLogEntry, db.partners, mutateDb, showToast]
  );

  const updatePartner = useCallback(
    (id: string, patch: Partial<Partner>) => {
      const existing = db.partners.find((p) => p.id === id);
      const updated = existing ? { ...existing, ...patch } : null;
      const log = createLogEntry(
        'Partner',
        'Partner Updated',
        `Updated partner ${updated?.name || id}.`,
        'update',
        id
      );
      mutateDb((prev) => ({
        ...prev,
        partners: prev.partners.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      if (updated) supabaseSync.upsertPartner(updated);
      supabaseSync.upsertActivityLog(log);
      showToast('success', 'Partner updated');
    },
    [createLogEntry, db.partners, mutateDb, showToast]
  );

  const deletePartner = useCallback(
    (id: string) => {
      const existing = db.partners.find((p) => p.id === id);
      const log = createLogEntry(
        'Partner',
        'Partner Deleted',
        `Removed partner ${existing?.name || id} (${id}).`,
        'delete',
        id
      );
      mutateDb((prev) => ({
        ...prev,
        partners: prev.partners.filter((p) => p.id !== id),
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      supabaseSync.deletePartner(id);
      supabaseSync.upsertActivityLog(log);
      showToast('success', 'Partner removed');
    },
    [createLogEntry, db.partners, mutateDb, showToast]
  );

  const updateSettings = useCallback(
    (patch: Partial<AgencySettings>) => {
      const nextSettings = { ...db.settings, ...patch };
      const keys = Object.keys(patch).join(', ');
      const log = createLogEntry(
        'Settings',
        'Settings Updated',
        `Updated agency settings (${keys || 'preferences'}).`,
        'update'
      );
      mutateDb((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      supabaseSync.upsertSettings(nextSettings);
      supabaseSync.upsertActivityLog(log);
      showToast('success', 'Settings saved');
    },
    [createLogEntry, db.settings, mutateDb, showToast]
  );

  const recordActivityLog = useCallback(
    (
      entity: ActivityEntity,
      action: string,
      details: string,
      severity: ActivitySeverity = 'system',
      entityId?: string
    ) => {
      const log = createLogEntry(entity, action, details, severity, entityId);
      mutateDb((prev) => ({
        ...prev,
        activityLogs: [log, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      supabaseSync.upsertActivityLog(log);
    },
    [createLogEntry, mutateDb]
  );

  const clearActivityLogs = useCallback(() => {
    mutateDb((prev) => ({ ...prev, activityLogs: [] }));
    supabaseSync.clearActivityLogs();
    showToast('info', 'Activity logs cleared');
  }, [mutateDb, showToast]);

  const resetDemoData = useCallback(() => {
    const demo = dbStore.resetToDemo();
    const log = createLogEntry(
      'Backup',
      'Demo Data Restored',
      'Reset workspace database to the initial sample agency dataset.',
      'system'
    );
    const updated: TourismDatabase = {
      ...demo,
      activityLogs: [log, ...(demo.activityLogs || [])].slice(0, 500),
    };
    dbStore.save(updated);
    setDb(updated);
    supabaseSync.syncFullDatabase(updated, { replaceExisting: true });
    showToast('info', 'Demo data restored', 'All sample agency records have been reset.');
  }, [createLogEntry, showToast]);

  const clearDemoData = useCallback(() => {
    const cleaned = dbStore.clearDemoRecords(db);
    const log = createLogEntry(
      'Backup',
      'Demo Records Cleared',
      'Removed all sample demo records while preserving live agency data.',
      'delete'
    );
    const updated: TourismDatabase = {
      ...cleaned,
      activityLogs: [log, ...(cleaned.activityLogs || [])].slice(0, 500),
    };
    dbStore.save(updated);
    setDb(updated);
    supabaseSync.syncFullDatabase(updated, { replaceExisting: true });
    showToast('info', 'Demo records cleared', 'Only your custom records remain.');
  }, [createLogEntry, db, showToast]);

  const exportBackup = useCallback(() => dbStore.exportJson(db), [db]);

  const importBackup = useCallback(
    (jsonStr: string) => {
      try {
        const imported = dbStore.importJson(jsonStr);
        const log = createLogEntry(
          'Backup',
          'Backup Imported',
          `Restored JSON backup (${imported.bookings.length} bookings, ${imported.payments.length} payments, ${imported.expenses.length} expenses).`,
          'system'
        );
        const updated: TourismDatabase = {
          ...imported,
          activityLogs: [log, ...(imported.activityLogs || [])].slice(0, 500),
        };
        dbStore.save(updated);
        setDb(updated);
        supabaseSync.syncFullDatabase(updated, { replaceExisting: true });
        showToast('success', 'Backup restored successfully');
      } catch (err) {
        showToast(
          'error',
          'Import failed',
          err instanceof Error ? err.message : 'Invalid backup JSON'
        );
      }
    },
    [createLogEntry, showToast]
  );

  return (
    <AppContext.Provider
      value={{
        db,
        currentUser,
        activeRoute,
        setActiveRoute,
        globalSearch,
        setGlobalSearch,
        isLoading,
        dashboardData,
        refreshDashboardData,
        toasts,
        showToast,
        dismissToast,
        login,
        logout,
        updateUserProfile,
        updateUserPassword,
        addCustomer,
        updateCustomer,
        deleteCustomer,
        addBooking,
        updateBooking,
        deleteBooking,
        addPayment,
        updatePayment,
        deletePayment,
        addExpense,
        updateExpense,
        deleteExpense,
        addPackage,
        updatePackage,
        deletePackage,
        addStaff,
        updateStaff,
        deleteStaff,
        payStaffSalary,
        addPartner,
        updatePartner,
        deletePartner,
        updateSettings,
        recordActivityLog,
        clearActivityLogs,
        resetDemoData,
        clearDemoData,
        exportBackup,
        importBackup,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
