import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Calculator,
  CalendarDays,
  Download,
  Edit3,
  Eye,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useHotel } from '../../context/HotelContext';
import { calculateExpenseTotal, isFoodCostCategory } from '../../lib/financeEngine';
import { exportToCSV, formatDisplayDate, formatINR, toISODate, toMonthKey } from '../../lib/formatters';
import { expenseFormSchema } from '../../lib/schemas';
import type { Expense, ExpenseCategory, MealPeriod } from '../../types/domain';
import { FilterDropdown, SearchBar, StatCard, StatusBadge } from '../common/CommonWidgets';
import { DataTable, type TableColumn } from '../tables/DataTable';
import {
  Button,
  ConfirmationDialog,
  FieldError,
  FormDialog,
  Input,
  Label,
  Select,
  Textarea,
} from '../ui/Primitives';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Ingredients & Produce',
  'Dairy, Poultry & Meat',
  'Dry Goods & Spices',
  'Gas & Utilities',
  'Packaging & Disposables',
  'Maintenance & Housekeeping',
  'Other Operating',
];

type ExpenseFormValues = {
  date: string;
  description: string;
  quantity: number;
  unit: string;
  unit_rate: number;
  category: ExpenseCategory;
  meal_association: MealPeriod;
  supplier_id?: string | null;
  supplier_name: string;
  invoice_number?: string;
  notes?: string;
};

export function ExpensesModule() {
  const { db, addExpense, updateExpense, deleteExpense } = useHotel();
  const todayISO = toISODate();
  const monthKey = toMonthKey();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [mealFilter, setMealFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [viewingExpense, setViewingExpense] = useState<Expense | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);
  const [calcOpen, setCalcOpen] = useState(false);

  // Built-in Expense Slip Calculator state
  const [calcQty, setCalcQty] = useState('1');
  const [calcRate, setCalcRate] = useState('0');
  const [calcTaxPct, setCalcTaxPct] = useState('0');
  const [calcLines, setCalcLines] = useState<{ label: string; amount: number }[]>([]);
  const [calcLabel, setCalcLabel] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setValue,
    formState: { errors },
  } = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseFormSchema) as never,
    defaultValues: {
      date: todayISO,
      description: '',
      quantity: 1,
      unit: 'kg',
      unit_rate: 0,
      category: 'Ingredients & Produce',
      meal_association: 'General',
      supplier_id: db.suppliers[0]?.id || '',
      supplier_name: db.suppliers[0]?.name || '',
      invoice_number: '',
      notes: '',
    },
  });

  const watchedQty = Number(watch('quantity')) || 0;
  const watchedRate = Number(watch('unit_rate')) || 0;
  const autoTotal = calculateExpenseTotal(watchedQty, watchedRate);

  const openAddModal = () => {
    setEditingExpense(null);
    reset({
      date: todayISO,
      description: '',
      quantity: 1,
      unit: 'kg',
      unit_rate: 0,
      category: 'Ingredients & Produce',
      meal_association: 'General',
      supplier_id: db.suppliers[0]?.id || '',
      supplier_name: db.suppliers[0]?.name || '',
      invoice_number: '',
      notes: '',
    });
    setFormOpen(true);
  };

  const openEditModal = (exp: Expense) => {
    setEditingExpense(exp);
    reset({
      date: exp.date,
      description: exp.description,
      quantity: exp.quantity,
      unit: exp.unit,
      unit_rate: exp.unit_rate,
      category: exp.category,
      meal_association: exp.meal_association,
      supplier_id: exp.supplier_id || '',
      supplier_name: exp.supplier_name,
      invoice_number: exp.invoice_number,
      notes: exp.notes || '',
    });
    setFormOpen(true);
  };

  const onSubmit = (values: ExpenseFormValues) => {
    const payload = {
      date: values.date,
      description: values.description,
      quantity: Number(values.quantity),
      unit: values.unit,
      unit_rate: Number(values.unit_rate),
      category: values.category,
      meal_association: values.meal_association,
      supplier_id: values.supplier_id || null,
      supplier_name: values.supplier_name,
      invoice_number: values.invoice_number || '',
      notes: values.notes || '',
    };

    if (editingExpense) {
      updateExpense(editingExpense.id, payload);
    } else {
      addExpense(payload);
    }
    setFormOpen(false);
  };

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.expenses.filter((e) => {
      if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
      if (mealFilter !== 'all' && e.meal_association !== mealFilter) return false;
      if (dateFrom && e.date < dateFrom) return false;
      if (dateTo && e.date > dateTo) return false;
      if (
        q &&
        !e.description.toLowerCase().includes(q) &&
        !e.supplier_name.toLowerCase().includes(q) &&
        !e.invoice_number.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [db.expenses, search, categoryFilter, mealFilter, dateFrom, dateTo]);

  const metrics = useMemo(() => {
    const totalAll = db.expenses.reduce((s, e) => s + e.total_amount, 0);
    const totalToday = db.expenses
      .filter((e) => e.date === todayISO)
      .reduce((s, e) => s + e.total_amount, 0);
    const totalMonth = db.expenses
      .filter((e) => e.date.startsWith(monthKey))
      .reduce((s, e) => s + e.total_amount, 0);
    const foodTotal = db.expenses
      .filter((e) => isFoodCostCategory(e.category))
      .reduce((s, e) => s + e.total_amount, 0);

    const byCategory = EXPENSE_CATEGORIES.map((cat) => ({
      category: cat,
      amount: db.expenses
        .filter((e) => e.category === cat)
        .reduce((s, e) => s + e.total_amount, 0),
    })).filter((c) => c.amount > 0);

    return { totalAll, totalToday, totalMonth, foodTotal, byCategory };
  }, [db.expenses, todayISO, monthKey]);

  const handleExportCSV = () => {
    exportToCSV(
      `hotel-expenses-${todayISO}.csv`,
      ['Date', 'Description', 'Category', 'Meal', 'Supplier', 'Invoice #', 'Qty', 'Unit', 'Rate', 'Total (INR)'],
      filteredExpenses.map((e) => [
        e.date,
        e.description,
        e.category,
        e.meal_association,
        e.supplier_name,
        e.invoice_number || '-',
        e.quantity,
        e.unit,
        e.unit_rate,
        e.total_amount,
      ])
    );
  };

  const columns: TableColumn<Expense>[] = [
    {
      key: 'date',
      header: 'Date',
      sortValue: (e) => e.date,
      render: (e) => (
        <span className="font-mono text-xs font-medium text-[#263746] whitespace-nowrap">
          {formatDisplayDate(e.date)}
        </span>
      ),
    },
    {
      key: 'description',
      header: 'Purchase Description',
      sortValue: (e) => e.description,
      render: (e) => (
        <div>
          <p className="text-[13px] font-semibold text-[#172B3A]">{e.description}</p>
          <p className="text-xs font-normal text-[#7B8790]">
            {e.supplier_name}
            {e.invoice_number ? ` · Inv ${e.invoice_number}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      sortValue: (e) => e.category,
      render: (e) => (
        <StatusBadge
          tone={isFoodCostCategory(e.category) ? 'teal' : 'neutral'}
          label={e.category}
        />
      ),
    },
    {
      key: 'meal',
      header: 'Meal',
      sortValue: (e) => e.meal_association,
      render: (e) => <span className="text-[13px] font-normal text-[#263746]">{e.meal_association}</span>,
    },
    {
      key: 'qty',
      header: 'Qty × Rate',
      align: 'right',
      render: (e) => (
        <span className="text-xs font-mono text-[#7B8790]">
          {e.quantity} {e.unit} × {formatINR(e.unit_rate)}
        </span>
      ),
    },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      sortValue: (e) => e.total_amount,
      render: (e) => (
        <span className="font-mono text-[13.5px] font-bold text-[#172B3A] tabular-nums">
          {formatINR(e.total_amount)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (e) => (
        <div className="inline-flex items-center gap-1 justify-end">
          <Button
            size="sm"
            variant="ghost"
            onClick={(ev) => {
              ev.stopPropagation();
              setViewingExpense(e);
            }}
            aria-label="View expense"
          >
            <Eye className="w-3.5 h-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={(ev) => {
              ev.stopPropagation();
              openEditModal(e);
            }}
            aria-label="Edit expense"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#168C78]" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={(ev) => {
              ev.stopPropagation();
              setDeleteTarget(e);
            }}
            aria-label="Delete expense"
          >
            <Trash2 className="w-3.5 h-3.5 text-[#E16D65]" />
          </Button>
        </div>
      ),
    },
  ];

  const calcPreview = roundCalc(
    (Number(calcQty) || 0) * (Number(calcRate) || 0) * (1 + (Number(calcTaxPct) || 0) / 100)
  );
  const calcGrandSum = calcLines.reduce((s, l) => s + l.amount, 0);

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Today's Expenses"
          value={formatINR(metrics.totalToday)}
          animatedValue={metrics.totalToday}
          formatValue={(n) => formatINR(n)}
          subtitle={formatDisplayDate(todayISO)}
          icon={Wallet}
          tone="warning"
        />
        <StatCard
          title="This Month Expenses"
          value={formatINR(metrics.totalMonth)}
          animatedValue={metrics.totalMonth}
          formatValue={(n) => formatINR(n)}
          subtitle={`Month ${monthKey}`}
          icon={CalendarDays}
          tone="teal"
        />
        <StatCard
          title="Total Recorded Expenses"
          value={formatINR(metrics.totalAll)}
          animatedValue={metrics.totalAll}
          formatValue={(n) => formatINR(n)}
          subtitle={`${db.expenses.length} ledger entries`}
          icon={Wallet}
          tone="neutral"
        />
        <StatCard
          title="Direct Food & Ingredients"
          value={formatINR(metrics.foodTotal)}
          animatedValue={metrics.foodTotal}
          formatValue={(n) => formatINR(n)}
          subtitle={`${metrics.totalAll > 0 ? Math.round((metrics.foodTotal / metrics.totalAll) * 100) : 0}% of total spend`}
          icon={Wallet}
          tone="success"
        />
      </div>

      {/* Category Breakdown Strip (Stacked bar + unboxed category items, zero nested card clutter) */}
      <div className="bg-white border border-[#DCE7E3] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-[15px] font-semibold text-[#172B3A]">
              Expense Category Breakdown
            </h3>
            <p className="text-xs font-normal text-[#7B8790] mt-0.5">
              Proportional allocation across kitchen and operating categories
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setCalcOpen(true)}>
              <Calculator className="w-3.5 h-3.5" />
              Calculator
            </Button>
            <Button size="sm" variant="outline" onClick={handleExportCSV}>
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </Button>
            <Button size="sm" onClick={openAddModal}>
              <Plus className="w-3.5 h-3.5" />
              Add Expense
            </Button>
          </div>
        </div>

        {metrics.totalAll > 0 && (
          <div className="h-2.5 w-full rounded-full bg-[#F5F7F6] overflow-hidden flex gap-0.5">
            {metrics.byCategory.map((c, idx) => {
              const palette = ['#168C78', '#172B3A', '#E9A23B', '#21976F', '#7B8790', '#E16D65', '#4D7C8A'];
              const pct = (c.amount / metrics.totalAll) * 100;
              return (
                <div
                  key={c.category}
                  title={`${c.category}: ${formatINR(c.amount)}`}
                  style={{ width: `${Math.max(2, pct)}%`, backgroundColor: palette[idx % palette.length] }}
                  className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-300"
                />
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-3 pt-1">
          {metrics.byCategory.map((c, idx) => {
            const palette = ['#168C78', '#172B3A', '#E9A23B', '#21976F', '#7B8790', '#E16D65', '#4D7C8A'];
            const pct = metrics.totalAll > 0 ? Math.round((c.amount / metrics.totalAll) * 100) : 0;
            return (
              <div
                key={c.category}
                className="py-1.5 border-b border-[#DCE7E3]/70 flex flex-col justify-between"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{ backgroundColor: palette[idx % palette.length] }}
                  />
                  <p className="text-xs font-medium text-[#7B8790] truncate">{c.category}</p>
                </div>
                <div className="flex items-baseline justify-between mt-1">
                  <span className="font-mono text-sm font-bold text-[#172B3A] tabular-nums">
                    {formatINR(c.amount)}
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#168C78]">{pct}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Filters (unboxed toolbar) */}
      <div className="flex flex-wrap items-center gap-3">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search item, supplier, or invoice #..."
          className="flex-1 min-w-[200px]"
        />
        <FilterDropdown
          label="Category"
          value={categoryFilter}
          onChange={setCategoryFilter}
          options={[
            { value: 'all', label: 'All Categories' },
            ...EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c })),
          ]}
        />
        <FilterDropdown
          label="Meal"
          value={mealFilter}
          onChange={setMealFilter}
          options={[
            { value: 'all', label: 'All Meals' },
            { value: 'Breakfast', label: 'Breakfast' },
            { value: 'Lunch', label: 'Lunch' },
            { value: 'Dinner', label: 'Dinner' },
            { value: 'General', label: 'General' },
          ]}
        />
        <div className="flex items-center gap-1.5">
          <Input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="h-10 w-36 text-xs"
            aria-label="From date"
          />
          <span className="text-xs text-[#7B8790]">–</span>
          <Input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="h-10 w-36 text-xs"
            aria-label="To date"
          />
        </div>
      </div>

      {/* History Table */}
      <DataTable
        data={filteredExpenses}
        columns={columns}
        pageSize={10}
        emptyIcon={Wallet}
        emptyTitle="No expenses found"
        emptyDescription="Record kitchen or operating purchases to track daily hotel costs."
        emptyActionLabel="Add Expense"
        onEmptyAction={openAddModal}
        onRowClick={(e) => setViewingExpense(e)}
      />

      {/* Add / Edit Expense Dialog */}
      <FormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingExpense ? 'Edit Expense Entry' : 'Record New Expense'}
        description="Total amount updates automatically from quantity and unit rate."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="exp-date" required>
                Expense Date
              </Label>
              <Input id="exp-date" type="date" {...register('date')} />
              <FieldError message={errors.date?.message} />
            </div>
            <div>
              <Label htmlFor="exp-cat" required>
                Expense Category
              </Label>
              <Select id="exp-cat" {...register('category')}>
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
              <FieldError message={errors.category?.message} />
            </div>
          </div>

          <div>
            <Label htmlFor="exp-desc" required>
              Item / Purchase Description
            </Label>
            <Input
              id="exp-desc"
              placeholder="e.g., Fresh Vine Tomatoes & Herbs"
              {...register('description')}
            />
            <FieldError message={errors.description?.message} />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label htmlFor="exp-qty" required>
                Quantity
              </Label>
              <Input id="exp-qty" type="number" step="0.01" {...register('quantity')} />
              <FieldError message={errors.quantity?.message} />
            </div>
            <div>
              <Label htmlFor="exp-unit" required>
                Unit
              </Label>
              <Input id="exp-unit" placeholder="kg / litre / pcs" {...register('unit')} />
              <FieldError message={errors.unit?.message} />
            </div>
            <div>
              <Label htmlFor="exp-rate" required>
                Rate / Unit (₹)
              </Label>
              <Input id="exp-rate" type="number" step="0.01" {...register('unit_rate')} />
              <FieldError message={errors.unit_rate?.message} />
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-[#DFF3ED]/55 border border-[#BBE5D7] flex items-center justify-between">
            <span className="text-[13px] font-semibold text-[#172B3A]">Calculated Total</span>
            <span className="font-mono text-xl font-bold text-[#168C78] tabular-nums">
              {formatINR(autoTotal, true)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label htmlFor="exp-meal" required>
                Meal Association
              </Label>
              <Select id="exp-meal" {...register('meal_association')}>
                <option value="Breakfast">Breakfast</option>
                <option value="Lunch">Lunch</option>
                <option value="Dinner">Dinner</option>
                <option value="General">General</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="exp-supplier" required>
                Supplier
              </Label>
              <Select
                id="exp-supplier"
                {...register('supplier_id')}
                onChange={(e) => {
                  const sup = db.suppliers.find((s) => s.id === e.target.value);
                  setValue('supplier_id', e.target.value);
                  if (sup) setValue('supplier_name', sup.name);
                }}
              >
                <option value="">Custom / Direct Market</option>
                {db.suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="exp-inv">Invoice / Bill #</Label>
              <Input id="exp-inv" placeholder="e.g., KFP-8821" {...register('invoice_number')} />
            </div>
          </div>

          <div>
            <Label htmlFor="exp-sup-name" required>
              Supplier Display Name
            </Label>
            <Input id="exp-sup-name" {...register('supplier_name')} />
            <FieldError message={errors.supplier_name?.message} />
          </div>

          <div>
            <Label htmlFor="exp-notes">Notes (Optional)</Label>
            <Textarea id="exp-notes" rows={2} {...register('notes')} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingExpense ? 'Update Expense' : 'Save Expense'}</Button>
          </div>
        </form>
      </FormDialog>

      {/* View Expense Details */}
      <FormDialog
        open={Boolean(viewingExpense)}
        onClose={() => setViewingExpense(null)}
        title="Expense Details"
        maxWidthClass="max-w-md"
      >
        {viewingExpense && (
          <div className="space-y-3 text-xs">
            <div className="p-3.5 rounded-lg bg-[#F5F7F6] border border-[#DCE7E3] flex items-center justify-between">
              <span className="text-[#7B8790]">Total Amount</span>
              <span className="font-mono text-lg font-bold text-[#172B3A]">
                {formatINR(viewingExpense.total_amount, true)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-[#7B8790]">Date</p>
                <p className="font-mono font-medium text-[#172B3A]">
                  {formatDisplayDate(viewingExpense.date)}
                </p>
              </div>
              <div>
                <p className="text-[#7B8790]">Meal Association</p>
                <p className="font-medium text-[#172B3A]">{viewingExpense.meal_association}</p>
              </div>
              <div className="col-span-2">
                <p className="text-[#7B8790]">Description</p>
                <p className="font-semibold text-[#172B3A]">{viewingExpense.description}</p>
              </div>
              <div>
                <p className="text-[#7B8790]">Quantity &amp; Rate</p>
                <p className="font-mono text-[#172B3A]">
                  {viewingExpense.quantity} {viewingExpense.unit} × {formatINR(viewingExpense.unit_rate)}
                </p>
              </div>
              <div>
                <p className="text-[#7B8790]">Invoice #</p>
                <p className="font-mono text-[#172B3A]">{viewingExpense.invoice_number || '—'}</p>
              </div>
              <div className="col-span-2">
                <p className="text-[#7B8790]">Supplier</p>
                <p className="font-medium text-[#172B3A]">{viewingExpense.supplier_name}</p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3">
              <Button variant="outline" onClick={() => setViewingExpense(null)}>
                Close
              </Button>
              <Button
                onClick={() => {
                  const target = viewingExpense;
                  setViewingExpense(null);
                  openEditModal(target);
                }}
              >
                Edit Entry
              </Button>
            </div>
          </div>
        )}
      </FormDialog>

      {/* Expense Slip Calculator Modal */}
      <FormDialog
        open={calcOpen}
        onClose={() => setCalcOpen(false)}
        title="Expense Slip Calculator"
        description="Quickly sum multiple vendor items with tax before creating an expense entry."
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <Label>Qty</Label>
              <Input type="number" value={calcQty} onChange={(e) => setCalcQty(e.target.value)} />
            </div>
            <div>
              <Label>Rate (₹)</Label>
              <Input type="number" value={calcRate} onChange={(e) => setCalcRate(e.target.value)} />
            </div>
            <div>
              <Label>GST (%)</Label>
              <Input type="number" value={calcTaxPct} onChange={(e) => setCalcTaxPct(e.target.value)} />
            </div>
          </div>
          <div className="flex gap-2">
            <Input
              placeholder="Item label (e.g., Paneer)"
              value={calcLabel}
              onChange={(e) => setCalcLabel(e.target.value)}
            />
            <Button
              type="button"
              onClick={() => {
                if (calcPreview <= 0) return;
                setCalcLines((prev) => [
                  ...prev,
                  { label: calcLabel.trim() || `Item ${prev.length + 1}`, amount: calcPreview },
                ]);
                setCalcLabel('');
              }}
            >
              Add ({formatINR(calcPreview, true)})
            </Button>
          </div>
          {calcLines.length > 0 && (
            <div className="border border-[#DCE7E3] rounded-lg divide-y divide-[#DCE7E3]">
              {calcLines.map((l, idx) => (
                <div key={idx} className="px-3 py-2 flex justify-between">
                  <span>{l.label}</span>
                  <span className="font-mono font-semibold">{formatINR(l.amount, true)}</span>
                </div>
              ))}
              <div className="px-3 py-2 bg-[#F5F7F6] flex justify-between font-semibold">
                <span>Combined Total</span>
                <span className="font-mono text-[#168C78]">{formatINR(calcGrandSum, true)}</span>
              </div>
            </div>
          )}
          <div className="flex justify-between">
            <Button variant="ghost" size="sm" onClick={() => setCalcLines([])}>
              Clear
            </Button>
            <Button
              size="sm"
              disabled={calcGrandSum <= 0 && calcPreview <= 0}
              onClick={() => {
                const totalToPost = calcGrandSum > 0 ? calcGrandSum : calcPreview;
                setCalcOpen(false);
                setEditingExpense(null);
                reset({
                  date: todayISO,
                  description: calcLines.map((l) => l.label).join(', ') || 'Calculated Purchase',
                  quantity: 1,
                  unit: 'lot',
                  unit_rate: totalToPost,
                  category: 'Ingredients & Produce',
                  meal_association: 'General',
                  supplier_id: db.suppliers[0]?.id || '',
                  supplier_name: db.suppliers[0]?.name || '',
                  invoice_number: '',
                  notes: 'Calculated via Expense Calculator',
                });
                setFormOpen(true);
              }}
            >
              Post to Expense Form
            </Button>
          </div>
        </div>
      </FormDialog>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteExpense(deleteTarget.id);
        }}
        title="Delete Expense Entry"
        message={`Remove "${deleteTarget?.description}" (${formatINR(deleteTarget?.total_amount || 0)})? This will update financial reports and log to the audit trail.`}
        confirmLabel="Delete Expense"
      />
    </div>
  );
}

function roundCalc(v: number): number {
  return Math.round((v + Number.EPSILON) * 100) / 100;
}
