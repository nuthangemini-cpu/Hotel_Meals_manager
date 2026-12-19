export type UserRole = 'owner' | 'staff';

export type AppModuleId =
  | 'dashboard'
  | 'billing'
  | 'overview'
  | 'expenses'
  | 'invoices'
  | 'staff'
  | 'suppliers'
  | 'reports'
  | 'forecast'
  | 'audit'
  | 'settings';

export type MealPeriod = 'Breakfast' | 'Lunch' | 'Dinner' | 'General';

export type DietaryType = 'veg' | 'non_veg' | 'beverage';

export type PaymentMethod = 'Cash' | 'UPI' | 'Card';

export type ServiceType = 'table' | 'room_service';

export type BillStatus =
  | 'completed'
  | 'cancelled'
  | 'partially_refunded'
  | 'refunded';

export type ExpenseCategory =
  | 'Ingredients & Produce'
  | 'Dairy, Poultry & Meat'
  | 'Dry Goods & Spices'
  | 'Gas & Utilities'
  | 'Packaging & Disposables'
  | 'Maintenance & Housekeeping'
  | 'Other Operating';

export type AttendanceStatus = 'present' | 'half_day' | 'absent';

export type AuditModule =
  | 'auth'
  | 'billing'
  | 'expenses'
  | 'invoices'
  | 'staff'
  | 'salaries'
  | 'suppliers'
  | 'settings'
  | 'backup';

export interface HotelSettings {
  id: number;
  hotel_name: string;
  tagline: string;
  address: string;
  gstin: string;
  phone: string;
  email: string;
  gst_rate_pct: number;
  table_count: number;
  room_count: number;
  upi_id: string;
  bill_prefix: string;
  receipt_footer: string;
  owner_pin: string;
  staff_pin: string;
  pin_configured: boolean;
  session_timeout_minutes: number;
  updated_at: string;
}

export interface MenuCategory {
  id: string;
  name: string;
  sort_order: number;
}

export interface MenuItem {
  id: string;
  category_id: string;
  name: string;
  description: string;
  price: number;
  dietary_type: DietaryType;
  meal_periods: MealPeriod[];
  is_available: boolean;
  image_url?: string;
}

export interface DiningLocation {
  id: string;
  code: string; // e.g., T-01 or R-101
  label: string; // e.g., Table 1 or Room 101
  service_type: ServiceType;
  capacity: number;
  guest_name?: string;
}

export interface ActiveOrderItem {
  menu_item_id: string;
  name: string;
  unit_price: number;
  quantity: number;
  notes?: string;
}

export interface ActiveOrder {
  id: string;
  location_id: string;
  location_code: string;
  service_type: ServiceType;
  guest_name: string;
  guest_count: number;
  meal_period: MealPeriod;
  items: ActiveOrderItem[];
  discount_type: 'percent' | 'flat';
  discount_value: number;
  opened_at: string;
  updated_at: string;
}

export interface BillItem {
  id: string;
  bill_id: string;
  menu_item_id: string;
  item_name: string;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface BillRefund {
  id: string;
  bill_id: string;
  amount: number;
  reason: string;
  refund_method: PaymentMethod;
  processed_by_role: UserRole;
  created_at: string;
}

export interface Bill {
  id: string;
  bill_number: string;
  service_type: ServiceType;
  location_code: string;
  guest_name: string;
  guest_count: number;
  meal_period: MealPeriod;
  items: BillItem[];
  subtotal: number;
  discount_type: 'percent' | 'flat';
  discount_value: number;
  discount_amount: number;
  taxable_amount: number;
  gst_rate_pct: number;
  cgst_amount: number;
  sgst_amount: number;
  gst_amount: number;
  total_amount: number;
  refunded_amount: number;
  net_amount: number;
  payment_method: PaymentMethod;
  status: BillStatus;
  cancellation_reason?: string;
  refunds: BillRefund[];
  created_by_role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface Expense {
  id: string;
  date: string; // YYYY-MM-DD
  description: string;
  quantity: number;
  unit: string;
  unit_rate: number;
  total_amount: number;
  category: ExpenseCategory;
  meal_association: MealPeriod;
  supplier_id: string | null;
  supplier_name: string;
  invoice_number: string;
  notes?: string;
  created_by_role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface InvoiceItem {
  id: string;
  invoice_id: string;
  item_name: string;
  quantity: number;
  unit: string;
  unit_price: number;
  line_total: number;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  invoice_date: string; // YYYY-MM-DD
  supplier_id: string;
  supplier_name: string;
  items: InvoiceItem[];
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  capture_method: 'manual' | 'upload' | 'camera';
  attachment_data_url?: string;
  ocr_status: 'manual_verified' | 'pending_backend_ocr';
  notes?: string;
  created_by_role: UserRole;
  created_at: string;
}

export interface Employee {
  id: string;
  employee_code: string;
  name: string;
  designation: string;
  phone: string;
  joining_date: string; // YYYY-MM-DD
  base_monthly_salary: number;
  is_active: boolean;
  created_at: string;
}

export interface AttendanceRecord {
  id: string;
  employee_id: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  marked_by_role: UserRole;
  updated_at: string;
}

export interface SalaryRecord {
  id: string;
  employee_id: string;
  month_key: string; // YYYY-MM
  base_monthly_salary: number;
  working_days_in_month: number;
  present_days: number;
  half_days: number;
  absent_days: number;
  deduction_amount: number;
  bonus_amount: number;
  earned_salary: number;
  is_locked: boolean;
  locked_by_role: UserRole | null;
  locked_at: string | null;
  notes?: string;
}

export interface Supplier {
  id: string;
  name: string;
  contact_person: string;
  phone: string;
  email: string;
  category: string;
  address: string;
  is_active: boolean;
  created_at: string;
}

export interface SupplierQuote {
  id: string;
  supplier_id: string;
  item_name: string;
  unit: string;
  quoted_price: number;
  last_purchase_price: number;
  effective_date: string; // YYYY-MM-DD
  notes?: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  actor_role: UserRole;
  actor_label: string;
  module: AuditModule;
  action: string;
  entity_type: string;
  entity_id: string;
  summary: string;
  details?: string;
}

export interface AppDatabase {
  schema_version: number;
  settings: HotelSettings;
  categories: MenuCategory[];
  menu_items: MenuItem[];
  locations: DiningLocation[];
  active_orders: ActiveOrder[];
  bills: Bill[];
  expenses: Expense[];
  invoices: Invoice[];
  employees: Employee[];
  attendance: AttendanceRecord[];
  salaries: SalaryRecord[];
  suppliers: Supplier[];
  supplier_quotes: SupplierQuote[];
  audit_logs: AuditLog[];
}

export interface ForecastDay {
  date: string;
  label: string;
  estimated_guests: number;
  expected_sales: number;
  estimated_ingredient_expenses: number;
  estimated_operating_expenses: number;
  estimated_total_expenses: number;
  expected_profit: number;
  confidence_note: string;
}

export interface BackupBundle {
  app: 'HotelMealsManager';
  schema_version: number;
  exported_at: string;
  exported_by_role: UserRole;
  record_counts: {
    bills: number;
    expenses: number;
    invoices: number;
    employees: number;
    suppliers: number;
    audit_logs: number;
  };
  data: AppDatabase;
}
