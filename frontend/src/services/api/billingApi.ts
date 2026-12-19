import type {
  ActiveOrder,
  ActiveOrderItem,
  Bill,
  DiningLocation,
  MealPeriod,
  PaymentMethod,
  ServiceType,
} from '../../types/domain';
import { apiRequest, unwrapList } from './apiClient';

export const billingApi = {
  getLocations: () => apiRequest<DiningLocation[]>('/dining/locations/'),
  getActiveOrders: () => apiRequest<ActiveOrder[]>('/dining/orders/'),
  upsertActiveOrder: (payload: {
    location_id: string;
    location_code: string;
    service_type: ServiceType;
    guest_name: string;
    guest_count: number;
    meal_period: MealPeriod;
    items: ActiveOrderItem[];
    discount_type: 'percent' | 'flat';
    discount_value: number;
  }) =>
    apiRequest<ActiveOrder | { cleared: boolean }>('/dining/orders/', {
      method: 'POST',
      body: payload,
    }),

  getBills: async (): Promise<Bill[]> => {
    const res = await apiRequest<Bill[] | { results: Bill[] }>('/billing/bills/?page_size=250');
    return unwrapList(res);
  },

  settleBill: (payload: {
    location_id?: string;
    service_type: ServiceType;
    location_code: string;
    guest_name: string;
    guest_count: number;
    meal_period: MealPeriod;
    items: ActiveOrderItem[];
    discount_type: 'percent' | 'flat';
    discount_value: number;
    payment_method: PaymentMethod;
    idempotency_key?: string;
  }) =>
    apiRequest<Bill>('/billing/bills/', {
      method: 'POST',
      body: payload,
    }),

  cancelBill: (billId: string, reason: string) =>
    apiRequest<Bill>(`/billing/bills/${encodeURIComponent(billId)}/cancel/`, {
      method: 'POST',
      body: { reason },
    }),

  refundBill: (
    billId: string,
    payload: { amount: number; reason: string; refund_method: PaymentMethod }
  ) =>
    apiRequest<Bill>(`/billing/bills/${encodeURIComponent(billId)}/refund/`, {
      method: 'POST',
      body: payload,
    }),
};
