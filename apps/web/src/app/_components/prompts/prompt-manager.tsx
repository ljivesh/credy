'use client';

import {
  BUILT_IN_PROMPT_VERSION,
  PROMPT_CONTENT_MAX,
  PROMPT_CONTENT_MIN,
  PROMPT_NOTE_MAX,
  type PromptVersion,
} from '@credy/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { formatTime } from '@/app/_components/traces/format';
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
import { Skeleton } from '@/app/_components/ui/skeleton';
import { Textarea } from '@/app/_components/ui/textarea';
import {
  ApiError,
  createPromptVersion,
  fetchPromptVersions,
  setLivePromptVersion,
} from '@/lib/api';
import { cn } from '@/lib/utils';

const QUERY_KEY = ['prompt-versions'];

function versionName(version: number): string {
  return version === BUILT_IN_PROMPT_VERSION
    ? 'Built-in'
    : `Version ${version}`;
}

function errorText(error: unknown): string {
  return error instanceof ApiError && error.status === 400
    ? `The prompt must be ${PROMPT_CONTENT_MIN} to ${PROMPT_CONTENT_MAX.toLocaleString()} characters.`
    : 'Could not save. Try again.';
}

/**
 * The Prompt page: the versions of the assistant's instructions on the
 * left, and the chosen one on the right, where it can be edited and saved
 * as a new version or made live.
 */
export function PromptManager() {
  const queryClient = useQueryClient();
  const versions = useQuery({
    queryKey: QUERY_KEY,
    queryFn: fetchPromptVersions,
  });

  // Which version is open, and the text in the editor (starts as a copy).
  const [selected, setSelected] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const [note, setNote] = useState('');
  // The version waiting for "make live" to be confirmed.
  const [toMakeLive, setToMakeLive] = useState<PromptVersion | null>(null);

  const list = versions.data ?? [];
  const current = list.find((v) => v.version === selected) ?? null;
  const edited = current !== null && draft.trim() !== current.content.trim();

  function open(version: PromptVersion) {
    setSelected(version.version);
    setDraft(version.content);
    setNote('');
  }

  // Open the live version when the list first arrives.
  const live = list.find((v) => v.isLive);
  useEffect(() => {
    if (selected === null && live) {
      setSelected(live.version);
      setDraft(live.content);
    }
  }, [selected, live]);

  const save = useMutation({
    mutationFn: (makeLive: boolean) =>
      createPromptVersion({
        content: draft,
        note: note.trim() || undefined,
        makeLive,
      }),
    onSuccess: (updated, makeLive) => {
      queryClient.setQueryData(QUERY_KEY, updated);
      const created = updated[0];
      if (created) open(created);
      toast.success(
        makeLive
          ? `Saved as version ${created?.version} and made live`
          : `Saved as version ${created?.version}`
      );
    },
    onError: (error) => toast.error(errorText(error)),
  });

  const makeLive = useMutation({
    mutationFn: (version: number) => setLivePromptVersion(version),
    onSuccess: (updated, version) => {
      queryClient.setQueryData(QUERY_KEY, updated);
      setToMakeLive(null);
      toast.success(`${versionName(version)} is now live`);
    },
    onError: () => toast.error('Could not switch. Try again.'),
  });

  const busy = save.isPending || makeLive.isPending;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-semibold text-2xl">Assistant prompt</h1>
        <p className="text-muted-foreground text-sm">
          The instructions the assistant follows. Saving never changes a
          version: it adds a new one. The assistant uses the live version.
        </p>
      </div>

      {versions.isPending && <Skeleton className="h-96 w-full" />}
      {versions.isError && (
        <div className="rounded-lg border border-red-400/60 p-4 text-sm">
          <p className="text-red-500 dark:text-red-400">
            Could not load the prompt.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={() => versions.refetch()}
          >
            Try again
          </Button>
        </div>
      )}

      {versions.isSuccess && (
        <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
          <ul className="space-y-1.5 lg:max-h-[70vh] lg:overflow-y-auto">
            {list.map((version) => (
              <li key={version.version}>
                <button
                  type="button"
                  onClick={() => open(version)}
                  className={cn(
                    'w-full rounded-lg border p-3 text-left transition-colors',
                    version.version === selected
                      ? 'border-primary/60 bg-accent'
                      : 'hover:bg-muted/50'
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-medium text-sm">
                      {versionName(version.version)}
                    </span>
                    {version.isLive && (
                      <span className="rounded-md bg-primary px-1.5 py-0.5 font-medium text-primary-foreground text-xs">
                        Live
                      </span>
                    )}
                  </span>
                  {version.note && (
                    <span className="mt-0.5 block text-muted-foreground text-xs">
                      {version.note}
                    </span>
                  )}
                  {version.createdAt && (
                    <span className="mt-0.5 block text-muted-foreground text-xs">
                      {formatTime(version.createdAt)}
                      {version.createdByName && ` · ${version.createdByName}`}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>

          {current && (
            <div className="min-w-0 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">
                  {versionName(current.version)}
                  {edited && (
                    <span className="ml-2 font-normal text-amber-600 text-sm dark:text-amber-500">
                      edited, not saved
                    </span>
                  )}
                </p>
                {!current.isLive && !edited && (
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() => setToMakeLive(current)}
                  >
                    Make live
                  </Button>
                )}
              </div>

              <Textarea
                aria-label="Prompt"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                spellCheck={false}
                className="h-[55vh] resize-y font-mono text-xs leading-relaxed"
              />
              <p className="text-muted-foreground text-xs">
                {draft.trim().length.toLocaleString()} of{' '}
                {PROMPT_CONTENT_MAX.toLocaleString()} characters. The details of
                the client on screen are added after this text automatically;
                they are not part of what you edit.
              </p>

              {edited && (
                <div className="space-y-3 rounded-lg border p-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="prompt-note">What changed (optional)</Label>
                    <Input
                      id="prompt-note"
                      value={note}
                      maxLength={PROMPT_NOTE_MAX}
                      onChange={(event) => setNote(event.target.value)}
                      placeholder="e.g. Shorter answers for what-if questions"
                    />
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      variant="ghost"
                      disabled={busy}
                      onClick={() => open(current)}
                    >
                      Discard
                    </Button>
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() => save.mutate(false)}
                    >
                      Save as new version
                    </Button>
                    <Button disabled={busy} onClick={() => save.mutate(true)}>
                      {save.isPending && (
                        <Loader2 aria-hidden className="size-4 animate-spin" />
                      )}
                      Save and make live
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <Dialog
        open={toMakeLive !== null}
        onOpenChange={(isOpen) => !isOpen && setToMakeLive(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Make {toMakeLive && versionName(toMakeLive.version).toLowerCase()}{' '}
              live?
            </DialogTitle>
            <DialogDescription>
              Every assistant reply from now on uses it, for all users. You can
              switch back to any other version at any time.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={makeLive.isPending}
              onClick={() => setToMakeLive(null)}
            >
              Cancel
            </Button>
            <Button
              disabled={makeLive.isPending}
              onClick={() => toMakeLive && makeLive.mutate(toMakeLive.version)}
            >
              {makeLive.isPending && (
                <Loader2 aria-hidden className="size-4 animate-spin" />
              )}
              Make live
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
