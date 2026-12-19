import { createSeedDatabase } from '../data/seedData';
import {
  calculateBillTotals,
  calculateExpenseTotal,
  calculateMonthlySalary,
  round2,
  summarizeEmployeeAttendanceForMonth,
} from '../lib/financeEngine';
import { toISODate } from '../lib/formatters';
import { backupBundleSchema } from '../lib/schemas';
import type {
  ActiveOrder,
  ActiveOrderItem,
  AppDatabase,
  AttendanceStatus,
  AuditLog,
  AuditModule,
  BackupBundle,
  Bill,
  BillItem,
  Employee,
  Expense,
  HotelSettings,
  Invoice,
  InvoiceItem,
  MealPeriod,
  MenuItem,
  PaymentMethod,
  SalaryRecord,
  ServiceType,
  Supplier,
  SupplierQuote,
  UserRole,
} from '../types/domain';

const STORAGE_KEY = 'hotel_meals_manager_db_v1';

/**
 * NOTE ON SECURITY & FUTURE DJANGO REST FRAMEWORK INTEGRATION:
 * Frontend role checks exist strictly for UX tailoring (hiding owner-only screens from staff).
 * When connecting this service layer to Django REST Framework endpoints (/api/v1/...),
 * every endpoint MUST enforce authoritative server-side RBAC (IsBusinessOwner / IsBillingStaff)
 * and validate session/JWT tokens independently of client UI state.
 */

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function appendAudit(
  db: AppDatabase,
  actorRole: UserRole,
  module: AuditModule,
  action: string,
  entityType: string,
  entityId: string,
  summary: string,
  details?: string
): AuditLog[] {
  const entry: AuditLog = {
    id: makeId('aud'),
    timestamp: new Date().toISOString(),
    actor_role: actorRole,
    actor_label: actorRole === 'owner' ? 'Business Owner' : 'Billing Staff',
    module,
    action,
    entity_type: entityType,
    entity_id: entityId,
    summary,
    details,
  };
  return [entry, ...db.audit_logs].slice(0, 500);
}

export const dbRepository = {
  load(): AppDatabase {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = createSeedDatabase();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
        return seed;
      }
      const parsed = JSON.parse(raw) as AppDatabase;
      if (!parsed || typeof parsed !== 'object' || !parsed.settings || !Array.isArray(parsed.bills)) {
        const seed = createSeedDatabase();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
        return seed;
      }
      return parsed;
    } catch {
      const seed = createSeedDatabase();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
  },

  save(db: AppDatabase): AppDatabase {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    return db;
  },

  resetToDemo(actorRole: UserRole): AppDatabase {
    const seed = createSeedDatabase();
    seed.audit_logs = appendAudit(
      seed,
      actorRole,
      'backup',
      'DEMO_DATA_RESET',
      'AppDatabase',
      'seed-v1',
      'Reset workspace to seeded Cedar Leaf Hotel demo dataset'
    );
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    return seed;
  },
};

export const authService = {
  verifyPin(db: AppDatabase, role: UserRole, pin: string): boolean {
    const expected = role === 'owner' ? db.settings.owner_pin : db.settings.staff_pin;
    return expected === pin;
  },

  recordLogin(db: AppDatabase, role: UserRole): AppDatabase {
    const next: AppDatabase = {
      ...db,
      audit_logs: appendAudit(
        db,
        role,
        'auth',
        'USER_SIGNED_IN',
        'Session',
        role,
        `${role === 'owner' ? 'Business Owner' : 'Billing Staff'} authenticated via PIN`
      ),
    };
    return dbRepository.save(next);
  },

  recordLogout(db: AppDatabase, role: UserRole, reason: 'manual' | 'timeout' = 'manual'): AppDatabase {
    const next: AppDatabase = {
      ...db,
      audit_logs: appendAudit(
        db,
        role,
        'auth',
        reason === 'timeout' ? 'SESSION_EXPIRED' : 'USER_SIGNED_OUT',
        'Session',
        role,
        reason === 'timeout'
          ? 'Session locked automatically due to inactivity'
          : `${role === 'owner' ? 'Business Owner' : 'Billing Staff'} signed out`
      ),
    };
    return dbRepository.save(next);
  },

  setupInitialPins(db: AppDatabase, ownerPin: string, staffPin: string): AppDatabase {
    const next: AppDatabase = {
      ...db,
      settings: {
        ...db.settings,
        owner_pin: ownerPin,
        staff_pin: staffPin,
        pin_configured: true,
        updated_at: new Date().toISOString(),
      },
      audit_logs: appendAudit(
        db,
        'owner',
        'auth',
        'INITIAL_PIN_CONFIGURED',
        'HotelSettings',
        '1',
        'Updated initial Owner and Billing Staff 4-digit PIN credentials'
      ),
    };
    return dbRepository.save(next);
  },
};

export const billingService = {
  upsertActiveOrder(
    db: AppDatabase,
    payload: {
      location_id: string;
      location_code: string;
      service_type: ServiceType;
      guest_name: string;
      guest_count: number;
      meal_period: MealPeriod;
      items: ActiveOrderItem[];
      discount_type: 'percent' | 'flat';
      discount_value: number;
    },
    actorRole: UserRole
  ): AppDatabase {
    const now = new Date().toISOString();
    const existing = db.active_orders.find((o) => o.location_id === payload.location_id);

    let nextOrders: ActiveOrder[];
    if (payload.items.length === 0) {
      nextOrders = db.active_orders.filter((o) => o.location_id !== payload.location_id);
    } else if (existing) {
      nextOrders = db.active_orders.map((o) =>
        o.location_id === payload.location_id ? { ...o, ...payload, updated_at: now } : o
      );
    } else {
      const created: ActiveOrder = {
        id: makeId('ord'),
        ...payload,
        opened_at: now,
        updated_at: now,
      };
      nextOrders = [created, ...db.active_orders];
    }

    const next: AppDatabase = {
      ...db,
      active_orders: nextOrders,
      audit_logs: appendAudit(
        db,
        actorRole,
        'billing',
        payload.items.length === 0 ? 'ORDER_CLEARED' : 'ORDER_PARKED',
        'ActiveOrder',
        payload.location_code,
        payload.items.length === 0
          ? `Cleared open order for ${payload.location_code}`
          : `Saved open ${payload.service_type === 'room_service' ? 'room-service' : 'table'} order for ${payload.location_code} (${payload.items.length} items)`
      ),
    };
    return dbRepository.save(next);
  },

  createAndSettleBill(
    db: AppDatabase,
    payload: {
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
    },
    actorRole: UserRole
  ): { db: AppDatabase; createdBill: Bill } {
    const now = new Date().toISOString();
    const dateStamp = toISODate().replace(/-/g, '');
    const sameDayCount = db.bills.filter((b) => b.created_at.slice(0, 10) === toISODate()).length;
    const billNumber = `${db.settings.bill_prefix}-${dateStamp}-${String(sameDayCount + 101).padStart(3, '0')}`;
    const billId = makeId('bill');

    const billItems: BillItem[] = payload.items.map((item, idx) => ({
      id: `${billId}-item-${idx + 1}`,
      bill_id: billId,
      menu_item_id: item.menu_item_id,
      item_name: item.name,
      unit_price: item.unit_price,
      quantity: item.quantity,
      line_total: round2(item.unit_price * item.quantity),
    }));

    const calc = calculateBillTotals(
      payload.items,
      payload.discount_type,
      payload.discount_value,
      db.settings.gst_rate_pct
    );

    const createdBill: Bill = {
      id: billId,
      bill_number: billNumber,
      service_type: payload.service_type,
      location_code: payload.location_code,
      guest_name: payload.guest_name.trim() || (payload.service_type === 'room_service' ? 'Room Guest' : 'Walk-in Guest'),
      guest_count: Math.max(1, payload.guest_count),
      meal_period: payload.meal_period,
      items: billItems,
      subtotal: calc.subtotal,
      discount_type: payload.discount_type,
      discount_value: payload.discount_value,
      discount_amount: calc.discountAmount,
      taxable_amount: calc.taxableAmount,
      gst_rate_pct: db.settings.gst_rate_pct,
      cgst_amount: calc.cgstAmount,
      sgst_amount: calc.sgstAmount,
      gst_amount: calc.gstAmount,
      total_amount: calc.totalAmount,
      refunded_amount: 0,
      net_amount: calc.totalAmount,
      payment_method: payload.payment_method,
      status: 'completed',
      refunds: [],
      created_by_role: actorRole,
      created_at: now,
      updated_at: now,
    };

    const nextActiveOrders = payload.location_id
      ? db.active_orders.filter((o) => o.location_id !== payload.location_id)
      : db.active_orders;

    const next: AppDatabase = {
      ...db,
      active_orders: nextActiveOrders,
      bills: [createdBill, ...db.bills],
      audit_logs: appendAudit(
        db,
        actorRole,
        'billing',
        'BILL_CREATED',
        'Bill',
        createdBill.bill_number,
        `Settled ${createdBill.service_type === 'room_service' ? 'Room Service' : 'Table'} bill ${createdBill.bill_number} (${createdBill.location_code}) for ₹${createdBill.total_amount} via ${createdBill.payment_method}`
      ),
    };

    return { db: dbRepository.save(next), createdBill };
  },

  cancelBill(db: AppDatabase, billId: string, reason: string, actorRole: UserRole): AppDatabase {
    const now = new Date().toISOString();
    let targetNumber = billId;
    const nextBills = db.bills.map((bill) => {
      if (bill.id !== billId) return bill;
      targetNumber = bill.bill_number;
      return {
        ...bill,
        status: 'cancelled' as const,
        cancellation_reason: reason.trim(),
        net_amount: 0,
        updated_at: now,
      };
    });

    const next: AppDatabase = {
      ...db,
      bills: nextBills,
      audit_logs: appendAudit(
        db,
        actorRole,
        'billing',
        'BILL_CANCELLED',
        'Bill',
        targetNumber,
        `Cancelled bill ${targetNumber}`,
        `Reason: ${reason.trim()}`
      ),
    };
    return dbRepository.save(next);
  },

  refundBill(
    db: AppDatabase,
    billId: string,
    payload: { amount: number; reason: string; refund_method: PaymentMethod },
    actorRole: UserRole
  ): AppDatabase {
    const now = new Date().toISOString();
    let targetNumber = billId;
    let appliedAmount = payload.amount;

    const nextBills = db.bills.map((bill) => {
      if (bill.id !== billId || bill.status === 'cancelled') return bill;
      targetNumber = bill.bill_number;
      const maxRefundable = round2(Math.max(0, bill.total_amount - bill.refunded_amount));
      appliedAmount = round2(Math.min(maxRefundable, payload.amount));
      if (appliedAmount <= 0) return bill;

      const newRefunded = round2(bill.refunded_amount + appliedAmount);
      const newNet = round2(Math.max(0, bill.total_amount - newRefunded));
      const newStatus = newNet === 0 ? ('refunded' as const) : ('partially_refunded' as const);

      return {
        ...bill,
        refunded_amount: newRefunded,
        net_amount: newNet,
        status: newStatus,
        refunds: [
          ...bill.refunds,
          {
            id: makeId('ref'),
            bill_id: bill.id,
            amount: appliedAmount,
            reason: payload.reason.trim(),
            refund_method: payload.refund_method,
            processed_by_role: actorRole,
            created_at: now,
          },
        ],
        updated_at: now,
      };
    });

    const next: AppDatabase = {
      ...db,
      bills: nextBills,
      audit_logs: appendAudit(
        db,
        actorRole,
        'billing',
        'BILL_REFUNDED',
        'Bill',
        targetNumber,
        `Processed ₹${appliedAmount} refund on bill ${targetNumber} via ${payload.refund_method}`,
        `Reason: ${payload.reason.trim()}`
      ),
    };
    return dbRepository.save(next);
  },
};

export const expenseService = {
  addExpense(
    db: AppDatabase,
    payload: Omit<Expense, 'id' | 'total_amount' | 'created_by_role' | 'created_at' | 'updated_at'>,
    actorRole: UserRole
  ): AppDatabase {
    const now = new Date().toISOString();
    const totalAmount = calculateExpenseTotal(payload.quantity, payload.unit_rate);
    const created: Expense = {
      ...payload,
      id: makeId('exp'),
      total_amount: totalAmount,
      created_by_role: actorRole,
      created_at: now,
      updated_at: now,
    };

    const next: AppDatabase = {
      ...db,
      expenses: [created, ...db.expenses],
      audit_logs: appendAudit(
        db,
        actorRole,
        'expenses',
        'EXPENSE_CREATED',
        'Expense',
        created.id,
        `Added expense "${created.description}" (₹${created.total_amount}) under ${created.category}`
      ),
    };
    return dbRepository.save(next);
  },

  updateExpense(
    db: AppDatabase,
    expenseId: string,
    payload: Omit<Expense, 'id' | 'total_amount' | 'created_by_role' | 'created_at' | 'updated_at'>,
    actorRole: UserRole
  ): AppDatabase {
    const now = new Date().toISOString();
    const totalAmount = calculateExpenseTotal(payload.quantity, payload.unit_rate);
    const nextExpenses = db.expenses.map((exp) =>
      exp.id === expenseId
        ? { ...exp, ...payload, total_amount: totalAmount, updated_at: now }
        : exp
    );

    const next: AppDatabase = {
      ...db,
      expenses: nextExpenses,
      audit_logs: appendAudit(
        db,
        actorRole,
        'expenses',
        'EXPENSE_UPDATED',
        'Expense',
        expenseId,
        `Updated expense "${payload.description}" to ₹${totalAmount}`
      ),
    };
    return dbRepository.save(next);
  },

  deleteExpense(db: AppDatabase, expenseId: string, actorRole: UserRole): AppDatabase {
    const existing = db.expenses.find((e) => e.id === expenseId);
    const next: AppDatabase = {
      ...db,
      expenses: db.expenses.filter((e) => e.id !== expenseId),
      audit_logs: appendAudit(
        db,
        actorRole,
        'expenses',
        'EXPENSE_DELETED',
        'Expense',
        expenseId,
        `Deleted expense "${existing?.description || expenseId}" (₹${existing?.total_amount ?? 0})`
      ),
    };
    return dbRepository.save(next);
  },
};

export const invoiceService = {
  createInvoice(
    db: AppDatabase,
    payload: {
      supplier_id: string;
      supplier_name: string;
      invoice_number: string;
      invoice_date: string;
      tax_amount: number;
      capture_method: 'manual' | 'upload' | 'camera';
      attachment_data_url?: string;
      notes?: string;
      items: { item_name: string; quantity: number; unit: string; unit_price: number }[];
    },
    actorRole: UserRole
  ): AppDatabase {
    const invoiceId = makeId('inv');
    const items: InvoiceItem[] = payload.items.map((item, idx) => ({
      id: `${invoiceId}-line-${idx + 1}`,
      invoice_id: invoiceId,
      item_name: item.item_name.trim(),
      quantity: item.quantity,
      unit: item.unit.trim(),
      unit_price: item.unit_price,
      line_total: round2(item.quantity * item.unit_price),
    }));
    const subtotal = round2(items.reduce((s, i) => s + i.line_total, 0));
    const totalAmount = round2(subtotal + Math.max(0, payload.tax_amount));

    const created: Invoice = {
      id: invoiceId,
      invoice_number: payload.invoice_number.trim(),
      invoice_date: payload.invoice_date,
      supplier_id: payload.supplier_id,
      supplier_name: payload.supplier_name,
      items,
      subtotal,
      tax_amount: round2(payload.tax_amount),
      total_amount: totalAmount,
      capture_method: payload.capture_method,
      attachment_data_url: payload.attachment_data_url,
      ocr_status: payload.capture_method === 'manual' ? 'manual_verified' : 'pending_backend_ocr',
      notes: payload.notes,
      created_by_role: actorRole,
      created_at: new Date().toISOString(),
    };

    const next: AppDatabase = {
      ...db,
      invoices: [created, ...db.invoices],
      audit_logs: appendAudit(
        db,
        actorRole,
        'invoices',
        'INVOICE_CREATED',
        'Invoice',
        created.invoice_number,
        `Recorded ${created.capture_method} invoice ${created.invoice_number} from ${created.supplier_name} (₹${created.total_amount})`
      ),
    };
    return dbRepository.save(next);
  },
};

export const staffService = {
  addEmployee(
    db: AppDatabase,
    payload: Omit<Employee, 'id' | 'employee_code' | 'created_at'>,
    actorRole: UserRole
  ): AppDatabase {
    const code = `${db.settings.bill_prefix}-${String(db.employees.length + 1).padStart(2, '0')}`;
    const created: Employee = {
      ...payload,
      id: makeId('emp'),
      employee_code: code,
      created_at: new Date().toISOString(),
    };

    const next: AppDatabase = {
      ...db,
      employees: [...db.employees, created],
      audit_logs: appendAudit(
        db,
        actorRole,
        'staff',
        'EMPLOYEE_ADDED',
        'Employee',
        created.employee_code,
        `Added employee ${created.name} (${created.designation})`
      ),
    };
    return dbRepository.save(next);
  },

  updateEmployee(
    db: AppDatabase,
    employeeId: string,
    payload: Partial<Omit<Employee, 'id' | 'employee_code' | 'created_at'>>,
    actorRole: UserRole
  ): AppDatabase {
    let empName = employeeId;
    const nextEmployees = db.employees.map((e) => {
      if (e.id !== employeeId) return e;
      empName = payload.name || e.name;
      return { ...e, ...payload };
    });

    const next: AppDatabase = {
      ...db,
      employees: nextEmployees,
      audit_logs: appendAudit(
        db,
        actorRole,
        'staff',
        'EMPLOYEE_UPDATED',
        'Employee',
        employeeId,
        `Updated profile for ${empName}`
      ),
    };
    return dbRepository.save(next);
  },

  toggleEmployeeActive(db: AppDatabase, employeeId: string, actorRole: UserRole): AppDatabase {
    let summary = '';
    const nextEmployees = db.employees.map((e) => {
      if (e.id !== employeeId) return e;
      const nextStatus = !e.is_active;
      summary = `${nextStatus ? 'Reactivated' : 'Deactivated'} employee ${e.name}`;
      return { ...e, is_active: nextStatus };
    });

    const next: AppDatabase = {
      ...db,
      employees: nextEmployees,
      audit_logs: appendAudit(db, actorRole, 'staff', 'EMPLOYEE_STATUS_TOGGLED', 'Employee', employeeId, summary),
    };
    return dbRepository.save(next);
  },

  markAttendance(
    db: AppDatabase,
    employeeId: string,
    date: string,
    status: AttendanceStatus,
    actorRole: UserRole
  ): AppDatabase {
    const now = new Date().toISOString();
    const existingIdx = db.attendance.findIndex(
      (a) => a.employee_id === employeeId && a.date === date
    );
    const empName = db.employees.find((e) => e.id === employeeId)?.name || employeeId;

    let nextAttendance = [...db.attendance];
    if (existingIdx >= 0) {
      nextAttendance[existingIdx] = {
        ...nextAttendance[existingIdx],
        status,
        marked_by_role: actorRole,
        updated_at: now,
      };
    } else {
      nextAttendance.push({
        id: `att-${employeeId}-${date}`,
        employee_id: employeeId,
        date,
        status,
        marked_by_role: actorRole,
        updated_at: now,
      });
    }

    const next: AppDatabase = {
      ...db,
      attendance: nextAttendance,
      audit_logs: appendAudit(
        db,
        actorRole,
        'staff',
        'ATTENDANCE_MARKED',
        'AttendanceRecord',
        `${employeeId}:${date}`,
        `Marked ${empName} as ${status.replace('_', ' ')} on ${date}`
      ),
    };
    return dbRepository.save(next);
  },

  saveAndLockSalary(
    db: AppDatabase,
    payload: {
      employee_id: string;
      month_key: string;
      bonus_amount: number;
      working_days_in_month: number;
      notes?: string;
    },
    actorRole: UserRole
  ): AppDatabase {
    if (actorRole !== 'owner') {
      throw new Error('Only Business Owner can save or lock employee salaries.');
    }
    const employee = db.employees.find((e) => e.id === payload.employee_id);
    if (!employee) throw new Error('Employee not found');

    const att = summarizeEmployeeAttendanceForMonth(employee.id, payload.month_key, db.attendance);
    const calc = calculateMonthlySalary(
      employee.base_monthly_salary,
      att.presentDays,
      att.halfDays,
      att.absentDays,
      payload.working_days_in_month,
      payload.bonus_amount
    );

    const record: SalaryRecord = {
      id: `sal-${employee.id}-${payload.month_key}`,
      employee_id: employee.id,
      month_key: payload.month_key,
      base_monthly_salary: employee.base_monthly_salary,
      working_days_in_month: payload.working_days_in_month,
      present_days: att.presentDays,
      half_days: att.halfDays,
      absent_days: att.absentDays,
      deduction_amount: calc.deductionAmount,
      bonus_amount: round2(payload.bonus_amount),
      earned_salary: calc.earnedSalary,
      is_locked: true,
      locked_by_role: actorRole,
      locked_at: new Date().toISOString(),
      notes: payload.notes,
    };

    const exists = db.salaries.some(
      (s) => s.employee_id === employee.id && s.month_key === payload.month_key
    );
    const nextSalaries = exists
      ? db.salaries.map((s) =>
          s.employee_id === employee.id && s.month_key === payload.month_key ? record : s
        )
      : [record, ...db.salaries];

    const next: AppDatabase = {
      ...db,
      salaries: nextSalaries,
      audit_logs: appendAudit(
        db,
        actorRole,
        'salaries',
        'SALARY_SAVED_LOCKED',
        'SalaryRecord',
        record.id,
        `Saved & locked ${payload.month_key} salary for ${employee.name} (Net: ₹${record.earned_salary})`
      ),
    };
    return dbRepository.save(next);
  },

  unlockSalary(
    db: AppDatabase,
    employeeId: string,
    monthKey: string,
    ownerPin: string
  ): { ok: boolean; db: AppDatabase; error?: string } {
    if (db.settings.owner_pin !== ownerPin) {
      return { ok: false, db, error: 'Incorrect Business Owner PIN.' };
    }
    const employee = db.employees.find((e) => e.id === employeeId);
    const nextSalaries = db.salaries.map((s) =>
      s.employee_id === employeeId && s.month_key === monthKey
        ? { ...s, is_locked: false }
        : s
    );

    const next: AppDatabase = {
      ...db,
      salaries: nextSalaries,
      audit_logs: appendAudit(
        db,
        'owner',
        'salaries',
        'SALARY_UNLOCKED',
        'SalaryRecord',
        `sal-${employeeId}-${monthKey}`,
        `Unlocked ${monthKey} salary record for ${employee?.name || employeeId} using Owner PIN`
      ),
    };
    return { ok: true, db: dbRepository.save(next) };
  },
};

export const supplierService = {
  addSupplier(
    db: AppDatabase,
    payload: Omit<Supplier, 'id' | 'is_active' | 'created_at'>,
    actorRole: UserRole
  ): AppDatabase {
    const created: Supplier = {
      ...payload,
      id: makeId('sup'),
      is_active: true,
      created_at: toISODate(),
    };

    const next: AppDatabase = {
      ...db,
      suppliers: [created, ...db.suppliers],
      audit_logs: appendAudit(
        db,
        actorRole,
        'suppliers',
        'SUPPLIER_ADDED',
        'Supplier',
        created.id,
        `Added supplier "${created.name}" (${created.category})`
      ),
    };
    return dbRepository.save(next);
  },

  upsertQuote(
    db: AppDatabase,
    payload: Omit<SupplierQuote, 'id'>,
    actorRole: UserRole
  ): AppDatabase {
    const supplierName = db.suppliers.find((s) => s.id === payload.supplier_id)?.name || 'Supplier';
    const existing = db.supplier_quotes.find(
      (q) =>
        q.supplier_id === payload.supplier_id &&
        q.item_name.trim().toLowerCase() === payload.item_name.trim().toLowerCase()
    );

    let nextQuotes: SupplierQuote[];
    let quoteId: string;
    if (existing) {
      quoteId = existing.id;
      nextQuotes = db.supplier_quotes.map((q) =>
        q.id === existing.id ? { ...q, ...payload } : q
      );
    } else {
      quoteId = makeId('sq');
      nextQuotes = [{ ...payload, id: quoteId }, ...db.supplier_quotes];
    }

    const next: AppDatabase = {
      ...db,
      supplier_quotes: nextQuotes,
      audit_logs: appendAudit(
        db,
        actorRole,
        'suppliers',
        existing ? 'QUOTE_UPDATED' : 'QUOTE_ADDED',
        'SupplierQuote',
        quoteId,
        `${existing ? 'Updated' : 'Recorded'} quote from ${supplierName}: ${payload.item_name} @ ₹${payload.quoted_price}/${payload.unit}`
      ),
    };
    return dbRepository.save(next);
  },
};

export const settingsService = {
  updateHotelSettings(
    db: AppDatabase,
    payload: Partial<HotelSettings>,
    actorRole: UserRole
  ): AppDatabase {
    const nextSettings: HotelSettings = {
      ...db.settings,
      ...payload,
      updated_at: new Date().toISOString(),
    };
    const next: AppDatabase = {
      ...db,
      settings: nextSettings,
      audit_logs: appendAudit(
        db,
        actorRole,
        'settings',
        'SETTINGS_UPDATED',
        'HotelSettings',
        '1',
        'Updated hotel business & billing configuration'
      ),
    };
    return dbRepository.save(next);
  },

  updatePins(
    db: AppDatabase,
    targetRole: UserRole,
    newPin: string,
    actorRole: UserRole
  ): AppDatabase {
    const nextSettings: HotelSettings = {
      ...db.settings,
      owner_pin: targetRole === 'owner' ? newPin : db.settings.owner_pin,
      staff_pin: targetRole === 'staff' ? newPin : db.settings.staff_pin,
      pin_configured: true,
      updated_at: new Date().toISOString(),
    };

    const next: AppDatabase = {
      ...db,
      settings: nextSettings,
      audit_logs: appendAudit(
        db,
        actorRole,
        'settings',
        'PIN_CHANGED',
        'HotelSettings',
        targetRole,
        `Updated 4-digit access PIN for ${targetRole === 'owner' ? 'Business Owner' : 'Billing Staff'}`
      ),
    };
    return dbRepository.save(next);
  },

  upsertMenuItem(
    db: AppDatabase,
    payload: Omit<MenuItem, 'id'> & { id?: string },
    actorRole: UserRole
  ): AppDatabase {
    const isEdit = Boolean(payload.id);
    const id = payload.id || makeId('menu');
    const item: MenuItem = { ...payload, id };

    const nextItems = isEdit
      ? db.menu_items.map((m) => (m.id === id ? item : m))
      : [item, ...db.menu_items];

    const next: AppDatabase = {
      ...db,
      menu_items: nextItems,
      audit_logs: appendAudit(
        db,
        actorRole,
        'settings',
        isEdit ? 'MENU_ITEM_UPDATED' : 'MENU_ITEM_ADDED',
        'MenuItem',
        id,
        `${isEdit ? 'Updated' : 'Added'} menu item "${item.name}" (₹${item.price})`
      ),
    };
    return dbRepository.save(next);
  },

  deleteMenuItem(db: AppDatabase, menuItemId: string, actorRole: UserRole): AppDatabase {
    const existing = db.menu_items.find((m) => m.id === menuItemId);
    const next: AppDatabase = {
      ...db,
      menu_items: db.menu_items.filter((m) => m.id !== menuItemId),
      audit_logs: appendAudit(
        db,
        actorRole,
        'settings',
        'MENU_ITEM_DELETED',
        'MenuItem',
        menuItemId,
        `Removed menu item "${existing?.name || menuItemId}"`
      ),
    };
    return dbRepository.save(next);
  },
};

export const backupService = {
  createBackupBundle(db: AppDatabase, actorRole: UserRole): BackupBundle {
    return {
      app: 'HotelMealsManager',
      schema_version: db.schema_version,
      exported_at: new Date().toISOString(),
      exported_by_role: actorRole,
      record_counts: {
        bills: db.bills.length,
        expenses: db.expenses.length,
        invoices: db.invoices.length,
        employees: db.employees.length,
        suppliers: db.suppliers.length,
        audit_logs: db.audit_logs.length,
      },
      data: db,
    };
  },

  validateBackupJson(rawText: string): {
    ok: boolean;
    bundle?: BackupBundle;
    error?: string;
  } {
    try {
      const parsed = JSON.parse(rawText);
      const res = backupBundleSchema.safeParse(parsed);
      if (!res.success) {
        return {
          ok: false,
          error: 'Invalid backup schema. Please select a valid Hotel Meals Manager JSON export.',
        };
      }
      return { ok: true, bundle: parsed as BackupBundle };
    } catch {
      return { ok: false, error: 'Malformed JSON file. Unable to parse backup.' };
    }
  },

  restoreBackup(db: AppDatabase, bundle: BackupBundle, actorRole: UserRole): AppDatabase {
    const restored = bundle.data;
    const next: AppDatabase = {
      ...restored,
      audit_logs: appendAudit(
        { ...restored, audit_logs: restored.audit_logs || db.audit_logs },
        actorRole,
        'backup',
        'BACKUP_RESTORED',
        'AppDatabase',
        bundle.exported_at,
        `Restored backup snapshot exported on ${bundle.exported_at.slice(0, 10)} (${bundle.record_counts.bills} bills, ${bundle.record_counts.expenses} expenses)`
      ),
    };
    return dbRepository.save(next);
  },
};
