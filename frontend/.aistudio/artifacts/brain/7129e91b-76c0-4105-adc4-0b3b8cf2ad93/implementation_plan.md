# Hotel Meals Manager — Boutique Hotel Operations & POS Platform

A centralized financial, Point-of-Sale, room-service, staff, and supplier management platform designed for boutique business hotels with in-house Indian and Continental dining. It gives Business Owners complete visibility over profitability, audit trails, payroll, and forecasting while providing Billing Staff a fast, clutter-free daily POS and operations workspace.

## User Review & Critical Decisions

> [!IMPORTANT]
> All Phase 1 selections and the 10 architectural revisions are incorporated below. Approving this revised plan proceeds directly to building the complete Vite + React 19 + TypeScript application.

- **Confirmed Application Runtime**: Built strictly in the existing **Vite + React 19 + TypeScript** workspace (no Next.js migration) using a clean, modular, DRF-ready service and relational data layer.
- **Confirmed Persistence & Backup Strategy**: All transactions, expenses, invoices, attendance logs, locked salaries, supplier quotes, audit events, and settings persist in browser `localStorage`, supported by schema-validated JSON **Backup & Restore** workflows and a confirmed **Reset Demo Data** option.
- **Confirmed Authentication & RBAC Boundary**: Quick role-selection cards (Business Owner and Billing Staff) paired with a 4-digit PIN pad with toggleable demo hints, initial PIN setup, logout confirmation, and session-lock screens. Frontend role restrictions act strictly as a UX layer; API contracts are structured so future Django REST Framework permission classes enforce authoritative server-side RBAC.
- **Confirmed Domain Dataset**: Seeded as **The Cedar Leaf Hotel & Bistro**, a 24-table / 18-room boutique business hotel serving Breakfast, Lunch, and Dinner across Indian & Continental cuisine, with 14+ days of realistic transaction, expense, attendance, and supplier history in Indian Rupees (`₹`).

---

## 1. Overview & Core Concept

- **What It Does**: Unifies restaurant table dining & hotel room-service POS billing (including parked/open orders, cancellations, and refunds), daily expense tracking, supplier invoice capture, employee attendance & PIN-locked payroll, supplier price benchmarking, comprehensive audit logging, unified transaction-driven P&L reporting, and 7-day operational forecasting.
- **Target Audience / Personas**:
  - **Business Owner**: Monitors live profit & loss derived directly from transactional ledgers, reviews the comprehensive audit trail, approves/unlocks employee salaries, manages refunds/cancellations, benchmarks supplier prices, analyzes meal-wise financial reports, and plans operations via 7-day forecasts.
  - **Billing Staff**: Operates high-speed Table & Room-Service POS, parks running orders, settles bills via Cash/UPI/Card, processes approved cancellations/refunds (logged to audit trail), logs daily expenses, captures supplier invoices, marks daily staff attendance, and records supplier quotes—without exposing owner-only P&L, salary, audit governance, or forecast views in the UI.
- **Key Value**: Guarantees mathematical consistency across every screen—every KPI card, Recharts graph, meal breakdown, and export derives from the exact same underlying transaction, expense, and payroll records.

---

## 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Role & PIN Authentication**: Split-screen sign-in with hotel dining identity, Role Selection cards, and 4-digit PIN pad (with optional demo hints: `1234` Owner, `5678` Staff), Initial PIN Setup flow, Logout Confirmation dialog, and Session-Expired lock screen. Every sign-in, sign-out, and PIN change writes an immutable audit log entry.
  2. **Unified Table & Room-Service POS + Refunds**:
     - Switch seamlessly between **Restaurant Tables (T-01 to T-24)** and **Hotel Rooms (R-101 to R-306)** with live occupied/open/vacant indicators.
     - Add menu items via category tabs & instant search, **Park / Hold Order** to keep running room-service or table tabs active, or proceed to **Settle & Print Bill** (discount % or `₹`, configurable GST split CGST/SGST, Cash / UPI QR modal / Card).
     - **Bill History & Refund Management**: Search complete transaction history (`Completed`, `Cancelled`, `Partially Refunded`, `Refunded`), view itemized receipts, cancel/void a bill with mandatory reason, or issue partial/full refunds—automatically adjusting net revenue, GST, dashboard KPIs, and audit logs.
  3. **Expenses & Invoice Capture**:
     - Log, edit, or delete expenses with Zod-validated forms, built-in Expense Calculator, and automatic `quantity × rate` totals linked to meal periods and suppliers.
     - Capture invoices via live camera preview (`getUserMedia` with graceful fallback), file upload preview, or manual itemized entry—explicitly marked as capture-ready for future Django/OCR extraction.
  4. **Staff, Attendance & PIN-Locked Payroll**:
     - Manage active/inactive staff, mark daily attendance (`Present`, `Half-day`, `Absent`), and view monthly attendance matrices.
     - **Owner-Only Payroll**: Automatically calculates attendance-prorated deductions and earned salary via the centralized finance engine. Saved salary periods lock automatically; unlocking requires the Business Owner PIN and records an audit event.
  5. **Suppliers, Audit Trail, Reports, Forecast & Settings**:
     - Compare supplier quotes per ingredient to surface the cheapest vendor and extra spend ("Overpay Delta").
     - Inspect the **Audit Trail** (Owner module / tab) filterable by actor role, module, action type, and date.
     - Analyze **Financial Overview & Reports** and **7-Day Forecast**—all computed dynamically from underlying stored transactions, expenses, and payroll—with working CSV, JSON Backup/Restore, and Print-PDF exports.

- **Visual Identity & Theme**:
  - *Aesthetic Direction*: Crisp financial SaaS precision—flat single-elevation surfaces, clean whitespace, hairline borders, and disciplined tabular typography.
  - *Color Palette & Tokens*:
    - Primary Navy (`#172B3A`) for fixed/collapsible left sidebar
    - Primary Teal (`#168C78`) for primary CTAs, active navigation states, positive indicators
    - Secondary Teal (`#DFF3ED`) for subtle active selection tints
    - Main Canvas (`#F5F7F6`) and Card Surface (`#FFFFFF`)
    - Primary Text (`#263746`), Secondary Text (`#7B8790`), Hairline Border (`#DCE7E3`)
    - Semantic States: Success (`#21976F`), Warning (`#E9A23B`), Danger (`#E16D65`)—always paired with explicit text labels or icons, never hue alone.
  - *Typography & Spatial Discipline*:
    - **Plus Jakarta Sans** for display headings & navigation, **DM Sans** for body/UI density, and **JetBrains Mono** (`tabular-nums`) for all `₹` amounts, GST, quantities, and timestamps.
    - Single-elevation depth (`1px solid #DCE7E3`), no nested cards-within-cards, no thick left accent stripes, no decorative pulsing dots, and zero-pill static metadata.
    - Full responsive support: collapsible desktop sidebar (`248px` / `72px`), tablet adaptation, and mobile drawer navigation + stacked POS/table layouts.

- **Interactive Feedback & Motion**:
  - Smooth `150ms–200ms` compositor transitions (`transform`/`opacity`), loading skeletons, actionable empty states, toast notifications, and confirmation dialogs for cancellations, refunds, deletions, resets, and logout.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Single Source of Truth via Centralized Finance Engine & Live Derived Analytics**
  - *Chosen Approach*: All KPIs, Sales vs. Expenses charts, Meal-wise revenue splits, Food Cost %, Top-Selling Items, P&L statements, and Forecast baselines are computed dynamically from the canonical `bills`, `expenses`, `salaries`, and `suppliers` stores through pure functions in a centralized calculation engine.
  - *Why*: Eliminates discrepancies between Dashboard numbers, POS totals, and Reports; creating a bill, issuing a refund, or adding an expense immediately updates every chart and metric across the app.
  - *Alternatives Considered*: Maintaining separate pre-computed summary objects or static chart mock arrays (causes data drift and contradicts real transactional behavior).

- **Decision 2: Django + MySQL Normalized Schema Alignment**
  - *Chosen Approach*: Frontend entities mirror relational tables with explicit foreign keys (`bill_id`, `menu_item_id`, `supplier_id`, `employee_id`, `invoice_id`), normalized line-item arrays (`BillItem`, `InvoiceItem`), immutable `AuditLog` records, and typed service adapters ready for DRF JSON serialization.
  - *Why*: Ensures zero impedance mismatch when migrating persistence from `localStorage` to Django REST Framework + MySQL models.

- **Decision 3: Defense-in-Depth RBAC Design (Frontend UX Guard + Future Backend Enforcement)**
  - *Chosen Approach*: Frontend role state hides restricted modules and redacts salary/margin views for Billing Staff purely for UX clarity, while service interfaces include explicit actor/session metadata so the future Django backend enforces authoritative permission checks on every API endpoint.
  - *Why*: Prevents security misconceptions by treating client-side checks strictly as UX conveniences rather than security boundaries.

- **Decision 4: Validated Backup & Restore Workflow**
  - *Chosen Approach*: Export produces a versioned, checksummed JSON bundle of all relational stores; Restore validates the uploaded JSON against a strict Zod schema and displays a pre-import record summary before committing to state.
  - *Why*: Protects against corrupted or incompatible backup files and gives owners reliable portable snapshots during local testing.

---

## 4. Technical Architecture & Data Strategy

- **Architecture & Component Diagram**:

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                 Canonical Relational Store (localStorage)                    │
│  [HotelConfig & MenuItems] [Tables & Rooms / Parked Orders] [Bills & Refunds]│
│  [Expenses] [Invoices & LineItems] [Employees, Attendance & Locked Salaries] │
│  [Suppliers & Quotes] [Immutable AuditLog]                                   │
└───────────────────────────────────────┬──────────────────────────────────────┘
                                        │
          ┌─────────────────────────────┴─────────────────────────────┐
          ▼                                                           ▼
┌───────────────────────────────────────┐   ┌──────────────────────────────────┐
│  Centralized Finance Engine           │   │  Reusable Zod Schemas & Services │
│  · Subtotal, Discount, CGST/SGST      │   │  · DRF-Ready Typed Services      │
│  · Net Sales (Gross - Refunds/Voids)  │   │  · Automatic AuditLog Middleware │
│  · COGS, Food Cost %, OpEx            │   │  · CSV / Print-PDF / JSON Backup │
│  · Attendance-Prorated Salary & P&L   │   │  · Actor Role Context Headers    │
└───────────────────┬───────────────────┘   └─────────────────┬────────────────┘
                    └───────────────────┬─────────────────────┘
                                        ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                     Application Shell & Role-Aware Workspace                 │
│  ┌──────────────────┐   ┌─────────────────────────────────────────────────┐  │
│  │ Auth & Lock Flow │   │  Collapsible Sidebar + Responsive Mobile Drawer │  │
│  │ · Role Cards     │   │  Top Header (Breadcrumb, Global Search, Alerts) │  │
│  │ · 4-Digit PIN    │──▶│  ─────────────────────────────────────────────  │  │
│  │ · Initial Setup  │   │  Modules:                                       │  │
│  │ · Session Lock   │   │  · Owner Dashboard / Staff POS Home             │  │
│  └──────────────────┘   │  · Table & Room-Service POS + Refunds/History   │  │
│                         │  · Expenses & Calculator · Invoices & Camera    │  │
│                         │  · Staff, Attendance & PIN-Locked Salaries      │  │
│                         │  · Suppliers & Overpay Matrix · Audit Trail     │  │
│                         │  · Reports & Forecast · Settings & Backup/Reset │  │
│                         └─────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────────────┘
```

- **Relational Data Model & Django/MySQL Mapping**:
  - `HotelSettings`: Single-row configuration (`hotel_name`, `address`, `gstin`, `phone`, `email`, `gst_rate_pct`, `table_count`, `room_count`, `upi_id`, `bill_prefix`, `owner_pin_hash`, `staff_pin_hash`).
  - `MenuCategory` & `MenuItem`: Categorized Indian & Continental dishes (`id`, `category_id`, `name`, `price`, `dietary_type`, `meal_periods`, `is_available`, `image_url`).
  - `DiningLocation` (`table` | `room`) & `ActiveOrder`: Tracks occupied restaurant tables (`T-01`–`T-24`) and hotel rooms (`R-101`–`R-306`, optional guest name & room folio tag) with parked/open cart items prior to settlement.
  - `Bill`, `BillItem` & `BillRefund`: Sequential `bill_number`, `service_type` (`table` | `room_service`), `location_code`, `guest_count`, `meal_period`, `subtotal`, `discount_type`, `discount_value`, `discount_amount`, `gst_rate`, `cgst_amount`, `sgst_amount`, `total_amount`, `refunded_amount`, `net_amount`, `status` (`completed` | `cancelled` | `partially_refunded` | `refunded`), `payment_method`, `cancellation_reason`, `created_by_role`, `created_at`, plus normalized `BillItem[]` and `BillRefund[]`.
  - `Expense`: `id`, `date`, `description`, `quantity`, `unit_rate`, `total_amount`, `category`, `meal_association`, `supplier_id` (FK), `invoice_number`, `created_by_role`, `created_at`.
  - `Invoice` & `InvoiceItem`: `id`, `supplier_id` (FK), `invoice_number`, `invoice_date`, `subtotal`, `tax_amount`, `total_amount`, `capture_method` (`manual` | `upload` | `camera`), `attachment_data_url`, `ocr_status` (`pending_backend_ocr` | `manual_verified`), plus normalized `InvoiceItem[]`.
  - `Employee`, `AttendanceRecord` & `SalaryRecord`: `Employee` (`id`, `name`, `designation`, `joining_date`, `base_monthly_salary`, `is_active`), `AttendanceRecord` (`employee_id`, `date`, `status`: `present` | `half_day` | `absent`), `SalaryRecord` (`employee_id`, `month_key`, `present_days`, `half_days`, `absent_days`, `deduction_amount`, `bonus_amount`, `earned_salary`, `is_locked`, `locked_by`, `locked_at`).
  - `Supplier` & `SupplierQuote`: `Supplier` (`id`, `name`, `contact_person`, `phone`, `email`, `category`), `SupplierQuote` (`id`, `supplier_id` FK, `item_name`, `unit`, `quoted_price`, `last_purchase_price`, `effective_date`).
  - `AuditLog`: Immutable event ledger (`id`, `timestamp`, `actor_role`, `actor_label`, `module`, `action`, `entity_type`, `entity_id`, `summary`, `details`).

- **Interactive Component & State Mapping**:
  - **Every Mutation Logs & Recalculates**: Creating/cancelling/refunding a bill, saving an expense, recording an invoice, marking attendance, unlocking/saving a salary, adding a supplier quote, or updating settings flows through typed service methods that (1) validate inputs via Zod, (2) compute exact values via the centralized Finance Engine, (3) persist atomically to `localStorage`, (4) append an `AuditLog` record, and (5) trigger reactive UI updates across Dashboard KPIs, Recharts visualizations, and Reports.
  - **Live Transaction-Derived Analytics**: Dashboard KPIs, date-range filters (`Today`, `Yesterday`, `Last 7 Days`, `Last 30 Days`, `This Month`, `Custom Range`), Sales vs. Expenses trends, Meal-wise revenue distribution, Top-Selling Items, and 7-day Forecast projections all query the exact stored `bills`, `expenses`, and `salaries` datasets.
