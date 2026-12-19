import React, { useState } from 'react';
import { HelpCircle, ShieldCheck } from 'lucide-react';
import { useHotel } from '../../context/HotelContext';
import { AppHeader } from './AppHeader';
import { AppSidebar } from './AppSidebar';
import { Button, ConfirmationDialog, FormDialog } from '../ui/Primitives';

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { logout, role, db } = useHotel();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  return (
    <div className="min-h-screen flex bg-[#F5F7F6] text-[#263746]">
      <AppSidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onOpenHelp={() => setHelpOpen(true)}
        onRequestLogout={() => setLogoutConfirmOpen(true)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <AppHeader
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onRequestLogout={() => setLogoutConfirmOpen(true)}
        />
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      <ConfirmationDialog
        open={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={logout}
        title="Confirm Sign Out"
        message="Are you sure you want to end your current session? Any saved bills, parked orders, and expenses remain safely stored."
        confirmLabel="Sign Out"
        cancelLabel="Stay Signed In"
        variant="danger"
      />

      <FormDialog
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="Help & Operational Guide"
        description={`${db.settings.hotel_name} · Role: ${role === 'owner' ? 'Business Owner' : 'Billing Staff'}`}
      >
        <div className="space-y-4 text-sm text-[#263746]">
          <div className="p-3.5 rounded-lg bg-[#F5F7F6] border border-[#DCE7E3]">
            <p className="font-semibold text-[#172B3A] flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-[#168C78]" />
              POS Table &amp; Room Service Workflow
            </p>
            <p className="text-[13px] font-normal text-[#7B8790] mt-1 leading-relaxed">
              Select either Dining Tables or Hotel Rooms in Billing / POS. Tap menu items to add them, use Park / Hold Order to keep running tabs open, or Settle &amp; Print to generate a GST bill and UPI QR code.
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-[#F5F7F6] border border-[#DCE7E3]">
            <p className="font-semibold text-[#172B3A] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#168C78]" />
              Salary Security &amp; Audit Trail
            </p>
            <p className="text-[13px] font-normal text-[#7B8790] mt-1 leading-relaxed">
              Once a monthly salary entry is locked, editing it requires the Business Owner 4-digit PIN. All bills, cancellations, refunds, expenses, attendance updates, and salary unlocks are recorded automatically in the Audit Trail.
            </p>
          </div>
          <div className="flex justify-end">
            <Button onClick={() => setHelpOpen(false)}>Got it</Button>
          </div>
        </div>
      </FormDialog>
    </div>
  );
}
