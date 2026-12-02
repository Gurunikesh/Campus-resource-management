import { useState, type ReactNode } from 'react';
import {
  Bell,
  LogOut,
  Menu,
  RefreshCw,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export interface NavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  tag: string;
  tone: 'emerald' | 'amber' | 'rose' | 'blue';
}

interface PortalShellProps {
  portalLabel: string;
  navItems: NavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  notifications?: NotificationItem[];
  children: ReactNode;
}

export function PortalShell({
  portalLabel,
  navItems,
  activeTab,
  onSelectTab,
  notifications = [],
  children,
}: PortalShellProps) {
  const { user, logout, refreshCampus } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);

  if (!user) return null;

  const initials = user.full_name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const currentTab = navItems.find((n) => n.id === activeTab);

  const handleRefresh = async () => {
    setSyncing(true);
    try {
      await refreshCampus();
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-slate-50/70">
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-slate-950/50 z-30 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* White Sidebar with Amrita Crimson/Maroon Accents */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-72 bg-white text-slate-700 border-r border-slate-200 flex flex-col transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-1.5 w-full bg-gradient-to-r from-maroon-dark via-maroon-primary to-maroon-light shrink-0" />
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-maroon-dark via-maroon-primary to-maroon-light flex items-center justify-center text-white font-black text-lg shadow-sm">
              A
            </div>
            <div>
              <h1 className="font-extrabold text-maroon-dark text-sm tracking-tight">Amrita Campus Hub</h1>
              <p className="text-[11px] font-bold text-maroon-primary uppercase tracking-wider">
                {portalLabel}
              </p>
            </div>
          </div>
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden text-slate-400 hover:text-maroon-primary p-1"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const active = item.id === activeTab;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectTab(item.id);
                  setMobileOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                  active
                    ? 'bg-maroon-primary text-white shadow-sm'
                    : 'text-slate-600 hover:bg-rose-50 hover:text-maroon-primary'
                }`}
              >
                <span className="flex items-center gap-3 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`ml-2 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                      active ? 'bg-white text-maroon-primary' : 'bg-maroon-primary text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 bg-slate-50/70">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-maroon-primary text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">{user.full_name}</p>
                <p className="text-[10px] text-slate-500 truncate">
                  {user.roll_number || user.staff_id || user.email}
                </p>
              </div>
            </div>
            <button
              onClick={logout}
              title="Sign Out"
              className="p-2 rounded-lg bg-rose-50 hover:bg-maroon-primary text-maroon-primary hover:text-white border border-rose-200 transition shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between shrink-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-rose-50 hover:text-maroon-primary"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-base lg:text-lg font-extrabold text-maroon-dark truncate">
                {currentTab?.label || portalLabel}
              </h2>
              <p className="text-[11px] text-slate-500 hidden sm:block truncate">
                {user.department} • {user.role.replace('_', ' ')}
                {user.is_advisor && user.advisory_section ? ` • Advisor (${user.advisory_section})` : ''}
                {user.is_incharge ? ' • In-Charge' : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleRefresh}
              title="Sync latest data"
              className="p-2 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-maroon-primary transition"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin text-maroon-primary' : ''}`} />
            </button>

            <div className="relative">
              <button
                onClick={() => setNotifOpen((v) => !v)}
                className="relative p-2 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-maroon-primary transition"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                {notifications.length > 0 && (
                  <span className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 bg-maroon-primary text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-white">
                    {notifications.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden z-40">
                  <div className="px-4 py-3 bg-rose-50/70 border-b border-rose-100 flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-maroon-dark">
                      Workflow Updates
                    </span>
                    <button onClick={() => setNotifOpen(false)} className="text-slate-400 hover:text-maroon-primary">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400">
                        All caught up — no pending alerts.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className="p-3.5 hover:bg-slate-50 transition">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-slate-900">{n.title}</p>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                                n.tone === 'emerald'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : n.tone === 'amber'
                                  ? 'bg-amber-100 text-amber-800'
                                  : n.tone === 'rose'
                                  ? 'bg-rose-100 text-maroon-primary'
                                  : 'bg-blue-100 text-blue-800'
                              }`}
                            >
                              {n.tag}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 mt-1">{n.description}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
