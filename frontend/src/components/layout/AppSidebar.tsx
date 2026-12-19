import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  ChefHat,
  ClipboardList,
  FileSpreadsheet,
  HelpCircle,
  LayoutDashboard,
  LineChart,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Settings,
  ShieldCheck,
  TrendingUp,
  Truck,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useHotel } from '../../context/HotelContext';
import type { AppModuleId } from '../../types/domain';
import { cn } from '../ui/Primitives';

interface NavItem {
  id: AppModuleId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  ownerOnly?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'billing', label: 'Billing / POS', icon: Receipt },
  { id: 'overview', label: 'Overview', icon: BarChart3, ownerOnly: true },
  { id: 'expenses', label: 'Expenses', icon: Wallet },
  { id: 'invoices', label: 'Invoices', icon: FileSpreadsheet },
  { id: 'staff', label: 'Staff Management', icon: Users },
  { id: 'suppliers', label: 'Suppliers', icon: Truck },
  { id: 'reports', label: 'Reports', icon: LineChart, ownerOnly: true },
  { id: 'forecast', label: 'Forecast', icon: TrendingUp, ownerOnly: true },
  { id: 'audit', label: 'Audit Trail', icon: ClipboardList, ownerOnly: true },
  { id: 'settings', label: 'Settings', icon: Settings, ownerOnly: true },
];

export function AppSidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onOpenHelp,
  onRequestLogout,
}: {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenHelp: () => void;
  onRequestLogout: () => void;
}) {
  const { db, role, activeModule, setActiveModule } = useHotel();

  const visibleItems = NAV_ITEMS.filter((item) => !item.ownerOnly || role === 'owner');

  const handleSelect = (id: AppModuleId) => {
    setActiveModule(id);
    onCloseMobile();
  };

  const sidebarContent = (isMobile: boolean) => (
    <div className="flex flex-col h-full bg-[#172B3A] text-white select-none">
      {/* Brand header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#168C78] flex items-center justify-center shrink-0 shadow-xs">
            <ChefHat className="w-5 h-5 text-white" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <p className="font-display text-[15px] font-bold text-white truncate tracking-tight">
                Hotel Meals Manager
              </p>
              <p className="font-sans text-[11.5px] font-normal text-white/70 truncate">
                {db.settings.hotel_name}
              </p>
            </div>
          )}
        </div>
        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-white/65 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {/* Main navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1" aria-label="Primary navigation">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = activeModule === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              title={collapsed && !isMobile ? item.label : undefined}
              className={cn(
                'group relative w-full flex items-center gap-3 px-3 py-2.5 rounded-lg font-sans text-[13.5px] transition-colors duration-150 cursor-pointer whitespace-nowrap',
                active
                  ? 'text-white font-semibold'
                  : 'text-white/80 font-medium hover:text-white hover:bg-white/8',
                collapsed && !isMobile && 'justify-center px-2'
              )}
            >
              {active && (
                <motion.span
                  layoutId={isMobile ? 'sidebar-active-mobile' : 'sidebar-active-desktop'}
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute inset-0 rounded-lg bg-[#168C78] shadow-xs"
                  aria-hidden="true"
                />
              )}
              {active && (
                <motion.span
                  layoutId={isMobile ? 'sidebar-accent-mobile' : 'sidebar-accent-desktop'}
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[#DFF3ED]"
                  aria-hidden="true"
                />
              )}
              <Icon
                className={cn(
                  'relative z-10 w-4.5 h-4.5 shrink-0 transition-transform duration-150',
                  !active && 'group-hover:translate-x-0.5'
                )}
              />
              {(!collapsed || isMobile) && (
                <span className="relative z-10 truncate">{item.label}</span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom sidebar actions */}
      <div className="p-2.5 border-t border-white/10 space-y-1 shrink-0">
        <button
          type="button"
          onClick={() => {
            onOpenHelp();
            onCloseMobile();
          }}
          title={collapsed && !isMobile ? 'Help & Support' : undefined}
          className={cn(
            'w-full flex items-center gap-3 px-3 py-2 rounded-lg font-sans text-[13.5px] font-medium text-white/80 hover:text-white hover:bg-white/8 transition-colors cursor-pointer whitespace-nowrap',
            collapsed && !isMobile && 'justify-center px-2'
          )}
        >
          <HelpCircle className="w-4 h-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Help &amp; Support</span>}
        </button>

        <div
          className={cn(
            'flex items-center gap-2.5 px-3 py-2 rounded-lg bg-white/5',
            collapsed && !isMobile && 'justify-center px-2'
          )}
        >
          <div className="w-7 h-7 rounded-md bg-[#DFF3ED] text-[#172B3A] flex items-center justify-center shrink-0">
            {role === 'owner' ? (
              <ShieldCheck className="w-4 h-4" />
            ) : (
              <UserCheck className="w-4 h-4" />
            )}
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0 flex-1">
              <p className="font-sans text-xs font-semibold text-white truncate">
                {role === 'owner' ? 'Business Owner' : 'Billing Staff'}
              </p>
              <p className="font-sans text-[11px] font-normal text-white/70 truncate">
                Active Session
              </p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onRequestLogout}
          title={collapsed && !isMobile ? 'Logout' : undefined}
          className={cn(
            'w-full flex items-center gap-3 px-3 py-2 rounded-lg font-sans text-[13.5px] font-medium text-[#FCA5A5] hover:bg-white/8 transition-colors cursor-pointer whitespace-nowrap',
            collapsed && !isMobile && 'justify-center px-2'
          )}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed/sticky sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 h-screen sticky top-0 border-r border-[#172B3A] transition-[width] duration-200 no-print',
          collapsed ? 'w-[72px]' : 'w-[252px]'
        )}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile responsive drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex no-print">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="fixed inset-0 bg-[#172B3A]/50"
              onClick={onCloseMobile}
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 w-[264px] max-w-[82vw] h-full shadow-xl"
            >
              {sidebarContent(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
