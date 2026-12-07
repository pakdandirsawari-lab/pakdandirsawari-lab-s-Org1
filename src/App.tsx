/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { Header } from './components/Header';
import { LoginScreen } from './components/LoginScreen';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/ToastContainer';
import { AppProvider, useApp } from './context/AppContext';
import { BookingsPage } from './pages/BookingsPage';
import { CustomersPage } from './pages/CustomersPage';
import { DashboardPage } from './pages/DashboardPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { StaffPartnersPage } from './pages/StaffPartnersPage';

function AppShell() {
  const { currentUser, activeRoute, isLoading } = useApp();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!currentUser) {
    return <LoginScreen />;
  }

  return (
    <div className="min-h-screen flex bg-[#FFFEF9] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header onOpenMobileMenu={() => setMobileMenuOpen(true)} />

        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {isLoading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-red-100 dark:border-slate-800 animate-pulse"
                  />
                ))}
              </div>
              <div className="h-64 rounded-xl bg-white dark:bg-slate-900 border border-red-100 dark:border-slate-800 animate-pulse" />
            </div>
          ) : (
            <>
              {activeRoute === 'dashboard' && <DashboardPage />}
              {activeRoute === 'bookings' && <BookingsPage />}
              {activeRoute === 'customers' && <CustomersPage />}
              {activeRoute === 'payments' && <PaymentsPage />}
              {activeRoute === 'expenses' && <ExpensesPage />}
              {activeRoute === 'staff-partners' && <StaffPartnersPage />}
              {activeRoute === 'reports' && <ReportsPage />}
              {activeRoute === 'settings' && <SettingsPage />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
      <ToastContainer />
    </AppProvider>
  );
}
