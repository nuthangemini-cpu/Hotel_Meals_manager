import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ApiError, setOnUnauthorizedHandler } from '../services/api/apiClient';
import { auditApi } from '../services/api/auditApi';
import { authApi } from '../services/api/authApi';
import { backupApi } from '../services/api/backupApi';
import { billingApi } from '../services/api/billingApi';
import { expensesApi } from '../services/api/expensesApi';
import { invoicesApi } from '../services/api/invoicesApi';
import { settingsApi } from '../services/api/settingsApi';
import { staffApi } from '../services/api/staffApi';
import { suppliersApi } from '../services/api/suppliersApi';
import type {
  ActiveOrder,
  ActiveOrderItem,
  AppDatabase,
  AppModuleId,
  AttendanceStatus,
  BackupBundle,
  Bill,
  Employee,
  Expense,
  HotelSettings,
  MealPeriod,
  MenuItem,
  PaymentMethod,
  ServiceType,
  Supplier,
  SupplierQuote,
  UserRole,
} from '../types/domain';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
}

function createEmptyDatabase(): AppDatabase {
  return {
    schema_version: 1,
    settings: {
      id: 1,
      hotel_name: 'Hotel Meals Manager',
      tagline: '',
      address: '',
      gstin: '',
      phone: '',
      email: '',
      gst_rate_pct: 5,
      table_count: 24,
      room_count: 18,
      upi_id: '',
      bill_prefix: 'CLH',
      receipt_footer: '',
      owner_pin: '',
      staff_pin: '',
      pin_configured: true,
      session_timeout_minutes: 30,
      updated_at: new Date().toISOString(),
    },
    categories: [],
    menu_items: [],
    locations: [],
    active_orders: [],
    bills: [],
    expenses: [],
    invoices: [],
    employees: [],
    attendance: [],
    salaries: [],
    suppliers: [],
    supplier_quotes: [],
    audit_logs: [],
  };
}

interface HotelContextValue {
  db: AppDatabase;
  role: UserRole | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isSessionExpired: boolean;
  activeModule: AppModuleId;
  setActiveModule: (module: AppModuleId) => void;
  globalSearchQuery: string;
  setGlobalSearchQuery: (q: string) => void;
  toasts: ToastMessage[];
  notify: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Auth
  loginWithPin: (
    role: UserRole,
    pin: string,
    username?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  setupInitialPins: (ownerPin: string, staffPin: string) => Promise<void>;
  logout: () => Promise<void>;
  lockSession: (reason?: 'manual' | 'timeout') => Promise<void>;
  unlockSessionWithPin: (pin: string) => Promise<{ ok: boolean; error?: string }>;

  // POS & Billing
  upsertActiveOrder: (payload: {
    location_id: string;
    location_code: string;
    service_type: ServiceType;
    guest_name: string;
    guest_count: number;
    meal_period: MealPeriod;
    items: ActiveOrderItem[];
    discount_type: 'percent' | 'flat';
    discount_value: number;
  }) => Promise<void>;
  settleBill: (payload: {
    location_id?: string;
    service_type: ServiceType;
    location_code: string;
    guest_name: string;
    guest_count: number;
    meal_period: MealPeriod;
    items: ActiveOrderItem[];
    discount_type: 'percent' | 'flat';
    discount_value: number;
    payment_method: PaymentMethod;
  }) => Promise<Bill>;
  cancelBill: (billId: string, reason: string) => Promise<void>;
  refundBill: (
    billId: string,
    payload: { amount: number; reason: string; refund_method: PaymentMethod }
  ) => Promise<void>;

  // Expenses
  addExpense: (
    payload: Omit<Expense, 'id' | 'total_amount' | 'created_by_role' | 'created_at' | 'updated_at'>
  ) => Promise<void>;
  updateExpense: (
    expenseId: string,
    payload: Omit<Expense, 'id' | 'total_amount' | 'created_by_role' | 'created_at' | 'updated_at'>
  ) => Promise<void>;
  deleteExpense: (expenseId: string) => Promise<void>;

  // Invoices
  createInvoice: (payload: {
    supplier_id: string;
    supplier_name: string;
    invoice_number: string;
    invoice_date: string;
    tax_amount: number;
    capture_method: 'manual' | 'upload' | 'camera';
    attachment_data_url?: string;
    attachment_file?: File;
    notes?: string;
    items: { item_name: string; quantity: number; unit: string; unit_price: number }[];
  }) => Promise<void>;

  // Staff & Salaries
  addEmployee: (payload: Omit<Employee, 'id' | 'employee_code' | 'created_at'>) => Promise<void>;
  updateEmployee: (
    employeeId: string,
    payload: Partial<Omit<Employee, 'id' | 'employee_code' | 'created_at'>>
  ) => Promise<void>;
  toggleEmployeeActive: (employeeId: string) => Promise<void>;
  markAttendance: (employeeId: string, date: string, status: AttendanceStatus) => Promise<void>;
  saveAndLockSalary: (payload: {
    employee_id: string;
    month_key: string;
    bonus_amount: number;
    working_days_in_month: number;
    notes?: string;
  }) => Promise<void>;
  unlockSalaryWithOwnerPin: (
    employeeId: string,
    monthKey: string,
    pin: string
  ) => Promise<{ ok: boolean; error?: string }>;

  // Suppliers
  addSupplier: (payload: Omit<Supplier, 'id' | 'is_active' | 'created_at'>) => Promise<void>;
  upsertSupplierQuote: (payload: Omit<SupplierQuote, 'id'>) => Promise<void>;

  // Settings & Backup
  updateHotelSettings: (payload: Partial<HotelSettings>) => Promise<void>;
  updateRolePin: (targetRole: UserRole, newPin: string) => Promise<void>;
  upsertMenuItem: (payload: Omit<MenuItem, 'id'> & { id?: string }) => Promise<void>;
  deleteMenuItem: (menuItemId: string) => Promise<void>;
  exportBackup: () => Promise<BackupBundle>;
  restoreBackup: (bundle: BackupBundle) => Promise<void>;
  resetDemoData: () => Promise<void>;
}

const OWNER_ONLY_MODULES: AppModuleId[] = ['overview', 'reports', 'forecast', 'audit', 'settings'];

const HotelContext = createContext<HotelContextValue | null>(null);

export function HotelProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<AppDatabase>(() => createEmptyDatabase());
  const [role, setRole] = useState<UserRole | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSessionExpired, setIsSessionExpired] = useState(false);
  const [activeModule, setActiveModuleState] = useState<AppModuleId>('dashboard');
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showApiError = useCallback(
    (err: unknown, fallbackTitle: string) => {
      const msg = err instanceof ApiError || err instanceof Error ? err.message : fallbackTitle;
      notify({ type: 'error', title: fallbackTitle, description: msg });
    },
    [notify]
  );

  const hydrateWorkspace = useCallback(async (activeRole: UserRole) => {
    const [
      settings,
      categories,
      menu_items,
      locations,
      active_orders,
      bills,
      expenses,
      invoices,
      employees,
      attendance,
      suppliers,
      supplier_quotes,
      salaries,
      audit_logs,
    ] = await Promise.all([
      settingsApi.getSettings(),
      settingsApi.getMenuCategories(),
      settingsApi.getMenuItems(),
      billingApi.getLocations(),
      billingApi.getActiveOrders(),
      billingApi.getBills(),
      expensesApi.getExpenses(),
      invoicesApi.getInvoices(),
      staffApi.getEmployees(),
      staffApi.getAttendance(),
      suppliersApi.getSuppliers(),
      suppliersApi.getQuotes(),
      activeRole === 'owner' ? staffApi.getSalaries() : Promise.resolve([]),
      activeRole === 'owner' ? auditApi.getAuditLogs() : Promise.resolve([]),
    ]);

    setDb({
      schema_version: 1,
      settings: {
        ...settings,
        owner_pin: '',
        staff_pin: '',
      },
      categories,
      menu_items,
      locations,
      active_orders,
      bills,
      expenses,
      invoices,
      employees,
      attendance,
      salaries,
      suppliers,
      supplier_quotes,
      audit_logs,
    });
  }, []);

  const refreshAuditIfOwner = useCallback(async () => {
    if (role !== 'owner') return;
    try {
      const logs = await auditApi.getAuditLogs();
      setDb((prev) => ({ ...prev, audit_logs: logs }));
    } catch {
      // Non-fatal background audit refresh
    }
  }, [role]);

  // Bootstrap CSRF, public hotel info, and existing session on mount
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await authApi.getCsrf();
        const pub = await settingsApi.getPublicHotelInfo().catch(() => null);
        if (mounted && pub) {
          setDb((prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              hotel_name: pub.hotel_name,
              tagline: pub.tagline,
              pin_configured: pub.pin_configured,
              session_timeout_minutes: pub.session_timeout_minutes,
            },
          }));
        }
        const me = await authApi.me().catch(() => null);
        if (mounted && me?.user) {
          setRole(me.user.role);
          setIsSessionExpired(me.is_locked);
          await hydrateWorkspace(me.user.role);
        }
      } catch (err) {
        if (mounted) {
          showApiError(err, 'Failed to connect to backend server');
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [hydrateWorkspace, showApiError]);

  useEffect(() => {
    setOnUnauthorizedHandler(() => {
      setIsSessionExpired(true);
    });
    return () => setOnUnauthorizedHandler(null);
  }, []);

  const setActiveModule = useCallback(
    (module: AppModuleId) => {
      if (role === 'staff' && OWNER_ONLY_MODULES.includes(module)) {
        notify({
          type: 'warning',
          title: 'Owner access required',
          description: 'That module is restricted to the Business Owner role.',
        });
        return;
      }
      setActiveModuleState(module);
    },
    [role, notify]
  );

  // Idle session expiration monitor
  useEffect(() => {
    if (!role || isSessionExpired) return;
    const timeoutMs = Math.max(5, db.settings.session_timeout_minutes) * 60 * 1000;
    let timer = window.setTimeout(() => {
      authApi.lockSession('timeout').catch(() => undefined);
      setIsSessionExpired(true);
    }, timeoutMs);

    const resetTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        authApi.lockSession('timeout').catch(() => undefined);
        setIsSessionExpired(true);
      }, timeoutMs);
    };

    const events = ['mousedown', 'keydown', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [role, isSessionExpired, db.settings.session_timeout_minutes]);

  const loginWithPin = useCallback(
    async (selectedRole: UserRole, pin: string, username?: string) => {
      try {
        const res = await authApi.login(selectedRole, pin, username);
        await hydrateWorkspace(res.user.role);
        setRole(res.user.role);
        setIsSessionExpired(false);
        setActiveModuleState('dashboard');
        notify({
          type: 'success',
          title: `Signed in as ${res.user.display_name || (res.user.role === 'owner' ? 'Business Owner' : 'Billing Staff')}`,
        });
        return { ok: true };
      } catch (err) {
        const msg = err instanceof ApiError ? err.message : 'Unable to verify PIN with server.';
        return { ok: false, error: msg };
      }
    },
    [hydrateWorkspace, notify]
  );

  const setupInitialPins = useCallback(
    async (ownerPin: string, staffPin: string) => {
      try {
        await authApi.setupPins(ownerPin, staffPin);
        setDb((prev) => ({
          ...prev,
          settings: { ...prev.settings, pin_configured: true },
        }));
        notify({
          type: 'success',
          title: 'PIN credentials saved',
          description: 'You can now sign in with your 4-digit PINs.',
        });
      } catch (err) {
        showApiError(err, 'Failed to configure PINs');
      }
    },
    [notify, showApiError]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout('manual');
    } catch {
      // Clear local session state regardless
    }
    setRole(null);
    setIsSessionExpired(false);
    setActiveModuleState('dashboard');
    setGlobalSearchQuery('');
    setDb((prev) => ({ ...createEmptyDatabase(), settings: { ...createEmptyDatabase().settings, hotel_name: prev.settings.hotel_name, pin_configured: prev.settings.pin_configured } }));
  }, []);

  const lockSession = useCallback(async (reason: 'manual' | 'timeout' = 'manual') => {
    try {
      await authApi.lockSession(reason);
    } catch {
      // Lock UI even if network call fails
    }
    setIsSessionExpired(true);
  }, []);

  const unlockSessionWithPin = useCallback(
    async (pin: string) => {
      if (!role) return { ok: false, error: 'No active user session' };
      try {
        await authApi.unlockSession(pin);
        setIsSessionExpired(false);
        notify({ type: 'success', title: 'Session unlocked' });
        return { ok: true };
      } catch (err) {
        const msg = err instanceof ApiError ? err.message : 'Invalid PIN for current session';
        return { ok: false, error: msg };
      }
    },
    [role, notify]
  );

  const upsertActiveOrder = useCallback(
    async (payload: {
      location_id: string;
      location_code: string;
      service_type: ServiceType;
      guest_name: string;
      guest_count: number;
      meal_period: MealPeriod;
      items: ActiveOrderItem[];
      discount_type: 'percent' | 'flat';
      discount_value: number;
    }) => {
      try {
        const res = await billingApi.upsertActiveOrder(payload);
        setDb((prev) => {
          let nextOrders: ActiveOrder[];
          if ('cleared' in res && res.cleared) {
            nextOrders = prev.active_orders.filter((o) => o.location_id !== payload.location_id);
          } else {
            const saved = res as ActiveOrder;
            const exists = prev.active_orders.some((o) => o.location_id === saved.location_id);
            nextOrders = exists
              ? prev.active_orders.map((o) => (o.location_id === saved.location_id ? saved : o))
              : [saved, ...prev.active_orders];
          }
          return { ...prev, active_orders: nextOrders };
        });
        notify({
          type: 'info',
          title: payload.items.length === 0 ? `Cleared ${payload.location_code}` : `Order parked on ${payload.location_code}`,
        });
        refreshAuditIfOwner();
      } catch (err) {
        showApiError(err, 'Failed to save order');
      }
    },
    [notify, refreshAuditIfOwner, showApiError]
  );

  const settleBill = useCallback(
    async (payload: {
      location_id?: string;
      service_type: ServiceType;
      location_code: string;
      guest_name: string;
      guest_count: number;
      meal_period: MealPeriod;
      items: ActiveOrderItem[];
      discount_type: 'percent' | 'flat';
      discount_value: number;
      payment_method: PaymentMethod;
    }) => {
      try {
        const createdBill = await billingApi.settleBill({
          ...payload,
          idempotency_key: `${payload.location_code}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        });
        setDb((prev) => ({
          ...prev,
          active_orders: payload.location_id
            ? prev.active_orders.filter((o) => o.location_id !== payload.location_id)
            : prev.active_orders,
          bills: [createdBill, ...prev.bills],
        }));
        notify({
          type: 'success',
          title: `Bill ${createdBill.bill_number} settled`,
          description: `${createdBill.location_code} · ₹${createdBill.total_amount.toLocaleString('en-IN')}`,
        });
        refreshAuditIfOwner();
        return createdBill;
      } catch (err) {
        showApiError(err, 'Failed to settle bill');
        throw err;
      }
    },
    [notify, refreshAuditIfOwner, showApiError]
  );

  const cancelBill = useCallback(
    async (billId: string, reason: string) => {
      try {
        const updated = await billingApi.cancelBill(billId, reason);
        setDb((prev) => ({
          ...prev,
          bills: prev.bills.map((b) => (b.id === billId ? updated : b)),
        }));
        notify({ type: 'warning', title: 'Bill cancelled', description: 'Totals & audit log updated.' });
        refreshAuditIfOwner();
      } catch (err) {
        showApiError(err, 'Failed to cancel bill');
      }
    },
    [notify, refreshAuditIfOwner, showApiError]
  );

  const refundBill = useCallback(
    async (billId: string, payload: { amount: number; reason: string; refund_method: PaymentMethod }) => {
      try {
        const updated = await billingApi.refundBill(billId, payload);
        setDb((prev) => ({
          ...prev,
          bills: prev.bills.map((b) => (b.id === billId ? updated : b)),
        }));
        notify({
          type: 'success',
          title: 'Refund recorded',
          description: `₹${payload.amount.toLocaleString('en-IN')} refunded via ${payload.refund_method}`,
        });
        refreshAuditIfOwner();
      } catch (err) {
        showApiError(err, 'Failed to process refund');
      }
    },
    [notify, refreshAuditIfOwner, showApiError]
  );

  const addExpense = useCallback(
    async (payload: Omit<Expense, 'id' | 'total_amount' | 'created_by_role' | 'created_at' | 'updated_at'>) => {
      try {
        const created = await expensesApi.createExpense(payload);
        setDb((prev) => ({ ...prev, expenses: [created, ...prev.expenses] }));
        notify({ type: 'success', title: 'Expense recorded', description: created.description });
        refreshAuditIfOwner();
      } catch (err) {
        showApiError(err, 'Failed to add expense');
      }
    },
    [notify, refreshAuditIfOwner, showApiError]
  );

  const updateExpense = useCallback(
    async (
      expenseId: string,
      payload: Omit<Expense, 'id' | 'total_amount' | 'created_by_role' | 'created_at' | 'updated_at'>
    ) => {
      try {
        const updated = await expensesApi.updateExpense(expenseId, payload);
        setDb((prev) => ({
          ...prev,
          expenses: prev.expenses.map((e) => (e.id === expenseId ? updated : e)),
        }));
        notify({ type: 'success', title: 'Expense updated' });
        refreshAuditIfOwner();
      } catch (err) {
        showApiError(err, 'Failed to update expense');
      }
    },
    [notify, refreshAuditIfOwner, showApiError]
  );

  const deleteExpense = useCallback(
    async (expenseId: string) => {
      try {
        await expensesApi.deleteExpense(expenseId);
        setDb((prev) => ({
          ...prev,
          expenses: prev.expenses.filter((e) => e.id !== expenseId),
        }));
        notify({ type: 'warning', title: 'Expense deleted' });
        refreshAuditIfOwner();
      } catch (err) {
        showApiError(err, 'Failed to delete expense');
      }
    },
    [notify, refreshAuditIfOwner, showApiError]
  );

  const createInvoice = useCallback(
    async (payload: {
      supplier_id: string;
      supplier_name: string;
      invoice_number: string;
      invoice_date: string;
      tax_amount: number;
      capture_method: 'manual' | 'upload' | 'camera';
      attachment_data_url?: string;
      attachment_file?: File;
      notes?: string;
      items: { item_name: string; quantity: number; unit: string; unit_price: number }[];
    }) => {
      try {
        const created = await invoicesApi.createInvoice(payload);
        setDb((prev) => ({ ...prev, invoices: [created, ...prev.invoices] }));
        notify({ type: 'success', title: `Invoice ${created.invoice_number} saved` });
        refreshAuditIfOwner();
      } catch (err) {
        showApiError(err, 'Failed to save invoice');
      }
    },
    [notify, refreshAuditIfOwner, showApiError]
  );

  const addEmployee = useCallback(
    async (payload: Omit<Employee, 'id' | 'employee_code' | 'created_at'>) => {
      try {
        const created = await staffApi.createEmployee(payload);
        setDb((prev) => ({ ...prev, employees: [...prev.employees, created] }));
        notify({ type: 'success', title: `Added ${created.name}` });
        refreshAuditIfOwner();
      } catch (err) {
        showApiError(err, 'Failed to add employee');
      }
    },
    [notify, refreshAuditIfOwner, showApiError]
  );

  const updateEmployee = useCallback(
    async (
      employeeId: string,
      payload: Partial<Omit<Employee, 'id' | 'employee_code' | 'created_at'>>
    ) => {
      try {
        const updated = await staffApi.updateEmployee(employeeId, payload);
        setDb((prev) => ({
          ...prev,
          employees: prev.employees.map((e) => (e.id === employeeId ? updated : e)),
        }));
        notify({ type: 'success', title: 'Employee updated' });
        refreshAuditIfOwner();
      } catch (err) {
        showApiError(err, 'Failed to update employee');
      }
    },
    [notify, refreshAuditIfOwner, showApiError]
  );

  const toggleEmployeeActive = useCallback(
    async (employeeId: string) => {
      const target = db.employees.find((e) => e.id === employeeId);
      if (!target) return;
      try {
        const updated = await staffApi.updateEmployee(employeeId, { is_active: !target.is_active });
        setDb((prev) => ({
          ...prev,
          employees: prev.employees.map((e) => (e.id === employeeId ? updated : e)),
        }));
        notify({ type: 'info', title: 'Employee status updated' });
        refreshAuditIfOwner();
      } catch (err) {
        showApiError(err, 'Failed to toggle employee status');
      }
    },
    [db.employees, notify, refreshAuditIfOwner, showApiError]
  );

  const markAttendance = useCallback(
    async (employeeId: string, date: string, status: AttendanceStatus) => {
      try {
        const rec = await staffApi.markAttendance(employeeId, date, status);
        setDb((prev) => {
          const exists = prev.attendance.some(
            (a) => a.employee_id === employeeId && a.date === date
          );
          const nextAtt = exists
            ? prev.attendance.map((a) =>
                a.employee_id === employeeId && a.date === date ? rec : a
              )
            : [rec, ...prev.attendance];
          return { ...prev, attendance: nextAtt };
        });
        refreshAuditIfOwner();
      } catch (err) {
        showApiError(err, 'Failed to mark attendance');
      }
    },
    [refreshAuditIfOwner, showApiError]
  );

  const saveAndLockSalary = useCallback(
    async (payload: {
      employee_id: string;
      month_key: string;
      bonus_amount: number;
      working_days_in_month: number;
      notes?: string;
    }) => {
      try {
        const saved = await staffApi.saveAndLockSalary(payload);
        setDb((prev) => {
          const exists = prev.salaries.some(
            (s) => s.employee_id === saved.employee_id && s.month_key === saved.month_key
          );
          const nextSal = exists
            ? prev.salaries.map((s) =>
                s.employee_id === saved.employee_id && s.month_key === saved.month_key ? saved : s
              )
            : [saved, ...prev.salaries];
          return { ...prev, salaries: nextSal };
        });
        notify({ type: 'success', title: 'Salary calculated & locked' });
        refreshAuditIfOwner();
      } catch (err) {
        showApiError(err, 'Failed to save & lock salary');
      }
    },
    [notify, refreshAuditIfOwner, showApiError]
  );

  const unlockSalaryWithOwnerPin = useCallback(
    async (employeeId: string, monthKey: string, pin: string) => {
      try {
        const unlocked = await staffApi.unlockSalary(employeeId, monthKey, pin);
        setDb((prev) => ({
          ...prev,
          salaries: prev.salaries.map((s) =>
            s.employee_id === employeeId && s.month_key === monthKey ? unlocked : s
          ),
        }));
        notify({ type: 'info', title: 'Salary unlocked for editing' });
        refreshAuditIfOwner();
        return { ok: true };
      } catch (err) {
        const msg = err instanceof ApiError ? err.message : 'Incorrect Business Owner PIN.';
        return { ok: false, error: msg };
      }
    },
    [notify, refreshAuditIfOwner]
  );

  const addSupplier = useCallback(
    async (payload: Omit<Supplier, 'id' | 'is_active' | 'created_at'>) => {
      try {
        const created = await suppliersApi.createSupplier(payload);
        setDb((prev) => ({ ...prev, suppliers: [created, ...prev.suppliers] }));
        notify({ type: 'success', title: `Supplier "${created.name}" added` });
        refreshAuditIfOwner();
      } catch (err) {
        showApiError(err, 'Failed to add supplier');
      }
    },
    [notify, refreshAuditIfOwner, showApiError]
  );

  const upsertSupplierQuote = useCallback(
    async (payload: Omit<SupplierQuote, 'id'>) => {
      try {
        const saved = await suppliersApi.upsertQuote(payload);
        setDb((prev) => {
          const exists = prev.supplier_quotes.some((q) => q.id === saved.id);
          const nextQuotes = exists
            ? prev.supplier_quotes.map((q) => (q.id === saved.id ? saved : q))
            : [saved, ...prev.supplier_quotes];
          return { ...prev, supplier_quotes: nextQuotes };
        });
        notify({ type: 'success', title: `Quotation updated for ${saved.item_name}` });
        refreshAuditIfOwner();
      } catch (err) {
        showApiError(err, 'Failed to save quotation');
      }
    },
    [notify, refreshAuditIfOwner, showApiError]
  );

  const updateHotelSettings = useCallback(
    async (payload: Partial<HotelSettings>) => {
      try {
        const updated = await settingsApi.updateSettings(payload);
        const locations = await billingApi.getLocations();
        setDb((prev) => ({
          ...prev,
          settings: { ...updated, owner_pin: '', staff_pin: '' },
          locations,
        }));
        notify({ type: 'success', title: 'Settings saved' });
        refreshAuditIfOwner();
      } catch (err) {
        showApiError(err, 'Failed to save settings');
      }
    },
    [notify, refreshAuditIfOwner, showApiError]
  );

  const updateRolePin = useCallback(
    async (targetRole: UserRole, newPin: string) => {
      try {
        await authApi.changePin(targetRole, newPin);
        notify({
          type: 'success',
          title: `${targetRole === 'owner' ? 'Owner' : 'Staff'} PIN updated`,
        });
        refreshAuditIfOwner();
      } catch (err) {
        showApiError(err, 'Failed to update PIN');
      }
    },
    [notify, refreshAuditIfOwner, showApiError]
  );

  const upsertMenuItem = useCallback(
    async (payload: Omit<MenuItem, 'id'> & { id?: string }) => {
      try {
        const saved = await settingsApi.upsertMenuItem(payload);
        setDb((prev) => {
          const exists = prev.menu_items.some((m) => m.id === saved.id);
          const nextItems = exists
            ? prev.menu_items.map((m) => (m.id === saved.id ? saved : m))
            : [saved, ...prev.menu_items];
          return { ...prev, menu_items: nextItems };
        });
        notify({ type: 'success', title: `Menu item "${saved.name}" saved` });
        refreshAuditIfOwner();
      } catch (err) {
        showApiError(err, 'Failed to save menu item');
      }
    },
    [notify, refreshAuditIfOwner, showApiError]
  );

  const deleteMenuItem = useCallback(
    async (menuItemId: string) => {
      try {
        await settingsApi.deleteMenuItem(menuItemId);
        setDb((prev) => ({
          ...prev,
          menu_items: prev.menu_items.filter((m) => m.id !== menuItemId),
        }));
        notify({ type: 'warning', title: 'Menu item removed' });
        refreshAuditIfOwner();
      } catch (err) {
        showApiError(err, 'Failed to delete menu item');
      }
    },
    [notify, refreshAuditIfOwner, showApiError]
  );

  const exportBackup = useCallback(async () => {
    try {
      const bundle = await backupApi.exportBackup();
      refreshAuditIfOwner();
      return bundle;
    } catch (err) {
      showApiError(err, 'Failed to export backup');
      throw err;
    }
  }, [refreshAuditIfOwner, showApiError]);

  const restoreBackup = useCallback(
    async (bundle: BackupBundle) => {
      try {
        await backupApi.restoreBackup(bundle, true);
        if (role) {
          await hydrateWorkspace(role);
        }
        notify({
          type: 'success',
          title: 'Backup restored successfully',
          description: `Loaded ${bundle.record_counts.bills} bills and ${bundle.record_counts.expenses} expenses.`,
        });
      } catch (err) {
        showApiError(err, 'Failed to restore backup');
      }
    },
    [role, hydrateWorkspace, notify, showApiError]
  );

  const resetDemoData = useCallback(async () => {
    notify({
      type: 'info',
      title: 'Server persistence active',
      description: 'Use "python manage.py seed_demo_data --reset" on the backend to reset demo data.',
    });
  }, [notify]);

  const value = useMemo<HotelContextValue>(
    () => ({
      db,
      role,
      isAuthenticated: role !== null,
      isLoading,
      isSessionExpired,
      activeModule,
      setActiveModule,
      globalSearchQuery,
      setGlobalSearchQuery,
      toasts,
      notify,
      dismissToast,
      loginWithPin,
      setupInitialPins,
      logout,
      lockSession,
      unlockSessionWithPin,
      upsertActiveOrder,
      settleBill,
      cancelBill,
      refundBill,
      addExpense,
      updateExpense,
      deleteExpense,
      createInvoice,
      addEmployee,
      updateEmployee,
      toggleEmployeeActive,
      markAttendance,
      saveAndLockSalary,
      unlockSalaryWithOwnerPin,
      addSupplier,
      upsertSupplierQuote,
      updateHotelSettings,
      updateRolePin,
      upsertMenuItem,
      deleteMenuItem,
      exportBackup,
      restoreBackup,
      resetDemoData,
    }),
    [
      db,
      role,
      isLoading,
      isSessionExpired,
      activeModule,
      setActiveModule,
      globalSearchQuery,
      toasts,
      notify,
      dismissToast,
      loginWithPin,
      setupInitialPins,
      logout,
      lockSession,
      unlockSessionWithPin,
      upsertActiveOrder,
      settleBill,
      cancelBill,
      refundBill,
      addExpense,
      updateExpense,
      deleteExpense,
      createInvoice,
      addEmployee,
      updateEmployee,
      toggleEmployeeActive,
      markAttendance,
      saveAndLockSalary,
      unlockSalaryWithOwnerPin,
      addSupplier,
      upsertSupplierQuote,
      updateHotelSettings,
      updateRolePin,
      upsertMenuItem,
      deleteMenuItem,
      exportBackup,
      restoreBackup,
      resetDemoData,
    ]
  );

  return <HotelContext.Provider value={value}>{children}</HotelContext.Provider>;
}

export function useHotel(): HotelContextValue {
  const ctx = useContext(HotelContext);
  if (!ctx) throw new Error('useHotel must be used inside HotelProvider');
  return ctx;
}
