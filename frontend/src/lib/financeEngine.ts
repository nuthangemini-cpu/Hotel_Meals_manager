import type {
  ActiveOrderItem,
  AppDatabase,
  AttendanceRecord,
  Bill,
  Employee,
  ExpenseCategory,
  ForecastDay,
  MealPeriod,
  SupplierQuote,
} from '../types/domain';
import { addDaysISO, formatShortDate, toISODate, toMonthKey } from './formatters';

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export interface BillCalculationResult {
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  gstAmount: number;
  totalAmount: number;
}

export function calculateBillTotals(
  items: Pick<ActiveOrderItem, 'unit_price' | 'quantity'>[],
  discountType: 'percent' | 'flat',
  discountValue: number,
  gstRatePct: number
): BillCalculationResult {
  const subtotal = round2(items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0));
  const rawDiscount =
    discountType === 'percent'
      ? (subtotal * Math.max(0, Math.min(100, discountValue))) / 100
      : Math.max(0, discountValue);
  const discountAmount = round2(Math.min(subtotal, rawDiscount));
  const taxableAmount = round2(Math.max(0, subtotal - discountAmount));
  const gstAmount = round2((taxableAmount * Math.max(0, gstRatePct)) / 100);
  const cgstAmount = round2(gstAmount / 2);
  const sgstAmount = round2(gstAmount - cgstAmount);
  const totalAmount = round2(taxableAmount + gstAmount);

  return {
    subtotal,
    discountAmount,
    taxableAmount,
    cgstAmount,
    sgstAmount,
    gstAmount,
    totalAmount,
  };
}

export function computeNetBillRevenue(bill: Bill): number {
  if (bill.status === 'cancelled') return 0;
  return round2(Math.max(0, bill.total_amount - bill.refunded_amount));
}

export function computeBillNetFactor(bill: Bill): number {
  if (bill.status === 'cancelled' || bill.total_amount <= 0) return 0;
  return Math.max(0, Math.min(1, computeNetBillRevenue(bill) / bill.total_amount));
}

export function calculateExpenseTotal(quantity: number, unitRate: number): number {
  return round2(Math.max(0, quantity) * Math.max(0, unitRate));
}

export const FOOD_COST_CATEGORIES: ExpenseCategory[] = [
  'Ingredients & Produce',
  'Dairy, Poultry & Meat',
  'Dry Goods & Spices',
];

export function isFoodCostCategory(category: ExpenseCategory): boolean {
  return FOOD_COST_CATEGORIES.includes(category);
}

export interface SalaryCalculationResult {
  perDayRate: number;
  effectivePaidDays: number;
  deductionAmount: number;
  earnedSalary: number;
}

export function calculateMonthlySalary(
  baseMonthlySalary = 0,
  presentDays: number,
  halfDays: number,
  absentDays: number,
  workingDaysInMonth = 26,
  bonusAmount = 0
): SalaryCalculationResult {
  const safeBase = Math.max(0, Number(baseMonthlySalary) || 0);
  const safeWorkingDays = Math.max(1, workingDaysInMonth);
  const perDayRate = round2(safeBase / safeWorkingDays);
  const effectiveAbsentEquivalent = Math.max(0, absentDays + halfDays * 0.5);
  const deductionAmount = round2(Math.min(safeBase, effectiveAbsentEquivalent * perDayRate));
  const effectivePaidDays = Math.max(0, presentDays + halfDays * 0.5);
  const earnedSalary = round2(Math.max(0, safeBase - deductionAmount + Math.max(0, bonusAmount)));

  return {
    perDayRate,
    effectivePaidDays,
    deductionAmount,
    earnedSalary,
  };
}

export function summarizeEmployeeAttendanceForMonth(
  employeeId: string,
  monthKey: string,
  attendance: AttendanceRecord[]
): { presentDays: number; halfDays: number; absentDays: number; recordedDays: number } {
  const monthRecords = attendance.filter(
    (r) => r.employee_id === employeeId && r.date.startsWith(monthKey)
  );
  let presentDays = 0;
  let halfDays = 0;
  let absentDays = 0;
  for (const r of monthRecords) {
    if (r.status === 'present') presentDays += 1;
    else if (r.status === 'half_day') halfDays += 1;
    else absentDays += 1;
  }
  return {
    presentDays,
    halfDays,
    absentDays,
    recordedDays: monthRecords.length,
  };
}

export function computeProRatedSalaryForRange(
  db: AppDatabase,
  startDateISO: string,
  endDateISO: string
): number {
  const start = new Date(`${startDateISO}T00:00:00`);
  const end = new Date(`${endDateISO}T00:00:00`);
  const days = Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1);
  const activeEmployees = db.employees.filter((e) => e.is_active);
  const monthKey = endDateISO.slice(0, 7);

  let monthlyPayroll = 0;
  for (const emp of activeEmployees) {
    const saved = db.salaries.find((s) => s.employee_id === emp.id && s.month_key === monthKey);
    if (saved) {
      monthlyPayroll += saved.earned_salary;
    } else {
      const att = summarizeEmployeeAttendanceForMonth(emp.id, monthKey, db.attendance);
      const calc = calculateMonthlySalary(
        emp.base_monthly_salary,
        att.presentDays,
        att.halfDays,
        att.absentDays,
        26,
        0
      );
      monthlyPayroll += calc.earnedSalary;
    }
  }
  return round2((monthlyPayroll / 30) * days);
}

export interface PeriodAnalytics {
  startDate: string;
  endDate: string;
  grossSales: number;
  refundsAndVoids: number;
  netSales: number;
  gstCollected: number;
  foodExpenses: number;
  operatingExpenses: number;
  totalDirectExpenses: number;
  proRatedSalaryExpense: number;
  operatingProfit: number; // netSales - totalDirectExpenses
  netProfitAfterPayroll: number; // netSales - totalDirectExpenses - proRatedSalaryExpense
  profitMarginPct: number;
  foodCostPct: number;
  totalBills: number;
  completedBills: number;
  cancelledBills: number;
  refundedBills: number;
  totalGuests: number;
  avgRevenuePerGuest: number;
  tableRevenue: number;
  roomServiceRevenue: number;
  mealBreakdown: {
    meal: MealPeriod;
    revenue: number;
    expenses: number;
    bills: number;
    guests: number;
    sharePct: number;
  }[];
  expenseCategoryBreakdown: {
    category: ExpenseCategory;
    amount: number;
    sharePct: number;
  }[];
  dailySeries: {
    date: string;
    label: string;
    sales: number;
    expenses: number;
    profit: number;
    guests: number;
  }[];
  topSellingItems: {
    menuItemId: string;
    name: string;
    quantity: number;
    revenue: number;
  }[];
}

export function computePeriodFinancials(
  db: AppDatabase,
  startDateISO: string,
  endDateISO: string,
  includeSalaryInProfit = false
): PeriodAnalytics {
  const billsInRange = db.bills.filter((b) => {
    const d = b.created_at.slice(0, 10);
    return d >= startDateISO && d <= endDateISO;
  });

  const expensesInRange = db.expenses.filter((e) => e.date >= startDateISO && e.date <= endDateISO);

  let grossSales = 0;
  let netSales = 0;
  let gstCollected = 0;
  let completedBills = 0;
  let cancelledBills = 0;
  let refundedBills = 0;
  let totalGuests = 0;
  let tableRevenue = 0;
  let roomServiceRevenue = 0;

  const mealRevenueMap: Record<MealPeriod, { revenue: number; expenses: number; bills: number; guests: number }> = {
    Breakfast: { revenue: 0, expenses: 0, bills: 0, guests: 0 },
    Lunch: { revenue: 0, expenses: 0, bills: 0, guests: 0 },
    Dinner: { revenue: 0, expenses: 0, bills: 0, guests: 0 },
    General: { revenue: 0, expenses: 0, bills: 0, guests: 0 },
  };

  const itemTotals = new Map<string, { menuItemId: string; name: string; quantity: number; revenue: number }>();

  for (const bill of billsInRange) {
    grossSales += bill.total_amount;
    const net = computeNetBillRevenue(bill);
    const factor = computeBillNetFactor(bill);
    netSales += net;
    gstCollected += round2(bill.gst_amount * factor);

    if (bill.status === 'cancelled') {
      cancelledBills += 1;
    } else {
      if (bill.status === 'refunded' || bill.status === 'partially_refunded') {
        refundedBills += 1;
      }
      if (bill.status === 'completed' || bill.status === 'partially_refunded') {
        completedBills += 1;
        totalGuests += bill.guest_count;
      }
    }

    if (bill.service_type === 'table') {
      tableRevenue += net;
    } else {
      roomServiceRevenue += net;
    }

    const mealBucket = mealRevenueMap[bill.meal_period] || mealRevenueMap.General;
    mealBucket.revenue += net;
    if (bill.status !== 'cancelled') {
      mealBucket.bills += 1;
      mealBucket.guests += bill.guest_count;
    }

    if (factor > 0) {
      for (const item of bill.items) {
        const current = itemTotals.get(item.menu_item_id) || {
          menuItemId: item.menu_item_id,
          name: item.item_name,
          quantity: 0,
          revenue: 0,
        };
        current.quantity += item.quantity;
        current.revenue += round2(item.line_total * factor);
        itemTotals.set(item.menu_item_id, current);
      }
    }
  }

  let foodExpenses = 0;
  let operatingExpenses = 0;
  const expCategoryMap = new Map<ExpenseCategory, number>();

  for (const exp of expensesInRange) {
    if (isFoodCostCategory(exp.category)) {
      foodExpenses += exp.total_amount;
    } else {
      operatingExpenses += exp.total_amount;
    }
    expCategoryMap.set(exp.category, round2((expCategoryMap.get(exp.category) || 0) + exp.total_amount));
    const mealBucket = mealRevenueMap[exp.meal_association] || mealRevenueMap.General;
    mealBucket.expenses += exp.total_amount;
  }

  const totalDirectExpenses = round2(foodExpenses + operatingExpenses);
  const proRatedSalaryExpense = computeProRatedSalaryForRange(db, startDateISO, endDateISO);
  const operatingProfit = round2(netSales - totalDirectExpenses);
  const netProfitAfterPayroll = round2(netSales - totalDirectExpenses - proRatedSalaryExpense);
  const effectiveProfit = includeSalaryInProfit ? netProfitAfterPayroll : operatingProfit;

  const profitMarginPct = netSales > 0 ? round2((effectiveProfit / netSales) * 100) : 0;
  const foodCostPct = netSales > 0 ? round2((foodExpenses / netSales) * 100) : 0;
  const avgRevenuePerGuest = totalGuests > 0 ? round2(netSales / totalGuests) : 0;

  // Build daily series covering every day between startDateISO and endDateISO
  const dailyMap = new Map<string, { sales: number; expenses: number; guests: number }>();
  let cursor = startDateISO;
  let guard = 0;
  while (cursor <= endDateISO && guard < 366) {
    dailyMap.set(cursor, { sales: 0, expenses: 0, guests: 0 });
    cursor = addDaysISO(cursor, 1);
    guard += 1;
  }

  for (const bill of billsInRange) {
    const dayKey = bill.created_at.slice(0, 10);
    const slot = dailyMap.get(dayKey);
    if (slot) {
      slot.sales = round2(slot.sales + computeNetBillRevenue(bill));
      if (bill.status !== 'cancelled') {
        slot.guests += bill.guest_count;
      }
    }
  }

  for (const exp of expensesInRange) {
    const slot = dailyMap.get(exp.date);
    if (slot) {
      slot.expenses = round2(slot.expenses + exp.total_amount);
    }
  }

  const dailySeries = Array.from(dailyMap.entries()).map(([date, val]) => ({
    date,
    label: formatShortDate(date),
    sales: val.sales,
    expenses: val.expenses,
    profit: round2(val.sales - val.expenses),
    guests: val.guests,
  }));

  const mealBreakdown = (['Breakfast', 'Lunch', 'Dinner', 'General'] as MealPeriod[]).map((meal) => {
    const m = mealRevenueMap[meal];
    return {
      meal,
      revenue: round2(m.revenue),
      expenses: round2(m.expenses),
      bills: m.bills,
      guests: m.guests,
      sharePct: netSales > 0 ? round2((m.revenue / netSales) * 100) : 0,
    };
  });

  const expenseCategoryBreakdown = Array.from(expCategoryMap.entries())
    .map(([category, amount]) => ({
      category,
      amount: round2(amount),
      sharePct: totalDirectExpenses > 0 ? round2((amount / totalDirectExpenses) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const topSellingItems = Array.from(itemTotals.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 8);

  return {
    startDate: startDateISO,
    endDate: endDateISO,
    grossSales: round2(grossSales),
    refundsAndVoids: round2(Math.max(0, grossSales - netSales)),
    netSales: round2(netSales),
    gstCollected: round2(gstCollected),
    foodExpenses: round2(foodExpenses),
    operatingExpenses: round2(operatingExpenses),
    totalDirectExpenses,
    proRatedSalaryExpense,
    operatingProfit,
    netProfitAfterPayroll,
    profitMarginPct,
    foodCostPct,
    totalBills: billsInRange.length,
    completedBills,
    cancelledBills,
    refundedBills,
    totalGuests,
    avgRevenuePerGuest,
    tableRevenue: round2(tableRevenue),
    roomServiceRevenue: round2(roomServiceRevenue),
    mealBreakdown,
    expenseCategoryBreakdown,
    dailySeries,
    topSellingItems,
  };
}

export function buildSevenDayForecast(db: AppDatabase, todayISO = toISODate()): ForecastDay[] {
  const historyStart = addDaysISO(todayISO, -13);
  const analytics = computePeriodFinancials(db, historyStart, todayISO, false);
  const activeDays = analytics.dailySeries.filter((d) => d.sales > 0);

  const avgDailySales =
    activeDays.length > 0
      ? activeDays.reduce((s, d) => s + d.sales, 0) / activeDays.length
      : 32000;
  const avgDailyGuests =
    activeDays.length > 0
      ? activeDays.reduce((s, d) => s + d.guests, 0) / activeDays.length
      : 68;
  const foodRatio = analytics.netSales > 0 ? analytics.foodExpenses / analytics.netSales : 0.34;
  const opExRatio = analytics.netSales > 0 ? analytics.operatingExpenses / analytics.netSales : 0.14;

  // Deterministic day-of-week hospitality multiplier (Fri/Sat/Sun higher dining occupancy)
  const dayMultipliers: Record<number, { mult: number; note: string }> = {
    0: { mult: 1.14, note: 'Weekend family & brunch traffic' },
    1: { mult: 0.88, note: 'Standard corporate check-in day' },
    2: { mult: 0.94, note: 'Mid-week business occupancy' },
    3: { mult: 0.98, note: 'Steady corporate lunch & dinner' },
    4: { mult: 1.04, note: 'Peak mid-week room service demand' },
    5: { mult: 1.18, note: 'Friday evening dining surge' },
    6: { mult: 1.24, note: 'Saturday full-house leisure & dining' },
  };

  const forecast: ForecastDay[] = [];
  for (let i = 1; i <= 7; i += 1) {
    const targetISO = addDaysISO(todayISO, i);
    const [y, m, d] = targetISO.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const dow = dt.getDay();
    const profile = dayMultipliers[dow] || { mult: 1, note: 'Baseline demand' };

    const estimatedGuests = Math.max(12, Math.round(avgDailyGuests * profile.mult));
    const expectedSales = round2(avgDailySales * profile.mult);
    const estimatedIngredientExpenses = round2(expectedSales * Math.min(0.45, Math.max(0.24, foodRatio)));
    const estimatedOperatingExpenses = round2(expectedSales * Math.min(0.25, Math.max(0.08, opExRatio)));
    const estimatedTotalExpenses = round2(estimatedIngredientExpenses + estimatedOperatingExpenses);
    const expectedProfit = round2(expectedSales - estimatedTotalExpenses);

    forecast.push({
      date: targetISO,
      label: formatShortDate(targetISO),
      estimated_guests: estimatedGuests,
      expected_sales: expectedSales,
      estimated_ingredient_expenses: estimatedIngredientExpenses,
      estimated_operating_expenses: estimatedOperatingExpenses,
      estimated_total_expenses: estimatedTotalExpenses,
      expected_profit: expectedProfit,
      confidence_note: profile.note,
    });
  }

  return forecast;
}

export interface SupplierComparisonRow {
  quoteId: string;
  itemName: string;
  unit: string;
  supplierId: string;
  supplierName: string;
  quotedPrice: number;
  cheapestPrice: number;
  cheapestSupplierName: string;
  priceDifference: number;
  extraSpendPct: number;
  lastPurchasePrice: number;
  isCheapest: boolean;
  effectiveDate: string;
}

export function buildSupplierComparisonMatrix(db: AppDatabase): {
  rows: SupplierComparisonRow[];
  potentialMonthlySavings: number;
} {
  const supplierMap = new Map(db.suppliers.map((s) => [s.id, s.name]));
  const cheapestByItem = new Map<string, { minPrice: number; supplierName: string }>();

  for (const q of db.supplier_quotes) {
    const key = q.item_name.trim().toLowerCase();
    const sName = supplierMap.get(q.supplier_id) || 'Unknown Supplier';
    const existing = cheapestByItem.get(key);
    if (!existing || q.quoted_price < existing.minPrice) {
      cheapestByItem.set(key, { minPrice: q.quoted_price, supplierName: sName });
    }
  }

  let potentialMonthlySavings = 0;

  const rows: SupplierComparisonRow[] = db.supplier_quotes.map((q: SupplierQuote) => {
    const key = q.item_name.trim().toLowerCase();
    const cheapest = cheapestByItem.get(key) || {
      minPrice: q.quoted_price,
      supplierName: supplierMap.get(q.supplier_id) || 'Unknown',
    };
    const diff = round2(Math.max(0, q.quoted_price - cheapest.minPrice));
    const extraSpendPct = cheapest.minPrice > 0 ? round2((diff / cheapest.minPrice) * 100) : 0;
    const isCheapest = diff === 0;
    if (q.last_purchase_price > cheapest.minPrice) {
      potentialMonthlySavings += round2((q.last_purchase_price - cheapest.minPrice) * 10);
    }

    return {
      quoteId: q.id,
      itemName: q.item_name,
      unit: q.unit,
      supplierId: q.supplier_id,
      supplierName: supplierMap.get(q.supplier_id) || 'Unknown Supplier',
      quotedPrice: q.quoted_price,
      cheapestPrice: cheapest.minPrice,
      cheapestSupplierName: cheapest.supplierName,
      priceDifference: diff,
      extraSpendPct,
      lastPurchasePrice: q.last_purchase_price,
      isCheapest,
      effectiveDate: q.effective_date,
    };
  });

  rows.sort((a, b) => a.itemName.localeCompare(b.itemName) || a.quotedPrice - b.quotedPrice);

  return {
    rows,
    potentialMonthlySavings: round2(potentialMonthlySavings),
  };
}

export function getMonthSalaryOverview(
  db: AppDatabase,
  monthKey = toMonthKey()
): {
  employee: Employee;
  presentDays: number;
  halfDays: number;
  absentDays: number;
  deductionAmount: number;
  bonusAmount: number;
  earnedSalary: number;
  isLocked: boolean;
  lockedAt: string | null;
}[] {
  return db.employees.map((employee) => {
    const saved = db.salaries.find(
      (s) => s.employee_id === employee.id && s.month_key === monthKey
    );
    const att = summarizeEmployeeAttendanceForMonth(employee.id, monthKey, db.attendance);
    if (saved) {
      return {
        employee,
        presentDays: saved.present_days,
        halfDays: saved.half_days,
        absentDays: saved.absent_days,
        deductionAmount: saved.deduction_amount,
        bonusAmount: saved.bonus_amount,
        earnedSalary: saved.earned_salary,
        isLocked: saved.is_locked,
        lockedAt: saved.locked_at,
      };
    }
    const calc = calculateMonthlySalary(
      employee.base_monthly_salary,
      att.presentDays,
      att.halfDays,
      att.absentDays,
      26,
      0
    );
    return {
      employee,
      presentDays: att.presentDays,
      halfDays: att.halfDays,
      absentDays: att.absentDays,
      deductionAmount: calc.deductionAmount,
      bonusAmount: 0,
      earnedSalary: calc.earnedSalary,
      isLocked: false,
      lockedAt: null,
    };
  });
}
