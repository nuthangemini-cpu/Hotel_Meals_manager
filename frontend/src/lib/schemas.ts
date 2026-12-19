import { z } from 'zod';

export const pinCodeSchema = z
  .string()
  .regex(/^\d{4}$/, 'PIN must be exactly 4 digits');

export const expenseFormSchema = z.object({
  date: z.string().min(10, 'Select a valid date'),
  description: z.string().trim().min(2, 'Enter an item or purchase description').max(140),
  quantity: z.coerce.number().positive('Quantity must be greater than 0'),
  unit: z.string().trim().min(1, 'Unit is required').max(20),
  unit_rate: z.coerce.number().nonnegative('Rate cannot be negative'),
  category: z.enum([
    'Ingredients & Produce',
    'Dairy, Poultry & Meat',
    'Dry Goods & Spices',
    'Gas & Utilities',
    'Packaging & Disposables',
    'Maintenance & Housekeeping',
    'Other Operating',
  ]),
  meal_association: z.enum(['Breakfast', 'Lunch', 'Dinner', 'General']),
  supplier_id: z.string().nullable().optional(),
  supplier_name: z.string().trim().min(1, 'Supplier name is required'),
  invoice_number: z.string().trim().max(40).optional().default(''),
  notes: z.string().trim().max(240).optional().default(''),
});

export const invoiceItemSchema = z.object({
  item_name: z.string().trim().min(1, 'Item name required'),
  quantity: z.coerce.number().positive('Qty > 0'),
  unit: z.string().trim().min(1, 'Unit required'),
  unit_price: z.coerce.number().nonnegative('Price >= 0'),
});

export const invoiceFormSchema = z.object({
  supplier_id: z.string().min(1, 'Select a supplier'),
  invoice_number: z.string().trim().min(2, 'Invoice number is required').max(40),
  invoice_date: z.string().min(10, 'Select invoice date'),
  tax_amount: z.coerce.number().nonnegative('Tax cannot be negative').default(0),
  notes: z.string().trim().max(250).optional().default(''),
  items: z.array(invoiceItemSchema).min(1, 'Add at least one invoice line item'),
});

export const employeeFormSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required').max(80),
  designation: z.string().trim().min(2, 'Designation is required').max(60),
  phone: z.string().trim().min(8, 'Enter valid phone number').max(20),
  joining_date: z.string().min(10, 'Select joining date'),
  base_monthly_salary: z.coerce.number().min(1000, 'Salary must be at least ₹1,000'),
  is_active: z.boolean().default(true),
});

export const supplierFormSchema = z.object({
  name: z.string().trim().min(2, 'Supplier name is required').max(100),
  contact_person: z.string().trim().min(2, 'Contact person is required').max(80),
  phone: z.string().trim().min(8, 'Valid phone number required').max(20),
  email: z.string().trim().email('Valid email required').or(z.literal('')).default(''),
  category: z.string().trim().min(2, 'Category is required').max(60),
  address: z.string().trim().max(180).optional().default(''),
});

export const supplierQuoteSchema = z.object({
  supplier_id: z.string().min(1, 'Select supplier'),
  item_name: z.string().trim().min(2, 'Item name required').max(80),
  unit: z.string().trim().min(1, 'Unit required').max(20),
  quoted_price: z.coerce.number().positive('Quoted price must be positive'),
  last_purchase_price: z.coerce.number().nonnegative('Last price cannot be negative'),
  effective_date: z.string().min(10, 'Select effective date'),
  notes: z.string().trim().max(140).optional().default(''),
});

export const menuItemFormSchema = z.object({
  name: z.string().trim().min(2, 'Dish name is required').max(80),
  category_id: z.string().min(1, 'Select category'),
  description: z.string().trim().max(160).optional().default(''),
  price: z.coerce.number().positive('Price must be greater than ₹0'),
  dietary_type: z.enum(['veg', 'non_veg', 'beverage']),
  meal_periods: z.array(z.enum(['Breakfast', 'Lunch', 'Dinner', 'General'])).min(1, 'Select at least one meal period'),
  is_available: z.boolean().default(true),
});

export const billRefundSchema = z.object({
  amount: z.coerce.number().positive('Refund amount must be positive'),
  reason: z.string().trim().min(4, 'Provide a clear reason for refund').max(180),
  refund_method: z.enum(['Cash', 'UPI', 'Card']),
});

export const billCancelSchema = z.object({
  reason: z.string().trim().min(4, 'Provide a cancellation reason').max(180),
});

export const hotelSettingsSchema = z.object({
  hotel_name: z.string().trim().min(2, 'Hotel name is required').max(100),
  tagline: z.string().trim().max(120).optional().default(''),
  address: z.string().trim().min(4, 'Address is required').max(200),
  gstin: z.string().trim().max(24).optional().default(''),
  phone: z.string().trim().min(8, 'Valid phone number required').max(24),
  email: z.string().trim().email('Valid email required'),
  gst_rate_pct: z.coerce.number().min(0).max(28),
  table_count: z.coerce.number().int().min(1).max(60),
  room_count: z.coerce.number().int().min(1).max(100),
  upi_id: z.string().trim().min(4, 'Valid UPI ID required').max(80),
  bill_prefix: z.string().trim().min(2).max(10),
  receipt_footer: z.string().trim().max(160).optional().default(''),
  session_timeout_minutes: z.coerce.number().int().min(5).max(240),
});

export const backupBundleSchema = z.object({
  app: z.literal('HotelMealsManager'),
  schema_version: z.number().int().positive(),
  exported_at: z.string(),
  exported_by_role: z.enum(['owner', 'staff']),
  record_counts: z.object({
    bills: z.number(),
    expenses: z.number(),
    invoices: z.number(),
    employees: z.number(),
    suppliers: z.number(),
    audit_logs: z.number(),
  }),
  data: z.object({
    schema_version: z.number(),
    settings: z.record(z.string(), z.unknown()),
    categories: z.array(z.record(z.string(), z.unknown())),
    menu_items: z.array(z.record(z.string(), z.unknown())),
    locations: z.array(z.record(z.string(), z.unknown())),
    active_orders: z.array(z.record(z.string(), z.unknown())),
    bills: z.array(z.record(z.string(), z.unknown())),
    expenses: z.array(z.record(z.string(), z.unknown())),
    invoices: z.array(z.record(z.string(), z.unknown())),
    employees: z.array(z.record(z.string(), z.unknown())),
    attendance: z.array(z.record(z.string(), z.unknown())),
    salaries: z.array(z.record(z.string(), z.unknown())),
    suppliers: z.array(z.record(z.string(), z.unknown())),
    supplier_quotes: z.array(z.record(z.string(), z.unknown())),
    audit_logs: z.array(z.record(z.string(), z.unknown())),
  }),
});
