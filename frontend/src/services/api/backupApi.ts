import type { BackupBundle } from '../../types/domain';
import { apiRequest } from './apiClient';

export const backupApi = {
  exportBackup: () =>
    apiRequest<BackupBundle>('/backups/', {
      method: 'POST',
    }),
  restoreBackup: (bundle: BackupBundle, confirm = true) =>
    apiRequest<{ restored: boolean; record_counts: Record<string, number> }>('/backups/restore/', {
      method: 'POST',
      body: { confirm, bundle },
    }),
};
