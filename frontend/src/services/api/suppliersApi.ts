import type { Supplier, SupplierQuote } from '../../types/domain';
import { apiRequest } from './apiClient';

export const suppliersApi = {
  getSuppliers: () => apiRequest<Supplier[]>('/suppliers/'),
  createSupplier: (payload: Omit<Supplier, 'id' | 'is_active' | 'created_at'>) =>
    apiRequest<Supplier>('/suppliers/', {
      method: 'POST',
      body: payload,
    }),
  getQuotes: () => apiRequest<SupplierQuote[]>('/suppliers/quotes/'),
  upsertQuote: (payload: Omit<SupplierQuote, 'id'>) =>
    apiRequest<SupplierQuote>('/suppliers/quotes/', {
      method: 'POST',
      body: payload,
    }),
  getComparison: () =>
    apiRequest<{ rows: unknown[]; potentialMonthlySavings: number }>('/suppliers/comparison/'),
};
