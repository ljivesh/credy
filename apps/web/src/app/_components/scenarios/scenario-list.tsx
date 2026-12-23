'use client';

import type { Scenario } from '@credy/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Plus, Search } from 'lucide-react';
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
import { Input } from '@/app/_components/ui/input';
import { Skeleton } from '@/app/_components/ui/skeleton';
import { deleteScenario, fetchScenarios } from '@/lib/api';
import { useChatStore } from '@/lib/store/chat-store';
import { useScenarioStore } from '@/lib/store/scenario-store';
import { RenameScenarioDialog } from './rename-scenario-dialog';
import { ScenarioRow } from './scenario-row';

/** Search only earns its space once the list is too long to take in at once. */
const SEARCH_FROM = 6;

/** The Scenarios page: heading, search, and the saved scenarios as rows. */
export function ScenarioList() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const openScenario = useScenarioStore((state) => state.openScenario);
  const forgetScenario = useScenarioStore((state) => state.forgetScenario);
  const clear = useScenarioStore((state) => state.clear);
  const [query, setQuery] = useState('');
  // The scenario each dialog is about; null while that dialog is closed.
  const [toRename, setToRename] = useState<Scenario | null>(null);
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
    // Bring back the chat about this client, or clear the last client's.
    void useChatStore.getState().loadForScenario(scenario.id);
    router.push('/calculator');
  }

  function onNew() {
    // An empty form, not whatever was last open in the calculator.
    clear();
    router.push('/calculator');
  }

  const all = scenarios.data ?? [];
  const needle = query.trim().toLowerCase();
  const shown = needle
    ? all.filter((scenario) => scenario.name.toLowerCase().includes(needle))
    : all;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-semibold text-2xl">
            Scenarios
            {all.length > 0 && (
              <span className="ml-2 font-normal text-base text-muted-foreground">
                {all.length}
              </span>
            )}
          </h1>
          <p className="text-muted-foreground text-sm">
            Clients you have saved, with the result at the time.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {all.length >= SEARCH_FROM && (
            <div className="relative">
              <Search className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-3 size-4 text-muted-foreground" />
              <Input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by name"
                aria-label="Search scenarios by name"
                className="h-9 w-48 pl-9 sm:w-64"
              />
            </div>
          )}
          <Button type="button" size="sm" onClick={onNew}>
            <Plus /> New scenario
          </Button>
        </div>
      </div>

      {scenarios.isPending && (
        <div
          className="divide-y overflow-hidden rounded-xl border bg-card"
          aria-busy="true"
        >
          <span className="sr-only">Loading scenarios</span>
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex items-center gap-6 px-5 py-4">
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3 w-64" />
              </div>
              <Skeleton className="h-8 w-28" />
            </div>
          ))}
        </div>
      )}

      {scenarios.isError && (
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
      )}

      {scenarios.isSuccess && all.length === 0 && (
        <div className="rounded-xl border border-dashed bg-card px-6 py-12 text-center">
          <p className="font-medium">No saved scenarios yet</p>
          <p className="mx-auto mt-1 max-w-sm text-muted-foreground text-sm">
            Work out a client's borrowing power, then press Save on the results
            to keep it here.
          </p>
          <Button type="button" size="sm" className="mt-4" onClick={onNew}>
            <Plus /> New scenario
          </Button>
        </div>
      )}

      {all.length > 0 && shown.length === 0 && (
        <div className="rounded-xl border bg-card px-6 py-10 text-center">
          <p className="font-medium">
            No scenario is named like "{query.trim()}"
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="mt-3"
            onClick={() => setQuery('')}
          >
            Clear search
          </Button>
        </div>
      )}

      {shown.length > 0 && (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {shown.map((scenario) => (
            <ScenarioRow
              key={scenario.id}
              scenario={scenario}
              onOpen={() => onOpen(scenario)}
              onRename={() => setToRename(scenario)}
              onDelete={() => setToDelete(scenario)}
            />
          ))}
        </ul>
      )}

      {toRename && (
        <RenameScenarioDialog
          // A new key per scenario, so the name field starts from its name.
          key={toRename.id}
          scenario={toRename}
          onClose={() => setToRename(null)}
        />
      )}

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
    </div>
  );
}
