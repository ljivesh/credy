'use client';

import {
  BUILT_IN_PROMPT_VERSION,
  PROMPT_CONTENT_MAX,
  PROMPT_CONTENT_MIN,
  PROMPT_NOTE_MAX,
  type PromptVersion,
} from '@credy/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Info, Loader2, Pencil, Radio } from 'lucide-react';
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
import { Textarea } from '@/app/_components/ui/textarea';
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

function LiveBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 font-medium text-primary-foreground text-xs">
      <Radio aria-hidden className="size-3" />
      Live
    </span>
  );
}

/** The prompt as a document: headings stand out, bullets hang. */
function PromptText({ content }: { content: string }) {
  return (
    <div className="text-sm leading-relaxed">
      {content.split('\n').map((line, index) => {
        // The lines of a saved version never change or reorder.
        const key = index;
        if (line.startsWith('#')) {
          return (
            <p
              key={key}
              className="mt-5 mb-1.5 font-semibold text-base first:mt-0"
            >
              {line.replace(/^#+\s*/, '')}
            </p>
          );
        }
        if (line.startsWith('- ')) {
          return (
            <p key={key} className="my-1 flex gap-2 pl-1">
              <span aria-hidden className="text-muted-foreground">
                •
              </span>
              <span className="min-w-0">{line.slice(2)}</span>
            </p>
          );
        }
        if (line.trim() === '') return <div key={key} className="h-2" />;
        return (
          <p key={key} className="my-1">
            {line}
          </p>
        );
      })}
    </div>
  );
}

// Unchanged lines kept on each side of a change.
const CONTEXT = 2;

/**
 * The diff with long unchanged stretches folded into a count, so a
 * one-line change in a long prompt is not lost among the rest.
 */
function withContext(lines: DiffLine[]): (DiffLine | { skipped: number })[] {
  const near = lines.map((_, index) =>
    lines
      .slice(Math.max(index - CONTEXT, 0), index + CONTEXT + 1)
      .some((line) => line.kind !== 'same')
  );
  const rows: (DiffLine | { skipped: number })[] = [];
  let skipped = 0;
  lines.forEach((line, index) => {
    if (near[index]) {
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
  const added = lines.filter((line) => line.kind === 'added').length;
  const removed = lines.filter((line) => line.kind === 'removed').length;
  const rows = useMemo(() => withContext(lines), [lines]);

  if (added === 0 && removed === 0) {
    return (
      <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground text-sm">
        The same text as {beforeName}.
      </p>
    );
  }
  return (
    <div>
      <p className="mb-2 text-muted-foreground text-xs">
        Compared with {beforeName}:{' '}
        <span className="font-medium text-primary">+{added} lines</span>
        {' · '}
        <span className="font-medium text-red-600 dark:text-red-400">
          −{removed} lines
        </span>
      </p>
      <div className="overflow-hidden rounded-lg border font-mono text-xs leading-relaxed">
        {rows.map((row, index) =>
          'skipped' in row ? (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: static list
              key={index}
              className="select-none border-y bg-muted/40 px-3 py-1 text-center font-sans text-muted-foreground first:border-t-0 last:border-b-0"
            >
              {row.skipped} unchanged {row.skipped === 1 ? 'line' : 'lines'}
            </div>
          ) : (
            <div
              // A diff is rebuilt whole, never reordered.
              // biome-ignore lint/suspicious/noArrayIndexKey: static list
              key={index}
              className={cn(
                'flex gap-2 px-3 py-0.5',
                row.kind === 'added' && 'bg-primary/10',
                row.kind === 'removed' &&
                  'bg-red-500/10 text-muted-foreground line-through decoration-red-500/40'
              )}
            >
              <span
                aria-hidden
                className={cn(
                  'w-3 shrink-0 select-none',
                  row.kind === 'added' && 'text-primary',
                  row.kind === 'removed' && 'text-red-600 dark:text-red-400'
                )}
              >
                {row.kind === 'added' ? '+' : row.kind === 'removed' ? '−' : ''}
              </span>
              <span className="min-w-0 whitespace-pre-wrap break-words">
                {row.text || ' '}
              </span>
            </div>
          )
        )}
      </div>
    </div>
  );
}

function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="inline-flex gap-1 rounded-lg bg-muted p-1">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          aria-pressed={value === tab.value}
          onClick={() => onChange(tab.value)}
          className={cn(
            'rounded-md px-3 py-1 text-sm transition-colors',
            value === tab.value
              ? 'bg-background font-medium shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {tab.label}
        </button>
      ))}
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
    <div className="space-y-5">
      <div>
        <h1 className="font-semibold text-2xl tracking-tight">
          Assistant prompt
        </h1>
        <p className="text-muted-foreground text-sm">
          The instructions the assistant follows. A saved version never changes:
          an edit becomes a new one, and the assistant uses whichever is live.
        </p>
      </div>

      {versions.isPending && (
        <div className="grid gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <Skeleton className="h-48 rounded-xl" />
          <Skeleton className="h-96 rounded-xl" />
        </div>
      )}
      {versions.isError && (
        <div className="rounded-xl border border-red-400/60 p-4 text-sm">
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
        <div className="grid items-start gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <nav
            aria-label="Versions"
            className="rounded-xl border bg-muted/30 p-2 lg:sticky lg:top-4"
          >
            <p className="px-3 pt-1.5 pb-2 font-medium text-muted-foreground text-xs uppercase tracking-wider">
              Versions
            </p>
            <ol className="space-y-1 lg:max-h-[65vh] lg:overflow-y-auto">
              {list.map((version) => {
                const active = version.version === selected;
                return (
                  <li key={version.version}>
                    <button
                      type="button"
                      aria-current={active}
                      onClick={() => choose(version)}
                      className={cn(
                        'w-full rounded-lg border border-transparent px-3 py-2.5 text-left transition-colors',
                        active
                          ? 'border-border bg-card shadow-sm'
                          : 'hover:bg-muted/60'
                      )}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-medium text-sm">
                          {versionName(version.version)}
                        </span>
                        {version.isLive && <LiveBadge />}
                      </span>
                      {version.note && (
                        <span className="mt-1 line-clamp-2 block text-muted-foreground text-xs">
                          {version.note}
                        </span>
                      )}
                      <span className="mt-1 block text-muted-foreground/80 text-xs">
                        {version.createdAt
                          ? `${formatTime(version.createdAt)}${version.createdByName ? ` · ${version.createdByName}` : ''}`
                          : 'Part of the code'}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          {current && (
            <section className="min-w-0 overflow-hidden rounded-xl border bg-background">
              <header className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold">
                      {editing
                        ? `New version, from ${versionName(current.version).toLowerCase()}`
                        : versionName(current.version)}
                    </h2>
                    {!editing && current.isLive && <LiveBadge />}
                    {changed && (
                      <span className="rounded-full bg-amber-500/10 px-2 py-0.5 font-medium text-amber-700 text-xs dark:text-amber-400">
                        Not saved
                      </span>
                    )}
                  </div>
                  {!editing && (
                    <p className="mt-0.5 text-muted-foreground text-xs">
                      {current.replies === 0 ? (
                        'Has not answered any replies yet'
                      ) : (
                        <Link
                          href={`/admin/traces?prompt=${current.version}`}
                          className="underline decoration-dotted underline-offset-2 hover:text-foreground"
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
                        variant="outline"
                        disabled={busy}
                        onClick={() => setToMakeLive(current)}
                      >
                        <Radio aria-hidden className="size-4" />
                        Make live
                      </Button>
                    )}
                    <Button size="sm" disabled={busy} onClick={startEditing}>
                      <Pencil aria-hidden className="size-4" />
                      Edit as new version
                    </Button>
                  </div>
                )}
              </header>

              {/* Comparing only makes sense against something else. */}
              {(editing || !current.isLive) && (
                <div className="border-b px-4 py-2 sm:px-5">
                  <Tabs
                    value={tab}
                    onChange={setTab}
                    tabs={[
                      { value: 'text', label: editing ? 'Write' : 'Prompt' },
                      {
                        value: 'changes',
                        label: editing ? 'Changes' : 'Changes from live',
                      },
                    ]}
                  />
                </div>
              )}

              <div className="p-4 sm:p-5">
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
                      beforeName={`the live one (${versionName(live?.version ?? 0).toLowerCase()})`}
                    />
                  )
                ) : editing ? (
                  <Textarea
                    aria-label="Prompt"
                    autoFocus
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    spellCheck={false}
                    className="h-[46vh] resize-y font-mono text-[13px] leading-relaxed"
                  />
                ) : (
                  <PromptText content={current.content} />
                )}

                <p className="mt-4 flex gap-2 rounded-lg bg-muted/50 px-3 py-2 text-muted-foreground text-xs">
                  <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                  The details of the client on screen are added after this text
                  on every reply. They are not part of what is edited here.
                </p>
              </div>

              {editing && (
                <footer className="flex flex-wrap items-center gap-3 border-t bg-muted/30 px-4 py-3 sm:px-5">
                  <Input
                    aria-label="What changed (optional)"
                    value={note}
                    maxLength={PROMPT_NOTE_MAX}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="What changed? e.g. Shorter answers (optional)"
                    className="min-w-48 flex-1 bg-background"
                  />
                  <span
                    className={cn(
                      'text-muted-foreground text-xs tabular-nums',
                      (tooShort || tooLong) && 'text-red-600 dark:text-red-400'
                    )}
                  >
                    {length.toLocaleString()} /{' '}
                    {PROMPT_CONTENT_MAX.toLocaleString()}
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
                </footer>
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
