'use client';

import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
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
import { authClient } from '@/lib/auth-client';

interface DeleteAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function DeleteAccountDialog({ open, onOpenChange }: DeleteAccountDialogProps) {
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [password, setPassword] = useState('');
  const deleteAccountMutation = useMutation({
    mutationFn: async () => {
      // better-auth deletes the account only if the current password matches
      const { error } = await authClient.deleteUser({ password });
      if (error) {
        throw new Error(error.message || 'Failed to delete account');
      }
    },
    onSuccess: () => {
      toast.success('Your account has been deleted.');
      localStorage.clear();
      sessionStorage.clear();
      window.location.href = '/';
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to delete account');
    },
    onSettled: () => {
      setPassword('');
    },
  });

  const handleDeleteAccount = () => {
    deleteAccountMutation.mutate();
  };

  const handleDialogClose = () => {
    setIsConfirmed(false);
    setPassword('');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleDialogClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="mb-4 font-semibold text-2xl">
            Are you sure?
          </DialogTitle>
        </DialogHeader>
        <div>
          <ul className="mb-4 list-outside list-disc space-y-2 pl-4 text-base text-gray-600 dark:text-gray-400">
            <li>This action cannot be undone.</li>
            <li>
              All of your data will be permanently erased from our systems and
              there will be no way to recover it.
            </li>
          </ul>
        </div>
        <div className="mb-4 flex items-center space-x-2">
          <Checkbox
            id="confirm-delete"
            checked={isConfirmed}
            onCheckedChange={(checked) => setIsConfirmed(checked as boolean)}
          />
          <Label
            htmlFor="confirm-delete"
            className="font-medium text-red-500 text-sm"
          >
            I understand that this action is irreversible
          </Label>
        </div>
        <div className="mb-4 space-y-2">
          <Label htmlFor="delete-password">Current password</Label>
          <Input
            id="delete-password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={deleteAccountMutation.isPending}
          />
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={handleDialogClose}
            disabled={deleteAccountMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleDeleteAccount}
            disabled={
              !isConfirmed || !password || deleteAccountMutation.isPending
            }
          >
            {deleteAccountMutation.isPending
              ? 'Deleting account...'
              : 'Delete Account'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function DeleteAccount() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const handleDialogChange = (open: boolean) => {
    setIsDialogOpen(open);
  };

  return (
    <>
      <div className="space-y-6">
        <div>
          <h2 className="mb-1 font-bold text-2xl">Danger Zone</h2>
          <p className="mb-6 font-medium text-muted-foreground text-sm">
            Irreversible and destructive actions
          </p>

          <div className="rounded-lg border border-destructive/50 p-6">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <h3 className="font-semibold text-lg">Delete Account</h3>
                <p className="text-muted-foreground text-sm">
                  Permanently delete your account and all associated data
                </p>
              </div>
              <Button
                variant="destructive"
                onClick={() => setIsDialogOpen(true)}
                className="w-full sm:w-auto"
              >
                Delete Account
              </Button>
            </div>
          </div>
        </div>
      </div>
      <DeleteAccountDialog
        open={isDialogOpen}
        onOpenChange={handleDialogChange}
      />
    </>
  );
}
