import React from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { HotelProvider, useHotel } from './context/HotelContext';
import { LoginScreen, SessionExpiredOverlay } from './components/auth/AuthScreens';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { DashboardModule } from './components/dashboard/DashboardModule';
import { BillingModule } from './components/billing/BillingModule';
import { ExpensesModule } from './components/expenses/ExpensesModule';
import { InvoicesModule } from './components/invoices/InvoicesModule';
import { StaffModule } from './components/staff/StaffModule';
import { SuppliersModule } from './components/suppliers/SuppliersModule';
import { OverviewAndReportsModule } from './components/reports/OverviewAndReportsModule';
import { ForecastModule } from './components/forecast/ForecastModule';
import { AuditTrailModule } from './components/audit/AuditTrailModule';
import { SettingsModule } from './components/settings/SettingsModule';
import { NotificationToastContainer } from './components/common/CommonWidgets';

function AppShell() {
  const { isAuthenticated, isLoading, isSessionExpired, activeModule, role } = useHotel();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F5F9F8] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-9 h-9 rounded-full border-2 border-[#168C78] border-t-transparent animate-spin mx-auto" />
          <p className="text-sm font-medium text-[#263746]">Connecting to Hotel Meals Manager...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <>
        <LoginScreen />
        <NotificationToastContainer />
      </>
    );
  }

  const renderModule = () => {
    switch (activeModule) {
      case 'dashboard':
        return <DashboardModule />;
      case 'billing':
        return <BillingModule />;
      case 'overview':
        return role === 'owner' ? <OverviewAndReportsModule mode="overview" /> : <DashboardModule />;
      case 'expenses':
        return <ExpensesModule />;
      case 'invoices':
        return <InvoicesModule />;
      case 'staff':
        return <StaffModule />;
      case 'suppliers':
        return <SuppliersModule />;
      case 'reports':
        return role === 'owner' ? <OverviewAndReportsModule mode="reports" /> : <DashboardModule />;
      case 'forecast':
        return role === 'owner' ? <ForecastModule /> : <DashboardModule />;
      case 'audit':
        return role === 'owner' ? <AuditTrailModule /> : <DashboardModule />;
      case 'settings':
        return role === 'owner' ? <SettingsModule /> : <DashboardModule />;
      default:
        return <DashboardModule />;
    }
  };

  return (
    <>
      <DashboardLayout>
        <AnimatePresence mode="wait">
          <motion.div
            key={activeModule}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          >
            {renderModule()}
          </motion.div>
        </AnimatePresence>
      </DashboardLayout>

      {isSessionExpired && <SessionExpiredOverlay />}
      <NotificationToastContainer />
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <HotelProvider>
        <AppShell />
      </HotelProvider>
    </MotionConfig>
  );
}
