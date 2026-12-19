import React, { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CalendarClock,
  IndianRupee,
  Info,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useHotel } from '../../context/HotelContext';
import { buildSevenDayForecast, computePeriodFinancials } from '../../lib/financeEngine';
import { addDaysISO, formatDisplayDate, formatINR, toISODate } from '../../lib/formatters';
import { forecastApi } from '../../services/api/forecastApi';
import type { ForecastDay } from '../../types/domain';
import { ChartCard, StatCard } from '../common/CommonWidgets';
import { BlurText } from '../reactbits/BlurText';

export function ForecastModule() {
  const { db } = useHotel();
  const todayISO = toISODate();
  const [apiForecast, setApiForecast] = useState<ForecastDay[] | null>(null);
  const [confidenceStatus, setConfidenceStatus] = useState<string>('historical_baseline');
  const [activeDaysCount, setActiveDaysCount] = useState<number>(0);

  useEffect(() => {
    let mounted = true;
    forecastApi
      .getSevenDayForecast()
      .then((res) => {
        if (!mounted) return;
        setApiForecast(res.days);
        setConfidenceStatus(res.confidence_status);
        setActiveDaysCount(res.historical_active_days);
      })
      .catch(() => {
        // Keep preview calculation if backend forecast call fails
      });
    return () => {
      mounted = false;
    };
  }, [db.bills.length, db.expenses.length]);

  const forecast = useMemo(
    () => apiForecast ?? buildSevenDayForecast(db, todayISO),
    [apiForecast, db, todayISO]
  );
  const trailingHistory = useMemo(
    () => computePeriodFinancials(db, addDaysISO(todayISO, -6), todayISO, false),
    [db, todayISO]
  );

  const tomorrow = forecast[0];
  const weekSalesTotal = forecast.reduce((s, d) => s + d.expected_sales, 0);
  const weekProfitTotal = forecast.reduce((s, d) => s + d.expected_profit, 0);
  const weekGuestsTotal = forecast.reduce((s, d) => s + d.estimated_guests, 0);

  // Unified timeline: last 7 actual days + next 7 projected days
  const combinedTimeline = useMemo(() => {
    const actualPts = trailingHistory.dailySeries.map((d) => ({
      label: d.label,
      actualSales: d.sales,
      forecastSales: null as number | null,
      forecastProfit: null as number | null,
    }));
    const forecastPts = forecast.map((f) => ({
      label: f.label,
      actualSales: null as number | null,
      forecastSales: f.expected_sales,
      forecastProfit: f.expected_profit,
    }));
    return [...actualPts, ...forecastPts];
  }, [trailingHistory.dailySeries, forecast]);

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-[#DCE7E3] flex flex-wrap items-end justify-between gap-4">
        <div>
          <BlurText
            as="h2"
            text="7-Day Business & Demand Forecast"
            delay={25}
            blur={4}
            distance={8}
            trigger="load"
            className="font-display text-xl sm:text-2xl font-bold text-[#172B3A]"
          />
          <p className="text-[13px] font-normal text-[#7B8790] mt-1">
            Projections derived from your 14-day historical sales, guest volume, and food-cost ratios.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#263746]">
          <Info className="w-3.5 h-3.5 text-[#168C78]" />
          <span>
            {confidenceStatus === 'low_confidence_baseline'
              ? `Low-confidence baseline (${activeDaysCount} active historical days)`
              : `Django Forecast API (${activeDaysCount} active historical days)`}
          </span>
        </div>
      </div>

      {/* Tomorrow's Snapshot KPIs */}
      <div>
        <h3 className="font-display text-sm font-bold text-[#172B3A] mb-3">
          Tomorrow&apos;s Projection ({formatDisplayDate(tomorrow.date)})
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <StatCard
            variant="hero"
            title="Expected Sales"
            value={formatINR(tomorrow.expected_sales)}
            animatedValue={tomorrow.expected_sales}
            formatValue={(n) => formatINR(n)}
            subtitle="Projected dining + room service"
            icon={IndianRupee}
            tone="teal"
          />
          <StatCard
            title="Estimated Guests"
            value={String(tomorrow.estimated_guests)}
            animatedValue={tomorrow.estimated_guests}
            subtitle={tomorrow.confidence_note}
            icon={Users}
            tone="teal"
          />
          <StatCard
            title="Est. Ingredient Cost"
            value={formatINR(tomorrow.estimated_ingredient_expenses)}
            animatedValue={tomorrow.estimated_ingredient_expenses}
            formatValue={(n) => formatINR(n)}
            subtitle="Based on trailing food cost %"
            icon={Wallet}
            tone="warning"
          />
          <StatCard
            title="Est. Operating Cost"
            value={formatINR(tomorrow.estimated_operating_expenses)}
            animatedValue={tomorrow.estimated_operating_expenses}
            formatValue={(n) => formatINR(n)}
            subtitle="Utilities, packaging & misc"
            icon={CalendarClock}
            tone="neutral"
          />
          <StatCard
            title="Expected Profit"
            value={formatINR(tomorrow.expected_profit)}
            animatedValue={tomorrow.expected_profit}
            formatValue={(n) => formatINR(n)}
            subtitle={`7-day sum: ${formatINR(weekProfitTotal)}`}
            icon={TrendingUp}
            tone="success"
          />
        </div>
      </div>

      {/* Combined Trend Chart */}
      <ChartCard
        title="Historical Performance vs 7-Day Revenue Forecast"
        subtitle={`Trailing 7-day actuals followed by projected 7-day sales (${weekGuestsTotal} est. guests)`}
        metricValue={formatINR(weekSalesTotal)}
        metricLabel="7-Day Forecast Sales"
      >
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={combinedTimeline}>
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
                dataKey="actualSales"
                name="Actual Net Sales"
                stroke="#172B3A"
                strokeWidth={2.5}
                connectNulls={false}
                dot={{ r: 3 }}
              />
              <Line
                type="monotone"
                dataKey="forecastSales"
                name="Forecasted Sales"
                stroke="#168C78"
                strokeWidth={2.5}
                strokeDasharray="5 5"
                connectNulls={false}
                dot={{ r: 3 }}
              />
              <Line
                type="monotone"
                dataKey="forecastProfit"
                name="Forecasted Profit"
                stroke="#21976F"
                strokeWidth={2}
                strokeDasharray="3 3"
                connectNulls={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* 7-Day Forecast Table */}
      <div className="bg-white border border-[#DCE7E3] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DCE7E3]">
          <h3 className="font-display text-base font-bold text-[#172B3A]">
            Seven-Day Forecast Schedule
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#F5F7F6] border-b border-[#DCE7E3] text-[12px] text-[#263746] font-semibold tracking-wide">
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Estimated Guests</th>
                <th className="px-4 py-3 text-right">Expected Sales</th>
                <th className="px-4 py-3 text-right">Estimated Expenses</th>
                <th className="px-4 py-3 text-right">Expected Profit</th>
                <th className="px-4 py-3">Operational Outlook</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE7E3]/70">
              {forecast.map((day) => (
                <tr key={day.date} className="h-12 hover:bg-[#F5F7F6]/60">
                  <td className="px-4 py-3 font-mono font-semibold text-[#172B3A]">
                    {formatDisplayDate(day.date)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-medium tabular-nums">
                    {day.estimated_guests}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-[#172B3A]">
                    {formatINR(day.expected_sales)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-medium tabular-nums text-[#E16D65]">
                    {formatINR(day.estimated_total_expenses)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-[#21976F]">
                    {formatINR(day.expected_profit)}
                  </td>
                  <td className="px-4 py-3 font-normal text-[#7B8790]">{day.confidence_note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
