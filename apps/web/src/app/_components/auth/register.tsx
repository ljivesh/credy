'use client';
import { Button } from '@/app/_components/ui/button';
import { CardContent, CardHeader, CardTitle } from '@/app/_components/ui/card';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/app/_components/ui/form';
import { Input } from '@/app/_components/ui/input';
import { PasswordInput } from '@/app/_components/ui/password-input';
import { useAuthStore } from '@/lib/store/auth-store';

import { type RegisterSchema, registerSchema } from '@/lib/validators/auth';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Loading03Icon } from 'hugeicons-react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { register } from './auth-mutations';

export default function RegisterForm() {
  const {
    setCurrentStage,
    email,
    setEmail,
    firstName,
    setFirstName,
    lastName,
    setLastName,
  } = useAuthStore();


  const router = useRouter();

  const form = useForm<RegisterSchema>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      email: email || '',
      password: '',
      firstName: firstName || '',
      lastName: lastName || '',
    },
  });

  const mutation = useMutation({
    mutationFn: (values: RegisterSchema) => register(values),
    onSuccess: () => {
      setCurrentStage('complete');
      router.refresh();
    },
    onError: (error: Error) => {
      form.setError('root', { message: error.message });
    },
  });

  function onSubmit(values: RegisterSchema) {
    setEmail(values.email);
    setFirstName(values.firstName);
    setLastName(values.lastName);

    mutation.mutate(values);
  }

  const isLoading = mutation.isPending;

  return (
    <div className="mx-auto flex min-w-[350px] max-w-[400px]">
      <div className="w-full max-w-md">
        <CardHeader className="flex space-y-1 text-left">
          <div className="flex flex-col justify-center">
            <CardTitle className="font-semibold text-2xl tracking-tight">
              Register with email
            </CardTitle>
            <p className="mt-1 text-muted-foreground text-sm">
              Register using your email address.
            </p>
          </div>
        </CardHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  name="firstName"
                  control={form.control}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>First Name</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder="First Name"
                          disabled={isLoading}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  name="lastName"
                  control={form.control}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Last Name</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder="Last Name"
                          disabled={isLoading}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                name="email"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder="Enter your email"
                        type="email"
                        disabled={isLoading}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                name="password"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Password</FormLabel>
                    <FormControl>
                      <PasswordInput
                        {...field}
                        placeholder="Enter your password"
                        disabled={isLoading}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {form.formState.errors.root && (
                <p className="text-red-500">
                  {form.formState.errors.root.message}
                </p>
              )}
              <Button
                type="submit"
                className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loading03Icon className="mr-2 h-4 w-4 animate-spin" />
                    Creating account...
                  </>
                ) : (
                  'Create my account'
                )}
              </Button>
            </CardContent>
          </form>
        </Form>
      </div>
    </div>
  );
}
