import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Info,
  Search,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { formatINR } from '../../lib/formatters';
import { useHotel } from '../../context/HotelContext';
import CountUp from '../reactbits/CountUp';
import { FadeContent } from '../reactbits/FadeContent';
import { SpotlightCard } from '../reactbits/SpotlightCard';
import { Button, cn, Input, Select } from '../ui/Primitives';

export function CurrencyDisplay({
  amount,
  precise = false,
  className,
}: {
  amount: number;
  precise?: boolean;
  className?: string;
}) {
  return (
    <span className={cn('font-mono tabular-nums', className)}>
      {formatINR(amount, precise)}
    </span>
  );
}

export function StatCard({
  title,
  value,
  animatedValue,
  formatValue,
  subtitle,
  icon: Icon,
  trendLabel,
  trendDirection,
  tone = 'neutral',
  variant = 'default',
  onClick,
}: {
  title: string;
  value: string;
  animatedValue?: number;
  formatValue?: (n: number) => string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  trendLabel?: string;
  trendDirection?: 'up' | 'down' | 'flat';
  tone?: 'neutral' | 'teal' | 'success' | 'warning' | 'danger';
  variant?: 'default' | 'hero';
  onClick?: () => void;
}) {
  const isHero = variant === 'hero';

  const iconToneMap = {
    neutral: 'bg-[#F5F7F6] text-[#172B3A]',
    teal: 'bg-[#DFF3ED] text-[#168C78]',
    success: 'bg-[#DFF3ED] text-[#21976F]',
    warning: 'bg-[#FEF3C7] text-[#B45309]',
    danger: 'bg-[#FEE2E2] text-[#C04A42]',
  };

  const spotlightColorMap = {
    neutral: '#168C78',
    teal: '#168C78',
    success: '#21976F',
    warning: '#E9A23B',
    danger: '#E16D65',
  };

  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p
            className={cn(
              'font-sans text-[13px] font-semibold truncate',
              isHero ? 'text-[#DFF3ED]' : 'text-[#263746]'
            )}
          >
            {title}
          </p>
          <p
            className={cn(
              'mt-2.5 text-2xl sm:text-[28px] leading-tight font-bold font-mono tabular-nums tracking-tight truncate',
              isHero ? 'text-white' : 'text-[#172B3A]'
            )}
          >
            {typeof animatedValue === 'number' && Number.isFinite(animatedValue) ? (
              <CountUp
                to={animatedValue}
                duration={0.75}
                trigger="load"
                formatFn={formatValue ?? ((n) => String(Math.round(n)))}
              />
            ) : (
              value
            )}
          </p>
        </div>
        <div
          className={cn(
            'w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105',
            isHero ? 'bg-white/10 text-[#DFF3ED]' : iconToneMap[tone]
          )}
        >
          <Icon className="w-5 h-5" />
        </div>
      </div>
      <div
        className={cn(
          'mt-4 pt-2.5 border-t flex items-center justify-between gap-2 text-xs',
          isHero ? 'border-white/15' : 'border-[#DCE7E3]/70'
        )}
      >
        <span
          className={cn(
            'font-normal truncate',
            isHero ? 'text-white/75' : 'text-[#7B8790]'
          )}
        >
          {subtitle}
        </span>
        {trendLabel && (
          <span
            className={cn(
              'inline-flex items-center gap-1 font-medium font-mono tabular-nums whitespace-nowrap shrink-0',
              isHero
                ? trendDirection === 'down'
                  ? 'text-[#FCA5A5]'
                  : 'text-[#DFF3ED]'
                : cn(
                    trendDirection === 'up' && 'text-[#21976F]',
                    trendDirection === 'down' && 'text-[#E16D65]',
                    (!trendDirection || trendDirection === 'flat') && 'text-[#7B8790]'
                  )
            )}
          >
            {trendDirection === 'up' && <TrendingUp className="w-3.5 h-3.5" />}
            {trendDirection === 'down' && <TrendingDown className="w-3.5 h-3.5" />}
            {trendLabel}
          </span>
        )}
      </div>
    </>
  );

  if (onClick) {
    return (
      <SpotlightCard
        theme={isHero ? 'dark' : 'light'}
        spotlightColor={isHero ? '#DFF3ED' : spotlightColorMap[tone]}
        intensity={isHero ? 0.14 : 0.1}
        borderGlow={isHero ? 0.5 : 0.45}
        spotlightSize={210}
        className="group p-0 transition-transform duration-150 hover:-translate-y-0.5"
      >
        <button
          type="button"
          onClick={onClick}
          className="w-full h-full text-left p-4 sm:p-5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#168C78]/35 rounded-xl"
        >
          {content}
        </button>
      </SpotlightCard>
    );
  }

  return (
    <SpotlightCard
      theme={isHero ? 'dark' : 'light'}
      spotlightColor={isHero ? '#DFF3ED' : spotlightColorMap[tone]}
      intensity={isHero ? 0.14 : 0.09}
      borderGlow={isHero ? 0.5 : 0.4}
      spotlightSize={210}
      className="group w-full text-left p-4 sm:p-5 transition-transform duration-150 hover:-translate-y-0.5"
    >
      {content}
    </SpotlightCard>
  );
}

export function ChartCard({
  title,
  subtitle,
  metricValue,
  metricLabel,
  actions,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  metricValue?: string;
  metricLabel?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <FadeContent className={cn('bg-white border border-[#DCE7E3] rounded-xl p-5 flex flex-col', className)}>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4 pb-3 border-b border-[#DCE7E3]/60">
        <div>
          <h3 className="font-display text-[15px] font-semibold text-[#172B3A]">{title}</h3>
          {subtitle && <p className="text-xs font-normal text-[#7B8790] mt-0.5">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {metricValue && (
            <div className="text-right">
              <p className="font-mono text-[15px] font-bold text-[#172B3A] tabular-nums leading-tight">
                {metricValue}
              </p>
              {metricLabel && (
                <p className="text-[11px] font-normal text-[#7B8790]">{metricLabel}</p>
              )}
            </div>
          )}
          {actions}
        </div>
      </div>
      <div className="flex-1 min-h-0">{children}</div>
    </FadeContent>
  );
}

export function StatusBadge({
  tone,
  label,
  icon: Icon,
}: {
  tone: 'success' | 'warning' | 'danger' | 'neutral' | 'teal';
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  const styles = {
    success: 'bg-[#DFF3ED] text-[#157455] border-[#BBE5D7]',
    teal: 'bg-[#DFF3ED] text-[#168C78] border-[#BBE5D7]',
    warning: 'bg-[#FEF3C7] text-[#9A5B13] border-[#FDE68A]',
    danger: 'bg-[#FEE2E2] text-[#B54139] border-[#FECACA]',
    neutral: 'bg-[#F5F7F6] text-[#263746] border-[#DCE7E3]',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-sans text-xs font-medium whitespace-nowrap shrink-0',
        styles[tone]
      )}
    >
      {Icon && <Icon className="w-3 h-3" />}
      {label}
    </span>
  );
}

export function SearchBar({
  value,
  onChange,
  placeholder = 'Search...',
  className,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn('relative', className)}>
      <Search className="w-4 h-4 text-[#7B8790] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="pl-9 pr-8"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7B8790] hover:text-[#263746] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

export type DateRangePreset =
  | 'today'
  | 'yesterday'
  | 'last_7'
  | 'last_14'
  | 'last_30'
  | 'this_month'
  | 'custom';

export function DateRangePicker({
  preset,
  onPresetChange,
  customStart,
  customEnd,
  onCustomChange,
}: {
  preset: DateRangePreset;
  onPresetChange: (preset: DateRangePreset) => void;
  customStart: string;
  customEnd: string;
  onCustomChange: (start: string, end: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative flex items-center">
        <Calendar className="w-3.5 h-3.5 text-[#7B8790] absolute left-3 pointer-events-none" />
        <Select
          value={preset}
          onChange={(e) => onPresetChange(e.target.value as DateRangePreset)}
          className="pl-8 pr-7 h-9 text-xs font-medium w-auto min-w-[150px]"
          aria-label="Select date range"
        >
          <option value="today">Today</option>
          <option value="yesterday">Yesterday</option>
          <option value="last_7">Last 7 Days</option>
          <option value="last_14">Last 14 Days</option>
          <option value="last_30">Last 30 Days</option>
          <option value="this_month">This Month</option>
          <option value="custom">Custom Range</option>
        </Select>
      </div>
      {preset === 'custom' && (
        <div className="flex items-center gap-1.5">
          <Input
            type="date"
            value={customStart}
            onChange={(e) => onCustomChange(e.target.value, customEnd)}
            className="h-9 text-xs w-34"
          />
          <span className="text-xs text-[#7B8790]">to</span>
          <Input
            type="date"
            value={customEnd}
            onChange={(e) => onCustomChange(customStart, e.target.value)}
            className="h-9 text-xs w-34"
          />
        </div>
      )}
    </div>
  );
}

export function FilterDropdown({
  label,
  value,
  onChange,
  options,
  className,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  options: { value: string; label: string }[];
  className?: string;
}) {
  return (
    <Select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className={cn('h-10 text-xs sm:text-sm w-auto min-w-[140px]', className)}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </Select>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="bg-white border border-[#DCE7E3] rounded-xl py-12 px-6 text-center flex flex-col items-center">
      <div className="w-11 h-11 rounded-xl bg-[#F5F7F6] border border-[#DCE7E3] flex items-center justify-center text-[#7B8790] mb-3">
        <Icon className="w-5 h-5" />
      </div>
      <h3 className="font-display text-base font-bold text-[#172B3A]">{title}</h3>
      <p className="text-[13px] font-normal text-[#7B8790] max-w-sm mt-1 leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <Button size="sm" className="mt-4" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function LoadingSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="bg-white border border-[#DCE7E3] rounded-xl p-5 space-y-3 animate-pulse">
      <div className="h-4 w-40 bg-[#DCE7E3]/60 rounded" />
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="h-10 w-full bg-[#F5F7F6] rounded-lg" />
      ))}
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
}) {
  if (totalItems === 0) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#DCE7E3] text-xs text-[#7B8790]">
      <span className="font-mono tabular-nums">
        Showing {start}–{end} of {totalItems}
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Prev
        </Button>
        <span className="px-2 font-mono tabular-nums text-[#263746]">
          {page} / {Math.max(1, totalPages)}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          Next
          <ChevronRight className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
}

export function NotificationToastContainer() {
  const { toasts, dismissToast } = useHotel();

  const iconMap = {
    success: CheckCircle2,
    error: AlertCircle,
    warning: AlertTriangle,
    info: Info,
  };

  const colorMap = {
    success: 'text-[#21976F]',
    error: 'text-[#E16D65]',
    warning: 'text-[#E9A23B]',
    info: 'text-[#168C78]',
  };

  return (
    <div
      className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)] no-print pointer-events-none"
      aria-live="polite"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const Icon = iconMap[toast.type];
          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-auto bg-white border border-[#DCE7E3] rounded-xl shadow-md p-3.5 flex items-start gap-3"
            >
              <Icon className={cn('w-4.5 h-4.5 mt-0.5 shrink-0', colorMap[toast.type])} />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-[#172B3A]">{toast.title}</p>
                {toast.description && (
                  <p className="text-xs text-[#7B8790] mt-0.5 break-words">{toast.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="text-[#7B8790] hover:text-[#263746] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
