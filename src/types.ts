export type UserRole = 'Administrator' | 'Manager' | 'Staff';

export type BookingStatus = 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled';

export type PaymentMethod = 'UPI' | 'Bank Transfer' | 'Card' | 'Cash' | 'Cheque' | 'Other';

export type ExpenseCategory =
  | 'Hotel'
  | 'Vehicle'
  | 'Food'
  | 'Driver'
  | 'Guide'
  | 'Permit'
  | 'Staff Salary'
  | 'Office Rent'
  | 'Marketing'
  | 'Other';

export type PackageStatus = 'Active' | 'Seasonal' | 'Inactive';

export type StaffDesignation =
  | 'Tour Manager'
  | 'Tour Guide'
  | 'Driver'
  | 'Booking Staff'
  | 'Accountant'
  | 'Office Manager';

export type StaffStatus = 'Active' | 'On Leave' | 'Inactive';

export type PartnerType = 'Hotel' | 'Vehicle Provider' | 'Tour Operator' | 'Local Agent';

export type ActivitySeverity = 'create' | 'update' | 'status' | 'delete' | 'system';

export type ActivityEntity =
  | 'Booking'
  | 'Payment'
  | 'Expense'
  | 'Customer'
  | 'Package'
  | 'Staff'
  | 'Partner'
  | 'Settings'
  | 'Security'
  | 'Backup';

export type AppRoute =
  | 'dashboard'
  | 'bookings'
  | 'customers'
  | 'payments'
  | 'expenses'
  | 'staff-partners'
  | 'reports'
  | 'settings';

export type NavRoute = AppRoute;

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  passwordHash: string;
  avatarInitials: string;
  lastLoginAt?: string;
}

export interface AgencySettings {
  agencyName: string;
  agencyTagline: string;
  agencyLogoUrl: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  gstNumber: string;
  currencySymbol: string;
  currencyCode: string;
  dateFormat: 'DD-MM-YYYY' | 'YYYY-MM-DD' | 'MM-DD-YYYY';
  theme: 'light' | 'dark';
}

export interface Customer {
  id: string;
  fullName: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  city: string;
  state: string;
  notes: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface TourPackage {
  id: string;
  name: string;
  destination: string;
  days: number;
  nights: number;
  description: string;
  itinerary: string[];
  hotelDetails: string;
  vehicleDetails: string;
  pricePerPerson: number;
  minPersons: number;
  maxPersons: number;
  includedServices: string[];
  excludedServices: string[];
  imageUrl: string;
  status: PackageStatus;
  createdAt: string;
  isDemo?: boolean;
}

export interface Booking {
  id: string;
  bookingDate: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  destination: string;
  packageId: string;
  packageName: string;
  travelStartDate: string;
  travelEndDate: string;
  adults: number;
  children: number;
  rooms: number;
  vehicleDetails: string;
  hotelDetails: string;
  totalCost: number;
  status: BookingStatus;
  specialNotes: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface Payment {
  id: string;
  bookingId: string;
  customerId: string;
  customerName: string;
  paymentDate: string;
  amount: number;
  method: PaymentMethod;
  transactionRef: string;
  notes: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface Expense {
  id: string;
  expenseDate: string;
  category: ExpenseCategory;
  description: string;
  vendorName: string;
  relatedBookingId?: string;
  relatedStaffId?: string;
  amount: number;
  paidAmount?: number;
  paymentMethod: PaymentMethod;
  notes: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface StaffMember {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  address: string;
  designation: StaffDesignation;
  joiningDate: string;
  monthlySalary: number;
  status: StaffStatus;
  notes: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface StaffPayment {
  id: string;
  staffId: string;
  staffName: string;
  paymentDate: string;
  salaryMonth: string;
  amount: number;
  method: PaymentMethod;
  expenseId?: string;
  notes: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface Partner {
  id: string;
  name: string;
  type: PartnerType;
  destination: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  rateNotes: string;
  status: 'Active' | 'Inactive';
  createdAt: string;
  isDemo?: boolean;
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: string;
  entity: ActivityEntity;
  entityId?: string;
  action: string;
  details: string;
  severity: ActivitySeverity;
  isDemo?: boolean;
}

export interface TourismDatabase {
  users: User[];
  settings: AgencySettings;
  customers: Customer[];
  packages: TourPackage[];
  bookings: Booking[];
  payments: Payment[];
  expenses: Expense[];
  staff: StaffMember[];
  staffPayments: StaffPayment[];
  partners: Partner[];
  activityLogs: ActivityLog[];
}

export interface SummaryCardsMetrics {
  totalBookings: number;
  confirmedBookings: number;
  pendingBookings: number;
  completedBookings: number;
  cancelledBookings: number;
  totalCustomers: number;
  activePackages: number;
  totalRevenue: number;
  totalBookingValue: number;
  totalOutstanding: number;
  totalExpenses: number;
  totalExpensesPaid: number;
  totalVendorDue: number;
  expenseCount: number;
  netProfit: number;
  profitMargin: number;
}

export interface MonthlyBookingStat {
  monthKey: string;
  month: string;
  count: number;
  bookedValue: number;
}

export interface MonthlyCashflowStat {
  monthKey: string;
  month: string;
  revenue: number;
  expenses: number;
  profit: number;
}

export interface BookingLifecycleStat {
  monthKey: string;
  month: string;
  confirmed: number;
  pending: number;
  cancelled: number;
  total: number;
}

export interface DestinationBreakdownStat {
  destination: string;
  bookings: number;
  bookedValue: number;
  received: number;
  share: number;
}

export interface BookingAlertItem {
  booking: Booking;
  isUpcoming48h: boolean;
  hasUnpaidBalance: boolean;
  hoursUntilStart: number | null;
  departureBadgeLabel: string | null;
  paidAmount: number;
  remainingAmount: number;
  recipientPhone: string;
  whatsappMessage: string;
  whatsappUrl: string | null;
  priorityScore: number;
}

export interface DashboardData {
  summaryCards: SummaryCardsMetrics;
  monthlyBookingsAll: MonthlyBookingStat[];
  monthlyBookings6m: MonthlyBookingStat[];
  monthlyFinance6m: MonthlyCashflowStat[];
  bookingLifecycleAll: BookingLifecycleStat[];
  bookingLifecycle6m: BookingLifecycleStat[];
  bookingLifecycleTotalsAll: { confirmed: number; pending: number; cancelled: number };
  bookingLifecycleTotals6m: { confirmed: number; pending: number; cancelled: number };
  destinationBreakdown: DestinationBreakdownStat[];
  alerts: BookingAlertItem[];
  alertByBookingId: Map<string, BookingAlertItem>;
  recentBookings: Booking[];
  lastRecalculatedAt: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}
