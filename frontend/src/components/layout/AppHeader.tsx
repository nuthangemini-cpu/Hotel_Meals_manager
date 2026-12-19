import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  ChevronDown,
  Lock,
  LogOut,
  Menu,
  Search,
  Settings as SettingsIcon,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useHotel } from '../../context/HotelContext';
import { formatDisplayDate, formatINR, toISODate } from '../../lib/formatters';
import { buildSupplierComparisonMatrix } from '../../lib/financeEngine';
import type { AppModuleId } from '../../types/domain';
import { NAV_ITEMS } from './AppSidebar';
import { cn, Input } from '../ui/Primitives';

export function AppHeader({
  onOpenMobileMenu,
  onRequestLogout,
}: {
  onOpenMobileMenu: () => void;
  onRequestLogout: () => void;
}) {
  const {
    db,
    role,
    activeModule,
    setActiveModule,
    globalSearchQuery,
    setGlobalSearchQuery,
    lockSession,
  } = useHotel();

  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const currentNav = NAV_ITEMS.find((n) => n.id === activeModule);
  const todayISO = toISODate();

  // Real actionable notifications derived from stored data
  const alerts = useMemo(() => {
    const list: { id: string; title: string; meta: string; module: AppModuleId }[] = [];

    if (db.active_orders.length > 0) {
      list.push({
        id: 'alert-open-orders',
        title: `${db.active_orders.length} open Table / Room orders pending settlement`,
        meta: db.active_orders.map((o) => o.location_code).join(', '),
        module: 'billing',
      });
    }

    const pendingOcrInvoices = db.invoices.filter((i) => i.ocr_status === 'pending_backend_ocr');
    if (pendingOcrInvoices.length > 0) {
      list.push({
        id: 'alert-invoices',
        title: `${pendingOcrInvoices.length} uploaded/captured invoice awaiting review`,
        meta: pendingOcrInvoices[0].invoice_number,
        module: 'invoices',
      });
    }

    const todayMarkedIds = new Set(
      db.attendance.filter((a) => a.date === todayISO).map((a) => a.employee_id)
    );
    const unmarkedCount = db.employees.filter((e) => e.is_active && !todayMarkedIds.has(e.id)).length;
    if (unmarkedCount > 0) {
      list.push({
        id: 'alert-attendance',
        title: `${unmarkedCount} active staff unmarked for today's attendance`,
        meta: formatDisplayDate(todayISO),
        module: 'staff',
      });
    }

    const { potentialMonthlySavings } = buildSupplierComparisonMatrix(db);
    if (potentialMonthlySavings > 0) {
      list.push({
        id: 'alert-suppliers',
        title: `Supplier optimization opportunity detected`,
        meta: `Est. savings ${formatINR(potentialMonthlySavings)} / cycle`,
        module: 'suppliers',
      });
    }

    return list;
  }, [db, todayISO]);

  // Quick cross-module search hits
  const searchHits = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const hits: { id: string; label: string; sub: string; module: AppModuleId }[] = [];

    db.bills
      .filter(
        (b) =>
          b.bill_number.toLowerCase().includes(q) ||
          b.location_code.toLowerCase().includes(q) ||
          b.guest_name.toLowerCase().includes(q)
      )
      .slice(0, 3)
      .forEach((b) =>
        hits.push({
          id: `hit-bill-${b.id}`,
          label: `${b.bill_number} · ${b.location_code}`,
          sub: `${b.guest_name} · ${formatINR(b.net_amount)}`,
          module: 'billing',
        })
      );

    db.expenses
      .filter(
        (e) =>
          e.description.toLowerCase().includes(q) || e.supplier_name.toLowerCase().includes(q)
      )
      .slice(0, 3)
      .forEach((e) =>
        hits.push({
          id: `hit-exp-${e.id}`,
          label: e.description,
          sub: `Expense · ${formatINR(e.total_amount)}`,
          module: 'expenses',
        })
      );

    db.employees
      .filter((e) => e.name.toLowerCase().includes(q) || e.designation.toLowerCase().includes(q))
      .slice(0, 2)
      .forEach((e) =>
        hits.push({
          id: `hit-emp-${e.id}`,
          label: e.name,
          sub: e.designation,
          module: 'staff',
        })
      );

    db.suppliers
      .filter((s) => s.name.toLowerCase().includes(q))
      .slice(0, 2)
      .forEach((s) =>
        hits.push({
          id: `hit-sup-${s.id}`,
          label: s.name,
          sub: s.category,
          module: 'suppliers',
        })
      );

    return hits.slice(0, 7);
  }, [db, globalSearchQuery]);

  return (
    <header className="h-16 bg-white border-b border-[#DCE7E3] px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
      {/* Left: Mobile menu trigger + Breadcrumb & Page Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-1 rounded-lg text-[#263746] hover:bg-[#F5F7F6] cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 font-sans text-xs">
            <span className="truncate hidden sm:inline font-medium text-[#7B8790]">
              {db.settings.hotel_name}
            </span>
            <span className="hidden sm:inline text-[#7B8790]" aria-hidden="true">
              /
            </span>
            <span className="text-[#168C78] font-semibold truncate">
              {currentNav?.label || 'Workspace'}
            </span>
          </div>
          <h1 className="font-display text-lg sm:text-xl font-bold text-[#172B3A] leading-tight truncate">
            {currentNav?.label || 'Dashboard'}
          </h1>
        </div>
      </div>

      {/* Right: Global Search, Date, Notifications, Profile */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Global search */}
        <div className="relative hidden md:block w-56 lg:w-64">
          <Search className="w-4 h-4 text-[#7B8790] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={globalSearchQuery}
            onFocus={() => setSearchOpen(true)}
            onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
            onChange={(e) => {
              setGlobalSearchQuery(e.target.value);
              setSearchOpen(true);
            }}
            placeholder="Search bills, expenses, staff..."
            className="h-9 pl-9 text-xs bg-[#F5F7F6]"
          />
          <AnimatePresence>
            {searchOpen && searchHits.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.98 }}
                transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                className="absolute right-0 top-11 w-80 bg-white border border-[#DCE7E3] rounded-xl shadow-lg py-1.5 z-40"
              >
                <p className="px-3 py-1 text-[11px] font-medium text-[#7B8790]">Quick Jump</p>
                {searchHits.map((hit) => (
                  <button
                    key={hit.id}
                    type="button"
                    onMouseDown={() => {
                      setActiveModule(hit.module);
                      setSearchOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-[#F5F7F6] transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-medium text-[#172B3A] truncate">{hit.label}</p>
                    <p className="text-[11px] text-[#7B8790] truncate">{hit.sub}</p>
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Current Date */}
        <span className="hidden xl:inline-block text-xs font-mono tabular-nums text-[#7B8790] px-2.5 py-1.5 rounded-lg bg-[#F5F7F6] border border-[#DCE7E3]">
          {formatDisplayDate(todayISO)}
        </span>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((o) => !o);
              setProfileOpen(false);
            }}
            aria-label="Open notifications"
            className="relative p-2 rounded-lg border border-[#DCE7E3] bg-white text-[#263746] hover:bg-[#F5F7F6] hover:border-[#168C78]/40 transition-colors cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {alerts.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#E9A23B] text-[#172B3A] text-[10px] font-mono font-semibold flex items-center justify-center">
                {alerts.length}
              </span>
            )}
          </button>
          <AnimatePresence>
            {notifOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.98 }}
                transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
                className="absolute right-0 top-11 w-80 bg-white border border-[#DCE7E3] rounded-xl shadow-lg p-3 z-40"
              >
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#DCE7E3]">
                  <span className="text-xs font-semibold text-[#172B3A]">Operational Alerts</span>
                  <span className="text-[11px] text-[#7B8790] font-mono">{alerts.length} active</span>
                </div>
                {alerts.length === 0 ? (
                  <p className="text-xs text-[#7B8790] py-4 text-center">
                    All daily checks are up to date.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {alerts.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          setActiveModule(a.module);
                          setNotifOpen(false);
                        }}
                        className="w-full text-left p-2 rounded-lg hover:bg-[#F5F7F6] transition-colors cursor-pointer"
                      >
                        <p className="text-xs font-medium text-[#263746]">{a.title}</p>
                        <p className="text-[11px] text-[#7B8790] mt-0.5">{a.meta}</p>
                      </button>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Profile Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((o) => !o);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-lg border border-[#DCE7E3] bg-white hover:bg-[#F5F7F6] hover:border-[#168C78]/40 transition-colors cursor-pointer"
          >
            <div
              className={cn(
                'w-7 h-7 rounded-md flex items-center justify-center shrink-0',
                role === 'owner'
                  ? 'bg-[#172B3A] text-white'
                  : 'bg-[#DFF3ED] text-[#168C78]'
              )}
            >
              {role === 'owner' ? (
                <ShieldCheck className="w-4 h-4" />
              ) : (
                <UserCheck className="w-4 h-4" />
              )}
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-xs font-semibold text-[#172B3A] leading-tight whitespace-nowrap">
                {role === 'owner' ? 'Business Owner' : 'Billing Staff'}
              </p>
              <p className="text-[10px] text-[#7B8790] leading-tight whitespace-nowrap">
                {role === 'owner' ? 'Full Access' : 'POS & Desk'}
              </p>
            </div>
            <ChevronDown
              className={cn(
                'w-3.5 h-3.5 text-[#7B8790] transition-transform duration-150',
                profileOpen && 'rotate-180'
              )}
            />
          </button>

          <AnimatePresence>
            {profileOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.98 }}
                transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
                className="absolute right-0 top-11 w-56 bg-white border border-[#DCE7E3] rounded-xl shadow-lg py-1.5 z-40"
              >
                <div className="px-3 py-2 border-b border-[#DCE7E3]">
                  <p className="text-xs font-semibold text-[#172B3A]">
                    {role === 'owner' ? 'Business Owner' : 'Billing Staff'}
                  </p>
                  <p className="text-[11px] text-[#7B8790] truncate">{db.settings.hotel_name}</p>
                </div>
                {role === 'owner' && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveModule('settings');
                      setProfileOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[#263746] hover:bg-[#F5F7F6] transition-colors cursor-pointer"
                  >
                    <SettingsIcon className="w-3.5 h-3.5 text-[#7B8790]" />
                    Hotel &amp; PIN Settings
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    lockSession('manual');
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[#263746] hover:bg-[#F5F7F6] transition-colors cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5 text-[#7B8790]" />
                  Lock Session Screen
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onRequestLogout();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[#E16D65] hover:bg-[#FEE2E2]/40 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
