import type { Expense } from '../../types/domain';
import { apiRequest, unwrapList } from './apiClient';

export const expensesApi = {
  getExpenses: async (): Promise<Expense[]> => {
    const res = await apiRequest<Expense[] | { results: Expense[] }>('/expenses/?page_size=250');
    return unwrapList(res);
  },
  createExpense: (
    payload: Omit<Expense, 'id' | 'total_amount' | 'created_by_role' | 'created_at' | 'updated_at'>
  ) =>
    apiRequest<Expense>('/expenses/', {
      method: 'POST',
      body: payload,
    }),
  updateExpense: (
    expenseId: string,
    payload: Omit<Expense, 'id' | 'total_amount' | 'created_by_role' | 'created_at' | 'updated_at'>
  ) =>
    apiRequest<Expense>(`/expenses/${encodeURIComponent(expenseId)}/`, {
      method: 'PATCH',
      body: payload,
    }),
  deleteExpense: (expenseId: string) =>
    apiRequest<void>(`/expenses/${encodeURIComponent(expenseId)}/`, {
      method: 'DELETE',
    }),
};
