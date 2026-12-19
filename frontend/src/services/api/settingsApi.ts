import type { HotelSettings, MenuCategory, MenuItem } from '../../types/domain';
import { apiRequest } from './apiClient';

export const settingsApi = {
  getPublicHotelInfo: () =>
    apiRequest<{
      id: number;
      hotel_name: string;
      tagline: string;
      pin_configured: boolean;
      session_timeout_minutes: number;
    }>('/hotel/'),
  getSettings: () => apiRequest<HotelSettings>('/hotel/settings/'),
  updateSettings: (payload: Partial<HotelSettings>) =>
    apiRequest<HotelSettings>('/hotel/settings/', {
      method: 'PATCH',
      body: payload,
    }),
  getMenuCategories: () => apiRequest<MenuCategory[]>('/menu/categories/'),
  getMenuItems: () => apiRequest<MenuItem[]>('/menu/items/'),
  upsertMenuItem: (payload: Omit<MenuItem, 'id'> & { id?: string }) =>
    payload.id
      ? apiRequest<MenuItem>(`/menu/items/${encodeURIComponent(payload.id)}/`, {
          method: 'PATCH',
          body: payload,
        })
      : apiRequest<MenuItem>('/menu/items/', {
          method: 'POST',
          body: payload,
        }),
  deleteMenuItem: (menuItemId: string) =>
    apiRequest<void>(`/menu/items/${encodeURIComponent(menuItemId)}/`, {
      method: 'DELETE',
    }),
};
