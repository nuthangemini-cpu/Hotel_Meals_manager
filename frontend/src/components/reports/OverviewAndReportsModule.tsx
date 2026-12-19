import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Download,
  FileSpreadsheet,
  IndianRupee,
  Percent,
  Printer,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useHotel } from '../../context/HotelContext';
import { computePeriodFinancials } from '../../lib/financeEngine';
import {
  addDaysISO,
  exportToCSV,
  formatDisplayDate,
  formatINR,
  formatPercent,
  toISODate,
} from '../../lib/formatters';
import {
  ChartCard,
  DateRangePicker,
  type DateRangePreset,
  StatCard,
} from '../common/CommonWidgets';
import { BlurText } from '../reactbits/BlurText';
import { Button } from '../ui/Primitives';

function getBounds(
  preset: DateRangePreset,
  customStart: string,
  customEnd: string,
  todayISO: string
): { start: string; end: string } {
  switch (preset) {
    case 'today':
      return { start: todayISO, end: todayISO };
    case 'yesterday': {
      const y = addDaysISO(todayISO, -1);
      return { start: y, end: y };
    }
    case 'last_7':
      return { start: addDaysISO(todayISO, -6), end: todayISO };
    case 'last_14':
      return { start: addDaysISO(todayISO, -13), end: todayISO };
    case 'last_30':
      return { start: addDaysISO(todayISO, -29), end: todayISO };
    case 'this_month':
      return { start: `${todayISO.slice(0, 7)}-01`, end: todayISO };
    case 'custom':
      return { start: customStart || addDaysISO(todayISO, -29), end: customEnd || todayISO };
  }
}

export function OverviewAndReportsModule({ mode }: { mode: 'overview' | 'reports' }) {
  const { db, notify } = useHotel();
  const todayISO = toISODate();

  const [preset, setPreset] = useState<DateRangePreset>(mode === 'overview' ? 'last_14' : 'last_30');
  const [customStart, setCustomStart] = useState(addDaysISO(todayISO, -29));
  const [customEnd, setCustomEnd] = useState(todayISO);

  const bounds = getBounds(preset, customStart, customEnd, todayISO);

  // Compute selected period including pro-rated salary expenses
  const report = useMemo(
    () => computePeriodFinancials(db, bounds.start, bounds.end, true),
    [db, bounds.start, bounds.end]
  );

  // Cadence Rollups (Daily, Weekly, Monthly, Yearly) computed from the same ledger
  const cadenceSummary = useMemo(() => {
    const daily = computePeriodFinancials(db, todayISO, todayISO, true);
    const weekly = computePeriodFinancials(db, addDaysISO(todayISO, -6), todayISO, true);
    const monthly = computePeriodFinancials(db, `${todayISO.slice(0, 7)}-01`, todayISO, true);
    const yearly = computePeriodFinancials(db, `${todayISO.slice(0, 4)}-01-01`, todayISO, true);
    return [
      { label: 'Daily (Today)', data: daily },
      { label: 'Weekly (7 Days)', data: weekly },
      { label: 'Monthly (MTD)', data: monthly },
      { label: 'Yearly (YTD)', data: yearly },
    ];
  }, [db, todayISO]);

  const handleExportCSV = (formatLabel: 'CSV' | 'Excel') => {
    exportToCSV(
      `hotel-financial-report-${bounds.start}-to-${bounds.end}.csv`,
      ['Metric', 'Value'],
      [
        ['Hotel', db.settings.hotel_name],
        ['Period', `${bounds.start} to ${bounds.end}`],
        ['Gross Sales (INR)', report.grossSales],
        ['Refunds & Cancellations (INR)', report.refundsAndVoids],
        ['Net Sales (INR)', report.netSales],
        ['GST Collected (INR)', report.gstCollected],
        ['Food & Ingredient Costs (INR)', report.foodExpenses],
        ['Other Operating Expenses (INR)', report.operatingExpenses],
        ['Pro-Rated Salary Expense (INR)', report.proRatedSalaryExpense],
        ['Net Profit After Payroll (INR)', report.netProfitAfterPayroll],
        ['Profit Margin (%)', report.profitMarginPct],
        ['Total Bills', report.totalBills],
        ['Total Guests', report.totalGuests],
        ['Average Revenue per Guest (INR)', report.avgRevenuePerGuest],
      ]
    );
    notify({
      type: 'success',
      title: `${formatLabel} report exported`,
      description: `Downloaded ledger summary for ${bounds.start} to ${bounds.end}.`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Unboxed Editorial Filter & Export Header */}
      <div className="pb-4 border-b border-[#DCE7E3] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <BlurText
            as="h2"
            text={mode === 'overview' ? 'Financial Overview & Margin Control' : 'Financial Reports & P&L Statement'}
            delay={25}
            blur={4}
            distance={8}
            trigger="load"
            className="font-display text-xl sm:text-2xl font-bold text-[#172B3A]"
          />
          <p className="text-[13px] font-normal text-[#7B8790] mt-1">
            Period:{' '}
            <span className="font-medium text-[#263746]">
              {formatDisplayDate(bounds.start)} to {formatDisplayDate(bounds.end)}
            </span>{' '}
            · Includes pro-rated payroll &amp; refund adjustments
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 no-print">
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
          <Button size="sm" variant="outline" onClick={() => handleExportCSV('CSV')}>
            <Download className="w-3.5 h-3.5" />
            CSV
          </Button>
          <Button size="sm" variant="outline" onClick={() => handleExportCSV('Excel')}>
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel
          </Button>
          <Button size="sm" onClick={() => window.print()}>
            <Printer className="w-3.5 h-3.5" />
            PDF / Print
          </Button>
        </div>
      </div>

      {/* Primary Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          variant="hero"
          title="Net Sales (After Refunds)"
          value={formatINR(report.netSales)}
          animatedValue={report.netSales}
          formatValue={(n) => formatINR(n)}
          subtitle={`Gross ${formatINR(report.grossSales)} · GST ${formatINR(report.gstCollected)}`}
          icon={IndianRupee}
          tone="teal"
        />
        <StatCard
          title="Total Expenses + Payroll"
          value={formatINR(report.totalDirectExpenses + report.proRatedSalaryExpense)}
          animatedValue={report.totalDirectExpenses + report.proRatedSalaryExpense}
          formatValue={(n) => formatINR(n)}
          subtitle={`Food ${formatINR(report.foodExpenses)} · OpEx ${formatINR(report.operatingExpenses)} · Pay ${formatINR(report.proRatedSalaryExpense)}`}
          icon={Wallet}
          tone="warning"
        />
        <StatCard
          title="Net Profit (After Payroll)"
          value={formatINR(report.netProfitAfterPayroll)}
          animatedValue={report.netProfitAfterPayroll}
          formatValue={(n) => formatINR(n)}
          subtitle={`Profit Margin ${formatPercent(report.profitMarginPct)}`}
          icon={TrendingUp}
          tone={report.netProfitAfterPayroll >= 0 ? 'success' : 'danger'}
        />
        <StatCard
          title="Avg Revenue / Guest"
          value={formatINR(report.avgRevenuePerGuest)}
          animatedValue={report.avgRevenuePerGuest}
          formatValue={(n) => formatINR(n)}
          subtitle={`${report.totalGuests} guests across ${report.completedBills} settled bills`}
          icon={Users}
          tone="neutral"
        />
      </div>

      {/* Cadence Comparison Table (Daily / Weekly / Monthly / Yearly) */}
      <div className="bg-white border border-[#DCE7E3] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DCE7E3] flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-[#172B3A]">
              Daily, Weekly, Monthly &amp; Yearly Performance Rollup
            </h3>
            <p className="text-xs font-normal text-[#7B8790] mt-0.5">
              Consistent ledger calculations across all operational timeframes
            </p>
          </div>
          <Percent className="w-4 h-4 text-[#168C78]" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#F5F7F6] border-b border-[#DCE7E3] text-[12px] text-[#263746] font-semibold tracking-wide">
                <th className="px-4 py-3">Timeframe</th>
                <th className="px-4 py-3 text-right">Net Sales</th>
                <th className="px-4 py-3 text-right">Food Costs</th>
                <th className="px-4 py-3 text-right">Other OpEx</th>
                <th className="px-4 py-3 text-right">Salary Exp.</th>
                <th className="px-4 py-3 text-right">Net Profit</th>
                <th className="px-4 py-3 text-right">Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE7E3]/70 font-mono tabular-nums">
              {cadenceSummary.map((row) => (
                <tr key={row.label} className="h-12 hover:bg-[#F5F7F6]/60">
                  <td className="px-4 py-3 font-sans font-semibold text-[#172B3A]">
                    {row.label}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-[#172B3A]">
                    {formatINR(row.data.netSales)}
                  </td>
                  <td className="px-4 py-3 text-right font-normal text-[#263746]">
                    {formatINR(row.data.foodExpenses)}
                  </td>
                  <td className="px-4 py-3 text-right font-normal text-[#263746]">
                    {formatINR(row.data.operatingExpenses)}
                  </td>
                  <td className="px-4 py-3 text-right font-normal text-[#7B8790]">
                    {formatINR(row.data.proRatedSalaryExpense)}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-bold ${
                      row.data.netProfitAfterPayroll >= 0 ? 'text-[#21976F]' : 'text-[#E16D65]'
                    }`}
                  >
                    {formatINR(row.data.netProfitAfterPayroll)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-[#168C78]">
                    {formatPercent(row.data.profitMarginPct)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Charts & Meal-Wise Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <ChartCard
          title="Revenue vs Expenses by Day"
          subtitle="Selected reporting window"
          metricValue={formatINR(report.netSales)}
          metricLabel="Period Net Sales"
          className="lg:col-span-7"
        >
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.dailySeries}>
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
                <Bar dataKey="sales" name="Net Sales" fill="#168C78" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expenses" name="Direct Expenses" fill="#E16D65" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <div className="lg:col-span-5 bg-white border border-[#DCE7E3] rounded-xl p-5 space-y-4">
          <div className="pb-3 border-b border-[#DCE7E3]/60">
            <h3 className="font-display text-[15px] font-semibold text-[#172B3A]">
              Meal-Wise Financial Performance
            </h3>
            <p className="text-xs font-normal text-[#7B8790] mt-0.5">
              Breakfast, Lunch, Dinner &amp; General breakdown
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-[#DCE7E3] text-[12px] text-[#263746] tracking-wide">
                  <th className="py-2.5 font-semibold">Meal</th>
                  <th className="py-2.5 text-right font-semibold">Bills</th>
                  <th className="py-2.5 text-right font-semibold">Revenue</th>
                  <th className="py-2.5 text-right font-semibold">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE7E3]/70">
                {report.mealBreakdown.map((m) => (
                  <tr key={m.meal} className="h-12">
                    <td className="py-2.5 font-semibold text-[#172B3A]">
                      <span>{m.meal}</span>
                      <div className="h-1 w-20 bg-[#F5F7F6] rounded-full overflow-hidden mt-1">
                        <div
                          className="h-full bg-[#168C78] rounded-full"
                          style={{ width: `${Math.min(100, Math.max(4, m.sharePct))}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-2.5 text-right font-mono font-medium">{m.bills}</td>
                    <td className="py-2.5 text-right font-mono font-bold text-[#172B3A]">
                      {formatINR(m.revenue)}
                    </td>
                    <td className="py-2.5 text-right font-mono font-semibold text-[#168C78]">
                      {formatPercent(m.sharePct)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pt-3 border-t border-[#DCE7E3] space-y-2 text-[13px]">
            <div className="flex justify-between">
              <span className="font-normal text-[#7B8790]">Dine-In Table Revenue</span>
              <span className="font-mono font-bold text-[#172B3A]">
                {formatINR(report.tableRevenue)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="font-normal text-[#7B8790]">Room-Service Revenue</span>
              <span className="font-mono font-bold text-[#168C78]">
                {formatINR(report.roomServiceRevenue)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
