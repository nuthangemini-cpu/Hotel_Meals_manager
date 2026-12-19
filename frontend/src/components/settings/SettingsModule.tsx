import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CheckCircle2,
  Database,
  Download,
  Edit3,
  KeyRound,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useHotel } from '../../context/HotelContext';
import { downloadJSONFile, formatINR, toISODate } from '../../lib/formatters';
import { hotelSettingsSchema, menuItemFormSchema, pinCodeSchema } from '../../lib/schemas';
import { backupService } from '../../services/hotelService';
import type { BackupBundle, DietaryType, MealPeriod, MenuItem } from '../../types/domain';
import { StatusBadge } from '../common/CommonWidgets';
import { FadeContent } from '../reactbits/FadeContent';
import { SpotlightCard } from '../reactbits/SpotlightCard';
import {
  Button,
  ConfirmationDialog,
  FieldError,
  FormDialog,
  Input,
  Label,
  SegmentedTabs,
  Select,
} from '../ui/Primitives';

type SettingsFormValues = {
  hotel_name: string;
  tagline?: string;
  address: string;
  gstin?: string;
  phone: string;
  email: string;
  gst_rate_pct: number;
  table_count: number;
  room_count: number;
  upi_id: string;
  bill_prefix: string;
  receipt_footer?: string;
  session_timeout_minutes: number;
};

type MenuFormValues = {
  name: string;
  category_id: string;
  description?: string;
  price: number;
  dietary_type: DietaryType;
  meal_periods: MealPeriod[];
  is_available: boolean;
};

export function SettingsModule() {
  const {
    db,
    updateHotelSettings,
    updateRolePin,
    upsertMenuItem,
    deleteMenuItem,
    exportBackup,
    restoreBackup,
    resetDemoData,
    notify,
  } = useHotel();

  const [tab, setTab] = useState<'business' | 'menu' | 'security' | 'data'>('business');

  // Menu Management state
  const [menuModalOpen, setMenuModalOpen] = useState(false);
  const [editingMenuItem, setEditingMenuItem] = useState<MenuItem | null>(null);
  const [deleteMenuTarget, setDeleteMenuTarget] = useState<MenuItem | null>(null);

  // PIN management state
  const [newOwnerPin, setNewOwnerPin] = useState('');
  const [newStaffPin, setNewStaffPin] = useState('');
  const [pinMsg, setPinMsg] = useState<string | undefined>();

  // Backup & Restore state
  const [pendingRestore, setPendingRestore] = useState<BackupBundle | null>(null);
  const [restoreError, setRestoreError] = useState<string | undefined>();
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const settingsForm = useForm<SettingsFormValues>({
    resolver: zodResolver(hotelSettingsSchema) as never,
    defaultValues: {
      hotel_name: db.settings.hotel_name,
      tagline: db.settings.tagline,
      address: db.settings.address,
      gstin: db.settings.gstin,
      phone: db.settings.phone,
      email: db.settings.email,
      gst_rate_pct: db.settings.gst_rate_pct,
      table_count: db.settings.table_count,
      room_count: db.settings.room_count,
      upi_id: db.settings.upi_id,
      bill_prefix: db.settings.bill_prefix,
      receipt_footer: db.settings.receipt_footer,
      session_timeout_minutes: db.settings.session_timeout_minutes,
    },
  });

  const menuForm = useForm<MenuFormValues>({
    resolver: zodResolver(menuItemFormSchema) as never,
    defaultValues: {
      name: '',
      category_id: db.categories[0]?.id || '',
      description: '',
      price: 250,
      dietary_type: 'veg',
      meal_periods: ['Lunch', 'Dinner'],
      is_available: true,
    },
  });

  const onSaveSettings = (vals: SettingsFormValues) => {
    updateHotelSettings(vals);
  };

  const openAddMenu = () => {
    setEditingMenuItem(null);
    menuForm.reset({
      name: '',
      category_id: db.categories[0]?.id || '',
      description: '',
      price: 250,
      dietary_type: 'veg',
      meal_periods: ['Lunch', 'Dinner'],
      is_available: true,
    });
    setMenuModalOpen(true);
  };

  const openEditMenu = (item: MenuItem) => {
    setEditingMenuItem(item);
    menuForm.reset({
      name: item.name,
      category_id: item.category_id,
      description: item.description,
      price: item.price,
      dietary_type: item.dietary_type,
      meal_periods: item.meal_periods,
      is_available: item.is_available,
    });
    setMenuModalOpen(true);
  };

  const onSaveMenu = (vals: MenuFormValues) => {
    upsertMenuItem({
      id: editingMenuItem?.id,
      name: vals.name,
      category_id: vals.category_id,
      description: vals.description || '',
      price: Number(vals.price),
      dietary_type: vals.dietary_type,
      meal_periods: vals.meal_periods,
      is_available: vals.is_available,
      image_url: editingMenuItem?.image_url,
    });
    setMenuModalOpen(false);
  };

  const handleUpdatePin = (targetRole: 'owner' | 'staff', value: string) => {
    const parsed = pinCodeSchema.safeParse(value);
    if (!parsed.success) {
      setPinMsg(parsed.error.issues[0]?.message);
      return;
    }
    updateRolePin(targetRole, parsed.data);
    setPinMsg(undefined);
    if (targetRole === 'owner') setNewOwnerPin('');
    else setNewStaffPin('');
  };

  const handleExportBackup = async () => {
    try {
      const bundle = await exportBackup();
      downloadJSONFile(`hotel-meals-backup-${toISODate()}.json`, bundle);
      notify({
        type: 'success',
        title: 'Backup snapshot exported',
        description: `Saved ${bundle.record_counts.bills} bills, ${bundle.record_counts.expenses} expenses & settings.`,
      });
    } catch {
      // Error toast is displayed by HotelContext
    }
  };

  const handleBackupFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const res = backupService.validateBackupJson(text);
      if (!res.ok || !res.bundle) {
        setRestoreError(res.error || 'Invalid backup file.');
        setPendingRestore(null);
      } else {
        setRestoreError(undefined);
        setPendingRestore(res.bundle);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-5">
      <SegmentedTabs
        value={tab}
        onChange={setTab}
        options={[
          { id: 'business', label: 'Business & Billing' },
          { id: 'menu', label: 'Menu Management', count: db.menu_items.length },
          { id: 'security', label: 'Security & PINs' },
          { id: 'data', label: 'Backup & Data' },
        ]}
      />

      {/* BUSINESS & BILLING CONFIGURATION */}
      {tab === 'business' && (
        <form
          onSubmit={settingsForm.handleSubmit(onSaveSettings)}
          className="bg-white border border-[#DCE7E3] rounded-xl p-6 space-y-6"
        >
          <div>
            <h3 className="font-display text-base font-bold text-[#172B3A]">Business Information</h3>
            <p className="text-[13px] font-normal text-[#7B8790] mt-0.5">
              Printed on tax receipts, invoices, and financial exports.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <div>
                <Label htmlFor="set-name" required>
                  Hotel / Bistro Name
                </Label>
                <Input id="set-name" {...settingsForm.register('hotel_name')} />
                <FieldError message={settingsForm.formState.errors.hotel_name?.message} />
              </div>
              <div>
                <Label htmlFor="set-tag">Tagline</Label>
                <Input id="set-tag" {...settingsForm.register('tagline')} />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="set-addr" required>
                  Registered Address
                </Label>
                <Input id="set-addr" {...settingsForm.register('address')} />
                <FieldError message={settingsForm.formState.errors.address?.message} />
              </div>
              <div>
                <Label htmlFor="set-gstin">GSTIN</Label>
                <Input id="set-gstin" className="font-mono" {...settingsForm.register('gstin')} />
              </div>
              <div>
                <Label htmlFor="set-phone" required>
                  Phone Number
                </Label>
                <Input id="set-phone" {...settingsForm.register('phone')} />
              </div>
              <div>
                <Label htmlFor="set-email" required>
                  Contact Email
                </Label>
                <Input id="set-email" type="email" {...settingsForm.register('email')} />
              </div>
            </div>
          </div>

          <div className="pt-5 border-t border-[#DCE7E3]">
            <h3 className="font-display text-base font-bold text-[#172B3A]">
              Billing &amp; POS Settings
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
              <div>
                <Label htmlFor="set-gst" required>
                  GST Percentage (%)
                </Label>
                <Input
                  id="set-gst"
                  type="number"
                  step="0.5"
                  {...settingsForm.register('gst_rate_pct')}
                />
              </div>
              <div>
                <Label htmlFor="set-tables" required>
                  Restaurant Tables
                </Label>
                <Input id="set-tables" type="number" {...settingsForm.register('table_count')} />
              </div>
              <div>
                <Label htmlFor="set-rooms" required>
                  Hotel Rooms
                </Label>
                <Input id="set-rooms" type="number" {...settingsForm.register('room_count')} />
              </div>
              <div>
                <Label htmlFor="set-upi" required>
                  Merchant UPI ID
                </Label>
                <Input id="set-upi" className="font-mono" {...settingsForm.register('upi_id')} />
              </div>
              <div>
                <Label htmlFor="set-prefix" required>
                  Bill Number Prefix
                </Label>
                <Input
                  id="set-prefix"
                  className="font-mono uppercase"
                  {...settingsForm.register('bill_prefix')}
                />
              </div>
              <div>
                <Label htmlFor="set-timeout" required>
                  Idle Lock Timeout (mins)
                </Label>
                <Input
                  id="set-timeout"
                  type="number"
                  {...settingsForm.register('session_timeout_minutes')}
                />
              </div>
              <div className="sm:col-span-3">
                <Label htmlFor="set-footer">Receipt Footer Message</Label>
                <Input id="set-footer" {...settingsForm.register('receipt_footer')} />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit">
              <CheckCircle2 className="w-4 h-4" />
              Save Business &amp; Billing Settings
            </Button>
          </div>
        </form>
      )}

      {/* MENU MANAGEMENT */}
      {tab === 'menu' && (
        <div className="space-y-4">
          <div className="pb-3 border-b border-[#DCE7E3] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-[#172B3A]">
                Restaurant &amp; Room-Service Menu
              </h3>
              <p className="text-[13px] font-normal text-[#7B8790] mt-0.5">
                Changes sync immediately with the POS counter.
              </p>
            </div>
            <Button size="sm" onClick={openAddMenu}>
              <Plus className="w-3.5 h-3.5" />
              Add Menu Item
            </Button>
          </div>

          <div className="bg-white border border-[#DCE7E3] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#F5F7F6] border-b border-[#DCE7E3] text-[12px] text-[#263746] font-semibold tracking-wide">
                    <th className="px-4 py-3">Dish Name</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3 text-right">Price</th>
                    <th className="px-4 py-3">Availability</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE7E3]/70">
                  {db.menu_items.map((item) => {
                    const cat = db.categories.find((c) => c.id === item.category_id)?.name || '—';
                    return (
                      <tr key={item.id} className="h-12 hover:bg-[#F5F7F6]/60">
                        <td className="px-4 py-3 font-semibold text-[#172B3A]">{item.name}</td>
                        <td className="px-4 py-3 font-normal text-[#7B8790]">{cat}</td>
                        <td className="px-4 py-3 font-normal capitalize">{item.dietary_type.replace('_', '-')}</td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-[#172B3A]">
                          {formatINR(item.price)}
                        </td>
                        <td className="px-4 py-2">
                          <StatusBadge
                            tone={item.is_available ? 'success' : 'neutral'}
                            label={item.is_available ? 'Available' : 'Paused'}
                          />
                        </td>
                        <td className="px-4 py-2 text-right">
                          <div className="inline-flex gap-1">
                            <Button size="sm" variant="ghost" onClick={() => openEditMenu(item)}>
                              <Edit3 className="w-3.5 h-3.5 text-[#168C78]" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setDeleteMenuTarget(item)}
                            >
                              <Trash2 className="w-3.5 h-3.5 text-[#E16D65]" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SECURITY & PINS */}
      {tab === 'security' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <FadeContent delay={0} className="bg-white border border-[#DCE7E3] hover:border-[#168C78]/45 transition-colors rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4.5 h-4.5 text-[#168C78]" />
              <h3 className="font-sans text-[15px] font-semibold text-[#172B3A]">
                Business Owner PIN
              </h3>
            </div>
            <p className="text-[13px] font-normal text-[#7B8790] leading-relaxed">
              Controls Owner sign-in and unlocking locked monthly salary sheets. Current PIN:{' '}
              <span className="font-mono font-bold text-[#172B3A]">{db.settings.owner_pin}</span>
            </p>
            <div className="flex gap-2">
              <Input
                type="password"
                inputMode="numeric"
                maxLength={4}
                placeholder="New 4-digit PIN"
                value={newOwnerPin}
                onChange={(e) => setNewOwnerPin(e.target.value.replace(/\D/g, ''))}
                className="font-mono tracking-widest"
              />
              <Button onClick={() => handleUpdatePin('owner', newOwnerPin)}>Update PIN</Button>
            </div>
          </FadeContent>

          <FadeContent delay={0.05} className="bg-white border border-[#DCE7E3] hover:border-[#168C78]/45 transition-colors rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4.5 h-4.5 text-[#168C78]" />
              <h3 className="font-sans text-[15px] font-semibold text-[#172B3A]">
                Billing Staff PIN
              </h3>
            </div>
            <p className="text-[13px] font-normal text-[#7B8790] leading-relaxed">
              Used by front-desk cashiers and restaurant captains. Current PIN:{' '}
              <span className="font-mono font-bold text-[#172B3A]">{db.settings.staff_pin}</span>
            </p>
            <div className="flex gap-2">
              <Input
                type="password"
                inputMode="numeric"
                maxLength={4}
                placeholder="New 4-digit PIN"
                value={newStaffPin}
                onChange={(e) => setNewStaffPin(e.target.value.replace(/\D/g, ''))}
                className="font-mono tracking-widest"
              />
              <Button onClick={() => handleUpdatePin('staff', newStaffPin)}>Update PIN</Button>
            </div>
          </FadeContent>

          {pinMsg && (
            <div className="md:col-span-2 text-xs font-medium text-[#E16D65]">{pinMsg}</div>
          )}

          <div className="md:col-span-2 bg-[#F5F7F6] border border-[#DCE7E3] rounded-xl p-4 text-[13px] font-normal text-[#263746] leading-relaxed">
            <strong className="font-semibold text-[#172B3A]">Architecture Security Note:</strong> Frontend role gating hides restricted screens for UX clarity. During Django REST Framework integration, API endpoints will validate JWT/session tokens and enforce backend permission classes on every request.
          </div>
        </div>
      )}

      {/* BACKUP, RESTORE & RESET */}
      {tab === 'data' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <SpotlightCard
            theme="light"
            spotlightColor="#168C78"
            intensity={0.11}
            borderGlow={0.5}
            className="p-5 flex flex-col justify-between space-y-4"
          >
            <div>
              <div className="flex items-center gap-2">
                <Database className="w-4.5 h-4.5 text-[#168C78]" />
                <h3 className="font-sans text-[15px] font-semibold text-[#172B3A]">
                  Export Full Backup
                </h3>
              </div>
              <p className="text-[13px] font-normal text-[#7B8790] mt-2 leading-relaxed">
                Download a complete, schema-versioned JSON snapshot of bills, refunds, expenses, invoices, staff, payroll locks, suppliers, and audit logs.
              </p>
            </div>
            <Button onClick={handleExportBackup}>
              <Download className="w-4 h-4" />
              Download JSON Backup
            </Button>
          </SpotlightCard>

          <SpotlightCard
            theme="light"
            spotlightColor="#168C78"
            intensity={0.11}
            borderGlow={0.5}
            className="p-5 flex flex-col justify-between space-y-4"
          >
            <div>
              <div className="flex items-center gap-2">
                <Upload className="w-4.5 h-4.5 text-[#168C78]" />
                <h3 className="font-sans text-[15px] font-semibold text-[#172B3A]">
                  Restore from Backup
                </h3>
              </div>
              <p className="text-[13px] font-normal text-[#7B8790] mt-2 leading-relaxed">
                Upload a previously exported JSON backup. The file is validated against the Zod database schema before applying.
              </p>
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleBackupFileSelect}
                className="mt-3 block w-full text-xs text-[#7B8790] file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-[#DCE7E3] file:text-xs file:font-semibold file:bg-[#F5F7F6] file:text-[#172B3A] hover:file:bg-[#DCE7E3]/50 cursor-pointer"
              />
              {restoreError && <p className="text-xs font-medium text-[#E16D65] mt-2">{restoreError}</p>}
              {pendingRestore && (
                <div className="mt-3 p-3 rounded-lg bg-[#DFF3ED]/60 border border-[#BBE5D7] text-xs space-y-1">
                  <p className="font-semibold text-[#172B3A]">Validated Snapshot Ready</p>
                  <p className="text-[#263746]">
                    {pendingRestore.record_counts.bills} bills · {pendingRestore.record_counts.expenses} expenses · {pendingRestore.record_counts.employees} staff
                  </p>
                </div>
              )}
            </div>
            <Button
              variant="secondary"
              disabled={!pendingRestore}
              onClick={() => {
                if (!pendingRestore) return;
                restoreBackup(pendingRestore);
                setPendingRestore(null);
              }}
            >
              Confirm &amp; Restore Snapshot
            </Button>
          </SpotlightCard>

          <SpotlightCard
            theme="light"
            spotlightColor="#E16D65"
            intensity={0.1}
            borderGlow={0.45}
            className="p-5 flex flex-col justify-between space-y-4"
          >
            <div>
              <div className="flex items-center gap-2">
                <RotateCcw className="w-4.5 h-4.5 text-[#E16D65]" />
                <h3 className="font-sans text-[15px] font-semibold text-[#172B3A]">
                  Reset Demo Data
                </h3>
              </div>
              <p className="text-[13px] font-normal text-[#7B8790] mt-2 leading-relaxed">
                Restores The Cedar Leaf Hotel &amp; Bistro dataset back to its clean 14-day initial demonstration state.
              </p>
            </div>
            <Button variant="danger" onClick={() => setResetConfirmOpen(true)}>
              <RotateCcw className="w-4 h-4" />
              Reset to Demo Dataset
            </Button>
          </SpotlightCard>
        </div>
      )}

      {/* Add / Edit Menu Item Modal */}
      <FormDialog
        open={menuModalOpen}
        onClose={() => setMenuModalOpen(false)}
        title={editingMenuItem ? `Edit ${editingMenuItem.name}` : 'Add Menu Item'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={menuForm.handleSubmit(onSaveMenu)} className="space-y-4">
          <div>
            <Label htmlFor="m-name" required>
              Dish / Beverage Name
            </Label>
            <Input id="m-name" {...menuForm.register('name')} />
            <FieldError message={menuForm.formState.errors.name?.message} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="m-cat" required>
                Category
              </Label>
              <Select id="m-cat" {...menuForm.register('category_id')}>
                {db.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="m-price" required>
                Price (₹)
              </Label>
              <Input id="m-price" type="number" step="1" {...menuForm.register('price')} />
              <FieldError message={menuForm.formState.errors.price?.message} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="m-diet" required>
                Dietary Type
              </Label>
              <Select id="m-diet" {...menuForm.register('dietary_type')}>
                <option value="veg">Vegetarian</option>
                <option value="non_veg">Non-Vegetarian</option>
                <option value="beverage">Beverage</option>
              </Select>
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-xs text-[#263746] cursor-pointer">
                <input type="checkbox" {...menuForm.register('is_available')} />
                Available on POS
              </label>
            </div>
          </div>
          <div>
            <Label htmlFor="m-desc">Short Description</Label>
            <Input id="m-desc" {...menuForm.register('description')} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setMenuModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Menu Item</Button>
          </div>
        </form>
      </FormDialog>

      <ConfirmationDialog
        open={Boolean(deleteMenuTarget)}
        onClose={() => setDeleteMenuTarget(null)}
        onConfirm={() => {
          if (deleteMenuTarget) deleteMenuItem(deleteMenuTarget.id);
        }}
        title="Delete Menu Item"
        message={`Remove "${deleteMenuTarget?.name}" from the POS menu? Historical bills referencing this dish remain intact.`}
        confirmLabel="Remove Dish"
      />

      <ConfirmationDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={resetDemoData}
        title="Confirm Demo Data Reset"
        message="This replaces your current local bills, expenses, attendance, and settings with the default Cedar Leaf Hotel demonstration records."
        confirmLabel="Reset Data"
      />
    </div>
  );
}
