import React, { useEffect, useId } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { X } from 'lucide-react';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg' | 'icon';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', type = 'button', ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary:
        'bg-[#168C78] text-white hover:bg-[#127564] focus-visible:ring-2 focus-visible:ring-[#168C78]/40 disabled:opacity-50',
      secondary:
        'bg-[#DFF3ED] text-[#172B3A] hover:bg-[#cbe9df] focus-visible:ring-2 focus-visible:ring-[#168C78]/30 disabled:opacity-50',
      outline:
        'bg-white text-[#263746] border border-[#DCE7E3] hover:bg-[#F5F7F6] hover:border-[#168C78]/40 focus-visible:ring-2 focus-visible:ring-[#168C78]/30 disabled:opacity-50',
      ghost:
        'bg-transparent text-[#263746] hover:bg-[#F5F7F6] focus-visible:ring-2 focus-visible:ring-[#168C78]/30 disabled:opacity-50',
      danger:
        'bg-[#E16D65] text-white hover:bg-[#cf5b53] focus-visible:ring-2 focus-visible:ring-[#E16D65]/40 disabled:opacity-50',
    };

    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'h-8 px-3 text-xs rounded-md',
      md: 'h-10 px-4 text-sm rounded-lg',
      lg: 'h-11 px-5 text-sm rounded-lg',
      icon: 'h-9 w-9 rounded-lg p-0',
    };

    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center gap-2 font-sans font-semibold whitespace-nowrap shrink-0 transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] disabled:active:scale-100 cursor-pointer disabled:cursor-not-allowed focus:outline-none',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'w-full h-10 px-3 rounded-lg border border-[#DCE7E3] bg-white text-sm text-[#263746] placeholder:text-[#7B8790] focus:outline-none focus:border-[#168C78] focus:ring-2 focus:ring-[#168C78]/15 disabled:bg-[#F5F7F6] disabled:text-[#7B8790] transition-colors',
        className
      )}
      {...props}
    />
  )
);
Input.displayName = 'Input';

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        'w-full h-10 px-3 rounded-lg border border-[#DCE7E3] bg-white text-sm text-[#263746] focus:outline-none focus:border-[#168C78] focus:ring-2 focus:ring-[#168C78]/15 disabled:bg-[#F5F7F6] transition-colors',
        className
      )}
      {...props}
    >
      {children}
    </select>
  )
);
Select.displayName = 'Select';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'w-full px-3 py-2 rounded-lg border border-[#DCE7E3] bg-white text-sm text-[#263746] placeholder:text-[#7B8790] focus:outline-none focus:border-[#168C78] focus:ring-2 focus:ring-[#168C78]/15 disabled:bg-[#F5F7F6] transition-colors',
      className
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

export function Label({
  children,
  htmlFor,
  required,
  className,
}: {
  children: React.ReactNode;
  htmlFor?: string;
  required?: boolean;
  className?: string;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn('block font-sans text-[13px] font-semibold text-[#263746] mb-1.5', className)}
    >
      {children}
      {required && <span className="text-[#E16D65] ml-0.5">*</span>}
    </label>
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-xs text-[#E16D65]">{message}</p>;
}

export function FormDialog({
  open,
  onClose,
  title,
  description,
  children,
  maxWidthClass = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#172B3A]/45 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dialog-title"
        >
          <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'relative z-10 w-full bg-white rounded-xl border border-[#DCE7E3] shadow-lg max-h-[90vh] flex flex-col overflow-hidden',
              maxWidthClass
            )}
          >
            <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#DCE7E3]">
              <div>
                <h2 id="dialog-title" className="font-display text-lg font-bold text-[#172B3A]">
                  {title}
                </h2>
                {description && (
                  <p className="text-[13px] font-normal text-[#7B8790] mt-0.5">{description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dialog"
                className="p-1.5 rounded-lg text-[#7B8790] hover:text-[#263746] hover:bg-[#F5F7F6] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function ConfirmationDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
}) {
  return (
    <FormDialog open={open} onClose={onClose} title={title} maxWidthClass="max-w-md">
      <p className="text-sm text-[#263746] leading-relaxed">{message}</p>
      <div className="flex items-center justify-end gap-3 mt-6">
        <Button variant="outline" onClick={onClose}>
          {cancelLabel}
        </Button>
        <Button
          variant={variant === 'danger' ? 'danger' : 'primary'}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </FormDialog>
  );
}

export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: { id: T; label: string; count?: number }[];
  value: T;
  onChange: (val: T) => void;
  className?: string;
}) {
  const layoutGroupId = useId();

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1 p-1 rounded-lg bg-[#F5F7F6] border border-[#DCE7E3] overflow-x-auto max-w-full',
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={cn(
              'relative px-3.5 py-1.5 font-sans text-[13px] rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer',
              active ? 'font-semibold text-[#172B3A]' : 'font-medium text-[#7B8790] hover:text-[#263746]'
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-tab-${layoutGroupId}`}
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                className="absolute inset-0 rounded-md bg-white shadow-xs border border-[#DCE7E3]/80"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 inline-flex items-center">
              {opt.label}
              {typeof opt.count === 'number' && (
                <span className="ml-1.5 font-mono tabular-nums text-[11px] opacity-75">
                  ({opt.count})
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
