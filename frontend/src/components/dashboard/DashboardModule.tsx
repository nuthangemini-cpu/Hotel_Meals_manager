import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  BedDouble,
  CalendarClock,
  ClipboardCheck,
  FileSpreadsheet,
  IndianRupee,
  Percent,
  Plus,
  Receipt,
  TrendingUp,
  Users,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import { useHotel } from '../../context/HotelContext';
import {
  buildSevenDayForecast,
  buildSupplierComparisonMatrix,
  computePeriodFinancials,
} from '../../lib/financeEngine';
import { addDaysISO, formatDisplayDate, formatINR, formatPercent, toISODate } from '../../lib/formatters';
import { BlurText } from '../reactbits/BlurText';
import CountUp from '../reactbits/CountUp';
import { SpotlightCard } from '../reactbits/SpotlightCard';
import {
  ChartCard,
  DateRangePicker,
  type DateRangePreset,
  StatCard,
  StatusBadge,
} from '../common/CommonWidgets';
import { Button } from '../ui/Primitives';

const CHART_COLORS = ['#168C78', '#172B3A', '#E9A23B', '#21976F', '#7B8790', '#E16D65'];

function resolvePresetDates(
  preset: DateRangePreset,
  customStart: string,
  customEnd: string,
  todayISO: string
): { start: string; end: string; prevStart: string; prevEnd: string; label: string } {
  if (preset === 'today') {
    const yest = addDaysISO(todayISO, -1);
    return { start: todayISO, end: todayISO, prevStart: yest, prevEnd: yest, label: "Today's" };
  }
  if (preset === 'yesterday') {
    const yest = addDaysISO(todayISO, -1);
    const dayBefore = addDaysISO(todayISO, -2);
    return { start: yest, end: yest, prevStart: dayBefore, prevEnd: dayBefore, label: "Yesterday's" };
  }
  if (preset === 'last_7') {
    return {
      start: addDaysISO(todayISO, -6),
      end: todayISO,
      prevStart: addDaysISO(todayISO, -13),
      prevEnd: addDaysISO(todayISO, -7),
      label: '7-Day',
    };
  }
  if (preset === 'last_14') {
    return {
      start: addDaysISO(todayISO, -13),
      end: todayISO,
      prevStart: addDaysISO(todayISO, -27),
      prevEnd: addDaysISO(todayISO, -14),
      label: '14-Day',
    };
  }
  if (preset === 'last_30') {
    return {
      start: addDaysISO(todayISO, -29),
      end: todayISO,
      prevStart: addDaysISO(todayISO, -59),
      prevEnd: addDaysISO(todayISO, -30),
      label: '30-Day',
    };
  }
  if (preset === 'this_month') {
    const monthStart = `${todayISO.slice(0, 7)}-01`;
    return {
      start: monthStart,
      end: todayISO,
      prevStart: addDaysISO(monthStart, -30),
      prevEnd: addDaysISO(monthStart, -1),
      label: 'This Month',
    };
  }
  return {
    start: customStart || addDaysISO(todayISO, -6),
    end: customEnd || todayISO,
    prevStart: addDaysISO(customStart || todayISO, -7),
    prevEnd: addDaysISO(customStart || todayISO, -1),
    label: 'Selected Period',
  };
}

function pctDeltaLabel(current: number, previous: number): {
  label: string;
  dir: 'up' | 'down' | 'flat';
} {
  if (previous <= 0 && current <= 0) return { label: '0.0% vs prev', dir: 'flat' };
  if (previous <= 0) return { label: '+100% vs prev', dir: 'up' };
  const pct = ((current - previous) / previous) * 100;
  const sign = pct > 0 ? '+' : '';
  return {
    label: `${sign}${pct.toFixed(1)}% vs prev`,
    dir: pct > 0.5 ? 'up' : pct < -0.5 ? 'down' : 'flat',
  };
}

function StaffDashboardView() {
  const { db, setActiveModule } = useHotel();
  const todayISO = toISODate();

  const todayStats = useMemo(
    () => computePeriodFinancials(db, todayISO, todayISO, false),
    [db, todayISO]
  );

  const todayBills = useMemo(
    () => db.bills.filter((b) => b.created_at.slice(0, 10) === todayISO).slice(0, 6),
    [db.bills, todayISO]
  );

  const unmarkedToday = useMemo(() => {
    const marked = new Set(db.attendance.filter((a) => a.date === todayISO).map((a) => a.employee_id));
    return db.employees.filter((e) => e.is_active && !marked.has(e.id)).length;
  }, [db.attendance, db.employees, todayISO]);

  return (
    <div className="space-y-6">
      {/* Staff Workspace Header (unboxed editorial strip) */}
      <div className="pb-4 border-b border-[#DCE7E3] flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#168C78]">
            Front Desk &amp; Dining Shift · {formatDisplayDate(todayISO)}
          </p>
          <BlurText
            as="h2"
            text={db.settings.hotel_name}
            delay={30}
            stepDuration={0.22}
            blur={4}
            distance={8}
            trigger="load"
            className="font-display text-2xl sm:text-[26px] font-bold text-[#172B3A] mt-0.5 leading-tight"
          />
          <p className="text-[13px] font-normal text-[#7B8790] mt-1">
            Table &amp; Room-Service POS workspace
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button onClick={() => setActiveModule('billing')}>
            <Receipt className="w-4 h-4" />
            Open POS Counter
          </Button>
          <Button variant="outline" onClick={() => setActiveModule('expenses')}>
            <Plus className="w-4 h-4" />
            Log Expense
          </Button>
          <Button variant="outline" onClick={() => setActiveModule('invoices')}>
            <FileSpreadsheet className="w-4 h-4" />
            Capture Invoice
          </Button>
        </div>
      </div>

      {/* Staff Operational KPIs (No Owner Profit or Salary Info) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Active Open Orders"
          value={String(db.active_orders.length)}
          animatedValue={db.active_orders.length}
          subtitle="Tables & rooms currently dining"
          icon={UtensilsCrossed}
          tone="teal"
          onClick={() => setActiveModule('billing')}
        />
        <StatCard
          title="Today's Bills Settled"
          value={String(todayStats.completedBills)}
          animatedValue={todayStats.completedBills}
          subtitle={`${todayStats.cancelledBills} cancelled · ${todayStats.refundedBills} refunded`}
          icon={Receipt}
          tone="success"
          onClick={() => setActiveModule('billing')}
        />
        <StatCard
          title="Today's Guests Served"
          value={String(todayStats.totalGuests)}
          animatedValue={todayStats.totalGuests}
          subtitle="Across dine-in & room service"
          icon={Users}
          tone="neutral"
        />
        <StatCard
          title="Staff Unmarked Today"
          value={String(unmarkedToday)}
          animatedValue={unmarkedToday}
          subtitle={unmarkedToday === 0 ? 'All attendance marked' : 'Pending attendance check-in'}
          icon={ClipboardCheck}
          tone={unmarkedToday > 0 ? 'warning' : 'success'}
          onClick={() => setActiveModule('staff')}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Open / Parked Table & Room Orders */}
        <div className="lg:col-span-5 bg-white border border-[#DCE7E3] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-sans text-[15px] font-semibold text-[#172B3A]">
                Open Table &amp; Room Orders
              </h3>
              <p className="text-xs font-normal text-[#7B8790] mt-0.5">
                Running tabs waiting for settlement
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => setActiveModule('billing')}>
              Manage POS
            </Button>
          </div>
          {db.active_orders.length === 0 ? (
            <p className="text-[13px] font-normal text-[#7B8790] py-8 text-center">
              No parked orders right now. Start a new order in Billing / POS.
            </p>
          ) : (
            <div className="divide-y divide-[#DCE7E3]">
              {db.active_orders.map((ord) => {
                const estSubtotal = ord.items.reduce((s, i) => s + i.unit_price * i.quantity, 0);
                return (
                  <div key={ord.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[13px] font-bold text-[#172B3A]">
                          {ord.location_code}
                        </span>
                        <StatusBadge
                          tone={ord.service_type === 'room_service' ? 'teal' : 'neutral'}
                          label={ord.service_type === 'room_service' ? 'Room Service' : 'Table'}
                        />
                      </div>
                      <p className="text-xs font-normal text-[#7B8790] mt-1">
                        {ord.guest_name} · {ord.guest_count} guests · {ord.items.length} items
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-sm font-bold text-[#172B3A] tabular-nums">
                        {formatINR(estSubtotal)}
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveModule('billing')}
                        className="text-xs font-semibold text-[#168C78] hover:underline cursor-pointer"
                      >
                        Resume &rarr;
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Today's Recent Bills */}
        <div className="lg:col-span-7 bg-white border border-[#DCE7E3] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-sans text-[15px] font-semibold text-[#172B3A]">Recent Bills Today</h3>
              <p className="text-xs font-normal text-[#7B8790] mt-0.5">
                Latest dining &amp; room-service settlements
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setActiveModule('billing')}>
              Full History <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DCE7E3] text-[12px] text-[#263746] tracking-wide">
                  <th className="py-2.5 pr-3 font-semibold">Bill #</th>
                  <th className="py-2.5 pr-3 font-semibold">Location</th>
                  <th className="py-2.5 pr-3 font-semibold">Meal</th>
                  <th className="py-2.5 pr-3 font-semibold">Payment</th>
                  <th className="py-2.5 font-semibold text-right">Net Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE7E3]/70 text-[13px]">
                {todayBills.map((bill) => (
                  <tr key={bill.id} className="h-11">
                    <td className="py-2.5 pr-3 font-mono font-semibold text-[#172B3A]">
                      {bill.bill_number}
                    </td>
                    <td className="py-2.5 pr-3 font-normal text-[#263746]">
                      {bill.location_code} · {bill.guest_name}
                    </td>
                    <td className="py-2.5 pr-3 font-normal text-[#7B8790]">{bill.meal_period}</td>
                    <td className="py-2.5 pr-3 font-medium text-[#263746]">{bill.payment_method}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums font-bold text-[#172B3A]">
                      {formatINR(bill.net_amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

export function DashboardModule() {
  const { db, role, setActiveModule } = useHotel();
  const todayISO = toISODate();

  const [preset, setPreset] = useState<DateRangePreset>('today');
  const [customStart, setCustomStart] = useState(addDaysISO(todayISO, -6));
  const [customEnd, setCustomEnd] = useState(todayISO);

  if (role === 'staff') {
    return <StaffDashboardView />;
  }

  const range = resolvePresetDates(preset, customStart, customEnd, todayISO);

  const currentStats = useMemo(
    () => computePeriodFinancials(db, range.start, range.end, false),
    [db, range.start, range.end]
  );

  const previousStats = useMemo(
    () => computePeriodFinancials(db, range.prevStart, range.prevEnd, false),
    [db, range.prevStart, range.prevEnd]
  );

  // For single-day presets (Today/Yesterday), show trailing 7-day trend in line charts so curves are informative
  const chartStats = useMemo(() => {
    if (preset === 'today' || preset === 'yesterday') {
      return computePeriodFinancials(db, addDaysISO(range.end, -6), range.end, false);
    }
    return currentStats;
  }, [db, preset, range.end, currentStats]);

  const forecastDays = useMemo(() => buildSevenDayForecast(db, todayISO), [db, todayISO]);
  const tomorrowForecast = forecastDays[0];
  const supplierMatrix = useMemo(() => buildSupplierComparisonMatrix(db), [db]);

  const salesDelta = pctDeltaLabel(currentStats.netSales, previousStats.netSales);
  const expDelta = pctDeltaLabel(currentStats.totalDirectExpenses, previousStats.totalDirectExpenses);
  const profitDelta = pctDeltaLabel(currentStats.operatingProfit, previousStats.operatingProfit);
  const billsDelta = pctDeltaLabel(currentStats.completedBills, previousStats.completedBills);
  const guestsDelta = pctDeltaLabel(currentStats.totalGuests, previousStats.totalGuests);

  const recentBills = db.bills.slice(0, 6);
  const recentExpenses = db.expenses.slice(0, 6);

  const topMeal = [...currentStats.mealBreakdown].sort((a, b) => b.revenue - a.revenue)[0];
  const topDishMax = Math.max(1, ...(currentStats.topSellingItems.slice(0, 5).map((i) => i.revenue)));

  return (
    <div className="space-y-6">
      {/* Top Executive Workspace Header (unboxed editorial layout) */}
      <div className="pb-4 border-b border-[#DCE7E3] flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#168C78]">
            Business Owner Workspace · {formatDisplayDate(todayISO)}
          </p>
          <BlurText
            as="h2"
            text={db.settings.hotel_name}
            delay={30}
            stepDuration={0.22}
            blur={4}
            distance={8}
            trigger="load"
            className="font-display text-2xl sm:text-[26px] font-bold text-[#172B3A] mt-0.5 leading-tight"
          />
          <p className="text-[13px] font-normal text-[#7B8790] mt-1">
            Derived from{' '}
            <span className="font-mono font-semibold text-[#263746]">{currentStats.totalBills}</span>{' '}
            bills &amp;{' '}
            <span className="font-mono font-semibold text-[#263746]">{db.expenses.length}</span>{' '}
            expenses · {formatDisplayDate(range.start)}
            {range.start !== range.end ? ` – ${formatDisplayDate(range.end)}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <DateRangePicker
            preset={preset}
            onPresetChange={setPreset}
            customStart={customStart}
            customEnd={customEnd}
            onCustomChange={(s, e) => {
              setCustomStart(s);
              setCustomEnd(e);
            }}
          />
          <Button size="sm" onClick={() => setActiveModule('billing')}>
            <Receipt className="w-3.5 h-3.5" />
            New Bill
          </Button>
          <Button size="sm" variant="outline" onClick={() => setActiveModule('expenses')}>
            <Wallet className="w-3.5 h-3.5" />
            Add Expense
          </Button>
        </div>
      </div>

      {/* 6 Financial KPI Cards (Bento Focal Hierarchy: Navy Hero for Net Sales) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          variant="hero"
          title={`${range.label} Sales (Net)`}
          value={formatINR(currentStats.netSales)}
          animatedValue={currentStats.netSales}
          formatValue={(n) => formatINR(n)}
          subtitle={`Gross ${formatINR(currentStats.grossSales)} · Refunds/Voids ${formatINR(currentStats.refundsAndVoids)}`}
          icon={IndianRupee}
          trendLabel={salesDelta.label}
          trendDirection={salesDelta.dir}
          tone="teal"
          onClick={() => setActiveModule('billing')}
        />
        <StatCard
          title={`${range.label} Expenses`}
          value={formatINR(currentStats.totalDirectExpenses)}
          animatedValue={currentStats.totalDirectExpenses}
          formatValue={(n) => formatINR(n)}
          subtitle={`Food ${formatINR(currentStats.foodExpenses)} · OpEx ${formatINR(currentStats.operatingExpenses)}`}
          icon={Wallet}
          trendLabel={expDelta.label}
          trendDirection={expDelta.dir === 'up' ? 'down' : expDelta.dir === 'down' ? 'up' : 'flat'}
          tone="warning"
          onClick={() => setActiveModule('expenses')}
        />
        <StatCard
          title={`${range.label} Profit`}
          value={formatINR(currentStats.operatingProfit)}
          animatedValue={currentStats.operatingProfit}
          formatValue={(n) => formatINR(n)}
          subtitle={`Margin ${formatPercent(currentStats.profitMarginPct)} · GST ${formatINR(currentStats.gstCollected)}`}
          icon={TrendingUp}
          trendLabel={profitDelta.label}
          trendDirection={profitDelta.dir}
          tone={currentStats.operatingProfit >= 0 ? 'success' : 'danger'}
          onClick={() => setActiveModule('overview')}
        />
        <StatCard
          title="Food Cost Percentage"
          value={formatPercent(currentStats.foodCostPct)}
          animatedValue={currentStats.foodCostPct}
          formatValue={(n) => formatPercent(n)}
          subtitle={
            currentStats.foodCostPct <= 36
              ? 'Healthy kitchen food-cost ratio'
              : 'Above 36% target — check suppliers'
          }
          icon={Percent}
          trendLabel="Target ≤ 36%"
          trendDirection={currentStats.foodCostPct <= 36 ? 'up' : 'down'}
          tone={currentStats.foodCostPct <= 36 ? 'success' : 'danger'}
          onClick={() => setActiveModule('suppliers')}
        />
        <StatCard
          title="Total Bills"
          value={String(currentStats.totalBills)}
          animatedValue={currentStats.totalBills}
          subtitle={`${currentStats.completedBills} settled · ${currentStats.cancelledBills} void · ${currentStats.refundedBills} refunded`}
          icon={Receipt}
          trendLabel={billsDelta.label}
          trendDirection={billsDelta.dir}
          tone="neutral"
          onClick={() => setActiveModule('billing')}
        />
        <StatCard
          title="Total Guests"
          value={String(currentStats.totalGuests)}
          animatedValue={currentStats.totalGuests}
          subtitle={`Avg ${formatINR(currentStats.avgRevenuePerGuest)} per guest`}
          icon={Users}
          trendLabel={guestsDelta.label}
          trendDirection={guestsDelta.dir}
          tone="teal"
          onClick={() => setActiveModule('reports')}
        />
      </div>

      {/* Charts Row 1: Sales vs Expenses & Profit Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <ChartCard
          title="Sales vs Expenses Trend"
          subtitle={
            preset === 'today' || preset === 'yesterday'
              ? 'Trailing 7-day operational cashflow (₹)'
              : 'Selected period daily comparison (₹)'
          }
          metricValue={formatINR(chartStats.netSales)}
          metricLabel="Window Net Sales"
          className="lg:col-span-7"
        >
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartStats.dailySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE7E3" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#7B8790' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#7B8790' }}
                  tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(value) => formatINR(Number(value ?? 0))}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #DCE7E3',
                    fontSize: '12px',
                    boxShadow: '0 8px 20px -12px rgba(23,43,58,0.2)',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  type="monotone"
                  dataKey="sales"
                  name="Net Sales"
                  stroke="#168C78"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#168C78' }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="expenses"
                  name="Expenses"
                  stroke="#E16D65"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#E16D65' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Profit Trend"
          subtitle="Daily operating profit (Net Sales minus Direct Expenses)"
          metricValue={formatINR(chartStats.operatingProfit)}
          metricLabel="Window Profit"
          className="lg:col-span-5"
        >
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartStats.dailySeries}>
                <defs>
                  <linearGradient id="profitFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#21976F" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#21976F" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE7E3" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#7B8790' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#7B8790' }}
                  tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(value) => formatINR(Number(value ?? 0))}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #DCE7E3',
                    fontSize: '12px',
                    boxShadow: '0 8px 20px -12px rgba(23,43,58,0.2)',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="profit"
                  name="Operating Profit"
                  stroke="#21976F"
                  strokeWidth={2.2}
                  fill="url(#profitFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Charts Row 2: Meal-Wise Revenue & Expense Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <ChartCard
          title="Meal-Wise Revenue Distribution"
          subtitle="Breakfast, Lunch, Dinner & General revenue split"
          metricValue={topMeal && topMeal.revenue > 0 ? topMeal.meal : '—'}
          metricLabel="Peak Service"
          className="lg:col-span-6"
        >
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={currentStats.mealBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE7E3" vertical={false} />
                <XAxis dataKey="meal" tick={{ fontSize: 12, fill: '#263746' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#7B8790' }}
                  tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(value) => formatINR(Number(value ?? 0))}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #DCE7E3',
                    fontSize: '12px',
                    boxShadow: '0 8px 20px -12px rgba(23,43,58,0.2)',
                  }}
                />
                <Bar dataKey="revenue" name="Revenue" fill="#168C78" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expenses" name="Direct Expenses" fill="#E9A23B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Expense Category Breakdown"
          subtitle="Spend distribution across ingredients, utilities & operations"
          metricValue={formatINR(currentStats.totalDirectExpenses)}
          metricLabel="Total Direct Spend"
          className="lg:col-span-6"
        >
          {currentStats.expenseCategoryBreakdown.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[#7B8790]">
              No expenses recorded in this date range.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center h-full">
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={currentStats.expenseCategoryBreakdown}
                      dataKey="amount"
                      nameKey="category"
                      innerRadius={48}
                      outerRadius={80}
                      paddingAngle={2}
                    >
                      {currentStats.expenseCategoryBreakdown.map((entry, idx) => (
                        <Cell key={entry.category} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => formatINR(Number(value ?? 0))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2.5">
                {currentStats.expenseCategoryBreakdown.map((item, idx) => (
                  <div key={item.category} className="flex items-center justify-between gap-2 text-[13px]">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                      />
                      <span className="font-normal text-[#263746] truncate">{item.category}</span>
                    </div>
                    <span className="font-mono tabular-nums font-bold text-[#172B3A] shrink-0">
                      {formatINR(item.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </ChartCard>
      </div>

      {/* Insights, Quick Actions & Tomorrow Forecast Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Business Performance Insights (Hairline-divided rows, zero nested card boxes) */}
        <div className="lg:col-span-5 bg-white border border-[#DCE7E3] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="pb-3 border-b border-[#DCE7E3]/70">
              <h3 className="font-display text-[15px] font-semibold text-[#172B3A]">
                Business Performance Insights
              </h3>
              <p className="text-xs font-normal text-[#7B8790] mt-0.5">
                Actionable highlights derived from live ledger records
              </p>
            </div>
            <div className="divide-y divide-[#DCE7E3]/70 text-[13px]">
              <div className="py-4 flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#DFF3ED] text-[#168C78] flex items-center justify-center shrink-0 mt-0.5">
                  <BedDouble className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-[#172B3A]">Channel Revenue Split</p>
                  <p className="text-xs font-normal text-[#7B8790] mt-1 leading-relaxed">
                    Table dining generated{' '}
                    <span className="font-mono font-bold text-[#172B3A]">
                      {formatINR(currentStats.tableRevenue)}
                    </span>{' '}
                    and Room Service contributed{' '}
                    <span className="font-mono font-bold text-[#168C78]">
                      {formatINR(currentStats.roomServiceRevenue)}
                    </span>
                    .
                  </p>
                </div>
              </div>
              <div className="py-4 flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#DFF3ED] text-[#21976F] flex items-center justify-center shrink-0 mt-0.5">
                  <Percent className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-[#172B3A]">Supplier Cost Savings</p>
                  <p className="text-xs font-normal text-[#7B8790] mt-1 leading-relaxed">
                    Consolidating quotes to cheapest verified suppliers can save approx.{' '}
                    <span className="font-mono font-bold text-[#21976F]">
                      {formatINR(supplierMatrix.potentialMonthlySavings)}
                    </span>{' '}
                    per purchasing cycle.
                  </p>
                </div>
              </div>
            </div>
          </div>
          <div className="pt-3 border-t border-[#DCE7E3] flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setActiveModule('reports')}>
              Financial Reports
            </Button>
            <Button size="sm" variant="outline" onClick={() => setActiveModule('audit')}>
              Audit Trail ({db.audit_logs.length})
            </Button>
          </div>
        </div>

        {/* Top-Selling Food Items with Proportional Revenue Bars */}
        <div className="lg:col-span-4 bg-white border border-[#DCE7E3] rounded-xl p-5">
          <div className="flex items-center justify-between pb-3 border-b border-[#DCE7E3]/70 mb-2">
            <div>
              <h3 className="font-display text-[15px] font-semibold text-[#172B3A]">
                Top-Selling Items
              </h3>
              <p className="text-xs font-normal text-[#7B8790] mt-0.5">
                Ranked by net revenue in period
              </p>
            </div>
          </div>
          {currentStats.topSellingItems.length === 0 ? (
            <p className="text-[13px] font-normal text-[#7B8790] py-8 text-center">
              No dish sales in this period.
            </p>
          ) : (
            <div className="divide-y divide-[#DCE7E3]/70">
              {currentStats.topSellingItems.slice(0, 5).map((item, idx) => {
                const barPct = Math.max(8, Math.round((item.revenue / topDishMax) * 100));
                return (
                  <div key={item.menuItemId} className="py-2.5 space-y-1.5 text-[13px]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-5 h-5 rounded-md bg-[#F5F7F6] text-[#172B3A] font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="font-medium text-[#263746] truncate">{item.name}</p>
                          <p className="text-[11px] text-[#7B8790] font-mono">{item.quantity} portions</p>
                        </div>
                      </div>
                      <span className="font-mono font-bold text-[#172B3A] tabular-nums shrink-0">
                        {formatINR(item.revenue)}
                      </span>
                    </div>
                    <div className="h-1 w-full bg-[#F5F7F6] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#168C78]/75 transition-all duration-300"
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Forecast Summary */}
        <SpotlightCard
          theme="dark"
          spotlightColor="#DFF3ED"
          intensity={0.14}
          borderGlow={0.55}
          spotlightSize={220}
          className="lg:col-span-3 text-white p-5 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-[#DFF3ED]">Tomorrow&apos;s Forecast</span>
              <CalendarClock className="w-4 h-4 text-[#DFF3ED]" />
            </div>
            <p className="text-xs font-normal text-white/70 mt-0.5">
              {formatDisplayDate(tomorrowForecast.date)}
            </p>
            <p className="font-mono text-2xl sm:text-[28px] font-bold text-white mt-3 tabular-nums leading-tight">
              <CountUp
                to={tomorrowForecast.expected_sales}
                duration={0.8}
                trigger="load"
                formatFn={(n) => formatINR(n)}
              />
            </p>
            <p className="text-xs font-normal text-white/75 mt-1.5">
              Est. <span className="font-mono font-semibold text-white">{tomorrowForecast.estimated_guests}</span> guests · {tomorrowForecast.confidence_note}
            </p>
            <div className="mt-4 pt-3 border-t border-white/15 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="font-normal text-white/75">Est. Ingredients</span>
                <span className="font-mono font-semibold tabular-nums">
                  {formatINR(tomorrowForecast.estimated_ingredient_expenses)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-normal text-white/75">Est. Profit</span>
                <span className="font-mono tabular-nums font-bold text-[#DFF3ED]">
                  <CountUp
                    to={tomorrowForecast.expected_profit}
                    duration={0.8}
                    trigger="load"
                    formatFn={(n) => formatINR(n)}
                  />
                </span>
              </div>
            </div>
          </div>
          <Button
            size="sm"
            variant="secondary"
            className="w-full mt-5"
            onClick={() => setActiveModule('forecast')}
          >
            View 7-Day Forecast
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </SpotlightCard>
      </div>

      {/* Bottom Tables: Recent Transactions & Recent Expenses */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-[#DCE7E3] rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-sans text-[15px] font-semibold text-[#172B3A]">Recent Transactions</h3>
            <Button variant="ghost" size="sm" onClick={() => setActiveModule('billing')}>
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DCE7E3] text-[12px] text-[#263746] tracking-wide">
                  <th className="py-2.5 pr-3 font-semibold">Bill #</th>
                  <th className="py-2.5 pr-3 font-semibold">Location</th>
                  <th className="py-2.5 pr-3 font-semibold">Status</th>
                  <th className="py-2.5 font-semibold text-right">Net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE7E3]/70 text-[13px]">
                {recentBills.map((b) => (
                  <tr key={b.id} className="h-11">
                    <td className="py-2.5 pr-3 font-mono font-semibold text-[#172B3A]">
                      {b.bill_number}
                    </td>
                    <td className="py-2.5 pr-3 font-normal text-[#263746]">
                      {b.location_code} · {b.service_type === 'room_service' ? 'Room' : 'Table'}
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge
                        tone={
                          b.status === 'completed'
                            ? 'success'
                            : b.status === 'cancelled'
                            ? 'danger'
                            : 'warning'
                        }
                        label={b.status.replace('_', ' ')}
                      />
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums font-bold text-[#172B3A]">
                      {formatINR(b.net_amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-[#DCE7E3] rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-sans text-[15px] font-semibold text-[#172B3A]">Recent Expenses</h3>
            <Button variant="ghost" size="sm" onClick={() => setActiveModule('expenses')}>
              Manage <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DCE7E3] text-[12px] text-[#263746] tracking-wide">
                  <th className="py-2.5 pr-3 font-semibold">Description</th>
                  <th className="py-2.5 pr-3 font-semibold">Category</th>
                  <th className="py-2.5 pr-3 font-semibold">Date</th>
                  <th className="py-2.5 font-semibold text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE7E3]/70 text-[13px]">
                {recentExpenses.map((e) => (
                  <tr key={e.id} className="h-11">
                    <td className="py-2.5 pr-3 text-[#172B3A] font-medium max-w-[180px] truncate">
                      {e.description}
                    </td>
                    <td className="py-2.5 pr-3 font-normal text-[#7B8790] truncate max-w-[120px]">
                      {e.category}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-xs text-[#7B8790]">
                      {formatDisplayDate(e.date)}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums font-bold text-[#172B3A]">
                      {formatINR(e.total_amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
