import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound } from 'lucide-react';
import { pinCodeSchema } from '../../lib/schemas';
import { Button, FieldError, FormDialog, Input, Label } from '../ui/Primitives';

interface PinSetupDialogProps {
  open: boolean;
  onClose: () => void;
  currentOwnerPin: string;
  currentStaffPin: string;
  onSavePins: (ownerPin: string, staffPin: string) => void;
}

export function PinSetupDialog({
  open,
  onClose,
  currentOwnerPin,
  currentStaffPin,
  onSavePins,
}: PinSetupDialogProps) {
  const [newOwnerPin, setNewOwnerPin] = useState(currentOwnerPin);
  const [newStaffPin, setNewStaffPin] = useState(currentStaffPin);
  const [showOwnerPin, setShowOwnerPin] = useState(false);
  const [showStaffPin, setShowStaffPin] = useState(false);
  const [setupError, setSetupError] = useState<string | undefined>();

  useEffect(() => {
    if (open) {
      setNewOwnerPin(currentOwnerPin);
      setNewStaffPin(currentStaffPin);
      setSetupError(undefined);
      setShowOwnerPin(false);
      setShowStaffPin(false);
    }
  }, [open, currentOwnerPin, currentStaffPin]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const o = pinCodeSchema.safeParse(newOwnerPin);
    const s = pinCodeSchema.safeParse(newStaffPin);
    if (!o.success || !s.success) {
      setSetupError('Both Business Owner and Billing Staff PINs must be exactly 4 numeric digits.');
      return;
    }
    if (newOwnerPin === newStaffPin) {
      setSetupError('Business Owner and Billing Staff PINs must be distinct.');
      return;
    }
    onSavePins(newOwnerPin, newStaffPin);
    setSetupError(undefined);
    onClose();
  };

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title="Configure Role Access PINs"
      description="Set custom 4-digit numeric PINs for Business Owner and Billing Staff authentication."
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="setup-owner-pin" required>
            Business Owner PIN (4 digits)
          </Label>
          <div className="relative">
            <KeyRound className="w-4 h-4 text-[#7B8790] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              id="setup-owner-pin"
              type={showOwnerPin ? 'text' : 'password'}
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={4}
              autoComplete="off"
              placeholder="Enter 4-digit Owner PIN"
              value={newOwnerPin}
              onChange={(e) => {
                setNewOwnerPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                setSetupError(undefined);
              }}
              className="pl-9 pr-10 font-mono tracking-[0.25em] placeholder:font-sans placeholder:tracking-normal"
            />
            <button
              type="button"
              onClick={() => setShowOwnerPin((prev) => !prev)}
              aria-label={showOwnerPin ? 'Hide Owner PIN' : 'Show Owner PIN'}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-[#7B8790] hover:text-[#172B3A] hover:bg-[#F5F7F6] transition-colors cursor-pointer"
            >
              {showOwnerPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div>
          <Label htmlFor="setup-staff-pin" required>
            Billing Staff PIN (4 digits)
          </Label>
          <div className="relative">
            <KeyRound className="w-4 h-4 text-[#7B8790] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              id="setup-staff-pin"
              type={showStaffPin ? 'text' : 'password'}
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={4}
              autoComplete="off"
              placeholder="Enter 4-digit Staff PIN"
              value={newStaffPin}
              onChange={(e) => {
                setNewStaffPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                setSetupError(undefined);
              }}
              className="pl-9 pr-10 font-mono tracking-[0.25em] placeholder:font-sans placeholder:tracking-normal"
            />
            <button
              type="button"
              onClick={() => setShowStaffPin((prev) => !prev)}
              aria-label={showStaffPin ? 'Hide Staff PIN' : 'Show Staff PIN'}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-[#7B8790] hover:text-[#172B3A] hover:bg-[#F5F7F6] transition-colors cursor-pointer"
            >
              {showStaffPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <FieldError message={setupError} />

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Save PINs</Button>
        </div>
      </form>
    </FormDialog>
  );
}
