import type { UserRole } from '../../types/domain';
import { apiRequest, ensureCsrfCookie } from './apiClient';

export interface AuthUserResponse {
  user: {
    id: number;
    username: string;
    role: UserRole;
    display_name: string;
    pin_configured: boolean;
    is_active: boolean;
  };
  is_locked: boolean;
}

export const authApi = {
  getCsrf: () => ensureCsrfCookie(),
  me: () => apiRequest<AuthUserResponse>('/auth/me/'),
  login: (role: UserRole, pin: string, username?: string) =>
    apiRequest<AuthUserResponse>('/auth/login/', {
      method: 'POST',
      body: { role, pin, ...(username?.trim() ? { username: username.trim() } : {}) },
    }),
  logout: (reason: 'manual' | 'timeout' = 'manual') =>
    apiRequest<{ detail: string }>('/auth/logout/', {
      method: 'POST',
      body: { reason },
    }),
  setupPins: (ownerPin: string, staffPin: string) =>
    apiRequest<{ detail: string }>('/auth/setup-pin/', {
      method: 'POST',
      body: { owner_pin: ownerPin, staff_pin: staffPin },
    }),
  changePin: (targetRole: UserRole, newPin: string) =>
    apiRequest<{ detail: string }>('/auth/change-pin/', {
      method: 'POST',
      body: { target_role: targetRole, new_pin: newPin },
    }),
  lockSession: (reason: 'manual' | 'timeout' = 'manual') =>
    apiRequest<{ is_locked: boolean }>('/auth/lock-session/', {
      method: 'POST',
      body: { reason },
    }),
  unlockSession: (pin: string) =>
    apiRequest<AuthUserResponse>('/auth/unlock-session/', {
      method: 'POST',
      body: { pin },
    }),
};
