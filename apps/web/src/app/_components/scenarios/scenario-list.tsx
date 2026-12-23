'use client';

import type { Scenario } from '@credy/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { LAST_STEP } from '@/app/_components/calculator/steps';
import { Button } from '@/app/_components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/app/_components/ui/dialog';
import { Skeleton } from '@/app/_components/ui/skeleton';
import { deleteScenario, fetchScenarios } from '@/lib/api';
import { useScenarioStore } from '@/lib/store/scenario-store';
import { ScenarioCard } from './scenario-card';

/** The signed-in user's saved scenarios as cards, with Open and Delete. */
export function ScenarioList() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const openScenario = useScenarioStore((state) => state.openScenario);
  const forgetScenario = useScenarioStore((state) => state.forgetScenario);
  // The scenario waiting for a yes or no in the delete dialog.
  const [toDelete, setToDelete] = useState<Scenario | null>(null);

  const scenarios = useQuery({
    queryKey: ['scenarios'],
    queryFn: fetchScenarios,
  });

  const remove = useMutation({
    mutationFn: (scenario: Scenario) => deleteScenario(scenario.id),
    onSuccess: (_data, scenario) => {
      forgetScenario(scenario.id);
      setToDelete(null);
      toast.success(`Deleted "${scenario.name}"`);
      void queryClient.invalidateQueries({ queryKey: ['scenarios'] });
    },
    onError: () => toast.error('Could not delete the scenario. Try again.'),
  });

  function onOpen(scenario: Scenario) {
    openScenario(scenario, LAST_STEP);
    router.push('/calculator');
  }

  if (scenarios.isPending) {
    return (
      <div
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        aria-busy="true"
      >
        <span className="sr-only">Loading scenarios</span>
        <Skeleton className="h-56 w-full rounded-xl" />
        <Skeleton className="h-56 w-full rounded-xl" />
        <Skeleton className="h-56 w-full rounded-xl" />
      </div>
    );
  }

  if (scenarios.isError) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4"
      >
        <p className="text-sm">Could not load your scenarios.</p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => scenarios.refetch()}
        >
          Try again
        </Button>
      </div>
    );
  }

  if (scenarios.data.length === 0) {
    return (
      <div className="rounded-xl border bg-card p-8 text-center">
        <p className="font-medium">No saved scenarios yet</p>
        <p className="mt-1 text-muted-foreground text-sm">
          Calculate a client's borrowing power, then press Save on the results.
        </p>
        <Button asChild size="sm" className="mt-4">
          <Link href="/calculator">Go to the calculator</Link>
        </Button>
      </div>
    );
  }

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {scenarios.data.map((scenario) => (
          <ScenarioCard
            key={scenario.id}
            scenario={scenario}
            onOpen={() => onOpen(scenario)}
            onDelete={() => setToDelete(scenario)}
          />
        ))}
      </div>

      <Dialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete "{toDelete?.name}"?</DialogTitle>
            <DialogDescription>
              The saved details and result are removed for good.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setToDelete(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => toDelete && remove.mutate(toDelete)}
            >
              {remove.isPending && <Loader2 className="animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
