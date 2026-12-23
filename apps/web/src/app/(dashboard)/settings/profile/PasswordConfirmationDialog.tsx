'use client';

import { Button } from '@/app/_components/ui/button';
import { Checkbox } from '@/app/_components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/app/_components/ui/dialog';
import { Input } from '@/app/_components/ui/input';
import { Label } from '@/app/_components/ui/label';
import { passwordSchema } from '@/lib/validators/auth';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import * as z from 'zod';

interface PasswordConfirmationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  onConfirm: (password: string, revokeOtherSessions: boolean) => Promise<void>;
  userLoginMethod?: string;
}

// Add validation schema
const confirmationSchema = z.object({
  password: passwordSchema,
});

type ConfirmationSchema = z.infer<typeof confirmationSchema>;

export default function PasswordConfirmationDialog({
  open,
  onOpenChange,
  title,
  onConfirm,
  userLoginMethod,
}: PasswordConfirmationDialogProps) {

  const [isLoading, setIsLoading] = useState(false);
  const [revokeOtherSessions, setRevokeOtherSessions] = useState(true);

  const form = useForm<ConfirmationSchema>({
    resolver: zodResolver(confirmationSchema),
    defaultValues: {
      password: '',
    },
  });

  const handleConfirmClick = async (data: ConfirmationSchema) => {
    try {
      setIsLoading(true);
      await onConfirm(data.password, revokeOtherSessions);
    } catch (error) {
      console.error('Error confirming password:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDialogClose = () => {
    form.reset();
    setRevokeOtherSessions(true);
    onOpenChange(false);
  };

  // If user doesn't have a password set up
  if (userLoginMethod && userLoginMethod !== 'credential') {
    return (
      <Dialog open={open} onOpenChange={handleDialogClose}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="mb-4 text-2xl font-semibold">
              Password Required
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p>You need to set up a password first. Please:</p>
            <ol className="list-decimal pl-4 space-y-2">
              <li>Sign out of your account</li>
              <li>Click "Forgot Password" on the login page</li>
              <li>Follow the steps to create a new password</li>
              <li>Sign back in with your email and new password</li>
            </ol>
          </div>
          <DialogFooter>
            <Button onClick={handleDialogClose}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleDialogClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="mb-4 text-2xl font-semibold">
            {title}
          </DialogTitle>
        </DialogHeader>
        <form
          onSubmit={form.handleSubmit(handleConfirmClick)}
          className="space-y-4"
        >
          <div className="space-y-2">
            <Label htmlFor="password">
              Please enter your password to continue
            </Label>
            <Input
              id="password"
              type="password"
              {...form.register('password')}
              placeholder="Enter your password"
            />
            {form.formState.errors.password && (
              <p className="text-sm text-destructive">
                {form.formState.errors.password.message}
              </p>
            )}
          </div>
          <div className="flex items-center space-x-2">
            <Checkbox
              id="revoke-sessions"
              checked={revokeOtherSessions}
              onCheckedChange={(checked) =>
                setRevokeOtherSessions(checked as boolean)
              }
            />
            <Label htmlFor="revoke-sessions" className="text-sm">
              Sign out from all other devices
            </Label>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={handleDialogClose}
              disabled={isLoading}
              type="button"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? 'Confirming...' : 'Confirm'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
