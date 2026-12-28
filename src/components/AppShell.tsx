import {
  BarChart3,
  Bell,
  Bot,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DEMO_USERS } from '../data/seedData';
import type { AppRoute, InspectionRecord, UserAccount } from '../types';
import { StatusBadge } from './StatusBadge';

const NAV_ITEMS: Array<{
  id: AppRoute;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'inspections', label: 'Inspections', icon: ClipboardList },
  { id: 'upload', label: 'Document Upload', icon: Upload },
  { id: 'assistant', label: 'AI Assistant', icon: Bot },
  { id: 'reports', label: 'Compliance Reports', icon: FileText },
  { id: 'approvals', label: 'Approval Center', icon: CheckCircle2 },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function AppShell({
  activeRoute,
  onNavigate,
  currentUser,
  onSwitchUser,
  onSignOut,
  records,
  onOpenInspection,
  globalSearch,
  onGlobalSearchChange,
  children,
}: {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  currentUser: UserAccount;
  onSwitchUser: (user: UserAccount) => void;
  onSignOut: () => void;
  records: InspectionRecord[];
  onOpenInspection: (recordId: string) => void;
  globalSearch: string;
  onGlobalSearchChange: (val: string) => void;
  children: ReactNode;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const pendingCount = useMemo(
    () => records.filter((r) => r.approvalStatus === 'Pending Approval').length,
    [records],
  );

  const alerts = useMemo(
    () =>
      records.filter(
        (r) =>
          (r.maxSeverity === 'CRITICAL' && r.approvalStatus !== 'Approved') ||
          r.approvalStatus === 'Pending Approval',
      ),
    [records],
  );

  const searchMatches = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    return records
      .filter(
        (r) =>
          r.id.toLowerCase().includes(q) ||
          r.batchNumber.toLowerCase().includes(q) ||
          r.productId.toLowerCase().includes(q) ||
          r.productName.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [globalSearch, records]);

  const activeLabel = NAV_ITEMS.find((i) => i.id === activeRoute)?.label ?? 'Overview';

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0B1120] text-slate-300">
      <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-5">
        <button
          type="button"
          onClick={() => {
            onNavigate('overview');
            setMobileMenuOpen(false);
          }}
          className="flex items-center gap-2.5 text-left text-white"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600">
            <ShieldCheck className="h-4 w-4 text-white" aria-hidden="true" />
          </div>
          <span className="whitespace-nowrap text-base font-bold tracking-tight">ManuComply AI</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                setMobileMenuOpen(false);
              }}
              aria-current={active ? 'page' : undefined}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 whitespace-nowrap">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </span>
              {item.id === 'approvals' && pendingCount > 0 && (
                <span
                  className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                    active ? 'bg-blue-500 text-white' : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {pendingCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-800/80 px-4 py-3.5 text-xs text-slate-400">
        <p className="font-medium text-slate-200">{currentUser.title}</p>
        <p className="mt-0.5 truncate text-[11px] text-slate-400">{currentUser.department}</p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-60 shrink-0 lg:fixed lg:inset-y-0 lg:left-0 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close navigation overlay"
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw]">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-60">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="hidden min-w-0 items-center gap-2 text-sm sm:flex">
              <span className="text-slate-400">Workspace</span>
              <span className="text-slate-300" aria-hidden="true">/</span>
              <span className="truncate font-semibold text-slate-900">{activeLabel}</span>
            </div>
          </div>

          <div className="flex flex-1 items-center justify-end gap-2 sm:gap-3">
            {/* Global Live Search */}
            <div ref={searchRef} className="relative w-full max-w-xs">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => onGlobalSearchChange(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                placeholder="Search Product ID, Batch, Name..."
                aria-label="Global inspection search"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15"
              />
              {searchFocused && globalSearch.trim().length > 0 && (
                <div className="absolute right-0 top-full z-40 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg sm:w-96">
                  {searchMatches.length === 0 ? (
                    <p className="px-4 py-4 text-sm text-slate-500">
                      No matching inspections for &ldquo;{globalSearch}&rdquo;.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {searchMatches.map((r) => (
                        <li key={r.id}>
                          <button
                            type="button"
                            onClick={() => {
                              onOpenInspection(r.id);
                              setSearchFocused(false);
                            }}
                            className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-slate-50"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-900">
                                {r.productName}
                              </p>
                              <p className="font-mono text-xs text-slate-500">
                                {r.batchNumber} · {r.productId}
                              </p>
                            </div>
                            <StatusBadge status={r.overallStatus} compact />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Notifications Bell */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setProfileOpen(false);
                }}
                className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                aria-label={`Notifications (${alerts.length} active alerts)`}
                aria-expanded={notifOpen}
              >
                <Bell className="h-4 w-4" />
                {alerts.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                    {alerts.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-full z-40 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg sm:w-96">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <h3 className="text-sm font-semibold text-slate-900">Active Alerts</h3>
                    <span className="font-mono text-xs text-slate-500">{alerts.length} open</span>
                  </div>
                  {alerts.length === 0 ? (
                    <p className="px-4 py-6 text-center text-sm text-slate-500">
                      All critical deviations and approvals are resolved.
                    </p>
                  ) : (
                    <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                      {alerts.map((a) => (
                        <li key={a.id}>
                          <button
                            type="button"
                            onClick={() => {
                              onOpenInspection(a.id);
                              setNotifOpen(false);
                            }}
                            className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-slate-900">
                                {a.batchNumber} · {a.productName}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-500">
                                {a.maxSeverity === 'CRITICAL'
                                  ? `Critical deviation · ${a.approvalStatus}`
                                  : `Pending manager review · ${a.overallStatus}`}
                              </p>
                            </div>
                            <StatusBadge status={a.overallStatus} compact />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Profile Menu & Role Switcher */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                className="flex shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left hover:bg-slate-50"
                aria-label="Open role switcher and profile menu"
                aria-expanded={profileOpen}
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#0F172A] font-mono text-[11px] font-semibold text-white">
                  {currentUser.initials}
                </span>
                <span className="hidden whitespace-nowrap text-xs font-semibold text-slate-800 md:inline">
                  {currentUser.role}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-full z-40 mt-2 w-72 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
                  <div className="border-b border-slate-100 px-4 py-3">
                    <p className="text-sm font-semibold text-slate-900">{currentUser.name}</p>
                    <p className="font-mono text-xs text-slate-500">{currentUser.email}</p>
                    <p className="mt-1 text-xs text-slate-600">{currentUser.title}</p>
                  </div>

                  <div className="border-b border-slate-100 px-2 py-2">
                    <p className="px-2 pb-1 text-[11px] font-semibold text-slate-400">
                      Quick Role Switch
                    </p>
                    {DEMO_USERS.map((u) => {
                      const active = u.id === currentUser.id;
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            onSwitchUser(u);
                            setProfileOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                            active
                              ? 'bg-blue-50 font-semibold text-blue-700'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span>
                            {u.title} <span className="text-slate-400">({u.name.split(' ')[0]})</span>
                          </span>
                          {active && <span className="font-mono text-[10px]">ACTIVE</span>}
                        </button>
                      );
                    })}
                  </div>

                  <div className="p-2">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onSignOut();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
