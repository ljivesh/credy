'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/app/_components/ui/button';
import { recalculateScenario } from '@/lib/api';
import { formatDay } from '@/lib/dates';
import { useScenarioStore } from '@/lib/store/scenario-store';

/**
 * Shown above a saved result when lender rules have changed since it was
 * calculated. The saved figures stay on screen until the broker chooses to
 * recalculate.
 */
export function StaleResultNotice() {
  const scenario = useScenarioStore((state) => state.scenario);
  const isSaved = useScenarioStore((state) => state.isSaved);
  const calculatedAt = useScenarioStore((state) => state.calculatedAt);
  const lendersChanged = useScenarioStore((state) => state.lendersChanged);
  const markSaved = useScenarioStore((state) => state.markSaved);
  const queryClient = useQueryClient();

  const recalculate = useMutation({
    mutationFn: recalculateScenario,
    onSuccess: (saved) => {
      markSaved(saved);
      toast.success('Recalculated with the current lender rules');
      void queryClient.invalidateQueries({ queryKey: ['scenarios'] });
    },
    onError: () => toast.error('Could not recalculate. Try again.'),
  });

  if (!scenario || !isSaved || !lendersChanged || !calculatedAt) return null;

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/50 bg-amber-500/10 p-4"
    >
      <p className="text-sm">
        <span className="font-medium">Lender rules have changed.</span> These
        are the figures saved on {formatDay(calculatedAt)}.
      </p>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={recalculate.isPending}
        onClick={() => recalculate.mutate(scenario.id)}
      >
        {recalculate.isPending ? (
          <Loader2 className="animate-spin" />
        ) : (
          <RefreshCw />
        )}
        Recalculate
      </Button>
    </div>
  );
}
