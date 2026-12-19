import { apiRequest } from './apiClient';

export const reportsApi = {
  getDashboard: (preset = 'today') =>
    apiRequest<{ analytics: unknown; recent_bills: unknown[]; recent_expenses: unknown[] }>(
      `/analytics/dashboard/?preset=${encodeURIComponent(preset)}`
    ),
  getOverview: (preset = 'last_30_days', includeSalary = true) =>
    apiRequest<unknown>(
      `/analytics/overview/?preset=${encodeURIComponent(preset)}&include_salary=${includeSalary}`
    ),
  getProfitLoss: (startDate: string, endDate: string) =>
    apiRequest<unknown>(
      `/reports/profit-loss/?start_date=${encodeURIComponent(startDate)}&end_date=${encodeURIComponent(endDate)}`
    ),
};
