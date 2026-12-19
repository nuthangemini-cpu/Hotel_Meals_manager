import React, { useMemo, useState } from 'react';
import { Activity, ClipboardList, Download, ShieldCheck, UserCheck } from 'lucide-react';
import { useHotel } from '../../context/HotelContext';
import { exportToCSV, formatDateTime, toISODate } from '../../lib/formatters';
import type { AuditLog } from '../../types/domain';
import { AnimatedList } from '../reactbits/AnimatedList';
import { BlurText } from '../reactbits/BlurText';
import {
  EmptyState,
  FilterDropdown,
  SearchBar,
  StatCard,
  StatusBadge,
} from '../common/CommonWidgets';
import { DataTable, type TableColumn } from '../tables/DataTable';
import { Button, SegmentedTabs } from '../ui/Primitives';

export function AuditTrailModule() {
  const { db } = useHotel();
  const [view, setView] = useState<'timeline' | 'table'>('timeline');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [moduleFilter, setModuleFilter] = useState('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.audit_logs.filter((log) => {
      if (roleFilter !== 'all' && log.actor_role !== roleFilter) return false;
      if (moduleFilter !== 'all' && log.module !== moduleFilter) return false;
      if (
        q &&
        !log.summary.toLowerCase().includes(q) &&
        !log.action.toLowerCase().includes(q) &&
        !log.entity_id.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [db.audit_logs, search, roleFilter, moduleFilter]);

  const ownerCount = useMemo(
    () => filtered.filter((l) => l.actor_role === 'owner').length,
    [filtered]
  );
  const staffCount = filtered.length - ownerCount;

  const handleExportAudit = () => {
    exportToCSV(
      `hotel-audit-trail-${toISODate()}.csv`,
      ['Timestamp', 'Actor Role', 'Module', 'Action', 'Entity', 'Summary', 'Details'],
      filtered.map((l) => [
        l.timestamp,
        l.actor_label,
        l.module,
        l.action,
        `${l.entity_type}:${l.entity_id}`,
        l.summary,
        l.details || '',
      ])
    );
  };

  const columns: TableColumn<AuditLog>[] = [
    {
      key: 'timestamp',
      header: 'Timestamp',
      sortValue: (l) => l.timestamp,
      render: (l) => (
        <span className="font-mono text-xs text-[#7B8790] whitespace-nowrap">
          {formatDateTime(l.timestamp)}
        </span>
      ),
    },
    {
      key: 'actor',
      header: 'Actor',
      sortValue: (l) => l.actor_role,
      render: (l) => (
        <StatusBadge
          tone={l.actor_role === 'owner' ? 'teal' : 'neutral'}
          label={l.actor_label}
          icon={l.actor_role === 'owner' ? ShieldCheck : UserCheck}
        />
      ),
    },
    {
      key: 'module',
      header: 'Module / Action',
      sortValue: (l) => l.module,
      render: (l) => (
        <div>
          <p className="font-mono text-[13px] font-semibold text-[#172B3A]">{l.action}</p>
          <p className="text-xs font-normal text-[#7B8790] capitalize">
            {l.module} · {l.entity_type} #{l.entity_id}
          </p>
        </div>
      ),
    },
    {
      key: 'summary',
      header: 'Activity Summary',
      render: (l) => (
        <div>
          <p className="text-[13px] font-medium text-[#263746]">{l.summary}</p>
          {l.details && <p className="text-xs font-normal text-[#7B8790] mt-0.5">{l.details}</p>}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Unboxed Editorial Header */}
      <div className="pb-4 border-b border-[#DCE7E3] flex flex-wrap items-end justify-between gap-4">
        <div>
          <BlurText
            as="h2"
            text="Comprehensive Activity Audit Trail"
            delay={25}
            blur={4}
            distance={8}
            trigger="load"
            className="font-display text-xl sm:text-2xl font-bold text-[#172B3A]"
          />
          <p className="text-[13px] font-normal text-[#7B8790] mt-1">
            Immutable operational log of bills, cancellations, refunds, expenses, attendance, salary locks, and backups.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <SegmentedTabs
            value={view}
            onChange={setView}
            options={[
              { id: 'timeline', label: 'Timeline View', count: filtered.length },
              { id: 'table', label: 'Table View' },
            ]}
          />
          <Button size="sm" variant="outline" onClick={handleExportAudit}>
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Audit Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Matching Events"
          value={String(filtered.length)}
          animatedValue={filtered.length}
          subtitle={`${db.audit_logs.length} total recorded actions`}
          icon={Activity}
          tone="teal"
        />
        <StatCard
          title="Business Owner Actions"
          value={String(ownerCount)}
          animatedValue={ownerCount}
          subtitle="Payroll locks, settings & overrides"
          icon={ShieldCheck}
          tone="neutral"
        />
        <StatCard
          title="Billing Staff Actions"
          value={String(staffCount)}
          animatedValue={staffCount}
          subtitle="POS bills, expenses & attendance"
          icon={UserCheck}
          tone="success"
        />
      </div>

      {/* Unboxed Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search action, entity ID, or summary..."
          className="flex-1 min-w-[220px]"
        />
        <FilterDropdown
          label="Actor Role"
          value={roleFilter}
          onChange={setRoleFilter}
          options={[
            { value: 'all', label: 'All Roles' },
            { value: 'owner', label: 'Business Owner' },
            { value: 'staff', label: 'Billing Staff' },
          ]}
        />
        <FilterDropdown
          label="Module"
          value={moduleFilter}
          onChange={setModuleFilter}
          options={[
            { value: 'all', label: 'All Modules' },
            { value: 'auth', label: 'Auth & Sessions' },
            { value: 'billing', label: 'Billing & Refunds' },
            { value: 'expenses', label: 'Expenses' },
            { value: 'invoices', label: 'Invoices' },
            { value: 'staff', label: 'Staff & Attendance' },
            { value: 'salaries', label: 'Salaries & Locks' },
            { value: 'suppliers', label: 'Suppliers' },
            { value: 'settings', label: 'Settings & Menu' },
            { value: 'backup', label: 'Backup & Reset' },
          ]}
        />
      </div>

      {view === 'timeline' ? (
        filtered.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No audit events match"
            description="Actions across POS, expenses, staff, and settings are logged automatically."
          />
        ) : (
          <div className="bg-white border border-[#DCE7E3] rounded-xl p-5 sm:p-6">
            <AnimatedList
              items={filtered.slice(0, 40)}
              keyExtractor={(log) => log.id}
              className="relative space-y-0"
              renderItem={(log, idx) => {
                const isLast = idx === Math.min(filtered.length, 40) - 1;
                const isOwnerAction = log.actor_role === 'owner';
                return (
                  <div className="relative pl-9 pb-5 last:pb-0">
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className="absolute left-[13px] top-7 bottom-0 w-px bg-[#DCE7E3]"
                      />
                    )}
                    <span
                      className={`absolute left-0 top-0.5 w-7 h-7 rounded-lg border flex items-center justify-center ${
                        isOwnerAction
                          ? 'bg-[#172B3A] border-[#172B3A] text-white'
                          : 'bg-[#DFF3ED] border-[#BBE5D7] text-[#168C78]'
                      }`}
                    >
                      {isOwnerAction ? (
                        <ShieldCheck className="w-3.5 h-3.5" />
                      ) : (
                        <UserCheck className="w-3.5 h-3.5" />
                      )}
                    </span>

                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-4 border-b border-[#DCE7E3]/60 last:border-b-0">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-semibold text-[#172B3A]">
                            {log.action}
                          </span>
                          <span className="text-[#7B8790]" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-medium text-[#168C78] capitalize">
                            {log.module}
                          </span>
                          <span className="text-[#7B8790]" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono text-[#7B8790]">
                            {log.entity_type} #{log.entity_id}
                          </span>
                        </div>
                        <p className="text-[13.5px] font-medium text-[#263746]">{log.summary}</p>
                        {log.details && (
                          <p className="text-xs font-normal text-[#7B8790] leading-relaxed">
                            {log.details}
                          </p>
                        )}
                      </div>

                      <div className="sm:text-right shrink-0 space-y-1">
                        <p className="font-mono text-xs text-[#7B8790] whitespace-nowrap">
                          {formatDateTime(log.timestamp)}
                        </p>
                        <StatusBadge
                          tone={isOwnerAction ? 'teal' : 'neutral'}
                          label={log.actor_label}
                        />
                      </div>
                    </div>
                  </div>
                );
              }}
            />
          </div>
        )
      ) : (
        <DataTable
          data={filtered}
          columns={columns}
          pageSize={12}
          emptyIcon={ClipboardList}
          emptyTitle="No audit events match"
          emptyDescription="Actions across POS, expenses, staff, and settings are logged automatically."
        />
      )}
    </div>
  );
}
