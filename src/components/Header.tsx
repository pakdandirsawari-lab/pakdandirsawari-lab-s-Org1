import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  CalendarClock,
  ChevronDown,
  CircleAlert,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  Search,
  Settings,
  Sun,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { NavRoute } from '../types';
import { getActionAlerts } from '../utils/calculations';
import { formatCurrency, formatDate, getTodayISO } from '../utils/formatters';

const ROUTE_HEADERS: Record<NavRoute, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Agency performance, collections, and upcoming departures',
  },
  bookings: {
    title: 'Tour Bookings',
    subtitle: 'Manage tour reservations, itineraries, and payment balances',
  },
  customers: {
    title: 'Customers',
    subtitle: 'Client profiles, contact records, and travel history',
  },
  payments: {
    title: 'Payments & Receipts',
    subtitle: 'Record customer collections and print official receipts',
  },
  expenses: {
    title: 'Business Expenses',
    subtitle: 'Track vendor payouts, fleet costs, permits, and overhead',
  },
  'staff-partners': {
    title: 'Staff & Partners',
    subtitle: 'Team payroll, guides, drivers, hotels, and fleet partners',
  },
  reports: {
    title: 'Reports & Analytics',
    subtitle: 'Financial statements, P&L summaries, and CSV exports',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Agency branding, currency, user profile, and local backups',
  },
};

export function Header({ onOpenMobileMenu }: { onOpenMobileMenu: () => void }) {
  const {
    db,
    currentUser,
    activeRoute,
    setActiveRoute,
    globalSearch,
    setGlobalSearch,
    updateSettings,
    logout,
  } = useApp();

  const [searchOpen, setSearchOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const alertsRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (alertsRef.current && !alertsRef.current.contains(target)) setAlertsOpen(false);
      if (profileRef.current && !profileRef.current.contains(target)) setProfileOpen(false);
      if (searchRef.current && !searchRef.current.contains(target)) setSearchOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const todayISO = getTodayISO();
  const headerInfo = ROUTE_HEADERS[activeRoute];

  const activeAlerts = useMemo(
    () => getActionAlerts(db.bookings, db.payments, db.customers, db.settings).slice(0, 10),
    [db.bookings, db.payments, db.customers, db.settings]
  );

  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ id: string; label: string; sub: string; route: NavRoute }> = [];

    db.bookings.forEach((b) => {
      if (
        b.id.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        b.destination.toLowerCase().includes(q) ||
        b.packageName.toLowerCase().includes(q)
      ) {
        results.push({
          id: b.id,
          label: `${b.id} · ${b.customerName}`,
          sub: `Booking · ${b.destination} (${formatDate(b.travelStartDate, db.settings.dateFormat)})`,
          route: 'bookings',
        });
      }
    });

    db.customers.forEach((c) => {
      if (
        c.fullName.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q)
      ) {
        results.push({
          id: c.id,
          label: `${c.fullName} (${c.id})`,
          sub: `Customer · ${c.city}, ${c.phone}`,
          route: 'customers',
        });
      }
    });

    return results.slice(0, 7);
  }, [db.bookings, db.customers, db.settings.dateFormat, globalSearch]);

  return (
    <header className="sticky top-0 z-30 bg-white dark:bg-slate-900 border-b border-red-100 dark:border-slate-800 no-print">
      <div className="h-1 w-full bg-gradient-to-r from-red-600 via-yellow-400 to-green-600" />
      <div className="h-[60px] px-4 lg:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-red-50 dark:hover:bg-slate-800 lg:hidden shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-base lg:text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
              {headerInfo.title}
            </h1>
            <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 truncate">
              {headerInfo.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 lg:gap-3 shrink-0">
          <div ref={searchRef} className="relative hidden md:block w-64 lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={globalSearch}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setGlobalSearch(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search bookings, customers..."
              aria-label="Global search"
              className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg bg-stone-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
            />
            {searchOpen && globalSearch.trim().length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden z-50">
                {searchResults.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                    No matching bookings, customers, or packages found.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
                    {searchResults.map((res) => (
                      <button
                        key={`${res.route}-${res.id}`}
                        type="button"
                        onClick={() => {
                          setActiveRoute(res.route);
                          setSearchOpen(false);
                        }}
                        className="w-full text-left px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                      >
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {res.label}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {res.sub}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-50 dark:bg-slate-800 border border-green-200 dark:border-slate-700 text-xs font-mono tabular-nums text-green-800 dark:text-green-300 whitespace-nowrap">
            <Calendar className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
            <span>{formatDate(todayISO, db.settings.dateFormat)}</span>
          </div>

          <button
            type="button"
            onClick={() =>
              updateSettings({ theme: db.settings.theme === 'dark' ? 'light' : 'dark' })
            }
            aria-label="Toggle theme"
            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-yellow-50 dark:hover:bg-slate-800 transition-colors"
          >
            {db.settings.theme === 'dark' ? (
              <Sun className="w-[18px] h-[18px] text-yellow-400" />
            ) : (
              <Moon className="w-[18px] h-[18px]" />
            )}
          </button>

          <div ref={alertsRef} className="relative">
            <button
              type="button"
              onClick={() => setAlertsOpen((o) => !o)}
              aria-label="Notifications"
              className="relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-red-50 dark:hover:bg-slate-800 transition-colors"
            >
              <Bell className="w-[18px] h-[18px]" />
              {activeAlerts.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-mono font-semibold flex items-center justify-center">
                  {activeAlerts.length}
                </span>
              )}
            </button>

            {alertsOpen && (
              <div className="absolute right-0 mt-2 w-96 max-w-[92vw] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Booking Alerts (&lt;48h &amp; Unpaid)
                  </span>
                  <span className="text-xs font-mono text-red-600 dark:text-red-400 font-semibold">
                    {activeAlerts.length} active
                  </span>
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {activeAlerts.length === 0 ? (
                    <p className="px-4 py-6 text-xs text-center text-slate-500">
                      All bookings settled and no departures within 48 hours.
                    </p>
                  ) : (
                    activeAlerts.map((alert) => (
                      <div
                        key={alert.booking.id}
                        className="px-4 py-3 hover:bg-yellow-50/40 dark:hover:bg-slate-800/70 flex items-start justify-between gap-2.5 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActiveRoute('bookings');
                            setAlertsOpen(false);
                          }}
                          className="flex items-start gap-2.5 text-left min-w-0 flex-1"
                        >
                          {alert.isUpcoming48h ? (
                            <CalendarClock className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                          ) : (
                            <CircleAlert className="w-4 h-4 text-yellow-600 dark:text-yellow-400 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {alert.booking.id} · {alert.booking.customerName}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {alert.isUpcoming48h && alert.departureBadgeLabel
                                ? `${alert.departureBadgeLabel} (${formatDate(alert.booking.travelStartDate, db.settings.dateFormat)})`
                                : formatDate(alert.booking.travelStartDate, db.settings.dateFormat)}
                              {alert.hasUnpaidBalance
                                ? ` · Due ${formatCurrency(alert.remainingAmount, db.settings.currencySymbol)}`
                                : ''}
                            </p>
                          </div>
                        </button>
                        {alert.whatsappUrl && (
                          <a
                            href={alert.whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => setAlertsOpen(false)}
                            title={
                              alert.isUpcoming48h
                                ? 'Send <48h Alert WhatsApp Message'
                                : 'Contact customer via WhatsApp'
                            }
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-md bg-green-600 text-white hover:bg-green-700 shrink-0"
                          >
                            <MessageCircle className="w-3 h-3" />
                            <span>{alert.isUpcoming48h ? '<48h Msg' : 'WhatsApp'}</span>
                          </a>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <div ref={profileRef} className="relative">
            <button
              type="button"
              onClick={() => setProfileOpen((o) => !o)}
              className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-slate-700 hover:bg-stone-50 dark:hover:bg-slate-800 transition-colors"
            >
              <div className="w-7 h-7 rounded-md bg-green-600 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                {currentUser?.avatarInitials || 'AD'}
              </div>
              <div className="hidden sm:block text-left leading-tight">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  {currentUser?.name || 'Administrator'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {currentUser?.role || 'Administrator'}
                </p>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {currentUser?.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {currentUser?.email}
                  </p>
                </div>
                <div className="p-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveRoute('settings');
                      setProfileOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                  >
                    <Settings className="w-4 h-4 text-slate-400" />
                    <span>Agency Settings</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
