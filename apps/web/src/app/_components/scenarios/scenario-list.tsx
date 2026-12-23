'use client';

import type { Scenario } from '@credy/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { LAST_STEP } from '@/app/_components/calculator/steps';
import { Badge } from '@/app/_components/ui/badge';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/app/_components/ui/table';
import { deleteScenario, fetchScenarios } from '@/lib/api';
import { describeHousehold } from '@/lib/client-summary';
import { formatDay } from '@/lib/dates';
import { formatAud } from '@/lib/money';
import { useScenarioStore } from '@/lib/store/scenario-store';

/** "Lender A · $935,000", or a dash when no lender would lend. */
function bestOffer({ result }: Scenario): string {
  const top = result.results[0];
  if (!top || top.maxBorrowing === 0) return 'No lender will lend';
  return `${top.lenderName} · ${formatAud(top.maxBorrowing)}`;
}

/** The signed-in user's saved scenarios, with Open and Delete. */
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
      <div className="space-y-2" aria-busy="true">
        <span className="sr-only">Loading scenarios</span>
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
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
      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Client</TableHead>
              <TableHead>Best lender</TableHead>
              <TableHead>Saved</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {scenarios.data.map((scenario) => (
              <TableRow key={scenario.id}>
                <TableCell className="font-medium">
                  {scenario.name}
                  {scenario.lendersChanged && (
                    <Badge
                      variant="outline"
                      className="ml-2 border-amber-500/50 font-normal"
                    >
                      Lender rules changed
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {describeHousehold(scenario.inputs)}
                </TableCell>
                <TableCell className="whitespace-nowrap tabular-nums">
                  {bestOffer(scenario)}
                </TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {formatDay(scenario.updatedAt)}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onOpen(scenario)}
                    >
                      Open
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={`Delete ${scenario.name}`}
                      onClick={() => setToDelete(scenario)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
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
