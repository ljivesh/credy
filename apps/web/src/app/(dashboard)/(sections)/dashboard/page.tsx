'use client';

import { useClientSession } from '@/hooks/use-auth-session';
import { absoluteUrl } from '@/lib/utils';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';

export default function Dashboard() {
  const searchParams = useSearchParams();
  const toastShown = useRef(false);
  const { user: currentUser } = useClientSession();
  const router = useRouter();

  useEffect(() => {
    if (toastShown.current) return;

    const toastType = searchParams.get('toast');
    const message = searchParams.get('message');

    if (toastType && message) {
      if (toastType === 'success') {
        toast.success(message);
      } else if (toastType === 'error') {
        toast.error(message);
      }
      toastShown.current = true;
    }
  }, [searchParams]);
  useEffect(() => {
    const redirectUrl = searchParams.get('redirectURL');
    if (currentUser && redirectUrl) {
      router.push(absoluteUrl(redirectUrl));
    }
  }, [searchParams, router, currentUser]);

  return (
    <div className="max-w-2xl mx-auto p-6">
      <h1 className="text-2xl font-bold mb-6 text-foreground">
        Welcome to your Dashboard
      </h1>
      <p className="text-muted-foreground leading-relaxed">
        This is the page where you will integrate your app.
      </p>
      <p className="mt-4 text-muted-foreground leading-relaxed">
        We've already set everything up with a professional sidebar,
        authentication options, and payment integration to make your app
        monetization-ready from day one.
      </p>
    </div>
  );
}
