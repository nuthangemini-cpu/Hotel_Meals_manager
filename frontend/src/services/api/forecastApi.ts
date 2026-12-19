import type { ForecastDay } from '../../types/domain';
import { apiRequest } from './apiClient';

export const forecastApi = {
  getSevenDayForecast: () =>
    apiRequest<{
      confidence_status: string;
      historical_active_days: number;
      days: ForecastDay[];
    }>('/forecast/seven-day/'),
};
