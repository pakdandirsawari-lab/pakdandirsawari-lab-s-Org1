import { createClient } from '@supabase/supabase-js';
import type {
  ActivityEntity,
  ActivityLog,
  ActivitySeverity,
  AgencySettings,
  Booking,
  BookingStatus,
  Customer,
  Expense,
  ExpenseCategory,
  PackageStatus,
  Partner,
  PartnerType,
  Payment,
  PaymentMethod,
  StaffDesignation,
  StaffMember,
  StaffPayment,
  StaffStatus,
  TourPackage,
  TourismDatabase,
  User,
  UserRole,
} from '../types';

const SUPABASE_URL = 'https://wourexowaexyyanilaul.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_wODPCBzU5aA2sVBfslSNWQ_cSXb2OR8';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

function toUserRow(u: User) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    password_hash: u.passwordHash,
    avatar_initials: u.avatarInitials,
    last_login_at: u.lastLoginAt ?? null,
  };
}

function fromUserRow(row: Record<string, unknown>): User {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    email: String(row.email ?? ''),
    role: (row.role as UserRole) || 'Administrator',
    passwordHash: String(row.password_hash ?? ''),
    avatarInitials: String(row.avatar_initials ?? 'AD'),
    lastLoginAt: row.last_login_at ? String(row.last_login_at) : undefined,
  };
}

function toCustomerRow(c: Customer) {
  return {
    id: c.id,
    full_name: c.fullName,
    phone: c.phone,
    whatsapp: c.whatsapp,
    email: c.email,
    address: c.address,
    city: c.city,
    state: c.state,
    notes: c.notes,
    created_at: c.createdAt,
    is_demo: !!c.isDemo,
  };
}

function fromCustomerRow(row: Record<string, unknown>): Customer {
  return {
    id: String(row.id),
    fullName: String(row.full_name ?? ''),
    phone: String(row.phone ?? ''),
    whatsapp: String(row.whatsapp ?? ''),
    email: String(row.email ?? ''),
    address: String(row.address ?? ''),
    city: String(row.city ?? ''),
    state: String(row.state ?? ''),
    notes: String(row.notes ?? ''),
    createdAt: String(row.created_at ?? ''),
    isDemo: !!row.is_demo,
  };
}

function toPackageRow(p: TourPackage) {
  return {
    id: p.id,
    name: p.name,
    destination: p.destination,
    days: Number(p.days) || 1,
    nights: Number(p.nights) || 0,
    description: p.description,
    itinerary: p.itinerary ?? [],
    hotel_details: p.hotelDetails,
    vehicle_details: p.vehicleDetails,
    price_per_person: Number(p.pricePerPerson) || 0,
    min_persons: Number(p.minPersons) || 1,
    max_persons: Number(p.maxPersons) || 10,
    included_services: p.includedServices ?? [],
    excluded_services: p.excludedServices ?? [],
    image_url: p.imageUrl,
    status: p.status,
    created_at: p.createdAt,
    is_demo: !!p.isDemo,
  };
}

function fromPackageRow(row: Record<string, unknown>): TourPackage {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    destination: String(row.destination ?? ''),
    days: Number(row.days) || 1,
    nights: Number(row.nights) || 0,
    description: String(row.description ?? ''),
    itinerary: Array.isArray(row.itinerary) ? (row.itinerary as string[]) : [],
    hotelDetails: String(row.hotel_details ?? ''),
    vehicleDetails: String(row.vehicle_details ?? ''),
    pricePerPerson: Number(row.price_per_person) || 0,
    minPersons: Number(row.min_persons) || 1,
    maxPersons: Number(row.max_persons) || 10,
    includedServices: Array.isArray(row.included_services) ? (row.included_services as string[]) : [],
    excludedServices: Array.isArray(row.excluded_services) ? (row.excluded_services as string[]) : [],
    imageUrl: String(row.image_url ?? ''),
    status: (row.status as PackageStatus) || 'Active',
    createdAt: String(row.created_at ?? ''),
    isDemo: !!row.is_demo,
  };
}

function toBookingRow(b: Booking) {
  return {
    id: b.id,
    booking_date: b.bookingDate,
    customer_id: b.customerId,
    customer_name: b.customerName,
    customer_phone: b.customerPhone,
    customer_email: b.customerEmail,
    destination: b.destination,
    package_id: b.packageId,
    package_name: b.packageName,
    travel_start_date: b.travelStartDate,
    travel_end_date: b.travelEndDate,
    adults: Number(b.adults) || 1,
    children: Number(b.children) || 0,
    rooms: Number(b.rooms) || 1,
    vehicle_details: b.vehicleDetails,
    hotel_details: b.hotelDetails,
    total_cost: Number(b.totalCost) || 0,
    status: b.status,
    special_notes: b.specialNotes,
    created_at: b.createdAt,
    is_demo: !!b.isDemo,
  };
}

function fromBookingRow(row: Record<string, unknown>): Booking {
  return {
    id: String(row.id),
    bookingDate: String(row.booking_date ?? ''),
    customerId: String(row.customer_id ?? ''),
    customerName: String(row.customer_name ?? ''),
    customerPhone: String(row.customer_phone ?? ''),
    customerEmail: String(row.customer_email ?? ''),
    destination: String(row.destination ?? ''),
    packageId: String(row.package_id ?? ''),
    packageName: String(row.package_name ?? ''),
    travelStartDate: String(row.travel_start_date ?? ''),
    travelEndDate: String(row.travel_end_date ?? ''),
    adults: Number(row.adults) || 1,
    children: Number(row.children) || 0,
    rooms: Number(row.rooms) || 1,
    vehicleDetails: String(row.vehicle_details ?? ''),
    hotelDetails: String(row.hotel_details ?? ''),
    totalCost: Number(row.total_cost) || 0,
    status: (row.status as BookingStatus) || 'Pending',
    specialNotes: String(row.special_notes ?? ''),
    createdAt: String(row.created_at ?? ''),
    isDemo: !!row.is_demo,
  };
}

function toPaymentRow(p: Payment) {
  return {
    id: p.id,
    booking_id: p.bookingId,
    customer_id: p.customerId,
    customer_name: p.customerName,
    payment_date: p.paymentDate,
    amount: Number(p.amount) || 0,
    method: p.method,
    transaction_ref: p.transactionRef,
    notes: p.notes,
    created_at: p.createdAt,
    is_demo: !!p.isDemo,
  };
}

function fromPaymentRow(row: Record<string, unknown>): Payment {
  return {
    id: String(row.id),
    bookingId: String(row.booking_id ?? ''),
    customerId: String(row.customer_id ?? ''),
    customerName: String(row.customer_name ?? ''),
    paymentDate: String(row.payment_date ?? ''),
    amount: Number(row.amount) || 0,
    method: (row.method as PaymentMethod) || 'UPI',
    transactionRef: String(row.transaction_ref ?? ''),
    notes: String(row.notes ?? ''),
    createdAt: String(row.created_at ?? ''),
    isDemo: !!row.is_demo,
  };
}

function toExpenseRow(e: Expense) {
  return {
    id: e.id,
    expense_date: e.expenseDate,
    category: e.category,
    description: e.description,
    vendor_name: e.vendorName,
    related_booking_id: e.relatedBookingId ?? null,
    related_staff_id: e.relatedStaffId ?? null,
    amount: Number(e.amount) || 0,
    paid_amount: e.paidAmount === undefined ? null : Number(e.paidAmount),
    payment_method: e.paymentMethod,
    notes: e.notes,
    created_at: e.createdAt,
    is_demo: !!e.isDemo,
  };
}

function fromExpenseRow(row: Record<string, unknown>): Expense {
  return {
    id: String(row.id),
    expenseDate: String(row.expense_date ?? ''),
    category: (row.category as ExpenseCategory) || 'Other',
    description: String(row.description ?? ''),
    vendorName: String(row.vendor_name ?? ''),
    relatedBookingId: row.related_booking_id ? String(row.related_booking_id) : undefined,
    relatedStaffId: row.related_staff_id ? String(row.related_staff_id) : undefined,
    amount: Number(row.amount) || 0,
    paidAmount:
      row.paid_amount !== null && row.paid_amount !== undefined ? Number(row.paid_amount) : undefined,
    paymentMethod: (row.payment_method as PaymentMethod) || 'Cash',
    notes: String(row.notes ?? ''),
    createdAt: String(row.created_at ?? ''),
    isDemo: !!row.is_demo,
  };
}

function toStaffRow(s: StaffMember) {
  return {
    id: s.id,
    full_name: s.fullName,
    phone: s.phone,
    email: s.email,
    address: s.address,
    designation: s.designation,
    joining_date: s.joiningDate,
    monthly_salary: Number(s.monthlySalary) || 0,
    status: s.status,
    notes: s.notes,
    created_at: s.createdAt,
    is_demo: !!s.isDemo,
  };
}

function fromStaffRow(row: Record<string, unknown>): StaffMember {
  return {
    id: String(row.id),
    fullName: String(row.full_name ?? ''),
    phone: String(row.phone ?? ''),
    email: String(row.email ?? ''),
    address: String(row.address ?? ''),
    designation: (row.designation as StaffDesignation) || 'Tour Manager',
    joiningDate: String(row.joining_date ?? ''),
    monthlySalary: Number(row.monthly_salary) || 0,
    status: (row.status as StaffStatus) || 'Active',
    notes: String(row.notes ?? ''),
    createdAt: String(row.created_at ?? ''),
    isDemo: !!row.is_demo,
  };
}

function toStaffPaymentRow(sp: StaffPayment) {
  return {
    id: sp.id,
    staff_id: sp.staffId,
    staff_name: sp.staffName,
    payment_date: sp.paymentDate,
    salary_month: sp.salaryMonth,
    amount: Number(sp.amount) || 0,
    method: sp.method,
    expense_id: sp.expenseId ?? null,
    notes: sp.notes,
    created_at: sp.createdAt,
    is_demo: !!sp.isDemo,
  };
}

function fromStaffPaymentRow(row: Record<string, unknown>): StaffPayment {
  return {
    id: String(row.id),
    staffId: String(row.staff_id ?? ''),
    staffName: String(row.staff_name ?? ''),
    paymentDate: String(row.payment_date ?? ''),
    salaryMonth: String(row.salary_month ?? ''),
    amount: Number(row.amount) || 0,
    method: (row.method as PaymentMethod) || 'Bank Transfer',
    expenseId: row.expense_id ? String(row.expense_id) : undefined,
    notes: String(row.notes ?? ''),
    createdAt: String(row.created_at ?? ''),
    isDemo: !!row.is_demo,
  };
}

function toPartnerRow(p: Partner) {
  return {
    id: p.id,
    name: p.name,
    type: p.type,
    destination: p.destination,
    contact_person: p.contactPerson,
    phone: p.phone,
    email: p.email,
    address: p.address,
    rate_notes: p.rateNotes,
    status: p.status,
    created_at: p.createdAt,
    is_demo: !!p.isDemo,
  };
}

function fromPartnerRow(row: Record<string, unknown>): Partner {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    type: (row.type as PartnerType) || 'Hotel',
    destination: String(row.destination ?? ''),
    contactPerson: String(row.contact_person ?? ''),
    phone: String(row.phone ?? ''),
    email: String(row.email ?? ''),
    address: String(row.address ?? ''),
    rateNotes: String(row.rate_notes ?? ''),
    status: (row.status as 'Active' | 'Inactive') || 'Active',
    createdAt: String(row.created_at ?? ''),
    isDemo: !!row.is_demo,
  };
}

function toSettingsRow(s: AgencySettings) {
  return {
    id: 'default',
    agency_name: s.agencyName,
    agency_tagline: s.agencyTagline,
    agency_logo_url: s.agencyLogoUrl,
    address: s.address,
    phone: s.phone,
    whatsapp: s.whatsapp,
    email: s.email,
    gst_number: s.gstNumber,
    currency_symbol: s.currencySymbol,
    currency_code: s.currencyCode,
    date_format: s.dateFormat,
    theme: s.theme,
    updated_at: new Date().toISOString(),
  };
}

function fromSettingsRow(row: Record<string, unknown>, fallback: AgencySettings): AgencySettings {
  return {
    agencyName: String(row.agency_name ?? fallback.agencyName),
    agencyTagline: String(row.agency_tagline ?? fallback.agencyTagline),
    agencyLogoUrl: String(row.agency_logo_url ?? fallback.agencyLogoUrl),
    address: String(row.address ?? fallback.address),
    phone: String(row.phone ?? fallback.phone),
    whatsapp: String(row.whatsapp ?? fallback.whatsapp),
    email: String(row.email ?? fallback.email),
    gstNumber: String(row.gst_number ?? fallback.gstNumber),
    currencySymbol: String(row.currency_symbol ?? fallback.currencySymbol),
    currencyCode: String(row.currency_code ?? fallback.currencyCode),
    dateFormat: (row.date_format as AgencySettings['dateFormat']) || fallback.dateFormat,
    theme: (row.theme as AgencySettings['theme']) || fallback.theme,
  };
}

function toActivityLogRow(l: ActivityLog) {
  return {
    id: l.id,
    timestamp: l.timestamp,
    actor_name: l.actorName,
    actor_role: l.actorRole,
    entity: l.entity,
    entity_id: l.entityId ?? null,
    action: l.action,
    details: l.details,
    severity: l.severity,
    is_demo: !!l.isDemo,
  };
}

function fromActivityLogRow(row: Record<string, unknown>): ActivityLog {
  return {
    id: String(row.id),
    timestamp: String(row.timestamp ?? ''),
    actorName: String(row.actor_name ?? 'System'),
    actorRole: String(row.actor_role ?? 'Administrator'),
    entity: (row.entity as ActivityEntity) || 'Settings',
    entityId: row.entity_id ? String(row.entity_id) : undefined,
    action: String(row.action ?? ''),
    details: String(row.details ?? ''),
    severity: (row.severity as ActivitySeverity) || 'update',
    isDemo: !!row.is_demo,
  };
}

function isSchemaMissingError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === 'PGRST205' ||
    err.code === '42P01' ||
    (typeof err.message === 'string' &&
      (err.message.includes('schema cache') || err.message.includes('does not exist')))
  );
}

export async function loadDatabaseFromSupabase(
  fallbackSettings: AgencySettings,
  fallbackUsers: User[]
): Promise<{
  status: 'ok' | 'empty' | 'schema_missing' | 'error';
  data?: TourismDatabase;
  errorMessage?: string;
}> {
  try {
    const [
      usersRes,
      customersRes,
      packagesRes,
      bookingsRes,
      paymentsRes,
      expensesRes,
      staffRes,
      staffPaymentsRes,
      partnersRes,
      settingsRes,
      logsRes,
    ] = await Promise.all([
      supabase.from('app_users').select('*'),
      supabase.from('customers').select('*'),
      supabase.from('packages').select('*'),
      supabase.from('bookings').select('*'),
      supabase.from('payments').select('*'),
      supabase.from('expenses').select('*'),
      supabase.from('staff').select('*'),
      supabase.from('staff_payments').select('*'),
      supabase.from('partners').select('*'),
      supabase.from('agency_settings').select('*').eq('id', 'default').maybeSingle(),
      supabase.from('activity_logs').select('*').order('timestamp', { ascending: false }).limit(500),
    ]);

    const coreErrors = [
      usersRes.error,
      customersRes.error,
      packagesRes.error,
      bookingsRes.error,
      paymentsRes.error,
      expensesRes.error,
      staffRes.error,
      staffPaymentsRes.error,
      partnersRes.error,
      settingsRes.error,
    ].filter(Boolean);

    if (coreErrors.length > 0) {
      const first = coreErrors[0]!;
      return isSchemaMissingError(first)
        ? { status: 'schema_missing', errorMessage: first.message }
        : { status: 'error', errorMessage: first.message };
    }

    const logsMissing = logsRes.error && isSchemaMissingError(logsRes.error);
    if (logsRes.error && !logsMissing) {
      return { status: 'error', errorMessage: logsRes.error.message };
    }

    const totalCount =
      (usersRes.data?.length || 0) +
      (customersRes.data?.length || 0) +
      (packagesRes.data?.length || 0) +
      (bookingsRes.data?.length || 0) +
      (paymentsRes.data?.length || 0) +
      (expensesRes.data?.length || 0) +
      (staffRes.data?.length || 0) +
      (staffPaymentsRes.data?.length || 0) +
      (partnersRes.data?.length || 0) +
      (settingsRes.data ? 1 : 0) +
      (logsRes.data?.length || 0);

    if (totalCount === 0) {
      return { status: 'empty' };
    }

    const users =
      usersRes.data && usersRes.data.length > 0
        ? usersRes.data.map((r) => fromUserRow(r as Record<string, unknown>))
        : fallbackUsers;
    const settings = settingsRes.data
      ? fromSettingsRow(settingsRes.data as Record<string, unknown>, fallbackSettings)
      : fallbackSettings;

    return {
      status: 'ok',
      data: {
        users,
        customers: (customersRes.data || []).map((r) => fromCustomerRow(r as Record<string, unknown>)),
        packages: (packagesRes.data || []).map((r) => fromPackageRow(r as Record<string, unknown>)),
        bookings: (bookingsRes.data || []).map((r) => fromBookingRow(r as Record<string, unknown>)),
        payments: (paymentsRes.data || []).map((r) => fromPaymentRow(r as Record<string, unknown>)),
        expenses: (expensesRes.data || []).map((r) => fromExpenseRow(r as Record<string, unknown>)),
        staff: (staffRes.data || []).map((r) => fromStaffRow(r as Record<string, unknown>)),
        staffPayments: (staffPaymentsRes.data || []).map((r) =>
          fromStaffPaymentRow(r as Record<string, unknown>)
        ),
        partners: (partnersRes.data || []).map((r) => fromPartnerRow(r as Record<string, unknown>)),
        settings,
        activityLogs: logsMissing
          ? []
          : (logsRes.data || []).map((r) => fromActivityLogRow(r as Record<string, unknown>)),
      },
    };
  } catch (err) {
    return {
      status: 'error',
      errorMessage: err instanceof Error ? err.message : 'Failed to connect to Supabase.',
    };
  }
}

async function runSync(label: string, query: PromiseLike<{ error: { message: string } | null }>) {
  try {
    const { error } = await query;
    if (error) {
      console.warn(`[Supabase sync:${label}]`, error.message);
    }
  } catch (err) {
    console.warn(`[Supabase sync:${label}]`, err);
  }
}

export const supabaseSync = {
  upsertUser: (u: User) =>
    runSync('app_users', supabase.from('app_users').upsert(toUserRow(u), { onConflict: 'id' })),
  upsertCustomer: (c: Customer) =>
    runSync('customers', supabase.from('customers').upsert(toCustomerRow(c), { onConflict: 'id' })),
  deleteCustomer: (id: string) =>
    runSync('customers:delete', supabase.from('customers').delete().eq('id', id)),
  upsertPackage: (p: TourPackage) =>
    runSync('packages', supabase.from('packages').upsert(toPackageRow(p), { onConflict: 'id' })),
  deletePackage: (id: string) =>
    runSync('packages:delete', supabase.from('packages').delete().eq('id', id)),
  upsertBooking: (b: Booking) =>
    runSync('bookings', supabase.from('bookings').upsert(toBookingRow(b), { onConflict: 'id' })),
  upsertBookings: (list: Booking[]) =>
    list.length === 0
      ? Promise.resolve()
      : runSync(
          'bookings:batch',
          supabase.from('bookings').upsert(list.map(toBookingRow), { onConflict: 'id' })
        ),
  deleteBookingAndPayments: async (bookingId: string) => {
    await Promise.all([
      runSync('bookings:delete', supabase.from('bookings').delete().eq('id', bookingId)),
      runSync(
        'payments:deleteByBooking',
        supabase.from('payments').delete().eq('booking_id', bookingId)
      ),
    ]);
  },
  upsertPayment: (p: Payment) =>
    runSync('payments', supabase.from('payments').upsert(toPaymentRow(p), { onConflict: 'id' })),
  upsertPayments: (list: Payment[]) =>
    list.length === 0
      ? Promise.resolve()
      : runSync(
          'payments:batch',
          supabase.from('payments').upsert(list.map(toPaymentRow), { onConflict: 'id' })
        ),
  deletePayment: (id: string) =>
    runSync('payments:delete', supabase.from('payments').delete().eq('id', id)),
  upsertExpense: (e: Expense) =>
    runSync('expenses', supabase.from('expenses').upsert(toExpenseRow(e), { onConflict: 'id' })),
  deleteExpense: (id: string) =>
    runSync('expenses:delete', supabase.from('expenses').delete().eq('id', id)),
  upsertStaff: (s: StaffMember) =>
    runSync('staff', supabase.from('staff').upsert(toStaffRow(s), { onConflict: 'id' })),
  deleteStaff: (id: string) =>
    runSync('staff:delete', supabase.from('staff').delete().eq('id', id)),
  upsertStaffPayment: (sp: StaffPayment) =>
    runSync(
      'staff_payments',
      supabase.from('staff_payments').upsert(toStaffPaymentRow(sp), { onConflict: 'id' })
    ),
  upsertPartner: (p: Partner) =>
    runSync('partners', supabase.from('partners').upsert(toPartnerRow(p), { onConflict: 'id' })),
  deletePartner: (id: string) =>
    runSync('partners:delete', supabase.from('partners').delete().eq('id', id)),
  upsertSettings: (s: AgencySettings) =>
    runSync(
      'agency_settings',
      supabase.from('agency_settings').upsert(toSettingsRow(s), { onConflict: 'id' })
    ),
  upsertActivityLog: (l: ActivityLog) =>
    runSync(
      'activity_logs',
      supabase.from('activity_logs').upsert(toActivityLogRow(l), { onConflict: 'id' })
    ),
  clearActivityLogs: () =>
    runSync('activity_logs:clear', supabase.from('activity_logs').delete().neq('id', '__none__')),
  async syncFullDatabase(db: TourismDatabase, options?: { replaceExisting?: boolean }) {
    try {
      if (options?.replaceExisting) {
        await Promise.all([
          supabase.from('app_users').delete().neq('id', '__none__'),
          supabase.from('customers').delete().neq('id', '__none__'),
          supabase.from('packages').delete().neq('id', '__none__'),
          supabase.from('bookings').delete().neq('id', '__none__'),
          supabase.from('payments').delete().neq('id', '__none__'),
          supabase.from('expenses').delete().neq('id', '__none__'),
          supabase.from('staff').delete().neq('id', '__none__'),
          supabase.from('staff_payments').delete().neq('id', '__none__'),
          supabase.from('partners').delete().neq('id', '__none__'),
          supabase.from('activity_logs').delete().neq('id', '__none__'),
        ]);
      }

      const ops: PromiseLike<unknown>[] = [
        supabase.from('agency_settings').upsert(toSettingsRow(db.settings), { onConflict: 'id' }),
      ];

      if (db.users.length > 0) {
        ops.push(supabase.from('app_users').upsert(db.users.map(toUserRow), { onConflict: 'id' }));
      }
      if (db.customers.length > 0) {
        ops.push(
          supabase.from('customers').upsert(db.customers.map(toCustomerRow), { onConflict: 'id' })
        );
      }
      if (db.packages.length > 0) {
        ops.push(
          supabase.from('packages').upsert(db.packages.map(toPackageRow), { onConflict: 'id' })
        );
      }
      if (db.bookings.length > 0) {
        ops.push(
          supabase.from('bookings').upsert(db.bookings.map(toBookingRow), { onConflict: 'id' })
        );
      }
      if (db.payments.length > 0) {
        ops.push(
          supabase.from('payments').upsert(db.payments.map(toPaymentRow), { onConflict: 'id' })
        );
      }
      if (db.expenses.length > 0) {
        ops.push(
          supabase.from('expenses').upsert(db.expenses.map(toExpenseRow), { onConflict: 'id' })
        );
      }
      if (db.staff.length > 0) {
        ops.push(supabase.from('staff').upsert(db.staff.map(toStaffRow), { onConflict: 'id' }));
      }
      if (db.staffPayments.length > 0) {
        ops.push(
          supabase
            .from('staff_payments')
            .upsert(db.staffPayments.map(toStaffPaymentRow), { onConflict: 'id' })
        );
      }
      if (db.partners.length > 0) {
        ops.push(
          supabase.from('partners').upsert(db.partners.map(toPartnerRow), { onConflict: 'id' })
        );
      }
      if (db.activityLogs && db.activityLogs.length > 0) {
        ops.push(
          supabase
            .from('activity_logs')
            .upsert(db.activityLogs.map(toActivityLogRow), { onConflict: 'id' })
        );
      }

      await Promise.all(ops);
    } catch (err) {
      console.warn('[Supabase syncFullDatabase]', err);
    }
  },
  async syncRenamedBookings(idMap: Map<string, string>, db: TourismDatabase) {
    if (idMap.size === 0) return;
    const newIds = new Set(idMap.values());
    const oldIds = Array.from(idMap.keys());
    const updatedBookings = db.bookings.filter((b) => newIds.has(b.id));
    const updatedPayments = db.payments.filter((p) => newIds.has(p.bookingId));
    const updatedExpenses = db.expenses.filter(
      (e) => !!e.relatedBookingId && newIds.has(e.relatedBookingId)
    );
    const updatedLogs = (db.activityLogs || []).filter(
      (l) => !!l.entityId && newIds.has(l.entityId)
    );

    if (updatedBookings.length > 0) {
      await runSync(
        'bookings:renameUpsert',
        supabase.from('bookings').upsert(updatedBookings.map(toBookingRow), { onConflict: 'id' })
      );
    }
    await Promise.all([
      updatedPayments.length > 0
        ? runSync(
            'payments:renameUpsert',
            supabase.from('payments').upsert(updatedPayments.map(toPaymentRow), { onConflict: 'id' })
          )
        : Promise.resolve(),
      updatedExpenses.length > 0
        ? runSync(
            'expenses:renameUpsert',
            supabase.from('expenses').upsert(updatedExpenses.map(toExpenseRow), { onConflict: 'id' })
          )
        : Promise.resolve(),
      updatedLogs.length > 0
        ? runSync(
            'activity_logs:renameUpsert',
            supabase
              .from('activity_logs')
              .upsert(updatedLogs.map(toActivityLogRow), { onConflict: 'id' })
          )
        : Promise.resolve(),
    ]);
    await Promise.all(
      oldIds.map((oldId) =>
        runSync('bookings:renameDeleteOld', supabase.from('bookings').delete().eq('id', oldId))
      )
    );
  },
};
