'use client';

import { Check, Copy } from 'lucide-react';
import { Fragment, useState } from 'react';
import { cn } from '@/lib/utils';

/** Text that is JSON becomes the value; anything else is returned as is. */
export function parsedIfJson(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return value;
  try {
    return JSON.parse(trimmed);
  } catch {
    return value;
  }
}

// A key (with its colon), a string, a number, or true/false/null.
const TOKEN =
  /("(?:\\.|[^"\\])*"\s*:)|("(?:\\.|[^"\\])*")|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b/g;

/** Indented JSON with keys, text and numbers in different colours. */
function coloured(json: string) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const match of json.matchAll(TOKEN)) {
    const start = match.index;
    if (start > last) parts.push(json.slice(last, start));
    const [whole, key, text, number] = match;
    parts.push(
      <span
        key={start}
        className={cn(
          key && 'text-foreground',
          text && 'text-primary',
          number && 'text-amber-700 dark:text-amber-400',
          !key && !text && !number && 'text-muted-foreground italic'
        )}
      >
        {whole}
      </span>
    );
    last = start + whole.length;
  }
  if (last < json.length) parts.push(json.slice(last));
  return parts.map((part, index) => (
    // The parts never reorder: the index is a stable key.
    // biome-ignore lint/suspicious/noArrayIndexKey: static list
    <Fragment key={index}>{part}</Fragment>
  ));
}

/**
 * A value as it was recorded: plain text as text, anything else as
 * indented JSON. Has a copy button, and scrolls when it is long.
 */
export function JsonView({
  value,
  className,
}: {
  value: unknown;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const shown = parsedIfJson(value);
  const isText = typeof shown === 'string';
  const body = isText ? shown : JSON.stringify(shown, null, 2);

  async function copy() {
    await navigator.clipboard.writeText(body);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className={cn('group/json relative', className)}>
      <button
        type="button"
        onClick={copy}
        aria-label="Copy"
        className="absolute top-2 right-2 rounded-md border bg-background p-1.5 text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover/json:opacity-100"
      >
        {copied ? (
          <Check aria-hidden className="size-3.5 text-primary" />
        ) : (
          <Copy aria-hidden className="size-3.5" />
        )}
      </button>
      <pre
        className={cn(
          'max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-lg border bg-muted/40 p-3 text-xs leading-relaxed',
          isText ? 'font-sans text-sm' : 'text-muted-foreground'
        )}
      >
        {isText ? body : coloured(body)}
      </pre>
    </div>
  );
}
