import React, { useEffect, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  Check,
  ChefHat,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useHotel } from '../../context/HotelContext';
import { HERO_DINING_IMAGE } from '../../data/seedData';
import { pinCodeSchema } from '../../lib/schemas';
import type { UserRole } from '../../types/domain';
import { FadeContent } from '../reactbits/FadeContent';
import { GlareHover } from '../reactbits/GlareHover';
import { Button, Input, Label, cn } from '../ui/Primitives';
import { LoginShowcasePanel } from './LoginShowcasePanel';
import { PinSetupDialog } from './PinSetupDialog';

const REMEMBER_STORAGE_KEY = 'hmm_login_preference_v1';

interface SavedLoginPref {
  rememberMe: boolean;
  role: UserRole;
}

function loadLoginPreference(): SavedLoginPref {
  try {
    const raw = localStorage.getItem(REMEMBER_STORAGE_KEY);
    if (!raw) return { rememberMe: true, role: 'owner' };
    const parsed = JSON.parse(raw) as Partial<SavedLoginPref>;
    return {
      rememberMe: Boolean(parsed.rememberMe),
      role: parsed.role === 'staff' ? 'staff' : 'owner',
    };
  } catch {
    return { rememberMe: true, role: 'owner' };
  }
}

function saveLoginPreference(pref: SavedLoginPref) {
  try {
    if (pref.rememberMe) {
      localStorage.setItem(REMEMBER_STORAGE_KEY, JSON.stringify(pref));
    } else {
      localStorage.removeItem(REMEMBER_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

const loginFormSchema = z.object({
  username: z.string().trim().max(60),
  role: z.enum(['owner', 'staff']),
  pin: pinCodeSchema,
  rememberMe: z.boolean(),
});

type LoginFormValues = z.infer<typeof loginFormSchema>;

const ROLE_OPTIONS: {
  id: UserRole;
  title: string;
  summary: string;
  icon: typeof ShieldCheck;
  badgeColor: string;
}[] = [
  {
    id: 'owner',
    title: 'Business Owner',
    summary: 'Analytics, payroll & audit',
    icon: ShieldCheck,
    badgeColor: 'bg-[#172B3A] text-white',
  },
  {
    id: 'staff',
    title: 'Billing Staff',
    summary: 'POS, expenses & attendance',
    icon: UserCheck,
    badgeColor: 'bg-[#168C78] text-white',
  },
];

function handleNumericKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const allowed = [
    'Backspace',
    'Delete',
    'Tab',
    'Escape',
    'Enter',
    'ArrowLeft',
    'ArrowRight',
    'Home',
    'End',
  ];
  if (allowed.includes(e.key)) return;
  if (!/^\d$/.test(e.key)) {
    e.preventDefault();
  }
}

export function LoginScreen() {
  const { db, loginWithPin, setupInitialPins } = useHotel();
  const prefersReduced = useReducedMotion();
  const savedPref = useRef<SavedLoginPref>(loadLoginPreference()).current;

  const [showPin, setShowPin] = useState(false);
  const [showDemoHints, setShowDemoHints] = useState(true);
  const [setupOpen, setSetupOpen] = useState(false);
  const [authError, setAuthError] = useState<string | undefined>();
  const [shakeCount, setShakeCount] = useState(0);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [mobileImageError, setMobileImageError] = useState(false);

  const pinInputRef = useRef<HTMLInputElement | null>(null);
  const submitGuardRef = useRef(false);
  const submitTimerRef = useRef<number | null>(null);

  const {
    handleSubmit,
    watch,
    setValue,
    clearErrors,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      username: '',
      role: savedPref.role,
      pin: '',
      rememberMe: savedPref.rememberMe,
    },
    mode: 'onSubmit',
  });

  const selectedRole = watch('role');
  const usernameValue = watch('username') || '';
  const pinValue = watch('pin');
  const rememberMe = watch('rememberMe');

  useEffect(() => {
    return () => {
      if (submitTimerRef.current !== null) {
        window.clearTimeout(submitTimerRef.current);
      }
    };
  }, []);

  const handleRoleSelect = (nextRole: UserRole) => {
    if (isAuthenticating) return;
    setValue('role', nextRole);
    setValue('pin', '');
    clearErrors('pin');
    setAuthError(undefined);
    window.setTimeout(() => {
      pinInputRef.current?.focus();
    }, 20);
  };

  const handlePinChange = (rawValue: string) => {
    const clean = rawValue.replace(/\D/g, '').slice(0, 4);
    setValue('pin', clean, { shouldValidate: false });
    if (errors.pin) clearErrors('pin');
    if (authError) setAuthError(undefined);
  };

  const handleFillDemoPin = () => {
    if (isAuthenticating) return;
    const demoPin = selectedRole === 'owner' ? '1234' : '5678';
    setValue('pin', demoPin, { shouldValidate: false });
    clearErrors('pin');
    setAuthError(undefined);
    pinInputRef.current?.focus();
  };

  const onValidSubmit = (values: LoginFormValues) => {
    if (submitGuardRef.current || isAuthenticating) return;
    submitGuardRef.current = true;
    setIsAuthenticating(true);
    setAuthError(undefined);

    submitTimerRef.current = window.setTimeout(async () => {
      try {
        const result = await loginWithPin(values.role, values.pin, values.username);
        if (result.ok) {
          saveLoginPreference({ rememberMe: values.rememberMe, role: values.role });
        } else {
          setAuthError(
            result.error || 'The 4-digit PIN entered is incorrect. Please check and try again.'
          );
          setShakeCount((c) => c + 1);
          setValue('pin', '');
          window.setTimeout(() => {
            pinInputRef.current?.focus();
          }, 30);
        }
      } finally {
        submitGuardRef.current = false;
        setIsAuthenticating(false);
      }
    }, 150);
  };

  const onInvalidSubmit = () => {
    setShakeCount((c) => c + 1);
    pinInputRef.current?.focus();
  };

  const activeErrorMessage = errors.pin?.message || authError;
  const currentDemoPin = selectedRole === 'owner' ? '1234' : '5678';

  return (
    <div className="min-h-screen bg-[#F5F7F6] grid lg:grid-cols-12">
      {/* Left Split-Screen Editorial Showcase */}
      <LoginShowcasePanel
        hotelName={db.settings.hotel_name}
        address={db.settings.address}
        gstin={db.settings.gstin}
        tableCount={db.settings.table_count}
        roomCount={db.settings.room_count}
        menuCount={db.menu_items.length}
      />

      {/* Right Authentication Workspace */}
      <main className="lg:col-span-6 xl:col-span-5 relative flex flex-col justify-between min-h-screen bg-[#F5F7F6] overflow-x-hidden">
        {/* Subtle Ambient Background Accent */}
        <div
          className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(223,243,237,0.8),transparent_55%)] pointer-events-none"
          aria-hidden="true"
        />

        {/* Mobile & Tablet Boutique Header */}
        <div className="lg:hidden relative bg-[#172B3A] text-white px-5 py-6 overflow-hidden">
          {!mobileImageError && (
            <img
              src={HERO_DINING_IMAGE}
              alt={`${db.settings.hotel_name} dining room`}
              referrerPolicy="no-referrer"
              onError={() => setMobileImageError(true)}
              className="absolute inset-0 w-full h-full object-cover opacity-30"
            />
          )}
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#172B3A]/95 via-[#172B3A]/85 to-[#172B3A]/75"
            aria-hidden="true"
          />
          <div className="relative z-10 flex items-center justify-between gap-4 max-w-md mx-auto">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#168C78] ring-1 ring-white/20 flex items-center justify-center shrink-0">
                <ChefHat className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-base font-bold tracking-tight truncate">
                  Hotel Meals Manager
                </p>
                <p className="text-xs text-[#DFF3ED]/85 truncate">{db.settings.hotel_name}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSetupOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DFF3ED] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              PIN Setup
            </button>
          </div>
        </div>

        {/* Centered Login Card */}
        <div className="relative z-10 flex-1 flex items-center justify-center px-4 py-8 sm:px-8 sm:py-10">
          <FadeContent className="w-full max-w-[440px]">
            <motion.div
              key={shakeCount}
              animate={
                shakeCount > 0 && !prefersReduced
                  ? { x: [0, -6, 6, -4, 4, 0] }
                  : { x: 0 }
              }
              transition={{ duration: 0.32, ease: 'easeOut' }}
              className="bg-white border border-[#DCE7E3] rounded-2xl p-6 sm:p-8 shadow-[0_18px_45px_-28px_rgba(23,43,58,0.22)]"
            >
              {/* Card Header */}
              <div className="flex items-start justify-between gap-4 mb-6">
                <div>
                  <p className="text-xs font-semibold text-[#168C78]">{db.settings.hotel_name}</p>
                  <h2 className="font-display text-[22px] sm:text-2xl font-bold text-[#172B3A] mt-1 tracking-tight">
                    Sign in to workspace
                  </h2>
                  <p className="text-[13px] font-normal text-[#7B8790] mt-1">
                    Choose your role and enter your 4-digit access PIN.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSetupOpen(true)}
                  className="hidden lg:inline-flex items-center gap-1.5 text-xs font-semibold text-[#168C78] hover:text-[#127564] hover:underline whitespace-nowrap shrink-0 pt-1 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  PIN Setup
                </button>
              </div>

              <form onSubmit={handleSubmit(onValidSubmit, onInvalidSubmit)} noValidate className="space-y-5">
                {/* Role Selection Cards */}
                <div>
                  <Label className="mb-2">Select Access Role</Label>
                  <div
                    role="radiogroup"
                    aria-label="Access role"
                    className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                  >
                    {ROLE_OPTIONS.map((option) => {
                      const active = selectedRole === option.id;
                      const Icon = option.icon;
                      return (
                        <GlareHover
                          key={option.id}
                          glareColor="#168C78"
                          glareOpacity={0.09}
                          transitionDuration={500}
                          className="rounded-xl"
                        >
                          <button
                            type="button"
                            role="radio"
                            aria-checked={active}
                            disabled={isAuthenticating}
                            onClick={() => handleRoleSelect(option.id)}
                            className={cn(
                              'relative w-full p-3.5 rounded-xl border text-left transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#168C78]/40 disabled:opacity-60 disabled:cursor-not-allowed',
                              active
                                ? 'border-[#168C78] bg-[#DFF3ED]/40'
                                : 'border-[#DCE7E3] bg-white hover:bg-[#F5F7F6] hover:border-[#168C78]/45'
                            )}
                          >
                            {active && (
                              <motion.span
                                layoutId="auth-role-active-ring"
                                transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                                className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-[#168C78]/45"
                                aria-hidden="true"
                              />
                            )}
                            <div className="relative z-10 flex items-center justify-between mb-2.5">
                              <div
                                className={cn(
                                  'w-8 h-8 rounded-lg flex items-center justify-center transition-colors',
                                  active ? option.badgeColor : 'bg-[#F5F7F6] text-[#263746]'
                                )}
                              >
                                <Icon className="w-4 h-4" />
                              </div>
                              <span
                                className={cn(
                                  'w-4 h-4 rounded-full border flex items-center justify-center transition-colors',
                                  active
                                    ? 'bg-[#168C78] border-[#168C78] text-white'
                                    : 'border-[#DCE7E3] bg-white text-transparent'
                                )}
                                aria-hidden="true"
                              >
                                <Check className="w-2.5 h-2.5 stroke-[3]" />
                              </span>
                            </div>
                            <p className="relative z-10 text-sm font-semibold text-[#172B3A]">
                              {option.title}
                            </p>
                            <p className="relative z-10 text-xs font-normal text-[#7B8790] mt-0.5 leading-snug">
                              {option.summary}
                            </p>
                          </button>
                        </GlareHover>
                      );
                    })}
                  </div>
                </div>

                {/* Optional Username Input Field */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <Label htmlFor="login-username-input" className="mb-0">
                      Username
                    </Label>
                    <span className="text-[11px] font-medium text-[#7B8790]">
                      Optional (e.g. {selectedRole === 'owner' ? 'owner, owner1' : 'staff'})
                    </span>
                  </div>
                  <Input
                    id="login-username-input"
                    type="text"
                    autoComplete="username"
                    disabled={isAuthenticating}
                    value={usernameValue}
                    onChange={(e) => {
                      setValue('username', e.target.value, { shouldValidate: false });
                      if (authError) setAuthError(undefined);
                    }}
                    placeholder={selectedRole === 'owner' ? 'owner or owner1' : 'staff'}
                    className="h-10 rounded-xl border-[#DCE7E3] focus:border-[#168C78] focus:ring-4 focus:ring-[#168C78]/12"
                  />
                </div>

                {/* Standard Numeric PIN Input Field */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <Label htmlFor="login-pin-input" required className="mb-0">
                      4-Digit Access PIN
                    </Label>
                    <span className="text-[11px] font-medium text-[#7B8790] tabular-nums">
                      {pinValue.length}/4 digits
                    </span>
                  </div>

                  <div className="relative group">
                    <Lock className="w-4 h-4 text-[#7B8790] group-focus-within:text-[#168C78] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <Input
                      id="login-pin-input"
                      ref={pinInputRef}
                      type={showPin ? 'text' : 'password'}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoComplete="current-password"
                      maxLength={4}
                      disabled={isAuthenticating}
                      value={pinValue}
                      onKeyDown={handleNumericKeyDown}
                      onChange={(e) => handlePinChange(e.target.value)}
                      placeholder="Enter 4-digit PIN"
                      aria-invalid={Boolean(activeErrorMessage)}
                      aria-describedby={activeErrorMessage ? 'login-pin-error' : undefined}
                      className={cn(
                        'h-11 pl-10 pr-11 rounded-xl text-[15px] font-mono font-semibold tracking-[0.35em] placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-sm transition-all',
                        activeErrorMessage
                          ? 'border-[#E16D65] focus:border-[#E16D65] focus:ring-[#E16D65]/15'
                          : 'border-[#DCE7E3] focus:border-[#168C78] focus:ring-4 focus:ring-[#168C78]/12'
                      )}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin((v) => !v)}
                      aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                      aria-pressed={showPin}
                      disabled={isAuthenticating}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#7B8790] hover:text-[#172B3A] hover:bg-[#F5F7F6] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Subtle 4-segment visual fill bar */}
                  <div className="grid grid-cols-4 gap-1.5 mt-2" aria-hidden="true">
                    {[0, 1, 2, 3].map((slot) => {
                      const filled = slot < pinValue.length;
                      return (
                        <span
                          key={slot}
                          className={cn(
                            'h-1 rounded-full transition-colors duration-150',
                            activeErrorMessage
                              ? 'bg-[#E16D65]/40'
                              : filled
                              ? 'bg-[#168C78]'
                              : 'bg-[#DCE7E3]'
                          )}
                        />
                      );
                    })}
                  </div>

                  {/* Clear Validation / Error Alert */}
                  <AnimatePresence initial={false}>
                    {activeErrorMessage && (
                      <motion.div
                        id="login-pin-error"
                        role="alert"
                        initial={prefersReduced ? false : { opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={prefersReduced ? undefined : { opacity: 0, y: -4 }}
                        transition={{ duration: 0.16 }}
                        className="mt-2.5 flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C]"
                      >
                        <AlertCircle className="w-4 h-4 shrink-0 text-[#E16D65] mt-0.5" />
                        <span>{activeErrorMessage}</span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Remember Me & Demo Toggle Row */}
                <div className="flex items-center justify-between gap-3 pt-0.5">
                  <label className="inline-flex items-center gap-2.5 cursor-pointer select-none group">
                    <span className="relative flex items-center justify-center">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        disabled={isAuthenticating}
                        onChange={(e) => setValue('rememberMe', e.target.checked)}
                        className="peer sr-only"
                      />
                      <span
                        className={cn(
                          'w-4 h-4 rounded-[5px] border flex items-center justify-center transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#168C78]/35',
                          rememberMe
                            ? 'bg-[#168C78] border-[#168C78] text-white'
                            : 'bg-white border-[#DCE7E3] group-hover:border-[#168C78]/60 text-transparent'
                        )}
                      >
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    </span>
                    <span className="text-[13px] font-medium text-[#263746]">Remember me</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => setShowDemoHints((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7B8790] hover:text-[#172B3A] transition-colors cursor-pointer"
                  >
                    {showDemoHints ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        Hide demo PIN
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        Show demo PIN
                      </>
                    )}
                  </button>
                </div>

                {/* Submit Button with Loading State */}
                <Button
                  type="submit"
                  disabled={isAuthenticating}
                  className="group w-full h-11 rounded-xl text-sm font-semibold shadow-[0_8px_20px_-10px_rgba(22,140,120,0.65)] hover:shadow-[0_10px_24px_-10px_rgba(22,140,120,0.75)] transition-all"
                >
                  {isAuthenticating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <span>
                        Sign in as {selectedRole === 'owner' ? 'Business Owner' : 'Billing Staff'}
                      </span>
                      <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                    </>
                  )}
                </Button>
              </form>

              {/* Clean Hairline Demo Credentials Helper */}
              <AnimatePresence initial={false}>
                {showDemoHints && (
                  <motion.div
                    initial={prefersReduced ? false : { opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={prefersReduced ? undefined : { opacity: 0, height: 0 }}
                    transition={{ duration: 0.18 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-5 pt-4 border-t border-[#DCE7E3] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 text-[#7B8790]">
                        <span>
                          Demo {selectedRole === 'owner' ? 'Owner' : 'Staff'} PIN:
                        </span>
                        <span className="font-mono font-bold text-[#172B3A] tabular-nums">
                          {currentDemoPin}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={isAuthenticating}
                        onClick={handleFillDemoPin}
                        className="font-semibold text-[#168C78] hover:text-[#127564] hover:underline cursor-pointer disabled:opacity-50"
                      >
                        Auto-fill PIN
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </FadeContent>
        </div>

        {/* Quiet Footer */}
        <footer className="relative z-10 px-6 pb-5 pt-1 text-center text-xs font-normal text-[#7B8790]">
          <span>{db.settings.hotel_name}</span>
          <span aria-hidden="true" className="mx-2">
            ·
          </span>
          <span>Role-Secured Hospitality Workspace</span>
        </footer>
      </main>

      {/* Initial PIN Setup Dialog */}
      <PinSetupDialog
        open={setupOpen}
        onClose={() => setSetupOpen(false)}
        currentOwnerPin={db.settings.owner_pin}
        currentStaffPin={db.settings.staff_pin}
        onSavePins={(ownerPin, staffPin) => {
          setupInitialPins(ownerPin, staffPin);
          setValue('pin', '');
          clearErrors('pin');
          setAuthError(undefined);
        }}
      />
    </div>
  );
}

export function SessionExpiredOverlay() {
  const { role, unlockSessionWithPin, logout, db } = useHotel();
  const prefersReduced = useReducedMotion();
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [isUnlocking, setIsUnlocking] = useState(false);
  const unlockGuardRef = useRef(false);
  const unlockTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (unlockTimerRef.current !== null) {
        window.clearTimeout(unlockTimerRef.current);
      }
    };
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (unlockGuardRef.current || isUnlocking) return;

    const parsed = pinCodeSchema.safeParse(pin);
    if (!parsed.success) {
      setError('PIN must be exactly 4 digits.');
      return;
    }

    unlockGuardRef.current = true;
    setIsUnlocking(true);
    setError(undefined);

    unlockTimerRef.current = window.setTimeout(async () => {
      try {
        const res = await unlockSessionWithPin(pin);
        if (!res.ok) {
          setError(res.error || 'Invalid PIN for current session.');
          setPin('');
        }
      } finally {
        unlockGuardRef.current = false;
        setIsUnlocking(false);
      }
    }, 150);
  };

  const expectedDemoPin = role === 'owner' ? '1234' : '5678';

  return (
    <div className="fixed inset-0 z-50 bg-[#172B3A]/85 backdrop-blur-xs flex items-center justify-center p-4">
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md bg-white border border-[#DCE7E3] rounded-2xl p-6 sm:p-8 shadow-xl"
      >
        <div className="text-center">
          <div className="w-11 h-11 rounded-xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center mx-auto mb-3">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="font-display text-xl font-bold text-[#172B3A]">
            Session Locked
          </h2>
          <p className="text-[13px] font-normal text-[#7B8790] mt-1.5 mb-6">
            Re-enter the {role === 'owner' ? 'Business Owner' : 'Billing Staff'} PIN to resume{' '}
            {db.settings.hotel_name} (Demo PIN:{' '}
            <span className="font-mono font-bold text-[#168C78] tabular-nums">
              {expectedDemoPin}
            </span>
            ).
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <Label htmlFor="unlock-pin-input" required>
              4-Digit Access PIN
            </Label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#7B8790] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                id="unlock-pin-input"
                autoFocus
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="current-password"
                maxLength={4}
                disabled={isUnlocking}
                value={pin}
                onKeyDown={handleNumericKeyDown}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                  setError(undefined);
                }}
                placeholder="Enter 4-digit PIN"
                className="h-11 pl-10 pr-11 rounded-xl font-mono font-semibold tracking-[0.35em] placeholder:font-sans placeholder:font-normal placeholder:tracking-normal"
              />
              <button
                type="button"
                onClick={() => setShowPin((v) => !v)}
                aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#7B8790] hover:text-[#172B3A] hover:bg-[#F5F7F6] cursor-pointer"
              >
                {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-[#E16D65]" />
              <span>{error}</span>
            </div>
          )}

          <Button type="submit" disabled={isUnlocking} className="w-full h-11 rounded-xl">
            {isUnlocking ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Unlocking...</span>
              </>
            ) : (
              <span>Unlock Session</span>
            )}
          </Button>
        </form>

        <div className="mt-5 pt-4 border-t border-[#DCE7E3] flex justify-center">
          <Button variant="ghost" size="sm" onClick={logout} disabled={isUnlocking}>
            Switch Role / Sign Out
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
