'use client';

import { SCENARIO_NAME_MAX, saveScenarioSchema } from '@credy/schemas';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Loader2, Save } from 'lucide-react';
import { useId, useState } from 'react';
import { toast } from 'sonner';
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
import { Label } from '@/app/_components/ui/label';
import { createScenario, updateScenario } from '@/lib/api';
import { useScenarioStore } from '@/lib/store/scenario-store';

/**
 * The Save button on the results screen.
 * - Not saved yet: asks for a name, then creates the scenario.
 * - Saved, then edited: "Save changes" updates it under the same name.
 * - Saved and unchanged: shows "Saved".
 */
export function SaveScenario() {
  const inputs = useScenarioStore((state) => state.inputs);
  const scenario = useScenarioStore((state) => state.scenario);
  const isSaved = useScenarioStore((state) => state.isSaved);
  const markSaved = useScenarioStore((state) => state.markSaved);
  const queryClient = useQueryClient();

  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const nameId = useId();
  const errorId = useId();

  const save = useMutation({
    mutationFn: (scenarioName: string) => {
      if (!inputs) throw new Error('Nothing to save');
      const body = { name: scenarioName, inputs };
      return scenario
        ? updateScenario(scenario.id, body)
        : createScenario(body);
    },
    onSuccess: (saved) => {
      markSaved(saved);
      setOpen(false);
      setName('');
      toast.success(`Saved "${saved.name}"`);
      // The scenarios page must refetch its list.
      void queryClient.invalidateQueries({ queryKey: ['scenarios'] });
    },
    onError: () => toast.error('Could not save the scenario. Try again.'),
  });

  if (!inputs) return null;

  if (scenario && isSaved) {
    return (
      // Same size as the Save button it replaces, so nothing shifts.
      <Button type="button" size="sm" variant="outline" disabled>
        <Check /> Saved
      </Button>
    );
  }

  if (scenario) {
    return (
      <Button
        type="button"
        size="sm"
        disabled={save.isPending}
        onClick={() => save.mutate(scenario.name)}
      >
        {save.isPending ? <Loader2 className="animate-spin" /> : <Save />}
        Save changes
      </Button>
    );
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    // The same rule the API applies to the name.
    const parsed = saveScenarioSchema.shape.name.safeParse(name);
    if (!parsed.success) {
      setNameError(parsed.error.issues[0]?.message ?? 'Name is not valid');
      return;
    }
    setNameError(null);
    save.mutate(parsed.data);
  }

  return (
    <>
      <Button type="button" size="sm" onClick={() => setOpen(true)}>
        <Save /> Save
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <DialogHeader>
              <DialogTitle>Save scenario</DialogTitle>
              <DialogDescription>
                Saves the client details and this result. Find it later under
                Scenarios.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2">
              <Label htmlFor={nameId}>Name</Label>
              <Input
                id={nameId}
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  setNameError(null);
                }}
                placeholder="e.g. Smith family, first home"
                maxLength={SCENARIO_NAME_MAX}
                autoComplete="off"
                autoFocus
                aria-invalid={nameError !== null}
                aria-describedby={nameError ? errorId : undefined}
              />
              {nameError && (
                <p
                  id={errorId}
                  className="font-medium text-destructive text-sm dark:text-red-400"
                >
                  {nameError}
                </p>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={save.isPending}>
                {save.isPending && <Loader2 className="animate-spin" />}
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
