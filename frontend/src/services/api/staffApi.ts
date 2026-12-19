import type { AttendanceRecord, AttendanceStatus, Employee, SalaryRecord } from '../../types/domain';
import { apiRequest } from './apiClient';

export const staffApi = {
  getEmployees: () => apiRequest<Employee[]>('/staff/employees/'),
  createEmployee: (payload: Omit<Employee, 'id' | 'employee_code' | 'created_at'>) =>
    apiRequest<Employee>('/staff/employees/', {
      method: 'POST',
      body: payload,
    }),
  updateEmployee: (
    employeeId: string,
    payload: Partial<Omit<Employee, 'id' | 'employee_code' | 'created_at'>>
  ) =>
    apiRequest<Employee>(`/staff/employees/${encodeURIComponent(employeeId)}/`, {
      method: 'PATCH',
      body: payload,
    }),
  getAttendance: () => apiRequest<AttendanceRecord[]>('/staff/attendance/'),
  markAttendance: (employeeId: string, date: string, status: AttendanceStatus) =>
    apiRequest<AttendanceRecord>('/staff/attendance/', {
      method: 'POST',
      body: { employee_id: employeeId, date, status },
    }),
  getSalaries: () => apiRequest<SalaryRecord[]>('/staff/salaries/'),
  saveAndLockSalary: (payload: {
    employee_id: string;
    month_key: string;
    bonus_amount: number;
    working_days_in_month: number;
    notes?: string;
  }) =>
    apiRequest<SalaryRecord>('/staff/salaries/', {
      method: 'POST',
      body: payload,
    }),
  unlockSalary: (employeeId: string, monthKey: string, pin: string) =>
    apiRequest<SalaryRecord>('/staff/salaries/unlock/', {
      method: 'POST',
      body: { employee_id: employeeId, month_key: monthKey, pin },
    }),
};
