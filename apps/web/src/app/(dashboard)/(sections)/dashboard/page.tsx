'use client';

import { useQuery } from '@tanstack/react-query';
import { Calculator, FolderOpen } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { useClientSession } from '@/hooks/use-auth-session';
import { fetchScenarios } from '@/lib/api';
import { useScenarioStore } from '@/lib/store/scenario-store';
import { absoluteUrl } from '@/lib/utils';

export default function Dashboard() {
  const searchParams = useSearchParams();
  const toastShown = useRef(false);
  const { user: currentUser } = useClientSession();
  const router = useRouter();
  const clear = useScenarioStore((state) => state.clear);
  // Only for the count on the card; a failure just leaves it out.
  const scenarios = useQuery({
    queryKey: ['scenarios'],
    queryFn: fetchScenarios,
    enabled: Boolean(currentUser),
  });

  function startNew() {
    // An empty form, not whatever was last open in the calculator.
    clear();
    router.push('/calculator');
  }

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

  const scenarioCount = scenarios.data?.length;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-1">
        <h1 className="font-semibold text-2xl tracking-tight">
          {currentUser?.name ? `Welcome, ${currentUser.name}` : 'Welcome'}
        </h1>
        <p className="text-muted-foreground">
          Work out how much each lender would lend a client, and why.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <button
          type="button"
          onClick={startNew}
          className="rounded-xl border bg-card p-5 text-left transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Calculator aria-hidden className="mb-3 size-5 text-primary" />
          <p className="font-medium">New calculation</p>
          <p className="text-muted-foreground text-sm">
            Enter a client's details and compare the three lenders.
          </p>
        </button>

        <Link
          href="/scenarios"
          className="rounded-xl border bg-card p-5 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <FolderOpen aria-hidden className="mb-3 size-5 text-primary" />
          <p className="font-medium">Saved scenarios</p>
          <p className="text-muted-foreground text-sm">
            {scenarioCount === undefined
              ? 'Open a client you saved earlier.'
              : scenarioCount === 0
                ? 'None yet. Save a result to find it here.'
                : `${scenarioCount} saved. Open one to review or recalculate.`}
          </p>
        </Link>
      </div>

      <p className="text-muted-foreground text-sm">
        The assistant at the bottom of every page can explain a result or run a
        what-if.
      </p>
    </div>
  );
}
