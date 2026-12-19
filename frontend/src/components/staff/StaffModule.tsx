import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CheckCircle2,
  Edit3,
  Lock,
  Plus,
  Printer,
  ShieldAlert,
  Unlock,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import { useHotel } from '../../context/HotelContext';
import { getMonthSalaryOverview } from '../../lib/financeEngine';
import {
  addDaysISO,
  formatDisplayDate,
  formatINR,
  toISODate,
  toMonthKey,
} from '../../lib/formatters';
import { employeeFormSchema } from '../../lib/schemas';
import type { AttendanceStatus, Employee } from '../../types/domain';
import { SearchBar, StatCard, StatusBadge } from '../common/CommonWidgets';
import CountUp from '../reactbits/CountUp';
import { SpotlightCard } from '../reactbits/SpotlightCard';
import {
  Button,
  FieldError,
  FormDialog,
  Input,
  Label,
  SegmentedTabs,
  cn,
} from '../ui/Primitives';

type EmployeeFormValues = {
  name: string;
  designation: string;
  phone: string;
  joining_date: string;
  base_monthly_salary: number;
  is_active: boolean;
};

export function StaffModule() {
  const {
    db,
    role,
    addEmployee,
    updateEmployee,
    toggleEmployeeActive,
    markAttendance,
    saveAndLockSalary,
    unlockSalaryWithOwnerPin,
  } = useHotel();

  const isOwner = role === 'owner';
  const todayISO = toISODate();
  const [tab, setTab] = useState<'employees' | 'attendance' | 'salaries'>('employees');
  const [search, setSearch] = useState('');

  // Attendance controls
  const [attendanceDate, setAttendanceDate] = useState(todayISO);

  // Salary controls (Owner Only)
  const [salaryMonthKey, setSalaryMonthKey] = useState(toMonthKey());
  const [unlockTargetEmp, setUnlockTargetEmp] = useState<Employee | null>(null);
  const [ownerPinInput, setOwnerPinInput] = useState('');
  const [pinError, setPinError] = useState<string | undefined>();
  const [salaryEditEmp, setSalaryEditEmp] = useState<Employee | null>(null);
  const [bonusInput, setBonusInput] = useState('0');
  const [workingDaysInput, setWorkingDaysInput] = useState('26');
  const [salaryNotes, setSalaryNotes] = useState('');
  const [slipEmployeeId, setSlipEmployeeId] = useState<string | null>(null);

  // Employee modal
  const [empModalOpen, setEmpModalOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState<Employee | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EmployeeFormValues>({
    resolver: zodResolver(employeeFormSchema) as never,
    defaultValues: {
      name: '',
      designation: '',
      phone: '',
      joining_date: todayISO,
      base_monthly_salary: 22000,
      is_active: true,
    },
  });

  const openAddEmp = () => {
    setEditingEmp(null);
    reset({
      name: '',
      designation: '',
      phone: '',
      joining_date: todayISO,
      base_monthly_salary: 22000,
      is_active: true,
    });
    setEmpModalOpen(true);
  };

  const openEditEmp = (emp: Employee) => {
    setEditingEmp(emp);
    reset({
      name: emp.name,
      designation: emp.designation,
      phone: emp.phone,
      joining_date: emp.joining_date,
      base_monthly_salary: emp.base_monthly_salary,
      is_active: emp.is_active,
    });
    setEmpModalOpen(true);
  };

  const onSaveEmployee = (vals: EmployeeFormValues) => {
    if (editingEmp) {
      updateEmployee(editingEmp.id, {
        name: vals.name,
        designation: vals.designation,
        phone: vals.phone,
        joining_date: vals.joining_date,
        base_monthly_salary: isOwner ? Number(vals.base_monthly_salary) : editingEmp.base_monthly_salary,
      });
    } else {
      addEmployee({
        name: vals.name,
        designation: vals.designation,
        phone: vals.phone,
        joining_date: vals.joining_date,
        base_monthly_salary: isOwner ? Number(vals.base_monthly_salary) : 20000,
        is_active: true,
      });
    }
    setEmpModalOpen(false);
  };

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.employees.filter(
      (e) =>
        !q ||
        e.name.toLowerCase().includes(q) ||
        e.designation.toLowerCase().includes(q) ||
        e.employee_code.toLowerCase().includes(q)
    );
  }, [db.employees, search]);

  const activeEmployees = useMemo(() => db.employees.filter((e) => e.is_active), [db.employees]);

  // Attendance summary for selected date
  const attendanceMapForDate = useMemo(() => {
    const m = new Map<string, AttendanceStatus>();
    db.attendance
      .filter((a) => a.date === attendanceDate)
      .forEach((a) => m.set(a.employee_id, a.status));
    return m;
  }, [db.attendance, attendanceDate]);

  const attendanceSummary = useMemo(() => {
    let present = 0;
    let halfDay = 0;
    let absent = 0;
    let unmarked = 0;
    activeEmployees.forEach((emp) => {
      const st = attendanceMapForDate.get(emp.id);
      if (st === 'present') present += 1;
      else if (st === 'half_day') halfDay += 1;
      else if (st === 'absent') absent += 1;
      else unmarked += 1;
    });
    return { present, halfDay, absent, unmarked };
  }, [activeEmployees, attendanceMapForDate]);

  // 7-day rolling attendance history columns
  const historyDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => addDaysISO(attendanceDate, i - 6));
  }, [attendanceDate]);

  // Salary overview (Owner only)
  const salaryRows = useMemo(
    () => (isOwner ? getMonthSalaryOverview(db, salaryMonthKey) : []),
    [db, salaryMonthKey, isOwner]
  );

  const totalPayrollEarned = salaryRows.reduce((s, r) => s + r.earnedSalary, 0);
  const lockedCount = salaryRows.filter((r) => r.isLocked).length;

  const slipData = slipEmployeeId
    ? salaryRows.find((r) => r.employee.id === slipEmployeeId) || null
    : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs
          value={tab}
          onChange={(next) => {
            if (next === 'salaries' && !isOwner) return;
            setTab(next);
          }}
          options={[
            { id: 'employees', label: 'Employees', count: db.employees.length },
            { id: 'attendance', label: 'Attendance', count: activeEmployees.length },
            ...(isOwner
              ? [{ id: 'salaries' as const, label: 'Salary & Payroll', count: lockedCount }]
              : []),
          ]}
        />

        {tab === 'employees' && (
          <Button size="sm" onClick={openAddEmp}>
            <Plus className="w-3.5 h-3.5" />
            Add Employee
          </Button>
        )}
      </div>

      {/* EMPLOYEES TAB */}
      {tab === 'employees' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search name, role, or employee code..."
              className="flex-1 min-w-[220px]"
            />
            {!isOwner && (
              <span className="text-xs text-[#7B8790]">
                Salary details are restricted to the Business Owner.
              </span>
            )}
          </div>

          <div className="bg-white border border-[#DCE7E3] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F5F7F6] border-b border-[#DCE7E3] text-[12px] font-semibold text-[#263746] tracking-wide">
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Employee Name</th>
                    <th className="px-4 py-3">Designation</th>
                    <th className="px-4 py-3">Joining Date</th>
                    {isOwner && <th className="px-4 py-3 text-right">Monthly Salary</th>}
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE7E3]/70 text-[13px]">
                  {filteredEmployees.map((emp) => (
                    <tr key={emp.id} className="h-12 hover:bg-[#F5F7F6]/60">
                      <td className="px-4 py-3 font-mono font-semibold text-[#172B3A]">
                        {emp.employee_code}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#172B3A]">{emp.name}</p>
                        <p className="text-xs font-normal text-[#7B8790] font-mono">{emp.phone}</p>
                      </td>
                      <td className="px-4 py-3 font-normal text-[#263746]">{emp.designation}</td>
                      <td className="px-4 py-3 font-mono text-xs text-[#7B8790]">
                        {formatDisplayDate(emp.joining_date)}
                      </td>
                      {isOwner && (
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-[#172B3A]">
                          {formatINR(emp.base_monthly_salary)}
                        </td>
                      )}
                      <td className="px-4 py-2">
                        <StatusBadge
                          tone={emp.is_active ? 'success' : 'neutral'}
                          label={emp.is_active ? 'Active' : 'Inactive'}
                        />
                      </td>
                      <td className="px-4 py-2 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button size="sm" variant="ghost" onClick={() => openEditEmp(emp)}>
                            <Edit3 className="w-3.5 h-3.5 text-[#168C78]" />
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => toggleEmployeeActive(emp.id)}
                          >
                            {emp.is_active ? 'Deactivate' : 'Activate'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ATTENDANCE TAB */}
      {tab === 'attendance' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Present"
              value={String(attendanceSummary.present)}
              animatedValue={attendanceSummary.present}
              subtitle={formatDisplayDate(attendanceDate)}
              icon={UserCheck}
              tone="success"
            />
            <StatCard
              title="Half-Day"
              value={String(attendanceSummary.halfDay)}
              animatedValue={attendanceSummary.halfDay}
              subtitle="0.5 day credit"
              icon={Users}
              tone="warning"
            />
            <StatCard
              title="Absent"
              value={String(attendanceSummary.absent)}
              animatedValue={attendanceSummary.absent}
              subtitle="Loss of pay if unexcused"
              icon={UserX}
              tone="danger"
            />
            <StatCard
              title="Unmarked"
              value={String(attendanceSummary.unmarked)}
              animatedValue={attendanceSummary.unmarked}
              subtitle="Awaiting daily roll call"
              icon={Users}
              tone="neutral"
            />
          </div>

          {/* Daily Roll Call */}
          <div className="bg-white border border-[#DCE7E3] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-sans text-[15px] font-semibold text-[#172B3A]">
                  Daily Attendance Register
                </h3>
                <p className="text-xs font-normal text-[#7B8790] mt-0.5">
                  Select date and mark Present, Half-Day, or Absent for active staff.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Label htmlFor="att-date" className="mb-0">
                  Date:
                </Label>
                <Input
                  id="att-date"
                  type="date"
                  value={attendanceDate}
                  onChange={(e) => setAttendanceDate(e.target.value)}
                  className="w-40 h-9 text-xs font-mono"
                />
              </div>
            </div>

            <div className="divide-y divide-[#DCE7E3]">
              {activeEmployees.map((emp) => {
                const current = attendanceMapForDate.get(emp.id);
                return (
                  <div
                    key={emp.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-[13.5px] font-semibold text-[#172B3A]">
                        {emp.name}{' '}
                        <span className="font-mono text-xs font-medium text-[#7B8790]">
                          ({emp.employee_code})
                        </span>
                      </p>
                      <p className="text-xs font-normal text-[#7B8790]">{emp.designation}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {(
                        [
                          { id: 'present', label: 'Present', activeClass: 'bg-[#21976F] text-white border-[#21976F]' },
                          { id: 'half_day', label: 'Half-Day', activeClass: 'bg-[#E9A23B] text-[#172B3A] border-[#E9A23B]' },
                          { id: 'absent', label: 'Absent', activeClass: 'bg-[#E16D65] text-white border-[#E16D65]' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => markAttendance(emp.id, attendanceDate, opt.id)}
                          className={cn(
                            'px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-all active:scale-[0.97]',
                            current === opt.id
                              ? opt.activeClass
                              : 'bg-white border-[#DCE7E3] text-[#263746] hover:bg-[#F5F7F6]'
                          )}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 7-Day Attendance History Matrix */}
          <div className="bg-white border border-[#DCE7E3] rounded-xl p-5 space-y-3">
            <h3 className="font-sans text-[15px] font-semibold text-[#172B3A]">
              Recent 7-Day Attendance Matrix
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[#DCE7E3] text-[12px] text-[#263746] tracking-wide">
                    <th className="py-2.5 pr-4 font-semibold">Employee</th>
                    {historyDays.map((d) => (
                      <th key={d} className="py-2.5 px-2 text-center font-mono font-semibold">
                        {d.slice(5)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE7E3]/70">
                  {activeEmployees.map((emp) => (
                    <tr key={emp.id} className="h-11">
                      <td className="py-2.5 pr-4 font-semibold text-[#172B3A] whitespace-nowrap">
                        {emp.name}
                      </td>
                      {historyDays.map((d) => {
                        const rec = db.attendance.find(
                          (a) => a.employee_id === emp.id && a.date === d
                        );
                        const code =
                          rec?.status === 'present'
                            ? 'P'
                            : rec?.status === 'half_day'
                            ? 'H'
                            : rec?.status === 'absent'
                            ? 'A'
                            : '—';
                        const toneClass =
                          rec?.status === 'present'
                            ? 'bg-[#DFF3ED] text-[#157455]'
                            : rec?.status === 'half_day'
                            ? 'bg-[#FEF3C7] text-[#9A5B13]'
                            : rec?.status === 'absent'
                            ? 'bg-[#FEE2E2] text-[#B54139]'
                            : 'bg-[#F5F7F6] text-[#7B8790]';
                        return (
                          <td key={d} className="py-2 px-2 text-center">
                            <span
                              className={cn(
                                'inline-flex w-6 h-6 items-center justify-center rounded font-mono text-[11px] font-semibold',
                                toneClass
                              )}
                            >
                              {code}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SALARIES TAB (STRICTLY BUSINESS OWNER ONLY) */}
      {tab === 'salaries' && isOwner && (
        <div className="space-y-5">
          <SpotlightCard
            theme="dark"
            spotlightColor="#DFF3ED"
            intensity={0.12}
            borderGlow={0.45}
            className="p-5 flex flex-wrap items-center justify-between gap-4 text-white"
          >
            <div>
              <p className="text-xs font-semibold text-[#DFF3ED]">Executive Payroll Ledger</p>
              <h3 className="font-display text-lg font-bold text-white mt-0.5">
                Monthly Salary Calculation &amp; Lock Control
              </h3>
              <p className="text-xs font-normal text-white/75 mt-0.5">
                Once saved, salaries lock automatically. Editing a locked salary requires the Business Owner PIN.
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-xs font-medium text-white/75">
                  Total Net Payroll ({salaryMonthKey})
                </p>
                <p className="font-mono text-2xl font-bold text-[#DFF3ED] tabular-nums">
                  <CountUp
                    to={totalPayrollEarned}
                    duration={0.65}
                    trigger="load"
                    formatFn={(n) => formatINR(n)}
                  />
                </p>
              </div>
              <Input
                type="month"
                value={salaryMonthKey}
                onChange={(e) => setSalaryMonthKey(e.target.value)}
                className="w-40 h-9 text-xs font-mono bg-white/10 border-white/20 text-white"
              />
            </div>
          </SpotlightCard>

          <div className="bg-white border border-[#DCE7E3] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#F5F7F6] border-b border-[#DCE7E3] text-[12px] text-[#263746] font-semibold tracking-wide">
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3 text-right">Base Salary</th>
                    <th className="px-4 py-3 text-center">P / H / A</th>
                    <th className="px-4 py-3 text-right">Deductions</th>
                    <th className="px-4 py-3 text-right">Bonus</th>
                    <th className="px-4 py-3 text-right">Earned Salary</th>
                    <th className="px-4 py-3">Lock Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE7E3]/70">
                  {salaryRows.map((row) => (
                    <tr key={row.employee.id} className="h-13 hover:bg-[#F5F7F6]/60">
                      <td className="px-4 py-2.5">
                        <p className="font-semibold text-[#172B3A]">{row.employee.name}</p>
                        <p className="text-xs font-normal text-[#7B8790]">{row.employee.designation}</p>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-medium tabular-nums">
                        {formatINR(row.employee.base_monthly_salary)}
                      </td>
                      <td className="px-4 py-2.5 text-center font-mono font-semibold tabular-nums">
                        <span className="text-[#21976F]">{row.presentDays}</span> /{' '}
                        <span className="text-[#E9A23B]">{row.halfDays}</span> /{' '}
                        <span className="text-[#E16D65]">{row.absentDays}</span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-medium tabular-nums text-[#E16D65]">
                        -{formatINR(row.deductionAmount)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-medium tabular-nums text-[#21976F]">
                        +{formatINR(row.bonusAmount)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold text-[#172B3A]">
                        {formatINR(row.earnedSalary)}
                      </td>
                      <td className="px-4 py-2">
                        {row.isLocked ? (
                          <StatusBadge tone="warning" label="Locked" icon={Lock} />
                        ) : (
                          <StatusBadge tone="teal" label="Editable" icon={Unlock} />
                        )}
                      </td>
                      <td className="px-4 py-2 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {row.isLocked ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setUnlockTargetEmp(row.employee);
                                setOwnerPinInput('');
                                setPinError(undefined);
                              }}
                            >
                              <Unlock className="w-3.5 h-3.5" />
                              Unlock with PIN
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              onClick={() => {
                                setSalaryEditEmp(row.employee);
                                setBonusInput(String(row.bonusAmount));
                                setWorkingDaysInput('26');
                                setSalaryNotes('');
                              }}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Finalize &amp; Lock
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setSlipEmployeeId(row.employee.id)}
                            title="Salary Report Slip"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Employee Modal */}
      <FormDialog
        open={empModalOpen}
        onClose={() => setEmpModalOpen(false)}
        title={editingEmp ? `Edit ${editingEmp.name}` : 'Add Staff Member'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSubmit(onSaveEmployee)} className="space-y-4">
          <div>
            <Label htmlFor="emp-name" required>
              Full Name
            </Label>
            <Input id="emp-name" {...register('name')} />
            <FieldError message={errors.name?.message} />
          </div>
          <div>
            <Label htmlFor="emp-role" required>
              Designation
            </Label>
            <Input id="emp-role" placeholder="e.g., Sous Chef, Steward" {...register('designation')} />
            <FieldError message={errors.designation?.message} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="emp-phone" required>
                Phone Number
              </Label>
              <Input id="emp-phone" {...register('phone')} />
              <FieldError message={errors.phone?.message} />
            </div>
            <div>
              <Label htmlFor="emp-join" required>
                Joining Date
              </Label>
              <Input id="emp-join" type="date" {...register('joining_date')} />
              <FieldError message={errors.joining_date?.message} />
            </div>
          </div>
          {isOwner && (
            <div>
              <Label htmlFor="emp-sal" required>
                Base Monthly Salary (₹)
              </Label>
              <Input id="emp-sal" type="number" {...register('base_monthly_salary')} />
              <FieldError message={errors.base_monthly_salary?.message} />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setEmpModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingEmp ? 'Update' : 'Add Employee'}</Button>
          </div>
        </form>
      </FormDialog>

      {/* Owner PIN Unlock Salary Modal */}
      <FormDialog
        open={Boolean(unlockTargetEmp)}
        onClose={() => setUnlockTargetEmp(null)}
        title="Business Owner PIN Required"
        description={`Enter the 4-digit Owner PIN to unlock ${unlockTargetEmp?.name}'s ${salaryMonthKey} salary record.`}
        maxWidthClass="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!unlockTargetEmp) return;
            const res = await unlockSalaryWithOwnerPin(unlockTargetEmp.id, salaryMonthKey, ownerPinInput);
            if (!res.ok) {
              setPinError(res.error);
              return;
            }
            setUnlockTargetEmp(null);
          }}
          className="space-y-4"
        >
          <div className="p-3 rounded-lg bg-[#FEF3C7]/60 border border-[#FDE68A] flex items-start gap-2 text-xs text-[#9A5B13]">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>Unlocking a locked salary record is logged in the Audit Trail.</span>
          </div>
          <div>
            <Label htmlFor="unlock-pin" required>
              Owner 4-Digit PIN
            </Label>
            <Input
              id="unlock-pin"
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={ownerPinInput}
              onChange={(e) => {
                setOwnerPinInput(e.target.value.replace(/\D/g, ''));
                setPinError(undefined);
              }}
              className="font-mono tracking-widest text-center text-base"
              autoFocus
            />
            <FieldError message={pinError} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setUnlockTargetEmp(null)}>
              Cancel
            </Button>
            <Button type="submit">Unlock Salary</Button>
          </div>
        </form>
      </FormDialog>

      {/* Finalize & Lock Salary Modal */}
      <FormDialog
        open={Boolean(salaryEditEmp)}
        onClose={() => setSalaryEditEmp(null)}
        title={`Finalize & Lock Salary · ${salaryEditEmp?.name || ''}`}
        description={`Month ${salaryMonthKey}. Once saved, editing requires Owner PIN verification.`}
        maxWidthClass="max-w-md"
      >
        {salaryEditEmp && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveAndLockSalary({
                employee_id: salaryEditEmp.id,
                month_key: salaryMonthKey,
                bonus_amount: Math.max(0, Number(bonusInput) || 0),
                working_days_in_month: Math.max(20, Math.min(31, Number(workingDaysInput) || 26)),
                notes: salaryNotes,
              });
              setSalaryEditEmp(null);
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="sal-days">Working Days in Month</Label>
                <Input
                  id="sal-days"
                  type="number"
                  value={workingDaysInput}
                  onChange={(e) => setWorkingDaysInput(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="sal-bonus">Bonus / Overtime (₹)</Label>
                <Input
                  id="sal-bonus"
                  type="number"
                  value={bonusInput}
                  onChange={(e) => setBonusInput(e.target.value)}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="sal-notes">Approval Notes</Label>
              <Input
                id="sal-notes"
                value={salaryNotes}
                onChange={(e) => setSalaryNotes(e.target.value)}
                placeholder="e.g., Approved with festival overtime"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSalaryEditEmp(null)}>
                Cancel
              </Button>
              <Button type="submit">
                <Lock className="w-3.5 h-3.5" />
                Save &amp; Lock Salary
              </Button>
            </div>
          </form>
        )}
      </FormDialog>

      {/* Printable Salary Slip */}
      <FormDialog
        open={Boolean(slipData)}
        onClose={() => setSlipEmployeeId(null)}
        title={slipData ? `Salary Statement · ${slipData.employee.name}` : 'Salary Slip'}
        maxWidthClass="max-w-md"
      >
        {slipData && (
          <div className="space-y-3 text-xs">
            <div className="border-b border-[#DCE7E3] pb-3">
              <p className="font-display font-semibold text-sm text-[#172B3A]">
                {db.settings.hotel_name}
              </p>
              <p className="text-[#7B8790]">Pay Period: {salaryMonthKey}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="text-[#7B8790]">Employee:</span>{' '}
                <span className="font-semibold text-[#172B3A]">{slipData.employee.name}</span>
              </div>
              <div className="text-right font-mono">{slipData.employee.employee_code}</div>
              <div className="col-span-2 text-[#7B8790]">{slipData.employee.designation}</div>
            </div>
            <div className="p-3 rounded-lg bg-[#F5F7F6] border border-[#DCE7E3] space-y-1.5 font-mono tabular-nums">
              <div className="flex justify-between">
                <span>Base Monthly Salary</span>
                <span>{formatINR(slipData.employee.base_monthly_salary)}</span>
              </div>
              <div className="flex justify-between text-[#7B8790]">
                <span>Attendance (P / H / A)</span>
                <span>
                  {slipData.presentDays} / {slipData.halfDays} / {slipData.absentDays}
                </span>
              </div>
              <div className="flex justify-between text-[#E16D65]">
                <span>Attendance Deductions</span>
                <span>-{formatINR(slipData.deductionAmount)}</span>
              </div>
              <div className="flex justify-between text-[#21976F]">
                <span>Bonus / Overtime</span>
                <span>+{formatINR(slipData.bonusAmount)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#DCE7E3] font-bold text-sm text-[#172B3A]">
                <span>Net Earned Salary</span>
                <span className="text-[#168C78]">{formatINR(slipData.earnedSalary)}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 no-print">
              <Button variant="outline" onClick={() => setSlipEmployeeId(null)}>
                Close
              </Button>
              <Button onClick={() => window.print()}>
                <Printer className="w-4 h-4" />
                Print Slip
              </Button>
            </div>
          </div>
        )}
      </FormDialog>
    </div>
  );
}
