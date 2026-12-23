'use client';

import {
  SCENARIO_NAME_MAX,
  type Scenario,
  saveScenarioSchema,
} from '@credy/schemas';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useId, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/app/_components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/app/_components/ui/dialog';
import { Input } from '@/app/_components/ui/input';
import { Label } from '@/app/_components/ui/label';
import { renameScenario } from '@/lib/api';
import { useScenarioStore } from '@/lib/store/scenario-store';

interface RenameScenarioDialogProps {
  /** The scenario being renamed. Render the dialog only while there is one. */
  scenario: Scenario;
  onClose: () => void;
}

/** Asks for a new name. The inputs and saved result are not touched. */
export function RenameScenarioDialog({
  scenario,
  onClose,
}: RenameScenarioDialogProps) {
  const queryClient = useQueryClient();
  const renameOpenScenario = useScenarioStore(
    (state) => state.renameOpenScenario
  );
  const [name, setName] = useState(scenario.name);
  const [nameError, setNameError] = useState<string | null>(null);
  const nameId = useId();
  const errorId = useId();

  const rename = useMutation({
    mutationFn: (newName: string) => renameScenario(scenario.id, newName),
    onSuccess: (saved) => {
      renameOpenScenario(saved.id, saved.name);
      toast.success(`Renamed to "${saved.name}"`);
      void queryClient.invalidateQueries({ queryKey: ['scenarios'] });
      onClose();
    },
    onError: () => toast.error('Could not rename the scenario. Try again.'),
  });

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    // The same rule the API applies to the name.
    const parsed = saveScenarioSchema.shape.name.safeParse(name);
    if (!parsed.success) {
      setNameError(parsed.error.issues[0]?.message ?? 'Name is not valid');
      return;
    }
    if (parsed.data === scenario.name) {
      onClose();
      return;
    }
    rename.mutate(parsed.data);
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>Rename scenario</DialogTitle>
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
              onFocus={(event) => event.target.select()}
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
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={rename.isPending}>
              {rename.isPending && <Loader2 className="animate-spin" />}
              Rename
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
