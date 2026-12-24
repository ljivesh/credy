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
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { formatCount, formatTime } from '@/app/_components/traces/format';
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
import { TextTabs } from '@/app/_components/ui/text-tabs';
import {
  ApiError,
  createPromptVersion,
  fetchPromptVersions,
  setLivePromptVersion,
} from '@/lib/api';
import { cn } from '@/lib/utils';
import { type DiffLine, diffLines } from './diff';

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

/** A green dot and the word: the version the assistant is using. */
function Live() {
  return (
    <span className="inline-flex items-center gap-1.5 text-primary text-xs">
      <span aria-hidden className="size-1.5 rounded-full bg-primary" />
      Live
    </span>
  );
}

// The prompt is shown as the model receives it: the same text, in a
// fixed-width font. Reading and editing use the same type, so the text
// does not move when editing starts.
const PROMPT_TYPE = 'font-mono text-[13px] leading-6';

/** The prompt, line by line, with line numbers. */
function PromptText({ content }: { content: string }) {
  return (
    <div className={cn(PROMPT_TYPE, 'py-3')}>
      {content.split('\n').map((line, index) => (
        <div
          // The lines of a saved version never change or reorder.
          // biome-ignore lint/suspicious/noArrayIndexKey: static list
          key={index}
          className="flex"
        >
          <span
            aria-hidden
            className="w-12 shrink-0 select-none pr-4 text-right text-muted-foreground/60"
          >
            {index + 1}
          </span>
          <span
            className={cn(
              'min-w-0 whitespace-pre-wrap break-words pr-4',
              line.startsWith('#') && 'font-semibold'
            )}
          >
            {line || ' '}
          </span>
        </div>
      ))}
    </div>
  );
}

type NumberedLine = DiffLine & { before: number | null; after: number | null };

// Unchanged lines kept on each side of a change.
const CONTEXT = 3;

/**
 * The diff with line numbers on both sides, and long unchanged stretches
 * folded into a count, so a one-line change in a long prompt is not lost.
 */
function foldedDiff(lines: DiffLine[]): (NumberedLine | { skipped: number })[] {
  let before = 0;
  let after = 0;
  const numbered: NumberedLine[] = lines.map((line) => ({
    ...line,
    before: line.kind === 'added' ? null : ++before,
    after: line.kind === 'removed' ? null : ++after,
  }));
  const rows: (NumberedLine | { skipped: number })[] = [];
  let skipped = 0;
  numbered.forEach((line, index) => {
    const nearChange = numbered
      .slice(Math.max(index - CONTEXT, 0), index + CONTEXT + 1)
      .some((other) => other.kind !== 'same');
    if (nearChange) {
      if (skipped > 0) rows.push({ skipped });
      skipped = 0;
      rows.push(line);
    } else {
      skipped++;
    }
  });
  if (skipped > 0) rows.push({ skipped });
  return rows;
}

/** `after` next to `before`: what would be added and what would go. */
function Changes({
  before,
  after,
  beforeName,
}: {
  before: string;
  after: string;
  beforeName: string;
}) {
  const lines = useMemo(() => diffLines(before, after), [before, after]);
  const rows = useMemo(() => foldedDiff(lines), [lines]);
  const added = lines.filter((line) => line.kind === 'added').length;
  const removed = lines.filter((line) => line.kind === 'removed').length;

  if (added === 0 && removed === 0) {
    return (
      <p className="px-4 py-10 text-center text-muted-foreground text-sm">
        The same text as {beforeName}.
      </p>
    );
  }
  return (
    <div>
      <p className="border-b px-4 py-2 text-muted-foreground text-xs">
        Compared with {beforeName}: {added} {added === 1 ? 'line' : 'lines'}{' '}
        added, {removed} removed.
      </p>
      <div className={cn(PROMPT_TYPE, 'py-1')}>
        {rows.map((row, index) =>
          'skipped' in row ? (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: static list
              key={index}
              className="select-none bg-muted/50 px-4 py-0.5 font-sans text-muted-foreground text-xs"
            >
              {row.skipped} unchanged {row.skipped === 1 ? 'line' : 'lines'}
            </div>
          ) : (
            <div
              // A diff is rebuilt whole, never reordered.
              // biome-ignore lint/suspicious/noArrayIndexKey: static list
              key={index}
              className={cn(
                'flex',
                row.kind === 'added' && 'bg-primary/10',
                row.kind === 'removed' && 'bg-red-500/10'
              )}
            >
              <span
                aria-hidden
                className="w-10 shrink-0 select-none pr-2 text-right text-muted-foreground/60"
              >
                {row.before ?? ''}
              </span>
              <span
                aria-hidden
                className="w-10 shrink-0 select-none pr-2 text-right text-muted-foreground/60"
              >
                {row.after ?? ''}
              </span>
              <span
                className={cn(
                  'w-5 shrink-0 select-none text-center',
                  row.kind === 'added' && 'text-primary',
                  row.kind === 'removed' && 'text-red-600 dark:text-red-400'
                )}
              >
                {row.kind === 'added' ? '+' : row.kind === 'removed' ? '−' : ''}
              </span>
              <span className="min-w-0 whitespace-pre-wrap break-words pr-4">
                {row.text || ' '}
              </span>
            </div>
          )
        )}
      </div>
    </div>
  );
}

/**
 * The Prompt page. The versions of the assistant's instructions are on the
 * left, newest first. The chosen one opens on the right to read, to
 * compare with the live one, to make live, or to edit into a new version.
 */
export function PromptManager() {
  const queryClient = useQueryClient();
  const versions = useQuery({
    queryKey: QUERY_KEY,
    queryFn: fetchPromptVersions,
  });

  const [selected, setSelected] = useState<number | null>(null);
  const [tab, setTab] = useState<'text' | 'changes'>('text');
  // Editing: `draft` starts as a copy of the open version.
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [note, setNote] = useState('');
  // Waiting for a yes: the version to make live, or the one to leave for.
  const [toMakeLive, setToMakeLive] = useState<PromptVersion | null>(null);
  const [toLeaveFor, setToLeaveFor] = useState<PromptVersion | null>(null);

  const list = versions.data ?? [];
  const live = list.find((v) => v.isLive) ?? null;
  const current = list.find((v) => v.version === selected) ?? null;
  const changed =
    editing && current !== null && draft.trim() !== current.content.trim();
  const length = draft.trim().length;
  const tooShort = length < PROMPT_CONTENT_MIN;
  const tooLong = length > PROMPT_CONTENT_MAX;

  // Open the live version when the list first arrives.
  useEffect(() => {
    if (selected === null && live) setSelected(live.version);
  }, [selected, live]);

  function open(version: PromptVersion) {
    setSelected(version.version);
    setEditing(false);
    setTab('text');
    setNote('');
    setToLeaveFor(null);
  }

  function choose(version: PromptVersion) {
    if (version.version === selected) return;
    // Unsaved edits are only dropped after a yes.
    if (changed) setToLeaveFor(version);
    else open(version);
  }

  function startEditing() {
    if (!current) return;
    setDraft(current.content);
    setNote('');
    setTab('text');
    setEditing(true);
  }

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
  const cannotSave = busy || !changed || tooShort || tooLong;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-semibold text-2xl">Assistant prompt</h1>
        <p className="text-muted-foreground text-sm">
          The instructions the assistant follows. A saved version never changes:
          an edit becomes a new one, and the assistant uses whichever is live.
        </p>
      </div>

      {versions.isPending && <Skeleton className="h-96 w-full" />}
      {versions.isError && (
        <div className="text-sm">
          <p className="text-red-600 dark:text-red-400">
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
        <div className="grid items-start gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
          <nav aria-label="Versions">
            <h2 className="mb-2 font-medium text-sm">Versions</h2>
            <ol className="border-t lg:max-h-[70vh] lg:overflow-y-auto">
              {list.map((version) => {
                const active = version.version === selected;
                return (
                  <li key={version.version} className="border-b">
                    <button
                      type="button"
                      aria-current={active}
                      onClick={() => choose(version)}
                      className={cn(
                        // The bar on the left marks the open version.
                        'w-full border-l-2 py-2.5 pr-2 pl-3 text-left transition-colors',
                        active
                          ? 'border-foreground bg-muted/60'
                          : 'border-transparent hover:bg-muted/40'
                      )}
                    >
                      <span className="flex items-baseline justify-between gap-2">
                        <span
                          className={cn('text-sm', active && 'font-medium')}
                        >
                          {versionName(version.version)}
                        </span>
                        {version.isLive && <Live />}
                      </span>
                      {version.note && (
                        <span className="mt-0.5 line-clamp-2 block text-muted-foreground text-xs">
                          {version.note}
                        </span>
                      )}
                      {version.createdAt && (
                        <span className="mt-0.5 block text-muted-foreground text-xs">
                          {formatTime(version.createdAt)}
                          {version.createdByName &&
                            `, ${version.createdByName}`}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          {current && (
            <section className="min-w-0">
              <div className="flex flex-wrap items-end justify-between gap-3 pb-3">
                <div className="min-w-0">
                  <h2 className="flex flex-wrap items-baseline gap-x-3 font-semibold">
                    {editing
                      ? `New version, from ${versionName(current.version).toLowerCase()}`
                      : versionName(current.version)}
                    {!editing && current.isLive && <Live />}
                    {changed && (
                      <span className="font-normal text-amber-700 text-xs dark:text-amber-400">
                        Not saved
                      </span>
                    )}
                  </h2>
                  {!editing && (
                    <p className="mt-0.5 text-muted-foreground text-sm">
                      {current.replies === 0 ? (
                        'Has not answered any replies.'
                      ) : (
                        <Link
                          href={`/admin/traces?prompt=${current.version}`}
                          className="underline underline-offset-2 hover:text-foreground"
                        >
                          Answered {formatCount(current.replies)}{' '}
                          {current.replies === 1 ? 'reply' : 'replies'}
                        </Link>
                      )}
                    </p>
                  )}
                </div>
                {!editing && (
                  <div className="flex flex-wrap gap-2">
                    {!current.isLive && (
                      <Button
                        size="sm"
                        disabled={busy}
                        onClick={() => setToMakeLive(current)}
                      >
                        Make live
                      </Button>
                    )}
                    <Button
                      size="sm"
                      // One main action: on a version that is not live,
                      // that is making it live.
                      variant={current.isLive ? 'default' : 'outline'}
                      disabled={busy}
                      onClick={startEditing}
                    >
                      Edit as new version
                    </Button>
                  </div>
                )}
              </div>

              {/* Comparing only makes sense against something else. */}
              {(editing || !current.isLive) && (
                <TextTabs
                  value={tab}
                  onChange={setTab}
                  className="mb-3"
                  tabs={[
                    { value: 'text', label: editing ? 'Write' : 'Prompt' },
                    {
                      value: 'changes',
                      label: editing ? 'Changes' : 'Changes from live',
                    },
                  ]}
                />
              )}

              <div className="overflow-hidden rounded-lg border">
                {tab === 'changes' ? (
                  editing ? (
                    <Changes
                      before={current.content}
                      after={draft}
                      beforeName={versionName(current.version).toLowerCase()}
                    />
                  ) : (
                    <Changes
                      before={live?.content ?? ''}
                      after={current.content}
                      beforeName={`the live version (${versionName(live?.version ?? 0).toLowerCase()})`}
                    />
                  )
                ) : editing ? (
                  <textarea
                    aria-label="Prompt"
                    // biome-ignore lint/a11y/noAutofocus: the editor opens because the admin asked to edit
                    autoFocus
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    spellCheck={false}
                    className={cn(
                      PROMPT_TYPE,
                      'block h-[55vh] w-full resize-y bg-transparent px-4 py-3 outline-none'
                    )}
                  />
                ) : (
                  <PromptText content={current.content} />
                )}
              </div>

              <p className="mt-2 text-muted-foreground text-xs">
                The details of the client on screen are added after this text on
                every reply. They are not part of what is edited here.
              </p>

              {editing && (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Input
                    aria-label="What changed (optional)"
                    value={note}
                    maxLength={PROMPT_NOTE_MAX}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="What changed? (optional)"
                    className="min-w-48 flex-1"
                  />
                  <span
                    className={cn(
                      'text-muted-foreground text-xs tabular-nums',
                      (tooShort || tooLong) && 'text-red-600 dark:text-red-400'
                    )}
                  >
                    {length.toLocaleString()} of{' '}
                    {PROMPT_CONTENT_MAX.toLocaleString()} characters
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="ghost"
                      disabled={busy}
                      onClick={() => open(current)}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="outline"
                      disabled={cannotSave}
                      onClick={() => save.mutate(false)}
                    >
                      Save version
                    </Button>
                    <Button
                      disabled={cannotSave}
                      onClick={() => save.mutate(true)}
                    >
                      {save.isPending && (
                        <Loader2 aria-hidden className="size-4 animate-spin" />
                      )}
                      Save and make live
                    </Button>
                  </div>
                </div>
              )}
            </section>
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

      <Dialog
        open={toLeaveFor !== null}
        onOpenChange={(isOpen) => !isOpen && setToLeaveFor(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Leave without saving?</DialogTitle>
            <DialogDescription>
              The changes you have written are not saved as a version yet. They
              will be lost.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToLeaveFor(null)}>
              Keep editing
            </Button>
            <Button
              variant="destructive"
              onClick={() => toLeaveFor && open(toLeaveFor)}
            >
              Discard changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
