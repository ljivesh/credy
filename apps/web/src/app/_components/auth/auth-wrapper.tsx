'use client';
import { ArrowLeft02Icon } from 'hugeicons-react';
import { PRIVACY_POLICY_LINK, TERMS_OF_SERVICE_LINK } from '@/config/constants';
import { useAuthStore } from '@/lib/store/auth-store';
import { absoluteUrl } from '@/lib/utils';
import { Button } from '../ui/button';
import { Separator } from '../ui/separator';
import LoginForm from './login';
import RegisterForm from './register';

export default function AuthWrapper() {
  const { mode, setMode } = useAuthStore();

  return (
    <>
      <div className="flex w-full items-center justify-center">
        <div className="w-full max-w-full p-0 sm:max-w-[400px] sm:p-4">
          {mode === 'initiator' && (
            <>
              <div className="mt-4 space-y-4 md:mt-0">
                <Button
                  className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                  onClick={() => setMode('signin')}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    className="mr-2 h-5 w-5"
                  >
                    <title id="svg">Email</title>
                    <path d="M1.5 8.67v8.58a3 3 0 003 3h15a3 3 0 003-3V8.67l-8.928 5.493a3 3 0 01-3.144 0L1.5 8.67z" />
                    <path d="M22.5 6.908V6.75a3 3 0 00-3-3h-15a3 3 0 00-3 3v.158l9.714 5.978a1.5 1.5 0 001.572 0L22.5 6.908z" />
                  </svg>
                  Login with Email
                </Button>
              </div>
              <Separator className="mt-6 mb-4" />

              <div className="text-center">
                <Button
                  variant="link"
                  className="text-muted-foreground text-sm hover:text-foreground"
                  onClick={() => setMode('signup')}
                >
                  New User? Create New Account
                </Button>
              </div>
              <div className="mt-3 flex justify-center">
                <p className="text-muted-foreground text-xs">
                  By continuing, you agree to our{' '}
                  <a
                    href={PRIVACY_POLICY_LINK || absoluteUrl('/privacy')}
                    target="_blank"
                    className="underline"
                    rel="noreferrer"
                  >
                    Privacy Policy
                  </a>{' '}
                  and{' '}
                  <a
                    href={TERMS_OF_SERVICE_LINK || absoluteUrl('/terms')}
                    target="_blank"
                    className="underline"
                    rel="noreferrer"
                  >
                    T&amp;Cs
                  </a>
                </p>
              </div>
            </>
          )}
          {mode === 'signup' && (
            <>
              {/* Back button */}
              <Button
                variant="link"
                className="mt-2 flex cursor-pointer items-center gap-2 p-2 text-muted-foreground"
                onClick={() => useAuthStore.getState().reset()}
              >
                <ArrowLeft02Icon size={24} type="rounded" />
                <p className="text-sm">Back</p>
              </Button>
              {/* Register form */}
              <RegisterForm />
              <Separator className="mx-auto w-3/4" />
              {/* Footer */}
              <div className="flex flex-col items-center p-2 pb-4">
                <div className="flex flex-row items-center">
                  <p className="text-gray-600 text-sm">
                    Already have an account?
                  </p>
                  <Button
                    variant="linkColored"
                    className="flex items-center text-muted-foreground hover:text-foreground"
                    type="button"
                    onClick={() => setMode('signin')}
                  >
                    Login
                  </Button>
                </div>
              </div>
            </>
          )}
          {mode === 'signin' && (
            <>
              {/* Back button */}
              <Button
                variant="link"
                className="flex cursor-pointer items-center gap-2 p-2 text-muted-foreground"
                onClick={() => useAuthStore.getState().reset()}
              >
                <ArrowLeft02Icon size={24} type="rounded" />
                <p className="text-sm">Back</p>
              </Button>
              {/* Login form */}
              <LoginForm />
              <Separator className="mx-auto w-3/4" />
              <div className="mt-2 flex justify-center px-4">
                <Button
                  variant="linkColored"
                  className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
                  type="button"
                  onClick={() => setMode('signup')}
                >
                  Create New Account
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
