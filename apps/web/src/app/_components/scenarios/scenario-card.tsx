'use client';

import type { Scenario } from '@credy/schemas';
import { Trash2 } from 'lucide-react';
import { Badge } from '@/app/_components/ui/badge';
import { Button } from '@/app/_components/ui/button';
import { describeHousehold } from '@/lib/client-summary';
import { formatDay } from '@/lib/dates';
import { formatAud } from '@/lib/money';
import { cn } from '@/lib/utils';

interface ScenarioCardProps {
  scenario: Scenario;
  onOpen: () => void;
  onDelete: () => void;
}

/** One saved scenario: who the client is and what each lender offered. */
export function ScenarioCard({
  scenario,
  onOpen,
  onDelete,
}: ScenarioCardProps) {
  const { inputs, result } = scenario;
  const top = result.results[0];
  const canBorrow = top !== undefined && top.maxBorrowing > 0;

  return (
    <article className="group relative flex flex-col gap-4 rounded-xl border bg-card p-5 transition-colors focus-within:border-primary/60 hover:border-primary/60">
      <div className="space-y-1">
        <h2 className="font-semibold text-lg leading-tight">
          {/* The whole card opens the scenario: this button's ::after
              covers it. Delete sits above that layer (z-10). */}
          <button
            type="button"
            onClick={onOpen}
            className="text-left outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {scenario.name}
          </button>
        </h2>
        <p className="text-muted-foreground text-sm">
          {describeHousehold(inputs)} · {inputs.loanTermYears}-year loan
        </p>
      </div>

      <div>
        <p className="text-muted-foreground text-xs uppercase tracking-wide">
          {canBorrow ? `Best: ${top.lenderName}` : 'Maximum borrowing'}
        </p>
        <p className="font-bold text-2xl tabular-nums">
          {formatAud(top?.maxBorrowing ?? 0)}
        </p>
        {!canBorrow && (
          <p className="text-muted-foreground text-sm">No lender will lend</p>
        )}
      </div>

      {/* Every lender's offer, best first. */}
      <ul className="space-y-1 border-t pt-3 text-sm">
        {result.results.map((lenderResult, index) => (
          <li
            key={lenderResult.lenderId}
            className="flex justify-between gap-3"
          >
            <span className="text-muted-foreground">
              {lenderResult.lenderName}
            </span>
            <span
              className={cn(
                'tabular-nums',
                index === 0 && canBorrow && 'font-medium'
              )}
            >
              {formatAud(lenderResult.maxBorrowing)}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-auto flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-muted-foreground text-xs">
          <span>Saved {formatDay(scenario.updatedAt)}</span>
          {scenario.lendersChanged && (
            <Badge
              variant="outline"
              className="border-amber-500/50 font-normal text-foreground"
            >
              Lender rules changed
            </Badge>
          )}
        </div>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-label={`Delete ${scenario.name}`}
          onClick={onDelete}
          className="relative z-10 text-muted-foreground hover:text-destructive dark:hover:text-red-400"
        >
          <Trash2 />
        </Button>
      </div>
    </article>
  );
}
