import type { ComponentType } from 'react';
import {
  BarChart3,
  Briefcase,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Compass,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Receipt,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { NavRoute } from '../types';

interface NavItem {
  id: NavRoute;
  label: string;
  icon: ComponentType<{ className?: string }>;
  iconTint: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, iconTint: 'text-emerald-200' },
  { id: 'bookings', label: 'Bookings', icon: CalendarCheck, iconTint: 'text-lime-300' },
  { id: 'customers', label: 'Customers', icon: Users, iconTint: 'text-sky-300' },
  { id: 'payments', label: 'Payments', icon: IndianRupee, iconTint: 'text-amber-300' },
  { id: 'expenses', label: 'Expenses', icon: Receipt, iconTint: 'text-orange-300' },
  { id: 'staff-partners', label: 'Staff & Partners', icon: Briefcase, iconTint: 'text-yellow-300' },
  { id: 'reports', label: 'Reports', icon: BarChart3, iconTint: 'text-green-300' },
  { id: 'settings', label: 'Settings', icon: Settings, iconTint: 'text-cyan-300' },
];

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { db, activeRoute, setActiveRoute, logout } = useApp();
  const { agencyName, agencyTagline, agencyLogoUrl } = db.settings;

  const navigate = (route: NavRoute) => {
    setActiveRoute(route);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 lg:hidden no-print"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 flex flex-col bg-gradient-to-b from-[#064e3b] via-[#065f46] to-[#022c22] text-white border-r border-emerald-950/70 shadow-xl transition-all duration-200 ease-out no-print ${
          collapsed ? 'lg:w-[76px]' : 'lg:w-64'
        } w-64 ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="flex items-center justify-between gap-3 px-4 py-4 border-b border-emerald-800/70 shrink-0">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="flex items-center gap-3 min-w-0 text-left focus:outline-none"
          >
            {agencyLogoUrl ? (
              <img
                src={agencyLogoUrl}
                alt={agencyName}
                className="w-10 h-10 rounded-xl object-cover bg-white ring-2 ring-amber-300/60 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-300 to-yellow-500 flex items-center justify-center text-emerald-950 shadow-sm shrink-0">
                <Compass className="w-5 h-5" />
              </div>
            )}
            {!collapsed && (
              <div className="min-w-0">
                <span className="block font-display font-bold text-[15px] tracking-tight text-white truncate">
                  {agencyName}
                </span>
                <span className="block text-[11px] text-emerald-200/90 italic truncate">
                  {agencyTagline || 'Explore More...'}
                </span>
              </div>
            )}
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="p-1.5 rounded-lg text-emerald-100 hover:text-white hover:bg-emerald-800 lg:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5" aria-label="Main Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-400 text-emerald-950 font-bold shadow-md'
                    : 'text-emerald-100 hover:text-white hover:bg-emerald-800/65'
                } ${collapsed ? 'lg:justify-center lg:px-2' : ''}`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    active ? 'text-emerald-950' : item.iconTint
                  }`}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}

          <div className="pt-2 mt-2 border-t border-emerald-800/60">
            <button
              type="button"
              onClick={logout}
              title={collapsed ? 'Logout' : undefined}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-emerald-100 hover:text-white hover:bg-red-600/80 transition-colors whitespace-nowrap ${
                collapsed ? 'lg:justify-center lg:px-2' : ''
              }`}
            >
              <LogOut className="w-[18px] h-[18px] text-amber-300 shrink-0" />
              {!collapsed && <span className="truncate">Logout</span>}
            </button>
          </div>
        </nav>

        <div className="hidden lg:block px-3 py-3 border-t border-emerald-800/70">
          <div className="flex items-center justify-between">
            {!collapsed && (
              <span className="text-[11px] text-emerald-200/80 font-medium pl-1 truncate">
                Local Storage Active
              </span>
            )}
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className={`p-2 rounded-lg text-emerald-100 hover:text-white hover:bg-emerald-800 transition-colors ${
                collapsed ? 'mx-auto' : ''
              }`}
            >
              {collapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
