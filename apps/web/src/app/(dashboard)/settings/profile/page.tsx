'use client';
import PasswordConfirmationDialog from '@/app/(dashboard)/settings/profile/PasswordConfirmationDialog';
import { Button } from '@/app/_components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/app/_components/ui/form';
import { Input } from '@/app/_components/ui/input';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from '@/app/_components/ui/avatar';
import { useClientSession } from '@/hooks/use-auth-session';
import { authClient } from '@/lib/auth-client';
import { useAuthStore } from '@/lib/store/auth-store';
import { isValidUrl, titleCase } from '@/lib/utils';
import {
  type AccountUpdateSchema,
  accountUpdateSchema,
} from '@/lib/validators/auth';
import { getLoginMethod } from '@/server/utils';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loading03Icon } from 'hugeicons-react';
import { redirect } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

export default function ProfileSettings() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [buttonText, setButtonText] = useState('Save Changes');
  const { userLoginMethod, setUserLoginMethod } = useAuthStore();

  const { isAuthenticated, user } = useClientSession();

  if (!isAuthenticated) {
    redirect('/dashboard');
  }

  useEffect(() => {
    const userLoginMethod = async () => {
      if (user?.id) {
        const loginMethod = await getLoginMethod();
        setUserLoginMethod(loginMethod);
      }
    };
    userLoginMethod();
  }, [user?.id, setUserLoginMethod]);

  const name = user?.name;
  const firstName = user?.name?.split(' ')[0];
  const lastName = user?.name?.split(' ')[1];
  const email = user?.email;
  const profileImageUrl =
    user?.image && isValidUrl(user.image)
      ? user.image
      : `https://ui-avatars.com/api/?name=${name ?? ''}`;

  const form = useForm<AccountUpdateSchema>({
    resolver: zodResolver(accountUpdateSchema),
    defaultValues: {
      firstName: firstName ?? '',
      lastName: lastName ?? '',
      displayName: name ?? '',
      primaryEmail: email ?? '',
      password: '',
    },
    mode: 'onChange',
  });

  const [showPasswordConfirmation, setShowPasswordConfirmation] =
    useState(false);
  const [pendingFormData, setPendingFormData] = useState<{
    newPassword?: string;
    name?: string;
  } | null>(null);

  const handleProfileSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    // Validate all fields using react-hook-form
    const isValid = await form.trigger();
    if (!isValid) {
      return;
    }

    setIsSubmitting(true);
    setButtonText('Saving Changes...');

    try {
      const values = form.getValues();
      const newPassword = values.password;
      const firstName = values.firstName;
      const lastName = values.lastName;

      // If there's a password change, show confirmation dialog
      if (newPassword) {
        setShowPasswordConfirmation(true);
        setPendingFormData({
          newPassword,
          name: firstName && lastName ? `${firstName} ${lastName}` : undefined,
        });
        return;
      }

      // If only name is being updated
      if (firstName || lastName) {
        await authClient.updateUser({
          name: `${firstName} ${lastName}`.trim(),
        });
      }

      toast.success('Profile updated successfully');
    } catch (error) {
      toast.error('Failed to update profile');
      console.error('Error updating profile:', error);
    } finally {
      setIsSubmitting(false);
      setButtonText('Save Changes');
    }
  };

  const handlePasswordConfirm = async (
    currentPassword: string,
    revokeOtherSessions: boolean
  ) => {
    if (!pendingFormData) return;

    try {
      // If there's a password change, handle it
      if (pendingFormData.newPassword) {
        const passwordResponse = await authClient.changePassword({
          newPassword: pendingFormData.newPassword,
          currentPassword,
          revokeOtherSessions,
        });

        if (passwordResponse.error) {
          toast.error(
            passwordResponse.error.message || 'Failed to update password'
          );
          return;
        }
      }

      // If there's also a name change, handle it
      if (pendingFormData.name) {
        const userResponse = await authClient.updateUser({
          name: pendingFormData.name,
        });

        if (userResponse.error) {
          toast.error(userResponse.error.message || 'Failed to update profile');
          return;
        }
      }

      // Clear pending data and close dialog only on success
      setPendingFormData(null);
      setShowPasswordConfirmation(false);
      toast.success('Profile updated successfully');
    } catch (error) {
      if (error instanceof Error) {
        toast.error(error.message);
      } else {
        toast.error('An unexpected error occurred. Please try again.');
      }
      console.error('Error updating profile:', error);
    }
  };

  return (
    <div>
      <Form {...form}>
        <form onSubmit={handleProfileSubmit} className="space-y-6">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="mb-1 text-2xl font-bold">Personal Info</h2>
              <p className="text-sm font-medium text-muted-foreground">
                Update your personal details here
              </p>
            </div>
            <Button
              type="submit"
              disabled={!form.formState.isDirty || isSubmitting}
              className="w-full sm:w-auto"
            >
              {isSubmitting ? (
                <>
                  <Loading03Icon className="mr-2 h-4 w-4 animate-spin" />
                  {buttonText}
                </>
              ) : (
                buttonText
              )}
            </Button>
          </div>

          {form.formState.errors.root && (
            <p className="text-sm text-red-500">
              {form.formState.errors.root.message}
            </p>
          )}

          <div className="space-y-6">
            <div
              className="flex flex-col gap-4 sm:flex-row sm:items-center"
              id="name"
            >
              <FormLabel className="w-full sm:w-1/2 font-medium">
                Name
              </FormLabel>
              <div className="grid w-full sm:w-1/2 grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="firstName"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Input
                          placeholder="First Name"
                          className="h-12"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="lastName"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Input
                          placeholder="Last Name"
                          className="h-12"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <FormLabel className="w-full sm:w-1/2 font-medium">
                Email Address
                <p className="mt-2 text-sm text-gray-500">
                  (Logged in with {titleCase(userLoginMethod ?? '')})
                  {/* TODO: Add other providers */}
                  {/* (Logged in with{" "}
                    {user.oauthProviders.map((provider) => provider.id)}) */}
                </p>
              </FormLabel>
              <FormField
                control={form.control}
                name="primaryEmail"
                render={({ field }) => (
                  <FormItem className="w-full sm:w-1/2">
                    <FormControl>
                      <Input
                        type="email"
                        className="h-12"
                        disabled={true}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <FormLabel className="w-full sm:w-1/2 font-medium">
                Create New Password
              </FormLabel>
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem className="w-full sm:w-1/2">
                    <FormControl>
                      <Input
                        type="password"
                        placeholder="Enter new password"
                        className="h-12"
                        disabled={form.formState.isSubmitting}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            {/* //profile picture */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <FormLabel className="w-full sm:w-1/2">
                Profile Photo
                <p className="mt-2 text-sm text-gray-500">
                  Only visible to you.
                </p>
              </FormLabel>
              <div className="w-full sm:w-1/2">
                <Avatar className="h-20 w-20">
                  <AvatarImage src={profileImageUrl} alt={name ?? 'Profile'} />
                  <AvatarFallback>{name?.[0]}</AvatarFallback>
                </Avatar>
              </div>
            </div>
          </div>
        </form>
      </Form>

      <PasswordConfirmationDialog
        open={showPasswordConfirmation}
        onOpenChange={setShowPasswordConfirmation}
        title="Confirm Current Password"
        onConfirm={handlePasswordConfirm}
        userLoginMethod={userLoginMethod ?? ''}
      />
    </div>
  );
}
