import type { AuditLog } from '../../types/domain';
import { apiRequest, unwrapList } from './apiClient';

export const auditApi = {
  getAuditLogs: async (): Promise<AuditLog[]> => {
    const res = await apiRequest<AuditLog[] | { results: AuditLog[] }>('/audit-logs/?page_size=250');
    return unwrapList(res);
  },
};
