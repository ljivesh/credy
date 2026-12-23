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
import { type LoginSchema, loginSchema } from '@/lib/validators/auth';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Loading03Icon } from 'hugeicons-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { login } from './auth-mutations';

export default function LoginForm() {
  const [error, setError] = useState('');
  const { setCurrentStage } = useAuthStore();
  const router = useRouter();
  const form = useForm<LoginSchema>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const mutation = useMutation({
    mutationFn: (values: LoginSchema) => login(values),
    onSuccess: () => {
      setCurrentStage('complete');
      router.refresh();
    },
    onError: (error: Error) => {
      setError(error.message);
    },
  });

  function onSubmit(values: LoginSchema) {
    setError('');
    mutation.mutate(values);
  }

  // Use mutation loading state instead of local state
  const isLoading = mutation.isPending;

  return (
    <div className="mx-auto flex w-full min-w-[280px] max-w-[400px] px-4 sm:px-0">
      <div className="w-full">
        <CardHeader className="flex space-y-1 px-4 text-left sm:px-6">
          <div className="flex flex-col justify-center">
            <CardTitle className="font-semibold text-2xl tracking-tight">
              Login with email
            </CardTitle>
            <p className="mt-1 text-muted-foreground text-sm">
              Login using your email address.
            </p>
          </div>
        </CardHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <CardContent className="space-y-4 px-4 sm:px-6">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email or Username</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        onChange={(e) => {
                          field.onChange(e);
                        }}
                        placeholder="Enter email or username"
                        type="email"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Password</FormLabel>
                    <FormControl>
                      <PasswordInput
                        {...field}
                        placeholder="Enter your password"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex justify-start">
                {error && <p className="text-red-500">{error}</p>}
              </div>
              <Button
                type="submit"
                className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loading03Icon className="mr-2 h-4 w-4 animate-spin" />
                    Logging in...
                  </>
                ) : (
                  'Login'
                )}
              </Button>
            </CardContent>
          </form>
        </Form>
      </div>
    </div>
  );
}
